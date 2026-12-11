// Music news videos (spec 53-news-videos; owner 9 Dec 2026: "pull and embed music news videos from YouTube channels",
// 11 Dec: "Both", news videos and outlets' headlines on The Signal). The channels' own public YouTube feeds
// (www.youtube.com/feeds/videos.xml?channel_id=…, no key) are read at most every 30 minutes by one request (a lease on
// the stored record), the newest few videos per channel kept for 30 days. A row keeps only the video id, its title as the
// channel wrote it, the channel, the date and the channel's kind, region and tags. Never a download or a copy: the
// videos play in YouTube's own player. Nothing about members.
import { NEWS_VIDEO_SOURCES } from "./news-video-sources.mjs";

export const NEWS_VIDEO_PARTITION = "news-videos";
export const NEWS_VIDEO_REFRESH_MS = 30 * 60000;
export const NEWS_VIDEO_KEEP_MS = 30 * 86400000;
export const PER_CHANNEL = 4;
export const NEWS_VIDEO_MAX = 200;
const FEED = "https://www.youtube.com/feeds/videos.xml?channel_id=";
const MAX_BYTES = 400_000, TIMEOUT_MS = 4000, AT_ONCE = 8;
const VIDEO_ID = /^[\w-]{11}$/, CHANNEL_ID = /^UC[\w-]{22}$/;

const decode = value => String(value || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/&quot;/g, "\"").replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const clean = (value, max) => decode(value).replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// The checked channel list: a real channel id, a name, a kind and a region; anything else is left out.
export function videoSources(list = NEWS_VIDEO_SOURCES) {
  return list.filter(source => CHANNEL_ID.test(source?.id || "") && source.name && source.kind && source.region);
}

// Owner 11 Dec ("This is kind of an ad"): a video a brand paid for is an ad, and DanzStak never shows ads in Mix. It is left out
// when it says so (sponsored, paid promotion, presented by, in partnership with, #ad) or when a brand's name leads the title
// ("Honda | Hit-Boy | SPIN") or the description credits a brand's account ("with @hondamotorcycles").
const PAID_WORDS = /\b(sponsored|paid (?:promotion|partnership)|in partnership with|presented by|brought to you by|powered by|in association with)\b|#(?:ad|ads|sponsored|partner|paidpartnership)\b/i;
const BRANDS = ["honda", "toyota", "ford", "chevrolet", "chevy", "jeep", "hyundai", "kia", "nissan", "bmw", "mercedes", "audi", "volkswagen", "subaru", "harley-davidson", "yamaha motor", "red bull", "monster energy", "coca-cola", "coke", "pepsi", "mountain dew", "bud light", "budweiser", "heineken", "corona", "jack daniel's", "hennessy", "jägermeister", "jagermeister", "smirnoff", "samsung", "verizon", "at&t", "t-mobile", "nike", "adidas", "puma", "converse", "vans", "levi's", "mcdonald's", "taco bell", "doritos", "bose", "jbl", "uber", "lyft", "visa", "mastercard", "american express", "amex", "chase", "capital one", "squarespace", "nordvpn", "expressvpn", "crocs", "skechers", "white claw", "liquid death", "celsius"];
const escapeRe = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BRAND_LEAD = new RegExp(`^\\s*(?:${BRANDS.map(escapeRe).join("|")})\\s*(?:[|:x×–—-]|presents\\b)`, "i");
const BRAND_HANDLE = new RegExp(`(?:with|by|from|x)\\s+@(?:${BRANDS.map(brand => escapeRe(brand.replace(/[^a-z0-9]/g, ""))).join("|")})[a-z0-9_.]*`, "i");
export function brandedVideo(title, description = "") {
  const words = `${title || ""}\n${description || ""}`;
  return PAID_WORDS.test(words) || BRAND_LEAD.test(title || "") || BRAND_HANDLE.test(description || "");
}

// One channel's feed as rows, newest first. Shorts (their link says /shorts/) are left out; the channel in the feed must be
// the one asked for.
export function parseVideoFeed(xml, source) {
  const text = String(xml || "").slice(0, MAX_BYTES);
  const rows = [];
  for (const [, block] of text.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)) {
    const id = clean((block.match(/<yt:videoId>([\s\S]*?)<\/yt:videoId>/i) || [])[1], 20);
    const channel = clean((block.match(/<yt:channelId>([\s\S]*?)<\/yt:channelId>/i) || [])[1], 30);
    const link = (block.match(/<link\b[^>]*href=["']([^"']+)["']/i) || [])[1] || "";
    const title = clean((block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1], 200);
    const at = Date.parse(clean((block.match(/<published>([\s\S]*?)<\/published>/i) || [])[1], 40));
    const description = clean((block.match(/<media:description\b[^>]*>([\s\S]*?)<\/media:description>/i) || [])[1], 2000);
    if (!VIDEO_ID.test(id) || channel !== source.id || /\/shorts\//i.test(link) || !title || !Number.isFinite(at)) continue;
    if (brandedVideo(title, description)) continue;
    rows.push({ id, title, channelId: source.id, channel: source.name, kind: source.kind, region: source.region, tags: source.tags || [], at: new Date(at).toISOString() });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, PER_CHANNEL);
}

// Fresh rows merged into the kept ones: one row per video, channels no longer on the list dropped, 30 days, the newest
// PER_CHANNEL of each channel, newest first, NEWS_VIDEO_MAX at most.
export function mergeVideos(kept, fresh, sources, now) {
  const channels = new Map(sources.map(source => [source.id, source]));
  const byId = new Map();
  for (const row of [...(fresh || []), ...(kept || [])]) {
    const source = row && channels.get(row.channelId);
    if (!source || !VIDEO_ID.test(row.id || "") || byId.has(row.id) || brandedVideo(row.title)) continue;
    const at = Date.parse(row.at);
    if (!Number.isFinite(at) || at > now + 3600000 || now - at > NEWS_VIDEO_KEEP_MS) continue;
    byId.set(row.id, { id: row.id, title: clean(row.title, 200), channelId: source.id, channel: source.name, kind: source.kind, region: source.region, tags: source.tags || [], at: row.at });
  }
  const perChannel = new Map();
  return [...byId.values()].sort((a, b) => b.at.localeCompare(a.at))
    .filter(row => { const n = (perChannel.get(row.channelId) || 0) + 1; perChannel.set(row.channelId, n); return n <= PER_CHANNEL; })
    .slice(0, NEWS_VIDEO_MAX);
}

// Reads one channel's feed from YouTube's own feed address only (the channel id is from the checked list, never from a
// request): 4 s, 400 KB, no redirects followed.
export function createVideoFeedReader({ fetcher = fetch } = {}) {
  return async function readVideoFeed(channelId) {
    if (!CHANNEL_ID.test(channelId || "")) return { reason: "bad_channel" };
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetcher(FEED + channelId, { redirect: "manual", signal: controller.signal, headers: { accept: "application/atom+xml, application/xml;q=0.9" } });
      if (!response.ok) return { reason: "unreachable" };
      const xml = (await response.text()).slice(0, MAX_BYTES);
      return /<feed\b/i.test(xml) ? { xml } : { reason: "not_a_feed" };
    } catch { return { reason: "unreachable" }; }
    finally { clearTimeout(timer); }
  };
}

// The kept videos, refreshed at most every 30 minutes by one request.
// store: { load() → { fetchedAt, rows } | null, lease(previousFetchedAt, now) → boolean, save({ fetchedAt, rows }) }
export function createNewsVideos({ sources = videoSources(), store, readFeed, clock = Date.now, log = () => {}, budgetMs = 6000 }) {
  let memory = null, memoryAt = 0;
  async function refresh(kept, now) {
    const fresh = [], queue = [...sources];
    const worker = async () => {
      for (let source = queue.shift(); source; source = queue.shift()) {
        try {
          const got = await readFeed(source.id);
          if (got?.xml) fresh.push(...parseVideoFeed(got.xml, source));
          else log("News video feed skipped", got?.reason || "unreadable");
        } catch (error) { log("News video feed failed", error?.name || "Error"); }
      }
    };
    const work = Promise.all(Array.from({ length: AT_ONCE }, worker));
    await Promise.race([work, new Promise(resolve => setTimeout(resolve, budgetMs))]);
    return mergeVideos(kept, fresh, sources, now);
  }
  return async function videos() {
    const now = clock();
    if (memory && now - memoryAt < 60000) return memory;
    let saved = null;
    try { saved = await store.load(); } catch (error) { log("News videos unreadable", error?.name || "Error"); }
    let kept = Array.isArray(saved?.rows) ? saved.rows : [];
    const fetchedAt = Number(saved?.fetchedAt) || 0;
    if (sources.length && now - fetchedAt >= NEWS_VIDEO_REFRESH_MS) {
      let mine = false;
      try { mine = await store.lease(fetchedAt, now); } catch { mine = false; }
      if (mine) {
        kept = await refresh(kept, now);
        try { await store.save({ fetchedAt: now, rows: kept }); } catch (error) { log("News videos not saved", error?.name || "Error"); }
      }
    }
    memory = mergeVideos(kept, [], sources, now); memoryAt = now;
    return memory;
  };
}
