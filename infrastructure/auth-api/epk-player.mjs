// A song preview on each release (owner 2026-12-01: "also pull the song preview as well"). DanzStak never hosts music: the
// EPK shows each site's own player for the release's own link. Spotify, Apple Music, SoundCloud, Deezer and Tidal players
// are built from the link alone in the browser; Bandcamp's player needs the record's number, which only its page carries.
// GET /epk/player?u=<a Bandcamp album or track page> → { player: { type, id } } or { player: null }. Public (venues read EPKs
// signed out), but it only ever reads Bandcamp album and track pages, through the same guarded page reader as the AI EPK
// (public addresses, robots.txt, size and time limits), and it remembers each answer so a page is read at most once a day.
// It also gives the record's cover from that page (owner 2026-12-06, Listen tiles with no picture: "images missing"), only
// from Bandcamp's own picture server: { player, picture: "https://f4.bcbits.com/img/…" | null }.
export const BANDCAMP_RECORD = /^(?:[a-z0-9-]+\.)?bandcamp\.com$/i;
export function bandcampRecord(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.username || url.password || !BANDCAMP_RECORD.test(url.hostname)) return "";
    if (!/^\/(album|track)\/[a-z0-9-]+\/?$/i.test(url.pathname)) return "";
    return `https://${url.hostname.toLowerCase()}${url.pathname.replace(/\/$/, "")}`;
  } catch { return ""; }
}
// A cover on Bandcamp's own picture server only.
export function bandcampPicture(value) {
  try { const url = new URL(String(value || "")); return url.protocol === "https:" && /^f\d+\.bcbits\.com$/i.test(url.hostname) && /^\/img\/[A-Za-z0-9_]+\.(jpg|jpeg|png)$/i.test(url.pathname) ? url.href : ""; } catch { return ""; }
}
export const PLAYER_CACHE_MS = 24 * 60 * 60 * 1000, PLAYER_MISS_MS = 10 * 60 * 1000, PLAYER_CACHE_MAX = 500;

export function createEpkPlayer({ fetchPage, corsHeaders, clock = () => Date.now(), log = () => {} }) {
  const cache = new Map();
  const reply = (event, statusCode, data, maxAge = 0) => ({ statusCode, headers: { ...corsHeaders(event.headers?.origin || event.headers?.Origin), ...(maxAge ? { "cache-control": `public, max-age=${maxAge}` } : {}) }, body: JSON.stringify(data) });
  return async function handler(event) {
    const method = event.requestContext?.http?.method || event.httpMethod, path = event.rawPath || event.path || "";
    if (path !== "/epk/player") return null;
    if (method !== "GET") return reply(event, 405, { error: "Not allowed." });
    const url = bandcampRecord(event.queryStringParameters?.u);
    if (!url) return reply(event, 400, { error: "That isn't a Bandcamp album or track." });
    const known = cache.get(url);
    if (known && known.until > clock()) return reply(event, 200, { player: known.player, picture: known.picture }, known.player ? 86400 : 600);
    const page = await fetchPage(url).catch(() => null);
    const player = page?.ok && page.player && ["album", "track"].includes(page.player.type) && Number.isSafeInteger(page.player.id) ? { type: page.player.type, id: page.player.id } : null;
    const picture = page?.ok ? (page.pictures || []).map(item => bandcampPicture(item?.url)).find(Boolean) || null : null;
    if (!player) log("epk player not found", { host: new URL(url).hostname, reason: page?.reason || (page?.ok ? "no_player" : "error") });
    if (cache.size >= PLAYER_CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(url, { player, picture, until: clock() + (player ? PLAYER_CACHE_MS : PLAYER_MISS_MS) });
    return reply(event, 200, { player, picture }, player ? 86400 : 600);
  };
}
