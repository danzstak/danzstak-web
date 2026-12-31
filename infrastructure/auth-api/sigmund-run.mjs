// The clubs he finds, as a list they tap, and the towns and days they told him, for the run (docs/tasks/71-sigmund-books-it.md, part 2;
// owner, 31 Dec 2026: "Telling Sigmund my availability. I will be in Italy and it sends me clubs from San Francisco", "put a list here for me to select").
// The chat shows name, town and what each club books. "Write these" takes the ones they tapped to The Stage, where he writes to each one and they read
// every email before anything goes out. Nothing is sent or paid for here, and no booking address is ever in the chat's list.
import { createHash } from "node:crypto";
import { shownRow } from "./sigmund-data-map.mjs";
import { withoutDay } from "./sigmund-booking.mjs";

export const LIST_MOST = 12, LIST_KEY = /^[A-Za-z0-9_.:-]{6,240}$/;
const plain = (value, most) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most);
export const TRIP_SCHEMA = { type: "object", additionalProperties: false, required: ["from", "to"], properties: { from: { type: "string" }, to: { type: "string" } } };
export const TRIP_RULE = "trip: the first and the last day the member can play or will be there, as YYYY-MM-DD, when they gave days in this question or earlier in the conversation ('15 March to 15 April'; a whole month means its first and last day). No year said means the next time those days come after <now>. The newest days they gave win. Both empty when they gave none; never make days up. A member who says where and when they can play, or sends their availability, wants places to play there: site is kind clubs with those towns.";
export const cleanTrip = (raw, today) => { const { from, to } = raw && typeof raw === "object" ? raw : {}; return withoutDay(from) || withoutDay(to) || to < today || to < from || Date.parse(to) - Date.parse(from) > 366 * 86400000 ? { from: "", to: "" } : { from: from < today ? today : from, to }; };

// What a club books, in the words of its own row: styles first, never the map's own labels ("Live Entertainment-Music").
const LABELS = /^(?:live|dj|live[ _]entertainment.*|intrattenimento.*|point of interest|establishment|event venue|books outside acts|theat(?:re|er),[ _].*|teatro, .*|communication.*|comunicazione.*|landmark.*|punto di .*|.*member-verified.*|restaurant|ristorante.*|casual[ _]dining|adult .*|locale .*|bar o pub)$/i;
export function booksOf(categories, most = 3) {
  const seen = new Set(), list = (Array.isArray(categories) ? categories : String(categories || "").split(" · ")).map(one => plain(one, 40).replace(/_/g, " ")).filter(one => { const low = one.toLowerCase(); return one && !LABELS.test(one) && !seen.has(low) && seen.add(low); }).slice(0, most);
  return list.map(one => one[0].toUpperCase() + one.slice(1)).join(", ");
}
export const listRow = record => LIST_KEY.test(record?.venueKey || "") && (record.kind || "club") === "club" ? { key: record.venueKey, name: plain(record.name, 120), town: plain(record.locality, 60), books: booksOf(record.categories), checked: record.contactVerdict === "verified" } : null;

// The list under an answer. mails: which of these clubs have a booking address at all; without one there is nothing to write to.
export function runList({ rows, mails, towns, trip }) {
  const seen = new Set(), twin = row => `${row.name}|${row.town}`.toLowerCase(), clubs = rows.filter(Boolean).filter(row => !seen.has(twin(row)) && seen.add(twin(row))).slice(0, LIST_MOST).map(row => ({ ...row, mail: mails.has(row.key), checked: row.checked && mails.has(row.key) })).sort((a, b) => b.mail - a.mail);
  const places = (towns || []).map(town => plain(town, 80)).filter(Boolean).slice(0, 6); if (!clubs.length && !(places.length && trip.from)) return null;
  return { clubs, towns: places, ...trip };
}
export const planButton = run => run.towns.length > 0 && Boolean(run.from || run.towns.length > 1);
export const listRule = run => { const some = run.clubs.some(club => club.mail), plan = planButton(run); return `<list>\nThe clubs stand under your answer as a list${some ? " the member taps, with the button \"Write these\"" : ""}${plan ? `${some ? ", and" : ", with"} a button "Plan my run" that opens with the towns${run.from ? " and days" : ""} they told you` : ""}. So don't list the clubs again and don't ask which ones to write: in one to three sentences name the one or two you'd start with and why, and say what to do next: ${some ? "tap the clubs they want" : "none of these has a booking email yet, so say that plainly"}. You have not written to anybody.\n</list>`; };

// The picked clubs as The Stage keeps them. A club kept under a longer name gets The Stage's own kind of key, the same one every time.
export const stageKey = key => /^[a-f0-9]{20}$/.test(key) ? key : createHash("sha256").update(`club|${key}`).digest("hex").slice(0, 20);
export function stageVenues(records) {
  return records.map(record => shownRow({ ...record, kind: record.kind || "club" })).filter(record => record && record.kind === "club" && record.tier !== "removed").map(record => {
    const website = /^https:\/\//.test(record.website || "") ? record.website : "", email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email || "") ? record.email : "", position = [Number(record.lon), Number(record.lat)], town = plain(record.locality, 120), address = plain(record.address, 300);
    return { venueKey: stageKey(record.venueKey), name: plain(record.name, 160), address: address || town, locality: town, categories: (Array.isArray(record.categories) ? record.categories : String(record.categories || "").split(" · ")).map(one => plain(one, 80)).filter(Boolean).slice(0, 8), websites: website ? [website] : [], emails: email ? [email] : [], phones: record.phone ? [plain(record.phone, 30)] : [],
      ...(record.lon !== undefined && record.lat !== undefined && position.every(Number.isFinite) ? { position } : {}), sourceName: "DanzStak club list", sourceUrl: website, sources: [{ name: "DanzStak club list", url: website }] };
  });
}
