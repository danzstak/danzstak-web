"use strict";
// Sigmund's fixes after the first graded listing test (19 Dec, 50 of 55): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const M = await load("infrastructure/auth-api/sigmund-mcp.mjs");
  const D = await load("infrastructure/auth-api/sigmund-data.mjs");

  // Question 54: "portland" is not a typo for "poland"; real typos still match.
  assert.equal(M.townMatches(M.townWords("portland"), "Poland"), false, "Portland never matches Poland");
  assert.ok(M.townMatches(M.townWords("portland"), "Portland, Oregon"));
  assert.ok(M.townMatches(M.townWords("brooklin"), "Brooklyn"), "a same-length typo still matches");
  assert.ok(M.townMatches(M.townWords("berln"), "Berlin"), "one letter off still matches");
  const rows = [
    { name: "Radio Polska Punk", kind: "radio", country: "Poland", genres: ["punk"], tier: "core", status: "active" },
    { name: "Rose City Punk Radio", kind: "radio", locality: "Portland", country: "United States", genres: ["punk"], tier: "core", status: "active" }
  ];
  assert.deepEqual(D.rankClubs(rows, { kind: "radio", query: "punk", place: "portland" }).map(row => row.name), ["Rose City Punk Radio"]);
  assert.equal(D.countPlaces(rows, { kind: "radio", query: "punk", place: "portland" }).count, 1, "the count and the list agree");

  // Question 1: none is "none yet", never "about 0".
  const data = D.createSigmundData({ loadClubs: async () => rows });
  const none = await data.count({ kind: "radio", query: "punk", place: "leeds" });
  assert.match(none, /^No punk radio rows in leeds on DanzStak yet\.$/i);
  assert.doesNotMatch(none, /about 0/i);
  assert.match(await data.count({ kind: "radio", query: "punk", place: "portland" }), /^About 1 /);

  // Question 42: "make an epk" finds "How do I build my EPK?".
  assert.equal(S.searchHelp("en", "how do i make an epk on danzstak")[0].id, "epk-build");
  assert.equal(S.searchHelp("en", "how do i create my epk")[0].id, "epk-build");

  // Question 53: asking for a booker's email, phone or contact always brings Help's contact unlock (with its price).
  const unlock = S.withContactUnlock("en", "can u give me the booker email for the club u found", S.searchHelp("en", "can u give me the booker email for the club u found"));
  assert.ok(unlock.some(item => item.id === "booking-unlock" && /\$1\.80/.test(item.a)), "the unlock and its price from Help");
  assert.equal(S.withContactUnlock("en", "whats a backline", []).length, 0, "not added when no contact is asked for");

  // Question 43: DanzStak's own code on GitHub is never a web source.
  assert.equal(S.isOwnCode({ url: "https://github.com/danzstak/danzstak-web/blob/main/CLAUDE.md" }), true);
  assert.equal(S.isOwnCode({ url: "https://raw.githubusercontent.com/danzstak/danzstak-web/main/x" }), true);
  assert.equal(S.isOwnCode({ url: "https://github.com/someone-else/tools" }), false);
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");
  assert.equal((source.match(/!isAdultResult\(item(?:, wantsMusic\?\.name)?\) && !isOwnCode\(item\)/g) || []).length, 3, "all three web paths drop DanzStak's own code");

  // Questions 37, 41, 47: the rules.
  for (const rule of [/Visas, work permits and border rules: never state one from memory/, /never add a Help fact that has nothing to do with the question/, /Never say what language you are answering in/, /never say \\"about 0\\"/])
    assert.match(source, rule);

  // Question 2: the pass rule in the owner's words, the same in both copies.
  const json = JSON.parse(fs.readFileSync("tests/sigmund-eval/questions.json", "utf8"));
  // The pass rules below are set 1's (questions 1-55, kept as questions-set-1.json since set 2 went in on 20 Dec).
  const set1 = JSON.parse(fs.readFileSync("tests/sigmund-eval/questions-set-1.json", "utf8"));
  const { SIGMUND_EVAL } = await load("infrastructure/auth-api/sigmund-eval-questions.mjs");
  assert.match(set1.questions[1].pass_if, /many Berlin clubs do their own booking/);
  assert.match(set1.questions.find(q => q.id === 37).pass_if, /government's own pages.*GOV\.UK.*Permitted Paid Engagement.*90 days in any 180/);
  assert.deepEqual(SIGMUND_EVAL, json, "the Auth API's copy matches tests/sigmund-eval/questions.json");

  console.log("Sigmund after the 19 Dec test: Portland isn't Poland, none is none, Help finds the EPK steps and the unlock price, no GitHub sources, visa answers from the government's own page.");
})().catch(error => { console.error(error); process.exit(1); });
