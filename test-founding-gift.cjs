"use strict";
// FOUNDING-GIFT (owner 2026-12-17; queue row FOUNDING-GIFT). Every account in the first places gets a free AI EPK (with
// its AI redesigns and one booking email) and a free AI profile, through the gifted balances with source "founding",
// once per account. New places get it as the sign-in completes; members already in get it from a one-time pass
// (POST /ops/founding-backfill, or Code invoking the function directly). A bell notice says so, and Mix shows one card
// until the AI EPK is built or the card is closed. Public words, no number and no price: "Founding members get a free AI
// EPK and AI profile. Sign up free." in it/fr/es/de.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

(async () => {
  const gift = await import("./infrastructure/auth-api/founding-gift.mjs");
  const { giftPlan } = await import("./infrastructure/auth-api/ops.mjs");
  const { giftNotice, GIFT_NOTICE_PRODUCTS } = await import("./infrastructure/auth-api/gift-notice.mjs");
  const { createFoundingGift, foundingTransaction, FOUNDING_GIFTS, FOUNDING_SOURCE, foundingTourId, foundingNoticeId, isFoundingInvoke } = gift;

  // The products are giftable, and the notice product is known to the bell.
  for (const [product, quantity] of FOUNDING_GIFTS) assert.ok(giftPlan(product, quantity), `${product} is giftable`);
  assert.deepEqual(FOUNDING_GIFTS.map(([product]) => product), ["aiEpk", "aiProfile"], "an AI EPK and an AI profile");
  assert.ok(GIFT_NOTICE_PRODUCTS.includes("founding"), "the bell knows the founding notice");
  const notice = giftNotice({ tableName: "N", email: "a@b.test", product: "founding", quantity: 1, requestId: foundingNoticeId("11111111-1111-4111-8111-111111111111"), at: "2026-12-18T00:00:00.000Z" });
  assert.ok(notice, "the founding notice can be written");
  assert.equal(notice.Item.eventId.S, "gift#founding-11111111-1111-4111-8111-111111111111", "one notice per account");

  // Only a direct invoke runs the pass; a web request never does.
  assert.equal(isFoundingInvoke({ source: "danzstak.founding-backfill" }), true);
  assert.equal(isFoundingInvoke({ source: "danzstak.founding-backfill", requestContext: { http: { method: "POST" } } }), false, "a web request can't start the pass");
  assert.equal(isFoundingInvoke({ source: "aws.events" }), false);
  assert.equal(isFoundingInvoke(undefined), false);

  // One transaction: the marker (only if new), the balances, the notice, the admin-log line (only if new).
  const plans = FOUNDING_GIFTS.map(([p, q]) => giftPlan(p, q));
  const items = foundingTransaction({ tableName: "T", accountId: "11111111-1111-4111-8111-111111111111", plans, creditItems: (id, plan) => [{ Update: { product: plan.product } }], notice, via: "signup", by: "signup", at: "2026-12-18T00:00:00.000Z" });
  assert.equal(items.length, 5, "marker, two balances, the notice, the log line");
  assert.equal(items[0].Put.ConditionExpression, "attribute_not_exists(tourId)", "the marker is only written once");
  assert.equal(items[0].Put.Item.userId.S, "founding");
  assert.equal(items[0].Put.Item.tourId.S, foundingTourId("11111111-1111-4111-8111-111111111111"));
  assert.equal(items[0].Put.Item.source.S, FOUNDING_SOURCE);
  assert.deepEqual(items[0].Put.Item.products.SS, ["aiEpk", "aiProfile"]);
  assert.equal(items[3].Put, notice, "the notice is in the same transaction");
  assert.equal(items[4].Put.Item.userId.S, "ops-log");
  assert.equal(items[4].Put.Item.action.S, "founding_gift");
  assert.equal(items[4].Put.ConditionExpression, "attribute_not_exists(tourId)");
  assert.ok(!JSON.stringify(items[4]).includes("@"), "the log line holds no address");

  // A fake store: the transaction fails like DynamoDB when the marker exists.
  function fakeStore() {
    const markers = new Map(), calls = [];
    return {
      markers, calls,
      async transact(list) {
        calls.push(list);
        const key = list[0].Put.Item.tourId.S;
        if (markers.has(key)) { const error = new Error("Transaction cancelled, please refer cancellation reasons for specific reasons [ConditionalCheckFailed, None, None, None, ConditionalCheckFailed]"); error.name = "TransactionCanceledException"; error.CancellationReasons = [{ Code: "ConditionalCheckFailed" }, { Code: "None" }, { Code: "None" }, { Code: "None" }, { Code: "ConditionalCheckFailed" }]; throw error; }
        markers.set(key, { closedAt: "" });
      }
    };
  }
  const ids = n => Array.from({ length: n }, (_, i) => `${String(i).padStart(8, "0")}-1111-4111-8111-111111111111`);
  const make = (store, extra = {}) => createFoundingGift({
    tableName: "T", giftPlan, creditItems: (id, plan) => [{ Update: { product: plan.product } }], transact: store.transact,
    givenIds: async () => new Set([...store.markers.keys()].map(key => key.slice("founding#".length))), ...extra
  });

  // Sign-up: only a new place under the limit gives.
  {
    const store = fakeStore(), g = make(store), [a, b] = ids(2);
    assert.equal(await g.onSignup(a, { ok: true, existing: false }), "given", "a new place gets the gift");
    assert.equal(await g.onSignup(a, { ok: true, existing: false }), "already", "a second try gives nothing");
    assert.equal(await g.onSignup(b, { ok: true, existing: true }), "none", "a second sign-in gives nothing");
    assert.equal(await g.onSignup(b, { ok: true, existing: false, pass: true }), "none", "a place past the limit (waitlist pass) gets nothing");
    assert.equal(await g.onSignup(b, { ok: true, existing: false, unchecked: true }), "none", "an unchecked place gets nothing");
    assert.equal(await g.onSignup(b, { ok: true, existing: false, gift: false }), "none", "once the owner takes the gift off: in, no gift");
    assert.equal(await g.onSignup(b, { ok: false }), "none", "a refused sign-up gets nothing");
    assert.equal(await g.onSignup(b, null), "none");
    assert.equal(store.calls.length, 2, "only the two tries for the new place wrote");
    const broken = make({ ...fakeStore(), transact: async () => { const e = new Error("x"); e.name = "ProvisionedThroughputExceededException"; throw e; } }, { log: () => {} });
    assert.equal(await broken.onSignup(b, { ok: true, existing: false }), "failed", "a failed write never stops the sign-in");
    await assert.rejects(g.give("not-an-id", { via: "signup" }), /Bad founding gift/);
    await assert.rejects(g.give(a, { via: "elsewhere" }), /Bad founding gift/);
  }

  // A transaction stopped by something other than "already given" is not counted as given.
  {
    const store = fakeStore();
    const g = make({ ...store, transact: async () => { const e = new Error("x"); e.name = "TransactionCanceledException"; e.CancellationReasons = [{ Code: "None" }, { Code: "TransactionConflict" }]; throw e; } });
    await assert.rejects(g.give(ids(1)[0], { via: "backfill", by: "code" }), /x/, "a conflict is an error, not 'already'");
  }

  // The pass: every active account once; pass places and inactive accounts are left out; safe to run twice.
  {
    const store = fakeStore(), list = ids(9), logs = [];
    const accounts = [...list.map((id, i) => ({ id, active: i !== 8 })), { id: "bad", active: true }];
    const passes = new Set([list[7]]);
    const g = make(store, { listAccounts: async () => accounts, passSeat: async id => passes.has(id), log: (...line) => logs.push(line.join(" ")) });
    await g.onSignup(list[0], { ok: true, existing: false });
    const first = await g.backfill({ by: "owner" });
    assert.deepEqual(first, { accounts: 8, given: 6, already: 1, skippedPass: 1, failed: 0, left: 0, done: true });
    const second = await g.backfill({ by: "owner" });
    assert.deepEqual(second, { accounts: 8, given: 0, already: 7, skippedPass: 1, failed: 0, left: 0, done: true }, "a second run gives nothing");
    assert.equal(store.markers.size, 7);
    assert.ok(!store.markers.has(foundingTourId(list[7])), "the pass place got nothing");
    assert.ok(!store.markers.has(foundingTourId(list[8])), "the inactive account got nothing");
    assert.ok(logs.every(line => !/@/.test(line)), "the log keeps counts only");
  }

  // The pass stops at its deadline and says how many are left.
  {
    const store = fakeStore(), list = ids(12);
    let clock = 0;
    const g = make(store, { listAccounts: async () => list.map(id => ({ id, active: true })), now: () => clock, transact: async items => { clock += 10; return store.transact(items); } });
    const counts = await g.backfill({ deadline: 25 });
    assert.equal(counts.done, false);
    assert.ok(counts.left > 0 && counts.given + counts.left === 12, `stopped with some left (${JSON.stringify(counts)})`);
    clock = 0;
    const rest = await g.backfill({ deadline: Infinity });
    assert.equal(rest.given, counts.left, "the next run gives the rest");
    assert.equal(rest.done, true);
  }

  // One failed account doesn't stop the pass, and the pass says it isn't done.
  {
    const store = fakeStore(), list = ids(3);
    const g = make(store, { listAccounts: async () => list.map(id => ({ id, active: true })), log: () => {}, transact: async items => { if (items[0].Put.Item.accountId.S === list[1]) throw new Error("boom"); return store.transact(items); } });
    const counts = await g.backfill();
    assert.equal(counts.given, 2); assert.equal(counts.failed, 1); assert.equal(counts.done, false);
  }

  // GET and POST /founding: the Mix card.
  {
    const me = "11111111-1111-4111-8111-111111111111", origin = "https://danzstak.com";
    let marker = { closedAt: "" }, builds = 1, closed = 0, session = { userId: me };
    const g = createFoundingGift({
      tableName: "T", giftPlan, creditItems: () => [], transact: async () => {},
      authenticate: async () => session, getMarker: async () => marker, epkBuildsLeft: async () => builds,
      closeCard: async () => { closed += 1; marker = { closedAt: "now" }; }, corsHeaders: () => ({ "access-control-allow-origin": origin }), allowedOrigins: new Set([origin])
    });
    const call = (method, body, from = origin) => g.handle({ headers: { origin: from }, body: body === undefined ? undefined : JSON.stringify(body) }, method, "/founding");
    const json = response => JSON.parse(response.body);
    assert.equal(await g.handle({ headers: {} }, "GET", "/elsewhere"), null, "other paths pass through");
    assert.equal((await call("DELETE")).statusCode, 405);
    assert.deepEqual(json(await call("GET")), { gift: true, show: true }, "the card shows while the AI EPK is unbuilt");
    assert.equal((await call("GET")).headers["cache-control"], "no-store");
    builds = 0;
    assert.deepEqual(json(await call("GET")), { gift: true, show: false }, "built: the card goes");
    builds = 1;
    assert.equal((await call("POST", { close: true }, "https://evil.example")).statusCode, 403, "closing only from DanzStak");
    assert.equal((await call("POST", { close: "yes" })).statusCode, 400);
    assert.equal((await g.handle({ headers: { origin }, body: "{" }, "POST", "/founding")).statusCode, 400);
    assert.deepEqual(json(await call("POST", { close: true })), { gift: true, show: false });
    assert.equal(closed, 1);
    await call("POST", { close: true });
    assert.equal(closed, 1, "closing twice writes once");
    assert.deepEqual(json(await call("GET")), { gift: true, show: false }, "closed on every device");
    marker = null;
    assert.deepEqual(json(await call("GET")), { gift: false, show: false }, "no gift, no card");
    session = null;
    assert.equal((await call("GET")).statusCode, 401, "signed out");
    session = { userId: me };
    const failing = createFoundingGift({ tableName: "T", giftPlan, creditItems: () => [], transact: async () => {}, authenticate: async () => session, getMarker: async () => { throw new Error("down"); }, log: () => {} });
    assert.equal((await failing.handle({ headers: {} }, "GET", "/founding")).statusCode, 503);
  }

  // A place given past the limit by a waitlist pass is saved as such, so the pass can leave it out.
  const cap = read("infrastructure/auth-api/signup-cap.mjs");
  assert.match(cap, /export (const|function) seatId/, "the place id is shared");
  assert.match(cap, /\.\.\.\(pass \? \{ via: "pass" \} : \{\}\)/, "a pass place is marked");

  // Wiring.
  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /await foundingGift\.onSignup\(user\.sub, seat\);/, "the sign-in gives it");
  const onSignupAt = index.indexOf("await foundingGift.onSignup(user.sub, seat);"), seatAt = index.lastIndexOf("const seat = await signupCap.claim(", onSignupAt);
  assert.ok(seatAt > 0 && onSignupAt - seatAt < 800, "right after the place is claimed");
  assert.ok(index.indexOf("if (!seat.ok)", seatAt) < onSignupAt, "after a refused place has already left");
  assert.match(index, /export const handler = async event => isPublicityInvoke\(event\) \? await publicity\.invoke\(event\) : isFoundingInvoke\(event\) \? await foundingGift\.backfill\(/, "a direct invoke runs the pass");
  assert.match(index, /if \(path === "\/founding"\) \{ const foundingResponse = await foundingGift\.handle\(event, method, path\);/, "GET and POST /founding");
  assert.match(index, /foundingBackfill: \(\{ by \}\) => foundingGift\.backfill\(\{ by, deadline: Date\.now\(\) \+ \d+ \}\)/, "the owner's button runs the pass");
  assert.match(index, /product: FOUNDING_NOTICE_PRODUCT, quantity: 1, requestId: foundingNoticeId\(accountId\)/, "one bell notice per account");
  assert.match(index, /\["CONFIRMED", "EXTERNAL_PROVIDER"\]\.includes\(user\.UserStatus\)/, "only finished sign-ups");
  const ops = read("infrastructure/auth-api/ops.mjs");
  assert.match(ops, /"\/ops\/founding-backfill"\]\);\n\s*const POSTS = new Set\(\[[^\]]*"\/ops\/founding-backfill"\]\)/, "an owner POST");
  assert.ok(ops.indexOf('if (path === "/ops/founding-backfill")') > 0, "the pass is an owner POST");
  assert.equal(ops.includes("RECENT_SIGN_IN_SECONDS"), false, "Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again");
  const deploy = read("aws-deploy-auth-api.ps1");
  for (const route of ["POST /ops/founding-backfill", "GET /founding", "POST /founding"]) assert.ok(deploy.includes(`"${route}"`), `${route} is deployed`);
  assert.match(read("scripts/deploy-smoke.cjs"), /\["Founding gift", "\/founding"\]/, "the smoke check reaches it");

  // Words: no number, no price; every language.
  const line = "Founding members get a free AI EPK and AI profile. Sign up free.";
  const home = read("assets/home.js");
  assert.ok(home.includes(`say("${line}")`), "the landing page line");
  assert.ok(!/Places are still open|Last place left/.test(home), "the old places line is gone");
  for (const file of ["assets/uk.js", "assets/eu.js", "assets/christmas.js"]) {
    const page = read(file);
    assert.ok(page.includes(`"${line}"`), `${file} says it`);
    assert.ok(!/\blast:/.test(page), `${file}: no "last place" line`);
  }
  const i18n = read("assets/i18n.js");
  const table = (keysName, valuesName) => {
    const keys = i18n.match(new RegExp(`const ${keysName}=(\\[[^;]+\\]);`))?.[1];
    const values = i18n.match(new RegExp(`const ${valuesName}=(\\{[\\s\\S]*?\\n \\});\\n for\\(const \\[language,values\\] of Object\\.entries\\(${valuesName}\\)\\)`))?.[1];
    assert.ok(keys && values, `${valuesName} is in i18n.js`);
    const box = vm.createContext({ result: null });
    vm.runInContext(`result={keys:${keys},values:${values}}`, box);
    return JSON.parse(JSON.stringify(box.result));
  };
  const words = table("foundingKeys", "founding");
  assert.deepEqual(words.keys, [line, "A gift for you", "Happy New Year!", "A free AI EPK and AI profile are waiting for you.", "Build my AI EPK", "Close the founding member gift"]);
  for (const lang of ["it", "fr", "es", "de"]) {
    const values = words.values[lang];
    assert.equal(values?.length, words.keys.length, `every founding word in ${lang}`);
    values.forEach((value, index) => { assert.ok(value && value !== words.keys[index], `${lang}: "${words.keys[index]}" is translated`); });
    assert.ok(!/\d|€|\$|£/.test(values[0]), `${lang}: no number and no price in "${values[0]}"`);
    assert.match(values[0], /\.$/, `${lang}: the landing line is a full sentence`);
  }
  assert.ok(!/\d|€|\$|£/.test(line), "no number and no price");
  const notices = table("giftNoticeKeys", "giftNotices");
  const at = notices.keys.indexOf("Founding member gift: a free AI EPK and AI profile");
  assert.ok(at >= 0, "the bell words are in the translation list");
  for (const lang of ["it", "fr", "es", "de"]) assert.ok(notices.values[lang]?.[at] && !/\{count\}/.test(notices.values[lang][at]), `${lang}: the bell words`);
  const feed = read("assets/feed-enhancements.js");
  assert.match(feed, /founding: "Founding member gift: a free AI EPK and AI profile"/, "the bell words");
  assert.match(feed, /signalSends: "signal\.html#distribution", founding: "epk\.html"/, "the bell opens the EPK builder");

  // The Mix card.
  const card = read("assets/founding-card.js");
  assert.ok(!/innerHTML/.test(card), "the card builds its own nodes");
  assert.match(card, /\/founding/, "it asks the server");
  assert.match(card, /credentials: "include"/);
  assert.match(card, /close: true/, "closing tells the server");
  assert.match(card, /epk\.html/, "Build my AI EPK opens the builder");
  assert.match(read("feed.html"), /<script src="assets\/founding-card\.js\?v=\d+" defer><\/script>/, "Mix loads the card");
  assert.ok(read("service-worker.js").includes('"/assets/founding-card.js"'), "the card works offline like the rest of Mix");
  assert.match(read("assets/mix-slots.css"), /\.mix-founding__close\{[^}]*width:44px;height:44px/, "a 44px close button");

  // Help in every language.
  for (const lang of ["en", "it", "fr", "es"]) assert.match(read(`assets/help-content.${lang}.js`), /id: "founding"/, `Help: ${lang}`);

  // The admin log names it.
  const opsPage = read("assets/ops.js");
  assert.match(opsPage, /entry\.action === "founding_gift" \? t\("Founding member gift to \{name\}"/);
  assert.equal((opsPage.match(/"Founding member gift to \{name\}":/g) || []).length, 3, "the admin log line in it/fr/es");

  console.log("Founding gift: ok (once per account at sign-up and by the pass, pass places and inactive accounts left out, the Mix card, words in every language, no number).");
})().catch(error => { console.error(error); process.exitCode = 1; });
