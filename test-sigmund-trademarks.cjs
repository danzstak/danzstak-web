"use strict";
// Owner 26 Dec 2026: "sigmund should know how to file trademarks"; "sigmund should open ext and fill out the forms". And no broken sentence where a source number stood as a word.
const assert = require("node:assert/strict");
(async () => {
  const T = await import("./infrastructure/auth-api/sigmund-trademarks.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs"), sites = require("./extensions/sigmund/sites.js"), told = T.trademarkKnowledge();
  assert.equal(T.TRADEMARK_COURSE.length, 11); for (const item of T.TRADEMARK_COURSE) for (const from of item.from) assert.ok(from === "craft" || /^https:\/\/www\.(uspto\.gov|wipo\.int)\//.test(from), item.id);
  for (const pattern of [/\$350 for each class/, /Never say a name is free/, /never choose the owner, the class or the filing basis/, /never sign or pay/, /UIBM in Italy/, /3 x \$350 = \$1,050/, /write \\?"you decide\\?" for owner, class and basis/, /under penalty of law/, /never asks for payment by phone/]) assert.match(told, pattern);
  for (const q of ["how do i trademark my band name", "got a letter saying pay $980 to register my trademark or i lose it, is it real", "our trademark was registered july 2018", "come registro il nome della band in italia", "comment déposer le nom du groupe", "can i use ® on shirts"]) assert.ok(T.asksAboutTrademarks(q), q);
  for (const q of ["how do i press vinyl", "where do i register my songs", "how do i register for a festival", ""]) assert.ok(!T.asksAboutTrademarks(q), q);
  // The trademark office's site: opened, never filled, copy buttons only.
  assert.equal(sites.reason("https://trademarkcenter.uspto.gov/"), "unread"); assert.equal(sites.reason("https://uspto.gov.example/"), "");
  // End to end: the course comes with the question, and not with others.
  const systems = [], C = class { constructor(input) { this.input = input; } }, llm = { complete: async request => { if (request.purpose === "write") systems.push(request.system); return { json: request.purpose === "write" ? { answer: "Yes.", confidence: "guess", sources: [], form: 0, gap: "none" } : { music: true, search: "" }, usage: {} }; } };
  const handler = S.createSigmund({ log: () => {}, db: { send: async () => ({}) }, commands: { GetItemCommand: C, UpdateItemCommand: C, PutItemCommand: C, QueryCommand: C }, authenticate: async () => null, corsHeaders: () => ({}), tableName: "t", llm }); await handler.answer({ question: "how do i trademark my band name" }); await handler.answer({ question: "how do i press vinyl" });
  assert.deepEqual(systems.map(text => text.includes("What you learned about trademarks")), [true, false]);

  const from = [{ kind: "web", url: "https://www.uspto.gov/a" }, { kind: "web", site: "ftc.gov", url: "https://ftc.gov/" }, { kind: "help", title: "x" }], say = answer => S.cleanAnswer({ answer, sources: [1], confidence: "checked" }, 3, from).answer;
  for (const [given, wanted] of [["Sources [1] and [2] describe this exact scam.", "uspto.gov & ftc.gov describe this exact scam."], ["[1] says it is not a registry.", "uspto.gov says it is not a registry."], ["It's fake. [2] adds that others exist.", "It's fake. ftc.gov adds that others exist."], ["According to [1], it costs $350 [1].", "According to uspto.gov, it costs $350."], ["Selon [3], oui.", "Selon DanzStak Help, oui."], ["- [1] says so\n- Search first [1]", "- uspto.gov says so\n- Search first"],
    ["It costs $350 [2] and more for extras.", "It costs $350 and more for extras."], ["The fee is $350 [1][2]. Pay by card. [1] Then wait.", "The fee is $350. Pay by card. Then wait."], ["Fees went up [1, 2]", "Fees went up"], ["Doors at 8 and [your price] to pay.", "Doors at 8 and [your price] to pay."]]) assert.equal(say(given), wanted);
  console.log("PASS trademarks: the office's own steps and fees, never a promise or a signature, its site never filled; source numbers never break a sentence");
})().catch(error => { console.error(error); process.exitCode = 1; });
