"use strict";
// Sigmund's fixes after test set 8 (20 Dec, 51 of 55): each miss was a Help answer he didn't find; each has a check here.
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const help = q => S.withHelpAsks("en", q, S.withPlatforms("en", q, S.withNotOpenYet("en", q, S.withHelpPairs("en", S.withContactUnlock("en", q, S.searchHelp("en", q)))))).map(item => item.id);
  const first = (id, questions) => { for (const q of questions) assert.equal(help(q)[0], id, q); };

  first("products-newsletter", ["how do i build my email list", "can i send a newsletter to my fans", "how do i grow my mailing list"]); // #413
  first("profile-aiprofile", ["what does write it with ai do on my profile", "is write it with ai free"]); // #421
  first("mix-react", ["what reactions are there on danzstak", "what reactions can i use on posts"]); // #423
  first("events-createEvent", ["how do i create an event on danzstak", "how do i post a gig listing", "how do i set up an event"]); // #431
  // STRIPE-LIVE (owner 14 Dec): the answer it brings gives the price and says the payment is real.
  assert.match(help("what does write it with ai do on my profile").length && S.withHelpAsks("en", "write it with ai", [])[0].a, /\$6\.30 once.*Payments are real/);
  for (const q of ["how do i react to a review", "make an event poster", "whats a good crowd reaction", "how do i get booked at a jazz club"]) {
    assert.ok(!S.withHelpAsks("en", q, []).some(item => ["mix-react", "events-createEvent", "products-newsletter", "profile-aiprofile"].includes(item.id)), q);
  }

  console.log("sigmund eval fixes 9: ok");
})().catch(error => { console.error(error); process.exit(1); });
