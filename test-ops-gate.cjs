"use strict";
// Owner dashboard (spec 49 part 1): only members of the Cognito group danzstak-owner may read /ops/summary. A signed-out
// visitor gets 401, anyone else 403 "Not found", before any count is read. /ops/me answers only yes or no.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const origin = "https://danzstak.com";
  let reads = 0, ownerCalls = 0, clock = Date.parse("2026-12-06T12:00:00Z");
  const sessions = { owner: "11111111-1111-4111-8111-111111111111", member: "22222222-2222-4222-8222-222222222222", band: "33333333-3333-4333-8333-333333333333" };
  const ops = O.createOps({
    hasServer: userId => userId === sessions.band,
    authenticate: async event => event.who ? { userId: sessions[event.who] } : null,
    ownerSubs: async () => { ownerCalls += 1; return [sessions.owner]; },
    corsHeaders: () => ({ "content-type": "application/json" }), allowedOrigins: new Set([origin]),
    getDay: async () => { reads += 1; return null; }, addToDay: async () => {}, markActive: async () => {},
    places: async () => { reads += 1; return { taken: 31, cap: 250 }; }, waitlist: async () => { reads += 1; return 4; }, epksPublished: async () => { reads += 1; return 9; },
    lambdaHealth: async () => { reads += 1; return null; }, emailHealth: async () => { reads += 1; return null; }, githubRuns: async () => { reads += 1; return null; },
    sha256: text => require("node:crypto").createHash("sha256").update(text).digest("hex"), clock: () => clock
  });
  const call = (path, who, extra = {}) => ops.handle({ who, headers: { origin }, ...extra }, extra.method || "GET", path);
  const body = response => JSON.parse(response.body);

  assert.equal(await ops.handle({ headers: { origin } }, "GET", "/somewhere-else"), null, "other paths are not answered");
  let response = await call("/ops/summary", null);
  assert.equal(response.statusCode, 401, "signed out: 401");
  assert.equal(reads, 0, "nothing read for a signed-out visitor");
  response = await call("/ops/summary", "member");
  assert.equal(response.statusCode, 403, "a member who isn't the owner: 403");
  assert.deepEqual(body(response), { error: "Not found" }, "same words as a page that isn't there");
  assert.equal(reads, 0, "nothing read for a non-owner");
  response = await ops.handle({ who: "owner", headers: { origin: "https://evil.example" } }, "GET", "/ops/summary");
  assert.equal(response.statusCode, 403, "another site's page can't read it even with the owner's cookie");
  assert.equal(reads, 0);
  response = await call("/ops/summary", "owner", { method: "POST" });
  assert.equal(response.statusCode, 405);

  response = await call("/ops/me", "member");
  assert.deepEqual([response.statusCode, body(response)], [200, { owner: false }]);
  response = await call("/ops/me", "owner");
  assert.deepEqual([response.statusCode, body(response)], [200, { owner: true }], "the Menu row learns only yes or no");
  response = await call("/ops/me", "band");
  assert.deepEqual(body(response), { owner: false, server: true }, "an account with a Sigmund Server learns that, and nothing else");
  assert.ok(!response.body.includes(sessions.owner), "the owner list never leaves");

  response = await call("/ops/summary", "owner");
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["cache-control"], "no-store");
  assert.ok(reads > 0, "the owner gets the counts");
  assert.equal(ownerCalls, 1, "the group is read once and kept a few minutes");
  clock += 6 * 60 * 1000;
  await call("/ops/me", "owner");
  assert.equal(ownerCalls, 2, "and read again after five minutes, so a removed owner loses access");

  // A failed group read never lets anyone in.
  const failing = O.createOps({
    authenticate: async () => ({ userId: sessions.owner }), ownerSubs: async () => { throw Object.assign(new Error("x"), { name: "AccessDenied" }); },
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null, sha256: text => text
  });
  assert.equal((await failing.handle({ headers: { origin } }, "GET", "/ops/summary")).statusCode, 403, "fails closed");

  // Wiring: the routes, the deploy list, the IAM policy and the smoke check.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /path\?\.startsWith\("\/ops\/"\)\) \{ const opsResponse = await ops\.handle/);
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.ok(deploy.includes('"GET /ops/summary", "GET /ops/me"'), "both routes are created by the deploy");
  assert.match(deploy, /DanzStakOpsRead/);
  assert.match(deploy, /cognito-idp:ListUsersInGroup/);
  const opsPolicy = deploy.slice(deploy.indexOf('$opsPolicyName = "DanzStakOpsRead"'), deploy.indexOf("# Google Places for the club finder"));
  const statements = opsPolicy.slice(opsPolicy.indexOf("Statement = @("), opsPolicy.indexOf("ConvertTo-Json"));
  assert.ok(!/dynamodb:(Put|Update|Delete|BatchWrite|TransactWrite|Scan)|secretsmanager:|ses:Send|cognito-idp:Admin/.test(statements), "the dashboard's own policy only reads");
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\["Owner dashboard", "\/ops\/summary"\]/);
  console.log("PASS test-ops-gate");
})().catch(error => { console.error(error); process.exit(1); });
