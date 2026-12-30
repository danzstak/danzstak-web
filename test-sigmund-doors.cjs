"use strict";
// An artist in Italy asked how to make DanzStak known (28 Dec 2026): he said it was full, from a box the home page keeps hidden, and the bold came out as stars.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), home = fs.readFileSync("index.html", "utf8");
  assert.equal(S.noStars("In ordine:\n1. **Il tuo EPK** (gratis): il link.\n2. **Passaparola, uno a uno:** a DJ"), "In ordine:\n1. Il tuo EPK (gratis): il link.\n2. Passaparola, uno a uno: a DJ");
  for (const kept of ["Tune the kick to 50 Hz ** see the sheet", "* one\n* two", "2 * 3 * 4", "a_snake__name__here", "****"]) assert.equal(S.noStars(kept), kept);
  assert.equal(S.cleanAnswer({ answer: "**Yes.** Go.", sources: [], confidence: "guess" }, 0).answer, "Yes. Go.");
  // The words he fell for were the home page's hidden waitlist box. The box is gone (owner 29 Dec 2026: "there should be
  // no wait-list"), but old copies of the page in search results still carry them, so he must still not trust them.
  assert.doesNotMatch(home, /id="waitlist"|Testing is full/, "the home page has no waitlist box");
  const box = "Testing is full Every place for this round is taken. Leave your email and we'll write once when new places open. Email Join the waitlist";
  const asked = async (open, question = "how do we make DanzStak known") => {
    let user = "", reads = 0; class Command { constructor(input) { this.input = input; } }
    const llm = { complete: async request => { if (request.purpose !== "write") return { json: { music: true, search: "danzstak", help: [], notes: [], now: false, site: { kind: "none", query: "", place: "" }, courses: [] }, usage: {} }; user = request.user; return { json: { answer: "Yes.", confidence: "guess", sources: [] }, usage: {} }; } };
    const page = `Build your EPK. ${box} Free for artists.`, handle = S.createSigmund({ enabled: true, log: () => {}, tableName: "t", commands: { GetItemCommand: Command, UpdateItemCommand: Command }, db: { send: async () => ({}) }, authenticate: async () => ({ userId: "u" }), corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), allowedOrigins: new Set(), clock: () => Date.parse("2026-12-28T21:39:00Z"), llm,
      search: { search: async () => [{ title: "DanzStak", url: "https://danzstak.com/", snippet: page }, { title: "Club", url: "https://club.example/", snippet: "Testing is full here too" }] }, readPage: async () => async url => ({ ok: true, text: url.includes("danzstak.com") ? page : "Testing is full at this club." }), signupOpen: async () => { reads += 1; if (open === null) throw new Error("down"); return open; } });
    const got = await handle({ rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "it" }) }); assert.equal(got.statusCode, 200); return { user, reads };
  };
  const open = await asked(true); assert.match(open.user, /sign-up is open right now/); assert.doesNotMatch(open.user, /Every place for this round is taken/); assert.match(open.user, /Build your EPK/); assert.doesNotMatch(open.user, /Join the waitlist/); assert.match(open.user, /Testing is full at this club/, "only DanzStak's own page is read this way"); assert.equal(open.reads, 1);
  const full = await asked(false); assert.match(full.user, /sign-up is full right now/); assert.match(full.user, /Every place for this round is taken/);
  const down = await asked(null); assert.doesNotMatch(down.user, /sign-up is (open|full) right now/, "not known, not said");
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /signupOpen: async \(\) => \(await signupCap\.status\(\)\)\.open === true/);
  console.log("PASS doors: whether DanzStak is full comes from the door itself, and no stars in an answer");
})().catch(error => { console.error(error); process.exitCode = 1; });
