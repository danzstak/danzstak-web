"use strict";
// Sigmund's exam on other writing models (sigmund-model-test.mjs): one question, one setup, its own stop, never from the site, never for members.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-model-test.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs"), A = await import("./infrastructure/auth-api/ai-epk.mjs");
  const questions = Array.from({ length: 40 }, (_, n) => ({ id: n + 1, area: "press", question: `q${n + 1}`, pass_if: `rule ${n + 1}` })), missing = () => Object.assign(new Error("x"), { name: "AccessDenied" });
  const USED = { today: "claude-sonnet-5-5" }, SETUPS = Object.keys(M.MODEL_SETUPS);
  const make = ({ cents = 5, files = {}, write = async () => {}, ...more } = {}) => {
    const asked = [], sent = [];
    const run = M.createModelTest({ questions, clock: () => 1000, costCents: () => cents, putObject: async (key, body) => { files[key] = body; }, getObject: async key => { if (files[key] === undefined) throw missing(); return files[key]; },
      brainFor: async setup => ({ complete: async request => { sent.push({ ...request, model: setup.writeModel || USED.today, effort: setup.writeEffort || "low" }); if (request.purpose === "write") await write(setup); return { json: { answer: "words", confidence: "sure", sources: [1] }, model: setup.writeModel || USED.today, usage: { input: 10, output: 5 } }; } }),
      answer: async request => { asked.push(request); await request.brain.complete({ purpose: "extract", maxTokens: 800 }); await request.brain.complete({ purpose: "write", system: "rules", user: "pages", schema: {}, maxTokens: 1600 }); return { status: 200, data: {} }; }, ...more });
    return { run: (id, name = "dec") => run({ source: "danzstak.modeltest", run: name, id }), files, asked, sent, kept: () => JSON.parse(files[`${M.MODEL_TEST_PREFIX}dec.json`]) };
  };
  // Only a direct call; never a web request that says so.
  assert.equal(M.isModelTestInvoke({ source: "danzstak.modeltest" }), true); for (const event of [null, {}, { source: "danzstak.modeltest", rawPath: "/x" }, { source: "danzstak.modeltest", requestContext: {} }]) assert.equal(M.isModelTestInvoke(event), false);
  // He gathers once; every setup gets the very same request, and only the new ones get room to think.
  const a = make(); await a.run(1); const writes = a.sent.filter(item => item.purpose === "write"); assert.equal(a.sent.length - writes.length, 1); assert.equal(a.asked[0].signedIn, true);
  assert.deepEqual(writes.map(item => [item.model, item.effort, item.maxTokens]), [["claude-sonnet-5-5", "low", 1600], ["claude-sonnet-5-6", "medium", 1600 + M.MODEL_THINKING_ROOM], ["claude-opus-5-6", "low", 1600 + M.MODEL_THINKING_ROOM], ["claude-opus-5-6", "medium", 1600 + M.MODEL_THINKING_ROOM]]); for (const item of writes) assert.deepEqual([item.system, item.user], ["rules", "pages"]);
  const first = a.kept().questions[0]; assert.deepEqual(Object.keys(first.drafts), SETUPS); assert.equal(first.drafts["opus-low"].answer, "words"); assert.equal(first.given, "pages"); assert.equal(first.cents, 25); assert.equal(a.kept().cents, 25);
  // A question sent twice (a repeated call) is asked once; made-up names go nowhere.
  assert.deepEqual(await a.run(1), { stopped: "done" }); for (const [id, name] of [[999], [3, "../x"], [undefined]]) assert.deepEqual(await a.run(id, name), { stopped: "unknown" }); assert.equal(a.asked.length, 1);
  // One that fails or is too slow is marked so and the others still count.
  const b = make({ byMs: 30, write: async ({ writeEffort, writeModel }) => { if (writeModel === "claude-sonnet-5-6") throw new Error("The AI answer was cut off."); if (writeModel && writeEffort === "medium") await new Promise(done => setTimeout(done, 90)); } }); await b.run(1);
  assert.deepEqual(SETUPS.map(setup => b.kept().questions[0].drafts[setup].result), ["answered", "failed", "answered", "too slow"]); assert.equal(b.kept().questions[0].cents, 35); await new Promise(done => setTimeout(done, 90)); assert.equal(b.kept().questions[0].drafts["opus-medium"].result, "too slow");
  // The stop: 15 dollars a run, also when questions never come back; an unread file is never written over.
  const c = make({ cents: 20 }); let last; for (let id = 1; id <= 40; id += 1) last = await c.run(id); assert.deepEqual(last, { stopped: "cost" }); assert.ok(c.kept().cents <= M.MODEL_TEST_CENTS + 100, String(c.kept().cents));
  const d = make({ answer: () => new Promise(() => {}) }); d.run(1); await new Promise(done => setTimeout(done, 20)); assert.equal(d.kept().questions[0].result, "unfinished"); assert.equal(d.kept().cents, M.MODEL_TEST_RESERVE);
  const e = make({ getObject: async () => { throw Object.assign(new Error("x"), { name: "SlowDown" }); } }); await assert.rejects(e.run(1)); assert.deepEqual(Object.keys(e.files), []);
  // The request itself: today's stays at low effort, a new one gets its own; a wrong shape is an error.
  const bodies = [], llm = (more, stop = "end_turn") => A.anthropicLlm({ apiKey: "k", ...more, fetcher: async (_, options) => { bodies.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ stop_reason: stop, content: [{ type: "text", text: "{}" }] }) }; } });
  await llm({}).complete({ purpose: "write", maxTokens: 10 }); await llm({ writeModel: "claude-opus-5-6", writeEffort: "medium" }).complete({ purpose: "write", maxTokens: 10 }); await llm({ writeModel: "claude-opus-5-6" }).complete({ purpose: "extract", maxTokens: 10 });
  assert.deepEqual(bodies.map(body => [body.model, body.output_config.effort, body.fallbacks]), [["claude-sonnet-5-5", "low", "default"], ["claude-opus-5-6", "medium", "default"], ["claude-haiku-4-5", undefined, undefined]]); await assert.rejects(llm({}, "schema_enforcement_failed").complete({ purpose: "write", maxTokens: 10 }), /shape/);
  // Another model reaches only a caller that counts its own cost: the real answer path takes it, members' and the connector's don't.
  const seen = [], brain = name => ({ complete: async ({ purpose }) => { seen.push(`${name} ${purpose}`); throw new Error("stop"); } });
  const sigmund = S.createSigmund({ enabled: true, llm: async () => brain("own"), db: { send: async () => ({}) }, commands: new Proxy({}, { get: () => class {} }), tableName: "t", corsHeaders: () => ({}), authenticate: async () => null, log: () => {} });
  await sigmund.answer({ question: "How do I get a gig in Berlin?", brain: brain("test"), charge: async () => {} }).catch(() => {}); await sigmund.answer({ question: "How do I get a gig in Berlin?", brain: brain("test") }).catch(() => {}); assert.deepEqual([seen[0], seen.at(-1)], ["test extract", "own extract"]);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"); assert.deepEqual(index.match(/aiLlmFor\?\.\(\w+\)/g).sort(), ["aiLlmFor?.(ANSWER_MODEL)", "aiLlmFor?.(setup)"], "the model test, and his answers on the owner's yes (27 Dec 2026)"); assert.match(index, /isModelTestInvoke\(event\) \? await modelTest\(\)\(event\)/);
  console.log("PASS Sigmund's model test: one search, the same request to every setup, its own stop, never from the site, never for members");
})().catch(error => { console.error(error); process.exit(1); });
