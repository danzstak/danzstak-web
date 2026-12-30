import { SERVICE_IDS, SOCIETY_IDS } from "./royalty-services.mjs";
// The royalty sheet (docs/tasks/69-royalties-page.md): what a member types once so Sigmund can get their royalty sign-ups ready.
// One row in the member's own tours partition (SETLISTROYALTIES), read and saved through /set-lists, so Delete my account erases it.
// Only the fields named here are kept. Never a tax or bank number, a birth date, an address, an ID or a password: there is no field for one.
export const ROYALTY_KEY = "SETLISTROYALTIES";
export const SHEET_LIMITS = { songs: 500, writers: 20, bytes: 380000 };
export const ANSWERS = { us: ["yes", "no"], wrote: ["yes", "no"], role: ["performer", "owner", "both", "none"], pro: ["none", "ascap", "bmi", "other"], admin: ["yes", "no"], way: ["self", "songtrust"] };
export const ROLES = ["CA", "C", "A"];
// Spec 98 step 1: where they live and recorded (two letters), their part on recordings, their society, the citizenship answer (only
// the answer, never which passport) and the services they've joined, all checked against the generated services file.
export const MORE_ANSWERS = { part: ["act", "session", "both"], listed: ["yes", "no", "unsure"] };
export const JOINED_MAX = 60;
const COUNTRY = /^[A-Z]{2}$/;

const text = (value, max) => typeof value === "string" ? value.normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : null;
const BAD = "Check the numbers. An IPI has 9 to 11 digits, an ISRC 12 letters and digits, an ISWC a T and 10 digits.";
// Empty stays empty; a number that can't be right is refused, never quietly dropped or changed.
const number = (value, clean, shape) => { const word = clean(text(value, 40)); return !word || shape.test(word) ? word : null; };
// A dash pattern like 123-45-6789 is a Social Security number, not an IPI.
const ipi = value => /\d{3}-\d{2}-\d{4}/.test(String(value || "")) ? null : number(value, word => word.replace(/[\s.]/g, ""), /^\d{9,11}$/);
const isrc = value => number(value, word => word.replace(/[\s-]/g, "").toUpperCase(), /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/);
// ISNI: 15 digits and a check digit or X, written with or without spaces.
const isni = value => number(value, word => word.replace(/[\s-]/g, "").toUpperCase(), /^\d{15}[\dX]$/);
const iswc = value => number(value, word => word.replace(/[\s.-]/g, "").toUpperCase(), /^T\d{10}$/);

export function cleanSheet(input) {
  const source = record(input), unread = { error: "Your royalty sheet couldn't be read." };
  if (!source || !Array.isArray(source.songs)) return unread;
  if (source.songs.length > SHEET_LIMITS.songs) return { error: "You can keep up to 500 songs here." };
  const answers = {}, me = record(source.me) || {}, songs = [];
  for (const [name, allowed] of Object.entries({ ...ANSWERS, ...MORE_ANSWERS })) if (allowed.includes(source.answers?.[name])) answers[name] = source.answers[name];
  const said = record(source.answers) || {};
  if (COUNTRY.test(said.country)) answers.country = said.country; else if (said.us === "yes") answers.country = "US"; // an older sheet said only "in the US or not"
  if (COUNTRY.test(said.recorded) || said.recorded === "many") answers.recorded = said.recorded;
  if (said.society === "none" || SOCIETY_IDS.has(said.society)) answers.society = said.society;
  if (said.joined !== undefined) {
    if (!Array.isArray(said.joined) || said.joined.length > JOINED_MAX) return unread;
    answers.joined = [...new Set(said.joined.filter(id => SERVICE_IDS.has(id)))];
  }
  const mine = { first: text(me.first, 100), last: text(me.last, 100), stage: text(me.stage, 300), label: text(me.label, 160), publisher: text(me.publisher, 160), ipi: ipi(me.ipi), publisherIpi: ipi(me.publisherIpi), isni: isni(me.isni) };
  if (mine.ipi === null || mine.publisherIpi === null || mine.isni === null) return { error: BAD };
  for (const entry of source.songs) {
    const row = record(entry); if (!row) return unread;
    const song = { title: text(row.title, 200), artist: text(row.artist, 200), release: text(row.release, 200), year: /^(19|20)\d{2}$/.test(row.year) ? row.year : "", isrc: isrc(row.isrc), iswc: iswc(row.iswc), writers: [] };
    if (!song.title) return { error: "Every song needs a title." };
    if (song.isrc === null || song.iswc === null) return { error: BAD };
    if (row.writers !== undefined && !Array.isArray(row.writers) || row.writers?.length > SHEET_LIMITS.writers) return unread;
    for (const person of row.writers || []) {
      const writer = { first: text(person?.first, 100), last: text(person?.last, 100), ipi: ipi(person?.ipi), role: ROLES.includes(person?.role) ? person.role : "CA", share: Number(person?.share || 0), me: person?.me === true };
      if (writer.ipi === null) return { error: BAD };
      if (!Number.isFinite(writer.share) || writer.share < 0 || writer.share > 100) return { error: "A share is between 0 and 100." };
      writer.share = Math.round(writer.share * 100) / 100;
      if (writer.first || writer.last) song.writers.push(writer);
    }
    songs.push(song);
  }
  return { sheet: { answers, me: mine, songs } };
}
