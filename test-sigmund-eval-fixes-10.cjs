"use strict";
// Sigmund's fixes after test set 9 (20 Dec, 50 of 55): three Help answers he didn't find, a count put on part of a
// list, and the France pressing line added where no one asked; each has a check here.
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const help = q => S.withHelpAsks("en", q, S.withPlatforms("en", q, S.withNotOpenYet("en", q, S.withHelpPairs("en", S.withContactUnlock("en", q, S.searchHelp("en", q)))))).map(item => item.id);
  const first = (id, questions) => { for (const q of questions) assert.equal(help(q)[0], id, q); };

  first("bazaar-list", ["what is the minimum price for something in my shop", "whats the lowest price i can list an item for"]); // #477
  first("booking-replies", ["do venues need an account to reply to my booking email", "can a club answer my pitch without an account"]); // #482
  for (const q of ["how do i pay on danzstak", "how do i pay", "how can i pay in the app"]) { // #479
    const ids = help(q);
    assert.equal(ids[0], "money-pay", q);
    assert.equal(ids[1], "money-test", q);
  }
  // STRIPE-LIVE (owner 14 Dec): payments are real, and the answer it brings says so.
  assert.match(S.withHelpAsks("en", "how do i pay on danzstak", [])[1].a, /^Yes\. Payments are real/);
  for (const q of ["how do i pay my band", "how do i get paid", "whats the minimum price for a gig", "how do i reply to a venue", "should i make an account on bandcamp"]) {
    assert.ok(!S.withHelpAsks("en", q, []).some(item => ["bazaar-list", "money-pay", "money-test", "booking-replies"].includes(item.id)), q);
  }
  const rules = String(S.RULES);
  assert.match(rules, /Never put a number on part of a list.{0,120}#489/); // #489
  assert.match(rules, /Say it only when the member names a pressing.{0,160}#447 and #471/); // #447, #471

  console.log("sigmund eval fixes 10: ok");
})().catch(error => { console.error(error); process.exit(1); });
