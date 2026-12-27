"use strict";
// Owner 23 Dec 2026: "sigmund should learn everythingfrom the public relations society of america", "and should learn everything for an apr".
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const A = await import("./infrastructure/auth-api/sigmund-apr.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  // PRSA's six objectives (July 2024) and their weights, which add up to the whole exam.
  assert.deepEqual(A.APR_COURSE.filter(item => item.weight).map(item => item.weight), [30, 15, 15, 5, 20, 15]);
  assert.equal(A.APR_COURSE.reduce((sum, item) => sum + item.weight, 0), 100);
  for (const item of A.APR_COURSE) assert.ok(item.from[0] === A.KSAS && item.from.length > 1, item.objective);
  const course = A.APR_COURSE.map(item => item.text).join(" "), told = A.aprKnowledge();
  for (const [what, pattern] of Object.entries({ "four steps": /research, plan, do, evaluate/, "objective": /which people, what change, how much and by when/, "own poll": /speaks only for them/, "no AVE": /Never price coverage as if it were an advert/, "six values": /advocacy, honesty, expertise, independence, loyalty and fairness/, "gifts": /small, legal and rare/, "fair use": /no safe number of seconds/, "malice": /actual malice/, "crisis": /quick .*accurate and consistent/, "four models": /press agentry, public information, two-way asymmetrical .* two-way symmetrical/, "inside first": /hear news before the public does/ })) assert.match(course, pattern, what);
  assert.match(told, /when to see a lawyer/); assert.match(told, /never say you are an APR or speak for PRSA/); assert.match(S.RULES, /or any other certification/);
  for (const q of ["what is the apr exam", "are you an apr", "someone is lying about my band", "can i use this song, is it fair use", "we have a crisis", "goal vs objective", "write a holding statement"]) assert.ok(A.asksAboutPr(q), q);
  for (const q of ["we play on 5 apr", "apr 12 in berlin", "is apr 5 a good date", "how do i press vinyl", "whats an isrc", "how do i save a chat", ""]) assert.equal(A.asksAboutPr(q), false, q);
  // His test is weighted as PRSA weights it: fifty questions and five from DanzStak's own database.
  const set = JSON.parse(fs.readFileSync("tests/sigmund-eval/next-sets.json", "utf8")).sets.find(item => item.set === 13);
  assert.equal(set.questions.filter(q => q.area === "pr").length, 49); assert.equal(set.questions.filter(q => q.area === "database").length, 5);

  // End to end: the sorter's pick brings the course and keeps the question on topic, plain words bring it too, others don't.
  const systems = [], sorted = [];
  const llm = { complete: async request => { if (request.purpose === "write") { systems.push(request.system); return { json: { answer: "Yes.", confidence: "guess", sources: [] }, usage: {} }; } sorted.push(request); return { json: { music: /vinyl/.test(request.user), search: "", help: [], notes: [], courses: /difference between/.test(request.user) ? ["pr"] : [] }, usage: {} }; } };
  class GetItemCommand { constructor(input) { this.input = input; } } class UpdateItemCommand { constructor(input) { this.input = input; } }
  const handle = S.createSigmund({ enabled: true, log: () => {}, tableName: "t", commands: { GetItemCommand, UpdateItemCommand }, db: { send: async () => ({}) }, authenticate: async () => ({ userId: "u" }), corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), allowedOrigins: new Set(), clock: () => Date.parse("2026-12-24T07:00:00Z"), llm });
  const ask = async question => (await handle({ rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "en" }) })).statusCode;
  for (const q of ["whats the difference between a goal and an aim", "is this libel", "how do i press vinyl"]) assert.equal(await ask(q), 200, q);
  assert.deepEqual(systems.map(text => text.includes("your public relations course")), [true, true, false]);
  assert.ok(sorted[0].schema.required.includes("courses")); assert.deepEqual(sorted[0].schema.properties.courses.items.enum, ["press", "pr", "events", "platforms", "writing", "trademarks", "security", "life", "start"]); assert.match(sorted[0].system, /An act looking for gigs isn't events/);
  console.log("Sigmund's public relations course: the six APR objectives, picked by meaning, no letters claimed.");
})().catch(error => { console.error(error); process.exit(1); });
