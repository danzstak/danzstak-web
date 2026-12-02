"use strict";
// Every script and stylesheet a page loads is in the service worker's list, so the installed app has it offline and a new
// version replaces it (1 Dec: a merge dropped epk-mixes.js and epk-public-look.css from the list without any test noticing).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const sw = fs.readFileSync("service-worker.js", "utf8");
const missing = {};
for (const page of fs.readdirSync(".").filter(file => file.endsWith(".html"))) {
  for (const match of fs.readFileSync(page, "utf8").matchAll(/(?:href|src)="(assets\/[^"?#]+\.(?:js|css))/g)) {
    const asset = `/${match[1]}`;
    if (!sw.includes(`"${asset}"`)) (missing[asset] ||= []).push(page);
  }
}
assert.deepEqual(missing, {}, `pages load files the service worker doesn't list: ${JSON.stringify(missing)}`);
console.log("Service worker list: every script and stylesheet the pages load is listed.");
