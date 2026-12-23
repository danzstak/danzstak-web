"use strict";
// Every page carries the browser security rules test-site.ps1 asks for, checked here too so a new page is caught before the
// Windows checks run (23 Dec 2026: sigmund.html went up without two of them).
const assert = require("node:assert/strict"), fs = require("node:fs");
const script = fs.readFileSync("test-site.ps1", "utf8");
const list = script.match(/foreach \(\$pagePolicy in @\(([\s\S]*?)\)\)/)[1];
const rules = [...list.matchAll(/'((?:[^']|'')+)'|"([^"]+)"/g)].map(m => (m[1] || m[2]).replace(/''/g, "'"));
assert.ok(rules.includes("upgrade-insecure-requests"), "the rules are read from test-site.ps1");
const pages = fs.readdirSync(".").filter(name => name.endsWith(".html"));
for (const page of pages) {
  const html = fs.readFileSync(page, "utf8");
  for (const rule of [...rules, page === "messages.html" ? "frame-ancestors 'self'" : "frame-ancestors 'none'"]) assert.ok(html.includes(rule), `${page}: security rule missing: ${rule}`);
}
console.log(`${pages.length} pages carry ${rules.length + 1} browser security rules.`);
