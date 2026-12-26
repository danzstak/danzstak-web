"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// SIGMUND-WATCH part 1, the watch's rules (docs/sigmund-training/finder.md Part 13, points 2–4 and the checks in point 10;
// owner 14 Dec 2026: "this automous agent should monitor these websites mentions of one of danzstak products or anything
// assocciated to me or my webasphere"). Offline: a host comes into the touched-sites list from each kind of touch; no
// address, person or page text is kept; every site is read within 7 days; a common-word product name without "DanzStak"
// is not a mention; a refusal or a robots.txt no is never passed; DACH sites and platforms are skipped.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const W = await import("./infrastructure/auth-api/sigmund-watch.mjs");
  const P = await import("./infrastructure/auth-api/press-pickup.mjs");
  const NOW = Date.parse("2026-12-16T11:00:00Z");
  const DAY = 86400000;

  // --- A host comes into the list from each kind of touch.
  assert.deepEqual(W.TOUCH_KINDS, ["read", "sent", "replied", "published", "pitched", "directory", "mentioned"]);
  const { sites, skipped } = W.touchedSites({
    read: ["www.Radio-One.example", { host: "zine.example", at: "2026-12-01T00:00:00Z" }],
    sent: [{ host: "zine.example", at: "2026-12-14T02:00:00Z" }, "blog.example"],
    replied: ["blog.example"],
    published: [{ host: "paper.example", at: "2026-12-15T10:00:00Z" }],
    pitched: ["club.example"],
    directory: ["shop.example", "club.example"],
    mentioned: [{ host: "found.example", at: "2026-12-16T10:00:00Z" }]
  });
  assert.deepEqual([...sites.keys()].sort(), ["blog.example", "club.example", "found.example", "paper.example", "radio-one.example", "shop.example", "zine.example"]);
  for (const kind of W.TOUCH_KINDS) assert.ok([...sites.values()].some(site => site.kinds.includes(kind)), `a site comes in from "${kind}"`);
  const zine = sites.get("zine.example");
  assert.deepEqual(zine.kinds, ["read", "sent"], "kinds keep one order and no repeats");
  assert.equal(zine.firstAt, "2026-12-01T00:00:00.000Z");
  assert.equal(zine.lastAt, "2026-12-14T02:00:00.000Z");
  assert.deepEqual(sites.get("club.example").kinds, ["pitched", "directory"]);
  assert.deepEqual(skipped, {});

  // --- No address, person or page text is stored: a site row has the host, its kinds and two dates, nothing else.
  const withExtras = W.touchedSites({ sent: [{ host: "desk.example", at: "2026-12-14T00:00:00Z", email: "x", name: "y", page: "z", country: "US" }] });
  assert.deepEqual(Object.keys(withExtras.sites.get("desk.example")).sort(), ["firstAt", "host", "kinds", "lastAt"]);
  for (const bad of ["editor@zine.example", "https://zine.example/contact", "zine.example:8080", "mailto:a@b.example", "localhost", "10.0.0.1", ""]) {
    assert.equal(W.cleanSiteHost(bad), "", `"${bad}" is not a bare host`);
  }
  const bad = W.touchedSites({ sent: ["editor@zine.example", "https://zine.example/contact"] });
  assert.equal(bad.sites.size, 0);
  assert.equal(bad.skipped["not-a-host"], 2, "only counts leave the list");

  // --- DACH sites, platforms and DanzStak's own hosts are skipped.
  const held = W.touchedSites({ directory: ["club.de", "radio.at", "zine.ch", "shop.li", { host: "label.example", country: "Germany" }, { host: "bar.example", country: "AT" }, "facebook.com", "m.facebook.com", "artist.bandcamp.com", "instagram.com", "danzstak.com", "api.danzstak.com", "ok.example"] });
  assert.deepEqual([...held.sites.keys()], ["ok.example"]);
  assert.deepEqual(held.skipped, { dach: 6, platform: 4, own: 2 });

  // --- Every site is read within 7 days: six runs a night, never-read first, then the longest unread.
  const hosts = Array.from({ length: 1000 }, (_, i) => `site${String(i).padStart(4, "0")}.example`);
  assert.equal(W.perRunShare(hosts.length), Math.ceil(1000 / 42));
  assert.equal(W.perRunShare(0), 0);
  const reads = new Map();
  const times = new Map(hosts.map(host => [host, []]));
  for (let night = 0; night < 21; night++) {
    for (let run = 0; run < W.RUNS_PER_NIGHT; run++) {
      const at = NOW + night * DAY + run * 3600000;
      for (const host of W.watchPick(hosts, reads, at).pick) { times.get(host).push(at); reads.set(host, { lastReadAt: new Date(at).toISOString() }); }
    }
  }
  for (const host of hosts) {
    const seen = times.get(host);
    assert.ok(seen.length >= 3 && seen[0] - NOW < W.WATCH_EVERY_DAYS * DAY, `${host} is first read within the first week`);
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i] - seen[i - 1] <= W.WATCH_EVERY_DAYS * DAY, `${host} is read again within a week`);
  }
  // A run whose budget is short reads fewer and says how many are past a week, rather than hiding the gap.
  const stale = new Map(hosts.map(host => [host, { lastReadAt: new Date(NOW - 10 * DAY).toISOString() }]));
  const short = W.watchPick(hosts, stale, NOW, 5);
  assert.equal(short.pick.length, 5);
  assert.equal(short.behind, hosts.length - 5);
  assert.equal(W.watchPick(hosts, stale, NOW).behind, hosts.length - W.perRunShare(hosts.length));

  // --- robots.txt is obeyed, and no 403 or 429 is passed: the site's read stops for the run and it rests 90 days.
  for (const page of [{ ok: false, reason: "robots" }, { ok: false, reason: "refused", status: 403 }, { ok: false, status: 429 }, { ok: false, status: 401 }, { ok: false, status: 503 }]) {
    const outcome = W.readOutcome(page, NOW);
    assert.equal(outcome.state, "blocked");
    assert.equal(outcome.stop, true, "nothing more is tried on that site this run");
    assert.equal(outcome.restUntil, new Date(NOW + 90 * DAY).toISOString());
  }
  assert.deepEqual(W.readOutcome({ ok: false, reason: "unreachable" }, NOW), { state: "down", stop: true });
  assert.deepEqual(W.readOutcome({ ok: true, body: "<html>" }, NOW), { state: "read" });
  const resting = new Map([["site0000.example", { restUntil: new Date(NOW + DAY).toISOString() }]]);
  assert.ok(!W.watchPick(["site0000.example", "site0001.example"], resting, NOW).pick.includes("site0000.example"), "a resting site isn't read");
  assert.ok(W.watchPick(["site0000.example"], resting, NOW + 2 * DAY).pick.includes("site0000.example"), "after its rest it is read again");

  // --- Mentions: DanzStak counts; a common-word product name without "DanzStak" is not a mention.
  assert.equal(W.matchTerm("We tried DanzStak this week"), "DanzStak");
  assert.equal(W.matchTerm("danz stak opens on Christmas Eve"), "DanzStak");
  for (const text of ["Time to pivot the setlist", "Tribes of the desert", "The bazaar on Main Street", "Stay in sync", "Let the good times roll: the roll call", "A new mix from the crew", "Sigmund Freud and the unconscious", "Dailies from the film set"]) {
    assert.equal(W.matchTerm(text), "", `"${text}" is not a mention`);
  }
  assert.equal(W.matchTerm("DanzStak's Bazaar sells vinyl"), "Bazaar", "a product counts on a page that names DanzStak");
  assert.equal(W.matchTerm("Ask Sigmund, the AI of DanzStak"), "Sigmund");
  assert.equal(W.matchTerm("Danzstack"), "", "a misspelling isn't matched");
  // The owner's names come from his own list at run time; none are in the code.
  assert.equal(W.matchTerm("A night with Night Owl Records", ["Night Owl Records"]), "Night Owl Records");
  assert.equal(W.matchTerm("Night Owl Records", []), "");
  assert.equal(W.matchTerm("ab and more", ["ab"]), "", "a name shorter than 3 letters is never matched alone");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund-watch.mjs", "utf8");
  for (const name of ["Eroticon", "CyborPunx", "Sleeping Dragon", "SFScoop"]) assert.ok(!source.includes(name), `the owner's names stay out of the code (${name})`);

  // A mention row: host, path, title cut to 120, term, date. Only the site's own https pages, one per path, no quote.
  const xml = `<rss><channel><generator>https://wordpress.org/?v=6</generator>
    <item><title>Indie week: DanzStak opens its doors</title><link>https://zine.example/2026/12/danzstak-opens/</link><pubDate>Tue, 15 Dec 2026 10:00:00 GMT</pubDate><description>${"A long review. ".repeat(40)}The new DanzStak Bazaar.</description></item>
    <item><title>Indie week: DanzStak opens its doors (again)</title><link>https://zine.example/2026/12/danzstak-opens/</link><pubDate>Tue, 15 Dec 2026 11:00:00 GMT</pubDate><description>DanzStak</description></item>
    <item><title>Pivot your sound</title><link>https://zine.example/2026/12/pivot/</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate><description>Tribes and the bazaar</description></item>
    <item><title>Elsewhere</title><link>https://other.example/danzstak</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate><description>DanzStak</description></item>
    <item><title>Plain http</title><link>http://zine.example/old-danzstak</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate><description>DanzStak</description></item>
    <item><title>${"DanzStak ".repeat(30)}</title><link>https://news.zine.example/long?ref=rss</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate><description>x</description></item>
  </channel></rss>`;
  const { items } = P.feedItems(xml);
  const rows = W.findMentions(items, "www.zine.example", { now: NOW });
  assert.equal(rows.length, 2, "one per path, only the site's own https pages, no common-word-only page");
  assert.deepEqual(Object.keys(rows[0]).sort(), ["foundAt", "host", "page", "path", "term", "title"], "no quote, address or person in a row");
  assert.deepEqual(rows[0], { host: "zine.example", path: "/2026/12/danzstak-opens/", page: "https://zine.example/2026/12/danzstak-opens/", title: "Indie week: DanzStak opens its doors", term: "Bazaar", foundAt: new Date(NOW).toISOString() });
  assert.equal(rows[1].path, "/long?ref=rss", "a subdomain of the site counts as its own page");
  assert.equal(rows[1].page, "https://news.zine.example/long?ref=rss", "and keeps its subdomain, so the link on Admin opens the right page");
  assert.ok(rows[1].title.length <= W.TITLE_MAX);
  assert.deepEqual(W.findMentions(items, "not a host"), []);
  assert.deepEqual(W.findMentions(null, "zine.example"), []);

  // --- The watch is a connector now that it works, and it starts off until the owner taps Allow (finder.md Part 13, point 7).
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  assert.equal(C.isConnector("watch"), true);
  assert.equal(C.connectorStates().find(state => state.name === "watch").on, false);

  // ===== Part 2: one site's read and the watch step (finder.md Part 13, points 2-4; checks in point 10) =====
  const rss = (...items) => `<rss><channel><generator>https://wordpress.org/?v=6</generator>${items.map(([title, link, text = ""]) => `<item><title>${title}</title><link>${link}</link><pubDate>Tue, 15 Dec 2026 10:00:00 GMT</pubDate><description>${text}</description></item>`).join("")}</channel></rss>`;
  const homeHtml = (host, { feed = true, generator = "WordPress 6.7", title = "Zine home" } = {}) => `<html><head><title>${title}</title><meta name="generator" content="${generator}">${feed ? `<link rel="alternate" type="application/rss+xml" href="https://${host}/news/feed/">` : ""}</head><body>Welcome</body></html>`;

  // The helpers: the feed the page names (same site, https), the platform from the generator line, a move, the key.
  assert.equal(W.feedLink(homeHtml("zine.example"), "https://zine.example/", "zine.example"), "https://zine.example/news/feed/");
  assert.equal(W.feedLink('<link rel="alternate" type="application/rss+xml" href="https://other.example/feed/">', "https://zine.example/", "zine.example"), "", "a feed on another site is never read");
  assert.equal(W.feedLink('<link rel="alternate" type="application/rss+xml" href="http://zine.example/feed/">', "https://zine.example/", "zine.example"), "", "https only");
  assert.equal(W.feedLink('<link rel="alternate" type="application/rss+xml" href="/feed/?a=1&amp;b=2">', "https://zine.example/", "zine.example"), "https://zine.example/feed/?a=1&b=2");
  assert.equal(W.sitePlatform(homeHtml("x.example")), "wordpress");
  assert.equal(W.sitePlatform('<meta name="generator" content="Blogger">'), "blogger");
  assert.equal(W.sitePlatform("<html></html>"), "");
  assert.equal(W.movedTo("https://www.zine.example/", "zine.example"), "", "www is the same site");
  assert.equal(W.movedTo("https://news.zine.example/", "zine.example"), "", "a subdomain is the same site");
  assert.equal(W.movedTo("https://newzine.example/", "zine.example"), "newzine.example");
  assert.match(W.pathFingerprint("https://zine.example/a"), /^[0-9a-f]{16}$/);
  assert.notEqual(W.pathFingerprint("https://zine.example/a"), W.pathFingerprint("https://news.zine.example/a"), "a subdomain's page is its own mention");

  // A site's read: home page, its own feed, then its WordPress search for DanzStak; the mentions in both.
  const pages = new Map();
  const asked = [];
  const fetchPage = async (url, { feed = false } = {}) => {
    asked.push([url, feed]);
    const page = pages.get(url);
    if (typeof page === "function") return page();
    return page || { ok: false, reason: "unreachable" };
  };
  const at = host => `https://${host}/`;
  pages.set(at("zine.example"), { ok: true, url: at("zine.example"), body: homeHtml("zine.example") });
  pages.set("https://zine.example/news/feed/", { ok: true, url: "https://zine.example/news/feed/", body: rss(["DanzStak opens its doors", "https://zine.example/2026/12/danzstak/"], ["Weather", "https://zine.example/2026/12/weather/"]) });
  pages.set(P.searchUrl("wordpress", "zine.example"), { ok: true, url: "x", body: rss(["Older: the DanzStak Bazaar", "https://zine.example/2025/06/bazaar/"]) });
  let read = await W.readSite("zine.example", { fetchPage, now: NOW });
  assert.equal(read.state, "read");
  assert.equal(read.requests, 3, "home, feed, search: never more than 4");
  assert.deepEqual(asked, [[at("zine.example"), false], ["https://zine.example/news/feed/", true], [P.searchUrl("wordpress", "zine.example"), true]], "the feed and the search are asked for as feeds");
  assert.deepEqual(read.mentions.map(row => row.path).sort(), ["/2025/06/bazaar/", "/2026/12/danzstak/"]);
  assert.ok(read.mentions.every(row => Object.keys(row).sort().join() === "foundAt,host,page,path,term,title"), "a mention is only its row");

  // A page that names no feed: /feed/ is tried. A robots.txt no on the feed skips it; the site is still read.
  asked.length = 0;
  pages.set(at("plain.example"), { ok: true, url: at("plain.example"), body: homeHtml("plain.example", { feed: false, generator: "Hugo", title: "DanzStak on air" }) });
  pages.set("https://plain.example/feed/", { ok: false, reason: "robots" });
  read = await W.readSite("plain.example", { fetchPage, now: NOW });
  assert.deepEqual(asked.map(([url]) => url), [at("plain.example"), "https://plain.example/feed/"], "no search on a site that isn't WordPress or Blogger");
  assert.equal(read.state, "read");
  assert.deepEqual(read.mentions.map(row => row.path), ["/"], "the home page itself can be a mention");

  // A refusal on the home page, the feed or the search ends the read; a robots.txt no on the home page too. Never past it.
  pages.set(at("shut.example"), { ok: false, reason: "refused", status: 403 });
  read = await W.readSite("shut.example", { fetchPage, now: NOW });
  assert.deepEqual([read.state, read.reason, read.requests], ["blocked", "refused", 1]);
  pages.set(at("norobots.example"), { ok: false, reason: "robots" });
  read = await W.readSite("norobots.example", { fetchPage, now: NOW });
  assert.deepEqual([read.state, read.reason, read.requests], ["blocked", "robots", 1]);
  pages.set(at("busy.example"), { ok: true, url: at("busy.example"), body: homeHtml("busy.example") });
  pages.set("https://busy.example/news/feed/", { ok: false, status: 429 });
  asked.length = 0;
  read = await W.readSite("busy.example", { fetchPage, now: NOW });
  assert.deepEqual([read.state, read.reason, read.requests], ["blocked", "refused", 2], "a 429 on the feed stops the read");
  assert.ok(!asked.some(([url]) => url.includes("?s=")), "nothing is asked after a refusal");
  read = await W.readSite("gone.example", { fetchPage, now: NOW });
  assert.deepEqual([read.state, read.reason, read.requests], ["down", "down", 1], "a site that doesn't answer is down");
  pages.set(at("old.example"), { ok: true, url: "https://brandnew.example/", body: homeHtml("brandnew.example") });
  read = await W.readSite("old.example", { fetchPage, now: NOW });
  assert.deepEqual([read.state, read.movedTo, read.requests], ["moved", "brandnew.example", 1], "a site that moved is flagged, not followed");
  pages.set(at("boom.example"), () => Promise.reject(new Error("socket")));
  read = await W.readSite("boom.example", { fetchPage, now: NOW });
  assert.equal(read.state, "down", "a reader error is a site that didn't answer");
  // The run's budget: no request left before the home page means the site waits; part way, it is still read.
  read = await W.readSite("zine.example", { fetchPage, take: () => false, now: NOW });
  assert.deepEqual([read.state, read.requests, read.cut], ["", 0, true]);
  let left = 1;
  read = await W.readSite("zine.example", { fetchPage, take: () => left-- > 0, now: NOW });
  assert.deepEqual([read.state, read.requests, read.cut], ["read", 1, true]);

  // ----- The step, with a fake store -----
  const recent = new Date(NOW - DAY).toISOString();
  const others = Array.from({ length: 123 }, (_, n) => `seen${String(n).padStart(2, "0")}.example`);
  const snapshot = { sent: ["a-read.example", "b-shut.example", "c-gone.example", ...others], directory: [{ host: "club.de", country: "DE" }, "facebook.com"] };
  pages.set(at("a-read.example"), { ok: true, url: at("a-read.example"), body: homeHtml("a-read.example") });
  pages.set("https://a-read.example/news/feed/", { ok: true, url: "f", body: rss(["DanzStak at the fair", "https://a-read.example/fair/"], ["Pivot your sound", "https://a-read.example/pivot/"], ["DanzStak Tribes", "https://a-read.example/tribes/"]) });
  pages.set(at("b-shut.example"), { ok: false, reason: "refused", status: 403 });
  const makeStore = ({ list = snapshot, reads = new Map(others.map(host => [host, { lastReadAt: recent }])), kept = {} } = {}) => {
    const calls = [];
    return {
      calls,
      touchedList: async () => list,
      ownerNames: async () => ["Zi", "  ", "The Example Band"],
      siteReads: async hosts => { calls.push(["siteReads", hosts.length]); if (reads instanceof Error) throw reads; return reads; },
      keepMention: async row => { calls.push(["keepMention", row.page]); return kept[row.page] ?? "new"; },
      saveWatchedSite: async site => { calls.push(["saveWatchedSite", site.host, site.state, site.mentions]); },
      siteAnswered: async (host, outcome) => { calls.push(["siteAnswered", host, outcome]); },
      saveWatchSummary: async (summary, fresh) => { calls.push(["saveWatchSummary", summary, fresh.map(row => row.page)]); }
    };
  };
  const writes = calls => calls.filter(([name]) => !["siteReads"].includes(name));

  // A dry run reads and counts, and writes nothing.
  let store = makeStore();
  let report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: true });
  assert.equal(report.stopped, "DONE");
  assert.equal(report.listed, 126, "DACH sites and platforms stay off the list");
  assert.deepEqual(report.skipped, { dach: 1, platform: 1 });
  assert.equal(report.names, 1, "only owner names of 3 characters or more count");
  assert.deepEqual([report.picked, report.read, report.blocked, report.down, report.moved], [3, 1, 1, 1, 0], "the never-read sites first");
  assert.equal(report.mentions, 2, "a common word alone is no mention");
  assert.equal(report.newMentions, 0, "a dry run keeps nothing");
  assert.equal(report.readThisWeek, 123);
  assert.equal(report.requests, 5, "home, feed and search on the site that answered; one each on the others");
  assert.deepEqual(writes(store.calls), [], "a dry run writes nothing");

  // A real run keeps each new mention once, the site's read, its rest after a refusal, and the summary.
  store = makeStore({ kept: { "https://a-read.example/tribes/": "known" } });
  report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: false });
  assert.equal(report.newMentions, 1, "a mention already kept isn't new again");
  assert.equal(report.readThisWeek, 126);
  const saved = writes(store.calls);
  assert.deepEqual(saved.filter(([name]) => name === "keepMention").map(([, page]) => page).sort(), ["https://a-read.example/fair/", "https://a-read.example/tribes/"]);
  assert.deepEqual(saved.filter(([name]) => name === "saveWatchedSite").map(call => call.slice(1)).sort(), [["a-read.example", "read", 1], ["b-shut.example", "blocked", 0], ["c-gone.example", "down", 0]]);
  assert.deepEqual(saved.filter(([name]) => name === "siteAnswered").map(call => call.slice(1)).sort(), [["b-shut.example", "refused"], ["c-gone.example", "down"]], "a refusal rests the site; a site that's down is tried next week");
  const summary = saved.find(([name]) => name === "saveWatchSummary");
  assert.deepEqual(summary[2], ["https://a-read.example/fair/"], "only the new mention goes to Admin's list");
  assert.ok(!JSON.stringify(summary[1]).includes("example"), "the summary is counts only");

  // A title his memory's guard refuses: the mention is still counted when kept without it ("new"), and not when refused ("").
  store = makeStore({ kept: { "https://a-read.example/fair/": "", "https://a-read.example/tribes/": "" } });
  report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: false });
  assert.equal(report.newMentions, 0, "a mention his memory refused isn't counted");

  // No list, an empty list or his notes unread: he stops and says why; nothing is read.
  asked.length = 0;
  report = await W.createWatchStep({ fetchPage, store: makeStore({ list: null }), clock: () => NOW })({ dryRun: false });
  assert.equal(report.stopped, "NO_TOUCHED_LIST");
  report = await W.createWatchStep({ fetchPage, store: makeStore({ list: { sent: ["facebook.com"] } }), clock: () => NOW })({ dryRun: false });
  assert.equal(report.stopped, "NO_TOUCHED_LIST", "a list with nothing to watch");
  report = await W.createWatchStep({ fetchPage, store: makeStore({ reads: new Error("table") }), clock: () => NOW })({ dryRun: false });
  assert.equal(report.stopped, "NO_SITE_READS");
  assert.deepEqual(asked, [], "nothing is read when he can't plan the run");

  // Out of time: the site being read is finished with what it has; the sites left wait for the next run.
  let tick = NOW;
  const slowFetch = async (url, options) => { tick += 60000; return fetchPage(url, options); };
  store = makeStore();
  report = await W.createWatchStep({ fetchPage: slowFetch, store, clock: () => tick, caps: { ...W.WATCH_CAPS, at: 1, ms: 90000 } })({ dryRun: false });
  assert.equal(report.stopped, "TIME");
  assert.equal(report.read, 1);
  assert.equal(report.requests, 2, "no request past the time");
  assert.equal(writes(store.calls).filter(([name]) => name === "saveWatchedSite").length, 1, "only the site read is marked read");
  // The finder's end of run is a limit too.
  report = await W.createWatchStep({ fetchPage, store: makeStore(), clock: () => NOW })({ dryRun: true, endMs: NOW });
  assert.deepEqual([report.stopped, report.read, report.requests], ["TIME", 0, 0]);

  // ===== The finder runs the watch only while its switch and the web's are on, and a failed watch never stops the run =====
  {
    const S = await import("./infrastructure/auth-api/sigmund-finder.mjs");
    const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
    const brain = { cities: [{ name: "Paris", country: "France", cc: "FR" }], lanes: { club: { queries: ["techno club {city}"] } } };
    const coreStore = () => {
      const store = { runs: [], lastRuns: [] };
      Object.assign(store, {
        enabled: async () => true, brain: async () => brain, dayUsage: async () => ({ brave: 0, usd: 0 }), addDayUsage: async () => {},
        seen: async () => null, markSeen: async () => {}, exists: async () => false, saveRow: async () => true, saveContact: async () => {},
        bump: async () => {}, saveCursor: async () => {}, writeRun: async (id, report) => { store.runs.push(report); }, saveLastRun: async summary => { store.lastRuns.push(summary); }
      });
      return store;
    };
    const coreRun = async ({ connectors, watch, dryRun = false }) => {
      const store = coreStore();
      const report = await S.createSigmundFinder({ search: { search: async () => [] }, fetchPage: async () => null, judge: async () => ({ code: "NONE" }), mx: async () => "ok", suppressed: async () => new Set(), store, connectors, watch, clock: () => NOW, dryRun }).run();
      return { report, store };
    };
    let watchCalls = 0, lastArgs = null;
    const watchStep = async args => { watchCalls += 1; lastArgs = args; return { stopped: "DONE", listed: 84, picked: 3, read: 1, blocked: 1, down: 1, moved: 0, behind: 0, mentions: 2, newMentions: 1, pickups: 1, readThisWeek: 84, requests: 5, skipped: { dach: 1 } }; };
    const off = await coreRun({ connectors: { off: ["watch"] }, watch: watchStep });
    assert.equal(watchCalls, 0, "the watch switched off: never run");
    assert.deepEqual(off.report.watch, { stopped: "CONNECTOR_OFF:watch" });
    const on = await coreRun({ connectors: { off: [] }, watch: watchStep, dryRun: true });
    assert.equal(watchCalls, 1);
    assert.equal(lastArgs.dryRun, true, "a practice run is a practice watch");
    assert.ok(Number.isFinite(lastArgs.endMs), "the watch knows when the run must end");
    assert.deepEqual(on.store.lastRuns[0].watch, { stopped: "DONE", listed: 84, picked: 3, read: 1, blocked: 1, down: 1, moved: 0, behind: 0, mentions: 2, newMentions: 1, pickups: 1, readThisWeek: 84, changed: 0, newChanges: 0 }, "Admin gets the counts, nothing else");
    const noWeb = await coreRun({ connectors: { off: ["web"] }, watch: watchStep });
    assert.equal(watchCalls, 1, "the watch reads websites: with Websites off it doesn't run");
    assert.equal(noWeb.report.stopped, "CONNECTOR_OFF:web");
    const broken = await coreRun({ connectors: { off: [] }, watch: async () => { throw new Error("boom"); } });
    assert.equal(broken.report.watch.stopped, "WATCH_ERROR");
    assert.notEqual(broken.report.stopped, "ERROR", "a failed watch never stops the rest of the run");

    // The finder function builds the watch only while its switch is on: no switch written, it is off and reads nothing.
    const handlerRun = async stored => {
      let pagesRead = 0;
      const store = { ...coreStore(), connectors: async () => stored, suppressed: async () => new Set(),
        touchedList: async () => ({ sent: ["zine.example"] }), ownerNames: async () => [], siteReads: async () => new Map(),
        keepMention: async () => "new", saveWatchedSite: async () => {}, siteAnswered: async () => {}, saveWatchSummary: async () => {} };
      const deps = { env: { DRY_RUN: "0" }, clock: () => NOW, build: async () => ({ store, search: null, fetchPage: async () => null, mx: async () => "ok", haiku: { complete: async () => ({ json: {} }) }, sonnet: { complete: async () => ({ json: {} }) }, watchPage: async () => { pagesRead += 1; return { ok: false, reason: "unreachable" }; } }) };
      const quiet = console.log;
      console.log = () => {};
      try { await L.createFinderHandler(deps)({ source: "aws.events", "detail-type": "Scheduled Event" }, { getRemainingTimeInMillis: () => 899000 }); } finally { console.log = quiet; }
      return { pagesRead, store };
    };
    const startOff = await handlerRun({});
    assert.equal(startOff.pagesRead, 0, "no switch written: the watch is off and reads nothing");
    assert.equal(startOff.store.lastRuns[0].watch.stopped, "CONNECTOR_OFF:watch");
    const allowed = await handlerRun({ watch: { on: true, at: "2026-12-16T09:00:00.000Z" } });
    assert.equal(allowed.pagesRead, 1, "allowed: it reads the touched site");
    assert.equal(allowed.store.lastRuns[0].watch.down, 1);
    const webOff = await handlerRun({ watch: { on: true, at: "2026-12-16T09:00:00.000Z" }, web: { on: false, at: "2026-12-16T09:00:00.000Z" } });
    assert.equal(webOff.pagesRead, 0, "Websites off: the watch reads nothing either");
  }

  console.log("PASS test-sigmund-watch.cjs");
})().catch(error => { console.error(error); process.exit(1); });
