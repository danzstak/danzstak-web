"use strict";
// What DanzStak is called (owner 23 Dec 2026: "take out social network its a digital clubhouse"). No page or invite calls
// DanzStak a social network; other companies' networks may be called that.
const assert = require("node:assert/strict"), fs = require("node:fs");
const files = [...fs.readdirSync(".").filter(name => /\.html$/.test(name)), "assets/invite-sharing.js", "assets/i18n.js", ...fs.readdirSync("assets").filter(name => /^help-content\..*\.js$/.test(name)).map(name => `assets/${name}`)];
const wrong = /DanzStak[^.!?<"]{0,40}[.!]?\s+(?:is|it[’']?s|è|é|es|c[’']est)\s(?:an?|un[ae]?|uma|une)?\s*(?:\w+ ){0,2}(?:social network|rete sociale|red social|rede social|réseau social)|DanzStak, (?:the|a) (?:\w+ ){0,2}social network/i;
for (const file of files) { const found = wrong.exec(fs.readFileSync(file, "utf8")); assert.equal(found && found[0], null, file); }
assert.ok(wrong.test("Come join me on DanzStak. It’s an independent social network") && wrong.test("DanzStak, the premier social network for art"), "the check sees the old words");
console.log(`DanzStak is a digital clubhouse: no "social network" for DanzStak in ${files.length} files.`);
