"use strict";
// "Around the scene" (spec 58 v2): headlines from outlets' own public feeds. Checks:
// - an RSS and an Atom feed are parsed; a row keeps only headline, outlet, site, link and time; no description text;
// - a link off the outlet's own site is dropped; robots.txt that disallows the feed skips it (the feed is never fetched);
//   a redirect to another site is not followed; a private address is never read;
// - rows merge one per link, 14 days, 50 at most, newest first; a removed outlet disappears;
// - the strip shows 8 rows under 10 member stories, 4 at 10–29, none from 30;
// - the list is read at most once an hour (a lease); an entry with no feed address is skipped;
// - data/signal-feeds.json loads, and the deploy script ships it next to the Auth API's modules.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const F = await import("./infrastructure/auth-api/signal-feeds.mjs");
  const outlet = { name: "Mixmag", site: "https://mixmag.net", feedUrl: "https://mixmag.net/rss.xml", genres: ["Techno"] };
  const rss = `<?xml version="1.0"?><rss version="2.0"><channel><title>Mixmag</title>
    <item><title><![CDATA[France grants electronic music &amp; club culture heritage status]]></title><link>https://mixmag.net/read/france-heritage</link><pubDate>Wed, 09 Dec 2026 08:00:00 GMT</pubDate><description>SECRET ARTICLE TEXT that must never be stored</description><enclosure url="https://mixmag.net/photo.jpg"/></item>
    <item><title>An older story</title><link>https://www.mixmag.net/read/older</link><pubDate>Mon, 07 Dec 2026 08:00:00 GMT</pubDate></item>
    <item><title>Someone else's page</title><link>https://elsewhere.test/x</link><pubDate>Mon, 07 Dec 2026 09:00:00 GMT</pubDate></item>
    <item><title>No date</title><link>https://mixmag.net/read/nodate</link></item>
  </channel></rss>`;
  const rows = F.parseFeed(rss, outlet);
  assert.equal(rows.length, 2, "only dated rows on the outlet's own site");
  assert.deepEqual(Object.keys(rows[0]).sort(), ["at", "headline", "link", "outlet", "site"], "a row keeps only headline, outlet, site, link, time");
  assert.equal(rows[0].headline, "France grants electronic music & club culture heritage status", "the headline exactly as published");
  assert.equal(rows[0].link, "https://mixmag.net/read/france-heritage");
  assert.equal(rows[0].at, "2026-12-09T08:00:00.000Z");
  assert.ok(!JSON.stringify(rows).includes("SECRET") && !JSON.stringify(rows).includes("photo.jpg"), "no article text, no photos");
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">Metallica &lt;b&gt;announce&lt;/b&gt; a Sphere run</title><link rel="alternate" href="https://www.kerrang.com/metallica-sphere"/><updated>2026-12-08T12:00:00Z</updated><summary>Not kept</summary></entry></feed>`;
  const atomRows = F.parseFeed(atom, { name: "Kerrang!", site: "https://www.kerrang.com" });
  assert.deepEqual(atomRows.map(row => [row.headline, row.link]), [["Metallica announce a Sphere run", "https://www.kerrang.com/metallica-sphere"]], "Atom entries, tags out of the headline");

  // Only outlets with a feed on their own site are read.
  assert.deepEqual(F.feedOutlets({ outlets: [{ name: "A", site: "https://a.test", feedUrl: "" }, { name: "B", site: "https://b.test", feedUrl: "https://evil.test/feed" }, { name: "C", site: "https://c.test", feedUrl: "http://c.test/feed" }, { name: "Mixmag", site: "https://mixmag.net", feedUrl: "https://mixmag.net/rss.xml" }] }).map(entry => entry.name), ["Mixmag"]);
  const data = JSON.parse(fs.readFileSync("data/signal-feeds.json", "utf8"));
  assert.ok(Array.isArray(data.outlets) && data.outlets.length, "the feed list loads");
  for (const entry of data.outlets) assert.ok(entry.name && /^https:\/\//.test(entry.site), `${entry.name}: a name and an https site`);
  assert.equal(F.feedOutlets(data).length, data.outlets.filter(entry => entry.feedUrl).length, "only entries Claude filled with a feed address are read");

  // The fetcher: public addresses, robots.txt, same-site redirects.
  const publicResolver = async () => [{ address: "93.184.216.34" }];
  const calls = [];
  const fetcherFor = routes => async (url, options) => { calls.push(url); const answer = routes[url]; if (!answer) return { ok: false, status: 404, headers: new Map(), text: async () => "" }; return { ok: answer.status ? answer.status < 300 : true, status: answer.status || 200, headers: new Map(Object.entries(answer.headers || {})), text: async () => answer.body || "" }; };
  let read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/robots.txt": { body: "User-agent: *\nDisallow: /rss" }, "https://mixmag.net/rss.xml": { body: rss } }) });
  assert.deepEqual(await read("https://mixmag.net/rss.xml"), { reason: "robots" });
  assert.ok(!calls.includes("https://mixmag.net/rss.xml"), "a disallowed feed is never fetched");
  calls.length = 0;
  read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/robots.txt": { body: "User-agent: *\nDisallow: /admin" }, "https://mixmag.net/rss.xml": { body: rss } }) });
  assert.ok((await read("https://mixmag.net/rss.xml")).xml.includes("<rss"), "an allowed feed is read");
  read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/rss.xml": { status: 302, headers: { location: "https://elsewhere.test/feed" } } }) });
  assert.deepEqual(await read("https://mixmag.net/rss.xml"), { reason: "other_site" }, "a redirect to another site is not followed");
  read = F.createFeedFetcher({ resolver: async () => [{ address: "10.0.0.5" }], fetcher: fetcherFor({}) });
  assert.deepEqual(await read("https://mixmag.net/rss.xml"), { reason: "not_public" }, "a private address is never read");
  read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/rss.xml": { body: "<html>not a feed</html>" } }) });
  assert.deepEqual(await read("https://mixmag.net/rss.xml"), { reason: "not_a_feed" });

  // Merging: one row per link, 14 days, 50 at most, a removed outlet disappears.
  const now = Date.parse("2026-12-10T00:00:00Z");
  const many = Array.from({ length: 70 }, (_, i) => ({ outlet: "Mixmag", site: "https://mixmag.net", headline: `Story ${i}`, link: `https://mixmag.net/read/${i}`, at: new Date(now - i * 3600000).toISOString() }));
  const merged = F.mergeRows(many, [many[0]], [outlet], now);
  assert.equal(merged.length, 50, "50 rows at most");
  assert.equal(merged[0].headline, "Story 0", "newest first");
  assert.equal(new Set(merged.map(row => row.link)).size, 50, "one row per link");
  assert.equal(F.mergeRows([{ ...many[0], at: new Date(now - 15 * 86400000).toISOString() }], [], [outlet], now).length, 0, "14 days at most");
  assert.equal(F.mergeRows(many, [], [{ ...outlet, name: "DJ Mag" }], now).length, 0, "an outlet taken off the list disappears");

  // How many rows an issue carries.
  assert.equal(F.sceneRowCount(0), 8); assert.equal(F.sceneRowCount(9), 8); assert.equal(F.sceneRowCount(10), 4); assert.equal(F.sceneRowCount(29), 4); assert.equal(F.sceneRowCount(30), 0);

  // The store: the feeds are read at most once an hour, under a lease.
  let saved = null, leases = 0, reads = 0, clock = now;
  const store = { load: async () => saved, lease: async previous => { leases += 1; return !saved || saved.fetchedAt === previous; }, save: async value => { saved = value; } };
  const scene = F.createScene({ outlets: () => [outlet], store, readFeed: async () => { reads += 1; return { xml: rss }; }, clock: () => clock });
  assert.equal((await scene()).length, 2, "rows read");
  assert.equal(reads, 1);
  clock += 5 * 60000; await scene(); assert.equal(reads, 1, "within the hour nothing is read again");
  clock += 3600000; await scene(); assert.equal(reads, 2, "after an hour the feeds are read again");
  const empty = F.createScene({ outlets: () => [], store: { load: async () => null, lease: async () => { throw new Error("no lease without outlets"); }, save: async () => {} }, readFeed: async () => { throw new Error("no read"); }, clock: () => now });
  assert.deepEqual(await empty(), [], "no outlets with a feed: nothing read, the strip stays hidden");

  // Shipping.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.match(deploy, /Copy-Item -LiteralPath \(Join-Path \$PSScriptRoot "data\\signal-feeds\.json"\) -Destination \$Stage/, "the feed list ships with the Auth API");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.includes('`${process.env.LAMBDA_TASK_ROOT || "."}/signal-feeds.json`') && index.includes('"data/signal-feeds.json"'), "the Auth API reads it next to its modules");
  console.log("The Signal feed checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
