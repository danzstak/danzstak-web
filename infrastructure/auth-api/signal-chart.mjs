// DanzStak Chart - Weekly, in The Signal (owner 2026-12-25: "units sold only, for artists who turn it on for a release. Off by default …
// Rank on Bazaar sales. Show artist-reported sales beside them without moving the rank … Count at most 4 units per buyer, per release,
// per week, and never the seller's own purchases … No chart until 10 releases from 5 artists qualify"). Spec: docs/tasks/68-my-numbers.md.
//
//   GET /signal/chart[?week=YYYY-MM-DD]   the newest published week (or that one); { chart: null } until there is one
//
// A week runs Friday to Thursday (UTC days). The hourly schedule publishes the week that ended, once, on Friday from 17:00 UTC. A
// published week stays as it was, but a release its artist takes off, or whose account is deleted, is blanked everywhere at once.
// Rows in the tours table: signal-chart-in / <member> (has a release switched on) and signal-chart / WEEK#<Friday>.
const S = value => ({ S: String(value) }), DAY = 86400000;
export const CHART_IN = "signal-chart-in", CHART = "signal-chart", WEEK_PREFIX = "WEEK#";
export const CHART_RULES = Object.freeze({ perBuyer: 4, releases: 10, artists: 5, places: 40, startsAtUtc: 17 });
const iso = at => new Date(at).toISOString().slice(0, 10), plain = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

// The last whole Friday-to-Thursday week before today.
export function closedWeek(now) {
  const today = Date.parse(iso(now)), sinceFriday = (new Date(today).getUTCDay() + 2) % 7, friday = today - sinceFriday * DAY;
  return { from: iso(friday - 7 * DAY), to: iso(friday - DAY) };
}
// sales: [{ releaseId, buyer, units }] of one seller in one week. → units by release: 4 at most for one buyer, the seller's own out.
export function countedUnits(sales, seller) {
  const each = new Map(), total = new Map();
  for (const { releaseId, buyer, units } of sales) { if (!releaseId || !buyer || buyer === seller || !Number.isInteger(units) || units < 1) continue; const key = `${releaseId}|${buyer}`; each.set(key, Math.min(CHART_RULES.perBuyer, (each.get(key) || 0) + units)); }
  for (const [key, units] of each) { const releaseId = key.slice(0, key.indexOf("|")); total.set(releaseId, (total.get(releaseId) || 0) + units); }
  return total;
}
// rows: [{ member, releaseId, title, artist, units, shows }], before: last week's entries. → the chart, or null while too few qualify.
// Units from the Bazaar alone make the rank; the same number is the same rank. "5 artists" = 5 names and 5 accounts, so one account
// can't fill it with made-up names.
export function rankChart(rows, before = []) {
  const sold = rows.filter(row => row.units > 0 && row.title && row.artist);
  if (sold.length < CHART_RULES.releases || new Set(sold.map(row => plain(row.artist) || row.artist)).size < CHART_RULES.artists || new Set(sold.map(row => row.member)).size < CHART_RULES.artists) return null;
  sold.sort((a, b) => b.units - a.units || a.title.localeCompare(b.title, "en") || a.releaseId.localeCompare(b.releaseId)); let rank = 0;
  return sold.slice(0, CHART_RULES.places).map((row, index) => { if (!index || row.units !== sold[index - 1].units) rank = index + 1; const last = before.find(entry => entry.member === row.member && entry.releaseId === row.releaseId)?.rank; return { rank, member: row.member, releaseId: row.releaseId, title: row.title, artist: row.artist, units: row.units, shows: Number.isInteger(row.shows) ? row.shows : null, ...(last ? { last } : {}) }; });
}
// Taken off: the place stays, everything about the release and the member goes. releases: the ids to take off, or null for all of theirs.
export function blank(entries, member, releases = null) {
  let changed = false; const next = entries.map(entry => { if (entry.member !== member || releases && !releases.includes(entry.releaseId)) return entry; changed = true; return { rank: entry.rank, off: true }; });
  return changed ? next : null;
}
const entriesOf = item => { try { const plan = JSON.parse(item.plan.S); return Array.isArray(plan.entries) ? plan.entries : []; } catch { return []; } };

// salesOf(member, from, to) → [{ releaseId, title, artist, units, shows }] for the releases switched on (my-numbers.mjs); hidden(member):
// paused, or waiting to be deleted.
export function createSignalChart({ db, commands, toursTable, corsHeaders, salesOf, hidden = async () => false, newId, clock = Date.now }) {
  const { PutItemCommand, DeleteItemCommand, QueryCommand } = commands, key = (userId, sk) => ({ userId: S(userId), tourId: S(sk) }); let kept = { until: 0, weeks: [] };
  async function all(partition, extra = {}) {
    const items = []; let from; do { const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": S(partition) }, ConsistentRead: true, ...extra, ...(from ? { ExclusiveStartKey: from } : {}) })); items.push(...(page.Items || [])); from = page.LastEvaluatedKey; } while (from); return items;
  }
  const weekRow = (week, entries, revision) => ({ ...key(CHART, WEEK_PREFIX + week.from), name: S(`Chart ${week.from}`), plan: S(JSON.stringify({ from: week.from, to: week.to, entries })), revision: S(revision), updatedAt: S(new Date(clock()).toISOString()) });
  // Which of a member's releases are on: a row while there is one, no row when there is none. Those just taken off leave every week.
  async function setMember(member, on, takenOff = []) {
    if (on) await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(CHART_IN, member), since: S(iso(clock())) } })); else await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key(CHART_IN, member) }));
    if (takenOff.length) await takeOff(member, takenOff);
  }
  async function takeOff(member, releases = null) {
    kept.until = 0;
    for (const found of await all(CHART)) for (let item = found, tries = 0; item && tries < 4; tries += 1) {
      const entries = blank(entriesOf(item), member, releases); if (!entries) break; const { from, to } = JSON.parse(item.plan.S);
      try { await db.send(new PutItemCommand({ TableName: toursTable, Item: weekRow({ from, to }, entries, newId(16)), ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(item.revision.S) } })); break; }
      catch (error) { if (error?.name !== "ConditionalCheckFailedException" || tries === 3) throw error; item = (await all(CHART)).find(row => row.tourId.S === found.tourId.S); }
    }
  }
  // Once a week. A run that doesn't get through every member in its time writes nothing and starts again next hour: never half a chart.
  async function publish({ deadline }) {
    const now = clock(), at = new Date(now); if (at.getUTCDay() !== 5 || at.getUTCHours() < CHART_RULES.startsAtUtc) return null;
    const week = closedWeek(now), weeks = await all(CHART); if (weeks.some(item => item.tourId.S === WEEK_PREFIX + week.from)) return null;
    const rows = []; for (const { tourId } of await all(CHART_IN)) { if (clock() > deadline) return { unfinished: true }; if (await hidden(tourId.S)) continue; for (const row of await salesOf(tourId.S, week.from, week.to)) rows.push({ ...row, member: tourId.S }); }
    const before = weeks.find(item => item.tourId.S === WEEK_PREFIX + iso(Date.parse(week.from) - 7 * DAY)), entries = rankChart(rows, before ? entriesOf(before) : []);
    // Too few: an empty week is noted, so it isn't counted again every hour, and nothing is shown.
    try { await db.send(new PutItemCommand({ TableName: toursTable, Item: weekRow(week, entries || [], newId(16)), ConditionExpression: "attribute_not_exists(tourId)" })); } catch (error) { if (error?.name === "ConditionalCheckFailedException") return null; throw error; }
    kept.until = 0; return { published: entries ? entries.length : 0 };
  }
  async function shown() {
    if (kept.until > clock()) return kept.weeks;
    const weeks = (await all(CHART, { ScanIndexForward: false })).map(item => ({ week: item.tourId.S.slice(WEEK_PREFIX.length), to: JSON.parse(item.plan.S).to, entries: entriesOf(item) })).filter(week => week.entries.length), gone = new Map();
    for (const member of new Set(weeks.flatMap(week => week.entries.map(entry => entry.member)).filter(Boolean))) gone.set(member, await hidden(member));
    kept = { until: clock() + 60000, weeks: weeks.map(week => ({ ...week, entries: week.entries.map(entry => entry.off || gone.get(entry.member) ? { rank: entry.rank, off: true } : { rank: entry.rank, last: entry.last || null, title: entry.title, artist: entry.artist, units: entry.units, shows: entry.shows }) })) }; return kept.weeks;
  }
  async function handle(event) {
    const headers = { ...corsHeaders(event.headers?.origin), "content-type": "application/json", "cache-control": "public, max-age=60" }, weeks = await shown(), asked = String(event.queryStringParameters?.week || "");
    const chart = asked ? weeks.find(week => week.week === asked) : weeks[0]; if (asked && !chart) return { statusCode: 404, headers, body: JSON.stringify({ error: "There is no chart for that week." }) };
    return { statusCode: 200, headers, body: JSON.stringify({ chart: chart ? { from: chart.week, to: chart.to, entries: chart.entries } : null, weeks: weeks.slice(0, 60).map(week => week.week) }) };
  }
  return { handle, publish, setMember, takeOff };
}
