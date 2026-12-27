"use strict";
// Sigmund's exam on other writing models (sigmund-model-test.mjs): one question, one setup, its own stop, never from the site, never for members.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-model-test.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs"), A = await import("./infrastructure/auth-api/ai-epk.mjs");
  const questions = Array.from({ length: 40 }, (_, n) => ({ id: n + 1, area: "press", question: `q${n + 1}`, pass_if: `rule ${n + 1}` })), missing = () => Object.assign(new Error("x"), { name: "AccessDenied" });
  const make = ({ cents = 5, files = {}, ...more } = {}) => {
    const asked = [], brains = [], sent = [];
    const run = M.createModelTest({ questions, clock: () => 1000, putObject: async (key, body) => { files[key] = body; }, getObject: async key => { if (files[key] === undefined) throw missing(); return files[key]; },
      brainFor: async setup => { brains.push(setup); return { complete: async request => { sent.push(request); return { json: {}, model: setup.writeModel || "claude-sonnet-5-5", usage: { input: 10, output: 5 } }; } }; },
      answer: async request => { asked.push(request); await request.brain.complete({ purpose: "extract", maxTokens: 800 }); await request.brain.complete({ purpose: "write", maxTokens: 1600 }); await request.charge(cents); return { status: 200, data: { answer: `a to ${request.question}`, confidence: "sure", sources: [] } }; }, ...more });
    return { run: (setup, id, name = "dec") => run({ source: "danzstak.modeltest", run: name, setup, id }), files, asked, brains, sent, lane: setup => JSON.parse(files[`${M.MODEL_TEST_PREFIX}dec/${setup}.json`]) };
  };
  // Only a direct call; never a web request that says so.
  assert.equal(M.isModelTestInvoke({ source: "danzstak.modeltest" }), true); for (const event of [null, {}, { source: "danzstak.modeltest", rawPath: "/x" }, { source: "danzstak.modeltest", requestContext: {} }]) assert.equal(M.isModelTestInvoke(event), false);
  const a = make(); await a.run("opus-medium", 1); await a.run("today", 1); await a.run("opus-medium", 2);
  assert.deepEqual(a.brains, [{ writeModel: "claude-opus-5-6", writeEffort: "medium" }, {}, { writeModel: "claude-opus-5-6", writeEffort: "medium" }]); assert.equal(a.asked[0].signedIn, true);
  assert.deepEqual(a.sent.slice(0, 4).map(item => item.maxTokens), [800, 1600 + M.MODEL_THINKING_ROOM, 800, 1600], "room to think for the new ones, today's as it is");
  assert.equal(a.lane("opus-medium").answers.length, 2); assert.equal(a.lane("opus-medium").cents, 10); assert.equal(a.lane("opus-medium").answers[0].model, "claude-opus-5-6"); assert.equal(a.lane("today").answers[0].answer, "a to q1");
  // A question sent twice (a repeated call) is answered once; made-up names go nowhere.
  assert.deepEqual(await a.run("opus-medium", 2), { stopped: "done" }); for (const [setup, id, name] of [["fable", 1], ["constructor", 1], ["today", 999], ["today", 3, "../x"]]) assert.deepEqual(await a.run(setup, id, name), { stopped: "unknown" }); assert.equal(a.asked.length, 3);
  // The stops: 15 dollars for all lanes together, also when answers fail or never come back.
  assert.equal(Object.values(M.MODEL_SETUPS).reduce((sum, item) => sum + item.stopCents, 0), 1500);
  const b = make({ cents: 60 }); let last; for (let id = 1; id < 40; id += 1) last = await b.run("today", id); assert.deepEqual(last, { stopped: "cost" }); assert.ok(b.lane("today").cents <= 300 + 60);
  const c = make({ answer: async () => { throw new Error("x"); } }); assert.equal((await c.run("today", 1)).result, "no answer"); assert.equal(c.lane("today").cents, M.MODEL_TEST_RESERVE);
  const files = {}, d = make({ files, answer: () => new Promise(() => {}) }); d.run("today", 1); await new Promise(done => setTimeout(done, 20)); assert.equal(d.lane("today").answers[0].result, "unfinished"); assert.equal(d.lane("today").cents, M.MODEL_TEST_RESERVE);
  const e = make({ getObject: async () => { throw Object.assign(new Error("x"), { name: "SlowDown" }); } }); await assert.rejects(e.run("today", 1)); assert.deepEqual(Object.keys(e.files), [], "an unread file is never written over");
  // The request itself: today's stays at low effort, a new one gets its own; a wrong shape is an error.
  const bodies = [], llm = (more, stop = "end_turn") => A.anthropicLlm({ apiKey: "k", ...more, fetcher: async (_, options) => { bodies.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ stop_reason: stop, content: [{ type: "text", text: "{}" }] }) }; } });
  await llm({}).complete({ purpose: "write", maxTokens: 10 }); await llm({ writeModel: "claude-opus-5-6", writeEffort: "medium" }).complete({ purpose: "write", maxTokens: 10 }); await llm({ writeModel: "claude-opus-5-6" }).complete({ purpose: "extract", maxTokens: 10 });
  assert.deepEqual(bodies.map(body => [body.model, body.output_config.effort, body.fallbacks]), [["claude-sonnet-5-5", "low", "default"], ["claude-opus-5-6", "medium", "default"], ["claude-haiku-4-5", undefined, undefined]]); await assert.rejects(llm({}, "schema_enforcement_failed").complete({ purpose: "write", maxTokens: 10 }), /shape/);
  // Another model reaches only a caller that counts its own cost: the real answer path takes it, members' and the connector's don't.
  const seen = [], brain = name => ({ complete: async ({ purpose }) => { seen.push(`${name} ${purpose}`); throw new Error("stop"); } });
  const sigmund = S.createSigmund({ enabled: true, llm: async () => brain("own"), db: { send: async () => ({}) }, commands: new Proxy({}, { get: () => class {} }), tableName: "t", corsHeaders: () => ({}), authenticate: async () => null, log: () => {} });
  await sigmund.answer({ question: "How do I get a gig in Berlin?", brain: brain("test"), charge: async () => {} }).catch(() => {}); await sigmund.answer({ question: "How do I get a gig in Berlin?", brain: brain("test") }).catch(() => {}); assert.deepEqual([seen[0], seen.at(-1)], ["test extract", "own extract"]);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"); assert.equal(index.match(/aiLlmFor\?\.\(/g).length, 1, "the model test alone"); assert.match(index, /isModelTestInvoke\(event\) \? await modelTest\(\)\(event\)/);
  console.log("PASS Sigmund's model test: one question on one setup, its own stop, never from the site, never for members");
})().catch(error => { console.error(error); process.exit(1); });
