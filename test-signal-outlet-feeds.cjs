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
// - it always ends by its deadline: a site that goes quiet, a name that never resolves or a broken feed never holds it up,
//   and its place in the list is saved before the reading starts, what it found before it reads on;
// - the issue route mixes them after the curated outlets, and the hourly run starts it (never on a reader's request).
const assert = require("node:assert/strict");
const fs = require("node:fs");

// A run that never ends leaves nothing for Node to wait for, and it would stop here as if all was well: failed until the end.
process.exitCode = 1;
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

  // One site that answers and then goes quiet, or whose name never resolves, is left: the others are still read and saved.
  const never = new Promise(() => {}), ms = () => Date.now();
  const memoryStore = (log = [], start = {}) => { const kept = { state: start, rows: [], shards: [] }; return { kept, log, async loadAll() { return JSON.parse(JSON.stringify(kept)); }, async saveShard(i, map) { log.push("shard"); kept.shards[i] = JSON.parse(JSON.stringify(map)); }, async saveState(state) { log.push("state"); kept.state = { ...state }; }, async saveRows(rows) { log.push("rows"); kept.rows = rows; } }; };
  const today = new Date(ms() - 3600000).toUTCString(), good = feed("Good", item("New album out today", "/music/new", today), "en").replace(/PAPER/g, "good.test");
  const body = (text, quiet, type) => new Response(new ReadableStream({ start(stream) { stream.enqueue(new TextEncoder().encode(text)); if (!quiet) stream.close(); } }), { headers: { "content-type": type } });
  const web = async url => { const at = new URL(url); if (at.pathname === "/robots.txt") return new Response("", { status: 404 }); if (at.hostname === "quiet.test") return body("<html><head>", true, "text/html"); return at.pathname === "/rss" ? body(good, false, "application/rss+xml") : body('<head><link rel="alternate" type="application/rss+xml" href="/rss"></head>', false, "text/html"); };
  const resolver = name => name === "lost.test" ? never : Promise.resolve([{ address: "93.184.216.34" }]);
  const box = memoryStore(); let begun = ms();
  const mixed = await O.createOutletFeeds({ hosts: async () => ["quiet.test", "lost.test", "good.test"], readFeed: F.createFeedFetcher({ fetcher: web, resolver, timeoutMs: 80 }), store: box }).tick({ deadline: ms() + 15000 });
  assert.ok(ms() - begun < 5000, "a quiet site doesn't hold the run up");
  assert.deepEqual([mixed.tried, mixed.found], [3, 1], "the others are still read");
  assert.deepEqual(box.kept.rows.map(row => row.headline), ["New album out today"], "and their headlines saved");
  assert.ok(box.kept.shards[O.shardOf("quiet.test")]["quiet.test"].x, "the quiet site waits 30 days like one with no feed");
  for (const part of ["feedsOnHome", "pictureOf"]) assert.equal((await F.createFeedFetcher({ fetcher: web, resolver, timeoutMs: 80 })[part]("https://quiet.test/")).length, 0, `${part}: a quiet page gives nothing`);
  assert.deepEqual(await F.createFeedFetcher({ fetcher: async url => url.endsWith("robots.txt") ? new Response("", { status: 404 }) : body("<rss>", true, "text/xml"), resolver, timeoutMs: 80 })("https://quiet.test/feed"), { reason: "unreachable" }, "a feed that stops halfway is not read");

  // Nothing answers at all: the run still ends on time, with its place saved first, and the next run starts where it stopped.
  const stuck = async () => never; stuck.feedsOnHome = async () => never;
  const order = [], held = memoryStore(order); begun = ms();
  const silent = O.createOutletFeeds({ hosts: async () => hosts, readFeed: Object.assign(async () => never, { feedsOnHome: async () => { order.push("read"); return never; } }), store: held });
  const ended = await silent.tick({ deadline: ms() + 6000 + 150 });
  assert.ok(ms() - begun < 4000, "the run ends by its deadline whatever the sites do");
  assert.equal(order[0], "state", "its place is saved before it reads");
  assert.equal(held.kept.state.findCursor, ended.tried, "the next run starts with the first site this one had no time for");
  assert.ok(ended.tried > 0 && ended.tried < 80 && !held.kept.shards.some(map => map && Object.keys(map).length), "a site cut off by the clock is not marked as having no feed");
  const slowSites = memoryStore(); begun = ms();
  const given = await O.createOutletFeeds({ hosts: async () => hosts.slice(0, 40), readFeed: stuck, store: slowSites, siteMs: 50 }).tick({ deadline: ms() + 15000 });
  assert.ok(given.tried === 40 && ms() - begun < 5000, "each site gets its own short time, then the next one");
  // Cut short while reading the feeds it knows: what it found, and the next place in both lists, are already kept.
  const cut = memoryStore([], { readCursor: 0 }); cut.kept.shards[O.shardOf("known.test")] = { "known.test": { f: "https://known.test/feed", n: "Known", l: "en" } };
  let reading; const reached = new Promise(resolve => { reading = resolve; });
  const halfway = async url => { if (url.includes("known.test")) { reading(); return never; } return { xml: good }; }; halfway.feedsOnHome = async site => [`${site}/rss`];
  const cutRun = O.createOutletFeeds({ hosts: async () => ["good.test", "known.test"], readFeed: halfway, store: cut, siteMs: 300 }).tick({ deadline: ms() + 15000 });
  await reached;
  assert.equal(cut.kept.shards[O.shardOf("good.test")]["good.test"].f, "https://good.test/rss", "the feed it found is kept before it reads on");
  await cutRun;

  // A feed as long and as broken as it can be is read in a moment.
  const long = text => text.repeat(Math.ceil(600000 / text.length)).slice(0, 600000);
  for (const broken of ["<item>", "<item><title>a</title> music ", "<title>", "<category>", "<link ", "<img ", "<![CDATA[", "<", "&amp;"]) {
    begun = ms(); O.outletRows(`<rss><item>${long(broken)}</item>`, { site: "https://x.test", l: "en" });
    assert.ok(ms() - begun < 6000, `${broken} over and over: read in a moment`);
  }
  assert.deepEqual(F.elements("<item a='1'>one</item><item>two<entry>three</entry></ITEM><item>four", "item|entry").map(part => part.body), ["one", "two<entry>three</entry>"], "each element up to its own closing tag; one never closed is passed over");
  assert.equal(F.itemLink('<link rel="self" href="https://x.test/feed"/><link href="https://x.test/story" rel="alternate"/>'), "https://x.test/story", "the alternate link first");
  assert.equal(F.itemLink('<guid isPermaLink="false">n-1</guid><guid isPermaLink="true">https://x.test/g</guid>'), "https://x.test/g", "else a permanent guid");
  assert.equal(O.isArtsItem('<title>Tonight</title><category term="Music"/>', "https://x.test/a"), true, "an Atom category counts");

  // Wiring: the issue route gets both, and only the hourly run reads the outlets' feeds.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.includes("scene: async () => [...await signalScene(), ...await signalOutletRows()]"), "the issue mixes the owner's outlets after the curated ones");
  assert.ok(index.includes('begins_with(tourId, :h)'), "hosts come from the Tours table");
  assert.ok(/signalOutletFeeds\(\)\.tick\(\{ deadline: start \+ 24000 \}\)/.test(index), "the hourly run reads them");
  assert.ok(index.includes('const outletsRun = paused ? Promise.resolve(paused)'), "not in a lockdown");
  process.exitCode = 0;
  console.log("The Signal outlet feed checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
