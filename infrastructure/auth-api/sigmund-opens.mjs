// "The server should take over my computer and open the browser" (owner, 28 Dec 2026; docs/tasks/96-sigmund-opens-a-form.md): asked for in the chat, the laptop opens one page in the
// person's own browser. DanzStak only says which one by its short name; the addresses stand in the app itself (apps/sigmund-server/link/src/lib.rs, PAGES), so no chat, page or
// file can send the laptop anywhere else. Nothing is filled in, signed or paid from here.
export const PAGES = Object.freeze({
  "uspto-search": { name: "USPTO trademark search", url: "https://tmsearch.uspto.gov/search/search-information" },
  "uspto-apply": { name: "USPTO Trademark Center", url: "https://trademarkcenter.uspto.gov/", theirs: true },
  ascap: { name: "ASCAP", url: "https://www.ascap.com/join", theirs: true },
  bmi: { name: "BMI", url: "https://www.bmi.com/join", theirs: true },
  soundexchange: { name: "SoundExchange", url: "https://register.soundexchange.com/", theirs: true },
  mlc: { name: "The MLC", url: "https://portal.themlc.com/sign-up", theirs: true },
  songtrust: { name: "Songtrust", url: "https://app.songtrust.com/signup", theirs: true },
  hfa: { name: "Harry Fox Agency (HFA)", url: "https://account.harryfox.com/apply", theirs: true },
  "trademark-sheet": { name: "DanzStak trademark sheet", url: "https://danzstak.com/trademark.html" },
  "royalty-sheet": { name: "DanzStak royalty sheet", url: "https://danzstak.com/royalties.html" },
  // "I will also open my tunecore and SoundCloud and others" (owner, 28 Dec 2026): app 0.7. Their front door; signing in stays with the person.
  tunecore: { name: "TuneCore", url: "https://www.tunecore.com/", theirs: true, since: 7 },
  distrokid: { name: "DistroKid", url: "https://distrokid.com/signin/", theirs: true, since: 7 },
  cdbaby: { name: "CD Baby", url: "https://members.cdbaby.com/", theirs: true, since: 7 },
  soundcloud: { name: "SoundCloud", url: "https://soundcloud.com/", theirs: true, since: 7 },
  "soundcloud-artists": { name: "SoundCloud for Artists", url: "https://artists.soundcloud.com/", theirs: true, since: 7 },
  bandcamp: { name: "Bandcamp", url: "https://bandcamp.com/login", theirs: true, since: 7 },
  "spotify-artists": { name: "Spotify for Artists", url: "https://artists.spotify.com/", theirs: true, since: 7 },
  "apple-artists": { name: "Apple Music for Artists", url: "https://artists.apple.com/", theirs: true, since: 7 },
  "youtube-studio": { name: "YouTube Studio", url: "https://studio.youtube.com/", theirs: true, since: 7 },
  mixcloud: { name: "Mixcloud", url: "https://www.mixcloud.com/", theirs: true, since: 7 },
  discogs: { name: "Discogs", url: "https://www.discogs.com/", theirs: true, since: 7 }
});
export const OPEN_ROW = "SIGMUND#MACHINE-OPEN", OPEN_MS = 2 * 60000; // later than this it no longer pops up on somebody's screen
const SEEN = "SIGMUND#MACHINE-SEEN";
export const canOpen = (version, page = "") => { const [major, minor] = String(version || "0.0").split(".").map(Number); return major > 0 || minor >= (isPage(page) && PAGES[page].since || 6); };
export const isPage = page => typeof page === "string" && Object.hasOwn(PAGES, page);

export function createSigmundOpens({ store, randomId, clock = Date.now }) {
  const one = async (userId, key) => (await store.list(userId, key, { limit: 1 })).find(row => row.key === key) || null, late = row => clock() - Date.parse(row.at) > OPEN_MS;
  return {
    ready: async (userId, page) => canOpen((await one(userId, SEEN))?.version, page),
    ask: async (userId, page) => { if (!isPage(page)) return null; const id = randomId(); await store.put(userId, OPEN_ROW, { id, page, at: new Date(clock()).toISOString(), done: false }); return id; },
    waiting: async (userId, version) => { if (!canOpen(version)) return null; const row = await one(userId, OPEN_ROW); return row && !row.done && !late(row) && isPage(row.page) && canOpen(version, row.page) ? { id: row.id, page: row.page } : null; },
    came: async (userId, id) => { const row = await one(userId, OPEN_ROW); if (!row || row.done || row.id !== id) return false; await store.put(userId, OPEN_ROW, { id: row.id, page: row.page, at: row.at, done: true }); return true; },
    state: async (userId, id) => { const row = await one(userId, OPEN_ROW); return !row || row.id !== id ? "gone" : row.done ? "open" : late(row) ? "gone" : "coming"; },
    shut: userId => store.take(userId, OPEN_ROW)
  };
}
