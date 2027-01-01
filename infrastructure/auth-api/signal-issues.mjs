// The Signal as a monthly magazine (spec 58; owner 9 Dec 2026: "the signal is a once a month magazine"). Pure helpers:
// which issue a story belongs to (the Pacific month it was published in), issue numbers (December 2026 = Issue 1),
// the time range of a month as story-id bounds, the cover's fallback order and the deck (a story's first sentence).
export const ISSUE_ZONE = "America/Los_Angeles";
export const FIRST_ISSUE_MONTH = "2026-12";
// Owner 11 Dec 2026: "It will be issue 1 until it's perfect." While HELD_ISSUE is set, that issue stays open past its
// month and every new story goes into it; the next issue only opens once it is set back to 0. Owner 1 Jan 2027:
// "archive issue 1": the hold is off, Issue 1 is a back issue and January is Issue 2.
export const HELD_ISSUE = 0;
// Set by Claude on 9 Dec (spec 58 "Live since 9 Dec"): Issue 1's cover and editor's letter are "This is The Signal".
// Used only when an issue's record is first written; the owner changes them on Admin → Signal.
export const ISSUE_SEEDS = Object.freeze({ "2026-12": Object.freeze({ cover: "0mxgs0szb-31f097f6", editor: "0mxgs0szb-31f097f6" }) });
// The 1080×1350 issue covers drawn ahead (scripts/make-signal-cards.cjs), served from danzstak.com.
export const DRAWN_COVERS = Object.freeze({ 1: "https://danzstak.com/assets/signal/issue-01-cover.jpg" });
export const SIGNAL_CARD = "https://danzstak.com/assets/signal-share-card.jpg";
export const SIGNAL_MARK = "https://danzstak.com/assets/signal/the-signal-mark.png";
export const DANZSTAK_LOGO = "https://danzstak.com/assets/danzstak-d-icon.png";

const parts = new Intl.DateTimeFormat("en-US", { timeZone: ISSUE_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
function zoned(ms) {
  const out = {};
  for (const part of parts.formatToParts(new Date(ms))) out[part.type] = part.value;
  return out;
}
const toMs = value => typeof value === "number" ? value : Date.parse(String(value || ""));
const validMonth = month => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(month || ""));

// "YYYY-MM" of the Pacific calendar month the moment falls in (31 Dec 23:30 PT is still December).
export function pacificMonth(value) {
  const ms = toMs(value);
  if (!Number.isFinite(ms)) return "";
  const p = zoned(ms);
  return `${p.year}-${p.month}`;
}
// The offset of Pacific time at that moment, in milliseconds (negative: -8 h or -7 h).
function offset(ms) {
  const p = zoned(ms);
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}
// The first millisecond of a Pacific month.
export function monthStart(month) {
  const [year, number] = month.split("-").map(Number);
  const wall = Date.UTC(year, number - 1, 1);
  let at = wall - offset(wall);
  at = wall - offset(at);
  return at;
}
export function nextMonth(month) {
  let [year, number] = month.split("-").map(Number);
  number += 1;
  if (number > 12) { number = 1; year += 1; }
  return `${year}-${String(number).padStart(2, "0")}`;
}
export function issueNumber(month) {
  if (!validMonth(month)) return 0;
  const [year, number] = month.split("-").map(Number);
  const n = (year - 2026) * 12 + (number - 12) + 1;
  return n >= 1 ? n : 0;
}
export function issueMonth(n) {
  const value = Number(n);
  if (!Number.isInteger(value) || value < 1 || value > 1200) return "";
  const index = value - 1 + 11; // months since January 2026
  return `${2026 + Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`;
}
// A story's issue: the month it was published in. A story from before Issue 1 counts as Issue 1.
export const storyIssue = createdAt => { const n = Math.max(1, issueNumber(pacificMonth(createdAt))); return HELD_ISSUE && n > HELD_ISSUE ? HELD_ISSUE : n; };
// The issue month a calendar month belongs to: while an issue is held, every later month is still that issue.
export function heldMonth(month, held = HELD_ISSUE) {
  const hold = held ? issueMonth(held) : "";
  return hold && month > hold ? hold : month;
}
// The last calendar day of the month, "YYYY-MM-DD", for "closes 31 Dec".
export function lastDay(month) {
  const [year, number] = month.split("-").map(Number);
  return `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, "0")}`;
}
// Story ids start with the millisecond in base 36, padded to 9 (signal.mjs newStoryId), so ids sort by time and a
// month is one key range.
const base36 = ms => Math.floor(ms).toString(36).padStart(9, "0");
export function monthBounds(month) {
  const start = monthStart(month), end = monthStart(nextMonth(month));
  return { start, end, from: `${base36(start)}-`, to: `${base36(end - 1)}-zzzzzzzz` };
}

// A dateline the writer already put at the start of a story: "SAN FRANCISCO, CA – December 30, 2026 – ", "BERLIN — ",
// "LONDON, 3 Jan 2027 -". The place in capitals, an optional region or date after a comma, then a dash.
export const DATELINE = /^\p{Lu}[\p{Lu}\p{N} .'’&-]{1,40}(?:,[^–—\n]{1,40})?\s+[–—-]\s+(?:[\p{L}]{3,9}\.?\s+\d{1,2},?\s+\d{4}\s+[–—-]\s+|\d{1,2}\s+[\p{L}]{3,9}\.?\s+\d{4}\s+[–—-]\s+)?/u;
export function startsWithDateline(body) { return DATELINE.test(String(body || "").trim()); }

// The deck: the story's first sentence, after any dateline, at most 160 characters. A long sentence ends at its last
// comma or dash that keeps two thirds of it, so a summary never stops halfway through a phrase.
export function deck(body, max = 160) {
  const flat = String(body || "").replace(/\s+/g, " ").trim().replace(DATELINE, "");
  if (!flat) return "";
  const match = flat.match(/^.+?[.!?…](?=\s+["'“‘(]?[\p{Lu}\p{N}]|\s*$)/u);
  const sentence = (match ? match[0] : flat).trim();
  if (sentence.length <= max) return sentence;
  const cut = sentence.slice(0, max - 1);
  const clause = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf(" – "), cut.lastIndexOf(" — "), cut.lastIndexOf("; "));
  if (clause > max * 0.66) return `${cut.slice(0, clause).trimEnd()}…`;
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
// "This week on the platform": the first sentence of each paragraph after the first, up to four.
export function points(body, max = 4) {
  return String(body || "").replace(/\r\n?/g, "\n").split(/\n{2,}/).slice(1).map(part => deck(part, 90)).filter(Boolean).slice(0, max);
}

// The cover: the owner's pick when it is in the issue, then the newest release with a photo, then the newest story with a
// photo, then none (a type-only cover). stories: newest first, each { id, kind, hasPhoto }.
export function pickCover(stories, coverId) {
  const list = Array.isArray(stories) ? stories : [];
  return list.find(story => coverId && story.id === coverId)
    || list.find(story => story.kind === "release" && story.hasPhoto)
    || list.find(story => story.hasPhoto)
    || null;
}
// The editor's letter: the owner's pick when it is in the issue, else the newest story by The Signal.
export function pickEditor(stories, editorId) {
  const list = Array.isArray(stories) ? stories : [];
  return (list.find(story => editorId && story.id === editorId) || list.find(story => story.byline === "signal") || null)?.id || "";
}
export function kindCounts(stories) {
  const counts = {};
  for (const story of stories || []) counts[story.kind] = (counts[story.kind] || 0) + 1;
  return counts;
}
