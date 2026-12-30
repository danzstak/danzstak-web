"use strict";
// Admin → Watch → Security by day (docs/tasks/102-security-by-day.md): the saved morning reports a day at a time. Owner only; a report is never
// written here; a missing or unreadable day says so and ends the green row; the owner's note sits beside a red or yellow line and changes no colour.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8").replace(/\r\n/g, "\n");
(async () => {
  const D = await import("./infrastructure/auth-api/security-days.mjs"), S = await import("./infrastructure/auth-api/sigmund-security.mjs");
  const files = new Map(), rows = new Map(), logs = [], reads = []; let now = Date.parse("2027-01-10T18:00:00Z"), broken = false, clash = false;
  const report = (date, off = {}) => {
    const lines = ["root-sign-in", "secrets", "refusals", "backup"].map(check => ({ area: "aws", check, state: off[check]?.[0] || "green", ...(off[check]?.[1] ? { note: off[check][1] } : {}) })), n = state => lines.filter(line => line.state === state).length;
    files.set(`reports/${date}.json`, JSON.stringify(S.reportFile({ security: { date, at: `${date}T15:20:23.000Z`, lines, red: n("red"), amber: n("amber"), green: n("green") } })));
  };
  report("2026-12-30", { "root-sign-in": ["amber", "ASK"] }); report("2026-12-31", { "root-sign-in": ["red", "NOT_YOU"], refusals: ["red"] });
  for (let day = 1; day <= 10; day += 1) if (day !== 4) report(`2027-01-${String(day).padStart(2, "0")}`);
  files.set("reports/notes.txt", "x");
  const db = { send: async command => {
    if (broken) throw new Error("down"); const { input } = command;
    if (input.Key) return { Item: rows.get(input.Key.sessionId.S) };
    if (clash) throw Object.assign(new Error("x"), { CancellationReasons: [{ Code: "ConditionalCheckFailed" }, {}] });
    const [{ Update }, { Put }] = input.TransactItems, id = Update.Key.sessionId.S, old = rows.get(id)?.notes?.S;
    assert.equal(Update.ConditionExpression, old ? "notes = :b" : "attribute_not_exists(notes)"); if (old) assert.equal(Update.ExpressionAttributeValues[":b"].S, old);
    rows.set(id, { notes: Update.ExpressionAttributeValues[":n"] }); logs.push(Put.Item); return {};
  } };
  class Command { constructor(input) { this.input = input; } }
  let who = { userId: "owner" };
  const days = D.createSecurityDays({ db, commands: { GetItemCommand: Command, TransactWriteItemsCommand: Command }, tableName: "S", logTable: "T", authenticate: async () => who, isOwner: async id => id === "owner", corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), listReports: async () => [...files.keys()], getReport: async key => { reads.push(key); return files.get(key); }, clock: () => now });
  const ask = async (query, body, origin = "https://danzstak.com") => { const out = await days.handle({ headers: { origin }, queryStringParameters: query, body: body && JSON.stringify(body) }, body ? "POST" : "GET", "/ops/sigmund"); return out && { status: out.statusCode, ...JSON.parse(out.body) }; };
  const see = (from, to) => ask({ view: "security-days", ...(from ? { from, to } : {}) });

  // Only its own part of the route, and only an owner on our own pages.
  assert.equal(await ask({}), null); assert.equal(await ask({ view: "page" }), null); assert.equal(await ask({}, { action: "security_answer" }), null);
  who = null; assert.equal((await see()).status, 401); who = { userId: "member" }; assert.equal((await see()).status, 403);
  assert.equal((await ask({}, { action: "security-note", date: "2026-12-30", check: "root-sign-in", note: "x", requestId: "note-12345" })).status, 403); who = { userId: "owner" };
  assert.equal((await ask({ view: "security-days" }, null, "https://evil.test")).status, 403); assert.equal(reads.length, 0, "nothing is read for anyone else");

  // The newest first, from the first report on; the missing morning stands there as missing.
  let got = await see(); assert.deepEqual([got.status, got.from, got.to, got.first, got.days.length], [200, "2026-12-30", "2027-01-10", "2026-12-30", 12]);
  assert.equal(got.days[0].date, "2027-01-10"); assert.deepEqual(got.days.find(day => day.date === "2027-01-04"), { date: "2027-01-04", missing: true });
  assert.equal(got.streak, 6, "5 to 10 January: the missing 4 January ends the row");
  const by = date => got.days.find(day => day.date === date);
  assert.deepEqual([by("2026-12-31").red, by("2026-12-31").green], [2, 2]); assert.deepEqual(by("2026-12-31").changes, { worse: ["root-sign-in", "refusals"], better: [] });
  assert.deepEqual(by("2027-01-01").changes, { worse: [], better: ["root-sign-in", "refusals"] }); assert.deepEqual(by("2027-01-05").changes, { worse: [], better: [] });
  // A range starts from what the day before it was; the row is counted to today whatever the range.
  got = await see("2027-01-01", "2027-01-02"); assert.deepEqual([got.days.length, got.streak, by("2027-01-01").changes.better.length], [2, 6, 2]);
  report("2027-01-05"); got = await see("2027-01-05", "2027-01-05"); assert.deepEqual(by("2027-01-05").changes, { worse: [], better: [] });
  for (const [from, to] of [["2027-01-05", "2027-01-01"], ["2026-02-30", "2026-03-01"], ["x", "2027-01-01"], ["2026-11-01", "2027-01-02"]]) assert.equal((await see(from, to)).status, 400, `${from} ${to}`);
  assert.equal((await see("2026-11-02", "2027-01-02")).status, 200, "62 days");

  // Before the morning's check today is still to come and doesn't end the row; tomorrow it would be missing.
  now = Date.parse("2027-01-11T14:00:00Z"); got = await see(); assert.deepEqual(got.days[0], { date: "2027-01-11", waiting: true }); assert.equal(got.streak, 6);
  now = Date.parse("2027-01-12T14:00:00Z"); got = await see(); assert.deepEqual(got.days[1], { date: "2027-01-11", missing: true }); assert.equal(got.streak, 0); now = Date.parse("2027-01-10T18:00:00Z");
  // A broken file is said, never green. A yellow today is no row at all.
  files.set("reports/2027-01-09.json", "{"); got = await see(); assert.deepEqual(by("2027-01-09"), { date: "2027-01-09", unread: true }); assert.equal(got.streak, 1); report("2027-01-09");
  report("2027-01-10", { secrets: ["amber", "ASK"] }); assert.equal((await see()).streak, 0); report("2027-01-10");
  assert.equal(D.allGreen({ lines: [{ state: "red" }], red: 0, amber: 0, green: 3 }), false, "the lines count, not only the totals");

  // His note: only beside a red or yellow line of a saved day, clean, short, logged; the report and its colour stay.
  const note = (more = {}) => ask({}, { action: "security-note", date: "2026-12-31", check: "root-sign-in", note: " That was me,\nfrom the train. ", requestId: "note-12345", ...more }), file = files.get("reports/2026-12-31.json");
  assert.deepEqual((await note()).own, { text: "That was me, from the train.", at: "2027-01-10T18:00:00.000Z" });
  got = await see(); const line = by("2026-12-31").lines.find(item => item.check === "root-sign-in"); assert.equal(line.own.text, "That was me, from the train."); assert.equal(line.state, "red"); assert.equal(by("2026-12-31").red, 2); assert.equal(files.get("reports/2026-12-31.json"), file);
  assert.deepEqual([logs[0].action.S, logs[0].note.S, logs[0].by.S], ["sigmund_security_note", "2026-12-31 root-sign-in", "owner"], "the log keeps where, not the words");
  await note({ check: "refusals", note: "A page left open." }); assert.equal((await see()).days.find(day => day.date === "2026-12-31").lines.filter(item => item.own).length, 2);
  await note({ note: "" }); assert.equal((await see()).days.find(day => day.date === "2026-12-31").lines.filter(item => item.own).length, 1, "an empty note takes only that one off");
  assert.equal((await note({ check: "backup" })).status, 404, "a green line takes no note"); assert.equal((await note({ date: "2027-01-04" })).status, 404); assert.equal((await note({ note: "x".repeat(301) })).status, 400);
  for (const bad of ["write to a@b.com", "from 10.1.2.3", "sk_live_" + "a1B2c3D4".repeat(4)]) assert.equal((await note({ note: bad })).status, 400, bad);
  assert.equal((await note({ requestId: "" })).status, 400); clash = true; assert.equal((await note()).status, 409); clash = false;
  rows.set(`${D.NOTES_PREFIX}2026-12`, { notes: { S: "{" } }); assert.equal((await note()).status, 503, "notes that can't be read are never written over"); assert.equal((await see()).status, 200);
  broken = true; assert.equal((await see()).status, 503); broken = false;

  // Wiring: the route, read-only rights to that folder alone, and the page.
  const index = read("infrastructure/auth-api/index.mjs"), deploy = read("aws-deploy-auth-api.ps1"), page = read("assets/ops-security-days.js"), html = read("ops.html");
  assert.match(index, /const daysResponse = await securityDays\.handle\(event, method, path\)/); assert.doesNotMatch(read("infrastructure/auth-api/security-days.mjs"), /PutObject|DeleteObject/);
  assert.match(deploy, /Sid = "SecurityReports"; Effect = "Allow"; Action = @\("s3:GetObject"\); Resource = "arn:aws:s3:::danzstak-sigmund-private\/reports\/\*"/);
  assert.match(deploy, /Sid = "SecurityReportList"; Effect = "Allow"; Action = @\("s3:ListBucket"\); Resource = "arn:aws:s3:::danzstak-sigmund-private"; Condition = @\{ StringLike = @\{ "s3:prefix" = "reports\/\*" \} \}/);
  assert.match(html, /assets\/ops-security-days\.js\?v=\d+/); assert.match(html, /<div id="opsSecDays"[^>]* hidden>/); assert.ok(read("service-worker.js").includes('"/assets/ops-security-days.js"')); assert.doesNotMatch(page, /innerHTML/);
  assert.match(read("assets/ops-sigmund.js"), /danzstakSecurityDays\?\.show\(Boolean\(security\), check =>/);
  // Every line and every check in the four languages, and every check and reason the morning run can write has its words.
  const table = key => Function(`return (${page.match(new RegExp(`const ${key} = (\\{[\\s\\S]*?\\n  \\});`))[1]})`)(), words = { W: table("W"), LOOKS: table("LOOKS"), NOTES: table("NOTES") };
  for (const [set, rows4] of Object.entries(words)) for (const [key, four] of Object.entries(rows4)) { assert.equal(four.length, 4, `${set}.${key}`); assert.ok(four.every(Boolean)); const holes = text => (text.match(/\{\w+\}/g) || []).sort().join(); assert.ok(four.every(text => holes(text) === holes(four[0])), `${set}.${key}`); }
  const run = read("infrastructure/auth-api/sigmund-security.mjs"), used = new Set([...run.matchAll(/(?:line|askOwner|compare|compareList)\("[a-z]+", "([a-z-]+)"/g)].map(match => match[1]));
  for (const check of used) assert.ok(words.LOOKS[check], `no words for ${check}`); assert.ok(used.size > 25);
  for (const [, code] of run.matchAll(/(?:note: |\? |: )"([A-Z][A-Z_]{2,})"/g)) if (!["LIVE", "TEST", "DEPLOYS", "COMPLETED"].includes(code)) assert.ok(words.NOTES[code], `no words for ${code}`);
  console.log("Security by day: owner only, reports read and never written, missing days said, notes beside a line, the green row, four languages.");
})().catch(error => { console.error(error); process.exit(1); });
