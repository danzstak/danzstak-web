"use strict";
// Sigmund's fixes after test set 6 (20 Dec, 51 of 55): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");
  const help = q => S.withHelpAsks("en", q, S.withPlatforms("en", q, S.withNotOpenYet("en", q, S.withHelpPairs("en", S.withContactUnlock("en", q, S.searchHelp("en", q)))))).map(item => item.id);

  // #294: selling merch online, DanzStak not named: the Bazaar fee and its "not open yet" answer come together.
  for (const q of ["how do i sell merch online while im on tour", "where can i sell my prints online"]) {
    const ids = help(q);
    assert.ok(ids.includes("products-bazaar") && ids.includes("bazaar-buy"), q);
  }
  assert.ok(!help("how do i get booked at a jazz club").includes("bazaar-buy"));
  assert.match(String(S.RULES), /never give the Bazaar fee as if selling were open \(eval 20 Dec set 6, #294\)/);

  // #298: who collects royalties in a country searches for the music societies.
  assert.equal(S.musicQuery("who collects royalties in australia", "copyright collecting societies australia"), "music copyright collecting societies australia songwriters performers");
  assert.equal(S.musicQuery("who collects royalties in spain", "music royalties spain"), "music royalties spain");
  assert.equal(S.musicQuery("who collects book royalties in australia", "copyright collecting societies australia"), "copyright collecting societies australia");
  assert.equal(S.musicQuery("how do i book a tour", "booking a tour"), "booking a tour");
  assert.equal(S.musicQuery("who collects royalties in australia", ""), "");
  assert.match(source, /const query = musicQuery\(question, /);

  // #320: talking to a real person brings Help's Support answer first.
  for (const q of ["how do i talk to a real person at danzstak", "can i speak to a human", "how do i contact danzstak support"]) assert.equal(help(q)[0], "data-support", q);
  // #329: backing up your DanzStak account brings Download my data first.
  for (const q of ["can i back up my danzstak account", "how do i save all my stuff", "backup my profile"]) assert.equal(help(q)[0], "data-download", q);
  for (const q of ["how do i download music", "what is a radius clause", "save my spot at the show"]) {
    assert.ok(!S.withHelpAsks("en", q, []).length, q);
  }

  console.log("sigmund eval fixes 8: ok");
})().catch(error => { console.error(error); process.exit(1); });
