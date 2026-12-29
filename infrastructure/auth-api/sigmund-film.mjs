// Videos made and changed on the band's own laptop (docs/tasks/95-sigmund-makes-the-media.md part 3d; owner 28 Dec 2026: "I want Sigmund go to do these fixes on the server machine").
// From here goes a handful of numbers and the names of files that lie in the Sigmund folder. The laptop does the work, keeps the old one, and says the new one's name.
import { isPicture } from "./sigmund-files.mjs";
export const FILM_ROW = "SIGMUND#MACHINE-FILM", FILM_KEEP_MS = 86400000, FILM_FILES = 20, SHAPES = Object.freeze(["", "9:16", "4:5", "1:1", "16:9"]), WHYS = Object.freeze(["FILE", "TIME", "SHORT", "LONG", "DISK", "MAKE", "HERE"]);
const SEEN = "SIGMUND#MACHINE-SEEN", number = { type: "number" }, flag = { type: "boolean" };
export const FILM_SCHEMA = { type: "object", additionalProperties: false, required: ["files", "shape", "whole", "start", "end", "seconds", "quiet"], properties: { files: { type: "array", items: { type: "string" } }, shape: { type: "string", enum: [...SHAPES] }, whole: flag, start: number, end: number, seconds: number, quiet: flag } };
export const canFilm = version => { const [major, minor] = String(version || "0.0").split(".").map(Number); return major > 0 || minor >= 8; };

// Only files that are there, only numbers, and only when something changes. `length`: pictures alone have no length of their own, so he has to be told one.
const secondsOf = value => Number.isFinite(value) && value > 0 ? Math.round(Math.min(value, 86400) * 10) / 10 : 0;
export function cleanFilm(raw, there = []) {
  const files = (Array.isArray(raw?.files) ? raw.files : []).filter(name => there.includes(name)).slice(0, FILM_FILES); if (!files.length || files.length !== raw.files.length) return null;
  const film = { names: files, shape: SHAPES.includes(raw.shape) ? raw.shape : "", whole: raw.whole === true, start: secondsOf(raw.start), end: secondsOf(raw.end), seconds: secondsOf(raw.seconds), quiet: raw.quiet === true };
  if (files.every(isPicture)) return film.seconds ? film : { ...film, length: true }; return files.length > 1 || film.shape || film.start || film.end || film.seconds || film.quiet ? film : null;
}

// One at a time. It waits for the laptop for a day, through a Stop and a laptop that is off.
export function createSigmundFilm({ store, randomId, clock = Date.now }) {
  const one = async (userId, key) => (await store.list(userId, key, { limit: 1 })).find(row => row.key === key) || null, late = row => clock() - Date.parse(row.at) > FILM_KEEP_MS;
  return {
    ready: async userId => canFilm((await one(userId, SEEN))?.version),
    ask: async (userId, { names, shape, whole, start, end, seconds, quiet }) => { const id = randomId(); await store.put(userId, FILM_ROW, { id, at: new Date(clock()).toISOString(), state: "coming", film: { names, shape, whole, start, end, seconds, quiet } }); return id; },
    waiting: async (userId, version) => { if (!canFilm(version)) return null; const row = await one(userId, FILM_ROW); return row?.state === "coming" && !late(row) ? { id: row.id, ...row.film } : null; },
    // The laptop says it is there, or why not. `fetch` asks for the new one, so the band can look at it on the phone; one that is too big to post stays on the laptop.
    came: async (userId, said, fetch) => {
      const row = await one(userId, FILM_ROW); if (!row || row.state !== "coming" || row.id !== said?.id) return false; const name = typeof said.name === "string" ? said.name.slice(0, 200) : "";
      if (!name) { await store.put(userId, FILM_ROW, { id: row.id, at: row.at, state: "failed", why: WHYS.includes(said.why) ? said.why : "MAKE" }); return false; }
      const clip = await fetch(name); await store.put(userId, FILM_ROW, { id: row.id, at: row.at, state: "made", name, ...(clip ? { clip: clip.id } : {}) }); return true;
    },
    state: async (userId, id) => { const row = await one(userId, FILM_ROW); return !row || row.id !== id || row.state === "coming" && late(row) ? { state: "gone" } : { state: row.state, ...(row.name ? { name: row.name } : {}), ...(row.clip ? { clip: row.clip } : {}), ...(row.why ? { why: row.why } : {}) }; },
    making: async userId => { const row = await one(userId, FILM_ROW); return row?.state === "coming" && !late(row); },
    shut: userId => store.take(userId, FILM_ROW)
  };
}
