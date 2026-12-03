// The act's releases on the streaming sites (owner 2026-12-01: "and spotify as well and other streaming services", "should
// find all these to select"). Deezer and Apple Music have free public catalogues (api.deezer.com, itunes.apple.com);
// Spotify's needs a developer key DanzStak doesn't have, so its records come from the act's own Spotify page (the
// album links it carries) and each record's public oEmbed card (open.spotify.com/oembed). Links only, never audio.
// Every read goes through the public-address guard, to these hosts only.
import { lookup } from "node:dns/promises";
import { safePublicUrl } from "./link-preview.mjs";
import { decodeHtml } from "./ai-epk.mjs";

export const STREAMING_JSON_HOSTS = Object.freeze(["api.mixcloud.com", "api.deezer.com", "itunes.apple.com", "open.spotify.com", "soundcloud.com"]);
export const STREAMING_MAX = 40;
const squash = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
// Names arrive HTML-coded from some sites ("She&#39;s A Goddess"); they are shown and matched as plain words.
const clip = (value, max) => decodeHtml(String(value ?? "")).replace(/\s+/g, " ").trim().slice(0, max);
const httpsOnly = value => { try { const url = new URL(String(value || "")); return url.protocol === "https:" ? url.href : ""; } catch { return ""; } };
const yearOf = value => (String(value || "").match(/\b(19|20)\d{2}\b/) || [""])[0];

// Artist pages the act already lists: their ids.
export function deezerArtist(value) { try { const url = new URL(value); return /(^|\.)deezer\.com$/i.test(url.hostname) ? (url.pathname.match(/\/artist\/(\d{1,15})\b/) || [])[1] || "" : ""; } catch { return ""; } }
export function appleArtist(value) { try { const url = new URL(value); return url.hostname === "music.apple.com" ? (url.pathname.match(/\/artist\/(?:[^/]+\/)?(\d{1,15})\b/) || [])[1] || "" : ""; } catch { return ""; } }
export function spotifyArtist(value) { try { const url = new URL(value); return url.hostname === "open.spotify.com" ? (url.pathname.match(/^\/(?:intl-[a-z-]+\/)?artist\/([A-Za-z0-9]{22})\b/) || [])[1] || "" : ""; } catch { return ""; } }

// A JSON reader for the streaming catalogues only.
export function safeFetchJson({ fetcher = fetch, resolver = lookup, timeoutMs = 6000, maxBytes = 900000, hosts = STREAMING_JSON_HOSTS } = {}) {
  return async function fetchJson(value) {
    let url; try { url = new URL(value); } catch { return null; }
    if (url.protocol !== "https:" || !hosts.includes(url.hostname)) return null;
    const safe = await safePublicUrl(url.href, resolver).catch(() => null);
    if (!safe || !hosts.includes(safe.hostname)) return null;
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(safe.href, { redirect: "error", signal: controller.signal, headers: { accept: "application/json", "user-agent": "DanzStakEPKBot/1.0 (+https://danzstak.com)" } });
      if (!response.ok || !/json|javascript/i.test(String(response.headers.get("content-type") || ""))) return null;
      const body = await response.text();
      return body.length > maxBytes ? null : JSON.parse(body);
    } catch { return null; } finally { clearTimeout(timer); }
  };
}

// Deezer: the artist by id (from a listed link) or by the act's exact name, then its albums, EPs and singles.
export function deezerArtistsFrom(data, name) {
  const want = squash(name); if (want.length < 2) return [];
  return (Array.isArray(data?.data) ? data.data : []).filter(item => squash(item?.name) === want && /^\d+$/.test(String(item?.id))).map(item => String(item.id)).slice(0, 2);
}
export function deezerReleasesFrom(data) {
  return (Array.isArray(data?.data) ? data.data : []).map(item => ({ site: "Deezer", kind: "release", title: clip(item?.title, 140), url: httpsOnly(item?.link), picture: httpsOnly(item?.cover_xl || item?.cover_big), year: yearOf(item?.release_date), format: clip(item?.record_type, 20) }))
    .filter(item => item.title && /^https:\/\/(www\.)?deezer\.com\//.test(item.url));
}
// Apple Music: the iTunes catalogue, the artist by id or exact name, then its albums.
export function appleArtistsFrom(data, name) {
  const want = squash(name); if (want.length < 2) return [];
  return (Array.isArray(data?.results) ? data.results : []).filter(item => item?.wrapperType === "artist" && squash(item?.artistName) === want && Number.isSafeInteger(item?.artistId)).map(item => String(item.artistId)).slice(0, 2);
}
export function appleReleasesFrom(data) {
  return (Array.isArray(data?.results) ? data.results : []).filter(item => item?.wrapperType === "collection")
    .map(item => { const url = httpsOnly(item?.collectionViewUrl); return { site: "Apple Music", kind: "release", title: clip(String(item?.collectionName || "").replace(/\s+-\s+(Single|EP)$/i, ""), 140), url: url ? url.replace(/\?.*$/, "") : "", picture: httpsOnly(String(item?.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/600x600bb.")), year: yearOf(item?.releaseDate), format: /- Single$/i.test(item?.collectionName || "") ? "single" : /- EP$/i.test(item?.collectionName || "") ? "ep" : "album" }; })
    .filter(item => item.title && /^https:\/\/music\.apple\.com\//.test(item.url));
}
// Spotify: an album link's oEmbed card gives its title and cover.
export function spotifyRelease(url, card) {
  return card?.title ? { site: "Spotify", kind: "release", title: clip(card.title, 140), url, picture: httpsOnly(card.thumbnail_url), year: "", format: "" } : null;
}
const SPOTIFY_RECORD = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|track)\/[A-Za-z0-9]{22}$/;
// SoundCloud and Bandcamp: the act's own page lists its records; SoundCloud's oEmbed card names each, a Bandcamp record's
// own page does (its title, "Latch-On | Eroticon", and its cover).
export function soundcloudAccount(value) { try { const url = new URL(value); const first = url.pathname.split("/").filter(Boolean)[0] || ""; return /^(www\.|m\.)?soundcloud\.com$/i.test(url.hostname) && /^[a-z0-9_-]{2,64}$/i.test(first) && !/^(discover|search|upload|you|stream|charts|pages|terms-of-use|imprint)$/i.test(first) ? first : ""; } catch { return ""; } }
export function bandcampAccount(value) { try { const url = new URL(value); return /^[a-z0-9-]+\.bandcamp\.com$/i.test(url.hostname) && !/^(www|daily)\.bandcamp\.com$/i.test(url.hostname) ? url.hostname.toLowerCase() : ""; } catch { return ""; } }
const recordName = title => clip(String(title || "").replace(/\s*(?:,\s+by\s+|\s+\|\s+|\s+[-–—]\s+).*$/i, ""), 140);

// Every release the act's listed pages (and, when asked, its exact name) lead to on Deezer, Apple Music, Spotify,
// SoundCloud and Bandcamp.
// links: the act's links; name: searched only when byName is true (the builder; the AI build only follows ticked links).
export async function findReleases({ fetchJson, fetchPage = null }, { links = [], name = "", byName = false } = {}) {
  const urls = links.map(httpsOnly).filter(Boolean);
  const deezerIds = new Set(urls.map(deezerArtist).filter(Boolean)), appleIds = new Set(urls.map(appleArtist).filter(Boolean)), spotifyIds = new Set(urls.map(spotifyArtist).filter(Boolean));
  const term = clip(name, 80);
  if (byName && term && !deezerIds.size) for (const id of deezerArtistsFrom(await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(term)}&limit=10`), term)) deezerIds.add(id);
  if (byName && term && !appleIds.size) for (const id of appleArtistsFrom(await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=musicArtist&limit=10`), term)) appleIds.add(id);
  const lists = await Promise.all([
    ...[...deezerIds].slice(0, 2).map(id => fetchJson(`https://api.deezer.com/artist/${id}/albums?limit=50`).then(deezerReleasesFrom).catch(() => [])),
    ...[...appleIds].slice(0, 2).map(id => fetchJson(`https://itunes.apple.com/lookup?id=${id}&entity=album&limit=50`).then(appleReleasesFrom).catch(() => [])),
    ...(fetchPage ? [...new Set(urls.map(soundcloudAccount).filter(Boolean))].slice(0, 2).map(async account => {
      const page = await fetchPage(`https://soundcloud.com/${account}/tracks`).catch(() => null);
      const records = [...new Set((page?.records || []).map(link => String(link).replace(/\?.*$/, "")).filter(link => new RegExp(`^https://soundcloud\\.com/${account}/(sets/)?[a-z0-9_-]+$`, "i").test(link)))].slice(0, 20);
      const cards = await Promise.all(records.map(link => fetchJson(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(link)}`).catch(() => null)));
      return records.map((link, index) => cards[index]?.title ? { site: "SoundCloud", kind: /\/sets\//.test(link) ? "release" : "track", title: recordName(String(cards[index].title).replace(/\s+by\s+[^]+$/i, "")), url: link, picture: httpsOnly(cards[index].thumbnail_url), year: "", format: "" } : null).filter(Boolean);
    }) : []),
    ...(fetchPage ? [...new Set(urls.map(bandcampAccount).filter(Boolean))].slice(0, 2).map(async host => {
      const page = await fetchPage(`https://${host}/music`).catch(() => null);
      const records = [...new Set((page?.records || []).filter(link => new RegExp(`^https://${host.replace(/\./g, "\\.")}/(album|track)/[a-z0-9-]+$`, "i").test(link)))].slice(0, 20);
      const pages = await Promise.all(records.map(link => fetchPage(link).catch(() => null)));
      return records.map((link, index) => pages[index]?.ok && pages[index].title ? { site: "Bandcamp", kind: "release", title: recordName(pages[index].title), url: link, picture: httpsOnly(pages[index].pictures?.[0]?.url), year: "", format: /\/track\//.test(link) ? "single" : "" } : null).filter(Boolean);
    }) : []),
    ...(fetchPage ? [...spotifyIds].slice(0, 2).map(async id => {
      const page = await fetchPage(`https://open.spotify.com/artist/${id}`).catch(() => null);
      const records = [...new Set((page?.records || []).map(link => String(link).replace(/\?.*$/, "")).filter(link => SPOTIFY_RECORD.test(link)))].slice(0, 20);
      const cards = await Promise.all(records.map(link => fetchJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(link)}`).catch(() => null)));
      return records.map((link, index) => spotifyRelease(link, cards[index])).filter(Boolean);
    }) : [])
  ]);
  const seen = new Set(), releases = [];
  for (const item of lists.flat()) { if (!item || seen.has(item.url) || releases.length >= STREAMING_MAX * 3) continue; seen.add(item.url); releases.push(item); }
  return { releases };
}
