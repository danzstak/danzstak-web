"use strict";
// Backing out of a phone's file picker sends a "cancel" event from the file box up through the page. A sheet that closes on
// "cancel" must close only on its own one (Escape, Back), or the member loses the sheet and everything typed in it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
let checked = 0;
for (const name of fs.readdirSync("assets").filter(file => file.endsWith(".js"))) {
  const source = fs.readFileSync(`assets/${name}`, "utf8");
  if (!/type(?:: |=| = )"file"/.test(source)) continue;
  for (const [line, box] of source.matchAll(/(\w+)\.addEventListener\("cancel", event => \{.*$/gm)) {
    checked += 1;
    assert.ok(line.includes(`if (event.target !== ${box}) return;`), `assets/${name}: ${box} closes when a file picker inside it is backed out of`);
  }
}
assert.ok(checked >= 4, "the sheets with a file box were found");
console.log(`File picker cancel tests passed: ${checked} sheets close only on their own cancel.`);
