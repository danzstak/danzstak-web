"use strict";
// The closing check of a deploy, against a pretend server: a path that isn't live yet is only named in a practice run and fails the real one; anything else that is
// wrong fails both (28 Dec 2026).
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "scripts/deploy-smoke.cjs"), "utf8").replace(/^#!.*/, "");
async function run(dry, broken) {
  const said = [], process = { env: { DRY_RUN: String(dry) }, argv: [], exitCode: 0 }; let done;
  const finished = new Promise(resolve => { done = resolve; }), text = source.replace(/\nmain\(\);\s*$/, "\nDONE(main());\n"); assert.notEqual(text, source);
  const answer = url => broken[new URL(url).pathname] || [401, '{"error":"Authentication required"}'];
  vm.runInNewContext(text, { process, require, URL, AbortController, clearTimeout: () => {}, setTimeout: (go, ms) => { if (ms < 10000) go(); }, Date, console: { log: line => said.push(line), error: line => said.push(line) }, fetch: async url => { const [status, body] = answer(url); return { status, text: async () => body }; }, DONE: done });
  await finished; return { line: name => said.find(one => one.includes(`GET ${name} ->`)) || "", code: process.exitCode, failed: said.filter(one => one.startsWith("FAIL")).length };
}
(async () => {
  const missing = { "/machine": [404, '{"error":"Not found"}'] }, down = { "/machine": [500, "{}"] };
  const base = await run(true, {}), practice = await run(true, missing), real = await run(false, missing), broken = await run(true, down);
  assert.match(base.line("/machine"), /^PASS/); assert.match(practice.line("/machine"), /^WAIT.*not live yet/); assert.equal(practice.failed, base.failed); assert.match(real.line("/machine"), /^FAIL/); assert.equal(real.failed, base.failed + 1); assert.match(broken.line("/machine"), /^FAIL/); assert.equal(real.code, 1);
  console.log("PASS deploy smoke: a new path is only named in a practice run, and must answer in the real one");
})().catch(error => { console.error(error); process.exit(1); });
