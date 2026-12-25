"use strict";
// Owner admin (owner 2026-12-06: "i should be able to give accounts credits for the products", "to give minutes of
// translation and other credits", "i should have a list of all members", "and able to send a user credits").
// - Only the danzstak-owner group can list members, look one up or give credits; nothing is read or written otherwise.
// - Give credits takes one known product, a whole number up to its limit and a reason; a request id gives once only.
// - Gifts go into gifted* fields that every product counts like a purchase, and that refunds never touch.
// - The member list carries name, @username and join date: no email or phone.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const origin = "https://danzstak.com", owner = "11111111-1111-4111-8111-111111111111", member = "22222222-2222-4222-8222-222222222222";
  const target = "33333333-3333-4333-8333-333333333333";
  const given = [], used = new Set();
  let reads = 0;
  const ops = O.createOps({
    authenticate: async event => event.who ? { userId: event.who, authenticatedAt: Math.floor(Date.now() / 1000) } : null, ownerSubs: async () => [owner],
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"),
    getDay: async () => null, addToDay: async () => {}, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    listMembers: async () => { reads += 1; return [{ userId: target, name: "Night Shift", handle: "nightshift", joined: "2026-12-01T10:00:00.000Z", email: "x@example.test", phone: "+15550000000" }, { userId: member, name: "Older", handle: "older", joined: "2026-11-01T10:00:00.000Z", codePending: true }, { userId: "not-an-id", name: "Bad" }]; },
    findAccount: async query => { reads += 1; return query === "@nightshift" || query === target ? { userId: target, name: "Night Shift", handle: "nightshift", joined: "2026-12-01T10:00:00.000Z" } : null; },
    accountExists: async id => id === target,
    balances: async () => ({ aiEpk: 1, aiProfile: 0, aiShop: 0, bookingEmails: 1, translationMinutes: 10 }),
    giveCredits: async gift => { reads += 1; if (used.has(gift.requestId)) throw Object.assign(new Error("x"), { name: "TransactionCanceledException" }); used.add(gift.requestId); given.push(gift); }
  });
  const call = (method, path, who, { body, q } = {}) => ops.handle({ who, headers: { origin }, body: body === undefined ? undefined : JSON.stringify(body), queryStringParameters: q === undefined ? {} : { q } }, method, path);
  const json = response => JSON.parse(response.body);
  const gift = extra => ({ accountId: target, product: "translationMinutes", quantity: 30, note: "Tester", requestId: crypto.randomUUID(), ...extra });

  // Gate first: nothing read or written for anyone but the owner.
  for (const [method, path, options] of [["GET", "/ops/members"], ["GET", "/ops/account", { q: "@nightshift" }], ["POST", "/ops/credits", { body: gift() }]]) {
    assert.equal((await call(method, path, null, options)).statusCode, 401, `${path}: signed out`);
    assert.equal((await call(method, path, member, options)).statusCode, 403, `${path}: a member`);
  }
  assert.equal(reads, 0, "nothing read or given for a non-owner");
  assert.equal((await call("GET", "/ops/credits", owner)).statusCode, 405, "giving is a POST");
  assert.equal((await call("POST", "/ops/members", owner)).statusCode, 405);

  // Members: newest first, only name, @username, joined; nothing private, no bad ids.
  let response = await call("GET", "/ops/members", owner);
  assert.equal(response.statusCode, 200);
  const list = json(response);
  assert.deepEqual(list.members.map(m => m.handle), ["nightshift", "older"], "newest first, bad ids dropped");
  assert.equal(list.total, 2);
  assert.deepEqual(list.members.map(m => m.codePending), [undefined, true], "a sign-up that never entered its email code is marked, nobody else is");
  assert.match(require("node:fs").readFileSync(`${__dirname}/infrastructure/auth-api/index.mjs`, "utf8"), /codePending: user\.UserStatus === "UNCONFIRMED"/);
  assert.ok(!/example\.test|\+1555|email|phone/.test(response.body), "no email or phone in the list");

  // Look one up.
  assert.equal((await call("GET", "/ops/account", owner, { q: "@" })).statusCode, 400);
  assert.equal((await call("GET", "/ops/account", owner, { q: "@nobody" })).statusCode, 404);
  response = await call("GET", "/ops/account", owner, { q: "@nightshift" });
  assert.equal(response.statusCode, 200);
  assert.equal(json(response).account.id, target);
  assert.equal(json(response).balances.translationMinutes, 10);
  assert.equal(json(response).products.aiProfile.max, 1);

  // Give credits: product, amount, reason, a real account, once.
  for (const [bad, why] of [[{ product: "free-money" }, "unknown product"], [{ quantity: 0 }, "zero"], [{ quantity: 601 }, "over the limit"], [{ quantity: 2.5 }, "not whole"], [{ product: "aiProfile", quantity: 2 }, "AI profile is one"], [{ note: "  " }, "no reason"], [{ accountId: "x" }, "bad id"], [{ requestId: "x" }, "bad request id"]]) {
    assert.equal((await call("POST", "/ops/credits", owner, { body: gift(bad) })).statusCode, 400, why);
  }
  assert.equal((await call("POST", "/ops/credits", owner, { body: gift({ accountId: member }) })).statusCode, 404, "an account that doesn't exist");
  assert.equal(given.length, 0);
  const once = gift({ note: "Tester\u0000 from Italy" });
  response = await call("POST", "/ops/credits", owner, { body: once });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(json(response).given, { product: "translationMinutes", quantity: 30 });
  assert.equal(given[0].by, owner, "the log says who gave it");
  assert.equal(given[0].note, "Tester  from Italy", "control characters never stored");
  assert.equal((await call("POST", "/ops/credits", owner, { body: once })).statusCode, 409, "a double tap gives once");
  assert.equal(given.length, 1);

  // What each product adds: the same balances a purchase uses, in gifted* fields.
  const plan = (product, q) => O.giftPlan(product, q).updates;
  assert.deepEqual(plan("aiEpk", 2), [{ slot: "AI_EPK#CREDITS", add: { builds: 2, giftedBuilds: 2 } }, { slot: O.BOOKING_CREDITS_SLOT, add: { credits: 2, giftedCredits: 2 } }], "an AI EPK comes with its redesigns and 1 booking email, like a bought one");
  assert.deepEqual(plan("translationMinutes", 30), [{ partition: "call-translate#", slot: "trial", add: { giftedMinutes: 30 } }]);
  assert.deepEqual(plan("signalSends", 3), [{ slot: "SIGNAL_DIST#CREDITS", add: { sends: 3, gifted: 3 } }], "press release sends (owner 11 Dec) wait on the account for distribution");
  assert.equal(O.giftPlan("signalSends", 16), null, "15 sends at most in one gift");
  const indexSource = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(indexSource, /signalSends: Math\.max\(0, opsNum\(sends, "sends"\) - opsNum\(sends, "used"\)\)/, "Admin shows the sends left");
  const notice = await import("./infrastructure/auth-api/gift-notice.mjs");
  assert.ok(notice.GIFT_NOTICE_PRODUCTS.includes("signalSends"), "a gift of sends puts a notice in the member's bell");
  const feed = fs.readFileSync("assets/feed-enhancements.js", "utf8");
  assert.ok(feed.includes('signalSends: "Gift from {name}: press release sends × {count}"') && feed.includes('signalSends: "signal.html#distribution"'), "the notice says what it is and opens The Signal's distribution");
  assert.deepEqual(plan("bookingEmails", 5), [{ slot: O.BOOKING_CREDITS_SLOT, add: { credits: 5, giftedCredits: 5 } }]);
  assert.equal(O.giftPlan("bookingEmails", 5).ledger, true, "booking emails show in the member's credit history");
  for (const spec of Object.values(O.GIFT_PRODUCTS)) for (const update of spec.updates(1)) for (const field of Object.keys(update.add)) assert.ok(!/^purchased|refunded/.test(field), `a gift never touches ${field}`);
  const billing = fs.readFileSync("infrastructure/auth-api/tour-manager-billing.mjs", "utf8");
  assert.ok(billing.includes(`const CREDIT_KEY = "${O.BOOKING_CREDITS_SLOT}"`), "the booking credits slot is the billing one");

  // Every product counts a gift like a purchase.
  const src = file => fs.readFileSync(`infrastructure/auth-api/${file}`, "utf8");
  assert.match(src("ai-profile.mjs"), /const owned = item => Number\(item\?\.purchased\?\.N \|\| 0\) \+ Number\(item\?\.gifted\?\.N \|\| 0\)/);
  assert.match(src("ai-shop.mjs"), /n\(item, "purchased"\) \+ n\(item, "gifted"\)/);
  assert.match(src("ai-epk.mjs"), /n\("purchasedBuilds"\) - n\("refundedBuilds"\) \+ n\("giftedBuilds"\) > 0/, "an owned AI EPK (and so its redesigns) counts gifted builds");
  assert.match(src("ai-epk.mjs"), /owned: ownsAiEpk\(creditItem\)/);
  assert.match(src("index.mjs"), /purchasedBuilds\?\.N \|\| 0\) \+ Number\(aiCredits\?\.Item\?\.giftedBuilds/, "an EPK saved by a gifted build is marked AI-built");

  // Translation minutes: 10 free plus whatever was given.
  const T = await import("./infrastructure/auth-api/call-translate.mjs");
  const trial = { minutes: { N: "10" }, giftedMinutes: { N: "30" } };
  class GetItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const translate = T.createCallTranslate({
    db: { async send(command) { if (command instanceof GetItemCommand) return { Item: command.input.Key.tourId.S === T.TRANSLATE_TRIAL_SLOT ? trial : {} }; return {}; } },
    commands: { GetItemCommand, UpdateItemCommand }, tableName: "t", authenticate: async () => target, corsHeaders: () => ({}), originAllowed: () => true,
    credentials: () => ({ accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret", sessionToken: "" }), translate: async ({ text }) => text
  });
  const info = JSON.parse((await translate.handle({ headers: { origin } }, "GET", "/call-translate")).body);
  assert.equal(info.minutesLeft, 30, "10 free used, 30 given: 30 left");
  trial.giftedMinutes = { N: "0" };
  assert.equal(JSON.parse((await translate.handle({ headers: { origin } }, "GET", "/call-translate")).body).minutesLeft, 0, "without a gift the trial stays used up");

  // Wiring: routes in the deploy, permission only to read member names, the page.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.ok(deploy.includes('"GET /ops/members", "GET /ops/account", "POST /ops/credits"'));
  assert.match(deploy, /Sid = "MemberNames"\s+Effect = "Allow"\s+Action = @\("dynamodb:BatchGetItem", "dynamodb:GetItem"\)/);
  const page = fs.readFileSync("assets/ops.js", "utf8");
  for (const key of Object.keys(O.GIFT_PRODUCTS)) assert.match(page, new RegExp(`"${key}"`), `the page offers ${key}`);
  console.log("PASS test-ops-credits");
})().catch(error => { console.error(error); process.exit(1); });
