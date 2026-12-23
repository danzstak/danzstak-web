"use strict";
// Sigmund's fixes after the weekly test, set 10 (22 Dec, 49 of 55): five Help answers he didn't find in new words,
// and a time he wouldn't move from New York to Sydney; each has a check here.
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const help = q => S.withHelpAsks("en", q, S.withPlatforms("en", q, S.withNotOpenYet("en", q, S.withHelpPairs("en", S.withContactUnlock("en", q, S.searchHelp("en", q)))))).map(item => item.id);
  const first = (id, questions) => { for (const q of questions) assert.equal(help(q)[0], id, q); };

  first("money-test", ["can people actually pay me on danzstak right now", "is selling open on danzstak", "can fans buy from me on here yet"]); // #502
  first("booking-replies", ["does the club need to sign up to danzstak to answer my booking email", "do venues have to join to reply"]); // #503
  first("products-newsletter", ["where do my fans sign up to get my emails", "how can fans subscribe to my updates"]); // #505
  first("events-createEvent", ["steps to list my show on danzstak events", "how do i add my gig to events"]); // #507
  first("tour-hq", ["where do i see my gigs on a calendar", "is there a calendar for my shows"]); // #541
  for (const q of ["how do i make real money from music", "can people pay me through venmo at the merch table", "does the club need a sign up sheet", "whats a good subject line for my booking email"]) {
    assert.ok(!S.withHelpAsks("en", q, []).some(item => ["money-test", "booking-replies", "products-newsletter"].includes(item.id)), q);
  }

  // #515: the gap between two named places is worked out in code, half hours too.
  const night = Date.parse("2026-12-23T04:00:00Z");
  assert.equal(S.hoursApart(night, "America/New_York", "Australia/Sydney"), 16);
  assert.equal(S.hoursApart(night, "Australia/Sydney", "America/New_York"), -16);
  assert.equal(S.hoursApart(night, "Europe/London", "Asia/Kolkata"), 5.5);
  const line = S.nowLine(night, "", S.namedPlaces("its 9:15 pm friday in new york, what time is that in sydney"));
  assert.match(line, /Right now Sydney is 16 hours ahead of New York\./);
  assert.doesNotMatch(S.nowLine(night, "", ["tokyo"]), /Right now/);

  const rules = String(S.RULES);
  assert.match(rules, /move the time by exactly that many hours.{0,200}#515/);
  assert.match(rules, /never say you can't see it.{0,120}#502, #503, #505, #507, #541/);
  assert.match(rules, /cards under your answer show more.{0,80}#543/);

  console.log("sigmund eval fixes 11: ok");
})().catch(error => { console.error(error); process.exit(1); });
