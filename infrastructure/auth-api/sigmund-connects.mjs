// What a member uses, picked in the Control Panel (owner, 30 Dec 2026: "hella connectors to select what sigmund is gonna control for that user. different socials and different streaming
// networks and the royalty pages and the user agregator"). A pick is no sign-in and no permission: it tells Sigmund which places are theirs, so he never asks again and never sends
// them to a service they don't have. What he may really do on a place is decided where it is done (facebook-connect.mjs, sigmund-opens.mjs), never by a pick.
import { ROYALTY_SERVICES } from "./royalty-services.mjs";

export const CONNECTS_KEY = "~connects", CONNECT_GROUPS = Object.freeze(["social", "streaming", "distributor", "royalty"]);
const named = (group, list) => Object.entries(list).map(([id, name]) => ({ id, name, group }));
export const CONNECTS = Object.freeze([
  ...named("social", { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", threads: "Threads", x: "X", bluesky: "Bluesky", snapchat: "Snapchat", twitch: "Twitch", discord: "Discord", reddit: "Reddit", linkedin: "LinkedIn", pinterest: "Pinterest" }),
  ...named("streaming", { spotify: "Spotify", "apple-music": "Apple Music", "youtube-music": "YouTube Music", "amazon-music": "Amazon Music", soundcloud: "SoundCloud", bandcamp: "Bandcamp", tidal: "TIDAL", deezer: "Deezer", beatport: "Beatport", mixcloud: "Mixcloud", pandora: "Pandora", audiomack: "Audiomack", qobuz: "Qobuz", discogs: "Discogs" }),
  ...named("distributor", { tunecore: "TuneCore", distrokid: "DistroKid", cdbaby: "CD Baby", unitedmasters: "UnitedMasters", ditto: "Ditto Music", symphonic: "Symphonic", amuse: "Amuse", routenote: "RouteNote", awal: "AWAL", onerpm: "ONErpm", landr: "LANDR", toolost: "Too Lost", label: "A label does it" }),
  // The royalty finder's own list, less the ones that take nobody; the note in brackets is for its own page.
  ...ROYALTY_SERVICES.filter(service => !["closed", "notyet"].includes(service.status)).map(service => ({ id: `royalty:${service.id}`, name: service.id === "mlc" ? "The MLC" : service.name.replace(/\s*\(.*$/, ""), group: "royalty", country: service.iso || "" }))
].map(Object.freeze));
const BY_ID = new Map(CONNECTS.map(item => [item.id, item]));
// "each user is going to have few different ones": a place that isn't on the list is typed by the member, by its name or web address, and kept as "own:<name>". No email addresses.
export const OWN = "own:", OWN_MOST = 12;
const ownOf = id => { if (typeof id !== "string" || !id.startsWith(OWN)) return ""; const name = id.slice(OWN.length).normalize("NFC").replace(/[^\p{L}\p{M}\p{N} .,'&+!:/_-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60); return /[\p{L}\p{N}]/u.test(name) && !id.includes("@") ? OWN + name : ""; };
export function cleanConnects(list) {
  const all = [...new Set((Array.isArray(list) ? list : []).slice(0, 200).map(id => BY_ID.has(id) ? id : ownOf(id)).filter(Boolean))], own = all.filter(id => id.startsWith(OWN)).slice(0, OWN_MOST);
  return [...all.filter(id => !id.startsWith(OWN)), ...own].slice(0, 60);
}

// For his answers, as one short note in the words of what they picked. "" when nothing is.
const SAYS = { social: "Socials", streaming: "Their music is on", distributor: "Distributor", royalty: "Collects royalties through", own: "They also use" };
// What connecting means today, so he never says a place is connected because it was picked.
const TRUTH = "How connecting works today: a social Page signs in through Social pages, and there you post after their yes. No other place signs in with you yet: you say so, then work out the way with them, one step at a time, from what that place itself says; on their own laptop with Sigmund Server you can open some of these pages for them. They sign in and press send themselves. You never ask for a password.";
// "I use TuneCore. How do I connect it to you?" got "I don't know of any way" (real model, 30 Dec 2026): whoever asks how to connect a place is told how it is, picked or not.
const CONNECTING = /\b(?:connect(?:ed|ing|ion|ions)?|link (?:it|my|up)|hook (?:it|my|up)|colleg\p{L}*|connett\p{L}*|conness\p{L}*|conect\p{L}*|vincul\p{L}*|reli(?:er|e|ez)|associer)(?!\p{L})/iu;
const PLACES = [...new Set(CONNECTS.map(item => item.name.toLowerCase()).filter(name => name.length > 3))], OTHERS = /\b(?:socials?|streaming|distributor|aggregator|royalt\p{L}*|distributore|distribuidor\p{L}*|distributeur|bmi|hfa|sigmund|(?:to|with) you|a te|à toi|contigo)(?!\p{L})/iu;
export function asksToConnect(text) { const said = String(text || "").toLowerCase(); return CONNECTING.test(said) && (OTHERS.test(said) || PLACES.some(name => said.includes(name))); }
export const connectKnowledge = () => `Connecting a place to you: in their Control Panel (https://danzstak.com/dashboard.html), under "Connect Sigmund", they tap "Add what you use" and pick it, or type its name when it isn't on the list. From then on you know it here, on their laptop and in their browser. That is no sign-in: say so in half a line, never that you see or run that account. For a distributor (TuneCore, DistroKid, CD Baby or another) or Spotify for Artists, what works today: they download their own streams report there and add the file in Music HQ, My Numbers (https://danzstak.com/numbers.html); it is read on their device and money columns are never kept. From a distributor's report you can then tell them their streams; Spotify's and YouTube's numbers stay on My Numbers and aren't given to you. Start with where to tap, then ask one thing: what they want done there first. ${TRUTH}`;
export function connectsNote(list) {
  const mine = cleanConnects(list).map(id => BY_ID.get(id) || { id, name: id.slice(OWN.length), group: "own" }), parts = [...CONNECT_GROUPS, "own"].map(group => [group, mine.filter(item => item.group === group).map(item => item.id === "label" ? "their label" : item.name)]).filter(([, names]) => names.length);
  return parts.length ? `Picked in their Control Panel as what they use (picked, not signed in: you have no access there). ${parts.map(([group, names]) => `${SAYS[group]}: ${names.join(", ")}`).join(". ")}. ${TRUTH}` : "";
}

// "server, ext, mcp should all look in sigmunds assets on danzstak during the sign up" (owner, 30 Dec 2026): what the member already gave DanzStak says which places are theirs,
// so he offers them instead of asking. Only from the member's own press kits and royalty sheet; offered with one tap, never added by himself.
const HOSTS = { "instagram.com": "instagram", "tiktok.com": "tiktok", "youtube.com": "youtube", "youtu.be": "youtube", "threads.net": "threads", "threads.com": "threads", "x.com": "x", "twitter.com": "x", "bsky.app": "bluesky", "snapchat.com": "snapchat", "twitch.tv": "twitch", "discord.gg": "discord", "discord.com": "discord", "reddit.com": "reddit", "linkedin.com": "linkedin", "pinterest.com": "pinterest", "open.spotify.com": "spotify", "music.apple.com": "apple-music", "music.youtube.com": "youtube-music", "music.amazon.com": "amazon-music", "soundcloud.com": "soundcloud", "bandcamp.com": "bandcamp", "tidal.com": "tidal", "deezer.com": "deezer", "beatport.com": "beatport", "mixcloud.com": "mixcloud", "pandora.com": "pandora", "audiomack.com": "audiomack", "qobuz.com": "qobuz", "discogs.com": "discogs" };
export function placeOf(link) {
  let host; try { host = new URL(String(link || "").trim()).hostname.toLowerCase(); } catch { return ""; }
  for (; host.includes("."); host = host.slice(host.indexOf(".") + 1)) if (Object.hasOwn(HOSTS, host)) return HOSTS[host];
  return "";
}
export const foundIn = ({ links = [], society = "" } = {}) => cleanConnects([...links.map(placeOf), ["ascap", "bmi"].includes(society) ? `royalty:${society}` : ""]);

export function createSigmundConnects({ store, assets = async () => ({}), clock = Date.now }) {
  return {
    mine: async member => cleanConnects((await store.read(member))?.picks),
    view: async member => { const [kept, had] = await Promise.all([store.read(member), Promise.resolve().then(() => assets(member)).catch(() => ({}))]), mine = cleanConnects(kept?.picks); return { list: CONNECTS, mine, found: foundIn(had).filter(id => !mine.includes(id)) }; },
    save: async (member, picks) => { const clean = cleanConnects(picks); if (clean.length) await store.write(member, { picks: clean, at: new Date(clock()).toISOString() }); else await store.drop(member); return clean; }
  };
}
