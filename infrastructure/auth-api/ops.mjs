// Owner dashboard, part 1: Watch (owner 2026-12-01: "a dashboard to moniter the site"; spec docs/tasks/49-ops-and-admin.md).
//
// Only members of the Cognito group danzstak-owner may read it, checked here on the server before any table is read.
// A signed-out visitor gets 401; anyone else gets 403 "Not found", the same words as a page that doesn't exist.
//
// Every number is a count. Nothing here reads or returns an email, a phone number, a message or a post. Daily counts
// are kept in one small record a day (sessions table, "ops#day#YYYY-MM-DD"), added to as things happen, so the page
// never scans a table. Members active today are kept as short one-way hashes that change every day, so a hash can't
// be followed from one day to the next. A number nobody has measured is null and the page shows "--", never a 0.

import { OUTLET_KINDS, OUTLET_CHANNELS, OUTLET_STATUSES, OUTLET_LIST_LIMIT, RECHECK_DAYS, PASTE_KINDS, PASTE_MAX_NAMES, PASTES_PER_DAY, NAMES_PER_DAY, NAMES_PER_CALL, outletHost, cleanOutlet, checkOutletName } from "./signal-outlets.mjs";
import { GIFT_KINDS, MAX_BATCH, DEFAULT_DAYS, MAX_DAYS } from "./gift-codes.mjs";
import { LIST_LIMIT, assetKind, assetsOf, assetMatches } from "./asset-totals.mjs";
import { tightOf } from "./directory-health.mjs";
export const OPS_GROUP = "danzstak-owner";
export const OPS_DAYS = 14;
export const COUNTER_FIELDS = Object.freeze(["signups", "posts", "photos", "videos", "dailies", "roll", "epks", "smsSent", "smsFailed", "reports", "visitsLanding", "visitsUk", "visitsEu", "visitsGigs", "buildsStarted", "buildsFinished", "buildsStopped", "buildsUndone"]);
export const OPS_DAY_PREFIX = "ops#day#";

// Give credits (owner 2026-12-06: "i should be able to give accounts credits for the products", "to give minutes of
// translation and other credits"). Each product adds to the same balance a purchase does, in its own gifted* field, so
// refunds (which only ever look at purchased*) can never pay back a gift, and the owed-redesigns rule is untouched.
// An AI EPK given here comes with what a bought one comes with: its AI redesigns (3 every 24 hours) and 1 booking email.
// AI redesigns aren't sold or given on their own any more (owner 2026-12-07).
export const BOOKING_CREDITS_SLOT = "TOUR_MANAGER#BOOKING_EMAIL_CREDITS";
export const SIGNAL_SEND_SLOT = "SIGNAL_DIST#CREDITS";
export const SIGMUND_EXTRA_SLOT = "SIGMUND#EXTRA";
export const GIFT_PRODUCTS = Object.freeze({
  aiEpk: { max: 10, updates: q => [{ slot: "AI_EPK#CREDITS", add: { builds: q, giftedBuilds: q } }, { slot: BOOKING_CREDITS_SLOT, add: { credits: q, giftedCredits: q } }] },
  aiProfile: { max: 1, updates: q => [{ slot: "AI_PROFILE#CREDITS", add: { gifted: q } }] },
  aiShop: { max: 10, updates: q => [{ slot: "AI_SHOP#CREDITS", add: { gifted: q } }] },
  bookingEmails: { max: 100, updates: q => [{ slot: BOOKING_CREDITS_SLOT, add: { credits: q, giftedCredits: q } }], ledger: true },
  translationMinutes: { max: 600, updates: q => [{ partition: "call-translate#", slot: "trial", add: { giftedMinutes: q } }] },
  // Press release sends on The Signal's distribution (owner 2026-12-11: "need to be able to give credits for press
  // release distribution", "in the admin ops"). Sends wait on the account until distribution opens; one send = one
  // press release to the outlets that fit.
  signalSends: { max: 15, updates: q => [{ slot: SIGNAL_SEND_SLOT, add: { sends: q, gifted: q } }] },
  // Questions for Sigmund (owner 2026-12-27: "give me 20 question to send in gifts"): used once the member's free ones are gone, no end date.
  sigmundQuestions: { max: 200, updates: q => [{ slot: SIGMUND_EXTRA_SLOT, add: { gifted: q } }] }
});
export function giftPlan(product, quantity) {
  const spec = GIFT_PRODUCTS[product], q = Number(quantity);
  if (!spec || !Number.isInteger(q) || q < 1 || q > spec.max) return null;
  return { product, quantity: q, updates: spec.updates(q), ledger: Boolean(spec.ledger) };
}
// Act on a member (spec 49 part 2; owner 2026-12-06: "the admin panel should be able to restrict an account and reject a
// member"). Pause: the member can still sign in, read and download their data, but can't post, message or sell. Resume
// undoes it. Sign out everywhere ends every signed-in device. Remove waits for the Delete my account eraser (ACCT), so
// the server refuses it until then. Each action needs a reason from this list (a note is optional) and writes one line
// to the admin log. No sign-in-again: Admin works until the owner signs out (owner 18 Dec 2026).
export const MEMBER_ACTIONS = Object.freeze(["pause", "resume", "signout", "remove"]);
export const ACTION_REASONS = Object.freeze(["spam", "harassment", "scam", "impersonation", "copyright", "underage", "requested", "other"]);
export const RESTRICTION_PREFIX = "restrict#";
export const LOG_LIMIT = 100;
// Reports queue (spec 49 part 3): open reports, the ones waiting over a day first (oldest at the top), then the other
// open ones newest first, then the last closed ones. Close (nothing wrong) or Take down (the post goes through Delete
// everywhere, the author is told why in their language and can ask for one review by replying).
// Waitlist (spec 49 part 4): addresses oldest first. Let in sends the person a sign-up link and a pass that gets them past
// the 250-account limit once; Remove takes them off the list. Changing the limit itself stays an owner decision.
export const WAITLIST_ACTIONS = Object.freeze(["letin", "remove"]);
export const maskEmail = email => { const [name = "", domain = ""] = String(email || "").split("@"); return domain ? `${name.slice(0, 1)}•••@${domain}` : ""; };
export const REPORT_OVERDUE_MS = 24 * 60 * 60 * 1000;
export const REPORT_ACTIONS = Object.freeze(["close", "takedown"]);
export function orderReports(reports, nowMs) {
  const open = reports.filter(report => report.status === "open"), closed = reports.filter(report => report.status !== "open");
  const overdue = open.filter(report => nowMs - Date.parse(report.createdAt) > REPORT_OVERDUE_MS).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const recent = open.filter(report => !overdue.includes(report)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return [...overdue.map(report => ({ ...report, overdue: true })), ...recent, ...closed.sort((a, b) => String(b.closedAt || b.createdAt).localeCompare(String(a.closedAt || a.createdAt))).slice(0, 30)];
}
const ACCOUNT_ID = /^[a-f0-9-]{36}$/;
const REQUEST_ID = /^[a-f0-9-]{36}$/;
const OWNER_CACHE_MS = 5 * 60 * 1000;
const HEALTH_CACHE_MS = 2 * 60 * 1000;
const GITHUB_CACHE_MS = 10 * 60 * 1000;
const KEEP_DAYS = 120;

// Alarms (spec 49 part 5). The counts that alarms watch are also written as CloudWatch metrics in the embedded metric
// format: one JSON log line, which CloudWatch turns into a metric in the "DanzStak" namespace. No PutMetricData call, so
// no new permission, and no member data in the line (only numbers).
export const METRIC_NAMESPACE = "DanzStak";
export const ALARM_METRICS = Object.freeze({ signups: "Signups", smsSent: "SmsSent", smsFailed: "SmsFailed", reports: "Reports", signupsRefused: "SignupsRefusedFull" });
export function metricLine(counts, ms) {
  const values = Object.fromEntries(Object.entries(counts || {}).filter(([key, value]) => ALARM_METRICS[key] && Number.isInteger(value) && value > 0).map(([key, value]) => [ALARM_METRICS[key], value]));
  if (!Object.keys(values).length) return "";
  return JSON.stringify({ _aws: { Timestamp: ms, CloudWatchMetrics: [{ Namespace: METRIC_NAMESPACE, Dimensions: [[]], Metrics: Object.keys(values).map(Name => ({ Name, Unit: "Count" })) }] }, ...values });
}
// The alarms the health strip shows: only DanzStak's own (names starting "DanzStak-"), the ones firing first. null when
// they couldn't be read or aren't set up yet, so the page shows "--", never a false all-clear.
export function alarmsOf(list) {
  if (!Array.isArray(list)) return null;
  const ours = list.filter(alarm => /^DanzStak-[A-Za-z0-9-]{1,80}$/.test(String(alarm?.name || "")));
  return { total: ours.length, firing: ours.filter(alarm => alarm.state === "ALARM").map(alarm => alarm.name).sort() };
}
export const opsDay = ms => new Date(ms).toISOString().slice(0, 10);
export const opsDayId = day => OPS_DAY_PREFIX + day;
export const lastDays = (ms, count = OPS_DAYS) => Array.from({ length: count }, (_, index) => opsDay(ms - (count - 1 - index) * 86400000));

// Only counts that are whole, small and non-negative are ever added (a bad call can't write anything else).
export function cleanCounts(counts) {
  const clean = {};
  for (const field of COUNTER_FIELDS) {
    const value = Number(counts?.[field] || 0);
    if (Number.isInteger(value) && value > 0 && value <= 1000) clean[field] = value;
  }
  return clean;
}

// The days before the first day that has a record are unknown (null), not 0: the counters started on the day they were
// deployed. After that a day without a record had nothing happen.
export function seriesOf(days, records, field) {
  const first = days.findIndex(day => records[day]);
  return days.map((day, index) => first === -1 || index < first ? null : Number(records[day]?.[field] || 0));
}
const sumKnown = values => values.some(value => value !== null) ? values.reduce((total, value) => total + (value || 0), 0) : null;
export function summarise(series) {
  const week = series.slice(-7), prev = series.slice(-14, -7);
  // Last week is compared only when all seven of its days were counted: a part week would make a big false ▲.
  return { today: series[series.length - 1], week: sumKnown(week), prevWeek: prev.length === 7 && prev.every(value => value !== null) ? sumKnown(prev) : null, series };
}

// Members active over several days: the union of each day's hashes would need the same hash on every day, which the
// daily salt prevents on purpose. So "this week" is the highest single day, labelled as such on the page.
export function activeOf(days, records) {
  const series = seriesOf(days, records, "__none").map((value, index) => value === null ? null : Number(records[days[index]]?.activeCount || 0));
  const week = series.slice(-7).filter(value => value !== null);
  return { today: series[series.length - 1], busiestDayThisWeek: week.length ? Math.max(...week) : null, series };
}

// GROWTH part 3 (owner 2026-12-06): where people come from, counted. A link carries ?src=<tag>; a sign-up and a waitlist
// join add 1 to that tag's count for the day, and nothing else is kept about where a person came from. Unknown tags count
// as "other"; no tag at all as "direct". Tags: letters, digits and dashes, at most 24.
// "ref": a sign-up that came with a member's invite code (REFERRAL), whatever link it came from.
// "producthunt", "facebook", "youtube": the launch plan's links (LAUNCH-KIT, owner 17 Dec); Product Hunt goes up 24 Dec.
export const SOURCE_TAGS = Object.freeze(["sigmund", "card", "shop", "press", "bsky", "masto", "flyer", "epk", "pitch", "invite", "share", "tiktok", "instagram", "xmas-card", "uk", "eu", "prlog", "producthunt", "facebook", "signal", "gigs", "youtube", "ref", "mcp-claude", "mcp-chatgpt", "mcp-other"]);
export const SOURCE_KINDS = Object.freeze(["signup", "waitlist"]);
export const SOURCE_DAYS = 30;
// Page visits (owner 2026-12-09: "how many landing page hits", "put that in the admin panel"): the landing, UK and EU
// pages ask /signup/status once per browser tab with ?visit=<page>; only signed-out visitors reach that call, and a page
// that runs no script (most bots) never sends it. Nothing about the visitor is kept, only the day's count.
export const VISIT_FIELDS = Object.freeze({ landing: "visitsLanding", uk: "visitsUk", eu: "visitsEu", gigs: "visitsGigs" });
export const visitField = value => Object.hasOwn(VISIT_FIELDS, String(value || "")) ? VISIT_FIELDS[value] : "";
export function sourceTag(value) {
  const tag = String(value ?? "").trim().toLowerCase();
  if (!tag) return "direct";
  if (!/^[a-z0-9-]{1,24}$/.test(tag)) return "other";
  return SOURCE_TAGS.includes(tag) ? tag : "other";
}
export const sourceField = (kind, tag) => `src_${kind}_${tag}`;
const SOURCE_FIELD = /^src_(signup|waitlist)_([a-z0-9-]{1,24})$/;
// { signup: { week: { tag: n }, month: { tag: n } }, waitlist: … } from the last 30 days of daily records.
export function sourcesOf(days, records) {
  const result = Object.fromEntries(SOURCE_KINDS.map(kind => [kind, { week: {}, month: {} }]));
  const week = new Set(days.slice(-7));
  for (const day of days.slice(-SOURCE_DAYS)) {
    for (const [field, value] of Object.entries(records[day] || {})) {
      const found = SOURCE_FIELD.exec(field), count = Number(value);
      if (!found || !Number.isInteger(count) || count <= 0) continue;
      const [, kind, tag] = found, bucket = result[kind];
      bucket.month[tag] = (bucket.month[tag] || 0) + count;
      if (week.has(day)) bucket.week[tag] = (bucket.week[tag] || 0) + count;
    }
  }
  return result;
}

// The owner's own list stays out of every answer: it is only used to say yes or no.
export function createOps({
  authenticate, ownerSubs, corsHeaders, allowedOrigins, hasServer = () => false,
  getDay, addToDay, markActive, places, waitlist, epksPublished, lambdaHealth, emailHealth, githubRuns,
  findAccount = async () => null, listMembers = async () => [], accountExists = async () => false, balances = async () => null, giveCredits = async () => { throw new Error("not wired"); },
  foundingBackfill = async () => { throw new Error("not wired"); }, broughtBy = async () => new Map(),
  listReports = async () => [], postPreview = async () => null, closeReports = async () => { throw new Error("not wired"); }, takeDown = async () => { throw new Error("not wired"); },
  safetyList = null, safetyAct = null,
  readWaitlist = async () => [], letIn = async () => { throw new Error("not wired"); }, removeFromWaitlist = async () => { throw new Error("not wired"); },
  makeCodes = async () => { throw new Error("not wired"); }, listCodes = async () => [], cancelCode = async () => { throw new Error("not wired"); },
  restriction = async () => null, setRestriction = async () => { throw new Error("not wired"); }, signOutEverywhere = async () => { throw new Error("not wired"); }, readLog = async () => [],
  pressResults = null,
  campaignResults = null,
  readAlarms = async () => null, readPaymentChecks = async () => null, removeAccount = async () => { throw new Error("not wired"); },
  readAssetTotals = async () => null, listAssets = async () => [], listTaskAssets = async () => [], recountAssets = async () => { throw new Error("not wired"); }, business = async () => null,
  readTight = async () => null, recountTight = async () => null, fillCountries = async () => { throw new Error("not wired"); }, markDoubles = async () => { throw new Error("not wired"); }, moveOutAddresses = async () => { throw new Error("not wired"); },
  readOutlet = async () => ({ readable: false, reason: "unreachable" }), listOutlets = async () => [], saveOutlet = async () => { throw new Error("not wired"); }, outletUnreadable = async () => {}, searchWeb = null, outletQuota = async () => ({ ok: false }), inviteOutlet = async () => ({ status: 503, error: "Invites aren't switched on." }),
  sha256, clock = Date.now, log = () => {}, print = line => console.log(line)
}) {
  let owners = null, ownersAt = 0, health = null, healthAt = 0, github = null, githubAt = 0;
  const seenToday = new Set();

  async function isOwner(userId) {
    if (!userId) return false;
    if (!owners || clock() - ownersAt > OWNER_CACHE_MS) {
      try { owners = new Set(await ownerSubs()); ownersAt = clock(); }
      catch (error) { log("Owner list could not be read", error?.name || "Error"); if (!owners) return false; }
    }
    return owners.has(userId);
  }

  // Never fails the action it counts: a count that can't be written is only logged.
  async function bump(counts) {
    metric(counts);
    const clean = cleanCounts(counts);
    if (!Object.keys(clean).length) return;
    const day = opsDay(clock());
    try { await addToDay(opsDayId(day), clean, Math.floor(Date.parse(day) / 1000) + KEEP_DAYS * 86400); }
    catch (error) { log("Ops count could not be written", error?.name || "Error"); }
  }

  // A metric only (no daily count): e.g. a sign-up refused because every place is taken.
  function metric(counts) {
    try { const line = metricLine(counts, clock()); if (line) print(line); } catch { /* a metric never fails what it counts */ }
  }

  // GROWTH part 3: one more sign-up or waitlist join from this source today (never fails what it counts).
  async function source(kind, value) {
    if (!SOURCE_KINDS.includes(kind)) return;
    const day = opsDay(clock());
    try { await addToDay(opsDayId(day), { [sourceField(kind, sourceTag(value))]: 1 }, Math.floor(Date.parse(day) / 1000) + KEEP_DAYS * 86400); }
    catch (error) { log("Ops source count could not be written", error?.name || "Error"); }
  }

  async function active(userId) {
    if (!userId) return;
    const day = opsDay(clock()), hash = sha256(`ops-active:${day}:${userId}`).slice(0, 16);
    if (seenToday.has(day + hash)) return;
    if (seenToday.size > 5000) seenToday.clear();
    seenToday.add(day + hash);
    try { await markActive(opsDayId(day), hash, Math.floor(Date.parse(day) / 1000) + KEEP_DAYS * 86400); }
    catch (error) { log("Ops active mark could not be written", error?.name || "Error"); }
  }

  const settle = async (read, fallback = null) => { try { return await read(); } catch (error) { log("Ops reading unavailable", error?.name || "Error"); return fallback; } };

  async function summary() {
    const days = lastDays(clock()), monthDays = lastDays(clock(), SOURCE_DAYS);
    const records = Object.fromEntries((await Promise.all(monthDays.map(async day => [day, await settle(() => getDay(opsDayId(day)))]))).filter(([, record]) => record));
    if (!health || clock() - healthAt > HEALTH_CACHE_MS) {
      const [lambda, email, alarms] = await Promise.all([settle(lambdaHealth), settle(emailHealth), settle(readAlarms)]);
      health = { lambda, mail: email, alarms: alarmsOf(alarms) }; healthAt = clock();
    }
    if (!github || clock() - githubAt > GITHUB_CACHE_MS) { github = await settle(githubRuns); githubAt = clock(); }
    const [seats, waiting, epks, assetTotals, more, tightSaved, payments] = await Promise.all([settle(places), settle(waitlist), settle(epksPublished), settle(readAssetTotals), settle(business), settle(readTight), settle(readPaymentChecks)]);
    return {
      generatedAt: new Date(clock()).toISOString(),
      days,
      doors: { taken: seats?.taken ?? null, cap: seats?.cap ?? null, waitlist: waiting ?? null },
      totals: { epksPublished: epks ?? null, syncDevices: null, tribes: assetTotals?.business?.tribes ?? null, events: null, listings: more?.shopItems ?? null },
      counts: Object.fromEntries(COUNTER_FIELDS.map(field => [field, summarise(seriesOf(days, records, field))])),
      active: activeOf(days, records),
      sources: sourcesOf(monthDays, records),
      // Our assets (spec 49 Part 6): the directory by kind from running totals, the club splits from the last count,
      // and what is on DanzStak (members, EPKs; a business count nobody measures yet stays null, shown as "--").
      assets: {
        kinds: assetsOf(days, records, assetTotals),
        clubs: assetTotals?.clubs ?? null, countedAt: String(assetTotals?.countedAt || ""),
        business: { members: seats?.taken ?? null, waitlist: waiting ?? null, epksPublished: epks ?? null, epksVerified: more?.epksVerified ?? null, shopItems: more?.shopItems ?? null, shops: assetTotals?.business?.shops ?? null, fans: assetTotals?.business?.fans ?? null, tribes: assetTotals?.business?.tribes ?? null }
      },
      // A tight database (owner 2026-12-13: "make a tight dbase"): the last daily count, counts only, and its 14-day lines.
      tight: tightOf(days, records, tightSaved),
      money: null,
      // Payment records (payment-checks.mjs): Stripe payments refused because they did not fit their order, last 30 days.
      payments: payments ?? null,
      health: { ...health, deploy: github?.deploy ?? null, liveCheck: github?.liveCheck ?? null }
    };
  }

  const ROUTES = new Set(["/ops/summary", "/ops/me", "/ops/account", "/ops/credits", "/ops/members", "/ops/action", "/ops/log", "/ops/reports", "/ops/report", "/ops/waitlist", "/ops/codes", "/ops/assets", "/ops/outlets", "/ops/press", "/ops/campaigns", "/ops/tight", "/ops/founding-backfill"]);
  const POSTS = new Set(["/ops/credits", "/ops/action", "/ops/report", "/ops/tight", "/ops/founding-backfill"]);
  const nowSeconds = () => Math.floor(clock() / 1000);
  async function handle(event, method, path) {
    if (!ROUTES.has(path)) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (path === "/ops/waitlist" || path === "/ops/codes" || path === "/ops/assets" || path === "/ops/outlets" ? !["GET", "POST"].includes(method) : method !== (POSTS.has(path) ? "POST" : "GET")) return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    const owner = await isOwner(session.userId);
    if (path === "/ops/me") return reply(200, { owner, ...(hasServer(session.userId) ? { server: true } : {}) }); // server: this account runs a Sigmund Server, so the app shows its tab
    if (!owner) return reply(403, { error: "Not found" });
    if (path === "/ops/summary") return reply(200, await summary());

    // Press release results (queue OPS-PRESS): GET lists the releases with their counts; ?release=<id> adds its outlets.
    if (path === "/ops/press") {
      if (!pressResults) return reply(503, { error: "Press results aren't switched on." });
      const id = String(event.queryStringParameters?.release || "");
      try {
        if (!id) return reply(200, await pressResults.list());
        const found = await pressResults.release(id);
        return found ? reply(200, found) : reply(404, { error: "No such release." });
      } catch (error) { log("Press results could not be read", error?.name || "Error"); return reply(503, { error: "Couldn't load. Try again." }); }
    }

    // Campaign results (CAMPAIGN-RESULTS): GET lists every campaign with its counts; ?id=<campaign or all> adds the
    // breakdowns, Sigmund's lessons and, with &cross=a,b, two variables crossed. Counts only, never an address.
    if (path === "/ops/campaigns") {
      if (!campaignResults) return reply(503, { error: "Campaign results aren't switched on." });
      const id = String(event.queryStringParameters?.id || "").trim().toLowerCase();
      const cross = String(event.queryStringParameters?.cross || "").slice(0, 40);
      if (id && id !== "all" && !/^[a-z0-9-]{4,70}$/.test(id)) return reply(400, { error: "Choose a campaign." });
      try {
        if (!id) return reply(200, await campaignResults.list());
        const found = await campaignResults.campaign(id, cross);
        return found ? reply(200, found) : reply(404, { error: "No such campaign." });
      } catch (error) { log("Campaign results could not be read", error?.name || "Error"); return reply(503, { error: "Couldn't load. Try again." }); }
    }

    // One kind of the directory as a plain list (public business listings only), read when the owner opens a tile.
    if (path === "/ops/assets" && method === "GET") {
      // ?task=<id>: what Sigmund saved for one Admin task (finder.md Part 4, "See what he found"), every kind.
      if (event.queryStringParameters?.task !== undefined) {
        const task = String(event.queryStringParameters.task || "");
        if (!/^[a-f0-9]{12}$/.test(task)) return reply(400, { error: "Choose a task." });
        const query = String(event.queryStringParameters?.q || "").slice(0, 80);
        const rows = (await listTaskAssets(task)).filter(row => assetMatches(row, query)).sort((a, b) => String(b.firstSeenAt).localeCompare(String(a.firstSeenAt)));
        return reply(200, { task, total: rows.length, rows: rows.slice(0, LIST_LIMIT), more: rows.length > LIST_LIMIT });
      }
      const kind = assetKind(event.queryStringParameters?.kind);
      if (!kind) return reply(400, { error: "Choose a kind." });
      const query = String(event.queryStringParameters?.q || "").slice(0, 80);
      const rows = (await listAssets(kind)).filter(row => assetMatches(row, query)).sort((a, b) => String(b.firstSeenAt).localeCompare(String(a.firstSeenAt)));
      return reply(200, { kind, total: rows.length, rows: rows.slice(0, LIST_LIMIT), more: rows.length > LIST_LIMIT });
    }
    // Count again: read the directory once and set every running total (the one backfill, and later a check), and count
    // the tight database afresh. A tight count that fails leaves the last one and never fails the totals.
    if (path === "/ops/assets" && method === "POST") {
      try {
        const [counted, tight] = await Promise.all([recountAssets(), recountTight().catch(error => { log("Tight database could not be counted", error?.name || "Error"); return null; })]);
        return reply(200, { counted, tight: tight ? { rows: tight.rows ?? null, countedAt: String(tight.countedAt || "") } : null });
      }
      catch (error) { log("Assets could not be counted", error?.name || "Error"); return reply(503, { error: "That didn't count. Try again." }); }
    }

    // A tight database, the owner's fixes (spec 49 Parts 6b, 6c and 6d). Fill countries: the country read from each row's
    // own address, only where it says so plainly, only on rows with no country or regions. Mark doubles: each extra row of
    // a place listed twice, only in groups nothing contradicts, gets the key of the row that stays; nothing is merged or
    // deleted. Move out addresses: an address the owner's rule already settles (free mail, maybe-person, not on the
    // place's own site, the place gone) is removed, only while the row still holds it unverified. Counts come back;
    // never a row or an address.
    if (path === "/ops/tight") {
      let input = {};
      try { input = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return reply(400, { error: "Send JSON." }); }
      if (input?.action === "mark-doubles") {
        try {
          const done = await markDoubles();
          print(JSON.stringify({ ops: "mark-doubles", done: done.done, changed: done.changed, failed: done.failed, left: done.left }));
          return reply(200, { done: done.done, changed: done.changed, failed: done.failed, left: done.left, sure: done.sure, look: done.look });
        } catch (error) { log("Doubles could not be marked", error?.name || "Error"); return reply(503, { error: "That didn't mark. Try again." }); }
      }
      if (input?.action === "move-out-addresses") {
        try {
          const done = await moveOutAddresses();
          print(JSON.stringify({ ops: "move-out-addresses", done: done.done, changed: done.changed, failed: done.failed, left: done.left }));
          return reply(200, { done: done.done, changed: done.changed, failed: done.failed, left: done.left, moveOut: done.moveOut, recheck: done.recheck, blocked: done.blocked });
        } catch (error) { log("Addresses could not be moved out", error?.name || "Error"); return reply(503, { error: "That didn't move out. Try again." }); }
      }
      if (input?.action !== "fill-countries") return reply(400, { error: "Choose an action." });
      try {
        const done = await fillCountries();
        print(JSON.stringify({ ops: "fill-countries", filled: done.filled, changed: done.changed, failed: done.failed, left: done.left }));
        return reply(200, { filled: done.filled, changed: done.changed, failed: done.failed, left: done.left, fillable: done.fillable, byCountry: done.byCountry });
      } catch (error) { log("Countries could not be filled", error?.name || "Error"); return reply(503, { error: "That didn't fill. Try again." }); }
    }

    // The Signal's outlets (spec 53 part 1): the owner's desk, never shown to members. GET lists them; POST reads a site
    // (nothing saved), saves one as a candidate, re-checks one, or invites one (the only email to an outlet).
    if (path === "/ops/outlets" && method === "GET") {
      const rows = (await listOutlets()).sort((a, b) => String(b.firstSeenAt).localeCompare(String(a.firstSeenAt)));
      return reply(200, { total: rows.length, outlets: rows.slice(0, OUTLET_LIST_LIMIT), more: rows.length > OUTLET_LIST_LIMIT, kinds: OUTLET_KINDS, channels: OUTLET_CHANNELS, statuses: OUTLET_STATUSES, recheckDays: RECHECK_DAYS });
    }
    if (path === "/ops/outlets") {
      let input = {};
      try { input = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return reply(400, { error: "Bad request." }); }
      const action = String(input.action || "");
      if (action === "read") {
        if (!outletHost(input.website)) return reply(400, { error: "Type the outlet's website." });
        const found = await readOutlet(input.website).catch(() => ({ readable: false, reason: "unreachable" }));
        return reply(200, { found });
      }
      if (action === "save" || action === "recheck") {
        let outlet = cleanOutlet(input.outlet || {});
        if (!outlet) return reply(400, { error: "Type the outlet's website." });
        let found = null;
        if (action === "recheck") {
          found = await readOutlet(outlet.website).catch(() => ({ readable: false, reason: "unreachable" }));
          if (!found.readable) { await outletUnreadable(outlet.venueKey); return reply(200, { found, outlet: null }); }
          outlet = cleanOutlet({ ...input.outlet, name: found.name, submissionUrl: found.submissionUrl, contactEmail: found.contactEmail || input.outlet?.contactEmail, channel: found.channel, sourceUrl: found.sourceUrl });
        }
        try { return reply(200, { found, outlet: await saveOutlet(outlet, session.userId) }); }
        catch (error) {
          if (error?.name === "ConditionalCheckFailedException") return reply(409, { error: "That site is already in the directory as something else." });
          log("Outlet not saved", error?.name || "Error"); return reply(503, { error: "That didn't save. Try again." });
        }
      }
      // The invite (spec 53 part 2): one Yes/No email to one outlet, ever. The outlet's own published news address only.
      if (action === "invite") {
        const key = String(input.key || "");
        if (!/^outlet:[a-z0-9.-]{3,253}$/.test(key)) return reply(400, { error: "Bad request." });
        try { const { status, ...rest } = await inviteOutlet(key, session.userId); return reply(status, rest); }
        catch (error) { log("Outlet not invited", error?.name || "Error"); return reply(503, { error: "The invite didn't send. Try again in a minute." }); }
      }
      // Add by name (spec 53 part 1c). "paste" counts one paste of up to 500 names (20 a day); "names" checks up to 10
      // of them. The names arrive here only to be searched: they are never stored, logged or sent back except as the
      // owner's own list on screen. Only what each outlet's own site says is saved.
      if (action === "paste" || action === "names") {
        const genre = String(input.genre || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40), kind = PASTE_KINDS.includes(input.kind) ? input.kind : "";
        if (!kind || genre.length === 1) return reply(400, { error: "Pick a kind." }); // a genre is optional (owner 17 Dec: news outlets don't need one)
        if (action === "paste") {
          const count = Number(input.count);
          if (!Number.isInteger(count) || count < 1 || count > PASTE_MAX_NAMES) return reply(400, { error: "Paste 1 to 500 names, one per line." });
          const quota = await outletQuota("pastes", 1, PASTES_PER_DAY);
          if (!quota.ok) return reply(429, { error: "That's 20 pastes today. Paste more tomorrow.", limit: "pastes" });
          return reply(200, { pastesLeft: Math.max(0, PASTES_PER_DAY - quota.used) });
        }
        const names = Array.isArray(input.names) ? input.names.slice(0, NAMES_PER_CALL).map(name => String(name || "").slice(0, 160)) : [];
        if (!names.length) return reply(400, { error: "Bad request." });
        if (!searchWeb) return reply(503, { error: "Web search isn't switched on." });
        const quota = await outletQuota("names", names.length, NAMES_PER_DAY);
        if (!quota.ok) return reply(429, { error: "Sigmund checked 1,000 names today. He carries on tomorrow.", limit: "names" });
        const deadline = clock() + 22000;
        const results = await Promise.all(names.map(async name => {
          let timer;
          const done = await Promise.race([
            checkOutletName(name, { genre, kind }, { search: searchWeb, read: readOutlet, now: clock() }).catch(() => ({ status: "later" })),
            new Promise(resolve => { timer = setTimeout(() => resolve({ status: "later" }), Math.max(0, deadline - clock())); })
          ]).finally(() => clearTimeout(timer));
          if (done.status !== "kept") return { status: done.status };
          try { return { status: "kept", outlet: await saveOutlet(done.outlet, session.userId, "Sigmund, outlet's website") }; }
          catch (error) { return { status: error?.name === "ConditionalCheckFailedException" ? "not_found" : "later" }; }
        }));
        return reply(200, { results, namesLeft: Math.max(0, NAMES_PER_DAY - quota.used) });
      }
      return reply(400, { error: "Bad request." });
    }

    // Every member: name, @username, joined, newest first, and who brought them with an invite code (REFERRAL).
    // No email, phone or anything private.
    if (path === "/ops/members") {
      const [everyone, brought] = await Promise.all([listMembers(), settle(broughtBy, new Map())]);
      const members = everyone.filter(member => ACCOUNT_ID.test(member.userId || "")).map(member => ({ id: member.userId, name: String(member.name || "").slice(0, 80), handle: String(member.handle || "").slice(0, 40), joined: String(member.joined || ""), active: member.active !== false, paused: member.paused === true, ...(member.codePending === true ? { codePending: true } : {}) }));
      const byId = new Map(members.map(member => [member.id, member]));
      for (const member of members) {
        const inviter = byId.get(brought.get(member.id));
        if (inviter) member.broughtBy = { id: inviter.id, name: inviter.name, handle: inviter.handle };
      }
      members.sort((a, b) => b.joined.localeCompare(a.joined));
      return reply(200, { members, total: members.length });
    }

    // Find an account by email or @username. Only what the owner needs to be sure it's the right person.
    if (path === "/ops/account") {
      const query = String(event.queryStringParameters?.q || "").trim().slice(0, 254);
      if (query.replace(/^@/, "").length < 2) return reply(400, { error: "Type an email or @username." });
      const account = await findAccount(query);
      if (!account || !ACCOUNT_ID.test(account.userId || "")) return reply(404, { error: "No account found." });
      const held = await settle(() => restriction(account.userId));
      return reply(200, { account: { id: account.userId, name: String(account.name || ""), handle: String(account.handle || ""), joined: String(account.joined || ""), ...(account.codePending === true ? { codePending: true } : {}), paused: held?.status === "paused", pausedAt: held?.status === "paused" ? String(held.at || "") : "" }, balances: await settle(() => balances(account.userId)), products: Object.fromEntries(Object.entries(GIFT_PRODUCTS).map(([key, spec]) => [key, { max: spec.max }])), reasons: ACTION_REASONS });
    }

    // The waitlist, oldest first: the owner sees the addresses (to know who they are letting in), nothing else.
    if (path === "/ops/waitlist" && method === "GET") {
      const rows = (await readWaitlist()).filter(row => row && /^[a-f0-9]{64}$/.test(row.id || "") && typeof row.createdAt === "string").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return reply(200, { waiting: rows.filter(row => !row.letInAt).map(row => ({ id: row.id, email: String(row.email || ""), language: String(row.language || "en"), at: row.createdAt })), letIn: rows.filter(row => row.letInAt).map(row => ({ id: row.id, email: String(row.email || ""), at: row.createdAt, letInAt: row.letInAt })).slice(-30).reverse() });
    }

    // Gift codes: never the code itself (only its last four), what it gives, its state, who used it and when.
    if (path === "/ops/codes" && method === "GET") {
      const [rows, members] = await Promise.all([listCodes(), settle(listMembers, [])]);
      const names = new Map((members || []).map(member => [member.userId, member]));
      const now = clock();
      const codes = rows.filter(row => row && /^[a-f0-9]{64}$/.test(row.id || "") && GIFT_KINDS[row.kind] && typeof row.createdAt === "string").sort((a, b) => b.createdAt.localeCompare(a.createdAt) || String(a.tail).localeCompare(String(b.tail))).slice(0, 500).map(row => {
        const who = names.get(row.redeemedBy) || {};
        const state = row.state === "redeemed" || row.state === "cancelled" ? row.state : Date.parse(row.expiresAt) > now ? "unused" : "expired";
        return { id: row.id, kind: row.kind, tail: String(row.tail || ""), state, createdAt: row.createdAt, expiresAt: String(row.expiresAt || ""), redeemedAt: String(row.redeemedAt || ""), redeemedBy: state === "redeemed" && row.redeemedBy ? { id: row.redeemedBy, name: String(who.name || ""), handle: String(who.handle || "") } : null };
      });
      const count = state => codes.filter(code => code.state === state).length;
      return reply(200, { codes, unused: count("unused"), redeemed: count("redeemed"), kinds: Object.keys(GIFT_KINDS), maxBatch: MAX_BATCH, defaultDays: DEFAULT_DAYS, maxDays: MAX_DAYS });
    }

    // The reports queue: what was reported, why, the reporter's words, and the post itself so the owner can judge.
    if (path === "/ops/reports") {
      const [reports, members] = await Promise.all([listReports(), settle(listMembers, [])]);
      const names = new Map((members || []).map(member => [member.userId, member]));
      const ordered = orderReports(reports.filter(report => report && ACCOUNT_ID.test(report.reportId || "") && typeof report.createdAt === "string"), clock());
      const perPost = new Map();
      for (const report of reports) if (report?.status === "open" && report.postId) perPost.set(report.postId, (perPost.get(report.postId) || 0) + 1);
      const previews = new Map(await Promise.all([...new Set(ordered.filter(report => report.status === "open" && report.postId).map(report => report.postId))].map(async postId => [postId, await settle(() => postPreview(postId))])));
      const out = ordered.map(report => {
        const author = names.get(report.reportedUserId) || {}, preview = report.postId && report.status === "open" ? previews.get(report.postId) : null;
        return {
          id: report.reportId, status: report.status, outcome: String(report.outcome || ""), overdue: report.overdue === true, reason: String(report.reason || ""), details: String(report.details || "").slice(0, 500), at: report.createdAt,
          target: report.targetType === "group" ? { type: "tribe", groupId: String(report.groupId || "") } : report.targetType === "gig" ? { type: "gig", text: String(report.gigText || "").slice(0, 300) } : { type: "post", postId: String(report.postId || ""), gone: report.status === "open" && !preview, text: String(preview?.text || "").slice(0, 300), mediaType: String(preview?.mediaType || ""), mediaUrl: String(preview?.mediaUrl || ""), reports: perPost.get(report.postId) || 0 },
          author: report.reportedUserId && ACCOUNT_ID.test(report.reportedUserId) ? { id: report.reportedUserId, name: String(author.name || ""), handle: String(author.handle || "") } : null
        };
      });
      // MEDIA-SAFETY: what the automatic check found. If it can't be read, the reports still show and the page says so.
      const safety = safetyList ? await settle(() => safetyList(members || []), null) : [];
      return reply(200, { reports: out, safety: safety || [], safetyUnread: safety === null, open: out.filter(report => report.status === "open").length + (safety || []).filter(row => row.status === "waiting").length });
    }

    // The admin log, newest first: what was done, to whom (name and @username only), by whom, why, when.
    if (path === "/ops/log") {
      const [lines, members] = await Promise.all([readLog(), settle(listMembers, [])]);
      const names = new Map((members || []).map(member => [member.userId, member]));
      const entries = lines.filter(line => line && typeof line.createdAt === "string").sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, LOG_LIMIT).map(line => {
        const who = names.get(line.accountId) || {}, by = names.get(line.by) || {};
        return { action: String(line.action || ""), product: String(line.product || ""), quantity: Number(line.quantity) || 0, reason: String(line.reason || ""), note: String(line.note || "").slice(0, 200), at: line.createdAt, account: { id: String(line.accountId || ""), name: String(who.name || ""), handle: String(who.handle || "") }, by: String(by.name || by.handle || "") };
      });
      return reply(200, { entries });
    }

    // Give credits: one product, a whole number up to its limit, a reason. Each request id is used once, so a double
    // tap never gives twice, and every gift is written to the admin log with who gave it.
    let body = {};
    try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return reply(400, { error: "Bad request." }); }
    if (path === "/ops/action") return await memberAction(body, session, reply);
    if (path === "/ops/report" && body.safetyId !== undefined) {
      const requestId = String(body.requestId || "");
      if (!safetyAct || !REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
      try {
        const done = await safetyAct({ id: String(body.safetyId), action: String(body.action || ""), requestId, by: session.userId, members: await listMembers() });
        return done.error ? reply(done.status, { error: done.error }) : reply(200, done);
      } catch (error) {
        if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already done." });
        log("Safety action could not be saved", error?.name || "Error");
        return reply(503, { error: "That didn't save. Try again." });
      }
    }
    if (path === "/ops/report") return await reportAction(body, session, reply);
    if (path === "/ops/waitlist") return await waitlistAction(body, session, reply);
    if (path === "/ops/codes") return await codesAction(body, session, reply);
    // The founding member gift for every member already in (founding-gift.mjs), each once: safe to run again.
    if (path === "/ops/founding-backfill") {
      try { return reply(200, await foundingBackfill({ by: session.userId })); }
      catch (error) { log("Founding gift backfill failed", error?.name || "Error"); return reply(503, { error: "That didn't run. Try again." }); }
    }
    const plan = giftPlan(body.product, body.quantity);
    if (!plan) return reply(400, { error: "Choose a product and how many." });
    const accountId = String(body.accountId || ""), requestId = String(body.requestId || ""), note = String(body.note || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200);
    if (!ACCOUNT_ID.test(accountId) || !REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
    if (!note) return reply(400, { error: "Add a reason." });
    if (!await accountExists(accountId)) return reply(404, { error: "No account found." });
    try { await giveCredits({ accountId, plan, note, by: session.userId, requestId, at: new Date(clock()).toISOString() }); }
    catch (error) {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already given." });
      log("Credits could not be given", error?.name || "Error");
      return reply(503, { error: "That didn't save. Try again." });
    }
    return reply(200, { given: { product: plan.product, quantity: plan.quantity }, balances: await settle(() => balances(accountId)) });
  }

  async function memberAction(body, session, reply) {
    const action = String(body.action || ""), accountId = String(body.accountId || ""), requestId = String(body.requestId || ""), reason = String(body.reason || "");
    const note = String(body.note || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200);
    if (!MEMBER_ACTIONS.includes(action) || !ACCOUNT_ID.test(accountId) || !REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
    if (!ACTION_REASONS.includes(reason)) return reply(400, { error: "Pick a reason." });
    if (accountId === session.userId) return reply(400, { error: "That's your own account." });
    if (await isOwner(accountId)) return reply(400, { error: "An owner account can't be paused or signed out from here." });
    if (!await accountExists(accountId)) return reply(404, { error: "No account found." });
    const at = new Date(clock()).toISOString(), entry = { action, accountId, reason, note, by: session.userId, requestId, at };
    // Remove: the account is erased now, with no wait (Delete my account's eraser). A big account may need the hourly
    // run to finish; the answer says so.
    if (action === "remove") {
      try { const result = await removeAccount(entry); return reply(200, { done: "remove", erased: Boolean(result?.erased) }); }
      catch (error) { log("Account could not be removed", error?.name || "Error"); return reply(503, { error: "That didn't save. Try again." }); }
    }
    try {
      if (action === "signout") entry.devices = await signOutEverywhere(entry);
      else await setRestriction({ ...entry, paused: action === "pause" });
    } catch (error) {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already done." });
      log("Member action could not be saved", error?.name || "Error");
      return reply(503, { error: "That didn't save. Try again." });
    }
    const held = await settle(() => restriction(accountId));
    return reply(200, { done: action, paused: held?.status === "paused", ...(action === "signout" ? { devices: Number(entry.devices) || 0 } : {}) });
  }

  async function waitlistAction(body, session, reply) {
    const action = String(body.action || ""), id = String(body.id || ""), requestId = String(body.requestId || "");
    if (!WAITLIST_ACTIONS.includes(action) || !/^[a-f0-9]{64}$/.test(id) || !REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
    const row = (await readWaitlist()).find(item => item.id === id);
    if (!row) return reply(404, { error: "Not on the waitlist." });
    if (action === "letin" && row.letInAt) return reply(409, { error: "Already let in." });
    const at = new Date(clock()).toISOString(), entry = { action: action === "letin" ? "waitlist_let_in" : "waitlist_remove", accountId: "", reason: "other", note: maskEmail(row.email), by: session.userId, requestId, at, row };
    try { await (action === "letin" ? letIn : removeFromWaitlist)(entry); }
    catch (error) {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already done." });
      log("Waitlist action could not be saved", error?.name || "Error");
      return reply(503, { error: "That didn't save. Try again." });
    }
    return reply(200, { done: action });
  }

  // Make a batch (one product, 1-25 codes, 1-365 days, default 60) or cancel one unused code. The codes come back only
  // in this answer, once; the table keeps only their keyed hashes.
  async function codesAction(body, session, reply) {
    const action = String(body.action || ""), requestId = String(body.requestId || "");
    if (!REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
    const at = new Date(clock()).toISOString();
    if (action === "make") {
      const kind = String(body.kind || ""), count = Number(body.count), days = body.days === undefined || body.days === "" ? DEFAULT_DAYS : Number(body.days);
      if (!GIFT_KINDS[kind]) return reply(400, { error: "Choose what the codes give." });
      if (!Number.isInteger(count) || count < 1 || count > MAX_BATCH) return reply(400, { error: "Make 1 to 25 codes at a time." });
      if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) return reply(400, { error: "Codes last 1 to 365 days." });
      const expiresAt = new Date(clock() + days * 86400000).toISOString();
      try {
        const codes = await makeCodes({ kind, count, expiresAt, by: session.userId, requestId, at });
        return reply(200, { made: codes.length, kind, expiresAt, codes });
      } catch (error) {
        if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already done." });
        log("Gift codes could not be made", error?.name || "Error");
        return reply(503, { error: "That didn't save. Try again." });
      }
    }
    if (action === "cancel") {
      const id = String(body.id || "");
      if (!/^[a-f0-9]{64}$/.test(id)) return reply(400, { error: "Bad request." });
      const row = (await listCodes()).find(item => item.id === id);
      if (!row) return reply(404, { error: "No such code." });
      if (row.state !== "unused") return reply(409, { error: row.state === "redeemed" ? "That code was already used." : "Already done." });
      try { await cancelCode({ id, row, by: session.userId, requestId, at }); }
      catch (error) {
        if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "That code was already used." });
        log("Gift code could not be cancelled", error?.name || "Error");
        return reply(503, { error: "That didn't save. Try again." });
      }
      return reply(200, { done: "cancel" });
    }
    return reply(400, { error: "Bad request." });
  }

  async function reportAction(body, session, reply) {
    const action = String(body.action || ""), reportId = String(body.reportId || ""), requestId = String(body.requestId || "");
    const note = String(body.note || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200);
    if (!REPORT_ACTIONS.includes(action) || !ACCOUNT_ID.test(reportId) || !REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
    const reports = await listReports(), report = reports.find(item => item.reportId === reportId);
    if (!report) return reply(404, { error: "Report not found." });
    if (report.status !== "open") return reply(409, { error: "Already done." });
    const at = new Date(clock()).toISOString();
    // Every open report on the same post closes together, so one take-down clears the queue for that post.
    const together = report.gigId ? reports.filter(item => item.status === "open" && item.gigId === report.gigId) : report.postId ? reports.filter(item => item.status === "open" && item.postId === report.postId) : [report];
    const entry = { action: action === "takedown" ? "take_down" : "close_report", accountId: ACCOUNT_ID.test(report.reportedUserId || "") ? report.reportedUserId : "", reason: String(report.reason || "other"), note, by: session.userId, requestId, at, reportIds: together.map(item => item.reportId), postId: String(report.postId || "") };
    try {
      if (action === "takedown") {
        if (!report.postId && !report.gigId) return reply(400, { error: "Only a post can be taken down here." });
        const result = await takeDown({ ...entry, ...(report.gigId ? { gigId: report.gigId } : {}), reports: together });
        if (result?.gone !== true) return reply(503, { error: "The post is still being removed. Try again." });
      }
      await closeReports({ ...entry, reports: together, outcome: action === "takedown" ? "taken_down" : "closed" });
    } catch (error) {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already done." });
      log("Report action could not be saved", error?.name || "Error");
      return reply(503, { error: "That didn't save. Try again." });
    }
    return reply(200, { done: action, closed: together.length });
  }

  return { handle, bump, metric, active, source, isOwner, summary };
}
