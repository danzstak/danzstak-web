// Record covers from the artist's own links (owner 2026-12-01, his EPK's Releases with drawn records: "Need to pull those
// album covers"; then "Need to check Spotify and tidal all those streaming platforms"). Free, in the EPK builder: the
// server reads the album and release pages the EPK already links to (Bandcamp, Spotify, Apple Music, Tidal, Deezer,
// YouTube Music, Amazon Music, SoundCloud, Beatport, Traxsource, Juno, Audiomack) through the same guarded page reader the AI EPK uses (public addresses only,
// robots.txt respected, size and time limits), and returns each record's cover with the record's name. The artist's
// own browser shows them, the artist ticks that they are theirs to use, and the browser uploads the chosen ones as
// Record jackets like any picture dropped in. Pictures are only ever read from those sites' own picture servers, so
// the picture route can't be used to fetch anything else.
import { decodeHtml } from "./ai-epk.mjs";

export const COVER_PAGE_HOSTS = /(^|\.)(bandcamp\.com|open\.spotify\.com|music\.apple\.com|tidal\.com|deezer\.com|music\.youtube\.com|music\.amazon\.(com|co\.uk|de|fr|it|es|ca)|soundcloud\.com|beatport\.com|traxsource\.com|juno\.co\.uk|junodownload\.com|audiomack\.com)$/i;
// Each site's own picture servers (album art only lives there).
export const COVER_IMAGE_HOSTS = /(^|\.)(bcbits\.com|scdn\.co|spotifycdn\.com|mzstatic\.com|resources\.tidal\.com|dzcdn\.net|ytimg\.com|lh[3-6]\.googleusercontent\.com|media-amazon\.com|ssl-images-amazon\.com|sndcdn\.com|beatport\.com|traxsource\.com|juno\.co\.uk|audiomack\.com)$/i;
// A page about one record: its picture is that record's cover even when the site doesn't mark it as music.
const RECORD_PATH = /\/(album|albums|track|tracks|release|releases|single|ep|song|songs|playlist\/OLAK|products?)\b|[?&]list=OLAK/i;
const PLATFORM_SUFFIX = /\s+(?:on|\|)\s+(?:Spotify|Apple Music|TIDAL|Deezer|Beatport|SoundCloud|Amazon Music|YouTube Music|Traxsource|Juno(?: Download)?|Audiomack)\s*$/i;
// "Latch-On, by Eroticon", "SpermBot | Eroticon", "Eroticon 6 by Eroticon on TIDAL" → the record's own name. " by …" goes
// only when a platform's name follows it, so an album called "Stand by Me" keeps its name.
// The same record named two ways ("She's A Goddess" and "She’s a Goddess") is one record.
export const recordKey = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&(#x?[0-9a-f]+|[a-z]+);/g, "").replace(/[^a-z0-9]+/g, "");
const recordTitle = value => {
  let title = decodeHtml(String(value || "")).trim();
  if (PLATFORM_SUFFIX.test(title)) title = title.replace(PLATFORM_SUFFIX, "").replace(/\s+by\s+[^,|]+$/i, "");
  return title.replace(/\s*(?:,\s+by\s+|\s+\|\s+|\s+[-–—]\s+).*$/i, "").replace(/^(?:Album|Single|EP)\s*[:·]\s*/i, "").trim();
};
// Every release can be looked for on the act's Bandcamp (an album and a track address each), so up to 24 pages are read.
export const COVERS_MAX_PAGES = 24;
export const COVERS_MAX = 24;

const hostOf = value => { try { return new URL(value).hostname.toLowerCase(); } catch { return ""; } };
const httpsUrl = value => { try { const url = new URL(String(value || "")); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; } };
export const coverPage = value => { const url = httpsUrl(value); return url && COVER_PAGE_HOSTS.test(hostOf(url)) ? url : ""; };
export const coverImage = value => { const url = httpsUrl(value); return url && COVER_IMAGE_HOSTS.test(hostOf(url)) ? url : ""; };

export function createEpkCovers({ fetchPage, fetchPicture, authenticate, corsHeaders, log = () => {} }) {
  const reply = (event, statusCode, data) => ({ statusCode, headers: corsHeaders(event.headers?.origin || event.headers?.Origin), body: JSON.stringify(data) });
  const parse = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; } };

  // POST /epk/covers { links: [...] } → { covers: [{ title, url, pageUrl }] }
  async function find(event) {
    const links = [...new Set((Array.isArray(parse(event)?.links) ? parse(event).links : []).slice(0, 80).map(coverPage).filter(Boolean))]
      // Album and track pages first: they carry one cover each, named after the record.
      .sort((a, b) => Number(RECORD_PATH.test(new URL(b).pathname)) - Number(RECORD_PATH.test(new URL(a).pathname)))
      .slice(0, COVERS_MAX_PAGES);
    if (!links.length) return reply(event, 200, { covers: [], note: "Add your Bandcamp, Spotify, Apple Music, Tidal, Deezer or other release links under Listen, then try again." });
    const pages = await Promise.allSettled(links.map(url => fetchPage(url)));
    const covers = [], seen = new Set();
    pages.forEach((result, index) => {
      const page = result.status === "fulfilled" ? result.value : null;
      if (!page?.ok) { log("epk covers page skipped", { host: hostOf(links[index]), reason: page?.reason || "error" }); return; }
      const recordPage = RECORD_PATH.test(new URL(links[index]).pathname + new URL(links[index]).search);
      for (const picture of Array.isArray(page.pictures) ? page.pictures : []) {
        const jacket = picture?.kind === "jacket" || (recordPage && picture?.kind === "photo");
        const url = coverImage(picture?.url), title = recordTitle(picture?.title || (recordPage ? page.title : "")).replace(/\s+/g, " ").slice(0, 120);
        if (!jacket || !url || !title || seen.has(url) || covers.length >= COVERS_MAX) continue;
        if (covers.some(cover => recordKey(cover.title) === recordKey(title))) continue; // one cover per record
        seen.add(url); covers.push({ title, url, pageUrl: links[index] });
      }
    });
    return reply(event, 200, { covers, note: covers.length ? "" : "No covers were found on those pages. Add your own in Press files." });
  }

  // GET /epk/covers/picture?u=<a cover's own address> → the picture's bytes, only from the music sites' picture servers.
  async function picture(event) {
    const url = coverImage(event.queryStringParameters?.u);
    if (!url) return reply(event, 400, { error: "That picture isn't from a music site." });
    const file = await fetchPicture(url);
    if (!file) return reply(event, 502, { error: "That picture couldn't be read from its page." });
    return { statusCode: 200, isBase64Encoded: true, headers: { ...corsHeaders(event.headers?.origin || event.headers?.Origin), "content-type": file.type, "cache-control": "private, max-age=600", "x-content-type-options": "nosniff" }, body: file.bytes.toString("base64") };
  }

  return async function handler(event) {
    const method = event.requestContext?.http?.method || event.httpMethod, path = event.rawPath || event.path || "";
    if (path !== "/epk/covers" && path !== "/epk/covers/picture") return null;
    if (!corsHeaders(event.headers?.origin || event.headers?.Origin)?.["access-control-allow-origin"]) return { statusCode: 403, headers: {}, body: JSON.stringify({ error: "Forbidden origin" }) };
    if (!(await authenticate(event))) return reply(event, 401, { error: "Authentication required." });
    if (method === "POST" && path === "/epk/covers") return find(event);
    if (method === "GET" && path === "/epk/covers/picture") return picture(event);
    return reply(event, 405, { error: "Not allowed." });
  };
}
