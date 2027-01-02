// The owner's outlets on The Signal (owner 1 Jan 2027: "the signal needs to pull news stories to fill it up to look like
// a real online zine", "use the outlets i gave you before"). The sites of the news outlets in the owner's outlet list are
// kept private: hosts only (never an address, a person or a note), in the Tours table under signal-outlets / hosts#0..n,
// written from the private contact store by the managing session, never in this repository. Each hour this:
//   1. finds the public news feed of the next sites on the list, from the <link rel="alternate"> tags on the site's own
//      home page, else /feed or /rss.xml (robots.txt first, the site's own address only), and remembers it;
//   2. reads the next feeds it knows, in turn, and keeps only music, arts and culture items in the six languages The Signal
//      reads in (English, Italian, French, Spanish, German, Portuguese).
// A row is the same as on the curated list (signal-feeds.mjs): the outlet's headline as published, its name and site, the
// time, the link to its own page and the address of the preview picture its feed gives. Never article text. 14 days.
import { parseFeed, feedLanguage, httpsLink, host, clean, within, elements, itemLink, SCENE_KEEP_MS } from "./signal-feeds.mjs";

export const OUTLETS_PARTITION = "signal-outlets";
export const SHARDS = 16;
export const FIND_PER_TICK = 80;
export const READ_PER_TICK = 160;
export const RETRY_AFTER_DAYS = 30;
export const DIR_PER_LANGUAGE = 80;
export const DIR_MAX_BYTES = 330000;
export const LANGUAGES = ["en", "it", "fr", "es", "de", "pt"];
const CONCURRENCY = 16;
// The most time one site gets, whatever it does: its robots.txt, home page and feeds together.
export const SITE_MS = 8000;

// The hosts on the list: lower case, no www., a real domain, once each.
export function outletHosts(data) {
  const seen = new Set();
  for (const value of Array.isArray(data?.hosts) ? data.hosts : []) {
    const name = String(value || "").trim().toLowerCase().replace(/^www\./, "");
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name) && name.length <= 100) seen.add(name);
  }
  return [...seen];
}

// Which of the 16 stored records keeps a host's feed: a small stable hash.
export function shardOf(name) {
  let h = 0;
  for (const char of String(name)) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h % SHARDS;
}

// The language a feed writes in: its own <language> tag first, else the site's country ending, else unknown ("").
const BY_TLD = { it: "it", sm: "it", fr: "fr", be: "fr", lu: "fr", es: "es", mx: "es", ar: "es", cl: "es", co: "es", pe: "es", uy: "es", ve: "es", ec: "es", bo: "es", py: "es", cr: "es", gt: "es", do: "es", cu: "es", de: "de", at: "de", ch: "de", li: "de", pt: "pt", br: "pt", ao: "pt", mz: "pt", uk: "en", us: "en", ca: "en", au: "en", nz: "en", ie: "en", za: "en", com: "en", org: "en", net: "en", info: "en", news: "en", fm: "en", io: "en", co_uk: "en", live: "en", music: "en", media: "en", online: "en", blog: "en", mag: "en", zine: "en", rocks: "en" };
export function languageOf(xml, site) {
  const tag = String(xml || "").slice(0, 20000).match(/<(?:language|dc:language)\b[^>]*>\s*([A-Za-z]{2})(?:[-_][A-Za-z]{2,4})?\s*</i);
  if (tag) return tag[1].toLowerCase();
  const atom = String(xml || "").slice(0, 4000).match(/<feed\b[^>]*\bxml:lang=["']([A-Za-z]{2})/i);
  if (atom) return atom[1].toLowerCase();
  const tld = host(site).split(".").pop();
  return BY_TLD[tld] || "";
}

// The feed's own name (channel or feed <title>), else the site's host.
export function feedName(xml, site) {
  const text = String(xml || "").slice(0, 20000).replace(/<(item|entry)\b[\s\S]*$/i, "");
  const title = clean((text.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1], 60).replace(/\s*[-|–—:»]\s*(rss|feed|atom|news feed|all (posts|articles|news)).*$/i, "").trim();
  return title && title.length >= 2 ? title : host(site);
}

// Music, arts and culture only: the item's own categories, its link's section or its headline say so. Words in all six
// languages. A general paper's politics, business or sport never reaches the magazine.
const ARTS = /\b(music|musik|musica|música|musique|musical|album|albums|single|ep|lp|vinyl|tour|touring|concert|concerts|konzert|konzerte|concerto|concerti|concierto|conciertos|show|gig|gigs|festival|festivals|band|bands|rapper|rap|hip[- ]?hop|techno|house|electronic|elettronica|electrónica|électro|punk|metal|rock|jazz|blues|soul|reggae|dj|club|clubs|nightlife|record|records|label|song|songs|canzone|canción|chanson|lied|lyrics|singer|cantante|chanteuse|chanteur|sänger|sängerin|artist|artists|artista|artisti|artiste|künstler|arts?|kunst|arte|culture|culture|kultur|cultura|cultural|entertainment|spettacoli|spettacolo|espectáculos|spectacles|unterhaltung|entretenimento|film|films|cinema|cinéma|kino|movie|movies|theatre|theater|teatro|théâtre|opera|oper|ópera|dance|danza|danse|tanz|streaming|spotify|bandcamp|soundcloud|grammy|grammys|billboard|playlist|premiere|première|estreia|estreno|lançamento|uscita|sortie|neues album|nuovo album|nuevo disco|nouvel album|novo álbum)\b/i;
const ARTS_PATH = /\/(music|musik|musica|musique|culture|cultura|kultur|arts?|kunst|entertainment|spettacoli|espectaculos|spectacles|unterhaltung|entretenimento|showbiz|leisure|tempo-libero|cinema|film|kino|stage|theatre|theater|nightlife|events?|concerts?|festivals?|gigs?|reviews?|recensioni|critiques|rezensionen|resenhas|criticas)(\/|-|$)/i;
export function isArtsItem(block, link) {
  const text = String(block || "");
  const terms = (text.match(/<category\b[^>]{0,2000}>/gi) || []).slice(0, 40).map(tag => (tag.match(/\bterm=["']([^"']+)["']/i) || [])[1] || "");
  const categories = [...terms, ...elements(text, "category|dc:subject", 40).map(item => item.body)].map(value => clean(value, 80)).join(" ");
  if (categories && ARTS.test(categories)) return true;
  try { if (ARTS_PATH.test(new URL(link).pathname)) return true; } catch { /* no link */ }
  const title = clean(elements(text, "title", 1)[0]?.body, 200);
  return ARTS.test(title);
}

// A feed's rows for the magazine: the curated parser, then only music, arts and culture items in one of the six languages.
export function outletRows(xml, entry) {
  const language = entry.l || languageOf(xml, entry.site);
  if (!LANGUAGES.includes(language)) return [];
  const blocks = elements(String(xml || ""), "item|entry").map(item => item.body);
  const keep = new Set();
  for (const block of blocks) {
    const title = clean(elements(block, "title", 1)[0]?.body, 200);
    if (isArtsItem(block, itemLink(block))) keep.add(title);
  }
  if (!keep.size) return [];
  return parseFeed(xml, { name: entry.n || host(entry.site), site: entry.site, language })
    .filter(row => keep.has(row.headline))
    .map(row => ({ ...row, language, dir: true }));
}

// The magazine's rows from the owner's outlets: one per link, 14 days, at most 80 in each language, the newest kept, and
// small enough for one stored record (330 KB).
export function mergeOutletRows(kept, fresh, now) {
  const byLink = new Map();
  for (const row of [...(fresh || []), ...(kept || [])]) {
    if (!row?.link || byLink.has(row.link)) continue;
    const at = Date.parse(row.at);
    if (!Number.isFinite(at) || at > now + 3600000 || now - at > SCENE_KEEP_MS) continue;
    if (!LANGUAGES.includes(row.language)) continue;
    byLink.set(row.link, { outlet: String(row.outlet || "").slice(0, 80), site: row.site, language: row.language, headline: row.headline, link: row.link, at: row.at, picture: httpsLink(row.picture), dir: true });
  }
  const perLanguage = new Map();
  let rows = [...byLink.values()].sort((a, b) => b.at.localeCompare(a.at)).filter(row => {
    const n = (perLanguage.get(row.language) || 0) + 1;
    perLanguage.set(row.language, n);
    return n <= DIR_PER_LANGUAGE;
  });
  while (rows.length && JSON.stringify(rows).length > DIR_MAX_BYTES) rows = rows.slice(0, Math.floor(rows.length * 0.9));
  return rows;
}

// One hour's work. hosts: the list; readFeed: signal-feeds' fetcher (readFeed(url) → { xml } | { reason }, plus
// readFeed.feedsOnHome(site) → [feed urls]); store: { loadAll() → { state, shards: [16 maps], rows }, saveShard(i, map),
// saveState(state), saveRows(rows) }.
// It always ends by its deadline: one site never holds up the rest, and the place in the list is saved before the reading
// starts, so a run that is cut short never begins again on the same sites.
export function createOutletFeeds({ hosts = async () => [], readFeed, store, clock = Date.now, log = () => {}, siteMs = SITE_MS }) {
  // Reads the items side by side until the deadline; use(item, got) gets each answer that came in time (null: nothing did
  // within siteMs). One still reading at the deadline is left, without a word about it. → how many were started.
  async function pool(items, read, use, deadline) {
    const queue = [...items];
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      while (queue.length && clock() < deadline) {
        const item = queue.shift(), left = deadline - clock();
        try {
          const got = await within(read(item), Math.min(siteMs, left)).catch(error => { if (error?.name !== "TimeoutError") throw error; return left < siteMs ? undefined : null; });
          if (got === undefined) return;
          use(item, got);
        } catch (error) { log("Signal outlet feed failed", error?.name || "Error"); }
      }
    }));
    return items.length - queue.length;
  }
  async function findFeed(site) {
    const candidates = [];
    try { candidates.push(...await readFeed.feedsOnHome(site)); } catch { /* try the usual addresses */ }
    if (!candidates.length) candidates.push(`${site}/feed`, `${site}/rss.xml`);
    for (const feedUrl of candidates.slice(0, 3)) {
      const got = await readFeed(feedUrl);
      if (got?.xml) return { feedUrl, xml: got.xml };
    }
    return null;
  }
  return {
    async tick({ deadline = clock() + 20000 } = {}) {
      const list = outletHosts({ hosts: await hosts() });
      if (!list.length) return { found: 0, read: 0, rows: 0 };
      const now = clock(), today = Math.floor(now / 86400000);
      const { state = {}, shards = [], rows: kept = [] } = await store.loadAll();
      const maps = Array.from({ length: SHARDS }, (_, i) => (shards[i] && typeof shards[i] === "object" ? shards[i] : {}));
      const changed = new Set();
      const fresh = [];
      let found = 0, read = 0;
      // 1. Find feeds: the next sites not yet tried, or tried without luck over 30 days ago.
      const start = (Number(state.findCursor) || 0) % list.length;
      const toFind = [];
      let scanned = 0;
      while (scanned < list.length && toFind.length < FIND_PER_TICK) {
        const name = list[(start + scanned) % list.length];
        const entry = maps[shardOf(name)][name];
        if (!entry || (!entry.f && today - Number(entry.x || 0) >= RETRY_AFTER_DAYS)) toFind.push(name);
        scanned += 1;
      }
      let findCursor = (start + scanned) % list.length, readCursor = Number(state.readCursor) || 0;
      if (toFind.length) await store.saveState({ findCursor, readCursor, at: now });
      const tried = await pool(toFind, name => findFeed(`https://${name}`), (name, got) => {
        const site = `https://${name}`, shard = shardOf(name);
        changed.add(shard);
        if (!got) { maps[shard][name] = { x: today }; return; }
        const language = languageOf(got.xml, site);
        maps[shard][name] = { f: got.feedUrl, n: feedName(got.xml, site), ...(language ? { l: language } : {}) };
        found += 1;
        fresh.push(...outletRows(got.xml, { ...maps[shard][name], site }));
      }, deadline - 6000);
      // No time for the last ones: the next run starts with them.
      if (tried < toFind.length) findCursor = list.indexOf(toFind[tried]);
      // 2. Read the feeds already known, in turn (only those in the six languages, or whose language isn't known yet).
      const known = list.filter(name => { const entry = maps[shardOf(name)][name]; return entry?.f && (!entry.l || LANGUAGES.includes(entry.l)); });
      const toRead = known.length ? Array.from({ length: Math.min(READ_PER_TICK, known.length) }, (_, i) => known[(readCursor + i) % known.length]) : [];
      // What was found is kept before the reading goes on, with the next place in the list of feeds.
      for (const shard of changed) await store.saveShard(shard, maps[shard]);
      changed.clear();
      if (toRead.length) await store.saveState({ findCursor, readCursor: (readCursor + toRead.length) % known.length, at: now });
      const started = await pool(toRead, name => readFeed(maps[shardOf(name)][name].f), (name, got) => {
        const shard = shardOf(name), entry = maps[shard][name];
        read += 1;
        if (!got?.xml) { if (got?.reason === "robots" || got?.reason === "not_a_feed") { maps[shard][name] = { x: today }; changed.add(shard); } return; }
        if (!entry.l) { const language = languageOf(got.xml, `https://${name}`); if (language) { entry.l = language; changed.add(shard); } }
        fresh.push(...outletRows(got.xml, { ...entry, site: `https://${name}` }));
      }, deadline - 2500);
      if (known.length) readCursor = (readCursor + started) % known.length;
      const rows = mergeOutletRows(kept, fresh, now);
      for (const shard of changed) await store.saveShard(shard, maps[shard]);
      await store.saveState({ findCursor, readCursor, at: now });
      await store.saveRows(rows);
      return { tried, found, read, fresh: fresh.length, rows: rows.length, feeds: known.length };
    }
  };
}

// The rows the magazine shows from the owner's outlets (the request path reads them, never the feeds), kept a minute.
export function createOutletRows({ load, clock = Date.now, log = () => {} }) {
  let memory = [], memoryAt = 0;
  return async function rows() {
    const now = clock();
    if (memoryAt && now - memoryAt < 60000) return memory;
    try { memory = mergeOutletRows(await load(), [], now); } catch (error) { log("Signal outlet rows unreadable", error?.name || "Error"); }
    memoryAt = now;
    return memory;
  };
}

export { feedLanguage };
