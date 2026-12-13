"use strict";
// Tell us what's broken (G7): the Menu row, the sheet's words in it/fr/es, the offline list, and the route it uses.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const source = fs.readFileSync("assets/bug-report.js", "utf8");
const feed = fs.readFileSync("feed.html", "utf8");
// Every word the sheet shows has Italian, French and Spanish.
const used = new Set([...source.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)].map(match => JSON.parse(`"${match[1]}"`)));
for (const [, label] of source.matchAll(/\["[a-z]+", "([^"]+)"\]/g)) used.add(label);
const sandbox = { window: {}, document: { addEventListener() {}, documentElement: { lang: "en" } }, addEventListener() {}, location: {}, navigator: {}, history: {}, caches: {} };
vm.runInNewContext(source, sandbox);
const { WORDS, details } = sandbox.window.danzstakBugReport;
for (const lang of ["it", "fr", "es"]) for (const word of used) assert.ok(WORDS[lang][word], `${lang}: "${word}"`);
// The Menu row and the files; offline too.
assert.match(feed, /<button type="button" class="menu-action" id="menuBugReport" data-bug-report>/);
assert.match(feed, /assets\/bug-report\.js\?v=\d+/);
assert.match(feed, /assets\/bug-report\.css\?v=\d+/);
const sw = fs.readFileSync("service-worker.js", "utf8");
assert.ok(sw.includes('"/assets/bug-report.js"') && sw.includes('"/assets/bug-report.css"'), "works offline");
// The Menu label goes through the page translator.
assert.match(fs.readFileSync("assets/i18n.js", "utf8"), /bugReportWords=\{"it": ?\{"Tell us what.s broken": ?"Dicci cosa non va"\}/);
// The ticket's details: never the query string, the device cut to 200 characters.
const text = details({ part: "SYNC", page: "/feed.html?token=abc#post-1", app: "v1", agent: "x".repeat(500), lang: "it", width: 390, height: 844, standalone: true });
assert.ok(!text.includes("token"), "no query string");
assert.match(text, /Page: \/feed\.html\n/);
assert.match(text, /App: v1 \(installed\)/);
assert.match(text, new RegExp(`Device: x{200}\\n`));
// The support route it posts to takes "technical" and 20-5,000 characters (createSupportTicket).
const server = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
assert.match(server, /new Set\(\["account", "safety", "copyright", "technical"/);
assert.match(source, /category: "technical"/);
console.log("Tell us what's broken: Menu row, every word in it/fr/es, offline, no query string in the ticket, the support route's category.");
