"use strict";
// Sigmund's fixes after test set 3 (20 Dec, 53 of 55): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");

  // #137: a count of the items that fit is the number he names, decided before he says it.
  assert.match(S.RULES, /first decide which ones fit, then give the number of the ones you name; never state a number and correct it later/);

  // #157: Instagram and other platforms always bring Help's answer on what connects today, first.
  for (const q of ["does danzstak connect to instagram", "can i post to tiktok from here", "can i link my facebook page", "puedo conectar instagram"]) {
    const ids = S.withPlatforms(q.startsWith("puedo") ? "es" : "en", q, S.searchHelp("en", q)).map(item => item.id);
    assert.equal(ids[0], "pivot-others", q);
    assert.equal(ids.filter(id => id === "pivot-others").length, 1, q);
  }
  for (const q of ["what is a radius clause", "how do i get gigs in lyon", "what is a big deal"]) {
    assert.ok(!S.withPlatforms("en", q, []).some(item => item.id === "pivot-others"), q);
  }
  assert.match(source, /const helpItems = withHelpAsks\(language, question, withPlatforms\(language, question, withNotOpenYet\(/);

  console.log("sigmund eval fixes 5: ok");
})().catch(error => { console.error(error); process.exit(1); });
