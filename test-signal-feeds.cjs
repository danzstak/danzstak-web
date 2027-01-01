"use strict";
// "Around the scene" (spec 58 v2): headlines from outlets' own public feeds. Checks:
// - an RSS and an Atom feed are parsed; a row keeps only headline, outlet, site, link, time and the article's preview
//   picture address (owner 11 Dec: "get the previews to the articles"); no description text;
// - the picture: media:thumbnail, an image media:content or enclosure, the first <img>; https only, never an icon or logo;
//   no picture in the feed → the article page's og:image, robots.txt first, same site, each article tried once;
// - an issue mixes outlets round robin, rows with a picture first;
// - a link off the outlet's own site is dropped; robots.txt that disallows the feed skips it (the feed is never fetched);
//   a redirect to another site is not followed; a private address is never read;
// - rows merge one per link, 14 days, 50 at most, newest first; a removed outlet disappears;
// - the strip shows 36 rows under 10 member stories, 24 at 10–29, 12 from 30 (owner 1 Jan 2027: "fill it up");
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
  assert.deepEqual(Object.keys(rows[0]).sort(), ["at", "headline", "language", "link", "outlet", "picture", "site"], "a row keeps only headline, outlet, site, language, link, time, picture");
  assert.equal(rows[0].language, "en", "an outlet with no language on the list reads as English");
  assert.equal(rows[0].picture, "https://mixmag.net/photo.jpg", "the enclosure is the article's preview picture");
  assert.equal(rows[1].picture, "", "no picture in the feed: empty");
  assert.equal(rows[0].headline, "France grants electronic music & club culture heritage status", "the headline exactly as published");
  assert.equal(rows[0].link, "https://mixmag.net/read/france-heritage");
  assert.equal(rows[0].at, "2026-12-09T08:00:00.000Z");
  assert.ok(!JSON.stringify(rows).includes("SECRET"), "no article text");
  const pic = block => F.feedPicture(block);
  assert.equal(pic('<media:thumbnail url="https://cdn.test/t.jpg"/><media:content url="https://cdn.test/c.jpg" medium="image"/>'), "https://cdn.test/t.jpg", "media:thumbnail first");
  assert.equal(pic('<media:content url="https://cdn.test/v.mp4" type="video/mp4"/><media:content url="https://cdn.test/c.jpg" type="image/jpeg"/>'), "https://cdn.test/c.jpg", "only an image media:content");
  assert.equal(pic('<enclosure url="https://cdn.test/a.mp3" type="audio/mpeg"/>'), "", "never audio");
  assert.equal(pic('<content:encoded><![CDATA[<p>Hi</p><img src="https://cdn.test/body.webp?w=600&amp;h=400" alt="">]]></content:encoded>'), "https://cdn.test/body.webp?w=600&h=400", "the first <img> in the content");
  assert.equal(pic('<media:thumbnail url="http://cdn.test/t.jpg"/>'), "", "https only");
  assert.equal(pic('<media:thumbnail url="https://cdn.test/favicon.png"/><img src="https://cdn.test/site-logo.png">'), "", "never an icon or logo");
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">Metallica &lt;b&gt;announce&lt;/b&gt; a Sphere run</title><link rel="alternate" href="https://www.kerrang.com/metallica-sphere"/><updated>2026-12-08T12:00:00Z</updated><summary>Not kept</summary></entry></feed>`;
  const atomRows = F.parseFeed(atom, { name: "Kerrang!", site: "https://www.kerrang.com" });
  assert.deepEqual(atomRows.map(row => [row.headline, row.link]), [["Metallica announce a Sphere run", "https://www.kerrang.com/metallica-sphere"]], "Atom entries, tags out of the headline");

  // Only outlets with a feed on their own site are read.
  assert.deepEqual(F.feedOutlets({ outlets: [{ name: "A", site: "https://a.test", feedUrl: "" }, { name: "B", site: "https://b.test", feedUrl: "https://evil.test/feed" }, { name: "C", site: "https://c.test", feedUrl: "http://c.test/feed" }, { name: "Mixmag", site: "https://mixmag.net", feedUrl: "https://mixmag.net/rss.xml" }] }).map(entry => entry.name), ["Mixmag"]);
  const data = JSON.parse(fs.readFileSync("data/signal-feeds.json", "utf8"));
  assert.ok(Array.isArray(data.outlets) && data.outlets.length, "the feed list loads");
  for (const entry of data.outlets) assert.ok(entry.name && /^https:\/\//.test(entry.site), `${entry.name}: a name and an https site`);
  assert.equal(F.feedOutlets(data).length, data.outlets.filter(entry => entry.feedUrl).length, "only entries Claude filled with a feed address are read");

  // An issue mixes outlets, rows with a picture first.
  const mixRows = [["A", 9, 1], ["A", 8, 1], ["A", 7, 1], ["B", 6, 1], ["B", 5, 0], ["C", 4, 1]].map(([outlet, day, hasPic]) => ({ outlet, headline: `${outlet}${day}`, link: `https://${outlet}.test/${day}`, at: `2026-12-0${day}T00:00:00Z`, picture: hasPic ? `https://${outlet}.test/${day}.jpg` : "", pictureTried: !hasPic }));
  assert.deepEqual(F.mixOutlets(mixRows, 5).map(row => row.headline), ["A9", "B6", "C4", "A8", "B5"], "round robin by outlet, newest first");
  assert.ok(F.mixOutlets(mixRows, 6).every(row => !("pictureTried" in row)), "the try mark never leaves the server");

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

  // No picture in the feed: the article page's own og:image, robots.txt first, same site only, never an icon.
  const html = { "content-type": "text/html; charset=utf-8" };
  calls.length = 0;
  read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/read/older": { headers: html, body: '<html><head><script>x</script></head><body><meta property="og:image" content="https://cdn.mixmag.test/older.jpg?w=1200&amp;h=630"></body>' } }) });
  assert.equal(await read.pictureOf("https://www.mixmag.net/read/older".replace("www.", "")), "https://cdn.mixmag.test/older.jpg?w=1200&h=630", "the page's og:image, even after the <head>");
  read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/robots.txt": { body: "User-agent: *\nDisallow: /read/" }, "https://mixmag.net/read/older": { headers: html, body: '<meta property="og:image" content="https://cdn.test/x.jpg">' } }) });
  calls.length = 0;
  assert.equal(await read.pictureOf("https://mixmag.net/read/older"), "", "robots.txt says no: no picture");
  assert.ok(!calls.includes("https://mixmag.net/read/older"), "a disallowed article page is never fetched");
  read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/read/older": { status: 301, headers: { location: "https://elsewhere.test/a" } } }) });
  assert.equal(await read.pictureOf("https://mixmag.net/read/older"), "", "a redirect to another site: no picture");
  read = F.createFeedFetcher({ resolver: publicResolver, fetcher: fetcherFor({ "https://mixmag.net/read/older": { headers: html, body: '<meta property="og:image" content="https://mixmag.net/favicon-512.png">' } }) });
  assert.equal(await read.pictureOf("https://mixmag.net/read/older"), "", "never the site's icon");
  // The scene fills missing pictures once per article.
  let pageReads = 0, sceneSaved = null, sceneClock = Date.parse("2026-12-10T00:00:00Z");
  const fill = F.createScene({ outlets: () => [outlet], readFeed: async () => ({ xml: rss }), pictureOf: async link => { pageReads += 1; return link.endsWith("older") ? "" : "https://cdn.test/never.jpg"; }, clock: () => sceneClock,
    store: { load: async () => sceneSaved, lease: async () => true, save: async value => { sceneSaved = value; } } });
  let filled = await fill();
  assert.equal(filled.find(row => row.link.endsWith("france-heritage")).picture, "https://mixmag.net/photo.jpg", "the feed's picture is kept, no page read for it");
  assert.equal(pageReads, 1, "only the row with no picture reads its page");
  sceneClock += 3600000; filled = await fill();
  assert.equal(pageReads, 1, "an article whose page had no picture is not read again");

  // Merging: one row per link, 14 days, 50 at most, a removed outlet disappears.
  const now = Date.parse("2026-12-10T00:00:00Z");
  const many = Array.from({ length: 70 }, (_, i) => ({ outlet: "Mixmag", site: "https://mixmag.net", headline: `Story ${i}`, link: `https://mixmag.net/read/${i}`, at: new Date(now - i * 3600000).toISOString() }));
  const merged = F.mergeRows(many, [many[0]], [outlet], now);
  assert.equal(merged.length, 50, "50 rows at most");
  assert.equal(merged[0].headline, "Story 0", "newest first");
  assert.equal(new Set(merged.map(row => row.link)).size, 50, "one row per link");
  assert.equal(F.mergeRows([{ ...many[0], at: new Date(now - 15 * 86400000).toISOString() }], [], [outlet], now).length, 0, "14 days at most");
  assert.equal(F.mergeRows(many, [], [{ ...outlet, name: "DJ Mag" }], now).length, 0, "an outlet taken off the list disappears");

  // The reader's language first (owner 11 Dec: "if they are in Italy then have news articles that are in Italian").
  assert.deepEqual(F.feedOutlets({ outlets: [{ name: "Soundwall", site: "https://www.soundwall.it", feedUrl: "https://www.soundwall.it/feed/", language: "IT" }, { name: "Groove", site: "https://groove.de", feedUrl: "https://groove.de/feed/", language: "deutsch" }] }).map(entry => entry.language), ["it", "en"], "two-letter language kept; anything else reads as English");
  const world = [
    ...["A", "B"].flatMap(o => [1, 2, 3].map(i => ({ outlet: `En${o}`, language: "en", headline: `en${o}${i}`, link: `https://e${o}.test/${i}`, at: new Date(now - i * 60000).toISOString(), picture: "" }))),
    ...[1, 2].map(i => ({ outlet: "Soundwall", language: "it", headline: `it${i}`, link: `https://s.test/${i}`, at: new Date(now - i * 3600000).toISOString(), picture: "" })),
    { outlet: "Groove", language: "de", headline: "de1", link: "https://g.test/1", at: new Date(now).toISOString(), picture: "" }
  ];
  assert.deepEqual(F.mixOutlets(world, 4, "it").map(row => row.headline), ["it1", "it2", "de1", "enA1"], "an Italian reader gets the Italian headlines first, the rest only to fill");
  assert.deepEqual(F.mixOutlets(world, 2, "de").map(row => row.language), ["de", "en"], "a German reader: the German one, then the strip filled");
  assert.ok(F.mixOutlets(world, 3, "en").every(row => row.language === "en"), "an English reader gets English while there is enough");
  assert.equal(F.mixOutlets(world, 3).length, 3, "no language: as before");
  const english = Array.from({ length: 60 }, (_, i) => ({ outlet: "Mixmag", site: "https://mixmag.net", language: "en", headline: `E${i}`, link: `https://mixmag.net/e/${i}`, at: new Date(now - i * 60000).toISOString() }));
  const italian = Array.from({ length: 5 }, (_, i) => ({ outlet: "Soundwall", site: "https://www.soundwall.it", language: "it", headline: `I${i}`, link: `https://www.soundwall.it/i/${i}`, at: new Date(now - (i + 70) * 3600000).toISOString() }));
  const kept = F.mergeRows(english, italian, [outlet, { name: "Soundwall", site: "https://www.soundwall.it" }], now);
  assert.equal(kept.filter(row => row.language === "it").length, 5, "English rows never push the Italian ones out: 50 kept per language");
  assert.equal(kept.filter(row => row.language === "en").length, 50);
  const list = JSON.parse(fs.readFileSync("data/signal-feeds.json", "utf8")).outlets;
  // At least two per language (12 Dec: outlets silent on two reads were taken off, leaving Italian and French with two
  // each that answer; add more as they are found working, never one that hasn't given a headline).
  for (const code of ["it", "fr", "de", "es", "pt"]) assert.ok(F.feedOutlets({ outlets: list }).filter(entry => entry.language === code).length >= 2, `at least two ${code} outlets with a feed`);

  // How many rows an issue carries.
  assert.equal(F.sceneRowCount(0), 36); assert.equal(F.sceneRowCount(9), 36); assert.equal(F.sceneRowCount(10), 24); assert.equal(F.sceneRowCount(29), 24); assert.equal(F.sceneRowCount(30), 12);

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
