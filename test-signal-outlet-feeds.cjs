"use strict";
// The owner's outlets on The Signal (owner 1 Jan 2027: "fill it up to look like a real online zine", "use the outlets i
// gave you before"). Checks:
// - the owner's outlet list never enters the repository: hosts only, read from the Tours table at run time;
// - a site's feed is found from its home page's <link rel="alternate">, else /feed; a comments feed and another site's
//   feed are never used; nothing found → tried again only after 30 days;
// - only music, arts and culture items are kept (categories, the link's section, the headline), in the six languages;
//   a general paper's politics stays out; a Russian or Polish feed stays out;
// - rows keep only headline, outlet, site, language, link, time, picture; 14 days; 80 a language; one stored record;
// - the hourly run moves on through the list (cursor), reads known feeds in turn, and stops at its deadline;
// - the issue route mixes them after the curated outlets, and the hourly run starts it (never on a reader's request).
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const O = await import("./infrastructure/auth-api/signal-outlet-feeds.mjs");
  const F = await import("./infrastructure/auth-api/signal-feeds.mjs");

  // The list stays private (owner's outlet list): never a file in this public repository; read from the Tours table.
  assert.ok(!fs.existsSync("data/signal-outlet-hosts.json"), "the owner's outlet list is not in the repository");
  assert.ok(!fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes("signal-outlet-hosts"), "nor in the deploy bundle");
  assert.deepEqual(O.outletHosts({ hosts: ["WWW.Paper.test", "paper.test", "bad host", "x.test/path", "ok.co.uk", "me@mail.test"] }), ["paper.test", "ok.co.uk"], "plain hosts only, once each");
  const hosts = Array.from({ length: 200 }, (_, i) => `site${i}.test`);

  // Finding a feed on the home page.
  const home = `<html><head><link rel="alternate" type="application/rss+xml" href="/comments/feed/"><link rel="alternate" type="application/rss+xml" href="https://other.test/feed"><link rel="alternate" type="application/atom+xml" href="/atom.xml"><link rel="alternate" type="application/rss+xml" title="News" href="/feed/"></head><body><link rel="alternate" type="application/rss+xml" href="/late.xml"></body></html>`;
  assert.deepEqual(F.feedLinks(home, "https://paper.test/"), ["https://paper.test/feed/", "https://paper.test/atom.xml"], "RSS before Atom, same site, no comments feed, only in <head>");

  // Music, arts and culture only.
  assert.equal(O.isArtsItem("<title>Parliament passes the budget</title>", "https://paper.test/politics/budget"), false, "politics stays out");
  assert.equal(O.isArtsItem("<title>Quiet night in town</title><category>Music</category>", "https://paper.test/x"), true, "a Music category counts");
  assert.equal(O.isArtsItem("<title>Tonight</title>", "https://paper.test/culture/tonight"), true, "a culture section counts");
  assert.equal(O.isArtsItem("<title>Nuovo album dei Verdena in uscita</title>", "https://giornale.test/x"), true, "an Italian headline counts");
  assert.equal(O.languageOf('<rss><channel><language>it-IT</language></channel></rss>', "https://x.com"), "it", "the feed's own language");
  assert.equal(O.languageOf("<rss></rss>", "https://zeitung.de"), "de", "else the country ending");
  assert.equal(O.languageOf("<rss></rss>", "https://gazeta.pl"), "", "else unknown");

  const feed = (title, items, lang = "") => `<?xml version="1.0"?><rss version="2.0"><channel><title>${title}</title>${lang ? `<language>${lang}</language>` : ""}${items}</channel></rss>`;
  const item = (headline, path, date, extra = "") => `<item><title>${headline}</title><link>https://PAPER${path}</link><pubDate>${date}</pubDate><description>ARTICLE TEXT NEVER KEPT</description>${extra}</item>`;
  const now = Date.parse("2026-12-31T20:00:00Z");
  const fresh = "Thu, 31 Dec 2026 10:00:00 GMT", old = "Sun, 01 Nov 2026 10:00:00 GMT";
  const pages = {
    "https://paper.test/": { html: `<head><link rel="alternate" type="application/rss+xml" href="/rss"></head>` },
    "https://paper.test/rss": { xml: feed("The Paper - RSS", item("Punk band sells out the arena", "/music/punk", fresh, '<media:thumbnail url="https://cdn.paper.test/p.jpg"/>') + item("Mayor cuts taxes", "/politics/tax", fresh) + item("Old festival news", "/music/old", old), "en-us").replace(/PAPER/g, "paper.test") },
    "https://gazeta.pl/": { html: `<head><link rel="alternate" type="application/rss+xml" href="/rss"></head>` },
    "https://gazeta.pl/rss": { xml: feed("Gazeta", item("Koncert", "/muzyka/koncert", fresh, "<category>music</category>"), "pl").replace(/PAPER/g, "gazeta.pl") },
    "https://noted.test/": { html: "<head></head>" },
    "https://noted.test/feed": { xml: feed("Noted", item("New album from Nina", "/x", fresh), "en").replace(/PAPER/g, "noted.test") },
    "https://nothing.test/": { html: "<head></head>" }
  };
  let fetches = 0;
  const readFeed = async url => { fetches += 1; const page = pages[url]; return page?.xml ? { xml: page.xml } : { reason: "unreachable" }; };
  readFeed.feedsOnHome = async site => { const page = pages[`${site}/`]; return page?.html ? F.feedLinks(page.html, `${site}/`) : []; };
  const saved = { state: {}, rows: [], shards: [] };
  const store = {
    async loadAll() { return JSON.parse(JSON.stringify(saved)); },
    async saveShard(i, map) { saved.shards[i] = map; },
    async saveState(state) { saved.state = state; },
    async saveRows(rows) { saved.rows = rows; }
  };
  const list = ["paper.test", "gazeta.pl", "noted.test", "nothing.test"];
  const run = O.createOutletFeeds({ hosts: async () => list, readFeed, store, clock: () => now });
  const first = await run.tick({ deadline: now + 20000 });
  assert.equal(first.tried, 4, "the first run tries every site on a short list");
  assert.equal(first.found, 3, "feeds found on the home page or at /feed");
  const entry = name => saved.shards[O.shardOf(name)][name];
  assert.equal(entry("paper.test").f, "https://paper.test/rss", "the home page's feed is remembered");
  assert.equal(entry("paper.test").n, "The Paper", "its name without ' - RSS'");
  assert.equal(entry("noted.test").f, "https://noted.test/feed", "else /feed");
  assert.ok(entry("nothing.test").x && !entry("nothing.test").f, "no feed: marked as tried");
  const headlines = saved.rows.map(row => row.headline);
  assert.deepEqual(headlines.sort(), ["New album from Nina", "Punk band sells out the arena"], "music only, six languages only, 14 days only");
  const punk = saved.rows.find(row => row.headline.startsWith("Punk"));
  assert.deepEqual(Object.keys(punk).sort(), ["at", "dir", "headline", "language", "link", "outlet", "picture", "site"], "a row keeps only the headline, outlet, site, language, link, time and picture");
  assert.equal(punk.picture, "https://cdn.paper.test/p.jpg", "the feed's preview picture");
  assert.equal(punk.outlet, "The Paper");
  assert.ok(!JSON.stringify(saved).includes("ARTICLE TEXT"), "never article text");
  assert.ok(!saved.rows.some(row => row.language === "pl"), "a Polish feed stays out");

  // The next run doesn't look for the same sites again, and reads the known feeds.
  fetches = 0;
  const second = await run.tick({ deadline: now + 20000 });
  assert.equal(second.tried, 0, "sites already tried are not looked for again within 30 days");
  assert.ok(second.read >= 2 && fetches === second.read, "known feeds are read in turn");
  const later = O.createOutletFeeds({ hosts: async () => list, readFeed, store, clock: () => now + 31 * 86400000 });
  const third = await later.tick({ deadline: now + 31 * 86400000 + 20000 });
  assert.equal(third.tried, 1, "a site with no feed is tried again after 30 days");

  // Limits on what is kept.
  const many = Array.from({ length: 120 }, (_, i) => ({ outlet: "X", site: "https://x.test", language: "en", headline: `H${i}`, link: `https://x.test/${i}`, at: new Date(now - i * 60000).toISOString(), picture: "" }));
  assert.equal(O.mergeOutletRows(many, [], now).length, O.DIR_PER_LANGUAGE, "80 a language");
  const big = Array.from({ length: 6 }, (_, l) => Array.from({ length: 80 }, (_, i) => ({ outlet: "Outlet ".repeat(8), site: "https://x.test", language: O.LANGUAGES[l], headline: "Headline ".repeat(20), link: `https://x.test/${l}/${i}/${"p".repeat(200)}`, at: new Date(now - i * 60000).toISOString(), picture: `https://x.test/${"q".repeat(200)}.jpg` }))).flat();
  assert.ok(JSON.stringify(O.mergeOutletRows(big, [], now)).length <= O.DIR_MAX_BYTES, "one stored record's worth");

  // A slow run stops at its deadline.
  let clockNow = now;
  const slowFeed = async () => { clockNow += 5000; return { reason: "unreachable" }; };
  slowFeed.feedsOnHome = async () => [];
  const slowStore = { loadAll: async () => ({}), saveShard: async () => {}, saveState: async () => {}, saveRows: async () => {} };
  const slow = await O.createOutletFeeds({ hosts: async () => hosts, readFeed: slowFeed, store: slowStore, clock: () => clockNow }).tick({ deadline: now + 20000 });
  assert.ok(slow.tried < 80, "the run stops at its deadline");

  // Wiring: the issue route gets both, and only the hourly run reads the outlets' feeds.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.includes("scene: async () => [...await signalScene(), ...await signalOutletRows()]"), "the issue mixes the owner's outlets after the curated ones");
  assert.ok(index.includes('begins_with(tourId, :h)'), "hosts come from the Tours table");
  assert.ok(/signalOutletFeeds\(\)\.tick\(\{ deadline: start \+ 24000 \}\)/.test(index), "the hourly run reads them");
  assert.ok(index.includes('const outletsRun = paused ? Promise.resolve(paused)'), "not in a lockdown");
  console.log("The Signal outlet feed checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
