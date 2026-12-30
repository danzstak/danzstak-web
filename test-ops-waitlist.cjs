"use strict";
// Waitlist (spec 49 part 4), server side only and dormant since 29 Dec 2026 (no site page uses it). Only the owner sees it, oldest first. Let in emails the person a sign-up link carrying a
// one-time pass that takes a place even when all 250 are taken; Remove takes them off. Both need a fresh sign-in and
// write one admin-log line (with the address masked).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const C = await import("./infrastructure/auth-api/signup-cap.mjs");
  const E = await import("./infrastructure/auth-api/member-emails.mjs");
  const origin = "https://danzstak.com", owner = "11111111-1111-4111-8111-111111111111", member = "22222222-2222-4222-8222-222222222222";
  const hash = text => crypto.createHash("sha256").update(text).digest("hex");
  const rows = [
    { id: hash("b"), email: "second@example.test", language: "it", createdAt: "2026-12-02T10:00:00.000Z" },
    { id: hash("a"), email: "first@example.test", language: "en", createdAt: "2026-12-01T10:00:00.000Z" },
    { id: hash("c"), email: "old@example.test", language: "fr", createdAt: "2026-11-30T10:00:00.000Z", letInAt: "2026-12-05T10:00:00.000Z" }
  ];
  const done = [];
  let reads = 0;
  const ops = O.createOps({
    authenticate: async event => event.who ? { userId: event.who, authenticatedAt: event.at ?? Math.floor(Date.now() / 1000) - 60 } : null, ownerSubs: async () => [owner],
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), sha256: hash,
    getDay: async () => null, addToDay: async () => {}, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    readWaitlist: async () => { reads += 1; return rows.map(row => ({ ...row })); },
    letIn: async entry => { done.push(entry); rows.find(row => row.id === entry.row.id).letInAt = entry.at; },
    removeFromWaitlist: async entry => { done.push(entry); rows.splice(rows.findIndex(row => row.id === entry.row.id), 1); }
  });
  const call = (method, who, body, at) => ops.handle({ who, at, headers: { origin }, body: body === undefined ? undefined : JSON.stringify(body), queryStringParameters: {} }, method, "/ops/waitlist");
  const json = response => JSON.parse(response.body);
  const ask = extra => ({ id: hash("a"), action: "letin", requestId: crypto.randomUUID(), ...extra });

  for (const method of ["GET", "POST"]) {
    assert.equal((await call(method, null, ask())).statusCode, 401);
    assert.equal((await call(method, member, ask())).statusCode, 403);
  }
  assert.equal(reads, 0, "nothing read for a non-owner");
  assert.equal((await call("DELETE", owner)).statusCode, 405);

  let data = json(await call("GET", owner));
  assert.deepEqual(data.waiting.map(row => row.email), ["first@example.test", "second@example.test"], "oldest first");
  assert.deepEqual(data.letIn.map(row => row.email), ["old@example.test"], "people already let in are listed apart");

  assert.notEqual(json(await call("POST", owner, ask({ requestId: "x" }), Math.floor(Date.now() / 1000) - 16 * 60)).reauthenticationRequired, true, "Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again");
  for (const [bad, status] of [[{ action: "invite" }, 400], [{ id: "x" }, 400], [{ requestId: "x" }, 400], [{ id: hash("zzz") }, 404], [{ id: hash("c") }, 409]]) assert.equal((await call("POST", owner, ask(bad))).statusCode, status, JSON.stringify(bad));
  assert.equal(done.length, 0);

  assert.deepEqual(json(await call("POST", owner, ask())), { done: "letin" });
  assert.deepEqual([done[0].action, done[0].by, done[0].note], ["waitlist_let_in", owner, "f•••@example.test"], "the log line masks the address");
  assert.deepEqual(json(await call("POST", owner, ask({ id: hash("b"), action: "remove" }))), { done: "remove" });
  data = json(await call("GET", owner));
  assert.equal(data.waiting.length, 0, "nobody left waiting");
  assert.equal(data.letIn.length, 2);

  // A pass gets its holder past a full house once; anyone else still meets "full".
  let taken = 250;
  const seats = new Map(), passes = new Set(["a".repeat(48)]);
  const cap = C.createSignupCap({
    sha256: hash, cap: 250, getItem: async id => id === C.SEAT_COUNTER_ID ? { count: taken, seededAt: "2026-11-29T00:00:00.000Z" } : seats.get(id) || null,
    putItem: async (id, fields) => { seats.set(id, fields); }, addOne: async (id, limit) => { if (taken >= limit) throw Object.assign(new Error("full"), { name: "ConditionalCheckFailedException" }); taken += 1; }, removeOne: async () => { taken -= 1; },
    listAccounts: async () => 250, accountCreatedAt: async () => "2026-12-06T00:00:00.000Z",
    usePass: async code => passes.delete(code)
  });
  assert.deepEqual(await cap.claim("stranger", ""), { ok: false }, "no pass: still full");
  assert.deepEqual(await cap.claim("stranger", "b".repeat(48)), { ok: false }, "a made-up pass: still full");
  assert.deepEqual(await cap.claim("friend", "a".repeat(48)), { ok: true, existing: false, pass: true }, "the pass lets them in");
  assert.equal(taken, 251, "and takes a place");
  assert.deepEqual(await cap.claim("friend2", "a".repeat(48)), { ok: false }, "a pass works once");

  for (const lang of ["en", "it", "fr", "es"]) {
    const mail = E.letInEmail(lang, "c".repeat(48));
    assert.ok(mail.text.includes(E.LET_IN_LINK + "c".repeat(48)) && /30/.test(mail.text), `let-in email in ${lang}`);
  }
  assert.equal(E.letInEmail("de").subject, E.letInEmail("en").subject);

  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /signupCap\.claim\(user\.sub, pending\.passCode\?\.S \|\| ""\)/, "the sign-in carries the pass to the place check");
  assert.match(index, /if \(mode === "signup" && validPassCode\(passCode\)\) pendingItem\.passCode = \{ S: passCode \};/, "Sign Up keeps the pass through the sign-in");
  assert.match(index, /const code = randomBytes\(24\)\.toString\("hex"\);/, "the pass is random, 48 hex characters");
  assert.ok(!/waitlistPassKey\(row\.email\)/.test(index), "a pass is never tied to a guessable address");
  const home = fs.readFileSync("assets/home.js", "utf8");
  // The site has no waitlist any more (owner 29 Dec 2026: "there should be no wait-list"; no limit since 26 Dec): Sign Up
  // is always open, so the landing page no longer carries a pass and Admin has no Waitlist tab. The server side stays dormant.
  assert.doesNotMatch(home, /searchParams\.set\("pass"|showWaitlist/, "no pass handling or waitlist on the landing page");
  const opsPage = fs.readFileSync("ops.html", "utf8"), opsScript = fs.readFileSync("assets/ops.js", "utf8");
  assert.doesNotMatch(opsPage, /opsTabWaitlist|opsWaitlist/, "no Waitlist tab in Admin");
  assert.doesNotMatch(opsScript, /\/ops\/waitlist|loadWaitlist/, "Admin never asks for the waitlist");
  assert.match(index, /ConditionExpression: "attribute_exists\(sessionId\) AND expiresAt > :now"/, "a pass is used once and only before it expires");
  assert.match(index, /expiresAt: \{ N: String\(now\(\) \+ 30 \* 86400\) \}/);
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"GET /ops/waitlist", "POST /ops/waitlist"'));
  console.log("PASS test-ops-waitlist");
})().catch(error => { console.error(error); process.exit(1); });
