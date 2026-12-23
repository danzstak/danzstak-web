"use strict";
// Owner 2026-12-23: "make it from 500m to 2gb", "With a note in instructions file must be smaller than 2gb". The tip under Pivot's Facebook picker is translated.
const assert = require("node:assert/strict"), fs = require("node:fs");
const js = fs.readFileSync("assets/facebook-import.js", "utf8"), i18n = fs.readFileSync("assets/i18n.js", "utf8");
const hint = js.match(/<p class="facebook-import-hint">([^<]+)<\/p>/)?.[1];
assert.ok(hint && /smaller than 2 GB/.test(hint), "the tip says smaller than 2 GB");
assert.doesNotMatch(js, /[25]00 ?MB/, "no old limit anywhere");
assert.match(js, /<p class="facebook-import-limit"><strong>Each file must be smaller than 2 GB\.<\/strong><\/p><p>Importing makes a copy|facebook-import-limit"><strong>Each file must be smaller than 2 GB\./, "the instructions say it too");
// Every word this dialog can show about shared posts, missing media and the size is translated.
for (const words of ["Include every shared post and keep the link to its source", "Leave shared posts out", "Import posts with a missing photo or video as text only", "Leave those posts out", "Choose at least one post to import.", "Some of these posts were shared from somewhere else. Include them or leave them out above.", "Some of these posts are missing a photo or video. Import them as text only or leave them out above.", "Tick the box above to confirm the content is yours.", "Each file must be smaller than 2 GB.", "Ask Facebook for 3 to 5 years of data. If you post a lot, choose fewer years.", "That file is not a Facebook export. Choose the .zip file Facebook sent you."]) {
  assert.ok(js.includes(words), words);
  for (const lang of ["it", "fr", "es"]) assert.ok(i18n.split("\n").some(row => row.startsWith(`  ${lang}:{`) && row.includes(`"${words}":"`)), `${lang}: ${words}`);
}
for (const lang of ["it", "fr", "es"]) {
  const line = i18n.split("\n").find(row => row.startsWith(`  ${lang}:{`) && row.includes(`"${hint}":"`));
  assert.ok(line, `${lang}: the tip is translated`);
  assert.match(line, /2 G[Bo]/, `${lang}: says 2 GB`);
}
console.log("Facebook import 2 GB tip: ok");
