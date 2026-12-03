// Mixcloud mixes for the EPK (owner 2026-12-01: "search mixcloud for artists in your ai epk builder", then "it still not
// pulling up any mixcloud mixes"). Mixcloud draws its pages with scripts, so neither web search nor the page reader sees an
// account's shows; its own public read API lists them. DanzStak never hosts audio: a mix is a link (and Mixcloud's own
// player on a tap). Reads only api.mixcloud.com, through the same public-address guard as the AI EPK's page reader.
import { lookup } from "node:dns/promises";
import { safePublicUrl } from "./link-preview.mjs";
import { decodeHtml } from "./ai-epk.mjs";

export const MIXCLOUD_API = "https://api.mixcloud.com";
export const MIXES_MAX = 20;
const NOT_ACCOUNTS = /^(discover|upload|select|live|categories|tag|search|about|pro|creators|dashboard|settings|player|widget|uploads|favorites|listens|playlists|followers|following|stream|reposts|hosts|stats)$/i;
const squash = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
// Names arrive HTML-coded from some sites ("She&#39;s A Goddess"); they are shown and matched as plain words.
const clip = (value, max) => decodeHtml(String(value ?? "")).replace(/\s+/g, " ").trim().slice(0, max);

// "https://www.mixcloud.com/eroticon/" or ".../eroticon/some-show/" → "eroticon".
export function mixcloudAccount(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || !/^(www\.|m\.)?mixcloud\.com$/i.test(url.hostname)) return "";
    const first = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] || "");
    return /^[A-Za-z0-9_-]{1,64}$/.test(first) && !NOT_ACCOUNTS.test(first) ? first : "";
  } catch { return ""; }
}
// A show's own page: mixcloud.com/<account>/<show>/.
export function mixcloudShow(value) {
  try {
    const url = new URL(String(value || ""));
    const parts = url.pathname.split("/").filter(Boolean);
    return Boolean(mixcloudAccount(value)) && parts.length === 2 && !NOT_ACCOUNTS.test(parts[1]);
  } catch { return false; }
}
const pictureOf = pictures => { const url = pictures?.extra_large || pictures?.large || pictures?.["640wx640h"] || pictures?.medium || ""; return /^https:\/\//.test(url) ? url : ""; };
export function showsFrom(data, account) {
  const own = squash(account);
  return (Array.isArray(data?.data) ? data.data : [])
    .filter(item => /^https:\/\/(www\.)?mixcloud\.com\//.test(item?.url || "") && squash(mixcloudAccount(item.url)) === own && mixcloudShow(item.url))
    .map(item => ({ title: clip(item.name, 140), url: item.url, picture: pictureOf(item.pictures), created: clip(item.created_time, 30), seconds: Number(item.audio_length) || 0 }))
    .filter(item => item.title).slice(0, MIXES_MAX);
}
// Accounts whose name or username is the act's name (never a near miss: "Eroticon" is not "Eroticon Fan Club").
export function accountsFrom(data, name) {
  const want = squash(name), plain = squash(String(name || "").replace(/^(dj|mc)\s+/i, ""));
  if (want.length < 2) return [];
  return (Array.isArray(data?.data) ? data.data : [])
    .filter(item => { const user = squash(item?.username), shown = squash(item?.name); return [want, plain, `dj${plain}`].some(value => value && (value === user || value === shown)); })
    .map(item => ({ url: `https://www.mixcloud.com/${item.username}/`, name: clip(item.name || item.username, 80), username: clip(item.username, 64), picture: pictureOf(item.pictures) }))
    .filter(item => mixcloudAccount(item.url)).slice(0, 4);
}

// A JSON reader for api.mixcloud.com only (public addresses, size and time limits, no redirects elsewhere).
export function safeFetchMixcloud({ fetcher = fetch, resolver = lookup, timeoutMs = 6000, maxBytes = 600000 } = {}) {
  return async function fetchJson(path) {
    const url = new URL(path, MIXCLOUD_API);
    if (url.origin !== MIXCLOUD_API) return null;
    const safe = await safePublicUrl(url.href, resolver).catch(() => null);
    if (!safe || safe.origin !== MIXCLOUD_API) return null;
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(url.href, { redirect: "error", signal: controller.signal, headers: { accept: "application/json", "user-agent": "DanzStakEPKBot/1.0 (+https://danzstak.com)" } });
      if (!response.ok || !/json/i.test(String(response.headers.get("content-type") || ""))) return null;
      const body = await response.text();
      return body.length > maxBytes ? null : JSON.parse(body);
    } catch { return null; } finally { clearTimeout(timer); }
  };
}

// Find the act's Mixcloud: an account already in its links first, else Mixcloud's own search by the act's name.
export async function findMixes(fetchJson, { links = [], name = "" } = {}) {
  let accounts = [...new Set(links.map(mixcloudAccount).filter(Boolean))].map(username => ({ url: `https://www.mixcloud.com/${username}/`, username, name: username, picture: "" }));
  if (!accounts.length && squash(name).length >= 2) accounts = accountsFrom(await fetchJson(`/search/?q=${encodeURIComponent(clip(name, 80))}&type=user&limit=20`), name);
  const mixes = [];
  for (const account of accounts.slice(0, 3)) {
    for (const show of showsFrom(await fetchJson(`/${encodeURIComponent(account.username)}/cloudcasts/?limit=${MIXES_MAX}`), account.username)) if (!mixes.some(known => known.url === show.url) && mixes.length < MIXES_MAX) mixes.push({ ...show, account: account.url });
  }
  return { accounts, mixes };
}

// findReleases (optional): the act's releases on Spotify, Apple Music, Deezer, SoundCloud and Bandcamp (epk-streaming.mjs).
export function createEpkMixes({ fetchJson, findReleases = null, authenticate, corsHeaders, log = () => {} }) {
  const reply = (event, statusCode, data) => ({ statusCode, headers: corsHeaders(event.headers?.origin || event.headers?.Origin), body: JSON.stringify(data) });
  const parse = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; } };
  return async function handler(event) {
    const method = event.requestContext?.http?.method || event.httpMethod, path = event.rawPath || event.path || "";
    if (path !== "/epk/mixes") return null;
    if (!corsHeaders(event.headers?.origin || event.headers?.Origin)?.["access-control-allow-origin"]) return { statusCode: 403, headers: {}, body: JSON.stringify({ error: "Forbidden origin" }) };
    if (!(await authenticate(event))) return reply(event, 401, { error: "Authentication required." });
    if (method !== "POST") return reply(event, 405, { error: "Not allowed." });
    const body = parse(event) || {};
    const links = (Array.isArray(body.links) ? body.links : []).slice(0, 60).map(value => clip(value, 500));
    const name = clip(body.name, 80);
    const [found, more] = await Promise.all([
      findMixes(fetchJson, { links, name }).catch(error => { log("epk mixes failed", { reason: error.message }); return null; }),
      findReleases ? findReleases({ links, name, byName: true }).catch(error => { log("epk releases failed", { reason: error.message }); return null; }) : null
    ]);
    if (!found && !more) return reply(event, 502, { error: "Mixcloud couldn't be reached right now. Try again in a minute." });
    const mixes = found?.mixes || [], releases = more?.releases || [];
    return reply(event, 200, { accounts: found?.accounts || [], mixes, releases, note: mixes.length || releases.length ? "" : "Nothing with your act's name was found on Mixcloud, Spotify, Apple Music, Deezer, SoundCloud or Bandcamp. Add your links under Listen, then try again." });
  };
}
