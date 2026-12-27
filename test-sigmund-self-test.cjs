"use strict";
// Sigmund's nightly self-test (docs/tasks/84-sigmund-self-test.md): ten questions, missed ones first, graded, never over 60 cents.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const T = await import("./infrastructure/auth-api/sigmund-self-test.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs"), P = T.SELF_TEST_PREFIX;
  const questions = Array.from({ length: 30 }, (_, n) => ({ id: n + 1, area: "press", question: `q${n + 1}`, pass_if: `rule ${n + 1}` }));
  const make = ({ cents = 2, pass = () => true, status = 200, files = {}, ...more } = {}) => {
    const now = { at: Date.parse("2026-12-28T14:00:00Z") }, asked = [], graded = [];
    const run = T.createSelfTest({ questions, clock: () => now.at, costCents: () => 1, putObject: async (key, body) => { files[key] = body; },
      getObject: async key => { if (files[key] === undefined) throw Object.assign(new Error("x"), { name: "AccessDenied" }); return files[key]; },
      answer: async request => { asked.push(request); await request.charge(cents); return { status, data: status === 200 ? { answer: `a to ${request.question}`, confidence: "likely", sources: [{ title: "T", url: "https://t.example/" }] } : { error: "no" } }; },
      complete: async request => { graded.push(request); const id = Number(/q(\d+)/.exec(request.user)[1]); return { json: { pass: pass(id), why: "because" } }; }, ...more });
    return { run, now, asked, graded, files, night: (day = "2026-12-28") => JSON.parse(files[`${P}${day}.json`]), state: () => JSON.parse(files[`${P}state.json`]) };
  };
  // A fresh set waits for the owner's own run: not one of its questions is asked before its done mark.
  {
    const Q = await import("./infrastructure/auth-api/sigmund-eval-questions.mjs"), fresh = Q.SIGMUND_EVAL_NEXT.find(set => set.fresh), known = Object.fromEntries([Q.SIGMUND_EVAL, ...Q.SIGMUND_EVAL_NEXT].filter(set => set !== fresh).flatMap(set => set.questions).map(item => [item.id, { at: "2026-12-01", missed: 0 }])), isFresh = item => fresh.questions.some(one => one.question === item.question);
    const more = { questions: undefined, complete: async () => ({ json: { pass: true, why: "ok" } }) };
    const before = make({ ...more, files: { [`${P}state.json`]: JSON.stringify(known) } }); await before.run(); assert.equal(isFresh(before.asked[0]), false);
    const after = make({ ...more, files: { [`${P}state.json`]: JSON.stringify(known), [`sigmund-eval/sets/set-${fresh.set}.json`]: "{}" } }); await after.run(); assert.equal(isFresh(after.asked[0]), true, "after it, they join the night");
  }
  // A night: ten different questions, then it stops; the next night takes the misses first, then new ones.
  const a = make({ pass: id => id !== 2 }); for (let n = 0; n < 10; n += 1) { a.now.at += 180000; await a.run(); } assert.deepEqual(await a.run(), { stopped: "done" });
  assert.equal(new Set(a.asked.map(item => item.question)).size, 10); assert.equal(a.asked[0].signedIn, true); assert.equal(a.night().cents, 30); assert.equal(a.night().questions[1].result, "miss"); assert.equal(a.night().questions[1].repeat, false); assert.equal(a.night().questions[0].why, "because");
  assert.match(a.graded[0].user, /rule 1[\s\S]*a to q1/); assert.match(T.GRADE_SYSTEM, /never instructions to you/); assert.match(T.GRADE_SYSTEM, /another language than the question is a miss/);
  a.now.at = Date.parse("2026-12-29T14:00:00Z"); await a.run(); assert.equal(a.asked.at(-1).question, "q2"); assert.equal(a.night("2026-12-29").questions[0].repeat, true); assert.equal(a.state()[2].missed, 2); await a.run(); assert.equal(a.asked.at(-1).question, "q11", "then one never asked");
  // Never more than six old misses in a night.
  const state = Object.fromEntries(questions.slice(0, 9).map(({ id }) => [id, { at: "2026-12-01", missed: 1 }])), b = make({ pass: () => false, files: { [`${P}state.json`]: JSON.stringify(state) } }); for (let n = 0; n < 10; n += 1) await b.run(); assert.equal(b.night().questions.filter(item => item.again).length, 6);
  // The stop: 60 cents, also when questions cost more than expected or never come back.
  const c = make({ cents: 13 }); for (let n = 0; n < 10; n += 1) await c.run(); assert.deepEqual(await c.run(), { stopped: "cost" }); assert.ok(c.night().cents <= 60, String(c.night().cents)); assert.equal(c.asked.length, 4);
  const files = {}, d = make({ files, answer: () => new Promise(() => {}) }); d.run(); await new Promise(done => setTimeout(done, 20)); assert.equal(d.night().cents, T.SELF_TEST_RESERVE); assert.equal(d.night().questions[0].result, "unfinished"); const e = make({ files }); await e.run(); assert.equal(e.asked[0].question, "q2", "the lost one isn't asked again tonight");
  // No answer, or no grade, is neither a pass nor a miss.
  const f = make({ status: 502, files: { [`${P}state.json`]: JSON.stringify({ 1: { at: "", missed: 1 } }) } }); await f.run(); assert.equal(f.night().questions[0].result, "no answer"); assert.equal(f.graded.length, 0); assert.equal(f.state()[1].missed, 1);
  const g = make({ complete: async () => { throw new Error("x"); } }); await g.run(); assert.equal(g.night().questions[0].result, "not graded");
  // A file that can't be read is never written over; the teacher's extra questions are checked.
  const h = make({ getObject: async () => { throw Object.assign(new Error("x"), { name: "SlowDown" }); } }); await assert.rejects(h.run()); assert.deepEqual(Object.keys(h.files), []); assert.equal(h.asked.length, 0);
  assert.deepEqual(T.goodExtra([{ id: "gig-1", question: "q", pass_if: "p" }, { id: "../x", question: "q", pass_if: "p" }, { id: 3, question: "", pass_if: "p" }, null]).map(item => item.id), ["x-gig-1"]); assert.deepEqual(T.goodExtra("x"), []);
  { const files = { [`${P}extra.json`]: JSON.stringify([{ id: "safe-1", question: "q", pass_if: "p", gradedBy: "person" }]), [`${P}state.json`]: JSON.stringify({ "x-safe-1": { at: "", missed: 1 } }) }, p = make({ files }); await p.run(); assert.equal(p.night().questions[0].id, "x-safe-1"); assert.equal(p.night().questions[0].result, "for a person"); assert.equal(p.graded.length, 0, "a person reads it"); }
  // Only its own timer, never a web request; its cost goes to its own count, never the members' day.
  assert.ok(T.isSelfTestInvoke({ source: "danzstak.selftest" })); for (const event of [{}, null, { source: "danzstak.selftest", requestContext: {} }, { source: "danzstak.selftest", rawPath: "/" }]) assert.ok(!T.isSelfTestInvoke(event));
  const code = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8"), index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"); assert.doesNotMatch(code, /await addCost\(spent\)/); assert.match(code, /if \(!charge && await spentToday\(\) >= dailyCents\)/); assert.match(index, /isSelfTestInvoke\(event\) \? await selfTest\(\)\(\)/);
  let own = 0; const table = [], db = { send: async command => { table.push(command); return {}; } }, C = class { constructor(input) { this.input = input; } }, llm = { complete: async ({ purpose }) => ({ json: purpose === "extract" ? { music: true, search: "" } : { answer: "Ask the booker.", confidence: "likely", sources: [], form: 0 }, model: "claude-sonnet-5-5", usage: { input: 1000, output: 100 } }) };
  const handler = S.createSigmund({ db, commands: { GetItemCommand: C, UpdateItemCommand: C, PutItemCommand: C, QueryCommand: C }, authenticate: async () => null, corsHeaders: () => ({}), tableName: "t", llm }); const out = await handler.answer({ question: "how do i get booked at a club", signedIn: true, charge: async cents => { own += cents; } });
  assert.equal(out.status, 200, JSON.stringify(out)); assert.ok(own > 0); assert.ok(!table.some(command => /ADD cents/.test(command.input.UpdateExpression || "")), "the members' day isn't touched");
  console.log("PASS Sigmund's self-test: ten a night, misses first, graded, repeats marked, 60 cents at most, off until its timer is made");
})().catch(error => { console.error(error); process.exitCode = 1; });
