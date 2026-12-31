// Press release results on Admin → Watch (queue OPS-PRESS; owner 2026-12-11: "this should go into the danzstak ops",
// "so we can see who publishes"; 2026-12-12: "need to find out what ones are good and what ones are not", "monitor the
// release to see how good the signal press wire is", "in the ops there should be press release results").
//
// Everything here is read only. Claude's sends and daily monitor write the rows; this module only reads them:
//   sends       DANZSTAK-Tours userId "press-<release>", tourId "<host>" (sentAt, language, wave, state)
//   published   DANZSTAK-Tours userId "press-<release>-published", tourId "<host>" (url, publishedAt, language, foundAt)
//   answers     DANZSTAK-VenueDirectory "outlet:<host>" (name, regions, outletStatus, joinedAt, leftAt, signalGrade, signalGradeWhy)
//   wire        sessions table "ops#press#<release>" (the monitor's wire numbers)
// Nothing returned is an email address, a token or a message id: only an outlet's name, its website's host and counts.

export const PRESS_RELEASES = Object.freeze([
  Object.freeze({ id: "2026-12-24", title: "DanzStak launch", distributedBy: "The Signal", distributedOn: "2026-12-11", releaseDate: "2026-12-24",
    // The FOR IMMEDIATE RELEASE waves (12 Dec) went out as a press release under this headline; the held wave is the Signal send.
    pressTitle: "DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands",
    // Every headline it really went out under (data/press/launch-2026-12-24-sent.json "titles": v1, v2, and v3, which v4,
    // v5 and v6 kept). The watch counts a page as this release's pickup only by one of these (sigmund-watch.mjs pickupFor).
    // A translation is added here only once it is checked against what was sent, never guessed.
    headlines: Object.freeze([
      "DanzStak, the Premier Social Network for Art, Opens Its Doors on Christmas Eve",
      "New Music Social Network DanzStak Opens Dec. 24 for Artists Leaving Billionaire-Owned Platforms",
      "DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands",
      // The 14 Dec immediate wave (w5now) and the wave dated 24 Dec (v7), added 24 Dec 2026 from the sent record's titles.
      "DanzStak, a Social Network for Artists and Makers, Opens Dec. 24",
      "DanzStak Opens Dec. 24 With a Press Kit Builder, Booking Tools and a Shop for Independent Artists"
    ]) }),
  // Sigmund opens to other AI apps (21 Dec, FOR IMMEDIATE RELEASE): v1 went to the first outlets, v2 to the rest
  // (data/press/2026-12-21-sent.json "headlines"). Owner 24 Dec: "and see who publishes".
  Object.freeze({ id: "2026-12-21", title: "Sigmund opens to other AI apps", distributedBy: "The Signal", distributedOn: "2026-12-21", releaseDate: "2026-12-21",
    pressTitle: "DanzStak Opens Sigmund, Its Booking Agent Tool and Music Business Assistant, to Other AI Apps",
    headlines: Object.freeze([
      "DanzStak Opens Its Music Business Assistant, Sigmund, to Other AI Apps",
      "DanzStak Opens Sigmund, Its Booking Agent Tool and Music Business Assistant, to Other AI Apps"
    ]) }),
  // The launch story from The Signal (30 Dec, FOR IMMEDIATE RELEASE), mailed by Sigmund's press sender to every verified
  // outlet, each dated the day it goes out (press-autosend.mjs). Owner 31 Dec 2026: "have for imeadiate release on the
  // press release and see who actually publishes the press release". Its send rows are copied from the sender's ledger
  // into "press-signal-2026-12-30"; each outlet is checked 3 and 7 days after its own send day.
  Object.freeze({ id: "signal-2026-12-30", title: "DanzStak launch story", distributedBy: "The Signal", distributedOn: "2026-12-30", releaseDate: "2026-12-30",
    pressTitle: "DanzStak Launches in San Francisco as the All-in-One Toolkit to Get Independent Artists on Stage and in the Press",
    headlines: Object.freeze([
      "DanzStak Launches in San Francisco as the All-in-One Toolkit to Get Independent Artists on Stage and in the Press"
    ]) })
]);
export const PRESS_DAYS = 14;
export const GOOD_GRADES = Object.freeze(["publisher", "verified"]);
export const NOT_GOOD_GRADES = Object.freeze(["mirror", "dead", "no", "ignored"]);
export const GRADES = Object.freeze([...GOOD_GRADES, ...NOT_GOOD_GRADES, "silent"]);
// The wire numbers the monitor writes on "ops#press#<release>"; anything else on that record is left out.
export const WIRE_FIELDS = Object.freeze(["sent", "delivered", "deliveredPct", "bounced", "complaints", "yes", "published", "pickupPct", "mirror", "pickupChecked", "pickupLeft", "pickupFirstLeft", "pickupSecondLeft"]);

export const pressRelease = id => PRESS_RELEASES.find(release => release.id === String(id || "")) || null;
export const sendsPartition = id => `press-${id}`;
export const publishedPartition = id => `press-${id}-published`;
export const wireId = id => `ops#press#${id}`;
const HOST = /^[a-z0-9][a-z0-9.-]{0,251}[a-z0-9]$/;
export const cleanHost = value => { const host = String(value || "").trim().toLowerCase(); return HOST.test(host) && host.includes(".") ? host : ""; };
const s = (item, name) => typeof item?.[name]?.S === "string" ? item[name].S : "";
const n = (item, name) => item?.[name]?.N !== undefined && Number.isFinite(Number(item[name].N)) ? Number(item[name].N) : null;
const https = value => /^https:\/\/[^\s"<>]+$/i.test(String(value || "")) ? String(value).slice(0, 600) : "";
const isoDay = value => { const time = Date.parse(value || ""); return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : ""; };

// good / not_good / not_yet from the outlet's signalGrade.
export function gradeGroup(grade) {
  if (GOOD_GRADES.includes(grade)) return "good";
  if (NOT_GOOD_GRADES.includes(grade)) return "not_good";
  return "not_yet";
}
// Yes / No / none from the outlet's answer to The Signal.
export function answerOf(status) {
  if (status === "joined") return "yes";
  if (status === "left") return "no";
  return "none";
}

// One outlet row. Only the fields listed here leave the server (never contactEmail, inviteToken or messageId).
export function outletRow(host, send, outlet, published) {
  const status = s(outlet, "outletStatus"), answer = answerOf(status);
  const grade = GRADES.includes(s(outlet, "signalGrade")) ? s(outlet, "signalGrade") : "silent";
  const state = s(send, "state");
  const wave = n(send, "wave");
  const regions = s(outlet, "regions") || (Array.isArray(outlet?.regions?.SS) ? outlet.regions.SS.join(", ") : "");
  return {
    host,
    name: s(outlet, "name") || host,
    language: s(send, "language") || s(published, "language"),
    region: regions.slice(0, 120),
    sentAt: s(send, "sentAt"),
    wave: Number.isInteger(wave) && wave > 0 ? wave : 1,
    format: s(send, "format") === "immediate" ? "immediate" : "held",
    bounced: state === "bounced",
    complaint: state === "complained" || state === "complaint",
    answer,
    answeredAt: answer === "yes" ? s(outlet, "joinedAt") : answer === "no" ? s(outlet, "leftAt") : "",
    published: published ? { url: https(s(published, "url")), publishedAt: s(published, "publishedAt") || s(published, "foundAt") } : null,
    grade,
    group: gradeGroup(grade),
    gradeWhy: s(outlet, "signalGradeWhy").slice(0, 200)
  };
}

export function wireOf(item) {
  if (!item) return null;
  const wire = {};
  for (const field of WIRE_FIELDS) { const value = n(item, field); if (value !== null) wire[field] = value; }
  const updatedAt = s(item, "updatedAt"), pickupRunAt = s(item, "pickupRunAt");
  return Object.keys(wire).length ? { ...wire, ...(updatedAt ? { updatedAt } : {}), ...(pickupRunAt ? { pickupRunAt } : {}) } : null;
}

// The days of the line, oldest first, ending today (UTC).
export function lastDays(now, count = PRESS_DAYS) {
  const end = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
  return Array.from({ length: count }, (_, index) => new Date(end - (count - 1 - index) * 86400000).toISOString().slice(0, 10));
}

// When to look for published pieces (owner 2026-12-12: "it wont be published right away", "should check after 3 days then
// again 7 days"): 3 and 7 days after the day a wave may be published. A wave sent FOR IMMEDIATE RELEASE counts from the
// day it was sent; a held wave from the release date. Until a check has run, the page shows its date, never a bare 0.
export const CHECK_DAYS = Object.freeze([3, 7]);
const plusDays = (day, days) => { const time = Date.parse(`${day}T12:00:00Z`); return Number.isFinite(time) ? new Date(time + days * 86400000).toISOString().slice(0, 10) : ""; };
export function checksOf(format, firstSentAt, releaseDate) {
  const base = format === "immediate" ? isoDay(firstSentAt) : releaseDate;
  return base ? { from: base, firstCheck: plusDays(base, CHECK_DAYS[0]), secondCheck: plusDays(base, CHECK_DAYS[1]) } : { from: "", firstCheck: "", secondCheck: "" };
}

// Counts for one release from its outlet rows. The monitor's bounce count wins when it has one (it reads SES's tag);
// otherwise the rows' own state is counted.
export function summaryOf(release, rows, wire, now) {
  const days = lastDays(now);
  const count = test => rows.filter(test).length;
  const perDay = dates => { const tally = Object.fromEntries(days.map(day => [day, 0])); for (const day of dates) if (day in tally) tally[day] += 1; return days.map(day => tally[day]); };
  const waves = [...new Set(rows.map(row => row.wave))].sort((a, b) => a - b).map(wave => {
    const of = rows.filter(row => row.wave === wave), firstSentAt = of.map(row => row.sentAt).filter(Boolean).sort()[0] || "";
    const format = of.some(row => row.format === "immediate") ? "immediate" : "held";
    return { wave, sent: of.length, firstSentAt, format, ...checksOf(format, firstSentAt, release.releaseDate) };
  });
  // One campaign per way it went out (owner 12 Dec: "danzstak did run a press release"): the held wave(s) are the Signal
  // send, the FOR IMMEDIATE RELEASE wave(s) the press release. Each with its own counts and every wave's check dates.
  const campaigns = [["signal", "held", release.title], ["press", "immediate", release.pressTitle || release.title]].map(([kind, format, title]) => {
    const mine = waves.filter(wave => wave.format === format), inWave = new Set(mine.map(wave => wave.wave));
    const of = rows.filter(row => inWave.has(row.wave));
    if (!of.length) return null;
    return { kind, title, sent: of.length, yes: of.filter(row => row.answer === "yes").length, published: of.filter(row => row.published).length, bounced: of.filter(row => row.bounced).length, firstSentAt: mine.map(wave => wave.firstSentAt).filter(Boolean).sort()[0] || "", waves: mine };
  }).filter(Boolean);
  // The monitor writes the wire record once a day; a wave sent after it makes its counts old. Then the rows count.
  const newestSend = rows.map(row => row.sentAt).filter(Boolean).sort().pop() || "";
  const stale = Boolean(wire && newestSend && (!wire.updatedAt || wire.updatedAt < newestSend));
  const wireNow = stale ? { ...wire, sent: rows.length, bounced: count(row => row.bounced), stale: true } : wire;
  return {
    ...release,
    sent: rows.length,
    yes: count(row => row.answer === "yes"),
    no: count(row => row.answer === "no"),
    noAnswer: count(row => row.answer === "none"),
    published: count(row => row.published),
    bounced: stale ? count(row => row.bounced) : wire?.bounced ?? count(row => row.bounced),
    complaints: stale ? count(row => row.complaint) : wire?.complaints ?? count(row => row.complaint),
    good: count(row => row.group === "good"),
    notGood: count(row => row.group === "not_good"),
    notYet: count(row => row.group === "not_yet"),
    waves,
    campaigns,
    days,
    yesSeries: perDay(rows.filter(row => row.answer === "yes").map(row => isoDay(row.answeredAt))),
    publishedSeries: perDay(rows.filter(row => row.published).map(row => isoDay(row.published.publishedAt))),
    wire: wireNow
  };
}

// Good first, then not yet, then not good; inside each, published, then Yes, then newest send.
const ORDER = { good: 0, not_yet: 1, not_good: 2 };
export const sortRows = rows => rows.slice().sort((a, b) => (ORDER[a.group] - ORDER[b.group]) || (Number(Boolean(b.published)) - Number(Boolean(a.published))) || ((b.answer === "yes") - (a.answer === "yes")) || String(b.sentAt).localeCompare(String(a.sentAt)) || a.name.localeCompare(b.name));

// readPartition(partition) → Tours items; readOutlets(hosts) → { host: directory item }; readWire(id) → sessions item.
export function createPressResults({ readPartition, readOutlets, readWire, clock = Date.now, log = () => {} }) {
  const settle = async (read, fallback) => { try { return await read(); } catch (error) { log("Press results unavailable", error?.name || "Error"); return fallback; } };
  async function rowsOf(release) {
    const [sends, published] = await Promise.all([readPartition(sendsPartition(release.id)), settle(() => readPartition(publishedPartition(release.id)), [])]);
    const byHost = new Map();
    for (const item of sends || []) { const host = cleanHost(s(item, "tourId")); if (host) byHost.set(host, item); }
    const pieces = new Map();
    for (const item of published || []) { const host = cleanHost(s(item, "tourId")); if (host) pieces.set(host, item); }
    const outlets = byHost.size ? await settle(() => readOutlets([...byHost.keys()]), {}) : {};
    return sortRows([...byHost.entries()].map(([host, send]) => outletRow(host, send, outlets?.[host] || null, pieces.get(host) || null)));
  }
  async function release(id) {
    const found = pressRelease(id);
    if (!found) return null;
    const [rows, wireItem] = await Promise.all([rowsOf(found), settle(() => readWire(wireId(found.id)), null)]);
    return { summary: summaryOf(found, rows, wireOf(wireItem), clock()), outlets: rows };
  }
  async function list() {
    const all = await Promise.all(PRESS_RELEASES.map(async item => (await release(item.id)).summary));
    return { releases: all };
  }
  return { list, release };
}
