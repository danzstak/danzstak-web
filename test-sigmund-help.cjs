"use strict";
// Sigmund's help.search reads a copy of Help made for the Auth API (it ships only its .mjs files). The copy must match
// assets/help-content.<language>.js: after changing Help, run  node scripts/make-sigmund-help.cjs
const assert = require("node:assert/strict");
const fs = require("fs");
const { build, OUT } = require("./scripts/make-sigmund-help.cjs");

const lf = text => text.replace(/\r\n/g, "\n");
assert.equal(lf(fs.readFileSync(OUT, "utf8")), lf(build()), "infrastructure/auth-api/sigmund-help.mjs is out of date: run node scripts/make-sigmund-help.cjs");
(async () => {
  const { SIGMUND_HELP } = await import("./infrastructure/auth-api/sigmund-help.mjs");
  for (const language of ["en", "it", "fr", "es"]) {
    const items = SIGMUND_HELP[language];
    assert.ok(items.length > 40, `${language}: Help answers copied`);
    for (const item of items) {
      assert.match(item.id, /^[a-z0-9-]+-[a-z0-9-]+$/i, `${language}: ${item.id} links to help.html#<id>`);
      assert.ok(item.q && item.a, `${language}: ${item.id} has a question and an answer`);
    }
  }
  console.log("PASS Sigmund's Help copy matches Help in every language");
})().catch(error => { console.error(error); process.exit(1); });
