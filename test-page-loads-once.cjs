"use strict";
// No page loads the same script or stylesheet twice. On 25 Dec 2026 a merge left three script lines in the EPK builder a second
// time, with older version numbers: finding covers and finding mixes each ran twice.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const pages = [...fs.readdirSync(__dirname).filter(name => name.endsWith(".html")), "sync/index.html"];
let files = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join(__dirname, page), "utf8").replace(/<!--[\s\S]*?-->/g, ""), seen = new Set();
  for (const [, script, style] of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"|<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)) {
    const file = (script || style).split("?")[0]; files += 1;
    assert.ok(!seen.has(file), `${page} loads ${file} twice`); seen.add(file);
  }
}
assert.ok(pages.length > 30 && files > 300, "the pages were really read");
console.log(`PASS every page loads each file once (${pages.length} pages)`);
