"use strict";
// Owner dashboard (spec 49 part 1): counts only, from one small record a day, never a table scan; unknown numbers are
// null ("--" on the page), never 0; active members are daily hashes that can't be followed across days.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const sha256 = text => crypto.createHash("sha256").update(text).digest("hex");
  let clock = Date.parse("2026-12-06T12:00:00Z");
  const days = new Map(), writes = [];
  const ops = O.createOps({
    authenticate: async () => ({ userId: "owner" }), ownerSubs: async () => ["owner"],
    corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), sha256, clock: () => clock,
    getDay: async id => days.get(id) ? { ...days.get(id).counts, activeCount: days.get(id).active.size } : null,
    addToDay: async (id, counts, expiresAt) => { writes.push({ id, counts, expiresAt }); const day = days.get(id) || { counts: {}, active: new Set() }; for (const [k, v] of Object.entries(counts)) day.counts[k] = (day.counts[k] || 0) + v; days.set(id, day); },
    markActive: async (id, hash) => { writes.push({ id, hash }); const day = days.get(id) || { counts: {}, active: new Set() }; day.active.add(hash); days.set(id, day); },
    places: async () => ({ taken: 31, cap: 250 }), waitlist: async () => 4, epksPublished: async () => 9,
    lambdaHealth: async () => ({ authApi: { errors: 2, invocations: 900, throttles: 0, p95Ms: 410 } }),
    emailHealth: async () => { throw Object.assign(new Error("denied"), { name: "AccessDenied" }); },
    githubRuns: async () => ({ deploy: { number: 64, status: "completed", conclusion: "success", at: "2026-12-06T10:00:00Z", url: "https://github.com/danzstak/danzstak-web/actions/runs/1" }, liveCheck: null })
  });
  const summary = async () => JSON.parse((await ops.handle({ headers: { origin: "https://danzstak.com" } }, "GET", "/ops/summary")).body);

  // Before anything was counted, every daily number is unknown, not 0.
  let data = await summary();
  assert.equal(data.counts.posts.today, null, "no record yet: unknown");
  assert.equal(data.counts.posts.week, null);
  assert.equal(data.active.today, null);
  assert.deepEqual(data.doors, { taken: 31, cap: 250, waitlist: 4 });
  assert.equal(data.totals.epksPublished, 9);
  assert.equal(data.totals.syncDevices, null, "not measured yet: null, never a made-up 0");
  assert.equal(data.health.mail, null, "a reading that fails shows as unknown, the page still loads");
  assert.equal(data.health.lambda.authApi.p95Ms, 410);
  assert.equal(data.health.deploy.number, 64);

  // Counting: two days ago, then today.
  clock -= 2 * 86400000;
  await ops.bump({ posts: 1, photos: 3 });
  await ops.active("member-a");
  clock += 2 * 86400000;
  await ops.bump({ posts: 1, videos: 1, roll: 1 });
  await ops.bump({ posts: 1, bogus: 5, photos: -4, videos: 1.5, signups: 99999 });
  await ops.active("member-a"); await ops.active("member-a"); await ops.active("member-b");
  assert.ok(writes.every(write => !write.counts || Object.keys(write.counts).every(key => O.COUNTER_FIELDS.includes(key))), "only known counters are written");
  assert.ok(!writes.some(write => write.counts && (write.counts.photos < 0 || write.counts.signups > 1000)), "bad numbers are never added");
  assert.equal(writes.filter(write => write.hash && write.id.endsWith("2026-12-06")).length, 2, "a member seen twice today is written once");
  const hashes = writes.filter(write => write.hash).map(write => write.hash);
  assert.notEqual(hashes[0], hashes[1], "the same member has a different hash on another day");
  assert.ok(hashes.every(hash => /^[a-f0-9]{16}$/.test(hash) && !hash.includes("member")), "hashes only, never an id");
  assert.ok(writes.filter(write => write.expiresAt).every(write => write.expiresAt > clock / 1000 + 100 * 86400), "each day's record removes itself after about 120 days");

  data = await summary();
  assert.equal(data.counts.posts.today, 2);
  assert.equal(data.counts.posts.week, 3);
  assert.equal(data.counts.posts.prevWeek, null, "no counts in the week before: no ▲/▼");
  assert.deepEqual(data.counts.posts.series.slice(-3), [1, 0, 2], "a day after counting started with nothing in it is 0");
  assert.equal(data.counts.posts.series[0], null, "days before counting started stay unknown");
  assert.equal(data.counts.photos.week, 3);
  assert.equal(data.active.today, 2);
  assert.equal(data.active.busiestDayThisWeek, 2);
  assert.equal(data.days.length, 14);
  assert.equal(data.days[13], "2026-12-06");

  // Nothing personal in the answer, whatever is in the records.
  const text = JSON.stringify(data);
  assert.ok(!/@|\+\d{6,}|"email"|"phone"|"message"|"content"|member-a/.test(text), "no email, phone, message or id fields");

  // Never a scan, and the counters are wired where things happen.
  const ops_src = fs.readFileSync("infrastructure/auth-api/ops.mjs", "utf8");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const wiring = index.slice(index.indexOf("// Owner dashboard (ops.mjs)"), index.indexOf("// POST /waitlist { email }"));
  assert.ok(!/Scan(?!IndexForward)/.test(ops_src + wiring), "the dashboard never scans a table");
  assert.match(wiring, /Select: "COUNT"/, "published EPKs are counted by a query that returns only a number");
  for (const [where, call] of [["signups", "ops.bump({ signups: 1 })"], ["posts", "ops.bump({ posts: 1,"], ["EPKs", "ops.bump({ epks: 1 })"], ["texts sent", "ops.bump({ smsSent: 1 })"], ["texts failed", "ops.bump({ smsFailed: 1 })"], ["reports", "ops.bump({ reports: 1 })"], ["active", "ops.active(userId)"]]) assert.ok(index.includes(call), `${where} are counted`);
  const part = O.summarise([null, null, null, null, null, null, 4, 6, 3, 8, 2, 5, 7, 12]);
  assert.equal(part.prevWeek, null, "a part week is never compared");
  const full = O.summarise([1, 1, 1, 1, 1, 1, 4, 6, 3, 8, 2, 5, 7, 12]);
  assert.deepEqual([full.week, full.prevWeek], [43, 10], "a fully counted week is");
  assert.equal(O.summarise(Array(14).fill(null)).week, null, "no counts at all: the week is unknown too");
  console.log("PASS test-ops-summary");
})().catch(error => { console.error(error); process.exit(1); });
