// The act's own picture from SoundCloud, in place of SoundCloud's stock logo (owner 2026-12-06, with his EPK's About
// showing SoundCloud's grey cloud: "Needs the preview from SoundCloud for the placeholder", "all pages are gonna need the
// previews"). GET /epk/preview?u=<a SoundCloud account, track or set> → { picture: "https://i1.sndcdn.com/…" } or
// { picture: null }. Mixcloud accounts and shows too (their picture from api.mixcloud.com). Public (venues read EPKs signed out). It only ever asks SoundCloud's public oEmbed card, through the
// guarded JSON reader (public addresses, size and time limits), and keeps each answer a day. SoundCloud's stock pictures
// (its logo, its grey cloud, the default avatar) are never returned: only an account's avatar, a track's artwork or a
// profile's banner, served from SoundCloud's own picture server.
import { bandcampRecord, realBandcampPicture } from "./link-preview.mjs";
export const SOUNDCLOUD_PAGE = /^(www\.|m\.)?soundcloud\.com$/i;
export function soundcloudLink(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.username || url.password || !SOUNDCLOUD_PAGE.test(url.hostname)) return "";
    const parts = url.pathname.split("/").filter(Boolean);
    if (!parts.length || parts.length > 3 || !parts.every(part => /^[a-z0-9_-]{1,100}$/i.test(part))) return "";
    if (/^(discover|search|upload|you|stream|charts|pages|terms-of-use|imprint|signin|feed)$/i.test(parts[0])) return "";
    return `https://soundcloud.com/${parts.join("/")}`;
  } catch { return ""; }
}
// A real picture: an avatar, artwork or banner on SoundCloud's picture server, never a stock one.
export function realSoundcloudPicture(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || !/^i\d\.sndcdn\.com$/i.test(url.hostname)) return "";
    if (!/^\/(avatars|artworks|visuals)-[A-Za-z0-9_-]+\.(jpg|jpeg|png)$/i.test(url.pathname) || /default|placeholder/i.test(url.pathname)) return "";
    // the large size: SoundCloud names its sizes in the file name (…-large.jpg is 100px, …-t500x500.jpg is 500px)
    return `https://${url.hostname.toLowerCase()}${url.pathname.replace(/-(large|t\d+x\d+|crop|small|badge|tiny|mini|original)\.(jpg|jpeg|png)$/i, url.pathname.startsWith("/visuals-") ? "-$1.$2" : "-t500x500.$2")}`;
  } catch { return ""; }
}
// A Mixcloud account or show (owner 2026-12-06, his Mixcloud Listen tile with no picture): its picture from Mixcloud's
// own public API (api.mixcloud.com), served by Mixcloud's picture server.
export function mixcloudLink(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.username || url.password || !/^(www\.|m\.)?mixcloud\.com$/i.test(url.hostname)) return "";
    const parts = url.pathname.split("/").filter(Boolean);
    if (!parts.length || parts.length > 2 || !parts.every(part => /^[A-Za-z0-9_%-]{1,120}$/.test(part))) return "";
    if (/^(discover|search|upload|select|live|categories|dashboard|settings|about)$/i.test(parts[0])) return "";
    return `https://www.mixcloud.com/${parts.join("/")}/`;
  } catch { return ""; }
}
export function realMixcloudPicture(value) {
  try { const url = new URL(String(value || "")); return url.protocol === "https:" && /^thumbnailer\.mixcloud\.com$/i.test(url.hostname) && !/default|placeholder/i.test(url.pathname) ? url.href : ""; } catch { return ""; }
}
export const PREVIEW_CACHE_MS = 24 * 60 * 60 * 1000, PREVIEW_MISS_MS = 10 * 60 * 1000, PREVIEW_CACHE_MAX = 500;

export function createEpkPreview({ fetchJson, corsHeaders, preview = async () => null, clock = () => Date.now(), log = () => {} }) {
  const cache = new Map();
  const reply = (event, statusCode, data, maxAge = 0) => ({ statusCode, headers: { ...corsHeaders(event.headers?.origin || event.headers?.Origin), ...(maxAge ? { "cache-control": `public, max-age=${maxAge}` } : {}) }, body: JSON.stringify(data) });
  return async function handler(event) {
    const method = event.requestContext?.http?.method || event.httpMethod, path = event.rawPath || event.path || "";
    if (path !== "/epk/preview") return null;
    if (method !== "GET") return reply(event, 405, { error: "Not allowed." });
    const raw = String(event.queryStringParameters?.u || ""), band = bandcampRecord(raw) ? raw.replace(/[?#].*$/, "").replace(/\/$/, "") : "";
    const mix = band ? "" : mixcloudLink(raw), url = band || mix || soundcloudLink(raw);
    if (!url) return reply(event, 400, { error: "That isn't a SoundCloud, Mixcloud or Bandcamp page." });
    const known = cache.get(url);
    if (known && known.until > clock()) return reply(event, 200, { picture: known.picture }, known.picture ? 86400 : 600);
    // A Bandcamp album or track: the cover from the preview tags it publishes for sharing (linkPreview, link-preview.mjs).
    if (band) {
      const picture = realBandcampPicture((await preview(url).catch(() => null))?.image) || null;
      if (!picture) log("epk preview not found", { reason: "bandcamp" });
      if (cache.size >= PREVIEW_CACHE_MAX) cache.delete(cache.keys().next().value);
      cache.set(url, { picture, until: clock() + (picture ? PREVIEW_CACHE_MS : PREVIEW_MISS_MS) });
      return reply(event, 200, { picture }, picture ? 86400 : 600);
    }
    const card = mix ? await fetchJson(`https://api.mixcloud.com${new URL(url).pathname}`).catch(() => null) : await fetchJson(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`).catch(() => null);
    const shown = card?.pictures || {}, picture = (mix ? [shown.extra_large, shown.large, shown["640wx640h"], shown.medium].map(realMixcloudPicture).find(Boolean) : realSoundcloudPicture(card?.thumbnail_url)) || null;
    if (!picture) log("epk preview not found", { reason: card ? "stock_picture" : "no_card" });
    if (cache.size >= PREVIEW_CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(url, { picture, until: clock() + (picture ? PREVIEW_CACHE_MS : PREVIEW_MISS_MS) });
    return reply(event, 200, { picture }, picture ? 86400 : 600);
  };
}
