// "Around the scene" (spec 58 v2; owner 9 Dec 2026: "pull some free news from some sites to fill in the holes", "so its
// not just danzstak membrs until there is enough members"). Headlines from outlets' own public RSS or Atom feeds, on the
// list Claude keeps in data/signal-feeds.json. A row keeps only the outlet's headline exactly as published, the outlet's
// name and site, the time, the link to the outlet's own page and the address of the preview picture the outlet's own feed
// gives for that article (owner 11 Dec: "get the previews to the articles"), shown like a link preview and linking to the
// outlet. Never article text or a summary; the picture is never copied or stored, only its https address.
// robots.txt is read before every fetch; public addresses only; small reads; once an hour; 50 rows kept, 14 days each.
import { lookup } from "node:dns/promises";
import { safePublicUrl, parseHead } from "./link-preview.mjs";
import { robotsAllows, decodeHtml } from "./ai-epk.mjs";

export const SCENE_PARTITION = "signal-scene";
export const SCENE_KEEP_MS = 14 * 86400000;
export const SCENE_REFRESH_MS = 3600000;
export const SCENE_MAX = 50;
export const PER_OUTLET = 5;
export const PICTURE_TRIES = 16;
const PAGE_BYTES = 600_000, PAGE_CHUNK = 70_000;
const PICTURE_TAG = /<meta\b[^>]*(og|twitter):image[^>]*>/i;
const MAX_BYTES = 600_000, TIMEOUT_MS = 4000, MAX_REDIRECTS = 3;
const AGENT = "DanzStakSignal/1.0 (+https://danzstak.com/signal)";

// How many outside headlines an issue carries: 8 while it has fewer than 10 member stories, 4 at 10–29, none from 30.
// How many outside headlines an issue shows (owner 1 Jan 2027: "the signal needs to pull news stories to fill it up to look
// like a real online zine"): a full page of them while members' own stories are few, still a page once members fill it.
export const sceneRowCount = memberStories => memberStories < 10 ? 36 : memberStories < 30 ? 24 : 12;

export const notIcon = link => link && !/favicon|apple-touch-icon|\/icons?\/|site-?logo|[-_/]logo[-_.]/i.test(new URL(link).pathname) ? link : "";
export const httpsLink = value => { try { const url = new URL(String(value || "").trim()); return url.protocol === "https:" && url.href.length <= 600 ? url.href : ""; } catch { return ""; } };
export const host = value => { try { return new URL(value).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
// Reading a feed takes the same short time however long or broken it is: each look starts where the last one ended, and a
// tag is at most 2,000 characters.
const CLEAN_CHARS = 4000, MAX_BLOCKS = 400;
export const clean = (value, max) => decodeHtml(decodeHtml(String(value || "").slice(0, CLEAN_CHARS).replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]*>/g, " ")).replace(/<[^>]*>/g, " ")).replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
// The elements with one of these names ("item|entry"), in order: { tag, body }, the body up to its own closing tag. One that
// is never closed is passed over.
export function elements(text, names, most = MAX_BLOCKS) {
  const out = [], open = new RegExp(`<(${names})\\b[^>]{0,2000}>`, "gi"), unclosed = new Set();
  for (let match = open.exec(text); match && out.length < most; match = open.exec(text)) {
    const name = match[1].toLowerCase();
    if (unclosed.has(name)) continue;
    const close = new RegExp(`</${name}>`, "gi");
    close.lastIndex = open.lastIndex;
    const end = close.exec(text);
    if (!end) { unclosed.add(name); continue; }
    out.push({ tag: match[0], body: text.slice(open.lastIndex, end.index) });
    open.lastIndex = close.lastIndex;
  }
  return out;
}
const first = (text, names) => elements(text, names, 1)[0]?.body;

// The language an outlet writes in: two letters, English when the list doesn't say.
export const feedLanguage = value => /^[a-z]{2}$/.test(String(value || "").toLowerCase()) ? String(value).toLowerCase() : "en";

// The outlets that can be read: a name, an https site and an https feed address. An entry with no feed is skipped.
export function feedOutlets(data) {
  const list = Array.isArray(data?.outlets) ? data.outlets : [];
  return list.map(entry => ({ name: clean(entry?.name, 80), site: httpsLink(entry?.site), feedUrl: httpsLink(entry?.feedUrl), language: feedLanguage(entry?.language), genres: Array.isArray(entry?.genres) ? entry.genres.map(value => clean(value, 30)).filter(Boolean).slice(0, 4) : [] }))
    .filter(entry => entry.name && entry.site && entry.feedUrl && host(entry.feedUrl) && host(entry.feedUrl).endsWith(host(entry.site).split(".").slice(-2).join(".")));
}

// The article's preview picture as the feed gives it: media:thumbnail, media:content (an image), an image enclosure, then the
// first <img> in the item's own content. https only, at most 600 characters; anything else gives "".
export function feedPicture(block) {
  const text = String(block || "");
  const attr = (tag, name) => decodeHtml(((tag.match(new RegExp(`\\b${name}=["']([^"']+)["']`, "i")) || [])[1]) || "");
  const tags = name => (text.match(new RegExp(`<${name}\\b[^>]{0,2000}>`, "gi")) || []).slice(0, 40);
  const isImage = tag => { const type = attr(tag, "type"), medium = attr(tag, "medium"); return medium === "image" || /^image\//i.test(type) || (!type && !medium && /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(attr(tag, "url"))); };
  const candidates = [
    ...tags("media:thumbnail").map(tag => attr(tag, "url")),
    ...tags("media:content").filter(isImage).map(tag => attr(tag, "url")),
    ...tags("enclosure").filter(isImage).map(tag => attr(tag, "url")),
  ];
  const body = text.replace(/<!\[CDATA\[|\]\]>/g, "");
  const img = decodeHtml(body).match(/<img\b[^>]{0,2000}?\bsrc=["']([^"']{1,2000})["']/i);
  if (img) candidates.push(decodeHtml(img[1]));
  for (const candidate of candidates) { const link = notIcon(httpsLink(candidate)); if (link) return link; }
  return "";
}

// An item's own address: its alternate link, else any link's href, else the link's text, else a permanent guid.
export function itemLink(block) {
  const tags = (block.match(/<link\b[^>]{0,2000}>/gi) || []).slice(0, 40), href = tag => (String(tag || "").match(/\bhref=["']([^"']+)/i) || [])[1];
  const guid = () => elements(block, "guid").find(item => /isPermaLink=["']true["']/i.test(item.tag))?.body;
  const link = href(tags.find(tag => /\brel=["']alternate["']/i.test(tag) && href(tag))) || href(tags.find(href)) || clean(first(block, "link"), 600) || clean(guid(), 600);
  return httpsLink(decodeHtml(String(link || "").trim()));
}

// A feed's items as rows: { outlet, site, headline, link, at, picture }. RSS 2.0 <item> or Atom <entry>. The link must be
// on the outlet's own site; the picture is the feed's own preview address or "".
export function parseFeed(xml, outlet) {
  const text = String(xml || "").slice(0, MAX_BYTES);
  const blocks = elements(text, "item|entry").map(item => item.body);
  const siteHost = host(outlet.site).split(".").slice(-2).join(".");
  const rows = [];
  for (const block of blocks) {
    const headline = clean(first(block, "title"), 200);
    const link = itemLink(block);
    const when = clean(first(block, "pubDate|published|updated|dc:date"), 80);
    const at = Date.parse(when);
    if (!headline || !link || !host(link).endsWith(siteHost) || !Number.isFinite(at)) continue;
    rows.push({ outlet: outlet.name, site: outlet.site, language: feedLanguage(outlet.language), headline, link, at: new Date(at).toISOString(), picture: feedPicture(block) });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, PER_OUTLET);
}

// The rows an issue shows: newest first, but one outlet at a time (round robin), so a busy outlet never fills the strip
// and two cards in a row never come from the same outlet while another outlet has a row left. Rows with a picture first.
// language (owner 11 Dec: "if they are in Italy then have news articles that are in Italian"): the reader's language
// first, then the rest only to fill the strip.
function roundRobin(rows, count) {
  const queues = new Map();
  const ordered = [...rows].sort((a, b) => Number(!a.picture) - Number(!b.picture) || String(b.at).localeCompare(String(a.at)));
  for (const row of ordered) { if (!queues.has(row.outlet)) queues.set(row.outlet, []); queues.get(row.outlet).push(row); }
  const out = [];
  while (out.length < count && queues.size) {
    for (const [outlet, queue] of queues) { if (out.length >= count) break; out.push(queue.shift()); if (!queue.length) queues.delete(outlet); }
  }
  return out;
}
export function mixOutlets(rows, count, language = "") {
  const all = [...(rows || [])];
  const want = language ? feedLanguage(language) : "";
  const own = want ? roundRobin(all.filter(row => feedLanguage(row.language) === want), count) : [];
  const rest = roundRobin(want ? all.filter(row => feedLanguage(row.language) !== want) : all, count - own.length);
  return [...own, ...rest].map(({ pictureTried, ...row }) => row);
}

// Fresh rows merged into the kept ones: one row per link, outlets no longer on the list dropped, 14 days, 50 at most
// in each language (so the English outlets never push the Italian, French, German or Spanish ones out), newest first.
export function mergeRows(kept, fresh, outlets, now) {
  const names = new Set(outlets.map(outlet => outlet.name));
  const byLink = new Map();
  for (const row of [...(fresh || []), ...(kept || [])]) {
    if (!row || !names.has(row.outlet)) continue;
    const seen = byLink.get(row.link);
    if (seen) {
      // A fresh row wins, but keeps the picture found earlier and the mark that its page was already tried.
      if (!seen.picture && httpsLink(row.picture)) { seen.picture = httpsLink(row.picture); delete seen.pictureTried; }
      else if (!seen.picture && row.pictureTried) seen.pictureTried = true;
      continue;
    }
    const at = Date.parse(row.at);
    if (!Number.isFinite(at) || at > now + 3600000 || now - at > SCENE_KEEP_MS) continue;
    const picture = httpsLink(row.picture);
    byLink.set(row.link, { outlet: row.outlet, site: row.site, language: feedLanguage(row.language), headline: row.headline, link: row.link, at: row.at, picture, ...(!picture && row.pictureTried ? { pictureTried: true } : {}) });
  }
  const perLanguage = new Map();
  return [...byLink.values()].sort((a, b) => b.at.localeCompare(a.at)).filter(row => {
    const n = (perLanguage.get(row.language) || 0) + 1;
    perLanguage.set(row.language, n);
    return n <= SCENE_MAX;
  });
}

// Waits for work at most ms, then gives up on it (stop() lets go of what it holds). The timer never outlives the work.
export async function within(work, ms, stop = () => {}) {
  let timer = null;
  const late = new Promise((resolve, reject) => { timer = setTimeout(() => { stop(); reject(Object.assign(new Error("Too slow"), { name: "TimeoutError" })); }, Math.max(0, ms)); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}

// Reads one feed: public address, robots.txt allows it, at most 3 redirects on the same site, 600 KB. A site has 4 s to
// answer and then 4 s to send its text: one that answers at once and then goes quiet is left, like one that never answers.
export function createFeedFetcher({ fetcher = fetch, resolver = lookup, agent = AGENT, timeoutMs = TIMEOUT_MS } = {}) {
  const robots = new Map();
  // → { response, reading }: reading(work) runs the work that reads the body, within its own time.
  async function get(url, accept) {
    const controller = new AbortController(), limited = work => within(work, timeoutMs, () => controller.abort());
    const response = await limited(fetcher(url, { redirect: "manual", signal: controller.signal, headers: { accept, "user-agent": agent } }));
    return { response, reading: work => limited(work()) };
  }
  // The name lookup has the same limit: null when the address isn't public, or nothing answers for it in time.
  const publicUrl = value => within(safePublicUrl(value, resolver), timeoutMs).catch(() => null);
  async function robotsText(origin) {
    if (robots.has(origin)) return robots.get(origin);
    let body = "";
    try { const { response, reading } = await get(`${origin}/robots.txt`, "text/plain"); if (response.ok) body = (await reading(() => response.text())).slice(0, 100000); } catch { body = ""; }
    robots.set(origin, body);
    return body;
  }
  // The article's own link-preview picture (og:image or twitter:image), read only when the feed gave none: the outlet's own
  // page, robots.txt allows it, same site, read only until its og:image tag (at most 600 KB; some sites put it after the
  // <head> or behind 300 KB of scripts), 4 s. Returns an https address or "".
  async function pictureOf(link) {
    let url = await publicUrl(link);
    if (!url) return "";
    const startHost = url.hostname.replace(/^www\./, "");
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!robotsAllows(await robotsText(url.origin), url.pathname)) return "";
      let response, reading;
      try { ({ response, reading } = await get(url.href, "text/html,application/xhtml+xml")); } catch { return ""; }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = await publicUrl(new URL(response.headers.get("location") || "", url).href);
        if (!next || next.hostname.replace(/^www\./, "") !== startHost) return "";
        url = next; continue;
      }
      if (!response.ok || !String(response.headers.get("content-type") || "").includes("html")) return "";
      let html = "";
      try {
        await reading(async () => {
          const reader = response.body?.getReader?.();
          if (reader) {
            const decoder = new TextDecoder();
            while (html.length < PAGE_BYTES) { const { done, value } = await reader.read(); if (done) break; html += decoder.decode(value, { stream: true }); if (PICTURE_TAG.test(html.slice(-PAGE_CHUNK))) break; }
            try { await reader.cancel(); } catch {}
          } else html = (await response.text()).slice(0, PAGE_BYTES);
        });
      } catch { return ""; }
      const tags = (html.match(/<meta\b[^>]*>/gi) || []).filter(tag => /(og|twitter):image/i.test(tag)).join("");
      return notIcon(httpsLink(parseHead(tags, url.href).image));
    }
    return "";
  }
  // The feeds a site's own home page names (<link rel="alternate" type="application/rss+xml|atom+xml">): robots.txt allows
  // it, same site, read only until </head> (at most 300 KB), 4 s. Returns up to 3 https addresses on the same site.
  async function feedsOnHome(site) {
    let url = await publicUrl(site);
    if (!url) return [];
    const startHost = url.hostname.replace(/^www\./, "");
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!robotsAllows(await robotsText(url.origin), url.pathname)) return [];
      let response, reading;
      try { ({ response, reading } = await get(url.href, "text/html,application/xhtml+xml")); } catch { return []; }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = await publicUrl(new URL(response.headers.get("location") || "", url).href);
        if (!next || next.hostname.replace(/^www\./, "") !== startHost) return [];
        url = next; continue;
      }
      if (!response.ok || !String(response.headers.get("content-type") || "").includes("html")) return [];
      let html = "";
      try {
        await reading(async () => {
          const reader = response.body?.getReader?.();
          if (reader) {
            const decoder = new TextDecoder();
            while (html.length < 300000) { const { done, value } = await reader.read(); if (done) break; html += decoder.decode(value, { stream: true }); if (/<\/head>/i.test(html.slice(-PAGE_CHUNK))) break; }
            try { await reader.cancel(); } catch {}
          } else html = (await response.text()).slice(0, 300000);
        });
      } catch { return []; }
      return feedLinks(html, url.href);
    }
    return [];
  }
  readFeed.pictureOf = pictureOf;
  readFeed.feedsOnHome = feedsOnHome;
  return readFeed;
  async function readFeed(feedUrl) {
    let url = await publicUrl(feedUrl);
    if (!url) return { reason: "not_public" };
    const startHost = url.hostname;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!robotsAllows(await robotsText(url.origin), url.pathname)) return { reason: "robots" };
      let response, reading;
      try { ({ response, reading } = await get(url.href, "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8")); } catch { return { reason: "unreachable" }; }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = await publicUrl(new URL(response.headers.get("location") || "", url).href);
        if (!next || next.hostname.replace(/^www\./, "") !== startHost.replace(/^www\./, "")) return { reason: "other_site" };
        url = next; continue;
      }
      if (!response.ok) return { reason: "unreachable" };
      let text = "";
      try { text = (await reading(() => response.text())).slice(0, MAX_BYTES); } catch { return { reason: "unreachable" }; }
      if (!/<(rss|feed|rdf:RDF)\b/i.test(text)) return { reason: "not_a_feed" };
      return { xml: text };
    }
    return { reason: "redirects" };
  }
}

// The feed addresses a page's <head> names, on the page's own site, https, at most 3, RSS before Atom.
export function feedLinks(html, pageUrl) {
  const head = String(html || "").split(/<\/head>/i)[0];
  const siteHost = host(pageUrl).split(".").slice(-2).join(".");
  const out = [];
  for (const tag of head.match(/<link\b[^>]{0,2000}>/gi) || []) {
    if (!/\brel=["']?alternate/i.test(tag) || !/\btype=["']?application\/(rss|atom)\+xml/i.test(tag)) continue;
    if (/comments?\b|\/comments\//i.test(tag)) continue;
    const href = (tag.match(/\bhref=["']([^"']+)["']/i) || [])[1];
    let link = "";
    try { link = httpsLink(new URL(decodeHtml(href || ""), pageUrl).href); } catch { link = ""; }
    if (link && host(link).endsWith(siteHost) && !out.includes(link)) out.push(link);
  }
  return out.sort((a, b) => Number(/atom/i.test(a)) - Number(/atom/i.test(b))).slice(0, 3);
}

// The kept rows, refreshed at most once an hour (a lease on the stored record, so one request reads the feeds).
// store: { load() → { fetchedAt, rows } | null, lease(previousFetchedAt, now) → boolean, save({ fetchedAt, rows }) }
export function createScene({ outlets = () => [], store, readFeed, pictureOf = readFeed?.pictureOf, clock = Date.now, log = () => {}, budgetMs = 4000, pictureBudgetMs = 3000 }) {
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
    const merged = mergeRows(kept, fresh, list, now);
    // The newest rows the feed gave no picture for: the article's own preview picture, each article tried once.
    if (typeof pictureOf === "function") {
      const missing = merged.filter(row => !row.picture && !row.pictureTried).slice(0, PICTURE_TRIES);
      const fill = Promise.all(missing.map(async row => {
        row.pictureTried = true;
        try { row.picture = (await pictureOf(row.link)) || ""; } catch { row.picture = ""; }
        if (row.picture) delete row.pictureTried;
      }));
      await Promise.race([fill, new Promise(resolve => setTimeout(resolve, pictureBudgetMs))]);
    }
    return merged;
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
