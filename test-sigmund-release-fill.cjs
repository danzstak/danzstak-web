"use strict";
// The release sheet into TuneCore's form (owner, 30 Dec 2026: "no switch it on for tunecore", "claude was able to do it so sigmund should be able to do it"). Made-up release throughout.
const assert = require("node:assert/strict"), match = require("./extensions/sigmund/match.js"), facts = require("./extensions/sigmund/facts.js"), sites = require("./extensions/sigmund/sites.js");
(async () => {
  assert.equal(sites.music("https://web.tunecore.com/singles/1"), "tunecore"); for (const url of ["http://web.tunecore.com/", "https://tunecore.com.evil.test/", "https://nottunecore.com/", "https://distrokid.com/new", "x"]) assert.equal(sites.music(url), "", url);
  assert.equal(sites.reason("https://web.tunecore.com/"), "terms", "nothing on that site is read or worked by the AI");
  const R = await import("./infrastructure/auth-api/sigmund-release.mjs"), track = (title, more = {}) => ({ title, where: "online", writers: [{ name: "Ana Rossi", share: 100 }], explicit: "no", cover: "no", samples: "no", lyrics: "yes", ...more });
  const sheet = tracks => ({ title: "Glass Teeth", version: "", artist: "Rust Choir", where: "online", date: "2027-03-05", before: "no", language: "English", genre: "Electronic", label: "none", performers: "Ana Rossi", producers: "Bo Lee", tracks });
  const one = facts.music(R.rowsFor("tunecore", sheet([track("Glass Teeth")]))); assert.equal(one.title, "Glass Teeth"); assert.equal(one.id, "tunecore");
  const text = (label, rows = one.rows, ...more) => match.musical(label, null, rows, ...more).values[0] || "", pick = (label, options, rows = one.rows) => match.musical(label, options, rows).picks;
  assert.deepEqual(["Release Title *", "Main Artist Name (required)", "Label Name", "Songwriter Name", "Producer"].map(label => text(label)), ["Glass Teeth", "Rust Choir", "Rust Choir", "Ana Rossi", "Bo Lee"]);
  assert.deepEqual([text("Release date"), text("Release date", one.rows, true), text("Release date (MM/DD/YYYY)"), text("Release date", one.rows, false, "dd/mm/yyyy")], ["", "2027-03-05", "03/05/2027", "05/03/2027"], "a date only in a shape the box asks for");
  assert.deepEqual([pick("Primary Genre", ["Choose", "Rock", "Electronic"]), pick("Previously released?", ["Yes", "No"]), pick("Is this a cover song?", ["Yes", "No"]), pick("Contains lyrics", ["Yes", "No"]), pick("Language", ["Italian", "German"])], [[2], [1], [1], [0], []]);
  for (const label of ["Password", "Card number", "I agree to the terms", "Explicit version exists", "Songwriter share", "Email", "Social security number", "Featured artist"]) assert.deepEqual([text(label), pick(label, ["Yes", "No"])], ["", []], label);
  const two = facts.music(R.rowsFor("tunecore", sheet([track("Glass Teeth"), track("Paper Moon", { cover: "yes", writers: [{ name: "Ana Rossi", share: 50 }, { name: "Bo Lee", share: 50 }] })]))); assert.equal(text("Track Title", two.rows), "", "which song a box is for is not guessed"); assert.deepEqual(pick("Cover song", ["Yes", "No"], two.rows), []); assert.equal(text("Songwriter", two.rows), "");
  assert.equal(facts.music({ rows: [] }), null); assert.equal(facts.music(null), null);

  // The door: the member's own sheet, only where it was opened for them.
  const S = await import("./infrastructure/auth-api/sigmund.mjs"); class Command { constructor(input) { this.input = input; } } const never = { name: "t", complete: async () => assert.fail("no AI") };
  const door = (releaseForm, body) => S.createSigmund({ db: { send: async () => ({}) }, commands: { GetItemCommand: Command, UpdateItemCommand: Command }, authenticate: async () => "u", corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "t", log: () => {}, llm: never, answerLlm: never, releaseForm })({ rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, headers: { origin: "https://danzstak.com" }, body: JSON.stringify(body) }, "POST", "/sigmund/chat");
  const asked = []; const got = await door(async (...given) => { asked.push(given); return { rows: [] }; }, { release: "tunecore" }); assert.equal(got.statusCode, 200); assert.deepEqual(asked, [["u", "tunecore"]]);
  assert.equal((await door(async () => null, { release: "tunecore" })).statusCode, 404); assert.equal((await door(async () => undefined, { release: "tunecore" })).statusCode, 403); assert.equal((await door(null, { release: "tunecore" })).statusCode, 403);
  console.log("PASS a release goes from its sheet into TuneCore's form");
})().catch(error => { console.error(error); process.exit(1); });
