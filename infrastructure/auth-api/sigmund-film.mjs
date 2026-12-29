// Videos made and changed on the band's own laptop (docs/tasks/95-sigmund-makes-the-media.md part 3d; owner 28 Dec 2026: "I want Sigmund go to do these fixes on the server machine").
// From here goes a handful of numbers and the names of files that lie in the Sigmund folder. The laptop does the work, keeps the old one, and says the new one's name.
import { isPicture, isSong, titleOf } from "./sigmund-files.mjs";
import { FILMS_KEPT, FILMS_ROW, nextLook, withClips } from "./sigmund-story.mjs";
export const FILM_ROW = "SIGMUND#MACHINE-FILM", FILM_KEEP_MS = 86400000, FILM_FILES = 20, SHAPES = Object.freeze(["", "9:16", "4:5", "1:1", "16:9"]), WHYS = Object.freeze(["FILE", "TIME", "SHORT", "LONG", "DISK", "MAKE", "HERE", "SONG"]);
const SEEN = "SIGMUND#MACHINE-SEEN", number = { type: "number" }, flag = { type: "boolean" };
export const FILM_SCHEMA = { type: "object", additionalProperties: false, required: ["files", "shape", "whole", "start", "end", "seconds", "quiet", "music", "song", "from", "both", "ours", "story", "again", "photos"], properties: { files: { type: "array", items: { type: "string" } }, shape: { type: "string", enum: [...SHAPES] }, whole: flag, start: number, end: number, seconds: number, quiet: flag, music: flag, song: { type: "string" }, from: number, both: flag, ours: flag, story: flag, again: flag, photos: flag } };
export const canFilm = version => { const [major, minor] = String(version || "0.0").split(".").map(Number); return major > 0 || minor >= 8; };
export const canSong = version => canFilm(version) && !/^0\.8\./.test(String(version));
// A story is drawn by the app's own window (part 3f): from 0.10.0 on.
export const canStory = version => { const [major, minor] = String(version || "0.0").split(".").map(Number); return major > 0 || minor >= 10; };
// The songs the band said are its own: asked once for each (part 3e).
export const SONGS_ROW = "SIGMUND#SONGS";

// Only files that are there, only numbers, and only when something changes. `length`: pictures alone have no length of their own, so he has to be told one.
const secondsOf = value => Number.isFinite(value) && value > 0 ? Math.round(Math.min(value, 86400) * 10) / 10 : 0;
// One he made himself ("... + The Delta 15s.mp4"): never raw material for a new one by itself (owner, 29 Dec 2026: "Same thing every time").
export const isMade = name => /(?:^|[ /])\S.* \d+s(?: \(\d+\))?\.mp4$/i.test(String(name));
export function cleanFilm(raw, there = []) {
  if (raw?.story === true) { const music = there.includes(raw.song) && isSong(raw.song) ? raw.song : ""; return { story: true, names: (Array.isArray(raw.files) ? raw.files : []).filter(name => there.includes(name) && isPicture(name)).slice(0, 12), shape: SHAPES.includes(raw.shape) ? raw.shape : "", seconds: secondsOf(raw.seconds), quiet: raw.quiet === true, again: raw.again === true, photos: raw.photos === true, wanted: music, from: secondsOf(raw.from), ours: raw.ours === true }; }
  const files = (Array.isArray(raw?.files) ? raw.files : []).filter(name => there.includes(name) && !isSong(name)).slice(0, FILM_FILES); if (!files.length || files.length !== raw.files.length) return null;
  const film = { names: files, shape: SHAPES.includes(raw.shape) ? raw.shape : "", whole: raw.whole === true, start: secondsOf(raw.start), end: secondsOf(raw.end), seconds: secondsOf(raw.seconds), quiet: raw.quiet === true };
  // music: they want a song on it. Which one, he picks from what is there; without one the page says what is missing.
  if (raw.music === true || raw.song) { const song = there.includes(raw.song) && isSong(raw.song) ? raw.song : ""; Object.assign(film, { song, from: secondsOf(raw.from), both: raw.both === true, ours: raw.ours === true }); if (song) film.quiet = false; }
  if (files.every(isPicture)) return film.seconds ? film : { ...film, length: true }; return files.length > 1 || film.shape || film.start || film.end || film.seconds || film.quiet || film.song !== undefined ? film : null;
}

// One at a time. It waits for the laptop for a day, through a Stop and a laptop that is off.
export function createSigmundFilm({ store, randomId, clock = Date.now, random = Math.random }) {
  const one = async (userId, key) => (await store.list(userId, key, { limit: 1 })).find(row => row.key === key) || null, late = row => clock() - Date.parse(row.at) > FILM_KEEP_MS;
  return {
    ready: async (userId, song = false, story = false) => (story ? canStory : song ? canSong : canFilm)((await one(userId, SEEN))?.version),
    own: async (userId, song) => Boolean((await one(userId, SONGS_ROW))?.names?.includes(titleOf(song))),
    keep: async (userId, song) => { const names = (await one(userId, SONGS_ROW))?.names || []; if (!names.includes(titleOf(song))) await store.put(userId, SONGS_ROW, { names: [titleOf(song), ...names].slice(0, 300) }); },
    ask: async (userId, { names, shape, whole, start, end, seconds, quiet, song = "", from = 0, both = false }) => { const id = randomId(); await store.put(userId, FILM_ROW, { id, at: new Date(clock()).toISOString(), state: "coming", film: { names, shape, whole, start, end, seconds, quiet, ...(song ? { song, from, both } : {}) } }); return id; },
    // The last few stories: their lines, drawings, song and look, so the next one is another one.
    lately: async userId => (await one(userId, FILMS_ROW))?.films || [],
    tell: async (userId, story, want = "") => {
      const films = (await one(userId, FILMS_ROW))?.films || [], look = nextLook(films, random, want), scenes = withClips(story.scenes, { style: look.style, seconds: story.seconds, lately: films, random }), names = [...new Set(story.scenes.map(scene => scene.picture).filter(Boolean))], id = randomId(), song = story.song || "";
      await store.put(userId, FILM_ROW, { id, at: new Date(clock()).toISOString(), state: "coming", film: { names, shape: story.shape, whole: false, start: 0, end: 0, seconds: story.seconds, quiet: !song, ...(song ? { song, from: story.from, both: false } : {}), title: story.title, act: story.act, look, scenes: scenes.map(scene => ({ draw: scene.draw, words: scene.words, n: scene.picture ? names.indexOf(scene.picture) : -1, ...(scene.logo ? { logo: scene.logo } : {}), ...(scene.clip ? { clip: scene.clip } : {}) })) } });
      await store.put(userId, FILMS_ROW, { films: [{ at: new Date(clock()).toISOString(), draws: story.scenes.map(scene => scene.draw).filter(draw => !["photo", "logo"].includes(draw)), logos: story.scenes.map(scene => scene.logo).filter(Boolean), clips: scenes.map(scene => scene.clip).filter(Boolean), words: story.scenes.map(scene => scene.words), song: song ? titleOf(song) : "", seconds: story.seconds, shape: story.shape, want: String(want).slice(0, 300), look }, ...films].slice(0, FILMS_KEPT) }); return id;
    },
    waiting: async (userId, version) => { if (!canFilm(version)) return null; const row = await one(userId, FILM_ROW); return row?.state === "coming" && !late(row) && (!row.film?.song || canSong(version)) && (!row.film?.scenes || canStory(version)) ? { id: row.id, ...row.film } : null; },
    // The laptop says it is there, or why not. `fetch` asks for the new one, so the band can look at it on the phone; one that is too big to post stays on the laptop.
    came: async (userId, said, fetch) => {
      const row = await one(userId, FILM_ROW); if (!row || row.state !== "coming" || row.id !== said?.id) return false; const name = typeof said.name === "string" ? said.name.slice(0, 200) : "";
      if (!name) { await store.put(userId, FILM_ROW, { id: row.id, at: row.at, state: "failed", why: WHYS.includes(said.why) ? said.why : "MAKE" }); return false; }
      const clip = await fetch(name); await store.put(userId, FILM_ROW, { id: row.id, at: row.at, state: "made", name, ...(clip ? { clip: clip.id } : {}) }); return true;
    },
    state: async (userId, id) => { const row = await one(userId, FILM_ROW); return !row || row.id !== id || row.state === "coming" && late(row) ? { state: "gone" } : { state: row.state, ...(row.name ? { name: row.name } : {}), ...(row.clip ? { clip: row.clip } : {}), ...(row.why ? { why: row.why } : {}) }; },
    making: async userId => { const row = await one(userId, FILM_ROW); return row?.state === "coming" && !late(row); },
    shut: async userId => { await store.take(userId, FILM_ROW); await store.take(userId, SONGS_ROW); await store.take(userId, FILMS_ROW); }
  };
}
