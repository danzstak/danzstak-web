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

import { coldEmailBlocked, isPlatform } from "./sigmund-finder.mjs";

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

const pathOf = (link, host) => {
  try {
    const url = new URL(link);
    const own = bare(url.hostname);
    if (url.protocol !== "https:" || (own !== host && !own.endsWith(`.${host}`))) return "";
    return `${url.pathname}${url.search}`.slice(0, 300) || "/";
  } catch { return ""; }
};
// The mentions among a site's own items ({ title, link, at, text }, as press-pickup.mjs's feedItems gives them): on the
// site's own https pages, one per path. The row keeps no quote from the page: the text is read for the term and dropped.
export function findMentions(items, host, { ownerNames = [], now = Date.now() } = {}) {
  const site = cleanSiteHost(host);
  if (!site) return [];
  const seen = new Set();
  const rows = [];
  for (const item of Array.isArray(items) ? items : []) {
    const path = pathOf(item?.link, site);
    if (!path || seen.has(path)) continue;
    const term = matchTerm(`${item?.title || ""} ${item?.text || ""}`, ownerNames);
    if (!term) continue;
    seen.add(path);
    rows.push({ host: site, path, title: String(item?.title || "").replace(/\s+/g, " ").trim().slice(0, TITLE_MAX), term, foundAt: new Date(now).toISOString() });
  }
  return rows;
}
