"use strict";
// Owner 27 Dec 2026: "sigmund should know hopw to make a facebook artist profile". The lesson comes only with a question about one, in four languages.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const { asksAboutFacebook, facebookKnowledge } = await import("./infrastructure/auth-api/sigmund-facebook.mjs"), told = facebookKnowledge(), code = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8");
  for (const q of ["how do i make a facebook artist profile", "should my band use a profile or a page on facebook", "what size is the fb cover", "come creo una pagina facebook per il mio gruppo", "comment créer une page facebook pour mon groupe", "cómo hago una página de facebook para mi banda"]) assert.equal(asksAboutFacebook(q), true, q);
  for (const q of ["how do i press vinyl", "make me an artist profile", "is facebook dead", "what about instagram", ""]) assert.equal(asksAboutFacebook(q), false, q);
  for (const [what, pattern] of Object.entries({ "a Page, not a profile": /needs a personal profile to make a Page/, "the steps": /Create page, Public page, Next, Get started/, "picture sizes": /320 by 320[\s\S]*851 by 315/, "DanzStak's link": /DanzStak EPK first/, "no password": /Never ask for their password/, "no invention": /Never make up shows/, "a second person": /full control/ })) assert.match(told, pattern, what);
  assert.ok(told.length < 4500); assert.match(code, /said\.some\(asksAboutFacebook\) && facebookKnowledge\(\)/);
  // End to end: it reaches the answer's prompt for this question and not for another.
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), systems = [], llm = { complete: async request => { if (request.purpose === "write") { systems.push(request.system); return { json: { answer: "Yes.", confidence: "guess", sources: [] }, usage: {} }; } return { json: { music: true, search: "", help: [], notes: [], now: false, site: { kind: "none", query: "", place: "" }, courses: [] }, usage: {} }; } };
  class Command { constructor(input) { this.input = input; } }
  const handle = S.createSigmund({ enabled: true, log: () => {}, tableName: "t", commands: { GetItemCommand: Command, UpdateItemCommand: Command }, db: { send: async () => ({}) }, authenticate: async () => ({ userId: "u" }), corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), allowedOrigins: new Set(), clock: () => Date.parse("2026-12-27T07:00:00Z"), llm });
  for (const question of ["how do i make a facebook artist profile", "how do i press vinyl"]) assert.equal((await handle({ rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "en" }) })).statusCode, 200);
  assert.deepEqual(systems.map(text => text.includes("Making and filling in an act's Facebook Page")), [true, false]);
  console.log("PASS Sigmund knows how to make an act's Facebook Page, and only brings it up when asked");
})().catch(error => { console.error(error); process.exitCode = 1; });
