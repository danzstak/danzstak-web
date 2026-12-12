"use strict";
// Press release results on Admin → Watch (queue OPS-PRESS): owner only, counts per release with both waves under one
// release, each outlet's Signal grade (Good / Not good / Not yet), the wire numbers, one Query per partition, never a
// scan, and no email address, invite token or message id in any answer.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const P = await import("./infrastructure/auth-api/press-results.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const S = value => ({ S: value }), N = value => ({ N: String(value) });

  const sends = [
    { userId: S("press-2026-12-24"), tourId: S("albumism.com"), sentAt: S("2026-12-11T23:00:00Z"), language: S("en"), state: S("sent"), messageId: S("0100-secret-id"), withButtons: { BOOL: true } },
    { userId: S("press-2026-12-24"), tourId: S("altamont.pt"), sentAt: S("2026-12-11T23:40:00Z"), language: S("pt"), state: S("sent") },
    { userId: S("press-2026-12-24"), tourId: S("rumore.it"), sentAt: S("2026-12-12T13:00:00Z"), language: S("it"), state: S("sent"), wave: N(2), format: S("immediate") },
    { userId: S("press-2026-12-24"), tourId: S("gone.example"), sentAt: S("2026-12-12T13:01:00Z"), language: S("en"), state: S("bounced"), wave: N(2) },
    { userId: S("press-2026-12-24"), tourId: S("NOT A HOST"), sentAt: S("2026-12-12T13:01:00Z") }
  ];
  const published = [{ userId: S("press-2026-12-24-published"), tourId: S("albumism.com"), url: S("https://albumism.com/news/danzstak"), publishedAt: S("2026-12-12T09:00:00Z"), language: S("en") }];
  const outlets = {
    "albumism.com": { name: S("Albumism"), regions: S("New York"), outletStatus: S("joined"), joinedAt: S("2026-12-12T08:00:00Z"), signalGrade: S("publisher"), signalGradeWhy: S("Ran the story on 12 Dec"), contactEmail: S("editor@albumism.com"), inviteToken: S("tok-secret") },
    "altamont.pt": { name: S("Altamont"), outletStatus: S("left"), leftAt: S("2026-12-12T07:00:00Z"), signalGrade: S("no") },
    "rumore.it": { name: S("Rumore"), outletStatus: S("invited") },
    "gone.example": { name: S("Gone Mag"), outletStatus: S("invited"), signalGrade: S("dead"), signalGradeWhy: S("Address bounced") }
  };
  const reads = [];
  const results = P.createPressResults({
    readPartition: async partition => { reads.push(partition); return partition.endsWith("-published") ? published : partition === "press-2026-12-24" ? sends : []; },
    readOutlets: async hosts => { reads.push(`outlets:${hosts.length}`); return Object.fromEntries(hosts.filter(host => outlets[host]).map(host => [host, outlets[host]])); },
    readWire: async id => { reads.push(id); return { sessionId: S(id), sent: N(4), deliveredPct: N(75), bounced: N(1), yes: N(1), published: N(1), pickupPct: N(25), mirror: N(0), pickupChecked: N(3), pickupLeft: N(2), pickupRunAt: S("2026-12-12T13:00:00Z"), updatedAt: S("2026-12-12T13:30:00Z"), secretThing: S("x") }; },
    clock: () => Date.parse("2026-12-12T14:00:00Z")
  });

  const make = owner => O.createOps({
    authenticate: async () => ({ userId: owner ? "owner" : "member" }), ownerSubs: async () => ["owner"],
    corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"),
    clock: () => Date.parse("2026-12-12T14:00:00Z"), getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    pressResults: results
  });
  const call = (ops, method, query, origin = "https://danzstak.com") => ops.handle({ headers: { origin }, queryStringParameters: query }, method, "/ops/press");
  const ops = make(true);

  // List: one release, both waves under it.
  let answer = await call(ops, "GET");
  assert.equal(answer.statusCode, 200);
  const [release] = JSON.parse(answer.body).releases;
  assert.equal(release.id, "2026-12-24");
  assert.equal(release.title, "DanzStak launch");
  assert.deepEqual([release.sent, release.yes, release.no, release.noAnswer, release.published], [4, 1, 1, 2, 1], "a row whose host isn't a host is left out");
  assert.equal(release.bounced, 1, "the wire's bounce count");
  assert.deepEqual(release.waves.map(wave => [wave.wave, wave.sent]), [[1, 2], [2, 2]], "a row without a wave is wave 1; wave 2 under the same release");
  // Publication checks (owner 12 Dec: "should check after 3 days then again 7 days"): a held wave counts from the release
  // date, an immediate one from the day it was sent.
  assert.deepEqual(release.waves.map(wave => [wave.format, wave.firstCheck, wave.secondCheck]), [["held", "2026-12-27", "2026-12-31"], ["immediate", "2026-12-15", "2026-12-19"]]);
  assert.deepEqual([release.good, release.notGood, release.notYet], [1, 2, 1]);
  assert.equal(release.days.length, 14);
  assert.equal(release.yesSeries.at(-1), 1, "Yes today on the line");
  assert.equal(release.publishedSeries.at(-1), 1, "Published today on the line");
  assert.deepEqual(release.wire, { sent: 4, deliveredPct: 75, bounced: 1, yes: 1, published: 1, pickupPct: 25, mirror: 0, pickupChecked: 3, pickupLeft: 2, updatedAt: "2026-12-12T13:30:00Z", pickupRunAt: "2026-12-12T13:00:00Z" }, "only the wire fields");

  // Two campaigns from one release (owner 12 Dec: "danzstak did run a press release"): the held wave is the Signal send,
  // the FOR IMMEDIATE RELEASE wave the press release, each with its own counts and its own wave check dates.
  assert.deepEqual(release.campaigns.map(c => [c.kind, c.title, c.sent, c.yes, c.published, c.bounced, c.firstSentAt.slice(0, 10), c.waves.map(w => [w.wave, w.firstCheck, w.secondCheck])]), [
    ["signal", "DanzStak launch", 2, 1, 1, 0, "2026-12-11", [[1, "2026-12-27", "2026-12-31"]]],
    ["press", "DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands", 2, 0, 0, 1, "2026-12-12", [[2, "2026-12-15", "2026-12-19"]]]
  ]);
  assert.ok(!release.wire.stale, "a wire written after the newest send is current");
  {
    // A wire written before the newest wave went out is old: the rows count instead (the monitor's 396 vs 729 rows).
    const stale = P.createPressResults({ readPartition: async partition => partition === "press-2026-12-24" ? sends : [], readOutlets: async () => ({}), readWire: async id => ({ sessionId: S(id), sent: N(2), bounced: N(0), updatedAt: S("2026-12-12T12:00:00Z") }), clock: () => Date.parse("2026-12-12T14:00:00Z") });
    const [old] = (await stale.list()).releases;
    assert.equal(old.wire.stale, true);
    assert.equal(old.wire.sent, 4, "sent counted from the rows");
    assert.equal(old.bounced, 1, "bounces counted from the rows");
  }

  // One release: its outlets, good first, then not yet, then not good.
  answer = await call(ops, "GET", { release: "2026-12-24" });
  assert.equal(answer.statusCode, 200);
  const data = JSON.parse(answer.body);
  assert.deepEqual(data.outlets.map(row => [row.host, row.group, row.grade]), [["albumism.com", "good", "publisher"], ["rumore.it", "not_yet", "silent"], ["gone.example", "not_good", "dead"], ["altamont.pt", "not_good", "no"]]);
  const albumism = data.outlets[0];
  assert.equal(albumism.answer, "yes");
  assert.equal(albumism.published.url, "https://albumism.com/news/danzstak");
  assert.equal(albumism.gradeWhy, "Ran the story on 12 Dec");
  assert.equal(data.outlets.find(row => row.host === "rumore.it").wave, 2);
  assert.equal(data.outlets.find(row => row.host === "gone.example").bounced, true);
  for (const body of [JSON.stringify(release), answer.body]) {
    assert.ok(!/@/.test(body), "no email address in any answer");
    assert.ok(!/tok-secret|0100-secret-id|secretThing|contactEmail|inviteToken|messageId/.test(body), "no token, message id or address field");
  }
  assert.equal((await call(ops, "GET", { release: "1999-01-01" })).statusCode, 404);

  // Owner only; GET only; never a scan.
  assert.equal((await call(make(false), "GET")).statusCode, 403, "a member who isn't the owner gets Not found");
  assert.equal(JSON.parse((await call(make(false), "GET")).body).error, "Not found");
  assert.equal((await call(ops, "GET", undefined, "https://evil.example")).statusCode, 403);
  assert.equal((await call(ops, "POST")).statusCode, 405);
  assert.ok(reads.every(read => read.startsWith("press-") || read.startsWith("outlets:") || read.startsWith("ops#press#")), "only the release's partitions, its outlets and the wire record are read");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const wiring = index.slice(index.indexOf("const pressResults = createPressResults"), index.indexOf("async readWire"));
  assert.ok(!/ScanCommand|scanAll/.test(wiring), "never a table scan");
  assert.match(wiring, /ProjectionExpression: "venueKey, #n, regions, outletStatus, joinedAt, leftAt, signalGrade, signalGradeWhy"/, "outlets are read without their address or token");

  // Grades.
  assert.equal(P.gradeGroup("verified"), "good");
  assert.equal(P.gradeGroup("mirror"), "not_good");
  assert.equal(P.gradeGroup("ignored"), "not_good");
  assert.equal(P.gradeGroup(""), "not_yet");

  // Deploy route and smoke check.
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"GET /ops/press"'));
  assert.ok(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8").includes('["Press results", "/ops/press"]'));
  // Words in Italian, French and Spanish.
  const page = fs.readFileSync("assets/ops-press.js", "utf8");
  for (const code of ["it", "fr", "es"]) assert.match(page, new RegExp(`${code}: \\{[^\\n]*"Press releases"`), `${code} words`);
  console.log("Press results: owner only, one release with both waves, Good / Not good / Not yet from signalGrade, wire numbers, outlets without addresses or tokens, no scan.");
})().catch(error => { console.error(error); process.exit(1); });
