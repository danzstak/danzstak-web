"use strict";
// Admin actions (spec 49 part 2; owner 2026-12-06: "the admin panel should be able to restrict an account and reject a
// member").
// - Only the danzstak-owner group can pause, resume, sign out everywhere or read the log; nothing is written otherwise.
// - Each action needs a reason from the list and a sign-in in the last 15 minutes, and writes one admin-log line.
// - Remove erases the account now through Delete my account's eraser. The owner can't act on their own or another owner account.
// - A paused member can't post, message or sell, but can read, react, report, delete their own things and export.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const R = await import("./infrastructure/auth-api/account-restriction.mjs");
  const origin = "https://danzstak.com", owner = "11111111-1111-4111-8111-111111111111", owner2 = "44444444-4444-4444-8444-444444444444";
  const member = "22222222-2222-4222-8222-222222222222", target = "33333333-3333-4333-8333-333333333333";
  let clock = Date.parse("2026-12-06T20:00:00Z");
  const fresh = () => Math.floor(clock / 1000) - 60, stale = () => Math.floor(clock / 1000) - 16 * 60;
  const written = [], used = new Set(), paused = new Set(), removed = [];
  let writes = 0;
  const ops = O.createOps({
    authenticate: async event => event.who ? { userId: event.who, authenticatedAt: event.at ?? fresh() } : null, ownerSubs: async () => [owner, owner2],
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"), clock: () => clock,
    getDay: async () => null, addToDay: async () => {}, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    listMembers: async () => [{ userId: target, name: "Night Shift", handle: "nightshift", joined: "2026-12-01T10:00:00.000Z", email: "x@example.test" }, { userId: owner, name: "Owner", handle: "danzstak" }],
    accountExists: async id => id === target,
    restriction: async id => paused.has(id) ? { status: "paused", at: "2026-12-06T20:00:00.000Z" } : null,
    setRestriction: async entry => { writes += 1; if (used.has(entry.requestId)) throw Object.assign(new Error("x"), { name: "TransactionCanceledException" }); used.add(entry.requestId); written.push(entry); entry.paused ? paused.add(entry.accountId) : paused.delete(entry.accountId); },
    signOutEverywhere: async entry => { writes += 1; if (used.has(entry.requestId)) throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" }); used.add(entry.requestId); written.push(entry); return 3; },
    readLog: async () => [
      { action: "pause", accountId: target, by: owner, reason: "spam", createdAt: "2026-12-06T19:00:00.000Z" },
      { action: "give_credits", product: "aiEpk", quantity: 1, accountId: target, by: owner, note: "Tester", createdAt: "2026-12-06T19:30:00.000Z" },
      { action: "resume", accountId: target, by: owner, reason: "other", createdAt: "2026-12-05T19:00:00.000Z" }
    ],
    giveCredits: async () => { writes += 1; },
    removeAccount: async entry => { removed.push(entry); return { erased: true }; }
  });
  const call = (method, path, who, body, at) => ops.handle({ who, at, headers: { origin }, body: body === undefined ? undefined : JSON.stringify(body), queryStringParameters: {} }, method, path);
  const json = response => JSON.parse(response.body);
  const ask = extra => ({ accountId: target, action: "pause", reason: "spam", note: "Sold fake tickets", requestId: crypto.randomUUID(), ...extra });

  // The gate comes first.
  for (const [method, path, body] of [["POST", "/ops/action", ask()], ["GET", "/ops/log"]]) {
    assert.equal((await call(method, path, null, body)).statusCode, 401, `${path}: signed out`);
    assert.equal((await call(method, path, member, body)).statusCode, 403, `${path}: a member`);
  }
  assert.equal(writes, 0, "nothing written for a non-owner");
  assert.equal((await call("GET", "/ops/action", owner)).statusCode, 405);
  assert.equal((await call("POST", "/ops/log", owner)).statusCode, 405);

  // Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again. A bad request id still stops it.
  let response = await call("POST", "/ops/action", owner, { ...ask(), requestId: "x" }, stale());
  assert.notEqual(json(response).reauthenticationRequired, true, "an old sign-in isn't asked to sign in again");
  assert.notEqual(response.statusCode, 403);
  response = await call("POST", "/ops/credits", owner, { accountId: target, product: "aiEpk", quantity: 1, note: "x", requestId: "x" }, stale());
  assert.notEqual(json(response).reauthenticationRequired, true, "nor for credits");
  assert.equal(writes, 0);

  // Bad asks are refused before anything is written.
  for (const [bad, status, why] of [[{ action: "ban" }, 400, "unknown action"], [{ reason: "" }, 400, "no reason"], [{ reason: "because" }, 400, "a reason not on the list"], [{ accountId: "x" }, 400, "bad id"], [{ requestId: "x" }, 400, "bad request id"], [{ accountId: owner }, 400, "your own account"], [{ accountId: owner2 }, 400, "another owner"], [{ accountId: member }, 404, "an account that doesn't exist"]]) {
    assert.equal((await call("POST", "/ops/action", owner, ask(bad))).statusCode, status, why);
  }
  assert.equal(writes, 0);
  // Remove goes through the eraser, with who, why and the request id; never on an owner or the owner's own account.
  for (const accountId of [owner, owner2]) assert.equal((await call("POST", "/ops/action", owner, ask({ action: "remove", accountId }))).statusCode, 400);
  response = await call("POST", "/ops/action", owner, ask({ action: "remove", reason: "requested" }));
  assert.deepEqual([response.statusCode, json(response)], [200, { done: "remove", erased: true }]);
  assert.deepEqual([removed.length, removed[0].accountId, removed[0].reason, removed[0].by], [1, target, "requested", owner]);

  // Pause, once.
  const pause = ask({ note: "Sold fake\u0000 tickets" });
  response = await call("POST", "/ops/action", owner, pause);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(json(response), { done: "pause", paused: true });
  assert.equal(written.length, 1, "one log line per action");
  assert.deepEqual([written[0].by, written[0].reason, written[0].note, written[0].paused], [owner, "spam", "Sold fake  tickets", true], "who, why, the note without control characters");
  assert.equal((await call("POST", "/ops/action", owner, pause)).statusCode, 409, "a double tap acts once");
  assert.equal(written.length, 1);

  // Resume.
  response = await call("POST", "/ops/action", owner, ask({ action: "resume", reason: "other", note: "" }));
  assert.deepEqual(json(response), { done: "resume", paused: false });
  assert.equal(written[1].paused, false);

  // Sign out everywhere.
  response = await call("POST", "/ops/action", owner, ask({ action: "signout", reason: "requested" }));
  assert.deepEqual(json(response), { done: "signout", paused: false, devices: 3 });
  assert.equal(written.length, 3);

  // The log: newest first, names only (no email), who did it.
  response = await call("GET", "/ops/log", owner);
  const entries = json(response).entries;
  assert.deepEqual(entries.map(entry => entry.action), ["give_credits", "pause", "resume"]);
  assert.deepEqual(entries[1].account, { id: target, name: "Night Shift", handle: "nightshift" });
  assert.equal(entries[1].by, "Owner");
  assert.ok(!/example\.test|email/.test(response.body), "no email in the log");

  // What a paused member can and can't do.
  const blocked = [["POST", "/secure-posts"], ["PATCH", "/secure-posts/abc"], ["POST", "/comments"], ["PATCH", "/comments/abc"], ["POST", "/reviews"], ["POST", "/groups"], ["POST", "/albums/x/items"], ["POST", "/profile-video"],
    ["POST", "/tour-manager/emails/send"], ["POST", "/tour-manager/reply"], ["POST", "/epk/outreach-share"],
    ["POST", "/marketplace/products"], ["POST", "/marketplace/products/import"], ["PATCH", "/marketplace/products/p1"], ["PUT", "/marketplace/shop"], ["PUT", "/marketplace/store"], ["POST", "/marketplace/events"], ["POST", "/marketplace/events/e1/tiers"], ["POST", "/shop/ai/build"],
    // a Tribe @everyone broadcast and cover, rewriting a review, renaming an album.
    ["POST", "/groups/g1/everyone"], ["POST", "/groups/g1/cover"], ["PATCH", "/reviews/r1"], ["PATCH", "/albums/a1"]];
  for (const [method, path] of blocked) assert.ok(R.blockedWhenPaused(method, path), `paused: ${method} ${path} is refused`);
  assert.ok(R.blockedWhenPaused("PATCH", "/reviews/r1", { body: "New words for the review" }), "rewriting a review is posting");
  assert.ok(!R.blockedWhenPaused("PATCH", "/reviews/r1", { action: "remove_from_here", surface: "mix" }), "Remove from here only hides it, so it still works");
  assert.ok(R.blockedWhenPaused("PATCH", "/reviews/r1", { action: "remove_from_here", body: "x", nested: { action: "remove_from_here" } }) === false, "the top-level action decides, as updateReview reads it");
  const allowed = [["GET", "/secure-posts"], ["DELETE", "/secure-posts/abc"], ["DELETE", "/comments/abc"], ["POST", "/reactions"], ["POST", "/reports"], ["POST", "/auth/logout"], ["GET", "/marketplace/bazaar"], ["DELETE", "/marketplace/products/p1"], ["POST", "/support-tickets"], ["GET", "/epk"], ["POST", "/epk/outreach/abc"], ["GET", "/auth/session"], ["POST", "/marketplace/checkout"], ["POST", "/groups/membership"], ["GET", "/groups/g1/everyone"], ["DELETE", "/reviews/r1"]];
  for (const [method, path] of allowed) assert.ok(!R.blockedWhenPaused(method, path), `paused: ${method} ${path} still works`);
  for (const code of ["en", "it", "fr", "es"]) assert.ok(R.pausedWords(code).length > 40, `paused words in ${code}`);
  assert.equal(R.pausedWords("it-IT,it;q=0.9"), R.PAUSED_WORDS.it);
  assert.equal(R.pausedWords("de"), R.PAUSED_WORDS.en);
  assert.deepEqual(R.restrictionOf({ type: { S: "account_restriction" }, status: { S: "paused" }, at: { S: "t" }, reason: { S: "spam" } }), { status: "paused", at: "t", reason: "spam" });
  assert.equal(R.restrictionOf({ type: { S: "user_session" }, status: { S: "paused" } }), null, "only a restriction record counts");

  // Wiring in the Auth API: the check runs before any route, and only on the refused writes.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const gate = index.indexOf("if (blockedWhenPaused(method, path, method === \"PATCH\" ? parseJsonBody(event) : null))");
  assert.ok(gate > 0 && gate < index.indexOf('if (path?.startsWith("/tour-manager/") ||'), "the pause check comes before the routes");
  assert.match(index, /code: "ACCOUNT_PAUSED"/);
  assert.match(index, /paused: true, pausedMessage: pausedWords\(requestLanguage\(event\)\)/, "the member's session says they are paused, in their language");
  assert.match(index, /TransactItems: entry\.paused \? \[/, "pause writes the record, the paused list and the log line together");
  assert.match(index, /next === "ops" \? "\/ops\.html"/, "signing in again comes back to the admin page");

  // Call-signaling refuses SYNC messages, Dailies and friend requests from a paused account, with the same words and record.
  const signaling = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8");
  assert.match(signaling, /const pausedRoutes=new Set\(\['POST \/messages','POST \/stories','POST \/friends\/request','POST \/calls\/signal','POST \/plans','POST \/calls\/invites'\]\)/);
  assert.match(signaling, /Key:\{sessionId:\{S:'restrict#'\+user\.userId\}\}/);
  assert.match(signaling, /if\(heldWhenPaused\(key,event\)&&await accountPaused\(user\)\)return pausedReply\(event\);/, "deleting a message is never refused (test-sync-pause-gate.cjs runs the rule)");
  for (const [code, words] of Object.entries(R.PAUSED_WORDS)) assert.ok(signaling.includes(JSON.stringify(words).slice(1, -1)) || signaling.includes(words), `same ${code} words in call-signaling`);

  // Deploy: the routes and the small policy the transaction needs.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.ok(deploy.includes('"POST /ops/action", "GET /ops/log"'));
  assert.match(deploy, /DanzStakOpsActions/);
  assert.match(deploy, /Sid = "AdminActions"\s+Effect = "Allow"\s+Action = @\("dynamodb:TransactWriteItems"/);

  // The page and the member's line.
  const page = fs.readFileSync("assets/ops.js", "utf8");
  for (const reason of O.ACTION_REASONS) assert.match(page, new RegExp(`\\["${reason}", `), `the page offers the reason ${reason}`);
  assert.match(page, /auth\/reauth\?next=ops/);
  for (const file of ["feed", "profile", "messages", "store", "bazaar", "epk"]) assert.match(fs.readFileSync(`${file}.html`, "utf8"), /assets\/account-paused\.js/, `${file}.html shows the paused line`);
  console.log("PASS test-admin-actions");
})().catch(error => { console.error(error); process.exit(1); });
