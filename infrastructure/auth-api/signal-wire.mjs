// The Signal's wire from the music press (owner 10 Dec 2026: "Pull news from other sources until we have enough
// writers and users to use it", "Add to the signal", "Try and get news that have preview images or videos").
//
// Until DanzStak members publish enough on their own, The Signal's front page also lists headlines from music news
// sites' own public RSS feeds. Each one is shown only as a link: the headline, the site's name, the date and the
// picture or video still the site's feed itself offers for it, loaded from the site's own server. No article text is
// copied or kept, nothing is stored, and a tap opens the story on the site that wrote it.
//
// - Only the feeds below, read at most every 30 minutes, robots.txt respected, https only, public addresses only.
// - Stories with a picture or a video come first; one without either is used only when too few have one.
// - Mixed so no one site fills the page (6 a site at most), newest first, the same story once.
// - It turns itself off once members have published WIRE_UNTIL stories and newsletters in the last 30 days.
import { lookup } from "node:dns/promises";
import { safePublicUrl } from "./link-preview.mjs";
import { decodeHtml, robotsAllows } from "./ai-epk.mjs";

// Checked 10 Dec 2026: each answers its feed to a reader and its robots.txt allows it; genre is the site's beat.
export const WIRE_FEEDS = [
  { id: "stereogum", name: "Stereogum", url: "https://www.stereogum.com/feed/", genre: "Indie" },
  { id: "brooklynvegan", name: "BrooklynVegan", url: "https://www.brooklynvegan.com/feed/", genre: "Punk" },
  { id: "kerrang", name: "Kerrang!", url: "https://www.kerrang.com/feed.rss", genre: "Rock" },
  { id: "loudwire", name: "Loudwire", url: "https://loudwire.com/feed/", genre: "Metal" },
  { id: "metalinjection", name: "Metal Injection", url: "https://metalinjection.net/feed", genre: "Metal" },
  { id: "mixmag", name: "Mixmag", url: "https://mixmag.net/rss.xml", genre: "Electronic" },
  { id: "edm", name: "EDM.com", url: "https://edm.com/.rss/full/", genre: "Electronic" },
  { id: "dancingastronaut", name: "Dancing Astronaut", url: "https://dancingastronaut.com/feed/", genre: "Electronic" },
  { id: "thequietus", name: "The Quietus", url: "https://thequietus.com/feed/", genre: "Underground" }
];
export const WIRE_UNTIL = 30;          // member stories + public newsletters in 30 days that switch the wire off
export const WIRE_MAX = 40;
export const WIRE_PER_SITE = 6;
export const WIRE_MIN_PICTURED = 12;   // fewer pictured stories than this: plain headlines fill in
const CACHE_MS = 30 * 60 * 1000;
const FEED_MAX_BYTES = 1500000;
const FEED_TIMEOUT_MS = 4000;
const USER_AGENT = "DanzStakSignal/1.0 (+https://danzstak.com/signal.html)";

const oneLine = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const cdata = value => String(value ?? "").replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1");
const tag = (xml, name) => cdata((xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, "i")) || [])[1] || "");
const attr = (element, name) => decodeHtml((element.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i")) || [])[1] || "");
const https = value => { try { const url = new URL(decodeHtml(String(value || "").trim())); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; } };

// A YouTube video named anywhere in the item (its link, an embed, media:content): its id, for a still and a play mark.
export function youtubeId(text) {
  const match = String(text || "").match(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?(?:[^"'\s<>]*&(?:amp;)?)?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : "";
}

// The item's own picture, in the order feeds put it: media:thumbnail, media:content (an image), an image enclosure,
// the site's own image field, then the first picture in its summary or body.
export function itemPicture(item) {
  for (const element of item.match(/<media:thumbnail\b[^>]*>/gi) || []) { const url = https(attr(element, "url")); if (url) return url; }
  for (const element of item.match(/<media:content\b[^>]*>/gi) || []) {
    const medium = attr(element, "medium").toLowerCase(), type = attr(element, "type").toLowerCase(), url = https(attr(element, "url"));
    if (url && (medium === "image" || type.startsWith("image/") || (!medium && !type && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url)))) return url;
  }
  for (const element of item.match(/<enclosure\b[^>]*>/gi) || []) { const url = https(attr(element, "url")); if (url && attr(element, "type").toLowerCase().startsWith("image/")) return url; }
  const own = https(tag(item, "mi:image_url")); if (own) return own;
  for (const field of ["description", "content:encoded"]) {
    const raw = tag(item, field), html = raw.includes("<img") ? raw : decodeHtml(raw);
    for (const img of html.match(/<img\b[^>]*>/gi) || []) {
      const url = https(attr(img, "src"));
      const width = Number(attr(img, "width")) || 0, height = Number(attr(img, "height")) || 0;
      if (url && !(width && width < 120) && !(height && height < 80) && !/(pixel|spacer|gravatar|feedburner|emoji)/i.test(url)) return url;
    }
  }
  return "";
}

// One feed's items: headline, link, date, picture and video. No summaries or article text.
export function parseFeed(xml, feed) {
  const items = [];
  for (const item of String(xml || "").match(/<item\b[\s\S]*?<\/item>/gi) || []) {
    const headline = oneLine(decodeHtml(tag(item, "title").replace(/<[^>]+>/g, "")), 200);
    const guidPermalink = !/<guid\b[^>]*isPermaLink=["']false["']/i.test(item);
    const link = https(tag(item, "link").trim()) || (guidPermalink ? https(tag(item, "guid").trim()) : "");
    if (headline.length < 8 || !link) continue;
    const date = new Date(tag(item, "pubDate") || tag(item, "dc:date") || "");
    const video = youtubeId([link, (item.match(/<media:content\b[^>]*>/gi) || []).join(" "), tag(item, "content:encoded"), tag(item, "description")].join(" "));
    const picture = itemPicture(item) || (video ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : "");
    items.push({ kind: "wire", headline, url: link, source: feed.name, site: feed.id, genres: [feed.genre], photo: picture, video: Boolean(video), createdAt: Number.isFinite(date.getTime()) ? date.toISOString() : "" });
  }
  return items;
}

const sameStory = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// The front page's mix: pictured first, newest first, no site more than WIRE_PER_SITE times, each story once.
export function mixWire(lists, { now = Date.now() } = {}) {
  const seenLinks = new Set(), seenTitles = new Set(), perSite = new Map(), recent = now - 14 * 24 * 3600 * 1000;
  const all = lists.flat().filter(item => item.createdAt && Date.parse(item.createdAt) > recent && Date.parse(item.createdAt) <= now + 3600 * 1000)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const keep = [];
  for (const item of all) {
    const linkKey = item.url.replace(/[?#].*$/, "").replace(/\/$/, ""), titleKey = sameStory(item.headline);
    if (seenLinks.has(linkKey) || seenTitles.has(titleKey) || (perSite.get(item.site) || 0) >= WIRE_PER_SITE) continue;
    seenLinks.add(linkKey); seenTitles.add(titleKey); perSite.set(item.site, (perSite.get(item.site) || 0) + 1);
    keep.push(item);
  }
  const pictured = keep.filter(item => item.photo);
  const shown = pictured.length >= WIRE_MIN_PICTURED ? pictured : [...pictured, ...keep.filter(item => !item.photo)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return shown.slice(0, WIRE_MAX);
}

// Whether the wire still runs: off once members published WIRE_UNTIL stories and public newsletters in 30 days.
export function wireOn(memberItems, now = Date.now()) {
  const since = now - 30 * 24 * 3600 * 1000;
  return memberItems.filter(item => Date.parse(item?.createdAt || "") >= since).length < WIRE_UNTIL;
}

export function createSignalWire({ fetcher = fetch, resolver = lookup, clock = Date.now, log = () => {}, feeds = WIRE_FEEDS } = {}) {
  const lastGood = new Map(), robots = new Map();
  let cache = null, pending = null;

  async function get(raw, accept, maxBytes) {
    let current = await safePublicUrl(raw, resolver);
    for (let hop = 0; current && hop < 4; hop++) {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);
      try {
        const response = await fetcher(current.href, { redirect: "manual", signal: controller.signal, headers: { accept, "user-agent": USER_AGENT } });
        if (response.status >= 300 && response.status < 400) { current = await safePublicUrl(new URL(response.headers.get("location") || "", current).href, resolver); continue; }
        if (!response.ok) return null;
        const text = await response.text();
        return text.length > maxBytes ? text.slice(0, maxBytes) : text;
      } catch { return null; } finally { clearTimeout(timer); }
    }
    return null;
  }
  async function allowed(url) {
    const { origin, pathname } = new URL(url);
    const known = robots.get(origin);
    if (known && clock() - known.at < 24 * 3600 * 1000) return robotsAllows(known.text, pathname);
    const text = await get(`${origin}/robots.txt`, "text/plain", 200000);
    robots.set(origin, { text: text || "", at: clock() });
    return robotsAllows(text || "", pathname);
  }
  async function readFeed(feed) {
    try {
      if (!(await allowed(feed.url))) { log("Signal wire: robots.txt says no", feed.id); return []; }
      const xml = await get(feed.url, "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8", FEED_MAX_BYTES);
      const items = xml ? parseFeed(xml, feed) : [];
      if (items.length) { lastGood.set(feed.id, items); return items; }
    } catch (error) { log("Signal wire: feed failed", feed.id, error?.name || "Error"); }
    return lastGood.get(feed.id) || [];
  }
  // The wire, read again at most every 30 minutes; one read at a time; a failed feed keeps its last good list.
  return async function wire() {
    if (cache && clock() - cache.at < CACHE_MS) return cache.items;
    pending ||= Promise.all(feeds.map(readFeed)).then(lists => { cache = { at: clock(), items: mixWire(lists, { now: clock() }) }; return cache.items; }).finally(() => { pending = null; });
    return pending;
  };
}
