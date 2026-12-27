"use strict";
// The nightly self-test's first miss (26 Dec 2026): both roads for a comic, only when one is asked about; and his own voice is "I".
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const { COMICS, asksAboutComics } = await import("./infrastructure/auth-api/sigmund-comics.mjs"), code = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8"), test = fs.readFileSync("infrastructure/auth-api/sigmund-self-test.mjs", "utf8");
  for (const q of ["how do i get my comics published", "my graphic novel is done", "ho disegnato un fumetto", "ma bande dessinée est finie", "cómo publico mi cómic"]) assert.equal(asksAboutComics(q), true, q);
  for (const q of ["how do i press vinyl", "is a comical video ok", ""]) assert.equal(asksAboutComics(q), false, q);
  assert.match(COMICS, /To a publisher[\s\S]*By yourself/); assert.match(code, /said\.some\(asksAboutComics\) && COMICS/);
  assert.match(code, /speak as \\"I\\" from the first line to the last/); assert.match(code, /give a first step for both/);
  assert.doesNotMatch(test, /answer: clean\(/, "the saved answer keeps its line breaks");
  const { withHelpAsks } = await import("./infrastructure/auth-api/sigmund.mjs"), first = q => withHelpAsks("en", q, []).map(item => item.id);
  assert.deepEqual(first("how do i put our gig on the 14th up so people see it"), ["events-createEvent"]); assert.deepEqual(first("i booked a show myself off the site, can i keep it with my other dates"), ["tour-hq"]);
  for (const said of ["someone wants to keep a show they booked themselves next to their danzstak ones, where does that go", "got a gig on my own, not through you, can it sit with my others", "we booked a date ourselves, where do i add it"]) assert.deepEqual(first(said), ["tour-hq"], said);
  for (const said of ["how do i book a show myself", "we got a gig, should i drive there on my own", "i booked a show myself and the promoter won't pay"]) assert.deepEqual(first(said), [], said);
  assert.deepEqual(first("is it free to join and whats the catch"), ["money-fee"]); assert.deepEqual(first("a club booked us but the pa is bad"), []);
  console.log("PASS comics: both roads, only when asked; Sigmund says I; the self-test keeps line breaks");
})().catch(error => { console.error(error); process.exitCode = 1; });
