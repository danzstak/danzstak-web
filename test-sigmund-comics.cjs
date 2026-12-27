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
  console.log("PASS comics: both roads, only when asked; Sigmund says I; the self-test keeps line breaks");
})().catch(error => { console.error(error); process.exitCode = 1; });
