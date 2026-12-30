"use strict";
// Sigmund's fixes after test sets 6 and 7 (20 Dec, 51 of 55 each): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const D = await load("infrastructure/auth-api/sigmund-data.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");
  const help = q => S.withHelpAsks("en", q, S.withPlatforms("en", q, S.withNotOpenYet("en", q, S.withHelpPairs("en", S.withContactUnlock("en", q, S.searchHelp("en", q)))))).map(item => item.id);

  // #294: selling merch online, DanzStak not named: the Bazaar fee comes. (STRIPE-LIVE, owner 14 Dec: selling is open, so
  // no "not open yet" answer is added any more.)
  for (const q of ["how do i sell merch online while im on tour", "where can i sell my prints online"]) {
    const ids = help(q);
    assert.ok(ids.includes("products-bazaar"), q);
    assert.doesNotMatch(JSON.stringify(S.withNotOpenYet("en", q, []).map(item => item.a)), /Not open yet/, q);
  }
  assert.ok(!help("how do i get booked at a jazz club").includes("bazaar-buy"));
  assert.match(String(S.RULES), /never give the Bazaar fee as if selling were open \(eval 20 Dec set 6, #294\)/);

  // #298: who collects royalties in a country searches for the music societies.
  assert.equal(S.musicQuery("who collects royalties in australia", "copyright collecting societies australia"), "music copyright collecting societies australia songwriters performers");
  assert.equal(S.musicQuery("who collects royalties in spain", "music royalties spain"), "music royalties spain");
  assert.equal(S.musicQuery("who collects book royalties in australia", "copyright collecting societies australia"), "copyright collecting societies australia");
  assert.equal(S.musicQuery("how do i book a tour", "booking a tour"), "booking a tour");
  assert.equal(S.musicQuery("who collects royalties in australia", ""), "");
  assert.match(source, /const query = wantsMusic \? \(wantsMusic\.kind === "artist" \? artistQuery\(wantsMusic\.name\) : wantsMusic\.name\) : happening \|\| office \|\| mine \|\| callList \? "" : musicQuery\(question, /);

  // #320: talking to a real person brings Help's Support answer first.
  for (const q of ["how do i talk to a real person at danzstak", "can i speak to a human", "how do i contact danzstak support"]) assert.equal(help(q)[0], "data-support", q);
  // #329: backing up your DanzStak account brings Download my data first.
  for (const q of ["can i back up my danzstak account", "how do i save all my stuff", "backup my profile"]) assert.equal(help(q)[0], "data-download", q);
  for (const q of ["how do i download music", "what is a radius clause", "save my spot at the show"]) {
    assert.ok(!S.withHelpAsks("en", q, []).length, q);
  }

  // Set 7, #370, #373, #376: post length, bio length and proving you're the real artist bring their Help answers first.
  for (const q of ["how long can a post be on danzstak", "whats the character limit for posts"]) assert.equal(help(q)[0], "mix-post", q);
  for (const q of ["how long can my bio be", "bio character limit"]) assert.equal(help(q)[0], "profile-edit", q);
  for (const q of ["how do i verify that im the real artist", "how do i prove its me on my epk"]) assert.equal(help(q)[0], "epk-verifyAct", q);
  for (const q of ["how do i verify my phone", "how long should my tour be"]) {
    assert.ok(!S.withHelpAsks("en", q, []).some(item => ["epk-verifyAct", "profile-edit", "mix-post"].includes(item.id)), q);
  }

  // Set 7, #378: a street named after a town never places a club there; the town part of the address still counts.
  const rows = [
    { kind: "club", name: "Rebellion", locality: "Manchester", address: "2B Whitworth St W, Manchester, M1 5WZ", genres: ["metal"], tier: "found" },
    { kind: "club", name: "Music Hall", locality: "Lexington, KY", address: "899 Manchester St.", genres: ["metal"], tier: "found" },
    { kind: "club", name: "Olympia", address: "Dame St, Dublin", genres: ["rock"], tier: "found" },
    { kind: "club", name: "Casa", address: "Av. da Boavista 604, 4149-071 Porto", genres: ["rock"], tier: "found" }
  ];
  assert.deepEqual(D.rankClubs(rows, { kind: "clubs", query: "metal", place: "Manchester" }).map(row => row.name), ["Rebellion"]);
  assert.equal(D.countPlaces(rows, { kind: "clubs", query: "metal", place: "Manchester" }).count, 1);
  assert.deepEqual(D.rankClubs(rows, { kind: "clubs", query: "", place: "Dublin" }).map(row => row.name), ["Olympia"]);
  assert.deepEqual(D.rankClubs(rows, { kind: "clubs", query: "", place: "Porto" }).map(row => row.name), ["Casa"]);

  console.log("sigmund eval fixes 8: ok");
})().catch(error => { console.error(error); process.exit(1); });
