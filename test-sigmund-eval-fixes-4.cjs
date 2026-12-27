"use strict";
// Sigmund's fixes after test set 2 (20 Dec, 48 of 55): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");

  // #67: "who are you" is never turned away as off topic.
  assert.ok(S.SHOW_ASK.test("who are you"));
  assert.match(source, /!aboutDanzStak\(question, history\) && !SHOW_ASK\.test\(question\) && !MUSIC_BUSINESS\.test\(question\) && !BAND_LIFE\.test\(question\) && !helpItems\.length/);
  assert.match(S.CLASSIFY_SYSTEM, /A question about Sigmund himself[^.]*is on topic/);

  // #72: a Canadian work-permit question also searches canada.ca, and canada.ca counts as official.
  assert.equal(S.officialSiteFor("do i need a work permit to play in canada from the us"), "canada.ca");
  assert.equal(S.officialSiteFor("best venues in canada"), "", "no permit, no extra search");
  assert.equal(S.officialSiteFor("whats the rule for us musicians playing shows in australia"), "homeaffairs.gov.au");
  assert.equal(S.officialSiteFor("how do i get gigs in australia"), "");
  assert.ok(S.isOfficialPage({ url: "https://www.canada.ca/en/immigration-refugees-citizenship.html" }));
  assert.match(source, /searcher\.search\(`\$\{query\} site:\$\{officialSite\}`, 5\)/);
  assert.match(S.RULES, /If no government page is among the <web> items, say you couldn't read the official page/);

  // #73: the clock for a named place is worked out in code, not by the model.
  const at = Date.parse("2026-12-20T23:26:00Z");
  const line = S.nowLine(at, "", S.namedPlaces("what time is it in tokyo i need to email a club there"));
  assert.match(line, /In Tokyo \(Asia\/Tokyo\): Monday, December 21, 2026 at 8:26 AM/);
  assert.match(line, /^San Francisco \(DanzStak's home\): Sunday, December 20, 2026 at 3:26 PM/);
  assert.deepEqual(S.namedPlaces("gigs in São Paulo and New York"), ["new york", "sao paulo"].sort((a, b) => Object.keys(S.PLACE_ZONES).indexOf(a) - Object.keys(S.PLACE_ZONES).indexOf(b)));
  assert.deepEqual(S.namedPlaces("how do i write a bio"), []);
  for (const zone of new Set(Object.values(S.PLACE_ZONES))) new Intl.DateTimeFormat("en-US", { timeZone: zone });
  assert.match(source, /nowLine\(clock\(\), memberTimeZone\(timeZone\), namedPlaces\(question\)\)/);
  assert.match(S.RULES, /Never add or take away hours yourself/);

  // #85: PRO is a performing rights organisation.
  assert.match(S.CLASSIFY_SYSTEM, /PRO means a performing rights organisation/);
  assert.match(S.RULES, /PRO in a music question means a performing rights organisation/);

  // #100 and #105: buying, selling and tickets on DanzStak brought Help's "not open yet" answers while Help had them.
  // STRIPE-LIVE (owner 14 Dec): Help says payments are real, so nothing "not open yet" is added.
  for (const q of ["does danzstak take a cut of my merch sales", "im a tattoo artist can i sell flash sheets on danzstak", "if i buy a $20 ticket on danzstak what do i pay in total"]) {
    const ids = S.withNotOpenYet("en", q, []).map(item => item.id);
    assert.deepEqual(ids, [], q);
  }
  for (const q of ["how do i price my paintings for a first show", "how do i sell my paintings"]) {
    assert.deepEqual(S.withNotOpenYet("en", q, []), [], q);
  }
  assert.equal(S.withNotOpenYet("it", "posso vendere merch sul bazaar", []).length, 0);
  assert.match(S.RULES, /When a <help> item marked \(Not open yet\) covers what the member asks about/);

  // #109: a station's web name and call letters are one station, in <web> items too.
  assert.match(S.RULES, /XRAY\.fm is KXRY[^\n]*This holds for <web> items too/);

  console.log("sigmund eval fixes 4: ok");
})().catch(error => { console.error(error); process.exit(1); });
