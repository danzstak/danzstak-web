// Stuck sign-ups time out (owner 21 Dec 2026: "Need to put a time out in accounts like this. That clear the table is
// they can sign up again"): an UNCONFIRMED sign-up older than 24 hours with no member data is cleared each hour, so
// the address can sign up again. Confirmed, young and has-data users stay; at most 200 a run; logs carry counts only.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const T = await import("./infrastructure/auth-api/signup-timeout.mjs");
  const NOW = Date.parse("2026-12-22T05:00:00Z"), H = 3600 * 1000;
  assert.equal(T.TIMEOUT_HOURS, 24); assert.equal(T.MAX_DELETES, 200);

  function world(users, { status = {}, data = new Set(), off = false, now = NOW } = {}) {
    const deleted = [], logs = [], summaries = [];
    const timeout = T.createSignupTimeout({
      listUnconfirmed: async () => users,
      getStatus: async username => status[username] || "UNCONFIRMED",
      deleteUser: async username => { deleted.push(username); },
      hasData: async sub => data.has(sub),
      readSwitch: async () => off ? { on: { BOOL: false } } : null,
      writeSummary: async counts => { summaries.push(counts); },
      now: () => now,
      log: (message, counts) => logs.push(JSON.stringify([message, counts]))
    });
    return { timeout, deleted, logs, summaries };
  }
  const user = (n, hoursOld) => ({ username: `u${n}`, sub: `sub-${n}`, createdAt: NOW - hoursOld * H, email: `person${n}@example.com` });

  // --- Only UNCONFIRMED sign-ups older than 24 hours go; young ones stay.
  {
    const w = world([user(1, 48), user(2, 23), user(3, 24.5), user(4, 1)]);
    const r = await w.timeout.run();
    assert.deepEqual(w.deleted.sort(), ["u1", "u3"]);
    assert.equal(r.found, 4); assert.equal(r.old, 2); assert.equal(r.deleted, 2);
  }
  // --- A user with member data is kept and counted, never deleted.
  {
    const w = world([user(1, 48), user(2, 72)], { data: new Set(["sub-2"]) });
    const r = await w.timeout.run();
    assert.deepEqual(w.deleted, ["u1"]); assert.equal(r.keptHasData, 1);
  }
  // --- The status is read again right before the delete: one confirmed meanwhile stays.
  {
    const w = world([user(1, 48), user(2, 48)], { status: { u2: "CONFIRMED" } });
    const r = await w.timeout.run();
    assert.deepEqual(w.deleted, ["u1"]); assert.equal(r.keptNowConfirmed, 1);
  }
  // --- At most 200 a run; the rest wait for the next hour.
  {
    const many = Array.from({ length: 230 }, (_, i) => user(i, 30));
    const w = world(many);
    const r = await w.timeout.run();
    assert.equal(w.deleted.length, 200); assert.equal(r.deleted, 200); assert.equal(r.capped, true); assert.equal(r.old, 230);
  }
  // --- Switched off: nothing is listed or deleted.
  {
    const w = world([user(1, 48)], { off: true });
    const r = await w.timeout.run();
    assert.equal(r.off, true); assert.deepEqual(w.deleted, []);
  }
  // --- One failed delete is counted and the run goes on.
  {
    const deleted = [];
    const timeout = T.createSignupTimeout({
      listUnconfirmed: async () => [user(1, 48), user(2, 48)], getStatus: async () => "UNCONFIRMED",
      deleteUser: async username => { if (username === "u1") throw Object.assign(new Error("x"), { name: "TooManyRequestsException" }); deleted.push(username); },
      hasData: async () => false, readSwitch: async () => null, writeSummary: async () => {}, now: () => NOW
    });
    const r = await timeout.run();
    assert.deepEqual(deleted, ["u2"]); assert.equal(r.errors, 1); assert.equal(r.deleted, 1);
  }
  // --- Logs and the summary carry counts only: no address, no sub, no username.
  {
    const w = world([user(1, 48), user(2, 2)], { data: new Set() });
    await w.timeout.run();
    const text = w.logs.join("\n") + JSON.stringify(w.summaries);
    for (const bad of ["@", "person1", "sub-1", "u1\"", "example.com"]) assert.ok(!text.includes(bad), `logs must not carry ${bad}`);
  }

  // --- Wiring: the hourly schedule runs it, and the grant covers the one member pool only.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /signupTimeout\.run\(\{ deadline: start \+ \d+ \}\)/);
  assert.match(index, /return \{ erase, payouts, ticketPayouts, signups, sigmund, tight, trackLists, salesWatch, chart, releases, pickup, signalOutlets \};/);
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  const grant = deploy.split(/\r?\n/).find(line => line.includes('Sid = "SignupTimeout"'));
  assert.ok(grant, "SignupTimeout grant");
  assert.match(grant, /cognito-idp:AdminGetUser/); assert.match(grant, /cognito-idp:AdminDeleteUser/); assert.match(grant, /cognito-idp:ListUsers/);
  assert.match(grant, /userpool\/us-east-1_qA4B46ilc"/); assert.ok(!/userpool\/\*/.test(grant));

  console.log("Sign-up timeout tests passed.");
})().catch(error => { console.error(error); process.exit(1); });
