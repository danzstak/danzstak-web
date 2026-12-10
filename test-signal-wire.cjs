"use strict";
// The Signal's wire from the music press (owner 10 Dec 2026: "Pull news from other sources until we have enough
// writers and users", "Add to the signal", "Try and get news that have preview images or videos"). Checks:
// - each feed's own picture is found (media:thumbnail, media:content, an image enclosure, mi:image_url, a picture in
//   the summary or body; tracking pixels skipped), a YouTube video gives a play mark and its still;
// - only the headline, link, site, genre, date, picture and video go out: no summary or article text;
// - pictured stories first, newest first, 6 a site at most, the same story once, nothing older than 14 days;
// - robots.txt is respected, https only, a failed feed keeps its last good list, the wire is read once per 30 minutes;
// - the front page carries the wire until members publish 30 stories and newsletters in 30 days, then stops; a slow
//   wire never holds the front page more than 3 s.
const assert = require("node:assert/strict");

(async () => {
  const W = await import("./infrastructure/auth-api/signal-wire.mjs");
  const S = await import("./infrastructure/auth-api/signal.mjs");
  const now = Date.parse("2026-12-10T20:00:00Z");
  const ago = hours => new Date(now - hours * 3600 * 1000).toUTCString();
  const item = (title, link, extra = "", hours = 1) => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${ago(hours)}</pubDate><description><![CDATA[<p>The whole first paragraph of the article, which must never be copied.</p>]]></description>${extra}</item>`;
  const feed = items => `<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>x</title>${items.join("")}</channel></rss>`;
  const site = { id: "s", name: "Site", genre: "Metal" };

  // Pictures, in the order feeds put them.
  const parsed = W.parseFeed(feed([
    item("A band announces a world tour", "https://a.test/1", `<media:thumbnail url="https://img.a.test/1.jpg"/>`),
    item("A label signs a new punk act", "https://a.test/2", `<media:content url="https://img.a.test/2.jpg" medium="image" width="800"/>`),
    item("An album gets its release date", "https://a.test/3", `<enclosure url="https://img.a.test/3.webp" type="image/webp" length="1"/>`),
    item("Festival names its full lineup", "https://a.test/4", `<mi:image_url>https://img.a.test/4.png</mi:image_url>`),
    `<item><title>Producer drops a surprise EP</title><link>https://a.test/5</link><pubDate>${ago(2)}</pubDate><description><![CDATA[<img src="https://feeds.test/pixel.gif" width="1" height="1"><img src="https://img.a.test/5.jpg" width="700" height="466">]]></description></item>`,
    item("Watch the new video from the duo", "https://a.test/6", `<content:encoded><![CDATA[<iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>]]></content:encoded>`),
    item("A plain headline with nothing", "https://a.test/7"),
    item("An insecure link is left out", "http://a.test/8", `<media:thumbnail url="https://img.a.test/8.jpg"/>`),
    item("Short", "https://a.test/9")
  ]), site);
  assert.deepEqual(parsed.map(story => story.photo), ["https://img.a.test/1.jpg", "https://img.a.test/2.jpg", "https://img.a.test/3.webp", "https://img.a.test/4.png", "https://img.a.test/5.jpg", "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg", ""], "each feed's own picture; the video's still; nothing for a plain headline");
  assert.deepEqual(parsed.map(story => story.video), [false, false, false, false, false, true, false], "the YouTube video is marked");
  assert.equal(parsed.length, 7, "an http link and a too-short headline are left out");
  for (const story of parsed) {
    assert.deepEqual(Object.keys(story).sort(), ["createdAt", "genres", "headline", "kind", "photo", "site", "source", "url", "video"], "only these fields");
    assert.doesNotMatch(JSON.stringify(story), /first paragraph/, "no article text");
    assert.equal(story.source, "Site"); assert.deepEqual(story.genres, ["Metal"]);
  }
  assert.equal(W.youtubeId("https://youtu.be/abcdefghijk"), "abcdefghijk");
  assert.equal(W.youtubeId("https://www.youtube.com/watch?feature=x&amp;v=abcdefghijk"), "abcdefghijk");

  // The mix: pictured first, 6 a site, the same story once, nothing older than 14 days.
  const many = (id, n, pictured, hours = 0) => Array.from({ length: n }, (_, i) => ({ kind: "wire", headline: `${id} headline number ${i}`, url: `https://${id}.test/${i}`, source: id, site: id, genres: ["Rock"], photo: pictured ? `https://img.${id}.test/${i}.jpg` : "", video: false, createdAt: new Date(now - (hours + i) * 3600 * 1000).toISOString() }));
  const mixed = W.mixWire([many("a", 10, true), many("b", 10, true), many("c", 5, false)], { now });
  assert.equal(mixed.filter(story => story.site === "a").length, 6, "6 a site at most");
  assert.ok(mixed.every(story => story.photo), "12 pictured stories: plain headlines left out");
  const few = W.mixWire([many("a", 3, true), many("c", 5, false)], { now });
  assert.equal(few.length, 8, "too few pictured: plain headlines fill in");
  assert.ok(few.every((story, i) => i === 0 || story.createdAt <= few[i - 1].createdAt), "newest first");
  const dupe = W.mixWire([[{ ...many("a", 1, true)[0] }], [{ ...many("a", 1, true)[0], site: "z", url: "https://z.test/other" }], many("old", 2, true, 15 * 24)], { now });
  assert.equal(dupe.length, 1, "the same headline once; two weeks old left out");

  // Off once members publish enough.
  const member = n => Array.from({ length: n }, (_, i) => ({ createdAt: new Date(now - i * 3600 * 1000).toISOString() }));
  assert.equal(W.wireOn(member(29), now), true);
  assert.equal(W.wireOn(member(30), now), false);
  assert.equal(W.wireOn([...member(20), ...Array.from({ length: 20 }, () => ({ createdAt: new Date(now - 40 * 24 * 3600 * 1000).toISOString() }))], now), true, "only the last 30 days count");

  // Reading: robots.txt, https, one read per 30 minutes, a failed feed keeps its last good list.
  let clock = now, calls = [], fail = false;
  const feeds = [{ id: "ok", name: "Ok", url: "https://ok.test/feed", genre: "Punk" }, { id: "no", name: "No", url: "https://no.test/feed", genre: "Punk" }];
  const fetcher = async url => {
    calls.push(url);
    const respond = (body, status = 200) => ({ status, ok: status < 300, headers: { get: () => "" }, text: async () => body });
    if (url.endsWith("/robots.txt")) return respond(url.includes("no.test") ? "User-agent: *\nDisallow: /feed" : "User-agent: *\nDisallow: /private");
    if (fail) return respond("", 500);
    return respond(feed([item("A punk band plays a secret show", "https://ok.test/a", `<media:thumbnail url="https://img.ok.test/a.jpg"/>`)]));
  };
  const resolver = async () => [{ address: "93.184.216.34", family: 4 }];
  const wire = W.createSignalWire({ fetcher, resolver, clock: () => clock, feeds });
  const first = await wire();
  assert.deepEqual(first.map(story => story.url), ["https://ok.test/a"], "read the allowed feed");
  assert.ok(!calls.includes("https://no.test/feed"), "robots.txt says no: never read");
  calls = []; clock += 10 * 60 * 1000; await wire();
  assert.equal(calls.length, 0, "cached for 30 minutes");
  fail = true; clock += 31 * 60 * 1000;
  assert.deepEqual((await wire()).map(story => story.url), ["https://ok.test/a"], "a failed read keeps the last good list");

  // The front page.
  const rows = [];
  const db = { async send(command) { if (command.constructor.name === "QueryCommand") return { Items: rows }; return {}; } };
  class QueryCommand { constructor(input) { this.input = input; } }
  const make = (wireFn, list = []) => S.createSignal({ db, commands: { QueryCommand, GetItemCommand: QueryCommand, PutItemCommand: QueryCommand, DeleteItemCommand: QueryCommand }, tableName: "t", authenticate: async () => null, corsHeaders: () => ({}), allowedOrigins: new Set(), epkOf: async () => null, newsletters: async () => list, wire: wireFn, clock: () => now });
  const front = async (signal, query = {}) => JSON.parse((await signal.handle({ queryStringParameters: query, headers: {} }, "GET", "/signal/stories")).body);
  const press = [{ ...first[0] }];
  assert.deepEqual((await front(make(async () => press))).wire.map(story => story.url), ["https://ok.test/a"], "the wire on the front page");
  assert.deepEqual((await front(make(async () => press), { genre: "metal" })).wire, [], "the genre filter applies to the wire");
  const busy = Array.from({ length: 30 }, (_, i) => ({ act: "A", subject: `News ${i}`, url: "https://danzstak.com/news.html", createdAt: new Date(now - i * 3600 * 1000).toISOString() }));
  assert.deepEqual((await front(make(async () => press, busy))).wire, [], "members published enough: the wire stops");
  const started = Date.now();
  const slow = await front(make(() => new Promise(resolve => setTimeout(() => resolve(press), 5000))));
  assert.deepEqual(slow.wire, [], "a slow wire is skipped");
  assert.ok(Date.now() - started < 3600, "the front page waits 3 s at most");
  assert.deepEqual((await front(make(async () => { throw new Error("down"); }))).wire, [], "a broken wire is skipped");

  console.log("The Signal wire checks passed.");
  process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
