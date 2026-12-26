"use strict";
// Owner 23 Dec 2026: "Sigmund needs to be as smart at being a publists as a music professional", "Sigmund should take publists courses".
const assert = require("node:assert/strict");

(async () => {
  const P = await import("./infrastructure/auth-api/sigmund-publicist.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  const course = P.PUBLICIST_COURSE.map(item => item.text).join(" ");
  // The six misses of 26 Dec 2026, set 11: links not attachments, newspapers, the promoter first, the count, no source numbers.
  assert.match(P.PUBLICIST_RULE, /both go as links, never attachments/); assert.match(P.PUBLICIST_RULE, /"papers" means newspapers/); assert.ok(P.asksAboutPress("what do i send papers the week of the gig")); assert.match(P.lessons("tour-press"), /agree them with the promoter first/); assert.match(P.lessons("pitch"), /photographer's name/);
  const say = text => S.cleanAnswer({ answer: text, confidence: "likely", sources: [] }, 0).answer, four = "\n- A\n- B\n- C\n- D\nRead each page.";
  assert.equal(say("Here are five outlets, all checked." + four), "Here are four outlets, all checked." + four); assert.equal(say("Here are 5 outlets." + four), "Here are 4 outlets." + four); assert.equal(say("Ecco cinque riviste." + four), "Ecco quattro riviste." + four); assert.equal(say("Voici les cinq radios." + four), "Voici les quatre radios." + four); assert.equal(say("Aquí tienes cinco revistas." + four), "Aquí tienes cuatro revistas." + four);
  for (const kept of ["Here are four outlets." + four, "Here are two of 22." + four, "Here are five clubs.\n- Lyon:\n- A\n- B", "Here are five clubs.\n- Lyon\n  - A\n- Paris", "Here are five things to know.", "There are five members." + four]) assert.equal(say(kept), kept);
  assert.equal(say("They disclose it [5]. Send it [5][6], then wait [4, 7]. Add [quote from the artist]."), "They disclose it. Send it, then wait. Add [quote from the artist].");
  assert.equal(new Set(P.PUBLICIST_COURSE.map(item => item.id)).size, P.PUBLICIST_COURSE.length);
  for (const item of P.PUBLICIST_COURSE) {
    assert.ok(item.from.length, `${item.id} says where it comes from`);
    for (const from of item.from) assert.ok(from === "craft" || /^https:\/\//.test(from), `${item.id}: ${from}`);
    // A lesson with a survey figure or a rule names a real page, never only "craft".
    if (/\d+%|CFR/.test(item.text)) assert.ok(item.from.some(from => from.startsWith("https://")), `${item.id}: a figure needs its page`);
  }
  for (const [what, pattern] of Object.entries({
    "the angle first": /not news by itself/, "each desk its own": /local paper the home-town story/, "short pitch": /Under 200 words/, "before noon": /before noon/,
    "one follow-up": /Follow up once, three to seven days/, "a no ends it, silence doesn't": /A no ends it\. Silence is not a no/, "long lead": /three to four months/, "tour press": /four to six weeks before each show/,
    "embargo": /only binds someone who agreed first/, "interviews": /three points/, "bad press": /answer once, short and honest/, "honest": /Never buy a review, fake a quote/, "no promise": /never the coverage/
  })) assert.match(course, pattern, what);

  for (const q of ["how do i get in the local paper", "write a press release", "the magazine never answered", "how do i promote a release with 500 dollars", "a journalist called me", "can i tell a reporter something off the record",
    "come trovo un giornalista musicale", "nota de prensa de mi gira", "attaché de presse", "do i need a pr person", "i got a terrible review", "how do i get on college radio… can you get me on pitchfork"]) assert.ok(P.asksAboutPress(q), q);
  for (const q of ["how do i press vinyl", "how long does it take to press vinyl", "how many copies should i press for a first run", "how do i find a promoter for my first headline show", "what is a co-headline tour", "the promoter wants an exclusive deal for the whole city",
    "how do i follow up after a promoter doesnt reply", "how do i block someone", "whats an isrc", ""]) assert.equal(P.asksAboutPress(q), false, q);

  // The rule always stands; the drafts carry the lessons they need and still never make up a quote or an outlet.
  assert.ok(String(S.RULES).includes(P.PUBLICIST_RULE));
  assert.ok(S.DRAFT_TASKS.press_release.includes(P.lessons("angle")) && /\[quote from the artist\]/.test(S.DRAFT_TASKS.press_release));
  assert.ok(S.DRAFT_TASKS.promo_plan.includes(P.lessons("tour-press")) && /Never name a specific outlet/.test(S.DRAFT_TASKS.promo_plan));

  // End to end: a press question's prompt has the course, a vinyl question's doesn't, and a follow-up to a press question keeps it.
  const systems = [];
  const llm = { complete: async request => { if (request.purpose === "write") systems.push(request.system); return request.purpose === "write" ? { json: { answer: "Yes.", confidence: "general", sources: [] }, usage: {} } : { json: { music: true, search: "", help: [], notes: [] }, usage: {} }; } };
  let history = [];
  const memory = { history: async () => history, notes: async () => [], save: async () => {}, addNotes: async () => [] };
  const handle = S.createSigmund({ ...await base(), llm, memory });
  const origin = "https://danzstak.com";
  const ask = async question => (await handle({ rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, headers: { origin }, body: JSON.stringify({ question, language: "en" }) })).statusCode;
  assert.equal(await ask("how do i pitch a magazine"), 200);
  assert.equal(await ask("how do i press vinyl"), 200);
  history = [{ role: "member", text: "how do i pitch a magazine" }, { role: "sigmund", text: "Yes." }];
  assert.equal(await ask("and when do i send it?"), 200);
  assert.deepEqual(systems.map(text => text.includes("publicist course")), [true, false, true]);
  console.log("Sigmund's publicist course: every lesson sourced, used on press questions and drafts only.");
})().catch(error => { console.error(error); process.exit(1); });

async function base() {
  class GetItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  return { enabled: true, log: () => {}, tableName: "t", commands: { GetItemCommand, UpdateItemCommand }, db: { send: async () => ({}) }, authenticate: async () => ({ userId: "u" }), corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), allowedOrigins: new Set(), clock: () => Date.parse("2026-12-24T12:00:00Z") };
}
