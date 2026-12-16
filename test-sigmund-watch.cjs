"use strict";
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
  assert.deepEqual(W.TOUCH_KINDS, ["read", "sent", "replied", "published", "pitched", "directory"]);
  const { sites, skipped } = W.touchedSites({
    read: ["www.Radio-One.example", { host: "zine.example", at: "2026-12-01T00:00:00Z" }],
    sent: [{ host: "zine.example", at: "2026-12-14T02:00:00Z" }, "blog.example"],
    replied: ["blog.example"],
    published: [{ host: "paper.example", at: "2026-12-15T10:00:00Z" }],
    pitched: ["club.example"],
    directory: ["shop.example", "club.example"]
  });
  assert.deepEqual([...sites.keys()].sort(), ["blog.example", "club.example", "paper.example", "radio-one.example", "shop.example", "zine.example"]);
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

  // --- Every site is read within 7 days: four runs a night, never-read first, then the longest unread.
  const hosts = Array.from({ length: 1000 }, (_, i) => `site${String(i).padStart(4, "0")}.example`);
  assert.equal(W.perRunShare(hosts.length), Math.ceil(1000 / 28));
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
  assert.deepEqual(Object.keys(rows[0]).sort(), ["foundAt", "host", "path", "term", "title"], "no quote, address or person in a row");
  assert.deepEqual(rows[0], { host: "zine.example", path: "/2026/12/danzstak-opens/", title: "Indie week: DanzStak opens its doors", term: "Bazaar", foundAt: new Date(NOW).toISOString() });
  assert.equal(rows[1].path, "/long?ref=rss", "a subdomain of the site counts as its own page");
  assert.ok(rows[1].title.length <= W.TITLE_MAX);
  assert.deepEqual(W.findMentions(items, "not a host"), []);
  assert.deepEqual(W.findMentions(null, "zine.example"), []);

  // --- The watch isn't a connector yet: a connector isn't listed before it works (sigmund-connectors.mjs).
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  assert.equal(C.isConnector("watch"), false);

  console.log("PASS test-sigmund-watch.cjs");
})().catch(error => { console.error(error); process.exit(1); });
