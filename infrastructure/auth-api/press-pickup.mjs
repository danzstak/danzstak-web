// Who really published each press release (queue PRESS-PICKUP; owner 2026-12-12: "monitor the outlets and see who really
// publish the press release", "soo it a real press release distribution", "should check after 3 days then again 7 days").
//
// Runs inside the Auth API on the hourly schedule (after the account eraser), a time-boxed slice each hour. An outlet is
// checked on the day 3 days and 7 days after the day its wave could be published (an immediate wave from the day it was
// sent, a held one from the release date), from 14:00 UTC that day; a check not reached that day carries on next hour.
// For each outlet due: its own RSS/Atom feed (found once, kept on the outlet), then its own site search where the platform
// has one (WordPress, Blogger). A hit is an item on the outlet's own site, dated on or after the send, whose own text
// names DanzStak. A search that ignores the term answers with its newest posts; those never count, because the item's
// own text must match. Writes the published row and the outlet's grade (read by Admin → Watch and the sender's dashboard),
// and the pass's numbers on the release's wire record. Nothing from a page is kept but the piece's link, title and date.

import { PRESS_RELEASES, sendsPartition, publishedPartition, cleanHost } from "./press-results.mjs";

export const NAME_TEST = /danz\s?stak/i;
export const SEARCH_TERM = "DanzStak";
export const CHECK_DAYS = Object.freeze([3, 7]);
export const CHECK_HOUR_UTC = 14;
export const MAX_REQUESTS = 4;
export const CONCURRENCY = 8;
export const BOT_AGENT = "DanzStakSignalBot/1.0 (+https://danzstak.com/signal-bot.html)";
export const pickupPartition = id => `press-${id}-pickup`;
const FEED_PATHS = ["/feed", "/rss.xml", "/feed.xml"];
const MAX_ITEMS = 60;

const s = (item, name) => typeof item?.[name]?.S === "string" ? item[name].S : "";
const n = (item, name) => item?.[name]?.N !== undefined && Number.isFinite(Number(item[name].N)) ? Number(item[name].N) : null;
const dayOf = value => { const time = Date.parse(value || ""); return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : ""; };
const plus = (day, days) => { const time = Date.parse(`${day}T00:00:00Z`); return Number.isFinite(time) ? new Date(time + days * 86400000).toISOString().slice(0, 10) : ""; };
// The moment a check is due: CHECK_HOUR_UTC on its day.
export const checkTime = day => day ? Date.parse(`${day}T${String(CHECK_HOUR_UTC).padStart(2, "0")}:00:00Z`) : NaN;

// The day a wave may be published, and its two check days.
export function checkDays(send, releaseDate) {
  const base = s(send, "format") === "immediate" ? dayOf(s(send, "sentAt")) : releaseDate;
  return base ? CHECK_DAYS.map(days => plus(base, days)) : [];
}

// A mark counts only when it was made at or after that check's own due time. One outlet can get the same release in more
// than one wave, and the marks stay on its one progress row: a mark from an earlier wave says nothing about this one
// (24 Dec 2026: 2,281 of the 2,340 outlets in the wave dated 24 Dec still carried marks from 15 to 23 Dec).
const doneAt = (mark, due) => { const time = Date.parse(mark || ""); return Number.isFinite(time) && Number.isFinite(due) && time >= due; };
// The checks an outlet still has to come, whether or not their day is here. A second check done on time covers the first.
export function checksLeft(send, releaseDate, progress) {
  const [first, second] = checkDays(send, releaseDate);
  if (!first) return { first: false, second: false };
  const secondDone = doneAt(progress?.check2At, checkTime(second));
  return { first: !secondDone && !doneAt(progress?.check1At, checkTime(first)), second: !secondDone };
}
// Which check is due for one outlet now: 2 if its +7 day has come and isn't done, else 1 if its +3 day has come and isn't
// done, else 0. An outlet already found published needs no more checks.
export function dueCheck(send, releaseDate, progress, now) {
  const [first, second] = checkDays(send, releaseDate), left = checksLeft(send, releaseDate, progress);
  if (left.second && now >= checkTime(second)) return 2;
  if (left.first && now >= checkTime(first)) return 1;
  return 0;
}

const strip = value => String(value || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
const siteOf = value => { try { return new URL(value).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };
// The items of an RSS or Atom feed, with their own text (title, summary, content) for the name test.
export function feedItems(xml) {
  const text = String(xml || "");
  const generator = (text.match(/<generator\b[^>]*>([\s\S]*?)<\/generator>/i) || text.match(/<generator\b[^>]*uri=["']([^"']+)/i) || [])[1] || "";
  const items = [...text.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].slice(0, MAX_ITEMS).map(match => {
    const block = match[2];
    const title = strip((block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1]).slice(0, 300);
    let link = (block.match(/<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)/i) || block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i) || [])[1];
    if (!link) link = strip((block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i) || [])[1]);
    const when = strip((block.match(/<(pubDate|published|updated|dc:date)\b[^>]*>([\s\S]*?)<\/\1>/i) || [])[2]);
    const body = ["description", "summary", "content:encoded", "content"].map(tag => strip((block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i")) || [])[1])).join(" ");
    const at = Date.parse(when);
    return { title, link: /^https:\/\//i.test(String(link || "").trim()) ? String(link).trim().slice(0, 600) : "", at: Number.isFinite(at) ? new Date(at).toISOString() : "", text: `${title} ${body}` };
  });
  const platform = /wordpress/i.test(generator) ? "wordpress" : /blogger/i.test(generator) ? "blogger" : /substack/i.test(generator) ? "substack" : "";
  return { platform, items };
}
// A hit: on the outlet's own site, dated on or after the send, and its own text names DanzStak.
export function findHit(items, host, sentAt) {
  const since = Date.parse(sentAt || "");
  return items.find(item => item.link && item.at && (siteOf(item.link) === host || siteOf(item.link).endsWith(`.${host}`)) && Date.parse(item.at) >= (Number.isFinite(since) ? since - 86400000 : 0) && NAME_TEST.test(item.text)) || null;
}
export function searchUrl(platform, host) {
  const origin = `https://${host}`;
  if (platform === "wordpress") return `${origin}/?s=${encodeURIComponent(SEARCH_TERM)}&feed=rss2`;
  if (platform === "blogger") return `${origin}/feeds/posts/default?q=${encodeURIComponent(SEARCH_TERM)}&alt=rss`;
  return "";
}

// Sigmund's pickups (SIGMUND-WATCH part 3b; owner 16 Dec 2026: "Match the headline", and a site the release wasn't sent
// to counts; finder.md Part 13 point 2). The finder's watch keeps each page whose headline matched a release
// (sigmund-watch.mjs pickupFor) on his settings record, ops#sigmund `watch` → `pickups`, newest first. Each hourly pass
// writes the ones not yet published as that release's published rows, found by "sigmund-watch". Only the site, the page's
// own https address, its own title, the release and the two dates are read: never page text, a person or an address.
export const WATCH_FOUND_BY = "sigmund-watch";
export const WATCH_QUEUE = 50;
const plainTitle = value => String(value || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
export function watchPickups(text, releases = PRESS_RELEASES) {
  let saved = null;
  try { saved = JSON.parse(String(text || "")); } catch { return []; }
  const ids = new Set((Array.isArray(releases) ? releases : []).map(release => String(release?.id || "")).filter(Boolean));
  const seen = new Set(), rows = [];
  for (const row of Array.isArray(saved?.pickups) ? saved.pickups.slice(0, WATCH_QUEUE) : []) {
    const host = cleanHost(String(row?.host || "").replace(/^www\./, ""));
    let page = null;
    try { page = new URL(String(row?.page || "")); } catch { continue; }
    const own = page.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || page.protocol !== "https:" || (own !== host && !own.endsWith(`.${host}`))) continue;
    const release = String(row?.release || ""), publishedAt = Date.parse(row?.publishedAt || ""), foundAt = Date.parse(row?.foundAt || "");
    if (!ids.has(release) || !Number.isFinite(publishedAt) || !Number.isFinite(foundAt)) continue;
    if (seen.has(`${release} ${host}`)) continue; // one published row a site for each release: the newest find wins
    seen.add(`${release} ${host}`);
    rows.push({ release, host, url: page.href.slice(0, 600), title: plainTitle(row?.title), publishedAt: new Date(publishedAt).toISOString(), foundAt: new Date(foundAt).toISOString() });
  }
  return rows;
}

// store: sends(id), progress(id) → Map host→{check1At,check2At}, publishedHosts(id) → Set, outlet(host) → item,
// markChecked(id, host, check, at), saveOutlet(host, fields), setGrade(host, grade, why), writePublished(id, host, row),
// writeSummary(id, fields), and optionally watchPickups() → watchPickups' rows (Sigmund's pickups). readFeed(url) →
// { xml } | { reason } (public pages only, robots.txt, same site).
export function createPressPickup({ store, readFeed, releases = PRESS_RELEASES, clock = Date.now, log = () => {} }) {
  async function checkOutlet(release, send, host, check) {
    let requests = 0;
    const read = async url => { if (requests >= MAX_REQUESTS) return null; requests += 1; const got = await readFeed(url).catch(() => ({ reason: "unreachable" })); return got?.xml ? feedItems(got.xml) : null; };
    const outlet = await store.outlet(host).catch(() => null);
    const known = Array.isArray(outlet?.feedUrls?.SS) ? outlet.feedUrls.SS.filter(url => siteOf(url) === host || siteOf(url).endsWith(`.${host}`)) : [];
    let feed = null, feedUrl = "";
    for (const url of known.length ? known.slice(0, 1) : FEED_PATHS.map(path => `https://${host}${path}`)) { feed = await read(url); if (feed) { feedUrl = url; break; } }
    const platform = feed?.platform || s(outlet, "platform");
    let hit = feed ? findHit(feed.items, host, s(send, "sentAt")) : null, foundBy = hit ? "feed" : "";
    const search = searchUrl(platform, host);
    if (!hit && search) { const found = await read(search); hit = found ? findHit(found.items, host, s(send, "sentAt")) : null; if (hit) foundBy = `${platform}-search`; }
    const lastPostAt = (feed?.items || []).map(item => item.at).filter(Boolean).sort().pop() || s(outlet, "lastPostAt");
    const at = new Date(clock()).toISOString();
    await store.saveOutlet(host, { ...(feedUrl ? { feedUrls: [feedUrl] } : {}), ...(platform ? { platform } : {}), searchMethod: search ? `${platform}-search` : feedUrl ? "feed" : "none", ...(lastPostAt ? { lastPostAt } : {}) }).catch(error => log("Pickup outlet state not saved", error?.name || "Error"));
    if (hit) {
      await store.writePublished(release.id, host, { url: hit.link, title: hit.title.slice(0, 300), publishedAt: hit.at, foundAt: at, foundBy });
      await store.setGrade(host, "publisher", `Published ${hit.at.slice(0, 10)}`);
    } else if (check === 2) {
      const posted = lastPostAt && Date.parse(lastPostAt) > Date.parse(s(send, "sentAt") || "");
      await store.setGrade(host, posted ? "ignored" : "silent", posted ? "Posted other stories, not this one" : lastPostAt ? `No new posts since ${lastPostAt.slice(0, 10)}` : "No feed found");
    }
    await store.markChecked(release.id, host, check, at);
    return Boolean(hit);
  }

  // One slice: Sigmund's pickups first, then every release's outlets due, 8 at a time until the deadline. Returns counts
  // only (watch: Sigmund's pickups written now).
  async function run({ deadline = clock() + 14000 } = {}) {
    const now = clock(), result = { checked: 0, found: 0, left: 0, watch: 0 };
    const watched = typeof store.watchPickups === "function" ? await store.watchPickups().catch(error => { log("Sigmund's pickups not read", error?.name || "Error"); return []; }) : [];
    for (const release of releases) {
      if (clock() >= deadline) break;
      const [sends, progress, published] = await Promise.all([store.sends(release.id), store.progress(release.id), store.publishedHosts(release.id)]);
      // A page Sigmund matched to this release, on a site not yet published, sent the release or not.
      let fromWatch = 0;
      for (const pick of Array.isArray(watched) ? watched : []) {
        if (pick?.release !== String(release.id) || published.has(pick.host)) continue;
        try {
          await store.writePublished(release.id, pick.host, { url: pick.url, title: pick.title, publishedAt: pick.publishedAt, foundAt: pick.foundAt, foundBy: WATCH_FOUND_BY });
          await store.setGrade(pick.host, "publisher", `Published ${pick.publishedAt.slice(0, 10)}`);
          published.add(pick.host);
          fromWatch += 1;
        } catch (error) { log("Sigmund's pickup not written", error?.name || "Error"); }
      }
      result.watch += fromWatch;
      const due = [];
      for (const send of sends || []) {
        const host = cleanHost(s(send, "tourId"));
        if (!host || published.has(host)) continue;
        const check = dueCheck(send, release.releaseDate, progress.get(host), now);
        if (check) due.push({ send, host, check });
      }
      let index = 0, checked = 0, found = 0;
      const worker = async () => {
        while (index < due.length && clock() < deadline - 1500) {
          const { send, host, check } = due[index++];
          try {
            if (await checkOutlet(release, send, host, check)) { found += 1; published.add(host); }
            progress.set(host, { ...progress.get(host), [`check${check}At`]: new Date(clock()).toISOString() });
            checked += 1;
          }
          catch (error) { log("Pickup check failed", error?.name || "Error"); }
        }
      };
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, due.length) }, worker));
      const left = due.length - checked;
      result.checked += checked; result.found += found; result.left += left;
      // How many outlets still wait for each check, for Admin: written every pass, so a release whose checks haven't started
      // shows them too, and a check skipped by mistake can't go unseen.
      const waiting = { pickupFirstLeft: 0, pickupSecondLeft: 0 };
      for (const send of sends || []) {
        const host = cleanHost(s(send, "tourId"));
        if (!host || published.has(host)) continue;
        const rest = checksLeft(send, release.releaseDate, progress.get(host));
        if (rest.first) waiting.pickupFirstLeft += 1;
        if (rest.second) waiting.pickupSecondLeft += 1;
      }
      if (due.length || fromWatch) {
        const pubCount = published.size, sent = (sends || []).length;
        await store.writeSummary(release.id, { pickupRunAt: new Date(clock()).toISOString(), pickupChecked: checked, pickupLeft: left, published: pubCount, pickupPct: sent ? Math.round(pubCount / sent * 1000) / 10 : 0, ...waiting }).catch(error => log("Pickup summary not written", error?.name || "Error"));
      } else if ((sends || []).length) {
        await store.writeSummary(release.id, waiting).catch(error => log("Pickup summary not written", error?.name || "Error"));
      }
    }
    return result;
  }
  return { run, checkOutlet };
}

// What a stored grade may become: pickup never overrides a grade a person or a bounce set, except that being found
// published always wins (publisher). The second check replaces an ignored or silent grade left by an earlier wave.
export const GRADE_FROM = Object.freeze({ publisher: null, ignored: ["silent", "ignored"], silent: ["silent", "ignored"] });
export { sendsPartition, publishedPartition };
