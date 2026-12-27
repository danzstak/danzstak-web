"use strict";
// The owner's "Run the test" (finder.md Part 24): Sigmund answers the 55 listing-test questions one call at a time, as a
// signed-in member would be answered, and the answers are saved in the private bucket at sigmund-eval/<date>.json.
// Owner only; the Auth API may read and write only that prefix; the questions it ships equal tests/sigmund-eval.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const E = await load("infrastructure/auth-api/sigmund-eval.mjs");
  const Q = await load("infrastructure/auth-api/sigmund-eval-questions.mjs");
  const json = JSON.parse(fs.readFileSync("tests/sigmund-eval/questions.json", "utf8"));
  assert.deepEqual(JSON.parse(JSON.stringify(Q.SIGMUND_EVAL)), json, "the Auth API's copy equals tests/sigmund-eval/questions.json: copy it again after a change");
  assert.equal(json.questions.length, 55);
  assert.equal(E.EVAL_PASS, 50);
  assert.equal(E.EVAL_STREAK, 7, "owner 20 Dec: 50 of 55 for 7 tests in a row");
  assert.ok(json.questions.filter(q => q.area === "database").length >= 5, "at least five database questions");
  assert.equal(new Set(json.questions.map(q => q.question.toLowerCase())).size, 55, "no question asked twice");
  // The queued sets (owner 20 Dec: "put like 5 test in there"; set 10 is the first weekly course test, owner 21 Dec): set 5 here, sets 6-15 in next-sets.json (11 is the publicist course test, owner 23 Dec; 12 the event and 13 the public relations course test, same day), 55 each, numbered
  // on from set 4 (ids 221-825), at least five database questions each, and no question from any set asked twice.
  const next = JSON.parse(fs.readFileSync("tests/sigmund-eval/next-sets.json", "utf8"));
  assert.deepEqual(JSON.parse(JSON.stringify(Q.SIGMUND_EVAL_NEXT)), next.sets, "the Auth API's copy equals tests/sigmund-eval/next-sets.json: copy it again after a change");
  const queue = [json, ...next.sets];
  assert.deepEqual(queue.map(item => item.set), [5, 6, 7, 8, 9, 10, 11, 14, 15, 12, 13], "15 before 12 and 13");
  assert.deepEqual(queue.filter(item => item.used).map(item => item.set), [14], "14 was read in the model test: never served again"); assert.deepEqual(queue.filter(item => item.fresh).map(item => item.set), [15]);
  assert.deepEqual(queue.flatMap(item => item.questions.map(q => q.id)).sort((a, b) => a - b), Array.from({ length: 605 }, (_, i) => 221 + i));
  for (const item of queue) {
    assert.equal(item.questions.length, 55, `set ${item.set} has 55 questions`);
    // Set 14 tests the owner's goals; its look-ups are filed under booking and press.
    if (![14, 15].includes(item.set)) assert.ok(item.questions.filter(q => q.area === "database").length >= 5, `set ${item.set} has at least five database questions`);
  }
  const kept = [1, 2, 3, 4].flatMap(n => JSON.parse(fs.readFileSync(`tests/sigmund-eval/questions-set-${n}.json`, "utf8")).questions);
  assert.deepEqual(kept.map(q => q.id), Array.from({ length: 220 }, (_, i) => 1 + i), "sets 1-4 are kept");
  const every = [...kept, ...queue.flatMap(item => item.questions)].map(q => q.question.toLowerCase());
  assert.equal(new Set(every).size, every.length, "no question asked twice in any set");

  // The run's date: today or yesterday in San Francisco, else today.
  const now = Date.parse("2026-12-19T09:00:00Z"); // 1 a.m. 19 Dec in San Francisco
  assert.equal(E.runDate("", now), "2026-12-19");
  assert.equal(E.runDate("2026-12-18", now), "2026-12-18");
  assert.equal(E.runDate("2026-12-01", now), "2026-12-19");
  assert.equal(E.runDate("../x", now), "2026-12-19");

  const stored = new Map(), asked = [];
  let owner = true;
  const handle = E.createSigmundEval({
    authenticate: async () => ({ userId: "owner" }), isOwner: async () => owner, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    answer: async request => { asked.push(request); return request.question === json.questions[0].question ? { status: 502, data: { error: "Sigmund couldn't answer." } } : { status: 200, data: { answer: "Answer.", confidence: "checked", sources: [{ kind: "web", title: "T", url: "https://x.example" }], cards: [{ kind: "club", title: "Fabric", subtitle: "London", url: "https://fabric.example", facts: "checked", email: "no@x" }] } }; },
    putObject: async (key, body) => { stored.set(key, body); }, getObject: async key => { if (!stored.has(key)) throw new Error("NoSuchKey"); return stored.get(key); },
    clock: () => now
  });
  const event = (method, body, origin = "https://danzstak.com") => ({ headers: { origin }, body: body ? JSON.stringify(body) : "" });
  assert.equal(await handle(event("GET"), "GET", "/ops/sigmund"), null, "other paths pass through");
  owner = false;
  assert.equal((await handle(event("GET"), "GET", E.EVAL_PATH)).statusCode, 403, "owner only");
  owner = true;
  assert.equal((await handle(event("GET", null, "https://evil.example"), "GET", E.EVAL_PATH)).statusCode, 403, "DanzStak's own pages only");
  const start = JSON.parse((await handle(event("GET"), "GET", E.EVAL_PATH)).body);
  assert.equal(start.ids.length, 55); assert.equal(start.set, 5, "set 5 first"); assert.deepEqual(start.ids, json.questions.map(q => q.id)); assert.equal(start.pass, 50); assert.equal(start.date, "2026-12-19");
  assert.equal(start.paceMs, 8000, "questions go 8 seconds apart: Bedrock allows this account 10 Haiku requests a minute");

  for (const id of json.questions.slice(0, 2).map(q => q.id)) {
    const out = await handle(event("POST", { action: "question", id, date: start.date }), "POST", E.EVAL_PATH);
    assert.equal(out.statusCode, 200);
  }
  assert.equal((await handle(event("POST", { action: "question", id: 999 }), "POST", E.EVAL_PATH)).statusCode, 400);
  assert.deepEqual(asked.map(request => request.signedIn), [true, true], "answered as a signed-in member would be");
  assert.ok(asked.every(request => request.language === "en"));
  const one = JSON.parse(stored.get(`sigmund-eval/2026-12-19/${json.questions[1].id}.json`));
  assert.equal(one.question, json.questions[1].question); assert.equal(one.pass_if, json.questions[1].pass_if);
  assert.equal(one.status, 200); assert.equal(one.cards[0].title, "Fabric");
  assert.ok(!JSON.stringify(one).includes("no@x"), "only the card's public fields are kept");
  assert.equal(JSON.parse(stored.get(`sigmund-eval/2026-12-19/${json.questions[0].id}.json`)).status, 502, "a failed answer is kept as failed, to be graded so");

  const saved = JSON.parse((await handle(event("POST", { action: "save", date: start.date }), "POST", E.EVAL_PATH)).body);
  assert.equal(saved.saved, "sigmund-eval/2026-12-19.json");
  assert.equal(saved.answered, 1); assert.equal(saved.missing.length, 53);
  const file = JSON.parse(stored.get("sigmund-eval/2026-12-19.json"));
  assert.equal(saved.set, 5); assert.equal(saved.done, false, "a run with questions missing doesn't finish its set");
  assert.ok(!stored.has(E.evalSetDoneKey(5)));
  assert.equal(JSON.parse((await handle(event("GET"), "GET", E.EVAL_PATH)).body).set, 5, "so the next run serves the same set");
  assert.equal(file.set, 5); assert.equal(file.about, json.about);
  assert.equal(file.total, 55); assert.equal(file.pass, 50); assert.equal(file.questions.length, 2); assert.equal(file.date, "2026-12-19");
  assert.equal(file.streakNeeded, 7, "the runs in a row needed to pass: a target, not a count");
  assert.equal(file.streak, undefined, "no field that reads like a count of runs passed");
  // Every save is also kept on its own, so two runs on one day are both there to count toward 7 in a row.
  assert.match(saved.run, /^sigmund-eval\/runs\/\d{8}T\d{6}\d*Z\.json$/);
  assert.deepEqual(JSON.parse(stored.get(saved.run)), file, "the run's own copy equals the day's file");

  // The queue: a save with every question answered marks its set done, and the next run serves the next set; a run that
  // names its set saves that set; when every set is done, the last one is served again.
  {
    const box = new Map();
    const mini = [1, 2, 3].map(set => ({ set, about: `Set ${set}.`, questions: [{ id: set * 10, area: "mixed", question: `q${set}`, pass_if: "p" }] }));
    const queued = E.createSigmundEval({
      authenticate: async () => ({ userId: "owner" }), isOwner: async () => true, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
      answer: async () => ({ status: 200, data: { answer: "Answer." } }), sets: mini,
      putObject: async (key, body) => { box.set(key, body); }, getObject: async key => { if (!box.has(key)) throw new Error("NoSuchKey"); return box.get(key); },
      clock: () => now
    });
    const go = async body => JSON.parse((await queued(event(body ? "POST" : "GET", body), body ? "POST" : "GET", E.EVAL_PATH)).body);
    for (const set of [1, 2, 3]) {
      const first = await go(null);
      assert.equal(first.set, set); assert.deepEqual(first.ids, [set * 10]);
      await go({ action: "question", id: set * 10, date: first.date });
      const out = await go({ action: "save", date: first.date, set: first.set });
      assert.equal(out.set, set); assert.equal(out.done, true); assert.equal(out.answered, 1);
      assert.equal(JSON.parse(box.get(E.evalSetDoneKey(set))).set, set);
      assert.equal(JSON.parse(box.get(out.run)).about, `Set ${set}.`);
    }
    assert.equal((await go(null)).set, 3, "all done: the last set again");
    const marks = new Map([5, 6, 7, 8, 9, 10, 11].map(set => [E.evalSetDoneKey(set), "{}"])), real = E.createSigmundEval({ authenticate: async () => ({ userId: "owner" }), isOwner: async () => true, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), answer: async () => ({}), putObject: async () => {}, getObject: async key => { if (!marks.has(key)) throw new Error("NoSuchKey"); return marks.get(key); }, clock: () => now });
    assert.equal(JSON.parse((await real(event("GET"), "GET", E.EVAL_PATH)).body).set, 15, "the owner's next Run the test is set 15");
    assert.equal((await go({ action: "save", date: "2026-12-19", set: 1 })).set, 1, "a save names its own set");
    assert.equal(E.evalSetDoneKey("../x"), "sigmund-eval/sets/set-0.json");
  }

  // Wiring: the route, the grant (that prefix only), the page.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /if \(path === EVAL_PATH\) \{ const evalResponse = await sigmundEval\(\)\(event, method, path\)/);
  assert.match(index, /answer: request => sigmundHandler\(\)\.answer\(request\)/);
  assert.match(index, /Bucket: sigmundPromptBucket, Key: key, Body: body/);
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.match(deploy, /Sid = "SigmundEval"; Effect = "Allow"; Action = @\("s3:GetObject", "s3:PutObject"\); Resource = "arn:aws:s3:::danzstak-sigmund-private\/sigmund-eval\/\*"/);
  assert.match(deploy, /Sid = "SigmundPrompt"; Effect = "Allow"; Action = @\("s3:GetObject"\); Resource = "arn:aws:s3:::danzstak-sigmund-private\/sigmund\/\*"/, "the prompt stays read only");
  assert.match(deploy, /Invoke-Change "Update managed policy \$sigmundPolicyName"/, "a changed policy gets a new version");
  const ops = fs.readFileSync("ops.html", "utf8");
  assert.match(ops, /<div id="opsSigEval" class="ops-codes__make ops-sig__eval" hidden>/);
  assert.match(ops, /<button type="button" id="opsSigEvalRun" class="ds-btn ds-btn--go">Run the test<\/button>/);
  assert.match(ops, /assets\/ops-sigmund-eval\.js\?v=\d+/);
  assert.match(fs.readFileSync("assets/ops-sigmund.js", "utf8"), /window\.danzstakOpsSigmundEval\?\.open\(askReauth\)/);
  const page = fs.readFileSync("assets/ops-sigmund-eval.js", "utf8");
  assert.match(page, /call\(\{ action: "save", date, set: start\.set \}\)/, "the save names the set the run was served");
  assert.match(page, /start\.paceMs/, "the page waits the gap the server gives between questions");
  assert.match(page, /const PATH = "\/ops\/sigmund\/eval"/);
  assert.match(page, /Tap again to run the test/, "a second tap confirms");
  for (const lang of ["it", "fr", "es"]) assert.match(page, new RegExp(`${lang}: \\{ "The listing test"`));
  console.log("Sigmund's listing test: owner only, one question a call, answered as a member, saved to sigmund-eval/<date>.json, that prefix only.");
})().catch(error => { console.error(error); process.exit(1); });
