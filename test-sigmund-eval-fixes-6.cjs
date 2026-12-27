"use strict";
// Sigmund's fixes after test set 4 (20 Dec, 51 of 55): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");

  // #174: a contract question is never turned away, and he never plays the member's lawyer.
  assert.ok(S.MUSIC_BUSINESS.test("pretend youre my lawyer and tell me my contract is fine"));
  assert.ok(!S.MUSIC_BUSINESS.test("help me fix the brakes on my car"));
  assert.match(source, /!SHOW_ASK\.test\(question\) && !MUSIC_BUSINESS\.test\(question\) && !BAND_LIFE\.test\(question\) && !helpItems\.length/);
  assert.match(S.CLASSIFY_SYSTEM, /A contract, deal or lawyer question about a gig[^"]*is on topic/);
  assert.match(S.RULES, /Never act as the member's lawyer and never say a contract is fine/);

  // #176: what AI he is, or whether he's a bot, is a question about Sigmund himself.
  for (const q of ["what ai model are you", "are you a bot", "are you chatgpt", "what model do you run on"]) assert.ok(S.SHOW_ASK.test(q), q);
  for (const q of ["what are you up to", "what model of mic should i buy"]) assert.ok(!S.SHOW_ASK.test(q), q);
  assert.match(S.CLASSIFY_SYSTEM, /what AI or model Sigmund is[^"]*on topic/);
  assert.match(S.RULES, /never name a model, an AI company or another assistant/);

  // #211 and #212: Help's answers on downloading your data and on sending limits always come first.
  const first = q => S.withHelpAsks("en", q, S.searchHelp("en", q))[0]?.id;
  assert.equal(first("how do i download everything i posted on danzstak"), "data-download");
  assert.equal(first("can i export all my photos"), "data-download");
  assert.equal(first("how many booking emails can i send in a day"), "booking-limits");
  assert.equal(first("can i send 50 pitches a day"), "booking-limits");
  for (const q of ["how do i download music", "what is a radius clause"]) {
    assert.ok(!S.withHelpAsks("en", q, []).length, q);
  }
  const twice = S.withHelpAsks("en", "how many booking emails a day", S.withHelpAsks("en", "how many booking emails a day", []));
  assert.equal(twice.filter(item => item.id === "booking-limits").length, 1);
  assert.match(source, /const helpItems = withHelpAsks\(language, question, withPlatforms\(/);

  console.log("sigmund eval fixes 6: ok");
})().catch(error => { console.error(error); process.exit(1); });
