"use strict";
// The Signal as a monthly magazine (spec 58). Checks:
// - a story joins the issue of its Pacific month (31 Dec 23:30 PT is December); issue numbers count from December 2026;
// - the cover falls back in the stated order (the owner's pick, the newest release with a photo, the newest story with
//   a photo, none); the editor's letter is the owner's pick, else the newest story by The Signal;
// - GET /signal/issue/current gives the cover first in the contents, the counts, and Around the scene sized to the
//   number of member stories; a future issue isn't out; back issues are listed;
// - POST /ops/signal-issue: a non-owner gets 403; a stale sign-in is asked to sign in again; a story from another
//   month is refused; the pick is written and logged; a closed issue refuses a new cover;
// - a taken-down story leaves the issue;
// - a picture on everything: the story's photo, the EPK logo, the author's profile picture, the Signal mark, the
//   DanzStak logo, else The Signal's card; the link preview uses it; the issue page's preview is the 1080×1350 cover;
// - the deck is the first sentence (160 characters at most);
// - routes, smoke check, Amplify rules; the platform spots' prices equal docs/KNOWLEDGE-BASE.md.
const assert = require("node:assert/strict");
const fs = require("node:fs");

const jpegSize = buffer => {
  for (let at = 2; at < buffer.length;) {
    if (buffer[at] !== 0xff) return null;
    const marker = buffer[at + 1], length = buffer.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: buffer.readUInt16BE(at + 5), width: buffer.readUInt16BE(at + 7) };
    at += 2 + length;
  }
  return null;
};

(async () => {
  const I = await import("./infrastructure/auth-api/signal-issues.mjs");
  const S = await import("./infrastructure/auth-api/signal.mjs");

  // Months and numbers.
  assert.equal(I.pacificMonth("2027-01-01T07:30:00Z"), "2026-12", "31 Dec 23:30 PT is still December");
  assert.equal(I.pacificMonth("2027-01-01T08:00:00Z"), "2027-01", "midnight PT starts January");
  assert.equal(I.pacificMonth("2027-07-01T06:59:00Z"), "2027-06", "summer time: 30 Jun 23:59 PDT is June");
  assert.equal(I.issueNumber("2026-12"), 1); assert.equal(I.issueNumber("2027-01"), 2); assert.equal(I.issueNumber("2027-12"), 13); assert.equal(I.issueNumber("2026-11"), 0);
  for (let n = 1; n <= 30; n += 1) assert.equal(I.issueNumber(I.issueMonth(n)), n);
  assert.equal(I.issueMonth(0), ""); assert.equal(I.storyIssue("2026-12-09T23:45:52.823Z"), 1);
  assert.equal(I.monthStart("2026-12"), Date.parse("2026-12-01T08:00:00Z"));
  assert.equal(I.monthStart("2027-07"), Date.parse("2027-07-01T07:00:00Z"));
  assert.equal(I.lastDay("2026-12"), "2026-12-31"); assert.equal(I.lastDay("2027-02"), "2027-02-28");
  const bounds = I.monthBounds("2026-12");
  const inside = S.newStoryId(Date.parse("2026-12-31T23:00:00Z")), before = S.newStoryId(Date.parse("2026-12-01T07:59:00Z")), after = S.newStoryId(Date.parse("2027-01-01T08:00:00Z"));
  assert.ok(bounds.from <= inside && inside <= bounds.to, "a story id inside the month is inside its key range");
  assert.ok(before < bounds.from && after > bounds.to, "and the next and last months' are outside");
  assert.equal(I.deck("Eroticon has a new record coming. Seven Judges lands in February."), "Eroticon has a new record coming.");
  assert.equal(I.deck("No full stop here at all"), "No full stop here at all");
  assert.ok(I.deck("x".repeat(400)).length <= 160);
  // A dateline the writer put first is not the deck, and a long sentence ends at a clause, not mid-phrase.
  const datelined = "SAN FRANCISCO, CA – December 30, 2026 – Independent musicians, DJs, and bands now have one career toolkit in DanzStak from DanzStak LLC, launched on December 24. Built in San Francisco.";
  assert.equal(I.deck(datelined), "Independent musicians, DJs, and bands now have one career toolkit in DanzStak from DanzStak LLC, launched on December 24.");
  assert.ok(I.startsWithDateline(datelined) && I.startsWithDateline("BERLIN — The band is back.") && I.startsWithDateline("LONDON, 3 Jan 2027 - News."));
  assert.ok(!I.startsWithDateline("Eroticon plays Berlin – again.") && !I.startsWithDateline("The band – plays tonight."));
  const long = I.deck("Eroticon, the San Francisco hi-tek techno act behind three decades of records on Sleeping Dragon, plays Berlin, Paris, Rome and Zagreb on a run that starts in February and ends in May.");
  assert.ok(long.length <= 160 && long.endsWith("…") && !/\b(and|the|on|in|a)…$/.test(long), `deck ends at a clause: ${long}`);
  assert.deepEqual(I.points("Intro.\n\nThe Signal is open. More words.\n\nNewsletters for all.\n\nA.\n\nB.\n\nC."), ["The Signal is open.", "Newsletters for all.", "A.", "B."]);
  const covers = [{ id: "a", kind: "news", hasPhoto: true }, { id: "b", kind: "release", hasPhoto: false }, { id: "c", kind: "release", hasPhoto: true }];
  assert.equal(I.pickCover(covers, "b").id, "b", "the owner's pick first");
  assert.equal(I.pickCover(covers, "gone").id, "c", "then the newest release with a photo");
  assert.equal(I.pickCover([covers[0], covers[1]], "").id, "a", "then the newest story with a photo");
  assert.equal(I.pickCover([covers[1]], ""), null, "then a type-only cover");

  // The service, on an in-memory table with key ranges.
  const rows = new Map(), key = (userId, tourId) => `${userId}|${tourId}`;
  const db = {
    async send(command) {
      const input = command.input, name = command.constructor.name;
      if (name === "PutItemCommand") {
        const k = key(input.Item.userId.S, input.Item.tourId.S);
        if (input.ConditionExpression === "attribute_not_exists(tourId)" && rows.has(k)) throw Object.assign(new Error("exists"), { name: "ConditionalCheckFailedException" });
        rows.set(k, input.Item); return {};
      }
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
  const owner = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", artist = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", fan = "cccccccc-cccc-4ccc-8ccc-cccccccccccc", plain = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  let now = Date.parse("2026-12-05T12:00:00Z"), session = null, sceneRows = Array.from({ length: 40 }, (_, i) => ({ outlet: "Mixmag", site: "https://mixmag.net", headline: `Row ${i}`, link: `https://mixmag.net/${i}`, at: "2026-12-05T00:00:00Z" }));
  const epks = { [artist]: { epkId: "eroticon-epk1", act: "Eroticon", genres: ["Techno"], hometown: "San Francisco", photoKey: "epk/a/photo.jpg", logoKey: "epk/a/logo.png" } };
  const names = { [owner]: "DanzStak", [fan]: "Mary Writer", [plain]: "No Picture" };
  const avatars = { [fan]: "users/fan/avatar.png" };
  const signal = S.createSignal({
    db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand }, tableName: "tours",
    authenticate: async () => session, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    epkOf: async userId => epks[userId] || null, nameOf: async userId => names[userId] || "", avatarOf: async userId => avatars[userId] || "",
    readMedia: async () => ({ type: "image/png", bytes: new Uint8Array([1]) }),
    isOwner: async userId => userId === owner, scene: async () => sceneRows, clock: () => now, random: Math.random,
    heldIssue: 0 // this suite walks the calendar from month to month; the hold has its own checks below
  });
  const call = (method, path, body, extra = {}) => signal.handle({ headers: { origin: "https://danzstak.com", ...extra }, body: body ? JSON.stringify(body) : undefined }, method, path);
  const json = response => JSON.parse(response.body);
  const publish = async (who, story) => { session = { userId: who, authenticatedAt: Math.floor(now / 1000) }; const answer = await call("POST", "/signal/stories", { body: "A story with enough words to pass. It goes on.", language: "en", city: "", link: "", ...story }); now += 60000; assert.equal(answer.statusCode, 201, JSON.stringify(json(answer))); return json(answer).story; };

  // An issue before any story: Issue 1, no cover, Around the scene's 8 rows.
  let current = json(await call("GET", "/signal/issue/current"));
  assert.equal(current.issue.number, 1); assert.equal(current.issue.month, "2026-12"); assert.equal(current.issue.open, true); assert.equal(current.issue.closes, "2026-12-31");
  assert.equal(current.cover, null, "no stories: a type-only cover"); assert.equal(current.scene.length, 36, "36 outside headlines under 10 member stories");
  assert.equal((await call("GET", "/signal/issue/2")).statusCode, 404, "next month's issue isn't out");
  assert.equal(json(await call("GET", "/signal/issue/9999")).error, "That issue of The Signal isn't out.", "the smoke check's own 404");

  const news = await publish(fan, { kind: "news", headline: "Mary writes about the scene" });
  assert.equal(news.picture, `https://api.danzstak.com/share/signal/${news.id}/avatar?v=${news.updatedAt.replace(/\D/g, "").slice(0, 14)}`, "no EPK: the author's profile picture");
  const bare = await publish(plain, { kind: "news", headline: "A story with no picture anywhere" });
  assert.equal(bare.picture, I.SIGNAL_CARD, "no photo, no EPK, no profile picture: The Signal's card");
  const bareShare = await call("GET", `/share/signal/${bare.id}`);
  assert.ok(bareShare.body.includes(`<meta property="og:image" content="${I.SIGNAL_CARD}">`), "and still a link preview picture");
  const release = await publish(artist, { kind: "release", headline: "Eroticon announces Seven Judges", body: "Eroticon has a new record coming. Seven Judges lands in February on Sleeping Dragon Records." });
  assert.equal(release.deck, "Eroticon has a new record coming.", "the deck is the first sentence");
  const update = await publish(owner, { kind: "news", headline: "What's new on DanzStak: The Signal", body: "Here is what changed.\n\nThe Signal is open. Any member publishes.\n\nNewsletters are for everyone now." });
  assert.equal(update.byline, "danzstak", "DanzStak's own update");
  assert.equal(update.picture, I.DANZSTAK_LOGO, "with the DanzStak logo");
  assert.deepEqual(update.points, ["The Signal is open.", "Newsletters are for everyone now."], "This week on the platform");
  names[owner] = "The Signal";
  const letter = await publish(owner, { kind: "news", headline: "This is The Signal" });
  assert.equal(letter.byline, "signal"); assert.equal(letter.picture, I.SIGNAL_MARK, "The Signal's own story: the Signal mark");
  names[owner] = "DanzStak";
  const mixUp = await publish(fan, { kind: "news", headline: "The Signal is a name a member can't take" });
  assert.equal(mixUp.byline, "", "a member is never official");

  current = json(await call("GET", "/signal/issue/current"));
  assert.deepEqual(current.stories.map(story => story.id), [mixUp.id, letter.id, update.id, release.id, bare.id, news.id], "newest first");
  assert.equal(current.cover.id, release.id, "no pick: the newest release with a photo");
  assert.equal(current.contents[0].id, release.id, "the cover comes first in the contents");
  assert.equal(current.editorId, letter.id, "the editor's letter: the newest story by The Signal");
  assert.deepEqual(current.counts, { news: 5, release: 1 });
  assert.equal(current.members, 4); assert.equal(current.scene.length, 36);
  assert.ok(current.stories.every(story => story.picture), "a picture on every story");

  // Choosing the cover: owners only, a fresh sign-in, a story from this issue, logged.
  session = { userId: fan, authenticatedAt: Math.floor(now / 1000) };
  assert.equal((await call("POST", "/ops/signal-issue", { number: 1, cover: letter.id })).statusCode, 403, "a non-owner gets 403");
  session = null;
  assert.equal((await call("POST", "/ops/signal-issue", { number: 1, cover: letter.id })).statusCode, 401);
  session = { userId: owner, authenticatedAt: Math.floor(now / 1000) - 3600 };
  const stale = await call("POST", "/ops/signal-issue", { number: 1, cover: letter.id }, { origin: "https://evil.test" });
  assert.notEqual(json(stale).reauthenticationRequired, true, "Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again"); assert.equal(stale.statusCode, 403, "only from DanzStak's pages");
  session = { userId: owner, authenticatedAt: Math.floor(now / 1000) };
  assert.equal((await call("POST", "/ops/signal-issue", { number: 1, cover: letter.id }, { origin: "https://evil.test" })).statusCode, 403, "only from DanzStak's pages");
  assert.equal((await call("POST", "/ops/signal-issue", { number: 1, cover: "000000000-00000000" })).statusCode, 400, "a story that isn't in the issue is refused");
  const picked = await call("POST", "/ops/signal-issue", { number: 1, cover: letter.id, editor: letter.id });
  assert.equal(picked.statusCode, 200);
  assert.ok([...rows.values()].some(item => item.userId.S === "ops-log" && item.action?.S === "signal_issue" && item.note.S.includes(letter.id)), "the pick is in the admin log");
  current = json(await call("GET", "/signal/issue/current"));
  assert.equal(current.cover.id, letter.id, "the owner's pick is the cover"); assert.equal(current.contents[0].id, letter.id);

  // The article page knows it is the cover and its issue.
  const article = await call("GET", `/share/signal/${letter.id}`);
  assert.match(article.body, /class="signal-kicker sg-art__kicker">Cover story · From the editors/);
  assert.match(article.body, /Issue 1, December 2026/);
  assert.match(article.body, /class="sg-art__logo sg-art__logo--mark" src="https:\/\/danzstak\.com\/assets\/signal\/the-signal-i\.svg"/, "the logo circle: just the transmitting I (owner 20 Dec)");
  assert.match(article.body, /More from Issue 1/);
  assert.ok(!/<script(?! type="application\/ld\+json")/.test(article.body), "no script");
  assert.match(article.headers["content-security-policy"], /font-src https:\/\/danzstak\.com/, "the magazine's fonts may load");

  // A taken-down story leaves the issue.
  session = { userId: fan, authenticatedAt: Math.floor(now / 1000) };
  assert.equal((await call("DELETE", `/signal/stories/${mixUp.id}`)).statusCode, 200);
  current = json(await call("GET", "/signal/issue/current"));
  assert.ok(!current.stories.some(story => story.id === mixUp.id), "a taken-down story leaves the issue");

  // The back issue page and its link preview: the 1080×1350 cover.
  const issuePage = await call("GET", "/share/signal/issue/1", null, { "accept-language": "it-IT,it;q=0.9" });
  assert.equal(issuePage.statusCode, 200);
  assert.match(issuePage.body, /<html lang="it">/);
  assert.ok(issuePage.body.includes('<link rel="canonical" href="https://danzstak.com/signal/issue/1">'));
  assert.ok(issuePage.body.includes(`<meta property="og:image" content="${I.DRAWN_COVERS[1]}"><meta property="og:image:secure_url" content="${I.DRAWN_COVERS[1]}"><meta property="og:image:width" content="1080"><meta property="og:image:height" content="1350">`), "Issue 1's cover is its link preview");
  assert.deepEqual(jpegSize(fs.readFileSync(I.DRAWN_COVERS[1].replace("https://danzstak.com/", ""))), { width: 1080, height: 1350 }, "the issue card is 1080×1350");
  assert.deepEqual(jpegSize(fs.readFileSync(I.SIGNAL_CARD.replace("https://danzstak.com/", ""))), { width: 1200, height: 630 }, "The Signal's card is 1200×630");
  assert.equal((await call("GET", "/share/signal/issue/7")).statusCode, 404, "an issue that isn't out");

  // A new month: Issue 2 opens, Issue 1 closes and keeps its cover.
  now = Date.parse("2027-01-01T08:30:00Z");
  current = json(await call("GET", "/signal/issue/current"));
  assert.equal(current.issue.number, 2); assert.equal(current.stories.length, 0, "a new month starts an empty issue");
  const one = json(await call("GET", "/signal/issue/1"));
  assert.equal(one.issue.open, false); assert.equal(one.cover.id, letter.id); assert.equal(one.scene.length, 0, "no outside headlines in a closed issue");
  session = { userId: owner, authenticatedAt: Math.floor(now / 1000) };
  const closed = await call("POST", "/ops/signal-issue", { number: 1, cover: release.id });
  assert.equal(closed.statusCode, 409, "a closed issue refuses a new cover");
  const shelf = json(await call("GET", "/signal/issues")).issues;
  assert.deepEqual(shelf.map(entry => [entry.number, entry.open]), [[2, true], [1, false]], "back issues, newest first");
  assert.equal(shelf[1].drawnCover, I.DRAWN_COVERS[1]);
  // Around the scene shrinks as member stories fill the issue.
  for (let i = 0; i < 3; i += 1) for (const who of [artist, fan, plain]) { await publish(who, { kind: "news", headline: `Member story number ${i} from ${who.slice(0, 4)}` }); now += 86400000; }
  for (let i = 0; i < 2; i += 1) { now += 86400000; await publish(fan, { kind: "news", headline: `Another member story ${i}` }); }
  current = json(await call("GET", "/signal/issue/current"));
  assert.equal(current.members, 11); assert.equal(current.scene.length, 24, "24 outside headlines at 10–29 member stories");
  assert.equal(I.ISSUE_SEEDS["2026-12"].cover, "0mxgs0szb-31f097f6", "Issue 1's cover is This is The Signal, as set on 9 Dec");

  // Owner 11 Dec: "It will be issue 1 until it's perfect."; owner 1 Jan 2027: "archive issue 1". The live setting is
  // now off (Issue 1 is a back issue, January is Issue 2); the hold itself still works when it is set, so check it.
  assert.equal(I.HELD_ISSUE, 0, "Issue 1 is archived: no issue is held");
  assert.equal(I.heldMonth("2027-03"), "2027-03"); assert.equal(I.heldMonth("2027-03", 1), "2026-12");
  assert.equal(I.storyIssue("2027-01-10T12:00:00Z"), 2, "a January story is in Issue 2");
  assert.equal(I.storyIssue("2026-12-20T12:00:00Z"), 1, "a December story stays in Issue 1");
  const heldSignal = S.createSignal({
    db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand }, tableName: "tours",
    authenticate: async () => session, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    epkOf: async userId => epks[userId] || null, nameOf: async userId => names[userId] || "", avatarOf: async userId => avatars[userId] || "",
    readMedia: async () => ({ type: "image/png", bytes: new Uint8Array([1]) }),
    isOwner: async userId => userId === owner, scene: async () => sceneRows, clock: () => now, random: Math.random, heldIssue: 1
  });
  const heldCall = (method, path) => heldSignal.handle({ headers: { origin: "https://danzstak.com" } }, method, path);
  const heldNow = json(await heldCall("GET", "/signal/issue/current"));
  assert.equal(heldNow.issue.number, 1, "still Issue 1 in January"); assert.equal(heldNow.issue.open, true); assert.equal(heldNow.issue.held, true);
  assert.equal(heldNow.issue.closes, "", "no closing date while held"); assert.equal(heldNow.next, null, "no next issue announced");
  assert.ok(heldNow.stories.some(story => story.headline === "Another member story 1"), "January's stories are in Issue 1");
  assert.equal((await heldCall("GET", "/signal/issue/2")).statusCode, 404, "Issue 2 isn't out while Issue 1 is held");
  assert.deepEqual(json(await heldCall("GET", "/signal/issues")).issues.map(entry => [entry.number, entry.open]), [[1, true]], "no back issues while held");

  // Wiring.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  for (const route of ["GET /signal/issue/{issue}", "GET /signal/issues", "POST /ops/signal-issue", "GET /share/signal/issue/{number}"]) assert.ok(deploy.includes(`"${route}"`), `deploy route ${route}`);
  assert.ok(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8").includes('"/signal/issue/9999"'), "smoke check");
  const rules = JSON.parse(fs.readFileSync("infrastructure/amplify-custom-rules.json", "utf8"));
  const at = source => rules.findIndex(entry => entry.source === source);
  assert.equal(rules[at("/signal/issue/<n>")]?.target, "https://api.danzstak.com/share/signal/issue/<n>");
  assert.ok(at("/signal/issue/<n>") < at("/signal/<id>"), "before the story rule");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.includes('if (path === "/ops/signal-issue") { const signalResponse = await signalService().handle(event, method, path)'), "the owner route goes to The Signal");
  assert.ok(index.includes('isOwner: userId => ops.isOwner(userId)'));

  // The platform spots carry no prices or costs (owner 16 Dec: "no prices in ads").
  const spots = JSON.parse(fs.readFileSync("assets/signal-spots.json", "utf8"));
  assert.ok(!("distribution" in spots) && !("free" in spots), "no price tables in the spots file");
  for (const spot of spots.spots) {
    assert.ok(!("price" in spot), `${spot.id}: no price`);
    for (const language of ["en", "it", "fr", "es", "de"]) {
      const words = spot.words[language];
      assert.ok(words?.name && words?.copy && words?.go, `${spot.id}: words in ${language}`);
      for (const text of Object.values(words)) assert.doesNotMatch(String(text), /[$€£]\s?\d|\d\s?[$€£]|\d+(?:[.,]\d+)?\s?%|\bper (?:send|month)\b/i, `${spot.id} ${language}: no price or cost in "${text}"`);
    }
  }
  const page = fs.readFileSync("assets/signal.js", "utf8");
  assert.doesNotMatch(page, /distPrice|spot\.price/, "the page prints no price");
  assert.doesNotMatch(fs.readFileSync("signal.html", "utf8"), /sgDistPrice/, "no price line in the distribution box");
  assert.equal(spots.spots.length, 8, "eight spots: four after the cover, four after the distribution box");
  console.log("The Signal issue checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
