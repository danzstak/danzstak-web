"use strict";
// Reports queue (spec 49 part 3). Only the owner sees it. Reports waiting over a day come first (oldest at the top,
// marked overdue), then the other open ones newest first, then the last closed. Close or Take down needs a fresh
// sign-in; every open report on the same post closes together and the action writes one admin-log line. Take down goes
// through Delete everywhere as the author, and the author is told why in their language with one review by reply.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const E = await import("./infrastructure/auth-api/member-emails.mjs");
  const origin = "https://danzstak.com", owner = "11111111-1111-4111-8111-111111111111", member = "22222222-2222-4222-8222-222222222222", author = "33333333-3333-4333-8333-333333333333";
  const id = n => `aaaaaaa${n}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`;
  const post = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", other = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  let clock = Date.parse("2026-12-06T20:00:00Z");
  const reports = [
    { key: "k1", reportId: id(1), status: "open", reason: "spam", details: "Fake tickets", targetType: "post", postId: post, reportedUserId: author, createdAt: "2026-12-04T10:00:00.000Z" },
    { key: "k2", reportId: id(2), status: "open", reason: "scam", details: "", targetType: "post", postId: post, reportedUserId: author, createdAt: "2026-12-06T19:00:00.000Z" },
    { key: "k3", reportId: id(3), status: "open", reason: "harassment", details: "Rude", targetType: "post", postId: other, reportedUserId: author, createdAt: "2026-12-06T18:00:00.000Z" },
    { key: "k4", reportId: id(4), status: "open", reason: "other", details: "Tribe is all ads", targetType: "group", groupId: "default-1", createdAt: "2026-12-05T10:00:00.000Z" },
    { key: "k5", reportId: id(5), status: "closed", outcome: "closed", reason: "spam", targetType: "post", postId: other, reportedUserId: author, createdAt: "2026-12-01T10:00:00.000Z", closedAt: "2026-12-02T10:00:00.000Z" }
  ];
  const closed = [], downs = [];
  let reads = 0, takeDownWorks = true;
  const ops = O.createOps({
    authenticate: async event => event.who ? { userId: event.who, authenticatedAt: event.at ?? Math.floor(clock / 1000) - 60 } : null, ownerSubs: async () => [owner],
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"), clock: () => clock,
    getDay: async () => null, addToDay: async () => {}, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    listMembers: async () => [{ userId: author, name: "Night Shift", handle: "nightshift", email: "x@example.test" }],
    listReports: async () => { reads += 1; return reports.map(report => ({ ...report })); },
    postPreview: async postId => postId === post ? { text: "Cheap tickets, DM me", mediaType: "image", mediaUrl: "https://media.example/p.jpg" } : postId === other ? { text: "You suck", mediaType: "", mediaUrl: "" } : null,
    closeReports: async entry => { closed.push(entry); for (const report of entry.reports) { const row = reports.find(item => item.reportId === report.reportId); row.status = "closed"; row.outcome = entry.outcome; } },
    takeDown: async entry => { downs.push(entry); return { gone: takeDownWorks }; }
  });
  const call = (method, path, who, body, at) => ops.handle({ who, at, headers: { origin }, body: body === undefined ? undefined : JSON.stringify(body), queryStringParameters: {} }, method, path);
  const json = response => JSON.parse(response.body);
  const ask = extra => ({ reportId: id(1), action: "close", requestId: crypto.randomUUID(), ...extra });

  for (const [method, path, body] of [["GET", "/ops/reports"], ["POST", "/ops/report", ask()]]) {
    assert.equal((await call(method, path, null, body)).statusCode, 401);
    assert.equal((await call(method, path, member, body)).statusCode, 403);
  }
  assert.equal(reads, 0, "nothing read for a non-owner");

  // The queue order and what each row carries.
  let response = await call("GET", "/ops/reports", owner);
  assert.equal(response.statusCode, 200);
  let data = json(response);
  assert.equal(data.open, 4);
  assert.deepEqual(data.reports.map(report => report.id), [id(1), id(4), id(2), id(3), id(5)], "over a day first (oldest at the top), then newest open, then closed");
  assert.deepEqual(data.reports.map(report => report.overdue), [true, true, false, false, false]);
  assert.equal(data.reports[0].target.reports, 2, "two open reports on the same post");
  assert.equal(data.reports[0].target.text, "Cheap tickets, DM me", "the owner sees the post to judge it");
  assert.deepEqual(data.reports[0].author, { id: author, name: "Night Shift", handle: "nightshift" });
  assert.equal(data.reports[1].target.type, "tribe");
  assert.equal(data.reports[4].target.text, "", "a closed report doesn't load the post again");
  assert.ok(!/example\.test|email/.test(response.body), "no email in the queue");

  // Actions need a real open report; Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again.
  assert.notEqual(json(await call("POST", "/ops/report", owner, ask({ requestId: "x" }), Math.floor(clock / 1000) - 16 * 60)).reauthenticationRequired, true);
  assert.equal((await call("POST", "/ops/report", owner, ask({ action: "ban" }))).statusCode, 400);
  assert.equal((await call("POST", "/ops/report", owner, ask({ reportId: id(9) }))).statusCode, 404);
  assert.equal((await call("POST", "/ops/report", owner, ask({ reportId: id(5) }))).statusCode, 409, "a closed report can't be closed again");
  assert.equal((await call("POST", "/ops/report", owner, ask({ reportId: id(4), action: "takedown" }))).statusCode, 400, "a Tribe report can't be taken down here");
  assert.equal(closed.length + downs.length, 0);

  // A take-down that doesn't finish leaves the reports open.
  takeDownWorks = false;
  assert.equal((await call("POST", "/ops/report", owner, ask({ action: "takedown" }))).statusCode, 503);
  assert.equal(closed.length, 0, "nothing closed while the post is still there");
  takeDownWorks = true;

  // Take down: both reports on the post close together, one log line, by the owner, with the report's reason.
  response = await call("POST", "/ops/report", owner, ask({ action: "takedown" }));
  assert.deepEqual(json(response), { done: "takedown", closed: 2 });
  assert.equal(downs.at(-1).postId, post);
  assert.equal(closed.length, 1, "one admin-log line");
  assert.deepEqual([closed[0].action, closed[0].outcome, closed[0].by, closed[0].reason, closed[0].reportIds.length], ["take_down", "taken_down", owner, "spam", 2]);

  // Close the harassment one.
  response = await call("POST", "/ops/report", owner, ask({ reportId: id(3) }));
  assert.deepEqual(json(response), { done: "close", closed: 1 });
  assert.equal(closed[1].outcome, "closed");
  data = json(await call("GET", "/ops/reports", owner));
  assert.equal(data.open, 1, "only the Tribe report is left open");

  // The author's notice: why, the start of the post, one review by reply; in their language.
  for (const lang of ["en", "it", "fr", "es"]) {
    const notice = E.takeDownEmail(lang, "spam", "Cheap tickets, DM me");
    assert.ok(notice.subject && /Cheap tickets/.test(notice.text) && notice.text.split("\n\n").length === 4, `notice in ${lang}`);
  }
  assert.match(E.takeDownEmail("it", "harassment", "").text, /molestie/);
  assert.ok(!/\{|\}/.test(E.takeDownEmail("de", "unknown", "x").text), "an unknown language or reason still reads cleanly");

  // Wiring: a report also writes the queue row, take-down reuses Delete everywhere as the author, the routes deploy.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /userId: \{ S: "ops-reports" \}, tourId: \{ S: `\$\{createdAt\}#\$\{reportId\}` \}/);
  assert.match(index, /const userId = takeDown \? takeDown\.authorId : await getAuthenticatedUser\(event\);/);
  assert.match(index, /await deleteSecurePost\(\{ headers: \{\} \}, \{ authorId, postId \}\)/);
  assert.match(index, /takeDownEmail\(memberLanguage\(\{ saved: await savedLanguage\(authorEmail\) \}\), reason, excerpt\)/);
  assert.ok(!/ScanCommand\(\{[^}]*reportsTable/.test(index), "the queue never scans the reports table");
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"GET /ops/reports", "POST /ops/report"'));
  console.log("PASS test-ops-reports");
})().catch(error => { console.error(error); process.exit(1); });
