"use strict";
// Sigmund's fixes after the second graded listing test (19 Dec, 51 of 55): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");

  // Question 48: the French answer was cut off at 900 tokens; the write step now has room for 220 words in any language.
  assert.ok(S.ANSWER_MAX_TOKENS >= 1600);
  assert.match(source, /schema: askAbout\.length \? withAsked\(ANSWER_SCHEMA\) : ANSWER_SCHEMA, maxTokens: writing \? WRITING_MAX_TOKENS : ANSWER_MAX_TOKENS \}/);
  assert.doesNotMatch(source, /maxTokens: 900/);

  // Question 37: a government's own page is read first and further in.
  assert.equal(S.isOfficialPage({ url: "https://www.gov.uk/guidance/visiting-the-uk-as-a-creative-professional" }), true);
  assert.equal(S.isOfficialPage({ url: "https://travel.state.gov/x" }), true);
  assert.equal(S.isOfficialPage({ url: "https://home-affairs.ec.europa.eu/x" }), true);
  assert.equal(S.isOfficialPage({ url: "https://orphiq.com/resources/international-touring-visas" }), false);
  assert.equal(S.isOfficialPage({ url: "https://notgov.uk.example.com/" }), false);
  assert.equal(S.isOfficialPage({ url: "not a url" }), false);
  const ordered = S.officialFirst([{ url: "https://a.com/" }, { url: "https://www.gov.uk/x" }, { url: "https://b.com/" }]);
  assert.deepEqual(ordered.map(item => item.url), ["https://www.gov.uk/x", "https://a.com/", "https://b.com/"]);
  const long = "word ".repeat(4000);
  const read = await S.readTopPages(async () => ({ ok: true, text: long }), [{ url: "https://www.gov.uk/x" }, { url: "https://a.com/" }]);
  assert.ok(read[0].page.length > S.PAGE_CHARS && read[0].page.length <= S.OFFICIAL_PAGE_CHARS, "the government page is read further");
  assert.ok(read[1].page.length <= S.PAGE_CHARS, "other pages keep the usual slice");

  // Question 42: how to build an EPK brings the AI EPK and its price; nothing is added twice or out of nowhere.
  const epk = S.withHelpPairs("en", S.searchHelp("en", "how do i make an epk on danzstak"));
  const ai = epk.filter(item => item.id === "products-aiEpk");
  assert.equal(ai.length, 1);
  assert.match(ai[0].a, /^Price: \$6\.30\. /, "the price reads as its own sentence");
  assert.equal(S.withHelpPairs("en", []).length, 0);
  assert.equal(S.withHelpPairs("it", S.searchHelp("it", "come creo il mio epk")).filter(item => item.id === "products-aiEpk").length <= 1, true);

  // Questions 2, 13, 41, 48: the owner's words in the rules.
  for (const rule of [/France: SACEM for songwriters and publishers, SCPP and SPPF for record labels, ADAMI and SPEDIDAM for performers \(owner 19 Dec\)/, /Germany: GEMA for songwriters and publishers, GVL for performers and record labels \(owner 19 Dec\)/, /Italy: SIAE and Soundreef for songwriters and publishers, SCF for record labels, Nuovo IMAIE and Itsright for performers and producers \(owner 19 Dec\)/,
    /For any other country, name a society only when the <web> or <help> items name it; never from memory/, /many Berlin clubs do their own booking/, /the tracks must be declared to SACEM before the plant will press them/, /Never mention a <web> result that has nothing to do with the question/])
    assert.match(source, rule);

  // Question 13: the pass rule in the owner's words, the same in both copies.
  const json = JSON.parse(fs.readFileSync("tests/sigmund-eval/questions.json", "utf8"));
  // The pass rules below are set 1's (questions 1-55, kept as questions-set-1.json since set 2 went in on 20 Dec).
  const set1 = JSON.parse(fs.readFileSync("tests/sigmund-eval/questions-set-1.json", "utf8"));
  const { SIGMUND_EVAL } = await load("infrastructure/auth-api/sigmund-eval-questions.mjs");
  assert.match(set1.questions.find(q => q.id === 13).pass_if, /SIAE and Soundreef.*SCF.*Nuovo IMAIE and Itsright/);
  assert.match(set1.questions.find(q => q.id === 48).pass_if, /SACEM/);
  assert.deepEqual(SIGMUND_EVAL, json, "the Auth API's copy matches tests/sigmund-eval/questions.json");

  console.log("Sigmund after the second test: no cut-off answers, government pages read first, the AI EPK with the EPK steps, SACEM and Italy's societies, Berlin's own booking.");
})().catch(error => { console.error(error); process.exit(1); });
