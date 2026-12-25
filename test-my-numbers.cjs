"use strict";
// My Numbers part 1 (spec 68): what counts as a record sold, who can read it, and what never leaves the order.
const assert = require("node:assert/strict"), fs = require("node:fs");
const S = value => ({ S: String(value) }), N = value => ({ N: String(value) }), read = file => fs.readFileSync(file, "utf8");
(async () => {
  const m = await import("./infrastructure/auth-api/my-numbers.mjs"), eraser = await import("./infrastructure/auth-api/account-eraser.mjs");
  class GetItemCommand { constructor(i) { this.input = i; } } class PutItemCommand { constructor(i) { this.input = i; } } class DeleteItemCommand { constructor(i) { this.input = i; } } class QueryCommand { constructor(i) { this.input = i; } }
  const tables = { tours: new Map(), market: new Map() }, reads = [];
  const at = key => `${(key.userId || key.pk).S}|${(key.tourId || key.sk).S}`;
  const project = (item, i) => { if (!item || !i.ProjectionExpression) return item; const names = i.ProjectionExpression.split(",").map(name => name.trim()).map(name => i.ExpressionAttributeNames?.[name] || name); return Object.fromEntries(names.filter(name => item[name]).map(name => [name, item[name]])); };
  const db = { async send(command) {
    const i = command.input, table = tables[i.TableName], v = i.ExpressionAttributeValues || {};
    if (command instanceof GetItemCommand) { reads.push(i); return { Item: project(table.get(at(i.Key)), i) }; }
    if (command instanceof DeleteItemCommand) { table.delete(at(i.Key)); return {}; }
    if (command instanceof QueryCommand) {
      const part = (v[":u"] || v[":pk"]).S, inside = sk => v[":p"] ? sk.startsWith(v[":p"].S) : sk >= v[":from"].S && sk <= v[":to"].S;
      const all = [...table.entries()].filter(([key]) => key.startsWith(`${part}|`) && inside(key.slice(part.length + 1))).sort(([a], [b]) => a < b ? -1 : 1), start = i.ExclusiveStartKey ? Number(i.ExclusiveStartKey.n) : 0; // two a page: every page must be read
      return { Items: all.slice(start, start + 2).map(([, item]) => project(item, i)), ...(start + 2 < all.length ? { LastEvaluatedKey: { n: start + 2 } } : {}) };
    }
    const old = table.get(at(i.Item)), refuse = () => { throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" }); };
    if (/not_exists/.test(i.ConditionExpression) && old) refuse();
    if (/revision/.test(i.ConditionExpression) && old?.revision?.S !== v[":r"].S) refuse();
    table.set(at(i.Item), i.Item); return {};
  } };
  const band = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222"; let who = band, n = 0;
  const api = m.createMyNumbers({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand }, authenticate: async () => who, corsHeaders: () => ({}), toursTable: "tours", marketplaceTable: "market", newId: length => (++n).toString(16).padStart(length, "0"), clock: () => Date.parse("2026-12-25T18:00:00Z") });
  const ask = async (body, days = 30) => { const r = await api.handle({ headers: {}, queryStringParameters: { days: String(days) }, body: body && JSON.stringify(body) }, body ? "POST" : "GET"); return { code: r.statusCode, ...JSON.parse(r.body) }; };
  const product = last => `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${last}`, lp = product(1), tee = product(2), tape = product(3);
  for (const [id, title] of [[lp, "Night Drive 12\" vinyl"], [tee, "Night Drive T-shirt"], [tape, "Night Drive cassette"]]) tables.market.set(`SHOP#${band}|PRODUCT#${id}`, { pk: S(`SHOP#${band}`), sk: S(`PRODUCT#${id}`), title: S(title) });
  let turn = 0;
  function order({ status = "paid", environment = "live", quantity = 1, paidAt = "2026-12-20T10:00:00Z", productId = lp, seller = band, sellerId = seller, createdAt = paidAt }) {
    const id = `00000000-0000-4000-8000-${String(++turn).padStart(12, "0")}`;
    tables.market.set(`SELLER#${seller}|SALE#${createdAt}#${id}`, { orderId: S(id) });
    tables.market.set(`ORDER#${id}|META`, { entityType: S("shop_order"), orderId: S(id), sellerId: S(sellerId), buyerId: S("BUYER-SECRET"), shipTo: { M: { name: S("Buyer Name") } }, totalCents: N(4242), productId: S(productId), title: S("Night Drive"), quantity: N(quantity), status: S(status), ...(environment ? { environment: S(environment) } : {}), ...(paidAt ? { paidAt: S(paidAt) } : {}) });
  }
  order({ quantity: 2 }); order({ status: "shipped" }); order({ status: "received" }); order({ status: "released" }); order({ status: "disputed" }); // 6
  for (const status of ["pending", "expired", "failed", "refunded", "dispute_lost"]) order({ status, quantity: 50 });
  order({ environment: "test", quantity: 70 }); order({ environment: "", quantity: 70 }); order({ sellerId: other, quantity: 90 });
  order({ quantity: 3, paidAt: "2026-11-10T10:00:00Z" }); // the 30 days before
  order({ quantity: 4, paidAt: "2026-11-26T23:59:00Z", createdAt: "2026-11-20T10:00:00Z" }); // begun before the period, paid on its first day
  order({ productId: tee, quantity: 5 }); order({ productId: tape, quantity: 2 });

  // Nothing is a record sold until the member says which release it is; a title only suggests.
  let mine = await ask();
  assert.equal(mine.totals.bazaar.value, 0); assert.equal(mine.testOrders, 2);
  assert.equal(mine.listings.find(entry => entry.productId === lp).units, 10);
  assert.deepEqual(mine.totals.shows, { value: null, prev: null }, "nobody reported a show: unknown, not 0"); assert.ok(mine.series.every(day => day.shows === null)); assert.equal(mine.series.length, 30);
  const { id } = await ask({ op: "release", release: { title: "Night Drive", artist: "Test Act", year: "2026", upcs: { vinyl: "036000291452" }, isrcs: ["us-abc-26-00001"] } });
  mine = await ask(); let listing = mine.listings.find(entry => entry.productId === lp);
  assert.deepEqual([listing.suggested, listing.suggestedFormat, listing.releaseId], [id, "vinyl", ""]); assert.equal(mine.totals.bazaar.value, 0, "a suggestion counts nothing"); assert.deepEqual(mine.releases[0].isrcs, ["USABC2600001"]);
  await ask({ op: "listing", productId: lp, releaseId: id, format: "vinyl" }); await ask({ op: "listing", productId: tape, releaseId: id, format: "tape" }); await ask({ op: "listing", productId: tee, skip: true });
  mine = await ask();
  assert.deepEqual(mine.totals.bazaar, { value: 12, prev: 3 }, "paid, shipped, received, released and disputed; never test, refunded or another seller's");
  assert.equal(mine.series[0].date, "2026-11-26"); assert.equal(mine.series[0].bazaar, 4);
  assert.deepEqual(mine.byFormat.map(row => [row.format, row.bazaar]), [["vinyl", 10], ["tape", 2]]); assert.equal(mine.releases[0].bazaar, 12);
  assert.equal((await ask(null, 7)).totals.bazaar.value, 8); assert.equal((await ask(null, 12)).days, 30);
  assert.ok(!/BUYER-SECRET|Buyer Name|4242/.test(JSON.stringify(mine))); assert.ok(reads.filter(i => i.TableName === "market").every(i => i.ProjectionExpression && !/buyer|shipTo|Cents/.test(i.ProjectionExpression)), "the buyer and the money are never read");
  // A refund after the fact takes the units back out.
  const first = [...tables.market.values()].find(item => item.quantity?.N === "2" && item.status); first.status = S("refunded");
  assert.equal((await ask()).totals.bazaar.value, 10); first.status = S("paid");

  // The merch table: one report a gig, an edit replaces, never mixed into the Bazaar.
  tables.tours.set(`${band}|booking-workspace-v1`, { userId: S(band), tourId: S("booking-workspace-v1"), plan: S(JSON.stringify({ artist: { name: "Test Act" }, venues: [{ venueKey: "v1", name: "Bottom of the Hill", address: "San Francisco, CA, United States", booking: { status: "Played", showDate: "2026-12-19" } }, { venueKey: "v2", name: "Later", booking: { status: "Confirmed", showDate: "2027-01-19" } }] })) });
  const [gig] = (await ask()).gigs; assert.equal((await ask()).gigs.length, 1); assert.equal(gig.venue, "Bottom of the Hill");
  const report = { ...gig, lines: [{ releaseId: id, format: "vinyl", units: "7" }, { releaseId: id, format: "vinyl", units: 1 }, { releaseId: id, format: "tape", units: "" }] };
  const saved = await ask({ op: "report", report }); assert.equal((await ask({ op: "report", report })).code, 409, "the same gig is never counted twice");
  mine = await ask(); assert.equal(mine.totals.shows.value, 8); assert.equal(mine.totals.bazaar.value, 12); assert.equal(mine.totals.shows.prev, null); assert.equal(mine.gigs.length, 0); assert.equal(mine.reports[0].lines.length, 1);
  const edit = { op: "report", id: saved.id, revision: mine.reports[0].revision, report: { ...report, lines: [{ releaseId: id, format: "tape", units: 3 }] } };
  assert.equal((await ask(edit)).code, 200); assert.equal((await ask()).totals.shows.value, 3); assert.equal((await ask(edit)).code, 409, "an old copy can't overwrite a newer one");
  for (const [bad, words] of [[{ ...report, date: "2026-12-27" }, /hasn't happened/], [{ ...report, lines: [{ releaseId: id, format: "vinyl", units: 1.5 }] }, /whole numbers/], [{ ...report, lines: [{ releaseId: id, format: "vinyl", units: -2 }] }, /whole numbers/], [{ ...report, lines: [{ releaseId: "rl_x", format: "vinyl", units: 1 }] }, /Choose/], [{ ...report, lines: [] }, /what you sold/]]) { const r = await ask({ op: "report", report: { ...bad, gig: "" } }); assert.equal(r.code, 400); assert.match(r.error, words); }
  assert.equal((await ask({ op: "release-delete", id })).code, 409, "a release with show sales stays");

  // Another member sees and changes nothing of it.
  who = other; const theirs = await ask(); assert.deepEqual([theirs.releases, theirs.reports, theirs.listings, theirs.totals.bazaar.value], [[], [], [], 0]);
  assert.equal((await ask({ ...edit })).code, 400); assert.equal((await ask({ op: "release", id, release: { title: "Mine now" } })).code, 404); await ask({ op: "report-delete", id: saved.id });
  who = ""; assert.equal((await ask()).code, 401); assert.equal((await ask({ op: "release", release: { title: "x" } })).code, 401); who = band;
  assert.equal((await ask()).reports.length, 1);
  await ask({ op: "report-delete", id: saved.id }); assert.equal((await ask({ op: "release-delete", id })).deleted, id); mine = await ask(); assert.equal(mine.totals.bazaar.value, 0); assert.equal(mine.totals.shows.value, null);
  assert.equal(mine.listings.find(entry => entry.productId === tee).skip, true, "what isn't a record stays set aside");

  // Codes, titles and suggestions.
  assert.equal(m.cleanUpc("0 36000 29145 2"), "036000291452"); assert.equal(m.cleanUpc("036000291453"), ""); assert.equal(m.cleanUpc("4006381333931"), "4006381333931"); assert.equal(m.cleanIsrc("nope"), "");
  assert.match(m.cleanRelease({ title: "A", upcs: { cd: "123" } }).error, /UPC/); assert.match(m.cleanRelease({ title: " " }).error, /title/); assert.match(m.cleanRelease({ title: "A", year: "26" }).error, /year/);
  assert.equal(m.suggestRelease("Night Drive Remixes CD", [{ id: "a", title: "Night Drive" }, { id: "b", title: "Night Drive Remixes" }]), "b"); assert.equal(m.suggestRelease("Night Drive LP", [{ id: "a", title: "Night Drive" }, { id: "b", title: "Night Drive" }]), "", "two the same: ask"); assert.equal(m.suggestRelease("Overnight Driver", [{ id: "a", title: "Night Drive" }]), "");
  assert.equal(m.formatIn("Discover the band tee"), "");

  // Wired in: route, deploy, export, eraser, offline copy, words.
  const index = read("infrastructure/auth-api/index.mjs"), page = read("assets/my-numbers.js"), words = JSON.parse(page.match(/WORDS = (\{.*\});/)[1]);
  assert.match(index, /path === "\/me\/numbers"\) \{\s*if \(!allowedOrigins/); for (const route of ["GET /me/numbers", "POST /me/numbers"]) assert.ok(read("aws-deploy-auth-api.ps1").includes(`"${route}"`)); assert.match(read("scripts/deploy-smoke.cjs"), /"\/me\/numbers"/);
  for (const file of ["/numbers.html", "/assets/my-numbers.js", "/assets/my-numbers.css"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file);
  for (const row of [m.RELEASES_KEY, m.REPORT_PREFIX + "mr_1"]) assert.ok(!eraser.MONEY_ROW.test(row), "erased with the account");
  assert.match(read("assets/account-export.js"), /numbers: "\/me\/numbers/);
  const archive = require("./assets/account-export-core.js").buildAccountArchive({ numbers: { releases: [{ id: "r" }], reports: [{ id: "s" }], listings: [], series: [] } }); assert.deepEqual([archive.numbers.releases, archive.numbers.showSales], [[{ id: "r" }], [{ id: "s" }]]);
  assert.deepEqual(Object.keys(words.it), Object.keys(words.fr)); assert.deepEqual(Object.keys(words.it), Object.keys(words.es));
  for (const [, text] of page.matchAll(/\bt\("([^"]+)"/g)) assert.ok(words.it[text], `translated: ${text}`);
  for (const [, text] of read("infrastructure/auth-api/my-numbers.mjs").matchAll(/error: "([^"]+)"/g)) if (!/^(Authentication|Method|That couldn't be read|That isn't something|That listing)/.test(text)) assert.ok(words.es[text], `translated: ${text}`);
  assert.doesNotMatch(page, /innerHTML|SoundScan|Billboard|certified/i);
  console.log("PASS My Numbers: live paid orders only, refunds out, shows apart, buyers never read, each member their own");
})().catch(error => { console.error(error); process.exitCode = 1; });
