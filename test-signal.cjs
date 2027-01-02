"use strict";
// The Signal by DanzStak (spec 53, Part 4). Checks:
// - only a signed-in member with a published EPK publishes, from DanzStak's own pages; a paused account can't;
// - the headline, story, kind and link are checked; the act, genres, town, photo and logo come from the EPK;
// - 3 stories in 24 hours, then refused; only the author takes a story down, and it goes from every list;
// - the front page lists stories newest first (with a genre filter) and the public newsletters;
// - the article page is the article itself: escaped, NewsArticle data matching the page, a link preview, canonical
//   danzstak.com/signal/<id>; an unknown story is a 404 page that isn't indexed;
// - the RSS feed is valid-looking and escaped; pictures come only from the story's own EPK keys;
// - routes are in the deploy list and smoke check, the link rules send danzstak.com/signal/<id> to the article, the
//   account eraser removes the member's stories, and the front page and writer read in it/fr/es/de.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/signal.mjs");
  const origin = "https://danzstak.com";
  const artist = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222", noEpk = "33333333-3333-4333-8333-333333333333", nameless = "44444444-4444-4444-8444-444444444444";
  const rows = new Map(); // `${userId}|${tourId}` -> item
  const key = (userId, tourId) => `${userId}|${tourId}`;
  const db = {
    async send(command) {
      const input = command.input, name = command.constructor.name;
      if (name === "PutItemCommand") { rows.set(key(input.Item.userId.S, input.Item.tourId.S), input.Item); return {}; }
      if (name === "GetItemCommand") return { Item: rows.get(key(input.Key.userId.S, input.Key.tourId.S)) };
      if (name === "DeleteItemCommand") { rows.delete(key(input.Key.userId.S, input.Key.tourId.S)); return {}; }
      if (name === "QueryCommand") {
        const partition = input.ExpressionAttributeValues[":p"]?.S || input.ExpressionAttributeValues[":u"]?.S;
        const prefix = input.ExpressionAttributeValues[":s"]?.S || "";
        let items = [...rows.values()].filter(item => item.userId.S === partition && item.tourId.S.startsWith(prefix)).sort((a, b) => a.tourId.S.localeCompare(b.tourId.S));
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
  let session = { userId: artist };
  let now = Date.parse("2026-12-09T12:00:00Z");
  const paused = new Set();
  const epks = {
    [artist]: { epkId: "eroticon-sf", act: "Eroticon <b>", genres: ["Techno", "Industrial"], hometown: "San Francisco", photoKey: "epk/aaa/photo.jpg", logoKey: "epk/aaa/logo.png" },
    [other]: { epkId: "other-act", act: "Other Act", genres: ["Punk"], hometown: "Bologna", photoKey: "", logoKey: "" }
  };
  const media = new Map([["epk/aaa/photo.jpg", { type: "image/jpeg", bytes: new Uint8Array([1, 2, 3]) }], ["epk/aaa/logo.png", { type: "image/png", bytes: new Uint8Array([4, 5]) }]]);
  const signal = S.createSignal({
    db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand }, tableName: "tours",
    authenticate: async () => session, corsHeaders: () => ({ "access-control-allow-origin": origin }), allowedOrigins: new Set([origin]),
    epkOf: async userId => epks[userId] || null, paused: async userId => paused.has(userId),
    readMedia: async k => media.get(k) || null,
    mediaUrl: key => `https://cdn.test/${key}`,
    nameOf: async userId => userId === noEpk ? "Mary Writer" : "",
    newsletters: async () => [{ act: "Eroticon", subject: "Tour news", preheader: "Dates", picture: "", url: "https://danzstak.com/news.html?a=x&n=y", createdAt: "2026-12-08T00:00:00Z" }],
    clock: () => now, random: (() => { let n = 0; return () => ((n += 0.37) % 1); })(),
    mediaPrefix: async userId => userId === artist ? "aaa" : userId === other ? "bbb" : ""
  });
  const call = (method, path, body, from = origin, query) => signal.handle({ headers: { origin: from }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
  const json = response => JSON.parse(response.body);
  const good = { kind: "release", headline: "Eroticon drops Latch-On on Sleeping Dragon", body: "SAN FRANCISCO techno act Eroticon releases the Latch-On EP on 14 January.\n\nThe record was cut at Dubplates & Mastering in Berlin.", city: "", link: "https://eroticon.bandcamp.com/album/latch-on", language: "en" };

  assert.equal(await call("GET", "/signal/other"), null, "other paths aren't answered");
  session = null;
  assert.equal((await call("POST", "/signal/stories", good)).statusCode, 401, "signed out can't publish");
  assert.equal((await call("GET", "/signal/mine")).statusCode, 401, "signed out has no stories");
  session = { userId: artist };
  assert.equal((await call("POST", "/signal/stories", good, "https://evil.test")).statusCode, 403, "other sites can't publish");
  for (const [change, why] of [[{ headline: "Short" }, "a headline under 8 characters"], [{ body: "Too short." }, "a story under 40 characters"], [{ kind: "ad" }, "an unknown kind"], [{ link: "http://plain.test/x" }, "a link that isn't https"], [{ headline: "x".repeat(121) }, "a headline over 120"], [{ body: "y".repeat(3001) }, "a story over 3000"]]) {
    assert.equal((await call("POST", "/signal/stories", { ...good, ...change })).statusCode, 400, why);
  }
  session = { userId: noEpk };
  const noEpkStory = await call("POST", "/signal/stories", good);
  assert.equal(noEpkStory.statusCode, 201, "no EPK needed to publish");
  assert.equal(json(noEpkStory).story.act, "Mary Writer", "a member without an EPK is credited by their profile name");
  assert.equal(json(noEpkStory).story.photo, "", "and has no EPK photo");
  session = { userId: nameless };
  const needs = await call("POST", "/signal/stories", good);
  assert.equal(needs.statusCode, 409); assert.equal(json(needs).needsName, true, "a member with no name is asked to choose one");
  session = { userId: noEpk };
  assert.equal((await call("DELETE", `/signal/stories/${json(noEpkStory).story.id}`)).statusCode, 200, "and can take it down");
  session = { userId: artist };
  paused.add(artist);
  assert.equal((await call("POST", "/signal/stories", good)).statusCode, 409, "a paused account can't publish");
  paused.delete(artist);

  const first = await call("POST", "/signal/stories", good);
  assert.equal(first.statusCode, 201);
  const story = json(first).story;
  assert.ok(S.validStoryId(story.id), "a time-ordered story id");
  assert.equal(story.act, "Eroticon <b>", "the act comes from the EPK");
  assert.equal(story.city, "San Francisco", "an empty town takes the EPK's home town");
  assert.deepEqual(story.genres, ["Techno", "Industrial"]);
  assert.equal(story.url, `https://danzstak.com/signal/${story.id}`);
  assert.equal(story.epk, "https://danzstak.com/e/eroticon-sf");
  assert.match(story.photo, new RegExp(`^https://api\\.danzstak\\.com/share/signal/${story.id}/photo\\?v=\\d+$`));
  assert.ok(!JSON.stringify(story).includes(artist), "the author's account id never leaves the server");
  now += 60000; assert.equal((await call("POST", "/signal/stories", { ...good, kind: "tour", headline: "Eroticon tour across Europe" })).statusCode, 201);
  now += 60000; assert.equal((await call("POST", "/signal/stories", { ...good, kind: "video", headline: "Eroticon live video from Berlin" })).statusCode, 201);
  now += 60000; assert.equal((await call("POST", "/signal/stories", good)).statusCode, 429, "a fourth story in 24 hours is refused");
  now += 86400000; assert.equal((await call("POST", "/signal/stories", { ...good, kind: "news", headline: "Eroticon news the next day" })).statusCode, 201, "a day later it opens again");
  session = { userId: other };
  now += 60000; assert.equal((await call("POST", "/signal/stories", { ...good, headline: "Other Act signs to a punk label", language: "it" })).statusCode, 201);
  assert.equal((await call("POST", "/signal/stories", { ...good, headline: "A story with someone else's picture", pictureKey: "epk/aaa/0f8fad5b-d9cb-469f-a165-70867728950e.jpg" })).statusCode, 400, "publishing with another member's picture is refused");

  // Front page.
  const front = json(await call("GET", "/signal/stories", null, origin));
  assert.equal(front.stories.length, 5);
  assert.equal(front.stories[0].act, "Other Act", "newest first");
  assert.ok(front.stories.every(entry => !("body" in entry) && typeof entry.summary === "string"), "the list carries summaries, not whole stories");
  assert.equal(front.newsletters.length, 1, "public newsletters on the front page");
  const punk = json(await call("GET", "/signal/stories", null, origin, { genre: "punk" }));
  assert.deepEqual(punk.stories.map(entry => entry.act), ["Other Act"], "the genre filter");
  assert.equal(json(await call("GET", `/signal/story/${story.id}`)).story.body, good.body, "one story with its words");
  assert.equal((await call("GET", "/signal/story/000000000-00000000")).statusCode, 404);
  assert.equal(json(await call("GET", "/signal/story/000000000-00000000")).error, "This story isn't on The Signal.", "the smoke check's own 404");

  // The article page.
  const page = await call("GET", `/share/signal/${story.id}`);
  assert.equal(page.statusCode, 200);
  assert.match(page.headers["content-type"], /text\/html/);
  assert.ok(page.body.includes(`<link rel="canonical" href="https://danzstak.com/signal/${story.id}">`), "canonical address");
  assert.ok(page.body.includes("Eroticon &lt;b&gt;") && !page.body.includes("Eroticon <b>"), "the act's name is escaped");
  assert.ok(page.body.includes('<meta property="og:title" content="Eroticon drops Latch-On on Sleeping Dragon">'), "link preview title");
  assert.ok(page.body.includes(`og:image" content="https://api.danzstak.com/share/signal/${story.id}/photo?v=`), "link preview photo");
  const ld = JSON.parse(page.body.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(ld["@type"], "NewsArticle");
  assert.equal(ld.headline, good.headline);
  assert.equal(ld.datePublished, story.createdAt);
  assert.equal(ld.author[0].name, "Eroticon <b>");
  assert.equal(ld.dateline, "San Francisco");
  assert.ok(page.body.includes("SAN FRANCISCO</span> — "), "the dateline is on the page too");
  assert.ok(page.body.includes(`<h1 class="signal-headline">${good.headline}</h1>`), "the headline in the data is the one on the page");
  assert.ok(page.body.includes("Published by The Signal by DanzStak"));
  assert.ok(!/<script(?! type="application\/ld\+json")/.test(page.body), "no script on the article page");
  const italian = front.stories[0];
  assert.match((await call("GET", `/share/signal/${italian.id}`)).body, /<html lang="it">[\s\S]*Pubblicato da The Signal by DanzStak/, "the page frame in the story's language");
  const gone = await call("GET", "/share/signal/000000000-00000000");
  assert.equal(gone.statusCode, 404); assert.match(gone.body, /noindex/, "an unknown story isn't indexed");
  const photo = await call("GET", `/share/signal/${story.id}/photo`);
  assert.equal(photo.statusCode, 200); assert.equal(photo.isBase64Encoded, true); assert.equal(photo.headers["content-type"], "image/jpeg");
  assert.equal((await call("GET", `/share/signal/${story.id}/logo`)).headers["content-type"], "image/png");
  assert.equal((await call("GET", `/share/signal/${italian.id}/photo`)).statusCode, 404, "no photo on the EPK, no photo");
  assert.equal((await call("GET", `/share/signal/${story.id}/../secret`)).statusCode, 404);

  // RSS.
  const rss = await call("GET", "/signal/rss");
  assert.match(rss.headers["content-type"], /application\/rss\+xml/);
  assert.ok(rss.body.startsWith('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"'));
  assert.equal((rss.body.match(/<item>/g) || []).length, 5);
  assert.ok(rss.body.includes("<dc:creator>Eroticon &lt;b&gt;</dc:creator>"), "escaped");
  // A browser opening the feed goes to the front page (owner: "Never land on raw code"); readers still get the feed.
  // Google News' sitemap, at danzstak.com/signal/sitemap.xml through the article address (no route of its own).
  const map = await call("GET", "/share/signal/sitemap.xml");
  assert.equal(map.statusCode, 200); assert.match(map.headers["content-type"], /application\/xml/);
  assert.equal((map.body.match(/<url>/g) || []).length, 6, "the front page and the five live stories");
  assert.ok(map.body.includes("<loc>https://danzstak.com/signal</loc>") && !map.body.includes("api.danzstak.com"), "danzstak.com's own addresses");
  const noon = new Date("2026-12-23T12:00:00Z"), line = (id, createdAt, headline = "New LP & tour") => ({ id, url: `https://danzstak.com/signal/${id}`, createdAt, headline, language: "it" });
  const two = S.newsSitemap([line("new", "2026-12-22T12:00:00.000Z", "Loud <b> & proud"), line("old", "2026-12-20T12:00:00.000Z")], noon);
  assert.equal((two.match(/<news:news>/g) || []).length, 1, "only the last two days carry Google's news tags");
  assert.ok(two.includes("<news:name>The Signal by DanzStak</news:name><news:language>it</news:language>") && two.includes("<news:title>Loud &lt;b&gt; &amp; proud</news:title>"), "named, in its language, escaped");
  assert.ok(two.includes("<loc>https://danzstak.com/signal/old</loc>"), "older stories stay listed");
  assert.match(S.newsSitemap([], noon), /<url><loc>https:\/\/danzstak.com\/signal<\/loc><\/url><\/urlset>$/);
  const visit = await signal.handle({ headers: { "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document", accept: "text/html,application/xml;q=0.9" } }, "GET", "/signal/rss");
  assert.equal(visit.statusCode, 302); assert.equal(visit.headers.location, "https://danzstak.com/signal.html");
  const reader = await signal.handle({ headers: { accept: "application/rss+xml, application/xml, text/html;q=0.5", "user-agent": "Feedly/1.0" } }, "GET", "/signal/rss");
  assert.equal(reader.statusCode, 200, "a reader app gets the feed");
  const fetched = await signal.handle({ headers: { "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" } }, "GET", "/signal/rss");
  assert.equal(fetched.statusCode, 200, "a script fetch gets the feed");

  // Mine and take down.
  session = { userId: artist };
  const mine = json(await call("GET", "/signal/mine"));
  assert.equal(mine.stories.length, 4); assert.equal(mine.hasEpk, true); assert.equal(mine.act, "Eroticon <b>");
  assert.ok(mine.photo.startsWith("https://cdn.test/"), "the writer gets their EPK photo for the preview");
  // A story's own picture (owner 11 Dec: the Seven Judges cover on its story): only the author, only their own upload.
  const cover = "epk/aaa/0f8fad5b-d9cb-469f-a165-70867728950e.jpg", theirs = "epk/bbb/7c9e6679-7425-40de-944b-e07fc1f90ae7.jpg";
  media.set(cover, { type: "image/jpeg", bytes: new Uint8Array([9, 9, 9]) });
  session = { userId: other };
  assert.equal((await call("POST", `/signal/stories/${story.id}`, { pictureKey: theirs })).statusCode, 404, "someone else can't change its picture");
  session = { userId: artist };
  assert.equal((await call("POST", `/signal/stories/${story.id}`, { pictureKey: theirs })).statusCode, 400, "never someone else's file");
  assert.equal((await call("POST", `/signal/stories/${story.id}`, { pictureKey: "epk/aaa/../x.jpg" })).statusCode, 400, "never a made-up key");
  assert.equal((await call("POST", `/signal/stories/${story.id}`, { pictureKey: cover }, "https://evil.test")).statusCode, 403);
  now += 60000;
  const changed = await call("POST", `/signal/stories/${story.id}`, { pictureKey: cover });
  assert.equal(changed.statusCode, 200);
  assert.notEqual(json(changed).story.photo, story.photo, "the picture's address changes, so caches show the new one");
  assert.deepEqual([...new Uint8Array(Buffer.from((await call("GET", `/share/signal/${story.id}/photo`)).body, "base64"))], [9, 9, 9], "the story's own picture is served");
  now += 60000;
  assert.equal((await call("POST", `/signal/stories/${story.id}`, { pictureKey: "" })).statusCode, 200, "and it can go back to the EPK photo");
  assert.deepEqual([...new Uint8Array(Buffer.from((await call("GET", `/share/signal/${story.id}/photo`)).body, "base64"))], [1, 2, 3], "back to the EPK photo");
  session = { userId: other };
  assert.equal((await call("DELETE", `/signal/stories/${story.id}`)).statusCode, 404, "someone else can't take it down");
  session = { userId: artist };
  assert.equal((await call("DELETE", `/signal/stories/${story.id}`, null, "https://evil.test")).statusCode, 403);
  assert.equal((await call("DELETE", `/signal/stories/${story.id}`)).statusCode, 200);
  assert.equal((await call("GET", `/signal/story/${story.id}`)).statusCode, 404, "gone from the open web");
  assert.equal((await call("GET", `/share/signal/${story.id}`)).statusCode, 404, "its page is gone");
  assert.equal(json(await call("GET", "/signal/mine")).stories.length, 3, "and from the author's list");
  assert.ok(![...rows.keys()].some(k => k.includes(story.id)), "both records deleted");

  // Wiring.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  for (const route of ["GET /signal/stories", "POST /signal/stories", "DELETE /signal/stories/{storyId}", "GET /signal/story/{storyId}", "GET /signal/mine", "GET /signal/rss", "GET /share/signal/{storyId}", "GET /share/signal/{storyId}/{picture}"]) assert.ok(deploy.includes(`"${route}"`), `deploy route ${route}`);
  const smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8");
  assert.ok(smoke.includes('"/signal/story/000000000-00000000"') && smoke.includes('"/signal/mine"'), "smoke checks");
  const rules = JSON.parse(fs.readFileSync("infrastructure/amplify-custom-rules.json", "utf8"));
  const rule = source => rules.find(entry => entry.source === source);
  assert.equal(rule("/signal/<id>")?.target, "https://api.danzstak.com/share/signal/<id>");
  assert.equal(rule("/signal/<id>")?.status, "200");
  assert.equal(rule("/signal")?.target, "/signal.html");
  assert.ok(rules.indexOf(rule("/signal/<id>")) < rules.findIndex(entry => entry.source === "/<*>") || rules.findIndex(entry => entry.source === "/<*>") === -1, "before any catch-all");
  assert.match(fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8"), /"news-mix", "signal"\]/, "the eraser removes the member's stories");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.includes("signalService().handle(event, method, path)"), "routed");
  const js = fs.readFileSync("assets/signal.js", "utf8"), html = fs.readFileSync("signal.html", "utf8");
  const keys = [...html.matchAll(/data-t="([^"]+)"/g)].map(match => match[1]);
  for (const language of ["it", "fr", "es", "de"]) {
    // The main word list and the music news video words (VIDEO_WORDS) both count.
    const block = [...js.matchAll(new RegExp(`\\r?\\n    ${language}: \\{(.*)\\},?(?=\\r?\\n)`, "g"))].map(match => match[1]).join(", ");
    for (const k of keys) assert.ok(new RegExp(`(^|[ {,])${k}: "`).test(block), `${language} has ${k}`);
  }
  assert.ok(html.includes('href="https://api.danzstak.com/signal/rss"'), "RSS linked");
  assert.ok(html.includes('id="about"') && html.includes('id="contact"'), "About and Contact (Google News publisher pages)");
  // Link preview: The Signal's own masthead card, never DanzStak's general card (owner 2026-12-10).
  for (const tag of ['property="og:image" content="https://danzstak.com/assets/signal-share-card.jpg"', 'name="twitter:image" content="https://danzstak.com/assets/signal-share-card.jpg"']) {
    assert.ok(html.includes(tag), `signal.html: ${tag}`);
  }
  assert.ok(!html.includes("danzstak-share-card.jpg"), "signal.html never previews as the general card");
  const card = require("node:fs").readFileSync(require("node:path").join(__dirname, "assets/signal-share-card.jpg"));
  assert.equal(card.readUInt16BE(0), 0xffd8, "the card is a JPEG");
  let at = 2, size = null;
  while (at < card.length) { const marker = card.readUInt16BE(at); if (marker >= 0xffc0 && marker <= 0xffc3) { size = [card.readUInt16BE(at + 7), card.readUInt16BE(at + 5)]; break; } at += 2 + card.readUInt16BE(at + 2); }
  assert.deepEqual(size, [1200, 630], "the card is 1200x630");
  assert.ok(require("node:fs").readFileSync(require("node:path").join(__dirname, "infrastructure/auth-api/signal-issues.mjs"), "utf8").includes('SIGNAL_CARD = "https://danzstak.com/assets/signal-share-card.jpg"'), "an article with no picture previews as The Signal card");
  // The masthead is The Signal's own logo picture (owner 2026-12-10: "the logo should go here too").
  assert.ok(html.includes('src="/assets/signal/the-signal-masthead-still.png"') && html.includes('alt="The Signal by DanzStak"'), "signal.html masthead is the logo");
  assert.ok(/class="signal-waves"[^>]*aria-hidden="true"/.test(html) && html.includes("signal-waves__in") && html.includes("signal-waves__out"), "the logo's waves are drawn so they can animate");
  assert.ok(html.includes('src="/assets/signal-advent.js?v='), "the Christmas card script loads");
  assert.ok(require("node:fs").readFileSync(require("node:path").join(__dirname, "infrastructure/auth-api/signal.mjs"), "utf8").includes("/assets/signal/the-signal-masthead.png"), "article pages carry the logo");
  // A video story's picture is the video's own frame, never The Signal's card (owner 11 Dec: "The videos should have the
  // preview", "Not the signals placeholder"); the article ends with share links to each site's own share page.
  for (const link of ["https://www.youtube.com/watch?v=abcdefghijk", "https://youtu.be/abcdefghijk", "https://www.youtube.com/shorts/abcdefghijk", "https://m.youtube.com/watch?v=abcdefghijk&t=3"]) assert.equal(S.youtubeId(link), "abcdefghijk", link);
  for (const link of ["", "https://vimeo.com/123456", "https://www.youtube.com/watch?v=short", "javascript:alert(1)"]) assert.equal(S.youtubeId(link), "", `no id: ${link}`);
  const videoItem = { id: { S: "0mxgr0000-aaaaaaaa" }, act: { S: "Le Gatte Nere" }, headline: { S: "Le Gatte Nere live" }, kind: { S: "video" }, language: { S: "en" }, body: { S: "A live video from Bologna." }, link: { S: "https://youtu.be/abcdefghijk" }, createdAt: { S: "2026-12-08T10:00:00Z" } };
  const videoStory = S.publicStory(videoItem);
  assert.equal(videoStory.picture, "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg", "a video story without a photo shows its video's frame");
  const videoPage = S.articlePage(videoStory).body;
  // The page's own dateline is left out when the story already starts with one (no "SAN FRANCISCO — SAN FRANCISCO, CA –").
  const withCity = { ...videoStory, city: "San Francisco" };
  assert.equal((S.articlePage(withCity).body.match(/signal-dateline/g) || []).length >= 1, true, "a story without its own dateline gets the page's");
  const ownLine = S.articlePage({ ...withCity, body: "SAN FRANCISCO, CA – December 30, 2026 – DanzStak launched.\n\nMore." }).body;
  assert.ok(!/<span class="signal-dateline">/.test(ownLine), "a story that starts with its own dateline shows it once");
  // Products a story names end the article with their logos (owner 20 Dec: "put Sigmunds logo at the end of the article
  // that mentioned Sigmund", "And products logos on others").
  assert.ok(!videoPage.includes("sg-art__marks"), "no product named, no logos");
  const named = S.articlePage({ ...videoStory, body: "Ask Sigmund about it.\n\nAnd find the record in the Bazaar." }).body;
  assert.ok(named.includes('<span class="sg-art__mark sg-art__mark--sigmund"><img src="https://danzstak.com/assets/sigmund-connector/icon-192.png"'), "Sigmund's phone icon at the end");
  assert.ok(named.includes('sg-art__mark--bazaar"><img src="https://danzstak.com/assets/bazaar/the-bazaar-mark.png"'), "the Bazaar's icon at the end");
  assert.ok(named.includes('icon-192.png" alt="Sigmund" width="60" height="60" decoding="async"></span>'), "just the icon at the end, no words under it");
  // Owner 20 Dec: "Every product article should have this". SYNC and the Store: icon and name at the top, icon at the end.
  const prodPage = body => S.articlePage({ ...videoStory, body }).body;
  const sync = prodPage("Their track went out on SYNC by DanzStak this week, and the DanzStak Store has the shirt.");
  assert.ok(sync.includes('<span class="sg-art__lockup sg-art__lockup--sync"><img src="https://danzstak.com/assets/sync-icon-192.png"') && sync.includes("<span>SYNC by DanzStak</span>"), "SYNC's icon and name at the top");
  assert.ok(sync.includes('sg-art__mark--sync"><img src="https://danzstak.com/assets/sync-icon-192.png" alt="SYNC by DanzStak"'), "SYNC's icon at the end");
  assert.ok(sync.includes('sg-art__lockup--store"><img src="https://danzstak.com/assets/shop-icon-192.png"') && sync.includes('sg-art__mark--store"><img src="https://danzstak.com/assets/shop-icon-192.png"'), "the Store's icon at the top and the end");
  const licence = prodPage("She signed a sync licence for a film and opened a store downtown.");
  assert.ok(!licence.includes("sg-art__brand") && !licence.includes("sg-art__marks"), "a sync licence or any store is not our product");
  const three = prodPage("Book it on The Stage, send your AI EPK, and tell fans in DanzStak Newsletters.");
  for (const id of ["stage", "epk", "newsletters"]) assert.ok(three.includes(`sg-art__lockup--${id}"><img src="https://danzstak.com/assets/products/${id}-icon-192.png"`) && three.includes(`sg-art__mark--${id}"><img src="https://danzstak.com/assets/products/${id}-icon-192.png"`), `${id}: icon at the top and the end`);
  assert.equal((three.match(/sg-art__mark--epk"/g) || []).length, 1, "EPK and AI EPK share one icon");
  const plainWords = prodPage("She wrote a newsletter and took the stage at an epk-free show.");
  assert.ok(!plainWords.includes("sg-art__marks"), "plain words are not our products");
  // The full logos at the beginning (owner 20 Dec: "the full logo at the beginning of the article and the small icon at
  // the end of the article").
  assert.ok(named.includes('<img class="sg-art__brandlogo sg-art__brandlogo--sigmund sg-art__brandlogo--face" src="https://danzstak.com/assets/sigmund-face.jpg" alt="Sigmund"'), "Sigmund's face at the beginning");
  assert.ok(named.includes('sg-art__brandlogo--bazaar" src="https://danzstak.com/assets/bazaar/the-bazaar-logo.png" alt="DanzStak Bazaar"'), "the Bazaar's full logo at the beginning");
  assert.ok(named.indexOf("sg-art__brand") > named.indexOf("signal-headline") && named.indexOf("sg-art__brand") < named.indexOf("signal-body"), "after the headline, before the story");
  assert.ok(!videoPage.includes("sg-art__brand"), "no product named, no full logo");
  const plain = S.articlePage(S.publicStory({ ...videoItem, kind: { S: "news" }, link: { S: "" } })).body;
  assert.ok(plain.includes('<img class="sg-art__logo sg-art__logo--mark" src="https://danzstak.com/assets/signal/the-signal-i.svg"'), "no picture of its own: The Signal's transmitting I in the byline circle, not the share card");
  assert.ok(named.indexOf("sg-art__marks") > named.indexOf("signal-body") && named.indexOf("sg-art__marks") < named.indexOf("sg-sharebar__l"), "after the story, before the share bar");
  assert.deepEqual(S.productMarks({ headline: "SIGMUND helps", body: "" }).map(mark => mark.id), ["sigmund"], "any case");
  assert.deepEqual(S.productMarks({ headline: "Sigmundsen live", body: "" }), [], "a whole word only");
  assert.ok(videoPage.includes('<meta property="og:image" content="https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg">'), "and shares with that frame");
  assert.ok(videoPage.includes('class="sg-sharebar"') && videoPage.includes("https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fdanzstak.com%2Fsignal%2F0mxgr0000-aaaaaaaa"), "the article has share links");
  assert.ok(videoPage.includes("https://wa.me/?text=") && videoPage.includes("https://x.com/intent/post?url=") && videoPage.includes("mailto:?subject="), "WhatsApp, X and email");
  assert.ok(!/<script(?! type="application\/ld\+json")/.test(videoPage), "the article page still carries no script");
  assert.ok(S.articlePage({ ...videoStory, language: "it" }).body.includes("Condividi questa notizia"), "share words in the story's language");
  // Web addresses in a story's words are links a reader can tap (Eroticon's two songs, 1 Jan 2027).
  const words = "Hear them:\nhttps://soundcloud.com/eroticon/dog-of-hades\n(https://soundcloud.com/eroticon/crossing-the-rubicon). Book at https://danzstak.com/e/eroticon-epk1, not http://old.example or <b>.";
  const linked = S.articlePage(S.publicStory({ ...videoItem, kind: { S: "release" }, link: { S: "" }, body: { S: words } })).body;
  const shown = url => url.replace("https://", "").replace(/\//g, "/<wbr>");
  const song = url => `<a href="${url}" rel="nofollow ugc noopener" target="_blank">${shown(url)}</a>`;
  assert.ok(linked.includes(`Hear them:<br>${song("https://soundcloud.com/eroticon/dog-of-hades")}<br>(${song("https://soundcloud.com/eroticon/crossing-the-rubicon")}).`), "each address is a link, the brackets and stop stay outside");
  assert.ok(linked.includes('<a href="https://danzstak.com/e/eroticon-epk1">danzstak.com/<wbr>e/<wbr>eroticon-epk1</a>,'), "DanzStak's own opens here, the comma outside");
  assert.ok(linked.includes("not http://old.example or &lt;b&gt;."), "only https, and everything else stays escaped");
  assert.equal(S.linkedText('https://a.example/x"onmouseover="y'), '<a href="https://a.example/x" rel="nofollow ugc noopener" target="_blank">a.example/<wbr>x</a>&quot;onmouseover=&quot;y', "an address can't break out of its link");
  assert.ok(S.linkedText("https://en.wikipedia.org/wiki/Muse_(band)").includes('href="https://en.wikipedia.org/wiki/Muse_(band)"'), "a bracket that belongs to the address stays");
  assert.ok(S.linkedText("https://a.example/x", { own: true }).includes('rel="noopener"'), "DanzStak's own stories vouch for their links");
  // The date on a story is San Francisco's (owner, "its always san francisco time"): 10:23 p.m. on 1 Jan is 1 January.
  const evening = S.articlePage(S.publicStory({ ...videoItem, createdAt: { S: "2027-01-02T06:23:29.446Z" } })).body;
  assert.ok(evening.includes('<time datetime="2027-01-02T06:23:29.446Z">1 January 2027</time>'), "the reader sees the San Francisco date");
  console.log("The Signal checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
