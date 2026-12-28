"use strict";
// The owner's lockdown switch (lockdown.mjs, Admin → Watch). Owner 27 Dec 2026: an owner-only card; each lock needs a
// fresh sign-in and a second tap; every lock and unlock is logged; nothing is deleted; the owner can never be locked out.
// Levels: 0 open, 2 sign-ups, uploads and outgoing mail closed, 3 read only. Sign everyone out is an action.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\r\n/g, "\n");

(async () => {
  const L = await import("./infrastructure/auth-api/lockdown.mjs");

  // ---- 1. Which routes each level closes ----
  const at = (level, method, route) => L.lockdownBlocks(level, method, route);
  for (const [method, route] of [["GET", "/auth/signup"], ["POST", "/secure-posts"], ["POST", "/sigmund/upload"], ["DELETE", "/secure-posts/x"]]) assert.equal(at(0, method, route), "", `level 0 closes nothing: ${method} ${route}`);
  assert.equal(at(2, "GET", "/auth/signup"), "signup");
  assert.equal(at(2, "POST", "/waitlist"), "signup");
  for (const route of ["/sigmund/upload", "/profile-video", "/albums", "/albums/abc/photos", "/groups/abc/cover", "/epk/import", "/media/upload-url", "/marketplace/events/abc/art"]) assert.equal(at(2, "POST", route), "upload", `level 2 closes uploads: ${route}`);
  for (const [method, route] of [["POST", "/secure-posts"], ["POST", "/comments"], ["GET", "/albums"], ["GET", "/media/abc"], ["POST", "/sigmund/chat"]]) assert.equal(at(2, method, route), "", `level 2 leaves the rest open: ${method} ${route}`);
  for (const [method, route] of [["POST", "/secure-posts"], ["PATCH", "/reviews/x"], ["PUT", "/marketplace/shop"], ["DELETE", "/secure-posts/x"], ["POST", "/sigmund/chat"]]) assert.equal(at(3, method, route), "readonly", `level 3 refuses every change: ${method} ${route}`);
  for (const [method, route] of [["GET", "/secure-posts"], ["GET", "/auth/session"], ["OPTIONS", "/secure-posts"]]) assert.equal(at(3, method, route), "", `level 3 still reads: ${method} ${route}`);
  // Never closed, at any level: signing in and out, Admin, and Stripe's signed payment messages.
  for (const level of [2, 3]) for (const [method, route] of [["GET", "/auth/login"], ["GET", "/auth/callback"], ["POST", "/auth/logout"], ["GET", "/auth/reauth"], ["POST", "/ops/lockdown"], ["POST", "/ops/action"], ["POST", "/marketplace/stripe/webhook"], ["POST", "/tour-manager/stripe/webhook"]]) assert.equal(at(level, method, route), "", `always open at ${level}: ${method} ${route}`);
  assert.equal(at(3, "GET", "/auth/signup"), "signup", "level 3 also closes sign-ups");

  // ---- 2. The gate: owners pass, everyone else gets a 503 in their language; the level is cached ----
  let stored = null, reads = 0, now = 1_800_000_000_000;
  const owners = new Set(["owner-1"]), sessions = new Map();
  const saved = [], signOuts = [];
  let code = null; const codes = [];
  const lock = L.createLockdown({
    readSetting: async () => { reads += 1; return stored; },
    saveLevel: async entry => { saved.push(entry); stored = { level: entry.level, at: entry.at, by: entry.by }; },
    signOutAll: async entry => { signOuts.push(entry); return { devices: 7, more: false }; },
    readCode: async () => code,
    saveCode: async entry => { codes.push(entry); code = { hash: entry.hash, salt: entry.salt, wrong: 0, waitUntil: 0 }; },
    saveWrong: async entry => { code = { ...code, ...entry }; },
    authenticate: async event => sessions.get(event.headers?.cookie) || null,
    isOwner: async userId => owners.has(userId),
    language: event => event.headers?.["accept-language"] || "en",
    clock: () => now, cacheMs: 10000
  });
  const event = (cookie, extra = {}) => ({ headers: { cookie, ...extra } });
  assert.equal(await lock.lockdownLevel(), 0, "no record: open");
  stored = { level: 2 };
  assert.equal(await lock.lockdownLevel(), 0, "cached for a few seconds");
  now += 10001;
  assert.equal(await lock.lockdownLevel(), 2);
  assert.equal(await lock.mailClosed(), true, "level 2 stops outgoing mail");
  sessions.set("member", { userId: "member-1", authenticatedAt: now / 1000 }); sessions.set("owner", { userId: "owner-1", authenticatedAt: now / 1000, sessionHash: "a".repeat(64) });
  const refused = await lock.gate(event("member", { "accept-language": "it-IT" }), "POST", "/sigmund/upload");
  assert.equal(refused.statusCode, 503);
  assert.deepEqual(JSON.parse(refused.body), { error: L.LOCKDOWN_WORDS.it, code: "LOCKDOWN" });
  assert.equal(await lock.gate(event("owner"), "POST", "/sigmund/upload"), null, "the owner is never locked out");
  assert.equal(await lock.gate(event("member"), "POST", "/secure-posts"), null, "level 2 lets text posts through");
  assert.equal((await lock.gate(event(""), "GET", "/auth/signup")).statusCode, 503, "sign-ups closed for the signed out");
  // A record that can't be read keeps the last level known.
  const broken = L.createLockdown({ readSetting: async () => { throw Object.assign(new Error("x"), { name: "ThrottlingException" }); }, saveLevel: async () => {}, signOutAll: async () => ({}), authenticate: async () => null, isOwner: async () => false, clock: () => now });
  assert.equal(await broken.lockdownLevel(), 0, "never read: open");
  for (const language of ["en", "it", "fr", "es", "de", "pt"]) assert.ok(L.LOCKDOWN_WORDS[language], `words in ${language}`);

  // ---- 3. The Admin route: owner only, a reason, the second tap, a fresh sign-in; then saved and logged ----
  const post = (cookie, body) => lock.handle({ headers: { cookie }, body: JSON.stringify(body) }, "POST", "/ops/lockdown");
  const answer = async promise => { const reply = await promise; return [reply.statusCode, JSON.parse(reply.body)]; };
  assert.equal(await lock.handle(event("owner"), "GET", "/ops/other"), null, "only its own route");
  assert.deepEqual(await answer(lock.handle(event(""), "GET", "/ops/lockdown")), [401, { error: "Sign in to see this page." }]);
  assert.deepEqual(await answer(lock.handle(event("member"), "GET", "/ops/lockdown")), [404, { error: "Not found." }], "a member doesn't learn it exists");
  assert.deepEqual((await answer(lock.handle(event("owner"), "GET", "/ops/lockdown")))[1], { level: 2, at: "", by: "", hasCode: false });
  // The lockdown code (owner 27 Dec 2026, "i should have a code for lockdown"): chosen once, then asked for every time.
  const go = { action: "set", level: 3, requestId: "req-lock-0001", reason: "drill", confirm: true, code: "night-owl-77" };
  assert.deepEqual(await answer(post("owner", go)), [409, { error: "Choose your lockdown code first." }], "no lock before a code is chosen");
  assert.deepEqual(await answer(post("owner", { action: "code", newCode: "short", requestId: "req-code-0001", reason: "other", confirm: true })), [400, { error: "Use 6 to 64 characters." }]);
  sessions.set("stale0", { userId: "owner-1", authenticatedAt: now / 1000 - 601 });
  assert.equal((await answer(post("stale0", { action: "code", newCode: "night-owl-77", requestId: "req-code-0002", reason: "other", confirm: true })))[0], 403, "choosing the code needs a fresh sign-in");
  assert.deepEqual(await answer(post("owner", { action: "code", newCode: "night-owl-77", requestId: "req-code-0003", reason: "other", confirm: true })), [200, { done: "code" }]);
  assert.equal(codes.length, 1); assert.equal(codes[0].changed, false);
  assert.ok(!JSON.stringify(codes).includes("night-owl-77"), "only a hash is kept, never the code");
  assert.equal((await answer(lock.handle(event("owner"), "GET", "/ops/lockdown")))[1].hasCode, true);
  assert.deepEqual(await answer(post("owner", { action: "code", newCode: "other-code-1", requestId: "req-code-0004", reason: "other", confirm: true, code: "guess-1" })), [403, { error: "That's not the lockdown code." }], "changing it needs the old one");
  assert.deepEqual(await answer(post("owner", { ...go, code: "" })), [403, { error: "That's not the lockdown code." }]);
  for (let index = 0; index < 3; index += 1) await post("owner", { ...go, code: `wrong-${index}` });
  assert.deepEqual(await answer(post("owner", go)), [429, { error: "Too many wrong codes. Try again in 15 minutes." }], "five wrong codes close it for 15 minutes, even to the right one");
  now += 15 * 60 * 1000 + 1;
  sessions.set("owner", { userId: "owner-1", authenticatedAt: now / 1000, sessionHash: "a".repeat(64) });
  assert.equal(code.wrong, 0, "the count starts again after the wait");
  assert.deepEqual(await answer(post("member", go)), [404, { error: "Not found." }]);
  assert.deepEqual(await answer(post("owner", { ...go, reason: "" })), [400, { error: "Pick a reason." }]);
  assert.deepEqual(await answer(post("owner", { ...go, confirm: undefined })), [400, { error: "Tap again to confirm." }], "the second tap");
  assert.deepEqual(await answer(post("owner", { ...go, level: 1 })), [400, { error: "Choose a level." }]);
  sessions.set("stale", { userId: "owner-1", authenticatedAt: now / 1000 - 601, sessionHash: "b".repeat(64) });
  const twiceCode0 = await L.makeCodeHash("night-owl-77");
  assert.deepEqual(await answer(post("stale", go)), [403, { error: "Sign in again to do this.", reauthenticationRequired: true }], "a fresh sign-in");
  assert.deepEqual(await answer(post("owner", go)), [200, { done: "set", level: 3, at: new Date(now).toISOString() }]);
  assert.deepEqual(saved.at(-1), { level: 3, at: new Date(now).toISOString(), by: "owner-1", requestId: "req-lock-0001", reason: "drill", note: "" });
  assert.equal(await lock.lockdownLevel(), 3, "takes effect at once in this function");
  assert.deepEqual(await answer(post("owner", { action: "signout", requestId: "req-out-00001", reason: "attack", confirm: true })), [403, { error: "That's not the lockdown code." }], "sign everyone out needs the code too");
  assert.deepEqual(await answer(post("owner", { action: "signout", requestId: "req-out-00002", reason: "attack", confirm: true, code: "night-owl-77" })), [200, { done: "signout", devices: 7, more: false }]);
  assert.equal(signOuts.at(-1).keepSession, "a".repeat(64), "the owner's own device stays signed in");
  // Lock now (owner 27 Dec 2026, "it would have to be fast if an intruder came in"): the code and two taps; no
  // reason and no fresh sign-in. It goes read only and signs everyone but the owners out, in one tap.
  const fast = { action: "lock", requestId: "req-fast-0001", confirm: true, code: "night-owl-77" };
  assert.deepEqual(await answer(post("stale", { ...fast, code: "wrong-one" })), [403, { error: "That's not the lockdown code." }], "Lock now still needs the code");
  assert.deepEqual(await answer(post("stale", { ...fast, confirm: undefined })), [400, { error: "Tap again to confirm." }], "and the second tap");
  const before = signOuts.length;
  assert.deepEqual(await answer(post("stale", fast)), [200, { done: "lock", level: 3, at: new Date(now).toISOString(), devices: 7, more: false }], "an old sign-in is enough to lock");
  assert.deepEqual(saved.at(-1), { level: 3, at: new Date(now).toISOString(), by: "owner-1", requestId: "req-fast-0001", reason: "attack", note: "" }, "logged as an attack");
  assert.equal(signOuts.length, before + 1); assert.equal(signOuts.at(-1).requestId, "req-fast-0001-out");
  assert.deepEqual(await answer(post("stale", { action: "set", level: 0, requestId: "req-open-0001", reason: "drill", confirm: true, code: "night-owl-77" })), [403, { error: "Sign in again to do this.", reauthenticationRequired: true }], "opening again needs a fresh sign-in");
  assert.deepEqual(await answer(post("owner", { action: "set", level: 0, requestId: "req-open-0002", confirm: true, code: "night-owl-77" })), [400, { error: "Pick a reason." }], "and a reason");
  // If the sign-out stops part way, the lock still holds and the card says to tap again.
  const halfway = L.createLockdown({ readSetting: async () => null, readCode: async () => twiceCode0, saveLevel: async () => {}, signOutAll: async () => { throw new Error("slow"); }, authenticate: async () => ({ userId: "owner-1", authenticatedAt: 0 }), isOwner: async () => true, corsHeaders: () => ({}), language: () => "en", clock: () => now, log: () => {} });
  const half = await answer(halfway.handle({ headers: {}, body: JSON.stringify(fast) }, "POST", "/ops/lockdown"));
  assert.equal(half[0], 200); assert.equal(half[1].more, true); assert.equal(await halfway.lockdownLevel(), 3);
  // A double tap with the same request id is refused by the log line's condition.
  const twiceCode = await L.makeCodeHash("night-owl-77");
  const twice = L.createLockdown({ readSetting: async () => null, readCode: async () => twiceCode, saveLevel: async () => { throw Object.assign(new Error("x"), { name: "TransactionCanceledException" }); }, signOutAll: async () => ({}), authenticate: async () => ({ userId: "owner-1", authenticatedAt: now / 1000 }), isOwner: async () => true, clock: () => now });
  assert.deepEqual(await answer(twice.handle({ headers: {}, body: JSON.stringify(go) }, "POST", "/ops/lockdown")), [409, { error: "Already done." }]);

  // ---- 4. Wired in the Auth API: first gate, mail client, store, log ----
  const api = read("infrastructure/auth-api/index.mjs");
  assert.match(api, /const locked = await lockdown\.gate\(event, method, path\);\n    if \(locked\) return locked;\n    \/\/ A paused account/, "the gate runs before the paused-account gate");
  assert.match(api, /if \(command instanceof SendEmailCommand && await lockdown\.mailClosed\(\)\) throw/, "every mail goes through the lock");
  assert.equal((api.match(/new SESv2Client\(/g) || []).length, 1, "one mail client in the Auth API");
  assert.doesNotMatch(api, /sesClient\.send\((?!command, options\))/, "nothing sends around the lock");
  assert.match(api, /sessionId: \{ S: "ops#lockdown" \}, type: \{ S: "ops_lockdown" \}, level:/);
  assert.match(api, /opsLogLine\(\{ action: "lockdown_set"/, "every lock and unlock is logged");
  assert.match(api, /opsLogLine\(\{ action: "lockdown_signout"/);
  assert.match(api, /if \(!\/\^\[a-f0-9-\]\{36\}\$\/\.test\(userId\) \|\| await ops\.isOwner\(userId\)\) continue;/, "owners stay signed in");
  assert.match(api, /if \(sessionHash === keepSession\) continue;/, "and the device asking");
  assert.match(api, /sessionId: \{ S: "ops#lockdown-code" \}, type: \{ S: "ops_lockdown_code" \}, hash: \{ S: hash \}, salt: \{ S: salt \}/, "the code record holds a hash and salt");
  assert.match(api, /opsLogLine\(\{ action: "lockdown_code", accountId: "", reason, note: changed \? "changed" : "chosen"/, "choosing or changing the code is logged, never the code");
  assert.match(api, /if \(path === "\/ops\/lockdown"\) \{ const lockdownResponse = await lockdown\.handle/);
  // Read only pauses the hourly jobs that pay sellers and delete accounts (owner 27 Dec 2026, "yes pause both").
  const hourlyBody = api.slice(api.indexOf("async function hourly()"), api.indexOf("\n}\n", api.indexOf("async function hourly()")));
  assert.match(hourlyBody, /const paused = lockLevel >= 3 \? \{ paused: "lockdown" \} : null;/, "read only pauses the hourly money and erase jobs");
  assert.match(hourlyBody, /const erase = paused \|\| await accountEraser\.eraseDue\(/, "the account eraser waits at read only");
  assert.match(hourlyBody, /if \(!paused\) \{\n    try \{ payouts = await shopRelease\.releaseDue\(/, "shop payouts wait at read only");
  assert.match(hourlyBody, /if \(!paused\) \{\n    try \{ ticketPayouts = await ticketRelease\.releaseDue\(/, "ticket payouts wait at read only");
  assert.ok(hourlyBody.indexOf("const paused") < hourlyBody.indexOf("signupTimeout.run"), "the sign-up timeout still runs");
  console.log("Lockdown: levels close the right routes, owners pass, fresh sign-in + second tap, logged, owners stay signed in.");
})().catch(error => { console.error(error); process.exit(1); });
