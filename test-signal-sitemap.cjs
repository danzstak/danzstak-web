"use strict";
// The Signal in Google (owner 17 Dec 2026: "Build search fixes"). Checks:
// - danzstak.com/signal/sitemap.xml lists /signal, every issue page that is out and every story, as XML (never the
//   story page's 404 for an id called "sitemap.xml");
// - danzstak.com/signal/news-sitemap.xml lists only stories from the last two days, with the publication's name, the
//   story's language, its publication date and its headline, escaped; at most 1,000 (Google's rules);
// - a story by The Signal or DanzStak names an Organization as its author; a member's story keeps its act;
// - an issue page has one h1, the issue's name;
// - robots.txt names both sitemaps; the Amplify rules send both to the Auth API before the story rule; the deploy's
//   story route covers them.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

(async () => {
  const S = await import("./infrastructure/auth-api/signal.mjs");

  // The two builders on their own.
  const story = (n, at, extra = {}) => ({ id: `s${n}`, url: `https://danzstak.com/signal/s${n}`, headline: `Story ${n}`, language: "en", createdAt: at, updatedAt: at, ...extra });
  const now = new Date("2026-12-10T12:00:00Z");
  const news = S.newsSitemap([story(1, "2026-12-10T11:00:00.000Z", { headline: "A < B & \"C\"" }), story(2, "2026-12-08T12:00:00.000Z"), story(3, "2026-12-01T00:00:00.000Z")], now);
  assert.ok(news.startsWith('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'));
  assert.ok(news.includes("<news:title>A &lt; B &amp; &quot;C&quot;</news:title>") || news.includes("<news:title>A &lt; B &amp; \"C\"</news:title>"), "the headline is escaped");
  assert.ok(news.includes("https://danzstak.com/signal/s2"), "exactly two days old is still in");
  assert.ok(!news.includes("https://danzstak.com/signal/s3"), "older stories are left out");
  assert.ok(news.includes("<news:publication><news:name>The Signal by DanzStak</news:name><news:language>en</news:language></news:publication><news:publication_date>2026-12-10T11:00:00.000Z</news:publication_date>"));
  const many = Array.from({ length: S.NEWS_SITEMAP_MAX + 5 }, (_, i) => story(i, "2026-12-10T10:00:00.000Z"));
  assert.equal((S.newsSitemap(many, now).match(/<url>/g) || []).length, S.NEWS_SITEMAP_MAX, "at most 1,000 in the News sitemap");
  assert.equal(S.NEWS_SITEMAP_MAX, 1000); assert.equal(S.NEWS_SITEMAP_DAYS, 2);
  const empty = S.newsSitemap([], now);
  assert.ok(empty.endsWith("</urlset>") && !empty.includes("<url>"), "no recent stories: an empty but valid News sitemap");
  const plainMap = S.signalSitemap({ stories: [story(9, "2026-12-09T00:00:00.000Z", { url: "https://danzstak.com/signal/a?b&c" })], issues: [{ url: "https://danzstak.com/signal/issue/1" }] });
  assert.ok(plainMap.includes("<loc>https://danzstak.com/signal/a?b&amp;c</loc>"), "addresses are escaped");
  assert.ok(plainMap.includes("<url><loc>https://danzstak.com/signal</loc><lastmod>2026-12-09T00:00:00.000Z</lastmod></url>"), "/signal changes when its newest story does");
  assert.ok(plainMap.includes("<url><loc>https://danzstak.com/signal/issue/1</loc></url>"));

  // The service, on an in-memory table.
  const rows = new Map(), key = (userId, tourId) => `${userId}|${tourId}`;
  const db = {
    async send(command) {
      const input = command.input, name = command.constructor.name;
      if (name === "PutItemCommand") { rows.set(key(input.Item.userId.S, input.Item.tourId.S), input.Item); return {}; }
      if (name === "GetItemCommand") return { Item: rows.get(key(input.Key.userId.S, input.Key.tourId.S)) };
      if (name === "DeleteItemCommand") { rows.delete(key(input.Key.userId.S, input.Key.tourId.S)); return {}; }
      if (name === "QueryCommand") {
        const values = input.ExpressionAttributeValues, partition = values[":p"]?.S || values[":u"]?.S;
        let items = [...rows.values()].filter(item => item.userId.S === partition && (!values[":s"] || item.tourId.S.startsWith(values[":s"].S)) && (!values[":a"] || (item.tourId.S >= values[":a"].S && item.tourId.S <= values[":b"].S)));
        items.sort((a, b) => a.tourId.S.localeCompare(b.tourId.S));
        if (input.ScanIndexForward === false) items.reverse();
        return { Items: items.slice(0, input.Limit || 1000) };
      }
      throw new Error(`unexpected ${name}`);
    }
  };
  class GetItemCommand { constructor(input) { this.input = input; } }
  class PutItemCommand { constructor(input) { this.input = input; } }
  class QueryCommand { constructor(input) { this.input = input; } }
  class DeleteItemCommand { constructor(input) { this.input = input; } }
  const owner = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", artist = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", fan = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  let clock = Date.parse("2026-12-05T12:00:00Z"), session = null;
  const epks = { [artist]: { epkId: "eroticon-epk1", act: "Eroticon", genres: ["Techno"], hometown: "San Francisco", photoKey: "epk/a/photo.jpg", logoKey: "epk/a/logo.png" } };
  const names = { [owner]: "The Signal", [fan]: "Mary Writer" };
  const signal = S.createSignal({
    db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand }, tableName: "tours",
    authenticate: async () => session, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    epkOf: async userId => epks[userId] || null, nameOf: async userId => names[userId] || "", avatarOf: async () => "",
    readMedia: async () => ({ type: "image/png", bytes: new Uint8Array([1]) }),
    isOwner: async userId => userId === owner, scene: async () => [], clock: () => clock, random: Math.random, heldIssue: 0
  });
  const call = (method, path, body) => signal.handle({ headers: { origin: "https://danzstak.com" }, body: body ? JSON.stringify(body) : undefined }, method, path);
  const publish = async (who, fields) => {
    session = { userId: who, authenticatedAt: Math.floor(clock / 1000) };
    const answer = await call("POST", "/signal/stories", { body: "A story with enough words to pass. It goes on.", language: "en", city: "", link: "", kind: "news", ...fields });
    assert.equal(answer.statusCode, 201, answer.body);
    clock += 60000;
    return JSON.parse(answer.body).story;
  };
  const old = await publish(fan, { headline: "Mary writes about the scene" });
  clock = Date.parse("2026-12-10T10:00:00Z");
  const release = await publish(artist, { kind: "release", headline: "Eroticon & friends announce Seven Judges" });
  const house = await publish(owner, { headline: "This is The Signal" });
  assert.equal(house.byline, "signal");
  clock = Date.parse("2026-12-10T12:00:00Z");

  const map = await call("GET", "/share/signal/sitemap.xml");
  assert.equal(map.statusCode, 200, "the sitemap, not the story page's 404");
  assert.equal(map.headers["content-type"], "application/xml; charset=utf-8");
  assert.equal(map.headers["x-content-type-options"], "nosniff");
  assert.ok(map.body.startsWith('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  const locs = [...map.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(locs, ["https://danzstak.com/signal", "https://danzstak.com/signal/issue/1", house.url, release.url, old.url], "/signal, the issue, then every story newest first");
  assert.ok(map.body.includes(`<loc>${old.url}</loc><lastmod>${old.updatedAt}</lastmod>`), "each story with its last change");

  const newsMap = await call("GET", "/share/signal/news-sitemap.xml");
  assert.equal(newsMap.statusCode, 200); assert.equal(newsMap.headers["content-type"], "application/xml; charset=utf-8");
  assert.ok(newsMap.body.includes(release.url) && newsMap.body.includes(house.url), "this week's stories are in the News sitemap");
  assert.ok(!newsMap.body.includes(old.url), "a story from five days ago is not");
  assert.ok(newsMap.body.includes("<news:title>Eroticon &amp; friends announce Seven Judges</news:title>"));
  assert.ok(newsMap.body.includes(`<news:publication_date>${release.createdAt}</news:publication_date>`));
  assert.equal((await call("POST", "/share/signal/sitemap.xml")).statusCode, 405, "read only");

  // Authors in the article data.
  const author = s => JSON.parse(S.articleJsonLd(s)).author[0];
  assert.deepEqual(author(house), { "@type": "Organization", name: house.act, url: "https://danzstak.com/signal" }, "The Signal's own story: the publication is the author");
  assert.equal(author({ ...house, byline: "danzstak", act: "DanzStak" })["@type"], "Organization", "DanzStak's update too");
  assert.equal(author(release)["@type"], "MusicGroup", "a member's story keeps its act");
  assert.equal(author(release).name, "Eroticon");
  const page = await call("GET", `/share/signal/${house.id}`);
  assert.equal(page.statusCode, 200);
  assert.ok(page.body.includes('"author":[{"@type":"Organization"'), "on the article page");

  // The issue page's one heading.
  const issue = await call("GET", "/share/signal/issue/1");
  assert.equal(issue.statusCode, 200);
  assert.equal((issue.body.match(/<h1[\s>]/g) || []).length, 1, "one h1");
  assert.ok(issue.body.includes('<h1 class="sg-sr">Issue 1, December 2026</h1>'), issue.body.match(/<h1[^]*?<\/h1>/)?.[0]);
  assert.ok(/\.sg-sr\s*\{[^}]*clip/.test(read("assets/signal.css")), "hidden on screen, read by search engines and screen readers");

  // Wiring.
  const robots = read("robots.txt");
  for (const line of ["Sitemap: https://danzstak.com/sitemap.xml", "Sitemap: https://danzstak.com/signal/sitemap.xml", "Sitemap: https://danzstak.com/signal/news-sitemap.xml"]) assert.ok(robots.split("\n").includes(line), line);
  const rules = JSON.parse(read("infrastructure/amplify-custom-rules.json"));
  const at = source => rules.findIndex(entry => entry.source === source);
  for (const name of ["sitemap.xml", "news-sitemap.xml"]) {
    assert.deepEqual(rules[at(`/signal/${name}`)], { source: `/signal/${name}`, target: `https://api.danzstak.com/share/signal/${name}`, status: "200" });
    assert.ok(at(`/signal/${name}`) < at("/signal/<id>"), `${name} before the story rule`);
  }
  assert.ok(read("aws-deploy-auth-api.ps1").includes('"GET /share/signal/{storyId}"'), "the story route carries both sitemaps");
  console.log("Signal sitemap checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
