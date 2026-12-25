"use strict";
// LAUNCH-KIT (owner 17 Dec, the launch plan): the launch's own source tags in Watch and Admin; the "I'm on DanzStak" share
// card; the profile's one-time "Bring the people who come to your shows" step; and a first booking as news, only with the
// artist's yes, only once it is Confirmed, never the fee or the club's contact. Words in it/fr/es (and de).
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\r\n/g, "\n");

// ---- a small DynamoDB stand-in: Put and SET-only Update, attribute_(not_)exists conditions, all-or-nothing writes ----
function fakeDb() {
  const rows = new Map();
  const keyOf = (table, item) => `${table}|${item.userId?.S ?? item.userEmail?.S ?? item.postId?.S}|${item.tourId?.S ?? item.eventId?.S ?? ""}`;
  const holds = (expression, item) => !expression || expression.split(" AND ").every(part => {
    let found;
    if ((found = /^attribute_not_exists\((\w+)\)$/.exec(part))) return !(item && item[found[1]] !== undefined);
    if ((found = /^attribute_exists\((\w+)\)$/.exec(part))) return Boolean(item && item[found[1]] !== undefined);
    throw new Error(`fake db: unknown condition ${part}`);
  });
  function update(item, expression, values) {
    const next = { ...item };
    for (const clause of expression.replace(/^SET /, "").split(/,\s*(?![^()]*\))/)) {
      const [left, right] = clause.split(" = ").map(text => text.trim());
      const ifNot = /^if_not_exists\((\w+), (:\w+)\)$/.exec(right);
      next[left] = ifNot ? (next[ifNot[1]] ?? values[ifNot[2]]) : values[right];
    }
    return next;
  }
  let writes = 0;
  async function transact(items) {
    const reasons = items.map(entry => {
      const op = entry.Put || entry.Update;
      const key = entry.Put ? keyOf(op.TableName, op.Item) : keyOf(op.TableName, op.Key);
      return { Code: holds(op.ConditionExpression, rows.get(key)) ? "None" : "ConditionalCheckFailed" };
    });
    if (reasons.some(reason => reason.Code !== "None")) throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException", CancellationReasons: reasons });
    writes++;
    for (const entry of items) {
      if (entry.Put) rows.set(keyOf(entry.Put.TableName, entry.Put.Item), entry.Put.Item);
      else { const key = keyOf(entry.Update.TableName, entry.Update.Key); rows.set(key, update(rows.get(key) || { ...entry.Update.Key }, entry.Update.UpdateExpression, entry.Update.ExpressionAttributeValues)); }
    }
  }
  return { rows, transact, writes: () => writes, get: (table, key) => rows.get(keyOf(table, key)) || null, all: table => [...rows.entries()].filter(([key]) => key.startsWith(`${table}|`)).map(([, item]) => item) };
}

(async () => {
  // ---- 1. Source tags: producthunt, facebook, youtube are counted; anything else is still "other" ----
  const ops = await import("./infrastructure/auth-api/ops.mjs");
  for (const tag of ["producthunt", "facebook", "youtube"]) assert.ok(ops.SOURCE_TAGS.includes(tag), `${tag} is a source tag`);
  assert.ok(!ops.SOURCE_TAGS.includes("myspace"), "an unknown tag stays out of the list (counted as other)");
  const adminJs = read("assets/ops.js");
  for (const [tag, label] of [["producthunt", "Product Hunt"], ["facebook", "Facebook"], ["youtube", "YouTube"]]) assert.match(adminJs, new RegExp(`${tag}: "${label}"`), `Admin names ${tag}`);
  assert.match(read("ops.html"), /assets\/ops\.js\?v=31/);

  // ---- 2. Booked news: only with a yes, only at Confirmed, only once; never the fee or the club's contact ----
  const news = await import("./infrastructure/auth-api/booked-news.mjs");
  const { createBookedNews, bookingIdOf, dateLabel, cityOf, bookedPost, bookedDraft, bookedNoticeFields, BOOKED_SLOT, DRAFT_PARTITION } = news;
  assert.equal(dateLabel("2026-12-31"), "Dec 31, 2026");
  for (const bad of ["", "31/12/2026", "2026-13-01", null]) assert.equal(dateLabel(bad), "");
  assert.equal(cityOf("Torstr. 1, 10119 Berlin, Germany"), "Berlin");
  assert.equal(cityOf("Via Roma 5, 20121 Milano MI, Italy"), "Milano");
  assert.equal(cityOf("Somewhere"), "");
  assert.match(bookingIdOf("Club|Street 1"), /^[a-f0-9]{24}$/);
  assert.equal(bookedPost({ act: "Neon Kids", club: "Tresor", city: "Berlin", date: "2027-01-09", link: "https://danzstak.com/e/abc" }),
    "Neon Kids booked Tresor, Berlin · Jan 9, 2027. Booked through The Stage.\nhttps://danzstak.com/e/abc");
  assert.equal(bookedDraft({ act: "A", club: "B", link: "javascript:alert(1)" }).link, "", "only https links in the draft");

  const TOURS = "DANZSTAK-Tours", POSTS = "DANZSTAK-Posts", NOTICES = "DANZSTAK-EngagementNotifications";
  const artist = "11111111-1111-4111-8111-111111111111", stranger = "22222222-2222-4222-8222-222222222222";
  const official = { id: "33333333-3333-4333-8333-333333333333", email: "news@example.test" };
  const ownerEmails = ["owner@example.test"];
  const bookings = [
    { id: "Tresor|Köpenicker Str. 70, 10179 Berlin, Germany", name: "Tresor", address: "Köpenicker Str. 70, 10179 Berlin, Germany", status: "Confirmed", showDate: "2027-01-09",
      fee: "2500", contactEmail: "bookings@club.example.test", contactPhone: "+49 30 0000000", notes: "deal: 70/30 door split" },
    { id: "Fabric|77a Charterhouse St, London EC1M 6HJ, UK", name: "Fabric", address: "77a Charterhouse St, London EC1M 6HJ, UK", status: "Negotiating", showDate: "2027-02-01", fee: "900" }
  ];
  const db = fakeDb();
  let ids = 0;
  const service = createBookedNews({
    tableName: TOURS, postsTable: POSTS, noticeTable: NOTICES, transact: db.transact, getItem: async (table, key) => db.get(table, key),
    readBookings: async userId => (userId === artist ? bookings : []),
    epkOf: async userId => (userId === artist ? { epkId: "neonkids", act: "Neon Kids", hometown: "Leipzig" } : null),
    officialAccount: async () => official, owners: async () => ownerEmails, isOwner: async userId => userId === official.id,
    authenticate: async event => event.session || null, allowedOrigins: new Set(["https://danzstak.com"]),
    newId: () => `post-${++ids}`, now: () => Date.parse("2026-12-20T10:00:00Z")
  });
  const posts = () => db.all(POSTS);

  // Not Confirmed: nothing at all, for either answer.
  assert.equal(await service.answer(artist, bookings[1].id, "yes"), "not-confirmed");
  assert.equal(await service.answer(artist, bookings[1].id, "no"), "not-confirmed");
  assert.equal(await service.answer(artist, "no such club", "yes"), "unknown");
  assert.equal(await service.answer(stranger, bookings[0].id, "yes"), "unknown", "only your own saved bookings");
  assert.equal(await service.answer(artist, bookings[0].id, "maybe"), "unknown");
  assert.equal(db.writes(), 0, "no writes before a Confirmed booking and a real answer");

  // Yes at Confirmed: one post from DanzStak's own account, one draft, one owner notice, the answer kept.
  assert.equal(await service.answer(artist, bookings[0].id, "yes"), "posted");
  assert.equal(posts().length, 1);
  const post = posts()[0];
  assert.equal(post.userId.S, official.id, "posted by the official DanzStak account");
  assert.equal(post.bookedNewsFor.S, artist);
  assert.equal(post.content.S, "Neon Kids booked Tresor, Berlin · Jan 9, 2027. Booked through The Stage.\nhttps://danzstak.com/e/neonkids");
  const stored = JSON.stringify([...db.rows.values()]);
  for (const secret of ["2500", "bookings@club.example.test", "+49 30", "70/30", "deal"]) assert.ok(!stored.includes(secret), `never stored or posted: ${secret}`);
  const answerRow = db.get(TOURS, { userId: { S: artist }, tourId: { S: BOOKED_SLOT(bookingIdOf(bookings[0].id)) } });
  assert.equal(answerRow.answer.S, "yes");
  const draftId = answerRow.draftId.S;
  const draft = db.get(TOURS, { userId: { S: DRAFT_PARTITION }, tourId: { S: draftId } });
  assert.equal(draft.headline.S, "Neon Kids booked at Tresor, Berlin");
  assert.equal(draft.body.S, "Neon Kids from Leipzig is booked to play Tresor in Berlin on Jan 9, 2027. The show was booked through The Stage on DanzStak.");
  const notice = db.get(NOTICES, { userEmail: { S: ownerEmails[0] }, eventId: { S: `booked-news#${draftId}` } });
  assert.deepEqual(bookedNoticeFields(notice), { draftId, preview: "Neon Kids booked at Tresor, Berlin" });
  assert.deepEqual(bookedNoticeFields({ type: { S: "reaction" } }), {});

  // Only once: a second Yes, or a late Not now, changes nothing.
  assert.equal(await service.answer(artist, bookings[0].id, "yes"), "already");
  assert.equal(await service.answer(artist, bookings[0].id, "no"), "already");
  assert.equal(posts().length, 1, "never posted twice");

  // The draft is the owner's only.
  assert.equal(await service.draftFor(artist, draftId), null);
  assert.equal(await service.draftFor(official.id, "not-an-id"), null);
  assert.equal((await service.draftFor(official.id, draftId)).headline, "Neon Kids booked at Tresor, Berlin");

  // Not now: kept, nothing posted, never asked again.
  bookings.push({ id: "Berghain|Am Wriezener Bhf, 10243 Berlin, Germany", name: "Berghain", address: "Am Wriezener Bhf, 10243 Berlin, Germany", status: "Confirmed", showDate: "2027-03-01" });
  assert.equal(await service.answer(artist, bookings[2].id, "no"), "kept");
  assert.equal(posts().length, 1, "Not now posts nothing");
  assert.equal(await service.answer(artist, bookings[2].id, "yes"), "already", "Not now is kept for good");

  // The route: sign-in, our own origin, a 409 before Confirmed, the owner-only draft.
  const ask = (session, body, origin = "https://danzstak.com") => service.handle({ session, headers: { origin }, body: JSON.stringify(body) }, "POST", "/booked-news");
  assert.equal((await service.handle({ headers: {} }, "POST", "/booked-news")).statusCode, 401);
  assert.equal((await ask({ userId: artist }, { venue: bookings[1].id, answer: "yes" }, "https://evil.example.test")).statusCode, 403);
  assert.equal((await ask({ userId: artist }, { venue: bookings[1].id, answer: "yes" })).statusCode, 409);
  assert.equal((await service.handle({ session: { userId: artist }, headers: {} }, "GET", "/booked-news")).statusCode, 405);
  assert.equal((await service.handle({ session: { userId: artist }, headers: {}, queryStringParameters: { id: draftId } }, "GET", "/booked-news/draft")).statusCode, 404);
  assert.equal((await service.handle({ session: { userId: official.id }, headers: {}, queryStringParameters: { id: draftId } }, "GET", "/booked-news/draft")).statusCode, 200);

  // No act name or no official account: nothing written.
  const quiet = createBookedNews({ tableName: TOURS, postsTable: POSTS, noticeTable: NOTICES, transact: db.transact, getItem: async () => null,
    readBookings: async () => [{ id: "X", name: "Club X", address: "A, Rome, Italy", status: "Confirmed" }], officialAccount: async () => null, nameOf: async () => "Solo", newId: () => "p" });
  assert.equal(await quiet.answer(artist, "X", "yes"), "no-account");

  // The wiring: the Auth API, the deploy list, the smoke check, the workspace save, the pages, the bell, offline.
  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /import \{ createBookedNews, bookedNoticeFields \} from "\.\/booked-news\.mjs";/);
  assert.match(index, /path === "\/booked-news" \|\| path === "\/booked-news\/draft"/);
  assert.match(index, /newlyConfirmed/, "the workspace save says which bookings just reached Confirmed");
  const deploy = read("aws-deploy-auth-api.ps1");
  for (const route of ["POST /referral/welcome", "POST /booked-news", "GET /booked-news/draft"]) assert.ok(deploy.includes(`"${route}"`), `${route} deployed`);
  assert.match(read("scripts/deploy-smoke.cjs"), /\["Booked news draft", "\/booked-news\/draft"\]/);
  assert.match(read("assets/booking-selections.js"), /window\.danzstakBookedNews\?\.ask\(data\.newlyConfirmed, venues\)/);
  const bookingPage = read("booking-selections.html");
  assert.match(bookingPage, /assets\/booked-news\.js\?v=\d+/); assert.match(bookingPage, /assets\/booked-news\.css\?v=\d+/);
  assert.match(read("signal.html"), /assets\/booked-news\.js\?v=\d+/);
  const bell = read("assets/feed-enhancements.js");
  assert.match(bell, /"booked-news"/); assert.match(bell, /signal\.html\?draft=\$\{notice\.draftId\}/);
  const sw = read("service-worker.js");
  for (const file of ["/assets/booked-news.js", "/assets/booked-news.css", "/assets/pivot-card.js"]) assert.ok(sw.includes(`"${file}"`), `${file} works offline`);
  const bookedJs = read("assets/booked-news.js");
  assert.match(bookedJs, /"Tell DanzStak you're booked\?"/, "the queue row's question");
  assert.match(bookedJs, /body: JSON\.stringify\(\{ venue, answer \}\)/, "only the booking id and the answer are sent");

  // ---- 3. The profile's one-time invite step: asked once, kept on the account ----
  const referral = await import("./infrastructure/auth-api/referral.mjs");
  const refDb = fakeDb();
  const refService = referral.createReferral({
    tableName: TOURS, transact: refDb.transact, getItem: async key => refDb.get(TOURS, key), queryItems: async () => [],
    randomBytes: n => require("node:crypto").randomBytes(n), giftPlan: ops.giftPlan, creditItems: () => [],
    authenticate: async event => event.session || null, allowedOrigins: new Set(["https://danzstak.com"]), now: () => Date.parse("2026-12-20T10:00:00Z")
  });
  assert.equal((await refService.status(artist)).welcomed, false);
  assert.equal(await refService.welcome(artist, "maybe"), "bad");
  assert.equal(await refService.welcome(artist, "later"), "saved");
  assert.equal(await refService.welcome(artist, "shared"), "already", "answered once, kept");
  assert.equal((await refService.status(artist)).welcomed, true);
  assert.equal(refDb.get(TOURS, referral.meKey(artist)).welcomeAnswer.S, "later");
  const welcomeRoute = await refService.handle({ session: { userId: stranger }, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ answer: "nope" }) }, "POST", "/referral/welcome");
  assert.equal(welcomeRoute.statusCode, 400);
  const progress = read("assets/profile-progress.js");
  assert.match(progress, /mountInvite\(\)/); assert.match(progress, /\/referral\/welcome/);
  assert.match(progress, /answer\("shared"\)/); assert.match(progress, /answer\("later"\)/);
  assert.match(progress, /"Bring the people who come to your shows"/); assert.match(progress, /"Share my invite link"/);

  // ---- 4. The share card: two sizes, the pivot line in every language, no numbers but the link ----
  const card = read("assets/pivot-card.js");
  assert.match(card, /tall: \{ w: 1080, h: 1350 \}, wide: \{ w: 1200, h: 630 \}/);
  assert.match(card, /window\.danzstakPivotCard = /);
  assert.match(card, /navigator\.canShare\?\.\(\{ files: \[file\] \}\)[\s\S]*navigator\.share\(\{ files: \[file\]/, "handed to the share sheet with the picture");
  assert.match(card, /https:\/\/danzstak\.com\/\?ref=/);
  const pivot = Function(`return ${card.match(/const PIVOT = (\{[^}]*\});/)[1]}`)();
  assert.equal(pivot.en, "I pivoted to DanzStak");
  assert.equal(pivot.it, "Sono passato a DanzStak"); assert.equal(pivot.fr, "Je suis passé sur DanzStak"); assert.equal(pivot.es, "Me pasé a DanzStak");
  assert.ok(pivot.de);
  for (const line of Object.values(pivot)) assert.doesNotMatch(line, /\d/, "no numbers on the card");
  for (const page of ["feed.html", "dashboard.html"]) assert.match(read(page), /assets\/pivot-card\.js\?v=\d+[\s\S]*assets\/referral\.js\?v=/, `${page} loads the card before the panel`);
  assert.match(read("assets/referral.js"), /danzstakPivotCard/);

  // ---- 5. Every new word in it/fr/es/de ----
  const i18n = read("assets/i18n.js");
  const keys = JSON.parse(i18n.match(/const launchKeys=(\[[^\]]*\]);/)[1]);
  const launchWords = Function(`return ${i18n.match(/const launchWords=(\{[\s\S]*?\n \});/)[1]}`)();
  for (const language of ["it", "fr", "es", "de"]) {
    assert.equal(launchWords[language].length, keys.length, `${language}: every launch word`);
    for (const word of launchWords[language]) assert.ok(word && word.trim(), `${language}: no empty word`);
  }
  const pageWords = Function(`return ${bookedJs.match(/const WORDS = (\{[\s\S]*?\n  \});/)[1]}`)();
  const asked = [...new Set([...bookedJs.matchAll(/\bt\("([^"]+)"/g)].map(found => found[1]))];
  assert.ok(asked.length >= 6);
  for (const language of ["it", "fr", "es", "de"]) for (const word of asked) assert.ok(pageWords[language][word], `booked-news ${language}: "${word}"`);
  const panel = read("assets/referral.js");
  const cardWords = Function(`return ${panel.match(/const CARD_WORDS = (\{[\s\S]*?\n  \});/)[1]}`)();
  for (const language of ["it", "fr", "es", "de"]) for (const word of ["Share that you're on DanzStak", "Share tall picture", "Share wide picture"]) assert.ok(cardWords[language][word], `card ${language}: "${word}"`);

  console.log("LAUNCH-KIT checks passed");
})().catch(error => { console.error(error); process.exit(1); });
