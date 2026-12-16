// Campaign results (queue CAMPAIGN-RESULTS, spec docs/tasks/63-campaign-results.md). Owner 16 Dec 2026: "Need to stay on
// top of these press releases", "In the adminops there should be a whole newsletter tracking of results", "Sigmund needs
// to be able to correlate the variations in the data and pick and choose which types of releases get the most
// interaction", "Correlations of variables", then "yes turn on tracking, all newsletter, do your idea for 1. 2. 3." and
// "News covers all types of email campaign. Keep data on all campaigns".
//
// Three jobs, all counts:
//   1. events(records)  SES events (through SNS) for mail sent on the DanzStakCampaigns configuration set, tagged
//      DanzStakCampaign=<campaign id> and DanzStakSend=<send key>: delivery, bounce, complaint, reject, open and click
//      land on that send's row. Idempotent by the SNS message id. An event never creates a row.
//   2. campaign(id)     one campaign (or "all") broken down by kind, version, language, region, audience, wave, the
//      San Francisco hour and weekday it went out, with each group's size and its rates; two variables crossed on ask.
//   3. lessonsOf(rows)  Sigmund's comparison: once a group has MIN_GROUP delivered sends, which groups get the most
//      interaction (and the most bounces) against the rest, with a plain significance test, and what he would try next.
//      A suggestion only: every send still waits for the owner's yes to the exact release, sender and list.
//
// Rows live where the press sends already live: DANZSTAK-Tours, userId = the campaign id, tourId = the send key (an
// outlet's website host, or "r-" and a hash for a person). The managing session writes a row BEFORE each send (the
// variables: version, language, region, audience, wave, sentAt) and the SES message id after it. This module stores no
// address, no IP, no user agent and no link: a click keeps only its link tag (ses:tags on our own links).

export const CAMPAIGN_SET = "DanzStakCampaigns";
export const CAMPAIGN_TAG = "DanzStakCampaign";
export const SEND_TAG = "DanzStakSend";
export const INDEX_PARTITION = "campaigns";
export const KINDS = Object.freeze(["press", "signal", "news", "card", "outreach"]);
export const CAMPAIGN_ID = /^(press|signal|news|card|outreach)-[a-z0-9][a-z0-9-]{2,58}$/;
// The launch release went out before tracking was on (DanzStakTourManager): delivery is "not bounced", no opens or clicks.
export const LEGACY = Object.freeze([
  Object.freeze({ id: "press-2026-12-24", title: "DanzStak launch", kind: "press", tracked: false, startedAt: "2026-12-11", publishedPartition: "press-2026-12-24-published" })
]);
// Claude's choices (not the owner's): a group needs 30 delivered sends before Sigmund compares it; |z| ≥ 1.96 is "clear".
export const MIN_GROUP = 30;
export const CLEAR_Z = 1.96;
export const MAX_SEEN = 200;
export const MAX_ROWS = 20000;
export const DIMENSIONS = Object.freeze(["kind", "campaign", "version", "language", "region", "audience", "wave", "hour", "weekday"]);
const EVENT_TYPES = Object.freeze({ delivery: "delivered", bounce: "bounced", complaint: "complained", reject: "rejected", open: "opened", click: "clicked" });

const HOST = /^[a-z0-9][a-z0-9.-]{0,251}[a-z0-9]$/;
export const cleanHost = value => { const host = String(value || "").trim().toLowerCase(); return HOST.test(host) && host.includes(".") && !host.includes("..") ? host : ""; };
// SES tag values may not carry every character a host has, so a host's dots travel as underscores (a host has none).
export const sendTag = key => String(key || "").replace(/\./g, "_");
export function sendKeyOf(tagValue) {
  const value = String(tagValue || "").trim().toLowerCase();
  if (/^r-[a-f0-9]{16,64}$/.test(value)) return value;
  return cleanHost(value.replace(/_/g, "."));
}
export const campaignIdOf = value => { const id = String(value || "").trim().toLowerCase(); return CAMPAIGN_ID.test(id) || LEGACY.some(item => item.id === id) ? id : ""; };
const LINK_TAG = /^[a-z0-9][a-z0-9_-]{0,23}$/;
const isoOf = value => { const time = Date.parse(value || ""); return Number.isFinite(time) ? new Date(time).toISOString() : ""; };

// One SES event as this module keeps it, or null when it isn't ours (wrong set, no tags, a type we don't count).
export function eventOf(record) {
  let note;
  try { note = JSON.parse(record?.Sns?.Message || ""); } catch { return null; }
  const tags = note?.mail?.tags || {};
  const campaign = campaignIdOf(tags[CAMPAIGN_TAG]?.[0]), send = sendKeyOf(tags[SEND_TAG]?.[0]);
  const set = String(tags["ses:configuration-set"]?.[0] || "");
  const type = EVENT_TYPES[String(note?.eventType || note?.notificationType || "").toLowerCase()];
  const snsId = String(record?.Sns?.MessageId || "");
  if (!campaign || !send || set !== CAMPAIGN_SET || !type || !/^[A-Za-z0-9-]{8,80}$/.test(snsId)) return null;
  const detail = note[type === "delivered" ? "delivery" : type === "opened" ? "open" : type === "clicked" ? "click" : type === "bounced" ? "bounce" : type === "complained" ? "complaint" : "reject"] || {};
  const at = isoOf(detail.timestamp) || isoOf(note?.mail?.timestamp) || "";
  const messageId = String(note?.mail?.messageId || "").slice(0, 120);
  const event = { campaign, send, type, at, snsId, messageId };
  if (type === "bounced") event.permanent = String(detail.bounceType || "").toLowerCase() === "permanent";
  if (type === "clicked") {
    const link = Object.keys(detail.linkTags || {}).map(name => String(name).toLowerCase()).find(name => LINK_TAG.test(name) && !name.startsWith("ses"));
    event.link = link || "";
  }
  return event;
}
export const isCampaignRecord = record => Boolean(eventOf(record));

// The DynamoDB UpdateItem for one event (without TableName). The condition keeps it to rows that exist, to the message
// the row was sent as, and to SNS messages not seen before (SNS may deliver one twice).
export function updateFor(event) {
  const names = { "#seen": "seen", "#at": "lastEventAt" }, values = { ":sid": { SS: [event.snsId] }, ":sidS": { S: event.snsId }, ":at": { S: event.at || new Date(0).toISOString() }, ":max": { N: String(MAX_SEEN) } };
  const set = ["#at = :at"], add = ["#seen :sid"];
  const first = field => { names[`#${field}`] = field; set.push(`#${field} = if_not_exists(#${field}, :at)`); };
  if (event.type === "delivered") first("deliveredAt");
  if (event.type === "bounced") {
    if (event.permanent) { first("bouncedAt"); names["#state"] = "state"; values[":bounced"] = { S: "bounced" }; set.push("#state = :bounced"); }
    else first("softBouncedAt");
  }
  if (event.type === "complained") { first("complainedAt"); names["#state"] = "state"; values[":complained"] = { S: "complained" }; set.push("#state = :complained"); }
  if (event.type === "rejected") { first("rejectedAt"); names["#state"] = "state"; values[":rejected"] = { S: "rejected" }; set.push("#state = :rejected"); }
  if (event.type === "opened" || event.type === "clicked") {
    const [stamp, count] = event.type === "opened" ? ["openedAt", "opens"] : ["clickedAt", "clicks"];
    first(stamp);
    names[`#${count}`] = count; values[":one"] = { N: "1" }; add.push(`#${count} :one`);
    if (event.type === "clicked" && event.link) { names["#link"] = `click_${event.link}`; add.push("#link :one"); }
  }
  let condition = "attribute_exists(userId) AND (attribute_not_exists(#seen) OR (NOT contains(#seen, :sidS) AND size(#seen) < :max))";
  if (event.messageId) { names["#mid"] = "messageId"; values[":mid"] = { S: event.messageId }; condition += " AND (attribute_not_exists(#mid) OR #mid = :mid)"; }
  return {
    Key: { userId: { S: event.campaign }, tourId: { S: event.send } },
    UpdateExpression: `SET ${set.join(", ")} ADD ${add.join(", ")}`,
    ConditionExpression: condition,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values
  };
}

// ---- reading -------------------------------------------------------------------------------------------------------

const s = (item, name) => typeof item?.[name]?.S === "string" ? item[name].S : "";
const n = (item, name) => item?.[name]?.N !== undefined && Number.isFinite(Number(item[name].N)) ? Number(item[name].N) : 0;
const SF = "America/Los_Angeles";
let hourFormat = null, dayFormat = null;
// The hour and weekday a send went out, San Francisco time (owner 14 Dec: "its always san francisco time").
export function sfHour(iso) {
  const time = Date.parse(iso || ""); if (!Number.isFinite(time)) return "";
  hourFormat ||= new Intl.DateTimeFormat("en-US", { timeZone: SF, hour: "2-digit", hourCycle: "h23" });
  return `${hourFormat.format(new Date(time)).padStart(2, "0")}:00`;
}
export function sfWeekday(iso) {
  const time = Date.parse(iso || ""); if (!Number.isFinite(time)) return "";
  dayFormat ||= new Intl.DateTimeFormat("en-US", { timeZone: SF, weekday: "short" });
  return dayFormat.format(new Date(time));
}
// A directory region line ("United States", "US Midwest (Michigan)", "Ethiopia · Addis Ababa") as one country-ish group.
export function regionOf(value) {
  const first = String(value || "").split(/[·,;|]/)[0].replace(/\(.*?\)/g, "").trim();
  if (!first) return "";
  if (/^(us|u\.s\.?|usa)\b/i.test(first) || /^united states/i.test(first)) return "United States";
  if (/^(uk|u\.k\.?)\b/i.test(first) || /^united kingdom/i.test(first)) return "United Kingdom";
  return first.slice(0, 40);
}
const audienceOf = (row, outlet) => {
  const own = s(row, "audience"); if (own) return own.slice(0, 30);
  if (outlet?.zine?.BOOL === true) return "zine";
  return s(outlet, "outletKind").slice(0, 30);
};

// One send as the breakdowns see it. tracked: the campaign went out on DanzStakCampaigns, so opens and clicks count.
export function sendOf(item, campaign, outlet = null, published = false) {
  const state = s(item, "state");
  const bounced = Boolean(s(item, "bouncedAt")) || state === "bounced";
  const complained = Boolean(s(item, "complainedAt")) || state === "complained" || state === "complaint";
  const rejected = Boolean(s(item, "rejectedAt")) || state === "rejected";
  const delivered = campaign.tracked ? Boolean(s(item, "deliveredAt")) : !bounced && !rejected;
  const answer = s(outlet, "outletStatus");
  const yes = Boolean(s(item, "yesAt")) || answer === "joined";
  const replied = Boolean(s(item, "repliedAt")) || yes || answer === "left";
  const opened = campaign.tracked ? Boolean(s(item, "openedAt")) : null;
  const clicked = campaign.tracked ? Boolean(s(item, "clickedAt")) : null;
  const sentAt = s(item, "sentAt");
  const wave = n(item, "wave");
  // The launch release: the held wave went as the Signal send, the FOR IMMEDIATE RELEASE waves as the press release
  // (a row without a format is the held wave, as in press-results.mjs).
  const kind = campaign.kind === "press" && !campaign.tracked && s(item, "format") !== "immediate" ? "signal" : campaign.kind;
  return {
    campaign: campaign.id, kind,
    version: (s(item, "version") || s(item, "title") || "").slice(0, 30),
    language: s(item, "language").slice(0, 8).toLowerCase(),
    region: regionOf(s(item, "region") || s(outlet, "regions")),
    audience: audienceOf(item, outlet),
    wave: wave > 0 ? String(wave) : "",
    hour: sfHour(sentAt), weekday: sfWeekday(sentAt), sentAt,
    tracked: Boolean(campaign.tracked),
    delivered, bounced, complained, rejected, opened, clicked,
    opens: n(item, "opens"), clicks: n(item, "clicks"),
    replied, yes, published: Boolean(published),
    interacted: Boolean(clicked) || replied || yes || Boolean(published)
  };
}

const pct = (part, whole) => whole ? Math.round(part / whole * 1000) / 10 : null;
// Counts and rates for a set of sends. Rates are over delivered sends (bounces over sends); opens and clicks only when
// every send in the group was tracked, else null ("not tracked").
export function totalsOf(rows) {
  const count = test => rows.filter(test).length;
  const sends = rows.length, delivered = count(row => row.delivered), tracked = rows.length > 0 && rows.every(row => row.tracked);
  const trackedDelivered = rows.filter(row => row.tracked && row.delivered);
  const opened = count(row => row.opened === true), clicked = count(row => row.clicked === true);
  const totals = {
    sends, delivered, bounced: count(row => row.bounced), complained: count(row => row.complained),
    opened: tracked ? opened : null, clicked: tracked ? clicked : null,
    replied: count(row => row.replied), yes: count(row => row.yes), published: count(row => row.published), interacted: count(row => row.interacted)
  };
  return {
    ...totals,
    rates: {
      delivered: pct(delivered, sends), bounced: pct(totals.bounced, sends), complained: pct(totals.complained, sends),
      opened: tracked ? pct(opened, trackedDelivered.length) : null, clicked: tracked ? pct(clicked, trackedDelivered.length) : null,
      replied: pct(totals.replied, delivered), yes: pct(totals.yes, delivered), published: pct(totals.published, delivered), interacted: pct(totals.interacted, delivered)
    }
  };
}

// The groups of one variable, biggest first. A send without a value for it falls in "" (shown as "Not known").
export function groupsOf(rows, dimension) {
  if (!DIMENSIONS.includes(dimension)) return [];
  const groups = new Map();
  for (const row of rows) { const key = String(row[dimension] ?? ""); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row); }
  return [...groups.entries()].map(([value, of]) => ({ value, ...totalsOf(of) })).sort((a, b) => b.sends - a.sends || a.value.localeCompare(b.value));
}
// Two variables crossed (owner: "Correlations of variables"): one cell per pair that has sends.
export function crossOf(rows, first, second) {
  if (!DIMENSIONS.includes(first) || !DIMENSIONS.includes(second) || first === second) return null;
  const cells = new Map();
  for (const row of rows) { const key = `${row[first] ?? ""}\u0000${row[second] ?? ""}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(row); }
  return { first, second, cells: [...cells.entries()].map(([key, of]) => { const [a, b] = key.split("\u0000"); return { [first]: a, [second]: b, ...totalsOf(of) }; }).sort((a, b) => b.sends - a.sends) };
}

// Two-proportion z: is this group's rate different from the rest's? 0 when either side is empty or nothing varies.
export function zOf(hitsA, totalA, hitsB, totalB) {
  if (!totalA || !totalB) return 0;
  const pooled = (hitsA + hitsB) / (totalA + totalB), spread = Math.sqrt(pooled * (1 - pooled) * (1 / totalA + 1 / totalB));
  return spread ? Math.round((hitsA / totalA - hitsB / totalB) / spread * 100) / 100 : 0;
}

// What Sigmund reads from the groups. Per variable, among groups with MIN_GROUP delivered sends: the one with the most
// interaction against the rest, and the one with the most bounces against the rest. "clear" only past CLEAR_Z; below it,
// the line says it may be chance. Clicks are the firm measure; opens are a guide (mail apps load the picture by themselves).
const LESSON_DIMENSIONS = ["kind", "version", "language", "region", "audience", "hour", "weekday"];
export function lessonsOf(rows) {
  const lessons = [];
  for (const dimension of LESSON_DIMENSIONS) {
    const eligible = groupsOf(rows, dimension).filter(group => group.value && group.delivered >= MIN_GROUP);
    if (eligible.length < 2) continue;
    const pool = { delivered: eligible.reduce((sum, group) => sum + group.delivered, 0), interacted: eligible.reduce((sum, group) => sum + group.interacted, 0), sends: eligible.reduce((sum, group) => sum + group.sends, 0), bounced: eligible.reduce((sum, group) => sum + group.bounced, 0) };
    const best = eligible.slice().sort((a, b) => (b.interacted / b.delivered) - (a.interacted / a.delivered) || b.delivered - a.delivered)[0];
    if (pool.interacted > 0) {
      const z = zOf(best.interacted, best.delivered, pool.interacted - best.interacted, pool.delivered - best.delivered);
      lessons.push({ about: "interaction", dimension, value: best.value, rate: pct(best.interacted, best.delivered), rest: pct(pool.interacted - best.interacted, pool.delivered - best.delivered), size: best.delivered, z, clear: z >= CLEAR_Z });
    }
    const worst = eligible.slice().sort((a, b) => (b.bounced / b.sends) - (a.bounced / a.sends) || b.sends - a.sends)[0];
    if (pool.bounced > 0) {
      const z = zOf(worst.bounced, worst.sends, pool.bounced - worst.bounced, pool.sends - worst.sends);
      if (z > 0) lessons.push({ about: "bounces", dimension, value: worst.value, rate: pct(worst.bounced, worst.sends), rest: pct(pool.bounced - worst.bounced, pool.sends - worst.sends), size: worst.sends, z, clear: z >= CLEAR_Z });
    }
  }
  return lessons.sort((a, b) => Number(b.clear) - Number(a.clear) || b.z - a.z);
}
// What Sigmund would try next: the clear winner for each variable he can choose (kind, version, hour, weekday, audience).
// Without a clear winner he says to send two versions side by side. A suggestion; the owner says yes to every send.
export function nextOf(lessons, rows) {
  const pick = {};
  for (const dimension of ["kind", "version", "audience", "hour", "weekday"]) {
    const lesson = lessons.find(item => item.about === "interaction" && item.dimension === dimension && item.clear);
    if (lesson) pick[dimension] = lesson.value;
  }
  const delivered = rows.filter(row => row.delivered).length;
  return { ...pick, enough: Object.keys(pick).length > 0, delivered, minGroup: MIN_GROUP, waitsForOwner: true };
}

export function summaryOf(campaign, rows) {
  const times = rows.map(row => row.sentAt).filter(Boolean).sort();
  return { id: campaign.id, title: campaign.title, kind: campaign.kind, tracked: Boolean(campaign.tracked), firstSentAt: times[0] || "", lastSentAt: times[times.length - 1] || "", ...totalsOf(rows) };
}

// readIndex() → Tours items of the "campaigns" partition (tourId = id; title, kind, tracked, startedAt)
// readPartition(partition) → Tours items        readOutlets(hosts) → { host: directory item }
// readSend(campaign, send) → Tours item | null    apply(updateParams) → UpdateItem; throws ConditionalCheckFailedException
// readNewsletters() → [{ id, subject, sentAt, sent, bounced, complained, opens, tapped, unsubs }] (DanzStak's own, counts only)
export function createCampaignResults({ readIndex, readPartition, readOutlets, readSend, apply, readNewsletters = async () => [], log = () => {} }) {
  const settle = async (read, fallback) => { try { return await read(); } catch (error) { log("Campaign results: a read failed", error?.name || "Error"); return fallback; } };

  async function events(records) {
    const tally = { applied: 0, duplicate: 0, mismatch: 0, unmatched: 0, failed: 0 };
    for (const record of records || []) {
      const event = eventOf(record);
      if (!event) continue;
      try { await apply(updateFor(event)); tally.applied += 1; }
      catch (error) {
        if (error?.name !== "ConditionalCheckFailedException") { tally.failed += 1; log("Campaign event not stored", error?.name || "Error"); continue; }
        const row = await settle(() => readSend(event.campaign, event.send), null);
        if (!row) { tally.unmatched += 1; log("Campaign event for a send with no row", event.type); }
        else if (event.messageId && s(row, "messageId") && s(row, "messageId") !== event.messageId) { tally.mismatch += 1; log("Campaign event for another message", event.type); }
        else tally.duplicate += 1;
      }
    }
    return tally;
  }

  async function campaigns() {
    const stored = await settle(readIndex, []);
    const list = (stored || []).map(item => ({ id: campaignIdOf(s(item, "tourId")), title: s(item, "title").slice(0, 120), kind: KINDS.includes(s(item, "kind")) ? s(item, "kind") : "outreach", tracked: item?.tracked?.BOOL !== false, startedAt: s(item, "startedAt"), publishedPartition: s(item, "publishedPartition") })).filter(item => item.id);
    for (const legacy of LEGACY) if (!list.some(item => item.id === legacy.id)) list.push({ ...legacy });
    return list.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
  }
  async function rowsOf(campaign) {
    const items = (await readPartition(campaign.id) || []).slice(0, MAX_ROWS);
    const hosts = [...new Set(items.map(item => cleanHost(s(item, "tourId"))).filter(Boolean))];
    const [outlets, published] = await Promise.all([
      hosts.length ? settle(() => readOutlets(hosts), {}) : {},
      campaign.publishedPartition ? settle(() => readPartition(campaign.publishedPartition), []) : []
    ]);
    const pieces = new Set((published || []).map(item => cleanHost(s(item, "tourId"))).filter(Boolean));
    return items.map(item => { const host = cleanHost(s(item, "tourId")); return sendOf(item, campaign, host ? outlets?.[host] || null : null, Boolean(host && pieces.has(host))); });
  }
  async function list() {
    const all = await campaigns();
    const each = await Promise.all(all.map(async campaign => ({ campaign, rows: await settle(() => rowsOf(campaign), []) })));
    const rows = each.flatMap(item => item.rows);
    const newsletters = await settle(readNewsletters, []);
    return { campaigns: each.map(({ campaign, rows: of }) => summaryOf(campaign, of)), all: summaryOf({ id: "all", title: "", kind: "", tracked: false }, rows), newsletters: newsletters || [], minGroup: MIN_GROUP };
  }
  // id: a campaign id or "all"; cross: two DIMENSIONS to cross ("version,language").
  async function campaign(id, cross = "") {
    const all = await campaigns();
    const chosen = id === "all" ? all : all.filter(item => item.id === id);
    if (!chosen.length) return null;
    const rows = (await Promise.all(chosen.map(item => settle(() => rowsOf(item), [])))).flat();
    const summary = id === "all" ? summaryOf({ id: "all", title: "", kind: "", tracked: false }, rows) : summaryOf(chosen[0], rows);
    const breakdowns = Object.fromEntries(DIMENSIONS.filter(dimension => id === "all" || dimension !== "campaign").map(dimension => [dimension, groupsOf(rows, dimension)]));
    const [first, second] = String(cross || "").split(",").map(part => part.trim());
    const lessons = lessonsOf(rows);
    return { summary, breakdowns, cross: first && second ? crossOf(rows, first, second) : null, lessons, next: nextOf(lessons, rows), minGroup: MIN_GROUP };
  }
  return { events, list, campaign, campaigns };
}
