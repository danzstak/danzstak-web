// Sigmund's memory, filled once from what is already known (docs/sigmund-training/finder.md, Part 3: "a one-time copy
// fills it from the directory's verdicts, the sigmund#seen: and sigmund#run# items", dry run first, by the managing
// session). Without it he would read again, on his first runs, the 15,000+ places checked by hand in the last weeks.
//
// This module only shapes the items; it reads and writes nothing. Every item is made by his own memory's builders
// (placeNowItem, siteLesson) and passed through its guard (guardItem), so the copy can hold nothing his own writes
// couldn't: no address, no phone, no person, no page text. Rows never give more than their host, kind, verdict, when
// it was checked, who checked it and the own page it was read on.
//
// Input (counts and hosts only, read by the managing session's script from DANZSTAK-VenueDirectory and the old
// sigmund#seen: items in DANZSTAK-Sessions):
//   rows: [{ venueKey, kind, website, contactVerdict, contactCheckedAt, contactCheckedBy, contactFoundOn }]
//   seen: [{ host, code, recheckAfter, at }]
// Output: { items, counts }. items: place#<host> / now, one a host (the latest check wins), and lesson#site / <host>
// for a site that refused the hand check. The writer puts an item only where his table has none for that key.
import { JUDGE_CODES, hostOf, notOwnSite } from "./sigmund-finder.mjs";
import { CONTACT_VERDICTS, KINDS, MemoryRefused, guardItem, placeNowItem, siteLesson } from "./sigmund-memory-table.mjs";

export const COPY_FOUND_VIA = "directory";
// The hand-run checks' own words for a site that wouldn't be read: it refused us (or its robots.txt said no).
export const REFUSED_VERDICTS = Object.freeze(["blocked"]);
// Who checked it, as his memory names finders: claude-<words> (the date and numbers dropped), sigmund-<words>, owner.
export function copyFinder(by) {
  const words = String(by || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (words[0] === "owner") return "owner";
  if (words[0] === "sigmund") return ["sigmund", ...words.slice(1).filter(word => /^[a-z]{1,20}$/.test(word)).slice(0, 3)].join("-");
  const rest = words.slice(words[0] === "claude" ? 1 : 0).filter(word => /^[a-z]{1,20}$/.test(word)).slice(0, 4);
  return ["claude", ...(rest.length ? rest : ["hand"])].join("-");
}
const when = value => { const ms = Date.parse(String(value || "")); return Number.isFinite(ms) ? ms : NaN; };

export function copyItems({ rows = [], seen = [], now = Date.now() } = {}) {
  const counts = { rows: 0, seen: 0, places: 0, siteLessons: 0, skipped: { noWebsite: 0, notOwnSite: 0, meta: 0, kind: 0, noVerdict: 0, noDate: 0, refused: 0 }, verdicts: {}, verdictNotKept: {} };
  const bump = (group, key) => { group[key] = (group[key] || 0) + 1; };
  const latest = new Map(), refusedAt = new Map();
  const offer = (host, look) => {
    const before = latest.get(host);
    // The latest check wins; on the same moment a verified desk wins.
    if (!before || look.ms > before.ms || (look.ms === before.ms && look.contactVerdict === "verified" && before.contactVerdict !== "verified")) latest.set(host, look);
  };
  for (const row of Array.isArray(rows) ? rows : []) {
    counts.rows += 1;
    const key = String(row?.venueKey || "");
    if (key.startsWith("meta-")) { counts.skipped.meta += 1; continue; }
    const kind = String(row?.kind || "");
    if (!KINDS.includes(kind)) { counts.skipped.kind += 1; continue; } // lodging and anything else he never looks for
    const host = hostOf(row?.website);
    if (!host) { counts.skipped.noWebsite += 1; continue; }
    if (notOwnSite(host)) { counts.skipped.notOwnSite += 1; continue; } // a social or listing page is not the place
    const verdict = String(row?.contactVerdict || "");
    if (!verdict) { counts.skipped.noVerdict += 1; continue; } // unchecked rows: the directory check already skips them
    const ms = when(row?.contactCheckedAt);
    if (!Number.isFinite(ms)) { counts.skipped.noDate += 1; continue; }
    const kept = CONTACT_VERDICTS.includes(verdict) ? verdict : "";
    if (kept) bump(counts.verdicts, kept); else bump(counts.verdictNotKept, verdict.slice(0, 30));
    if (REFUSED_VERDICTS.includes(verdict)) refusedAt.set(host, Math.max(refusedAt.get(host) || 0, ms));
    offer(host, { ms, kind, contactVerdict: kept, foundBy: copyFinder(row?.contactCheckedBy), readOn: String(row?.contactFoundOn || "") });
  }
  for (const look of Array.isArray(seen) ? seen : []) {
    counts.seen += 1;
    const host = hostOf(look?.host);
    const ms = when(look?.at || look?.recheckAfter);
    if (!host || !Number.isFinite(ms)) { counts.skipped.noDate += 1; continue; }
    const code = JUDGE_CODES.includes(look?.code) ? look.code : "";
    // His own old ledger: the judge's code and recheck date, as he wrote them.
    offer(host, { ms: when(look?.at) || ms, kind: "", code, recheckAfter: look?.recheckAfter || "", contactVerdict: "", foundBy: "sigmund", foundVia: "search" });
  }
  const items = [];
  const build = (host, look, readOn) => guardItem(placeNowItem({ host, kind: look.kind, code: look.code || "", at: look.ms, foundBy: look.foundBy, foundVia: look.foundVia || COPY_FOUND_VIA, contactVerdict: look.contactVerdict, contactCheckedAt: look.contactVerdict ? look.ms : "", readOn, ...(look.recheckAfter ? { recheckAfter: look.recheckAfter } : {}) }));
  for (const [host, look] of latest) {
    let item = null;
    // The page it was read on, when it is the place's own; otherwise the look is kept without it.
    for (const readOn of look.readOn ? [look.readOn, ""] : [""]) {
      try { item = build(host, look, readOn); break; } catch (error) { if (!(error instanceof MemoryRefused)) throw error; if (readOn) counts.readOnDropped = (counts.readOnDropped || 0) + 1; }
    }
    if (item) { items.push(item); counts.places += 1; } else counts.skipped.refused += 1; // the guard said no: nothing is kept for it
  }
  // A site that refused the hand check rests 90 days from that check, as his own refusals do.
  for (const [host, ms] of refusedAt) {
    try {
      const item = siteLesson(null, { host, at: ms, outcome: "refused" });
      guardItem(item);
      items.push(item);
      counts.siteLessons += 1;
    } catch (error) {
      if (!(error instanceof MemoryRefused)) throw error;
      counts.skipped.refused += 1;
    }
  }
  return { items, counts, at: new Date(now).toISOString() };
}
