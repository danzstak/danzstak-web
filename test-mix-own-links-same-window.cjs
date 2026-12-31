// A DanzStak link in the Mix opens in the same window, so Back returns to the Mix (owner 31 Dec 2026: "when I click back it
// exits the app it should return to the mix"); links to other sites still open on their own.
const assert = require("node:assert/strict");
const fs = require("node:fs");
for (const file of ["assets/link-preview-cards.js", "assets/user-content-links.js"]) {
  const code = fs.readFileSync(file, "utf8");
  assert.match(code, /function ourPage\(href\) \{ try \{ return new URL\(href, location\.href\)\.origin === location\.origin;/, `${file}: knows a DanzStak page`);
  assert.match(code, /if \(ourPage\([^)]*\)\) link\.rel = "noopener";\s*else \{ link\.target = "_blank";/, `${file}: a DanzStak page opens in the same window`);
}
console.log("Mix: DanzStak links open in the same window, other sites on their own.");
