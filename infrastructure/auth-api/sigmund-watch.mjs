// SIGMUND-WATCH, part 1: the watch's rules (docs/sigmund-training/finder.md Part 13, points 2–4; owner 14 Dec 2026: "this
// automous agent should monitor these websites mentions of one of danzstak products or anything assocciated to me or my
// webasphere"). Pure functions, no service calls: the touched-sites list, which sites a night run re-reads so every one is
// read within a week, what a blocked site means, and what counts as a mention. The finder wires them in behind the `watch`
// connector in the next PR; a connector isn't listed before it works (sigmund-connectors.mjs).
//
// Nothing here keeps an address, a person or page text. A site is a bare host; a mention is the host, the page's path, its
// own title cut to 120 characters, the term that matched and the date found. DACH sites (DE, AT, CH, LI) stay out until
// the owner says, like the hunts. Platforms (social sites, streaming, listing sites) are never watched: they aren't sites
// DanzStak touched, and Facebook and Instagram are never fetched.

import { createHash } from "node:crypto";
import { baseDomain, coldEmailBlocked, hostOf, isPlatform, plainText } from "./sigmund-finder.mjs";
import { WATCH_QUEUE, feedItems, searchUrl } from "./press-pickup.mjs";
import { PRESS_RELEASES } from "./press-results.mjs";

// The kinds of touch (Part 13 point 2), in the order they show on Admin → Sigmund.
export const TOUCH_KINDS = Object.freeze(["read", "sent", "replied", "published", "pitched", "directory"]);
export const WATCH_EVERY_DAYS = 7;          // every site is read at least once a week
export const RUNS_PER_NIGHT = 4;            // the finder's 2, 3, 4 and 5 a.m. Pacific starts
export const MAX_REQUESTS_PER_SITE = 4;     // home page, feed, site search, one more (PRESS-PICKUP's reader rules)
export const BLOCKED_REST_DAYS = 90;        // a site that refuses us or whose robots.txt says no rests, like lesson#site
export const TITLE_MAX = 120;
const DAY = 86400000;
const OWN_HOSTS = /(^|\.)danzstak\.com$/;

const bare = host => String(host || "").trim().toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
// A bare host or nothing: no scheme, path, port, address or person. "@" anywhere means it isn't a host.
export function cleanSiteHost(value) {
  const host = bare(value);
  if (!host || host.includes("@") || host.length > 253) return "";
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) return "";
  return host;
}
const iso = value => { const time = Date.parse(value || ""); return Number.isFinite(time) ? new Date(time).toISOString() : ""; };

// Why a host stays off the list, or "" when it may be watched.
export function skipReason(host, country = "") {
  if (!host) return "not-a-host";
  if (OWN_HOSTS.test(host)) return "own";
  if (isPlatform(host)) return "platform";
  if (coldEmailBlocked(host, country)) return "dach";
  return "";
}

// The touched-sites list from each kind of touch. sources: { read: [...], sent: [...], ... }, each entry a host string or
// { host, at, country }. Returns { sites: Map host → { host, kinds, firstAt, lastAt }, skipped: { reason → count } }.
// Counts only leave this function; no entry's other fields are kept.
export function touchedSites(sources = {}) {
  const sites = new Map();
  const skipped = {};
  for (const kind of TOUCH_KINDS) {
    for (const entry of Array.isArray(sources[kind]) ? sources[kind] : []) {
      const raw = typeof entry === "string" ? { host: entry } : entry || {};
      const host = cleanSiteHost(raw.host);
      const reason = skipReason(host, raw.country);
      if (reason) { skipped[reason] = (skipped[reason] || 0) + 1; continue; }
      const at = iso(raw.at);
      const site = sites.get(host) || { host, kinds: [], firstAt: "", lastAt: "" };
      if (!site.kinds.includes(kind)) site.kinds = TOUCH_KINDS.filter(name => name === kind || site.kinds.includes(name));
      if (at && (!site.firstAt || at < site.firstAt)) site.firstAt = at;
      if (at && (!site.lastAt || at > site.lastAt)) site.lastAt = at;
      sites.set(host, site);
    }
  }
  return { sites, skipped };
}

// How many sites one run reads so the whole list is read within WATCH_EVERY_DAYS: the list over the runs in a week.
export const perRunShare = total => total > 0 ? Math.ceil(total / (WATCH_EVERY_DAYS * RUNS_PER_NIGHT)) : 0;

// The sites this run reads: never-read first, then the longest since last read; a site resting after a block waits out its
// rest. reads: Map host → { lastReadAt, restUntil }. cap: the most sites the run's fetch budget allows (its requests over
// MAX_REQUESTS_PER_SITE). Returns { pick: [host], share, behind }: behind counts sites already past a week unread that
// this run can't reach, so Admin shows the gap rather than hiding it.
export function watchPick(hosts, reads = new Map(), now = Date.now(), cap = Infinity) {
  const ready = [...hosts].filter(host => !(Date.parse(reads.get(host)?.restUntil || "") > now));
  const last = host => { const time = Date.parse(reads.get(host)?.lastReadAt || ""); return Number.isFinite(time) ? time : -Infinity; };
  ready.sort((a, b) => last(a) - last(b) || (a < b ? -1 : a > b ? 1 : 0));
  const share = perRunShare(ready.length);
  const take = Math.max(0, Math.min(share, Number.isFinite(cap) ? Math.floor(cap) : share));
  const pick = ready.slice(0, take);
  const overdue = ready.filter(host => now - last(host) > WATCH_EVERY_DAYS * DAY);
  const behind = overdue.filter(host => !pick.includes(host)).length;
  return { pick, share, behind };
}

// What a page reader's answer means for a watched site. A refusal (401, 403, 429, 503) or a robots.txt no ends the site's
// read for this run and rests it BLOCKED_REST_DAYS; nothing is tried past it. Down is counted and tried again next week.
export function readOutcome(page, now = Date.now()) {
  if (page?.ok) return { state: "read" };
  if (page?.reason === "refused" || page?.reason === "robots" || [401, 403, 429, 503].includes(Number(page?.status))) {
    return { state: "blocked", stop: true, restUntil: new Date(now + BLOCKED_REST_DAYS * DAY).toISOString() };
  }
  return { state: "down", stop: true };
}

// The watch terms (Part 13 point 4). DanzStak always counts. Its products count only on a page that also names DanzStak:
// most of their names are common words (Pivot, Tribes, Bazaar, SYNC, The Roll, Mix). The owner's names and brands come
// from his own list (contacts/owner-names.json in the private bucket, passed in at run time, never in the repo); until he
// gives it, only DanzStak is on it.
export const DANZSTAK = /\bdanz\s?stak\b/i;
export const PRODUCT_NAMES = Object.freeze(["Sigmund", "Pivot", "Tribes", "Bazaar", "SYNC", "The Roll", "Mix", "Dailies", "Music HQ", "AI EPK", "EPK builder", "Shop Manager AI", "The Signal"]);
const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordTest = name => new RegExp(`(?:^|[^\\p{L}\\p{N}])${escape(name).replace(/\s+/g, "[\\s._-]+")}(?![\\p{L}\\p{N}])`, "iu");
const PRODUCT_TESTS = PRODUCT_NAMES.map(name => ({ name, test: wordTest(name) }));

// The term a text matches, or "": an owner's name first (his list), then a product with DanzStak, then DanzStak alone.
export function matchTerm(text, ownerNames = []) {
  const value = String(text || "");
  for (const name of ownerNames) {
    const clean = String(name || "").trim();
    if (clean.length >= 3 && wordTest(clean).test(value)) return clean;
  }
  if (!DANZSTAK.test(value)) return "";
  const product = PRODUCT_TESTS.find(({ test }) => test.test(value));
  return product ? product.name : "DanzStak";
}

const pageOf = (link, host) => {
  try {
    const url = new URL(link);
    const own = bare(url.hostname);
    if (url.protocol !== "https:" || (own !== host && !own.endsWith(`.${host}`))) return null;
    const path = `${url.pathname}${url.search}`.slice(0, 300) || "/";
    return { path, page: `https://${own}${path}` };
  } catch { return null; }
};
// The mentions among a site's own items ({ title, link, at, text }, as press-pickup.mjs's feedItems gives them): on the
// site's own https pages, one per page (path is the page's path, page its whole https address on the site). The row keeps no quote from the page: the text is read for the term and dropped.
// While the text is read, a mention whose page carries a release's headline also gets pickup: { release, publishedAt }
// (Part 3, pickupFor); a mention that matches no release has none.
export function findMentions(items, host, { ownerNames = [], now = Date.now(), releases = PRESS_RELEASES } = {}) {
  const site = cleanSiteHost(host);
  if (!site) return [];
  const seen = new Set();
  const rows = [];
  for (const item of Array.isArray(items) ? items : []) {
    const own = pageOf(item?.link, site);
    if (!own || seen.has(own.page)) continue;
    const term = matchTerm(`${item?.title || ""} ${item?.text || ""}`, ownerNames);
    if (!term) continue;
    seen.add(own.page);
    const pickup = pickupFor(item, releases, { foundAt: now });
    rows.push({ host: site, path: own.path, page: own.page, title: String(item?.title || "").replace(/\s+/g, " ").trim().slice(0, TITLE_MAX), term, foundAt: new Date(now).toISOString(), ...(pickup ? { pickup: { release: pickup.release, publishedAt: pickup.publishedAt } } : {}) });
  }
  return rows;
}

// ---- Part 2: the watch step (SIGMUND-WATCH) ----------------------------------------------------------------------------
// The touched-hosts snapshot and the owner's names list, both in the private contacts bucket (never in the repo or a log).
export const TOUCHED_KEY = "contacts/touched-hosts.json";
export const OWNER_NAMES_KEY = "contacts/owner-names.json";
// One run's share of the watch. Claude's choice, not the owner's: 75 sites and 300 requests a run (4 runs a night, so
// up to 2,100 sites a week, enough for the 2,087 outlets the launch release went to: owner 16 Dec, "The list of sites
// would be the emails that was sent out for the outleta press release"), 6 sites read at once, and 4 minutes of the
// run's 15, taken before the hunt so the weekly read never waits on it. Past that, the run says how many sites are
// behind a week.
export const WATCH_CAPS = Object.freeze({ sites: 75, requests: 300, at: 6, ms: 4 * 60000 });
export const RECENT_MENTIONS = 20;          // the newest mentions Admin shows
export const PAGE_RULES = Object.freeze({ timeoutMs: 15000, maxBytes: 2000000 }); // PRESS-PICKUP's reader: 15 s and 2 MB a page
export const WATCH_STATES = Object.freeze(["read", "blocked", "down", "moved"]);
const FEED_TYPE = /application\/(?:rss|atom)\+xml/i;

// A mention's key in his memory: 16 hex characters of a hash of the page's address, so a page is kept once.
export const pathFingerprint = page => createHash("sha256").update(String(page || "")).digest("hex").slice(0, 16);

const onSite = (url, host) => {
  const own = hostOf(url);
  return Boolean(own) && (own === host || own.endsWith(`.${host}`) || baseDomain(own) === baseDomain(host));
};
// The site's own feed, from the home page's <link rel="alternate" type="application/rss+xml"> (or Atom), on the same
// site and https only; "" when the page names none.
export function feedLink(html, pageUrl, host) {
  for (const [tag] of String(html || "").matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel=["']?alternate\b/i.test(tag) || !FEED_TYPE.test(tag)) continue;
    const href = (tag.match(/\bhref=["']([^"']+)["']/i) || [])[1];
    if (!href) continue;
    try {
      const url = new URL(href.replace(/&amp;/g, "&"), pageUrl || `https://${host}/`);
      if (url.protocol === "https:" && onSite(url.href, host)) return url.href;
    } catch { /* not a link */ }
  }
  return "";
}
// WordPress or Blogger, from the home page's own generator line, so its site search can be read.
export function sitePlatform(html) {
  const generator = (String(html || "").match(/<meta\b[^>]*name=["']generator["'][^>]*>/i) || [""])[0];
  return /wordpress/i.test(generator) ? "wordpress" : /blogger/i.test(generator) ? "blogger" : "";
}
// The site the home page ended on, when it is another one (the site moved); "" when it stayed home.
export function movedTo(pageUrl, host) {
  const end = cleanSiteHost(hostOf(pageUrl));
  return end && baseDomain(end) !== baseDomain(host) ? end : "";
}
const titleOf = html => plainText((String(html || "").match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();

// One site's read: the home page, then its own feed (the one the page names, else /feed/), then its site search for
// DanzStak where it is WordPress or Blogger: at most MAX_REQUESTS_PER_SITE requests, each taken from the run's budget
// (take() → false when it is used up). fetchPage(url, { feed }) is the finder's page reader (robots.txt, public https
// only, the bot checks). A refusal on any request ends the site's read and rests it; a robots.txt no on the feed or
// the search only skips that request. Returns { state, requests, mentions, movedTo, reason, cut }: cut is true when
// the budget ran out part way.
export async function readSite(host, { fetchPage, take = () => true, ownerNames = [], now = Date.now() } = {}) {
  let requests = 0, cut = false;
  const ask = async (url, feed = false) => {
    if (requests >= MAX_REQUESTS_PER_SITE || !take()) { cut = true; return null; }
    requests += 1;
    return fetchPage(url, { feed }).catch(() => null);
  };
  const home = await ask(`https://${host}/`);
  if (!home && cut) return { state: "", requests, mentions: [], cut };
  const first = readOutcome(home, now);
  if (first.state !== "read") return { state: first.state, requests, mentions: [], reason: home?.reason === "robots" ? "robots" : first.state === "blocked" ? "refused" : "down", cut };
  const moved = movedTo(home.url, host);
  if (moved) return { state: "moved", movedTo: moved, requests, mentions: [], cut };
  const items = [{ title: titleOf(home.body), link: home.url || `https://${host}/`, text: plainText(home.body).slice(0, 200000) }];
  const refusedNow = page => page && !page.ok && (page.reason === "refused" || [401, 403, 429, 503].includes(Number(page.status)));
  const feed = await ask(feedLink(home.body, home.url, host) || `https://${host}/feed/`, true);
  if (refusedNow(feed)) return { state: "blocked", reason: "refused", requests, mentions: [], cut };
  let platform = "";
  if (feed?.ok) { const read = feedItems(feed.body); platform = read.platform; items.push(...read.items); }
  const search = searchUrl(platform || sitePlatform(home.body), host);
  if (search) {
    const found = await ask(search, true);
    if (refusedNow(found)) return { state: "blocked", reason: "refused", requests, mentions: [], cut };
    if (found?.ok) items.push(...feedItems(found.body).items);
  }
  return { state: "read", requests, mentions: findMentions(items, host, { ownerNames, now }), cut };
}

// The watch step, run by the finder after the inbox while the `watch` and `web` connectors are on. Everything it touches
// is passed in:
//   fetchPage(url, { feed }) → { ok, url, body } | { ok: false, reason, status } (finderPageReader with PAGE_RULES)
//   store: touchedList() → the snapshot (touchedSites' shape), ownerNames() → [names], siteReads(hosts) → Map host →
//     { lastReadAt, restUntil, mentions }, saveWatchedSite(site), siteAnswered(host, outcome), keepMention(row) → "new" |
//     "known" | "" (refused by his memory's guard), saveWatchSummary(summary, fresh, pickups): pickups are the kept
//     mentions that are a release's pickup (pickupQueueRow), new or known, for the Auth API's hourly pass (Part 3b)
// A dry run reads and counts, and writes nothing. Returns counts only (Admin and the run log): never a page or a person.
export function createWatchStep({ fetchPage, store, clock = Date.now, caps = WATCH_CAPS, log = () => {} }) {
  return async function run({ dryRun = true, endMs = Infinity } = {}) {
    const report = { stopped: "", listed: 0, skipped: {}, names: 0, picked: 0, read: 0, blocked: 0, down: 0, moved: 0, behind: 0, requests: 0, mentions: 0, newMentions: 0, pickups: 0, readThisWeek: 0 };
    const snapshot = await store.touchedList().catch(() => null);
    if (!snapshot || typeof snapshot !== "object") return { ...report, stopped: "NO_TOUCHED_LIST" };
    const { sites, skipped } = touchedSites(snapshot);
    report.listed = sites.size;
    report.skipped = skipped;
    if (!sites.size) return { ...report, stopped: "NO_TOUCHED_LIST" };
    const names = await store.ownerNames().catch(() => []);
    const ownerNames = (Array.isArray(names) ? names : []).map(String).filter(name => name.trim().length >= 3);
    report.names = ownerNames.length;
    const reads = await store.siteReads([...sites.keys()]).catch(() => null);
    if (!(reads instanceof Map)) return { ...report, stopped: "NO_SITE_READS" };
    const startMs = clock(), stopAt = Math.min(endMs, startMs + caps.ms);
    const { pick, behind } = watchPick(sites.keys(), reads, startMs, Math.min(caps.sites, Math.floor(caps.requests / MAX_REQUESTS_PER_SITE)));
    report.picked = pick.length;
    report.behind = behind;
    let requests = 0, capHit = false, timeUp = false;
    const take = () => {
      if (clock() >= stopAt) { timeUp = true; return false; }
      if (requests >= caps.requests) { capHit = true; return false; }
      requests += 1;
      return true;
    };
    const queue = [...pick], readNow = new Set(), fresh = [], picks = [];
    let waiting = 0; // picked sites the budget ran out on before their home page
    const one = async host => {
      const result = await readSite(host, { fetchPage, take, ownerNames, now: clock() }).catch(() => ({ state: "down", requests: 0, mentions: [] }));
      if (!result.state) { waiting += 1; return; } // the budget ran out before the home page: the site waits for the next run
      report[result.state] += 1;
      readNow.add(host);
      report.mentions += result.mentions.length;
      report.pickups += result.mentions.filter(row => row.pickup).length;
      let added = 0;
      for (const row of result.mentions) {
        if (dryRun) continue;
        const kept = await store.keepMention(row).catch(error => { log("Mention not kept", error?.name || "Error"); return ""; });
        if (kept === "new") { added += 1; fresh.push(row); }
        const queued = kept ? pickupQueueRow(row) : null;
        if (queued) picks.push(queued);
      }
      report.newMentions += dryRun ? 0 : added;
      if (dryRun) return;
      const site = sites.get(host), before = reads.get(host) || {};
      await store.saveWatchedSite({ host, kinds: site.kinds, firstAt: site.firstAt, lastAt: site.lastAt, lastReadAt: new Date(clock()).toISOString(), state: result.state, movedTo: result.movedTo || "", mentions: (Number(before.mentions) || 0) + added })
        .catch(error => log("Watched site not kept", error?.name || "Error"));
      if (result.state === "blocked" || result.state === "down") await store.siteAnswered(host, result.state === "down" ? "down" : result.reason === "robots" ? "robots" : "refused").catch(() => null);
    };
    const worker = async () => {
      while (queue.length && !timeUp && !capHit) {
        if (clock() >= stopAt) { timeUp = true; break; }
        await one(queue.shift());
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, caps.at) }, worker));
    report.requests = requests;
    const weekAgo = clock() - WATCH_EVERY_DAYS * 86400000;
    for (const host of sites.keys()) {
      const last = readNow.has(host) && !dryRun ? clock() : Date.parse(reads.get(host)?.lastReadAt || "");
      if (Number.isFinite(last) && last > weekAgo) report.readThisWeek += 1;
    }
    // TIME or CAP only when picked sites were left unread; a site cut part way by the last request still counts as read.
    const left = queue.length + waiting;
    report.stopped = left && timeUp ? "TIME" : left && capHit ? "CAP" : "DONE";
    if (!dryRun) {
      const at = new Date(clock()).toISOString();
      await store.saveWatchSummary({ at, listed: report.listed, readThisWeek: report.readThisWeek, behind: report.behind, read: report.read, blocked: report.blocked, down: report.down, moved: report.moved, newMentions: report.newMentions, pickups: report.pickups, stopped: report.stopped }, fresh, picks)
        .catch(error => log("Watch summary not kept", error?.name || "Error"));
    }
    return report;
  };
}

// ---- Part 3: which release a mention is a pickup for (owner 16 Dec 2026, "Match the headline") -------------------------
// finder.md Part 13 point 2: a mention counts as a pickup for the release whose headline, or a translation of it, is in
// the article, within 30 days of that release going out. A site the release wasn't sent to counts too. A page that
// matches no release stays a mention. The headlines are the ones each release really went out under
// (press-results.mjs PRESS_RELEASES: pressTitle and headlines); nothing here guesses a translation.
//
// Claude's readings, not the owner's words (on the report for him to confirm): "going out" is the release's first send
// (distributedOn), with a day's grace before it for time zones, as PRESS-PICKUP's findHit has. A page with no date of its
// own is dated by the day Sigmund found it: a headline exists only from its release's send, so such a page can't be
// older than that send, and it counts only if found inside the 30 days.
export const PICKUP_DAYS = 30;
const PICKUP_MIN_WORDS = 5; // a headline shorter than this is too plain to tell one release from any other page
// Lower case, accents and punctuation gone, one space between words: the headline as a page prints it, in a title, a
// quote or the body, matches; a shortened or reworded headline doesn't.
export const headlineText = value => String(value || "").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// A release's headlines, each once, in the shape headlineText gives; too-short ones are left out.
export function releaseHeadlines(release) {
  const all = [release?.pressTitle, ...(Array.isArray(release?.headlines) ? release.headlines : [])].map(headlineText);
  return [...new Set(all)].filter(text => text.split(" ").length >= PICKUP_MIN_WORDS);
}
// The release a page is a pickup for: { release, headline, publishedAt, dated } or null. item is a page or feed item
// ({ title, text, at }, as feedItems or readSite gives it); foundAt is when Sigmund read it. When two releases share a
// headline, the one that went out last before the page wins.
export function pickupFor(item, releases = PRESS_RELEASES, { foundAt = Date.now() } = {}) {
  const text = ` ${headlineText(`${item?.title || ""} ${item?.text || ""}`)} `;
  if (!text.trim()) return null;
  const own = Date.parse(item?.at || "");
  const when = Number.isFinite(own) ? own : new Date(foundAt).getTime();
  if (!Number.isFinite(when)) return null;
  let best = null;
  for (const release of Array.isArray(releases) ? releases : []) {
    const out = Date.parse(`${release?.distributedOn || ""}T00:00:00Z`);
    if (!Number.isFinite(out) || when < out - DAY || when > out + PICKUP_DAYS * DAY) continue;
    const headline = releaseHeadlines(release).find(words => text.includes(` ${words} `));
    if (headline && (!best || out > best.out)) best = { out, release: String(release.id), headline };
  }
  return best ? { release: best.release, headline: best.headline, publishedAt: new Date(when).toISOString(), dated: Number.isFinite(own) } : null;
}

// ---- Part 3b: Sigmund's pickups, queued for the press pickup pass -----------------------------------------------------
// The finder's role can't write the press rows (DANZSTAK-Tours), and the Auth API reads only his settings record, so a
// pickup travels on that record: ops#sigmund `watch` → `pickups`, newest first, at most WATCH_QUEUE, one a site for each
// release. press-pickup.mjs watchPickups reads it back and writes the release's published rows each hour; a row already
// there is left as it is, so a pickup queued twice is written once.
export function pickupQueueRow(row) {
  const host = cleanSiteHost(row?.host);
  if (!host || !row?.pickup?.release || !row?.page) return null;
  const publishedAt = Date.parse(row.pickup.publishedAt || ""), foundAt = Date.parse(row.foundAt || "");
  if (!Number.isFinite(publishedAt) || !Number.isFinite(foundAt)) return null;
  return { host, page: String(row.page), title: String(row.title || "").slice(0, TITLE_MAX), release: String(row.pickup.release), publishedAt: new Date(publishedAt).toISOString(), foundAt: new Date(foundAt).toISOString() };
}
// The record's list after a run: this run's pickups and the ones before, one a site for each release, newest first, cut
// to WATCH_QUEUE. For one site and release the article itself wins over the site's front page that only lists its
// headline, then the newest find.
const frontPage = page => { try { const url = new URL(page); return url.pathname === "/" && !url.search; } catch { return true; } };
export function queuePickups(before = [], fresh = [], cap = WATCH_QUEUE) {
  const rows = [...(Array.isArray(fresh) ? fresh : []), ...(Array.isArray(before) ? before : [])].filter(row => row?.host && row?.release && row?.page);
  const best = new Map();
  for (const row of rows) {
    const key = `${row.release} ${row.host}`, held = best.get(key);
    const better = !held || (frontPage(held.page) && !frontPage(row.page)) || (frontPage(held.page) === frontPage(row.page) && String(row.foundAt || "") > String(held.foundAt || ""));
    if (better) best.set(key, row);
  }
  return [...best.values()].sort((a, b) => String(b.foundAt || "").localeCompare(String(a.foundAt || ""))).slice(0, cap);
}
