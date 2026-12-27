"use strict";
// Gift codes (F24, spec 49 part 4; owner 2026-11-19: codes for AI EPK, AI Shop Manager, SYNC Translation and AI profile
// that he can hand out). Checks:
// - only the owner makes, lists or cancels codes (a member gets 403 before anything is read or written);
// - a batch is 1-25 codes of one product, 1-365 days (60 by default), each 16 characters (80 bits), shown once;
// - the list never carries a whole code, only its last four;
// - redeeming needs a signed-in member, gives exactly what the product gives, once; used, expired, cancelled and
//   made-up codes are refused; ten tries an hour; a code is never logged in full;
// - the payment boundary: gift entitlements only come from an owner-made, hashed, single-use code (and Give credits).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const G = await import("./infrastructure/auth-api/gift-codes.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const origin = "https://danzstak.com", owner = "11111111-1111-4111-8111-111111111111", member = "22222222-2222-4222-8222-222222222222", other = "33333333-3333-4333-8333-333333333333";
  let clock = Date.parse("2026-12-06T20:00:00Z");
  const hmac = code => crypto.createHmac("sha256", "test-pepper").update(`gift-code:${code}`).digest("hex");

  // ---- The code itself.
  assert.equal(G.CODE_ALPHABET.length, 32);
  assert.ok(G.CODE_LENGTH * Math.log2(G.CODE_ALPHABET.length) >= 80, "at least 80 bits");
  assert.ok(!/[ILOU]/.test(G.CODE_ALPHABET), "no letters people mix up");
  const seen = new Set();
  for (let index = 0; index < 2000; index += 1) {
    const code = G.makeCode(crypto.randomBytes);
    assert.match(code, /^[0-9A-HJKMNP-TV-Z]{16}$/);
    seen.add(code);
  }
  assert.equal(seen.size, 2000, "no repeats");
  const sample = G.makeCode(crypto.randomBytes);
  assert.match(G.formatCode(sample), /^.{4}-.{4}-.{4}-.{4}$/);
  assert.equal(G.normalizeCode(` ${G.formatCode(sample).toLowerCase()} `), sample, "case, spaces and dashes don't matter");
  assert.equal(G.normalizeCode("ABCD-EFGH-JKMN-PQRO"), "ABCDEFGHJKMNPQR0", "O reads as zero");
  assert.equal(G.normalizeCode("IIII-LLLL-1111-0000"), "1111111111110000", "I and L read as one");
  for (const bad of ["", "ABC", "ABCD-EFGH-JKMN-PQRU", "ABCD-EFGH-JKMN-PQRST", "ABCD EFGH JKMN PQ!S"]) assert.equal(G.normalizeCode(bad), "", `refused: ${bad}`);

  // ---- The owner's side: make, list, cancel.
  const table = new Map(), logs = [];
  let reads = 0, writes = 0;
  const ops = O.createOps({
    authenticate: async event => event.who ? { userId: event.who, authenticatedAt: event.at ?? Math.floor(clock / 1000) - 60 } : null, ownerSubs: async () => [owner],
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"), clock: () => clock,
    getDay: async () => null, addToDay: async () => {}, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    listMembers: async () => [{ userId: other, name: "Night Shift", handle: "nightshift", email: "x@example.test" }],
    async makeCodes({ kind, count, expiresAt, by, requestId, at }) {
      writes += 1;
      if (logs.some(line => line.requestId === requestId)) throw Object.assign(new Error("x"), { name: "TransactionCanceledException" });
      const codes = Array.from({ length: count }, () => G.makeCode(crypto.randomBytes));
      for (const code of codes) table.set(hmac(code), { id: hmac(code), kind, tail: G.codeTail(code), state: "unused", createdAt: at, expiresAt });
      logs.push({ action: "make_codes", requestId, by, kind, count });
      return codes.map(code => ({ id: hmac(code), code: G.formatCode(code), link: G.GIFT_LINK + G.formatCode(code) }));
    },
    listCodes: async () => { reads += 1; return [...table.values()].map(row => ({ ...row })); },
    async cancelCode({ id, by, requestId }) { writes += 1; const row = table.get(id); if (row.state !== "unused") throw Object.assign(new Error("x"), { name: "TransactionCanceledException" }); row.state = "cancelled"; logs.push({ action: "cancel_code", requestId, by }); }
  });
  const call = (method, who, body, at) => ops.handle({ who, at, headers: { origin }, body: body === undefined ? undefined : JSON.stringify(body), queryStringParameters: {} }, method, "/ops/codes");
  const json = response => JSON.parse(response.body);
  const make = extra => ({ action: "make", kind: "aiEpk", count: 3, requestId: crypto.randomUUID(), ...extra });

  for (const method of ["GET", "POST"]) {
    assert.equal((await call(method, null, make())).statusCode, 401);
    assert.equal((await call(method, member, make())).statusCode, 403);
  }
  assert.equal(reads + writes, 0, "nothing read or written for a non-owner");
  assert.equal((await call("DELETE", owner)).statusCode, 405);
  assert.notEqual(json(await call("POST", owner, { ...make(), requestId: "x" }, Math.floor(clock / 1000) - 16 * 60)).reauthenticationRequired, true, "Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again");
  for (const [bad, why] of [[{ kind: "freeMoney" }, "unknown product"], [{ count: 0 }, "none"], [{ count: 26 }, "over 25"], [{ count: 2.5 }, "not whole"], [{ days: 0 }, "no days"], [{ days: 366 }, "over a year"], [{ requestId: "x" }, "bad request id"], [{ action: "print" }, "unknown action"]]) {
    assert.equal((await call("POST", owner, make(bad))).statusCode, 400, why);
  }
  assert.equal(writes, 0);

  let response = await call("POST", owner, make({ count: 10 }));
  assert.equal(response.statusCode, 200);
  let data = json(response);
  assert.equal(data.made, 10);
  assert.equal(Date.parse(data.expiresAt) - clock, 60 * 86400000, "60 days by default");
  assert.ok(data.codes.every(item => /^.{4}-.{4}-.{4}-.{4}$/.test(item.code) && item.link === `https://danzstak.com/?gift=${item.code}`), "codes and their links come back once");
  const firstBatch = data.codes;
  const twice = make({ kind: "translation", count: 2, days: 7 });
  assert.equal((await call("POST", owner, twice)).statusCode, 200);
  assert.equal((await call("POST", owner, twice)).statusCode, 409, "a double tap makes one batch");

  response = await call("GET", owner);
  data = json(response);
  assert.equal(data.codes.length, 12);
  assert.equal(data.unused, 12);
  for (const item of firstBatch) assert.ok(!response.body.includes(item.code.replace(/-/g, "")) && !response.body.includes(item.code), "the list never shows a whole code");
  assert.ok(data.codes.every(item => item.tail.length === 4));
  assert.deepEqual(data.kinds, ["aiEpk", "aiShop", "translation", "aiProfile", "sigmund"]);

  // Cancel an unused code; a used one can't be.
  const cancelId = hmac(firstBatch[0].code.replace(/-/g, ""));
  assert.deepEqual(json(await call("POST", owner, { action: "cancel", id: cancelId, requestId: crypto.randomUUID() })), { done: "cancel" });
  assert.equal((await call("POST", owner, { action: "cancel", id: cancelId, requestId: crypto.randomUUID() })).statusCode, 409);
  assert.equal((await call("POST", owner, { action: "cancel", id: "f".repeat(64), requestId: crypto.randomUUID() })).statusCode, 404);
  // A code past its date reads as expired.
  clock += 8 * 86400000;
  data = json(await call("GET", owner));
  assert.equal(data.codes.filter(item => item.state === "expired").length, 2, "the 7-day codes have expired");
  assert.equal(data.codes.filter(item => item.state === "cancelled").length, 1);

  // ---- The member's side: redeem.
  const balances = new Map(), tries = new Map(), logged = [];
  const redeem = G.createGiftRedeem({
    authenticate: async event => event.who ? { userId: event.who } : null,
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), giftPlan: O.giftPlan, clock: () => clock,
    keyOf: async code => hmac(code),
    readCode: async key => table.has(key) ? { ...table.get(key) } : null,
    async redeem({ key, row, plan, accountId, at }) {
      const live = table.get(key);
      if (live.state !== "unused" || !(Date.parse(live.expiresAt) > Date.parse(at))) throw Object.assign(new Error("x"), { name: "TransactionCanceledException" });
      live.state = "redeemed"; live.redeemedBy = accountId; live.redeemedAt = at;
      for (const update of plan.updates) for (const [field, add] of Object.entries(update.add)) balances.set(`${accountId}:${update.slot}:${field}`, (balances.get(`${accountId}:${update.slot}:${field}`) || 0) + add);
      logged.push({ accountId, kind: row.kind });
    },
    async countTry(userId) { const n = (tries.get(userId) || 0) + 1; tries.set(userId, n); return n <= G.TRIES_PER_HOUR; },
    balances: async () => ({ aiEpk: 1 }),
    log: (...parts) => logged.push({ log: parts.join(" ") })
  });
  const use = (who, code, headers = { origin }) => redeem({ who, headers, body: JSON.stringify({ code }) }, "POST", "/gift/redeem");
  const good = firstBatch[1].code;
  assert.equal(await redeem({ headers: { origin } }, "POST", "/other"), null, "other paths are not this route");
  assert.equal((await redeem({ headers: { origin } }, "GET", "/gift/redeem")).statusCode, 405);
  assert.equal((await use(member, good, { origin: "https://evil.example" })).statusCode, 403);
  assert.equal((await use(null, good)).statusCode, 401);
  assert.equal(tries.size, 0, "nothing counted before sign-in");

  response = await use(member, good.toLowerCase());
  assert.equal(response.statusCode, 200);
  assert.deepEqual([json(response).redeemed, json(response).product, json(response).quantity], ["aiEpk", "aiEpk", 1]);
  assert.equal(balances.get(`${member}:AI_EPK#CREDITS:giftedBuilds`), 1, "an AI EPK code gives what a bought one gives");
  assert.equal(balances.get(`${member}:AI_EPK#CREDITS:giftedRedesigns`), undefined, "its redesigns come with the EPK (owner 2026-12-07)");
  assert.equal(balances.get(`${member}:${O.BOOKING_CREDITS_SLOT}:giftedCredits`), 1);
  assert.equal(json(await use(other, good)).error, "That code was already used.", "one code, once");
  assert.equal(json(await use(member, firstBatch[0].code)).error, "That code was cancelled.");
  const expired = [...table.values()].find(row => row.kind === "translation");
  assert.ok(expired);
  assert.equal(json(await use(member, "0000-0000-0000-0000")).error, "That code doesn't work. Check it and try again.");
  assert.equal(json(await use(member, "nonsense")).error, "That code doesn't work. Check it and try again.");
  // Ten tries an hour, right or wrong.
  for (let index = 0; index < 10; index += 1) await use(member, "0000-0000-0000-0000");
  assert.equal((await use(member, firstBatch[2].code)).statusCode, 429, "the 11th try in the hour waits");
  // A translation code gives 30 minutes.
  tries.clear();
  const minutes = G.makeCode(crypto.randomBytes);
  table.set(hmac(minutes), { id: hmac(minutes), kind: "translation", tail: G.codeTail(minutes), state: "unused", createdAt: new Date(clock).toISOString(), expiresAt: new Date(clock + 86400000).toISOString() });
  assert.equal((await use(other, minutes)).statusCode, 200);
  assert.equal(balances.get(`${other}:trial:giftedMinutes`), 30);
  const late = G.makeCode(crypto.randomBytes);
  table.set(hmac(late), { id: hmac(late), kind: "aiShop", tail: G.codeTail(late), state: "unused", createdAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-02-01T00:00:00.000Z" });
  assert.equal(json(await use(other, late)).error, "That code has expired.");
  assert.ok(!JSON.stringify(logged).includes(good.replace(/-/g, "")), "a code is never logged in full");
  for (const [kind, spec] of Object.entries(G.GIFT_KINDS)) assert.ok(O.giftPlan(spec.product, spec.quantity), `${kind} maps to a product the owner can give`);

  // ---- Wiring.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /createHmac\("sha256", await phoneVerificationSecret\(\)\)\.update\(`gift-code:\$\{code\}`\)/, "the table keeps a keyed hash, never the code");
  assert.ok(!/code: \{ S: code/.test(index) && !/S: formatCode/.test(index), "no code is written to the table");
  assert.match(index, /ConditionExpression: "#state = :unused AND expiresAt > :at"/, "a code is used once, before it expires");
  assert.match(index, /\.\.\.opsCreditItems\(accountId, plan, at\)/, "redeeming adds to the same balances Give credits does");
  assert.match(index, /if \(path === "\/gift\/redeem"\) return await giftRedeem\(event, method, path\);/);
  assert.match(index, /path === "\/ops\.html" \|\| path === "\/redeem\.html"/, "signing in comes back to Redeem a code");
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.ok(deploy.includes('"GET /ops/codes", "POST /ops/codes", "GET /ops/assets", "POST /ops/assets", "GET /ops/outlets", "POST /ops/outlets", "GET /signal-invite/{kind}/{token}", "POST /signal-invite/{kind}/{token}", "GET /gift/redeem", "POST /gift/redeem"'));
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\["Gift codes", "\/gift\/redeem"\]/);
  assert.match(fs.readFileSync("feed.html", "utf8"), /href="redeem\.html" id="menuRedeemLink"/, "Menu → Redeem a code");
  assert.match(fs.readFileSync("assets/home.js", "utf8"), /location\.replace\(`redeem\.html\?code=/, "a ?gift= link opens Redeem a code");
  const sw = fs.readFileSync("service-worker.js", "utf8");
  for (const file of ["/redeem.html", "/assets/redeem.js", "/assets/redeem.css"]) assert.ok(sw.includes(`"${file}"`), `${file} works offline`);
  console.log("PASS test-gift-codes");
})().catch(error => { console.error(error); process.exit(1); });
