// Owner 2026-12-17: "just make sure the terms is we are not their agent".
const assert = require("node:assert/strict");
const fs = require("node:fs");
const terms = fs.readFileSync(__dirname + "/terms.html", "utf8");
assert.match(terms, /<h2 id="not-your-agent">8D\. DanzStak Is Not Your Agent<\/h2>/, "Terms has section 8D");
assert.match(terms, /DanzStak is not your talent agent, booking agent, manager or representative/, "says we are not their agent");
assert.match(terms, /no agency, employment, partnership or joint-venture relationship exists/, "no agency relationship");
assert.match(terms, /You do your own booking/, "artists book themselves");
assert.match(terms, /DanzStak takes no percentage/, "no commission");
console.log("Terms say DanzStak is not your agent: section 8D, no agency relationship, artists book themselves, no commission.");
