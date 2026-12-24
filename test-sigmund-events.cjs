"use strict";
// Owner 23 Dec 2026, a former CMP: "sigmund should be a cmp from the event industry council", "sigmund should ace those courses".
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const E = await import("./infrastructure/auth-api/sigmund-events.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  // One lesson for each of the twelve domains of the 2025 standards, and weather; every one says where it comes from.
  assert.deepEqual(E.EVENT_COURSE.map(item => item.domain), ["Strategic Planning", "Project Management", "Sustainability and Social Impact Plan", "Risk Management Plan", "Weather", "Financial Management", "Talent Management", "Stakeholder Management", "Event Design", "Site Management", "Marketing and Communications", "Technology Integration", "Evaluation Process"]);
  for (const item of E.EVENT_COURSE) {
    assert.ok(item.from.length && item.from.every(from => from === "craft" || /^https:\/\/www\.(hse\.gov\.uk|weather\.gov|ada\.gov|osha\.gov)\//.test(from)), item.domain);
    if (/\bUS\b|dBA|thunder/i.test(item.text)) assert.ok(item.from.some(from => from !== "craft"), `${item.domain}: a rule needs its official page`);
  }
  const course = E.EVENT_COURSE.map(item => item.text).join(" ");
  for (const [what, pattern] of Object.entries({ "goals with numbers": /two or three goals with a number and a date/, "show-stop": /who can call it/, "thunder": /at least 30 minutes after the last thunder/, "tents": /tents and open shelters do not protect/, "wind never guessed": /never guess a number/, "exits": /every exit is unlocked and clear/, "capacity never his": /never by you/, "attrition": /Attrition is what you owe/, "access": /no higher price than others in the same section/, "volunteers": /Volunteers never replace trained security/ })) assert.match(course, pattern, what);
  assert.match(S.RULES, /Never say you hold the CMP or any other certification/);

  for (const q of ["how do i plan a festival", "i want to throw my own warehouse party what permits do i need", "whats my break even at 15 a ticket", "theres lightning near our outdoor show", "who can call a show stop", "whats the fire capacity of my room", "are you a cmp", "what is attrition in a hotel contract", "how many volunteers do i need", "come organizzo un festival", "comment organiser un concert", "cómo organizar un festival"]) assert.ok(E.asksAboutEvents(q), q);
  for (const q of ["how do i get booked at festivals", "add an event on danzstak", "how do i post my show in events", "how do i sell merch at a festival", "how do i run ads for my album", "how do i set up my epk", "how do i start a newsletter", "how do i start a band", ""]) assert.equal(E.asksAboutEvents(q), false, q);

  // The sums his test marks him on are right.
  const set = JSON.parse(fs.readFileSync("tests/sigmund-eval/next-sets.json", "utf8")).sets.find(item => item.set === 12), sum = (fixed, keep, head = 0) => Math.ceil(fixed / (keep - head));
  assert.equal(sum(2000 + 800 + 1500, 18), 239); assert.equal(sum(6000, 24, 4), 300);
  for (const [question, answer] of [["venue 2000", /239 tickets/], ["fixed costs are 6000", /300 tickets/]]) assert.match(set.questions.find(q => q.question.startsWith(question)).pass_if, answer);

  // End to end: an event question carries the course, by its words or by the sorter's pick (and is then never off topic), its
  // follow-up keeps it, a vinyl question doesn't.
  const systems = []; let history = [];
  const llm = { complete: async request => { if (request.purpose === "write") systems.push(request.system); return request.purpose === "write" ? { json: { answer: "Yes.", confidence: "general", sources: [] }, usage: {} } : { json: { music: !/crushed/.test(request.user), search: "", help: [], notes: [], courses: /crushed/.test(request.user) ? ["events"] : [] }, usage: {} }; } };
  class GetItemCommand { constructor(input) { this.input = input; } } class UpdateItemCommand { constructor(input) { this.input = input; } }
  const handle = S.createSigmund({ enabled: true, log: () => {}, tableName: "t", commands: { GetItemCommand, UpdateItemCommand }, db: { send: async () => ({}) }, authenticate: async () => ({ userId: "u" }), corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), allowedOrigins: new Set(), clock: () => Date.parse("2026-12-24T07:00:00Z"), llm, memory: { history: async () => history, notes: async () => [], save: async () => {}, addNotes: async () => [] } });
  const ask = async question => (await handle({ rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "en" }) })).statusCode;
  assert.equal(await ask("how do i plan a festival"), 200); assert.equal(await ask("how do i press vinyl"), 200);
  assert.equal(await ask("people are getting crushed at the front what do i do right now"), 200, "never off topic");
  history = [{ role: "member", text: "how do i plan a festival" }, { role: "sigmund", text: "Yes." }]; assert.equal(await ask("and what about the money?"), 200);
  assert.deepEqual(systems.map(text => text.includes("your event course")), [true, false, true, true]);
  console.log("Sigmund's event course: all twelve domains and weather, official pages behind every rule, used on event questions only.");
})().catch(error => { console.error(error); process.exit(1); });
