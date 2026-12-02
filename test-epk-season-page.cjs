"use strict";
// The whole EPK page in season (owner 2026-12-01: "When the epk opens you have a page to see different then the old page",
// "Each page of danzstsk need to be like art", "Everything needs to be fluid"): every season has its own section line;
// Christmas, Valentine's, Halloween, New Year's and Winter dress the record sleeves; the big four replace the record
// behind the name and letter the name their own way; the top section runs edge to edge; inline SVG only.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const css = fs.readFileSync("assets/epk-season-page.css", "utf8"), seasons = require("./assets/epk-seasons.js");
const rule = id => (css.match(new RegExp(`\\.epk-preview\\[data-season="${id}"\\]\\{([^}]*)\\}`)) || [])[1] || "";
const lines = new Set();
for (const id of seasons.IDS) { const line = (rule(id).match(/--season-line:(url\("[^"]*"\))/) || [])[1]; assert.ok(line, `${id}: its own section line`); assert.ok(!lines.has(line), `${id}: not another season's line`); lines.add(line); }
for (const id of ["christmas", "valentine", "halloween", "newyear", "winter"]) assert.match(rule(id), /--season-sleeve:url\(/, `${id}: dressed sleeves`);
for (const id of ["christmas", "valentine", "halloween", "newyear"]) { assert.match(rule(id), /--season-disc:url\(/, `${id}: its own record`); assert.match(css, new RegExp(`\\[data-season="${id}"\\] \\.epk-hero h1\\{`), `${id}: its own lettering`); }
assert.match(css, /\.epk-preview\[data-season\] \.epk-hero\{margin:0;border-left:0;border-right:0;border-bottom:0;border-radius:0\}/, "edge to edge");
assert.match(css, /@media print\{[^}]*color:#111!important/, "paper keeps the name readable");
assert.doesNotMatch(css, /url\((?!"data:image\/svg\+xml,)/, "inline SVG only");
assert.match(fs.readFileSync("epk.html", "utf8"), /assets\/epk-season-page\.css\?v=\d+/);
console.log(`EPK season page: ${seasons.IDS.length} section lines, dressed sleeves, seasonal records and lettering, edge to edge, inline SVG only.`);
