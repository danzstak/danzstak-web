"use strict";
// What Sigmund couldn't answer is counted by topic, never the words or who asked (docs/tasks/80-sigmund-manager.md, part 3).
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), gap = value => S.cleanAnswer({ answer: "A", sources: [], gap: value }, 0).gap;
  assert.deepEqual([gap("visas"), gap("none"), gap("my secret question"), gap(undefined)], ["visas", "", "", ""]);
  const C = class { constructor(input) { this.input = input; } }, sent = []; let answer = { answer: "I couldn't find that.", confidence: "likely", sources: [], form: 0, gap: "visas" };
  const llm = { complete: async ({ purpose }) => ({ json: purpose === "extract" ? { music: true, search: "" } : answer, model: "claude-sonnet-5-5", usage: { input: 10, output: 10 } }) };
  const handler = S.createSigmund({ db: { send: async command => { sent.push(command.input); return {}; } }, commands: { GetItemCommand: C, UpdateItemCommand: C, PutItemCommand: C, QueryCommand: C }, authenticate: async () => "member-77", corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "t", llm, clock: () => Date.parse("2026-12-28T20:00:00Z") });
  const ask = question => handler({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "en" }) }), counted = () => sent.filter(input => JSON.stringify(input.Key || "").includes("GAPS"));
  const out = await ask("do i need a visa to play in Wakanda with my zither"); assert.equal(out.statusCode, 200, out.body); assert.equal(counted().length, 1); assert.doesNotMatch(out.body, /"gap"/);
  const kept = JSON.stringify(counted()[0]); assert.match(kept, /SIGMUND#GAPS#2026-12-28/); assert.match(kept, /topic_visas/); assert.doesNotMatch(kept, /member-77|zither|Wakanda/);
  answer = { ...answer, gap: "none" }; await ask("how do i get booked"); assert.equal(counted().length, 1, "an answered question isn't counted");
  answer = { ...answer, gap: "visas" }; await handler.answer({ question: "do i need a visa", signedIn: true }); await handler.answer({ question: "do i need a visa" }); assert.equal(counted().length, 1, "not the tests, not the connector");
  assert.match(fs.readFileSync("privacy.html", "utf8"), /When Sigmund can’t answer a question, we add one to a count for its topic, such as “visas”\. We keep the topic and the number, never your words or who asked\./);
  console.log("PASS what he couldn't answer: a topic and a number, never the words or who asked");
})().catch(error => { console.error(error); process.exitCode = 1; });
