"use strict";
// Spec 109 step 1 (owner 31 Dec 2026: "who owes and how to get that money"; "danzstak is not gonna store the users royalties or statements";
// "users should not have to upload thier statments just to add the songs"; "thier statements is a batch upload of tracks really").
const assert = require("node:assert/strict"), fs = require("node:fs"), R = require("./assets/royalties-core.js");
const all = { wrote: "yes", role: "both", part: "act", country: "US", recorded: "US", pro: "none", admin: "no", way: "self" };
const songs = [{ title: "Lonely Space", writers: [{ first: "A", last: "B", role: "CA", share: 100 }] }, { title: "Crisis", writers: [] }];
// Not joined: the place may be holding money. ASCAP and BMI are one card, because an artist picks one.
const cards = R.owes(all, songs);
assert.deepEqual(cards.map(card => [card.org, card.kind, card.or || ""]), [["ascap", "waiting", "bmi"], ["soundexchange", "waiting", ""], ["mlc", "waiting", ""]]);
assert.deepEqual(cards[0].fix, ["Crisis"], "a song without writers can't be registered yet"); assert.deepEqual(cards[1].fix, [], "SoundExchange doesn't need the writers");
// Already with BMI: register new songs there. A publisher or administrator: the forms are theirs, so no card for the MLC.
assert.deepEqual(R.owes({ ...all, pro: "bmi" }, songs).map(card => [card.org, card.kind]), [["soundexchange", "waiting"], ["mlc", "waiting"], ["bmi", "check"]]);
assert.ok(!R.owes({ ...all, admin: "yes" }, songs).some(card => card.org === "mlc"), "own publishing only");
assert.deepEqual(R.owes({}, songs), [], "nothing before the questions are answered");
// Split equally: whole hundredths that make 100.
for (const n of [1, 2, 3, 6, 7, 20]) { const shares = R.split(n); assert.equal(shares.length, n); assert.equal(Math.round(shares.reduce((a, b) => a + b, 0) * 100), 10000); }
assert.deepEqual(R.split(3), [33.34, 33.33, 33.33]); assert.deepEqual(R.split(0), []);
// The page: who owes leads once the questions are answered, never an amount, statements optional and not kept.
const page = fs.readFileSync("assets/royalties.js", "utf8"), code = page.replace(/WORDS = \{.*\};/, ""), body = code.slice(code.indexOf("function whoOwes"), code.indexOf("// ---- Spec 98 step 1: where they live"));
assert.match(code, /done \? whoOwes\(\) : null, asked, done \? null : whoOwes\(\), signups/);
assert.match(body, /t\("How to get it:"\)/); assert.match(body, /org\(card\.org\)/); assert.doesNotMatch(body, /\bamount\b|\$\d/i, "never an amount");
assert.match(code, /t\("Split equally"\), \(\) => \{ const shares = R\.split\(song\.writers\.length\)/);
assert.match(code, /t\("A royalty statement works too, as a list of your tracks\./);
assert.match(code, /for \(const size of \[10, 20\]\)/, "10 or 20 songs a page"); assert.match(code, /\.\.\.paged\("all", /); assert.match(code, /\.\.\.paged\(`act:\$\{group\.key\}`/);
assert.doesNotMatch(page, /localStorage\.setItem|sessionStorage/);
console.log("PASS royalties owes: who owes and how to get it, from the songs; never an amount; split equally makes 100; 10 or 20 songs a page");
