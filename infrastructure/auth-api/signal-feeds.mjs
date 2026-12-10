// "Around the scene" (spec 58 v2; owner 9 Dec 2026: "pull some free news from some sites to fill in the holes", "so its
// not just danzstak membrs until there is enough members"). Headlines from outlets' own public RSS or Atom feeds, on the
// list Claude keeps in data/signal-feeds.json. A row keeps only the outlet's headline exactly as published, the outlet's
// name and site, the time and the link to the outlet's own page. Never article text, a summary or the outlet's photos.
// robots.txt is read before every fetch; public addresses only; small reads; once an hour; 50 rows kept, 14 days each.
import { lookup } from "node:dns/promises";
import { safePublicUrl } from "./link-preview.mjs";
import { robotsAllows, decodeHtml } from "./ai-epk.mjs";

export const SCENE_PARTITION = "signal-scene";
export const SCENE_KEEP_MS = 14 * 86400000;
export const SCENE_REFRESH_MS = 3600000;
export const SCENE_MAX = 50;
export const PER_OUTLET = 5;
const MAX_BYTES = 600_000, TIMEOUT_MS = 4000, MAX_REDIRECTS = 3;
const AGENT = "DanzStakSignal/1.0 (+https://danzstak.com/signal)";

// How many outside headlines an issue carries: 8 while it has fewer than 10 member stories, 4 at 10–29, none from 30.
export const sceneRowCount = memberStories => memberStories < 10 ? 8 : memberStories < 30 ? 4 : 0;

const httpsLink = value => { try { const url = new URL(String(value || "").trim()); return url.protocol === "https:" && url.href.length <= 600 ? url.href : ""; } catch { return ""; } };
const host = value => { try { return new URL(value).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const clean = (value, max) => decodeHtml(decodeHtml(String(value || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]*>/g, " ")).replace(/<[^>]*>/g, " ")).replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// The outlets that can be read: a name, an https site and an https feed address. An entry with no feed is skipped.
export function feedOutlets(data) {
  const list = Array.isArray(data?.outlets) ? data.outlets : [];
  return list.map(entry => ({ name: clean(entry?.name, 80), site: httpsLink(entry?.site), feedUrl: httpsLink(entry?.feedUrl), genres: Array.isArray(entry?.genres) ? entry.genres.map(value => clean(value, 30)).filter(Boolean).slice(0, 4) : [] }))
    .filter(entry => entry.name && entry.site && entry.feedUrl && host(entry.feedUrl) && host(entry.feedUrl).endsWith(host(entry.site).split(".").slice(-2).join(".")));
}

// A feed's items as rows: { outlet, site, headline, link, at }. RSS 2.0 <item> or Atom <entry>. The link must be on the
// outlet's own site; nothing else from the item is kept.
export function parseFeed(xml, outlet) {
  const text = String(xml || "").slice(0, MAX_BYTES);
  const blocks = [...text.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(match => match[2]);
  const siteHost = host(outlet.site).split(".").slice(-2).join(".");
  const rows = [];
  for (const block of blocks) {
    const headline = clean((block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1], 200);
    let link = (block.match(/<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)/i) || block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i) || [])[1];
    if (!link) link = clean((block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i) || [])[1], 600);
    if (!link) link = clean((block.match(/<guid\b[^>]*isPermaLink=["']true["'][^>]*>([\s\S]*?)<\/guid>/i) || [])[1], 600);
    link = httpsLink(decodeHtml(String(link || "").trim()));
    const when = clean((block.match(/<(pubDate|published|updated|dc:date)\b[^>]*>([\s\S]*?)<\/\1>/i) || [])[2], 80);
    const at = Date.parse(when);
    if (!headline || !link || !host(link).endsWith(siteHost) || !Number.isFinite(at)) continue;
    rows.push({ outlet: outlet.name, site: outlet.site, headline, link, at: new Date(at).toISOString() });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, PER_OUTLET);
}

// Fresh rows merged into the kept ones: one row per link, outlets no longer on the list dropped, 14 days, 50 at most,
// newest first.
export function mergeRows(kept, fresh, outlets, now) {
  const names = new Set(outlets.map(outlet => outlet.name));
  const byLink = new Map();
  for (const row of [...(fresh || []), ...(kept || [])]) {
    if (!row || !names.has(row.outlet) || byLink.has(row.link)) continue;
    const at = Date.parse(row.at);
    if (!Number.isFinite(at) || at > now + 3600000 || now - at > SCENE_KEEP_MS) continue;
    byLink.set(row.link, { outlet: row.outlet, site: row.site, headline: row.headline, link: row.link, at: row.at });
  }
  return [...byLink.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, SCENE_MAX);
}

// Reads one feed: public address, robots.txt allows it, at most 3 redirects on the same site, 600 KB, 4 s.
export function createFeedFetcher({ fetcher = fetch, resolver = lookup } = {}) {
  const robots = new Map();
  async function get(url, accept) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try { return await fetcher(url, { redirect: "manual", signal: controller.signal, headers: { accept, "user-agent": AGENT } }); }
    finally { clearTimeout(timer); }
  }
  async function robotsText(origin) {
    if (robots.has(origin)) return robots.get(origin);
    let body = "";
    try { const response = await get(`${origin}/robots.txt`, "text/plain"); if (response.ok) body = (await response.text()).slice(0, 100000); } catch { body = ""; }
    robots.set(origin, body);
    return body;
  }
  return async function readFeed(feedUrl) {
    let url = await safePublicUrl(feedUrl, resolver);
    if (!url) return { reason: "not_public" };
    const startHost = url.hostname;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!robotsAllows(await robotsText(url.origin), url.pathname)) return { reason: "robots" };
      let response;
      try { response = await get(url.href, "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8"); } catch { return { reason: "unreachable" }; }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = await safePublicUrl(new URL(response.headers.get("location") || "", url).href, resolver);
        if (!next || next.hostname.replace(/^www\./, "") !== startHost.replace(/^www\./, "")) return { reason: "other_site" };
        url = next; continue;
      }
      if (!response.ok) return { reason: "unreachable" };
      const text = (await response.text()).slice(0, MAX_BYTES);
      if (!/<(rss|feed|rdf:RDF)\b/i.test(text)) return { reason: "not_a_feed" };
      return { xml: text };
    }
    return { reason: "redirects" };
  };
}

// The kept rows, refreshed at most once an hour (a lease on the stored record, so one request reads the feeds).
// store: { load() → { fetchedAt, rows } | null, lease(previousFetchedAt, now) → boolean, save({ fetchedAt, rows }) }
export function createScene({ outlets = () => [], store, readFeed, clock = Date.now, log = () => {}, budgetMs = 4000 }) {
  let memory = null, memoryAt = 0;
  async function refresh(kept, now) {
    const list = outlets();
    if (!list.length) return mergeRows(kept, [], list, now);
    const fresh = [];
    const work = Promise.all(list.map(async outlet => {
      try {
        const got = await readFeed(outlet.feedUrl);
        if (got?.xml) fresh.push(...parseFeed(got.xml, outlet));
        else log("Signal feed skipped", got?.reason || "unreadable");
      } catch (error) { log("Signal feed failed", error?.name || "Error"); }
    }));
    await Promise.race([work, new Promise(resolve => setTimeout(resolve, budgetMs))]);
    return mergeRows(kept, fresh, list, now);
  }
  return async function rows() {
    const now = clock();
    const list = outlets();
    if (memory && now - memoryAt < 60000) return mergeRows(memory, [], list, now);
    let saved = null;
    try { saved = await store.load(); } catch (error) { log("Signal scene unreadable", error?.name || "Error"); }
    let kept = Array.isArray(saved?.rows) ? saved.rows : [];
    const fetchedAt = Number(saved?.fetchedAt) || 0;
    if (list.length && now - fetchedAt >= SCENE_REFRESH_MS) {
      let mine = false;
      try { mine = await store.lease(fetchedAt, now); } catch { mine = false; }
      if (mine) {
        kept = await refresh(kept, now);
        try { await store.save({ fetchedAt: now, rows: kept }); } catch (error) { log("Signal scene not saved", error?.name || "Error"); }
      }
    }
    memory = mergeRows(kept, [], list, now); memoryAt = now;
    return memory;
  };
}
