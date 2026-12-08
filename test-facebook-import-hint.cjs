"use strict";
// Owner 2026-12-08: "make the suggestion to have 500 meg or less". The tip under Pivot's Facebook picker is translated.
const assert = require("node:assert/strict"), fs = require("node:fs");
const js = fs.readFileSync("assets/facebook-import.js", "utf8"), i18n = fs.readFileSync("assets/i18n.js", "utf8");
const hint = js.match(/<p class="facebook-import-hint">([^<]+)<\/p>/)?.[1];
assert.ok(hint && /500 MB or less/.test(hint), "the tip says 500 MB or less");
assert.doesNotMatch(js, /200 ?MB/, "no 200 MB anywhere");
for (const lang of ["it", "fr", "es"]) {
  const line = i18n.split("\n").find(row => row.startsWith(`  ${lang}:{`) && row.includes(`"${hint}":"`));
  assert.ok(line, `${lang}: the tip is translated`);
  assert.match(line, /500 M[Bo]/, `${lang}: says 500`);
}
console.log("Facebook import 500 MB tip: ok");
