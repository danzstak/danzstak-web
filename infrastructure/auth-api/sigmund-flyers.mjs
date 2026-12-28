// A gig on the band's calendar gets a flyer without anybody asking (docs/tasks/95-sigmund-makes-the-media.md part 2c; owner 28 Dec 2026: "Sigmund should see the date on the calendar and
// make the flyer and show the band. Want this flyer yes/no"). DanzStak only knows which gig is next and where its flyer stands; the band's laptop draws it, the band says yes or no.
import { createHash } from "node:crypto";
import { storedOwnShows } from "./own-shows.mjs";

export const FLYERS_KEY = "SIGMUND#FLYERS", AHEAD_DAYS = 28;
const DAY = 86400000, text = (value, most) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, most), dated = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
const later = (day, days) => new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
export function dayIn(zone, now) { const day = timeZone => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now)); try { return day(zone || "America/Los_Angeles"); } catch { return day("America/Los_Angeles"); } }

// Pure: the confirmed gigs of the coming four weeks, soonest first, with only what may stand on a flyer. Never an offer or a hold, never the fee, the contact or a note.
export function gigsAhead(plan, today) {
  const act = text(plan?.artist?.name, 80), out = [];
  for (const venue of Array.isArray(plan?.venues) ? plan.venues : []) { const { status, showDate } = venue?.booking || {}; if (status === "Confirmed" && dated(showDate) && venue.name) out.push({ key: `venue:${venue.venueKey || text(venue.name, 160)}`, date: showDate, act, venue: text(venue.name, 160), address: text(venue.address, 200), town: "", doors: "", link: "" }); }
  for (const show of storedOwnShows(plan?.ownShows)) if (show.state === "Confirmed") out.push({ key: `own:${show.id}`, date: show.date, act, venue: show.venue, address: show.address, town: show.town, doors: show.doors, link: show.ticketUrl });
  return out.filter(gig => gig.date > today && gig.date <= later(today, AHEAD_DAYS)).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}
// The flyer belongs to exactly these facts: another day, place or time, and it is drawn again.
const print = gig => createHash("sha256").update(JSON.stringify([gig.key, gig.date, gig.act, gig.venue, gig.address, gig.town, gig.doors, gig.link])).digest("hex").slice(0, 24);

// plan(userId): the band's booking workspace. picture(userId, file, language): the band's own upload, or null.
export function createSigmundFlyers({ store, plan, picture, clock = Date.now }) {
  const row = async userId => (await store.list(userId, FLYERS_KEY)).find(one => one.key === FLYERS_KEY) || null;
  async function now(userId, zone) {
    const [saved, kept] = await Promise.all([plan(userId), row(userId)]), today = dayIn(zone, clock()), marks = kept?.marks || {};
    const gigs = gigsAhead(saved, today).map(gig => { const id = print(gig); return { id, gig, state: "draw", ...marks[id] }; }); return { gigs, marks, today, next: gigs.find(one => ["draw", "ready"].includes(one.state)) || null };
  }
  // One mark, over whatever was written meanwhile. A gig that has gone by drops off.
  async function mark(userId, today, id, change) {
    for (let n = 0; n < 4; n += 1) { const kept = await row(userId), marks = Object.fromEntries(Object.entries(kept?.marks || {}).filter(([, one]) => one.date >= today)), next = change(marks[id]); if (!next) return false; if (await store.swap(userId, FLYERS_KEY, { marks: { ...marks, [id]: next } }, kept?.rev || 0)) return true; }
    throw new Error("flyer mark didn't land");
  }
  const shown = one => one && { id: one.id, state: one.state, gig: one.gig }, gone = { status: 409, data: { code: "GONE" } };
  return {
    due: async (userId, zone) => ({ status: 200, data: { flyer: shown((await now(userId, zone)).next) } }),
    // From the laptop: the finished picture. Only for a gig that still waits for one, so an answer the band gave stays.
    async drawn(userId, { id, file, zone, language }) {
      const { gigs, today } = await now(userId, zone), one = gigs.find(gig => gig.id === id); if (one?.state !== "draw") return gone; if (!await picture(userId, String(file || ""), language)) return { status: 415, data: { code: "PHOTO" } };
      return await mark(userId, today, id, was => was ? null : { state: "ready", file: String(file), date: one.gig.date }) ? { status: 200, data: { flyer: { ...shown(one), state: "ready" } } } : gone;
    },
    async show(userId, { id, zone, language }) {
      const one = (await now(userId, zone)).gigs.find(gig => gig.id === id); if (one?.state !== "ready") return gone; const got = await picture(userId, one.file, language);
      return got ? { status: 200, data: { flyer: shown(one), file: one.file, photo: `data:${got.type};base64,${Buffer.from(got.bytes).toString("base64")}` } } : { status: 409, data: { code: "PHOTO" } };
    },
    async no(userId, { id, zone }) { const { gigs, today } = await now(userId, zone), one = gigs.find(gig => gig.id === id); return one && await mark(userId, today, id, was => was?.state === "up" ? null : { state: "no", date: one.gig.date }) ? { status: 200, data: { flyer: shown((await now(userId, zone)).next) } } : gone; },
    // Only this server says a flyer is up, after the post itself went through.
    // The one place that missed may be tried again, and no other.
    async ready(userId, { id, zone, where }) { const one = (await now(userId, zone)).gigs.find(gig => gig.id === id); return one?.state === "ready" || one?.state === "up" && Boolean(one.missed) && one.missed === where; },
    // One asked for in the chat counts for its gig too, so he doesn't come with a second one.
    async made(userId, { key, zone }) { const { gigs, today } = await now(userId, zone), one = gigs.find(gig => gig.gig.key === key); if (one) await mark(userId, today, one.id, () => ({ state: "up", date: one.gig.date })); },
    async up(userId, { id, zone, missed = "" }) { const { gigs, today } = await now(userId, zone), one = gigs.find(gig => gig.id === id); if (one) await mark(userId, today, id, () => ({ state: "up", date: one.gig.date, ...(missed ? { missed } : {}) })); }
  };
}
