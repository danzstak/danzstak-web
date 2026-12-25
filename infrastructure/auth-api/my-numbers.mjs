// My Numbers, part 1: records sold (owner 2026-12-25: "Can you make something similar to a soundscan or a monitoring
// system that monitors streaming and sales"). Spec: docs/tasks/68-my-numbers.md.
//
//   GET  /me/numbers?days=7|30|90   the signed-in member's own units, releases, merch table reports
//   POST /me/numbers                { op: "release" | "release-delete" | "listing" | "report" | "report-delete" }
//
// Streams from the artist's report files are the other half (my-streams.mjs): ?view=streams and the "streams-" ops.
// Two sources, never added together: the Bazaar's own paid orders ("bazaar"), and what the artist typed in after a gig
// ("shows", always labelled reported by the artist). Only real (live) orders count; a full refund or a lost dispute takes
// its units back out. The orders are read with a projection that leaves the buyer, the address and the money behind.
// The member's releases and reports are rows in their own tours partition (NUMBERS#…), so Delete my account erases them.
import { createHash } from "node:crypto";
import { DASH_PERIODS, periodDays } from "./member-dashboard.mjs";
import { createMyStreams } from "./my-streams.mjs";
import { countedUnits } from "./signal-chart.mjs";
import { gigsOf, WORKSPACE_KEY } from "./set-lists.mjs";

const S = value => ({ S: String(value) });
const text = (item, name) => item?.[name]?.S || "";
const MEMBER = /^[A-Za-z0-9-]{8,128}$/, PRODUCT = /^[a-f0-9-]{36}$/, RELEASE_ID = /^rl_[a-f0-9]{16}$/, REPORT_ID = /^mr_[a-f0-9]{16}$/, DAY = /^\d{4}-\d{2}-\d{2}$/;
export const RELEASES_KEY = "NUMBERS#RELEASES", REPORT_PREFIX = "NUMBERS#REPORT#";
export const FORMATS = Object.freeze(["vinyl", "cd", "tape", "download", "other"]);
export const LIMITS = Object.freeze({ releases: 300, listings: 1000, reports: 1000, lines: 60, units: 9999, bytes: 300000, gigDays: 90, orders: 5000 });
// A sale counts from the moment it is paid until the money goes back. An open dispute is still a sale; a lost one isn't.
export const COUNTED = Object.freeze(["paid", "shipped", "received", "released", "disputed"]);
// Orders are listed by the day checkout began, and counted on the day they were paid: look this much further back.
const PAID_LATER_DAYS = 14;

const words = (value, max) => typeof value === "string" ? value.normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const day = value => typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value ? value : "";
const gigKey = value => typeof value === "string" && /^(venue|own):.{1,400}\|\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
const squash = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// GTIN-12 or GTIN-13 with its check digit, so a typing slip is caught here and not in a chart later.
export function cleanUpc(value) {
  const digits = String(value || "").replace(/[\s-]/g, "");
  if (!/^\d{12,13}$/.test(digits)) return "";
  const sum = [...digits.slice(0, -1)].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === Number(digits.at(-1)) ? digits : "";
}
export function cleanIsrc(value) {
  const code = String(value || "").replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(code) ? code : "";
}

// One release: the record, whatever it was pressed on. Each format can carry its own UPC.
export function cleanRelease(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Add the release's title." };
  const title = words(input.title, 160), artist = words(input.artist, 160);
  if (!title) return { error: "Add the release's title." };
  const year = input.year === "" || input.year === undefined || input.year === null ? "" : String(input.year);
  if (year && !/^(19|20)\d{2}$/.test(year)) return { error: "Check the year." };
  const upcs = {};
  for (const format of FORMATS) {
    const typed = String(input.upcs?.[format] || "").trim();
    if (!typed) continue;
    const upc = cleanUpc(typed);
    if (!upc) return { error: "That UPC doesn't look right. Check the numbers under the barcode." };
    upcs[format] = upc;
  }
  const isrcs = [];
  for (const typed of (Array.isArray(input.isrcs) ? input.isrcs : []).slice(0, 60)) {
    if (!String(typed || "").trim()) continue;
    const isrc = cleanIsrc(typed);
    if (!isrc) return { error: "An ISRC doesn't look right. They look like USABC2600001." };
    if (!isrcs.includes(isrc)) isrcs.push(isrc);
  }
  return { release: { title, artist, year, label: words(input.label, 120), catalogue: words(input.catalogue, 60), upcs, isrcs } };
}

// What sold at one gig. Lines for the same record and format are one line.
export function cleanReport(input, releaseIds, today) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Add the date and what you sold." };
  const date = day(input.date);
  if (!date) return { error: "Add the date and what you sold." };
  if (date > today) return { error: "That date hasn't happened yet." };
  const sold = new Map();
  for (const line of (Array.isArray(input.lines) ? input.lines : []).slice(0, LIMITS.lines)) {
    const units = Number(line?.units);
    if (line?.units === "" || line?.units === null || line?.units === undefined || units === 0) continue;
    if (!releaseIds.has(line?.releaseId) || !FORMATS.includes(line?.format)) return { error: "Choose the release and the format." };
    if (!Number.isInteger(units) || units < 1 || units > LIMITS.units) return { error: "Enter whole numbers, 1 to 9,999." };
    const key = `${line.releaseId}|${line.format}`;
    sold.set(key, { releaseId: line.releaseId, format: line.format, units: Math.min(LIMITS.units, (sold.get(key)?.units || 0) + units) });
  }
  if (!sold.size) return { error: "Add the date and what you sold." };
  return { report: { date, venue: words(input.venue, 160), city: words(input.city, 120), gig: gigKey(input.gig), lines: [...sold.values()] } };
}

// The format a listing's own words name, or "" when they don't.
export function formatIn(title) {
  const plain = ` ${squash(title)} `;
  if (/ (vinyl|lp|12 inch|7 inch|10 inch|2xlp|2lp|ep vinyl|wax) /.test(plain)) return "vinyl";
  if (/ (cd|cds|compact disc|digipak) /.test(plain)) return "cd";
  if (/ (tape|tapes|cassette|cassettes) /.test(plain)) return "tape";
  if (/ (download|download code) /.test(plain)) return "download";
  return "";
}
// A suggestion only; the member always says yes. The longest title wins, and two equal ones suggest nothing.
export function suggestRelease(title, releases) {
  const plain = ` ${squash(title)} `;
  const found = releases.filter(release => squash(release.title).length > 2 && plain.includes(` ${squash(release.title)} `)).sort((a, b) => squash(b.title).length - squash(a.title).length);
  if (!found.length || found[1] && squash(found[1].title).length === squash(found[0].title).length) return "";
  return found[0].id;
}

// The numbers. orders: [{ productId, title, quantity, paidOn }], reports as saved, catalogue { releases, listings }.
export function numbersOf({ orders, reports, catalogue, period }) {
  const inside = date => date >= period.from && date <= period.to, before = date => date >= period.prevFrom && date <= period.prevTo;
  const links = catalogue.listings, known = new Set(catalogue.releases.map(release => release.id));
  const days = new Map(), releases = new Map(), formats = new Map(), loose = new Map();
  for (let at = Date.parse(period.from); at <= Date.parse(period.to); at += 86400000) days.set(new Date(at).toISOString().slice(0, 10), { bazaar: 0, shows: 0 });
  const add = (map, key, source, units) => { const row = map.get(key) || { bazaar: 0, shows: 0 }; row[source] += units; map.set(key, row); };
  let bazaar = 0, bazaarBefore = 0, shows = 0, showsBefore = 0;
  for (const order of orders) {
    const link = links[order.productId];
    if (link?.skip) continue; // the member said it isn't a record
    const matched = Boolean(link && known.has(link.releaseId));
    // Not matched yet: it may be a T-shirt, so it waits in its own list and isn't called a record sold.
    if (!matched) { if (inside(order.paidOn)) { const row = loose.get(order.productId) || { title: order.title, units: 0 }; row.units += order.quantity; loose.set(order.productId, row); } continue; }
    if (before(order.paidOn)) bazaarBefore += order.quantity;
    if (!inside(order.paidOn)) continue;
    bazaar += order.quantity; days.get(order.paidOn).bazaar += order.quantity;
    add(releases, link.releaseId, "bazaar", order.quantity); add(formats, link.format, "bazaar", order.quantity);
  }
  const reported = reports.some(report => inside(report.date)), reportedBefore = reports.some(report => before(report.date));
  for (const report of reports) for (const line of report.lines) {
    if (before(report.date)) showsBefore += line.units;
    if (!inside(report.date)) continue;
    shows += line.units; days.get(report.date).shows += line.units;
    add(releases, line.releaseId, "shows", line.units); add(formats, line.format, "shows", line.units);
  }
  // Nobody has said what sold at shows in this period: that is unknown (null, shown "--"), never 0.
  const side = row => ({ bazaar: row?.bazaar || 0, shows: reported ? row?.shows || 0 : null });
  return {
    totals: { bazaar: { value: bazaar, prev: bazaarBefore }, shows: { value: reported ? shows : null, prev: reportedBefore ? showsBefore : null } },
    series: [...days].map(([date, row]) => ({ date, ...side(row) })),
    byRelease: Object.fromEntries(catalogue.releases.map(release => [release.id, side(releases.get(release.id))])),
    byFormat: FORMATS.filter(format => formats.has(format)).map(format => ({ format, ...side(formats.get(format)) })),
    loose
  };
}

export function createMyNumbers({ db, commands, authenticate, corsHeaders, toursTable, marketplaceTable, newId, watch = null, chart = null, clock = Date.now }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand } = commands;
  const streams = createMyStreams({ db, commands, toursTable, newId, clock });
  const iso = () => new Date(clock()).toISOString();
  const key = (userId, sk) => ({ userId: S(userId), tourId: S(sk) });
  const get = async (userId, sk) => (await db.send(new GetItemCommand({ TableName: toursTable, Key: key(userId, sk), ConsistentRead: true }))).Item || null;
  async function pages(input, max = Infinity) {
    const items = []; let from;
    do {
      const page = await db.send(new QueryCommand({ ...input, ConsistentRead: true, ...(from ? { ExclusiveStartKey: from } : {}) }));
      items.push(...(page.Items || [])); from = page.LastEvaluatedKey;
    } while (from && items.length < max);
    return { items: items.slice(0, max), more: Boolean(from) || items.length > max };
  }
  async function catalogueOf(userId) {
    const item = await get(userId, RELEASES_KEY);
    let plan = {}; if (item) plan = JSON.parse(item.plan.S);
    return { releases: Array.isArray(plan.releases) ? plan.releases : [], listings: plan.listings && typeof plan.listings === "object" ? plan.listings : {}, revision: text(item, "revision") };
  }
  const reportOf = item => { try { return { ...JSON.parse(item.plan.S), id: item.tourId.S.slice(REPORT_PREFIX.length), revision: text(item, "revision") }; } catch { return null; } };
  const reportsOf = async userId => (await pages({ TableName: toursTable, KeyConditionExpression: "userId = :u AND begins_with(tourId, :p)", ExpressionAttributeValues: { ":u": S(userId), ":p": S(REPORT_PREFIX) } })).items.map(reportOf).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));

  // The seller's own paid orders since a day, without the buyer, the address or the money.
  async function ordersOf(userId, since, { buyers = false } = {}) {
    const from = new Date(Date.parse(since) - PAID_LATER_DAYS * 86400000).toISOString().slice(0, 10);
    const { items, more } = await pages({ TableName: marketplaceTable, KeyConditionExpression: "pk = :pk AND sk BETWEEN :from AND :to", ExpressionAttributeValues: { ":pk": S(`SELLER#${userId}`), ":from": S(`SALE#${from}`), ":to": S("SALE#~") }, ProjectionExpression: "orderId", ScanIndexForward: false }, LIMITS.orders);
    const orders = []; let tests = 0;
    for (let index = 0; index < items.length; index += 25) {
      const found = await Promise.all(items.slice(index, index + 25).map(async item => (await db.send(new GetItemCommand({ TableName: marketplaceTable, Key: { pk: S(`ORDER#${text(item, "orderId")}`), sk: S("META") }, ProjectionExpression: `entityType, sellerId, productId, title, quantity, #s, environment, paidAt${buyers ? ", buyerId" : ""}`, ExpressionAttributeNames: { "#s": "status" }, ConsistentRead: true }))).Item));
      for (const order of found) {
        const quantity = Number(order?.quantity?.N), paidOn = text(order, "paidAt").slice(0, 10);
        if (text(order, "entityType") !== "shop_order" || text(order, "sellerId") !== userId || !COUNTED.includes(text(order, "status")) || !day(paidOn) || !Number.isInteger(quantity) || quantity < 1) continue;
        if (text(order, "environment") !== "live") { tests += 1; continue; }
        orders.push({ productId: text(order, "productId"), title: text(order, "title"), quantity, paidOn, ...(buyers ? { buyer: text(order, "buyerId") } : {}) });
      }
    }
    return { orders, tests, more };
  }
  const productsOf = async userId => (await pages({ TableName: marketplaceTable, KeyConditionExpression: "pk = :pk AND begins_with(sk, :p)", ExpressionAttributeValues: { ":pk": S(`SHOP#${userId}`), ":p": S("PRODUCT#") }, ProjectionExpression: "sk, title" })).items.map(item => ({ productId: text(item, "sk").slice("PRODUCT#".length), title: text(item, "title") }));

  async function overview(userId, daysWanted) {
    const days = DASH_PERIODS.includes(Number(daysWanted)) ? Number(daysWanted) : 30, period = periodDays(clock(), days);
    const [catalogue, reports, sales, products, workspaceItem] = await Promise.all([catalogueOf(userId), reportsOf(userId), ordersOf(userId, period.prevFrom), productsOf(userId), get(userId, WORKSPACE_KEY)]);
    const { loose, byRelease, ...numbers } = numbersOf({ orders: sales.orders, reports, catalogue, period });
    let workspace = {}; try { workspace = JSON.parse(workspaceItem?.plan?.S || "{}"); } catch {}
    const from = new Date(clock() - LIMITS.gigDays * 86400000).toISOString().slice(0, 10), done = new Set(reports.map(report => report.gig).filter(Boolean));
    // Every listing the member has now, and any that sold and was taken down since.
    const titles = new Map([...loose].map(([productId, row]) => [productId, row.title]));
    for (const product of products) if (PRODUCT.test(product.productId)) titles.set(product.productId, product.title);
    const ids = new Set(catalogue.releases.map(release => release.id));
    const listings = [...titles].map(([productId, title]) => {
      const link = catalogue.listings[productId], linked = link && (link.skip || ids.has(link.releaseId));
      return { productId, title, units: loose.get(productId)?.units || 0, ...(linked ? { releaseId: link.releaseId || "", format: link.format || "", skip: Boolean(link.skip) } : { releaseId: "", format: "", skip: false, suggested: suggestRelease(title, catalogue.releases), suggestedFormat: formatIn(title) }) };
    }).sort((a, b) => b.units - a.units || a.title.localeCompare(b.title));
    return {
      days, from: period.from, to: period.to, ...numbers,
      releases: catalogue.releases.map(release => ({ ...release, ...byRelease[release.id] })),
      listings, reports, revision: catalogue.revision, testOrders: sales.tests, incomplete: sales.more,
      artist: words(workspace?.artist?.name, 160),
      gigs: gigsOf(workspace).filter(gig => gig.date <= period.to && gig.date >= from && !done.has(gig.gig)).map(({ gig, date, venue, city }) => ({ gig, date, venue, city: city || "" }))
    };
  }

  const changed = { status: 409, error: "Your numbers changed on another device. Reload, then try again." };
  async function put(userId, sk, name, plan, previous) {
    const body = JSON.stringify(plan);
    if (Buffer.byteLength(body, "utf8") > LIMITS.bytes) return { status: 400, error: "That's more than one account can keep." };
    try {
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId, sk), name: S(name), plan: S(body), revision: S(newId(16)), updatedAt: S(iso()) }, ...(previous ? { ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(previous) } } : { ConditionExpression: "attribute_not_exists(tourId)" }) }));
      return null;
    } catch (error) { if (error?.name === "ConditionalCheckFailedException") return changed; throw error; }
  }

  async function change(userId, data) {
    const op = String(data?.op || "");
    if (op === "streams-add") return await streams.add(userId, data);
    if (watch && ["video-add", "video-remove", "alerts"].includes(op)) return await watch.change(userId, data);
    if (op === "streams-delete") return await streams.remove(userId, data);
    const catalogue = await catalogueOf(userId), { releases, listings } = catalogue;
    const saveCatalogue = (nextReleases, nextListings) => put(userId, RELEASES_KEY, "My releases", { releases: nextReleases, listings: nextListings }, catalogue.revision);
    if (op === "release") {
      const { release, error } = cleanRelease(data.release);
      if (error) return { status: 400, error };
      const at = data.id ? releases.findIndex(entry => entry.id === data.id) : -1;
      if (data.id && at < 0) return { status: 404, error: "That release is gone." };
      if (!data.id && releases.length >= LIMITS.releases) return { status: 400, error: "That's more than one account can keep." };
      const saved = { ...release, id: data.id || `rl_${newId(16)}`, ...(at >= 0 && releases[at].chart === true && release.artist ? { chart: true } : {}) }, next = releases.slice();
      if (at < 0) next.push(saved); else next[at] = saved;
      const problem = await saveCatalogue(next, listings); if (problem) return problem;
      if (at >= 0 && releases[at].chart && !saved.chart) await onChart(userId, next, [saved.id]);
      return { id: saved.id };
    }
    if (op === "release-delete") {
      if (!RELEASE_ID.test(String(data.id || "")) || !releases.some(entry => entry.id === data.id)) return { status: 404, error: "That release is gone." };
      // What was sold at a gig stays true: a release with reports is kept until they are changed.
      if ((await reportsOf(userId)).some(report => report.lines.some(line => line.releaseId === data.id))) return { status: 409, error: "This release has show sales. Take it out of those first." };
      const left = releases.filter(entry => entry.id !== data.id), problem = await saveCatalogue(left, Object.fromEntries(Object.entries(listings).filter(([, link]) => link.releaseId !== data.id))); if (problem) return problem;
      if (releases.find(entry => entry.id === data.id).chart) await onChart(userId, left, [data.id]);
      return { deleted: data.id };
    }
    // On the DanzStak Chart - Weekly or not (signal-chart.mjs). Off until the artist says yes; off again takes it off past weeks too.
    if (op === "chart" && chart) {
      const release = releases.find(entry => entry.id === data.id), on = data.on === true; if (!release) return { status: 404, error: "That release is gone." };
      if (on && !release.artist) return { status: 400, error: "Add the artist's name first." };
      const next = releases.map(entry => { if (entry.id !== data.id) return entry; const { chart: was, ...rest } = entry; return on ? { ...rest, chart: true } : rest; }), problem = await saveCatalogue(next, listings); if (problem) return problem;
      await onChart(userId, next, on ? [] : [data.id]); return { id: data.id, chart: on };
    }
    if (op === "listing") {
      const productId = String(data.productId || "");
      if (!PRODUCT.test(productId)) return { status: 400, error: "That listing wasn't found." };
      const next = { ...listings }; delete next[productId];
      if (data.skip === true) next[productId] = { skip: true };
      else if (data.releaseId) {
        if (!releases.some(entry => entry.id === data.releaseId) || !FORMATS.includes(data.format)) return { status: 400, error: "Choose the release and the format." };
        next[productId] = { releaseId: data.releaseId, format: data.format };
      }
      if (Object.keys(next).length > LIMITS.listings) return { status: 400, error: "That's more than one account can keep." };
      return await saveCatalogue(releases, next) || { productId };
    }
    if (op === "report") {
      // A phone east of Greenwich can already be on tomorrow's date.
      const { report, error } = cleanReport(data.report, new Set(releases.map(entry => entry.id)), new Date(clock() + 14 * 3600000).toISOString().slice(0, 10));
      if (error) return { status: 400, error };
      const have = await reportsOf(userId);
      if (data.id) {
        const old = REPORT_ID.test(String(data.id)) && have.find(entry => entry.id === data.id);
        if (!old) return { status: 404, error: "Those show sales are gone." };
        if (String(data.revision || "") !== old.revision) return changed;
        return await put(userId, REPORT_PREFIX + old.id, "Show sales", { ...report, gig: old.gig }, old.revision) || { id: old.id };
      }
      if (have.length >= LIMITS.reports) return { status: 400, error: "That's more than one account can keep." };
      // One report a gig: its id is the gig itself, so two phones can't both count the same night.
      const id = `mr_${report.gig ? createHash("sha256").update(report.gig).digest("hex").slice(0, 16) : newId(16)}`;
      if (have.some(entry => entry.id === id)) return { status: 409, error: "You already added sales for this show. Open it to change them." };
      return await put(userId, REPORT_PREFIX + id, "Show sales", report, "") || { id };
    }
    if (op === "report-delete") {
      if (!REPORT_ID.test(String(data.id || ""))) return { status: 404, error: "Those show sales are gone." };
      await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key(userId, REPORT_PREFIX + data.id) }));
      return { deleted: data.id };
    }
    return { status: 400, error: "That isn't something My Numbers can do." };
  }

  const onChart = async (userId, releases, takenOff) => { if (chart) await chart.setMember(userId, releases.some(entry => entry.chart), takenOff); };
  // One week for the chart: the releases switched on, their counted Bazaar units, and what the artist reported from shows that week. Who
  // bought is read here only to count each buyer's first units, and goes no further.
  async function chartSales(userId, from, to) {
    const { releases, listings } = await catalogueOf(userId), on = releases.filter(release => release.chart === true && release.artist); if (!on.length) return [];
    const [{ orders }, reports] = await Promise.all([ordersOf(userId, from, { buyers: true }), reportsOf(userId)]), units = countedUnits(orders.filter(order => order.paidOn >= from && order.paidOn <= to).map(order => ({ releaseId: listings[order.productId]?.releaseId || "", buyer: order.buyer, units: order.quantity })), userId);
    const week = reports.filter(report => report.date >= from && report.date <= to).flatMap(report => report.lines);
    return on.map(({ id, title, artist }) => { const lines = week.filter(line => line.releaseId === id); return { releaseId: id, title, artist, units: units.get(id) || 0, shows: lines.length ? lines.reduce((sum, line) => sum + line.units, 0) : null }; });
  }
  // What sold on the Bazaar since a day, by release, or by listing while it isn't matched (my-watch.mjs). "Not a record" stays out.
  async function soldBy(userId, since) {
    const [{ orders }, { releases, listings }] = await Promise.all([ordersOf(userId, since), catalogueOf(userId)]), names = new Map(releases.map(release => [release.id, release.title]));
    return orders.filter(order => !listings[order.productId]?.skip).map(order => { const release = listings[order.productId]?.releaseId, known = names.has(release); return { key: known ? release : order.productId, title: known ? names.get(release) : order.title, units: order.quantity, date: order.paidOn }; });
  }
  // The signed-in member's own numbers for Ask Sigmund (owner 2026-12-25: "Sigmund answers artists about their own numbers, never
  // anyone else's"). Spotify's terms keep its data out of AI models, so its numbers are named, not given; YouTube's the same.
  async function forSigmund(userId) {
    const [now, sources] = await Promise.all([overview(userId, 30), streams.summary(userId).catch(() => [])]), value = count => count === null || count === undefined ? "not known (nobody reported it)" : count, lines = [`Records sold, ${now.from} to ${now.to} (UTC days). Bazaar (paid live orders): ${now.totals.bazaar.value}, the 30 days before: ${now.totals.bazaar.prev}. At shows (what the member reported): ${value(now.totals.shows.value)}.`];
    for (const release of [...now.releases].sort((a, b) => b.bazaar - a.bazaar).slice(0, 15)) lines.push(`${release.title}: Bazaar ${release.bazaar}, at shows ${value(release.shows)}.`);
    const loose = now.listings.filter(listing => listing.units && !listing.releaseId && !listing.skip); if (loose.length) lines.push(`Sold but not matched to a release yet, so not in the totals: ${loose.slice(0, 5).map(listing => `${listing.title} ${listing.units}`).join("; ")}.`);
    for (const { source, buckets } of sources) {
      const month = buckets.filter(bucket => bucket.month && Number.isFinite(bucket.streams)).sort((a, b) => b.month.localeCompare(a.month))[0];
      if (source === "spotify") lines.push("Spotify streams: the member added a report. Its numbers aren't given to you; they are on My Numbers."); else if (month) lines.push(`Streams in ${month.month} from the member's own ${source === "other" ? "distributor" : source} report, added ${month.addedOn}: ${month.streams}.`);
    }
    return { kind: "numbers", title: "My Numbers", subtitle: "", url: "https://danzstak.com/numbers.html", facts: lines.join("\n").slice(0, 4000) };
  }

  async function handle(event, method) {
    const headers = { ...corsHeaders(event.headers?.origin), "content-type": "application/json", "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    const userId = String(await authenticate(event) || "");
    if (!MEMBER.test(userId)) return reply(401, { error: "Authentication required." });
    const asked = event.queryStringParameters || {};
    if (method === "GET" && asked.view === "streams") {
      if (!asked.bucket) return reply(200, { sources: await streams.summary(userId) });
      const { status, error, ...found } = await streams.detail(userId, String(asked.source || ""), String(asked.bucket), asked.full === "1");
      return error ? reply(status, { error }) : reply(200, found);
    }
    if (method === "GET" && asked.view === "watch" && watch) return reply(200, await watch.view(userId));
    if (method === "GET") return reply(200, await overview(userId, event.queryStringParameters?.days));
    if (method !== "POST") return reply(405, { error: "Method not allowed" });
    let data; try { data = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || ""); } catch { return reply(400, { error: "That couldn't be read." }); }
    const { status, error, ...result } = await change(userId, data);
    return error ? reply(status, { error }) : reply(200, result);
  }
  return { handle, soldBy, forSigmund, chartSales };
}
