"use strict";
// Owner 2026-12-07: "users should be able to turn on or off privacy from google search" (chose: profile and EPK).
// An EPK is listed by default; the artist can turn it off in the builder, and the public page then says noindex.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(file, "utf8");

const server = read("infrastructure/auth-api/index.mjs");
assert.match(server, /search:\s*data\.publicDetails\?\.search !== false/, "the server keeps the Google choice, on unless turned off");
assert.match(server, /publicDetails\.search === false\)\s*copy\.hiddenFromSearch = true/, "the public EPK tells the page it is hidden from search");

const html = read("epk.html");
assert.match(html, /<input id="publicSearch" type="checkbox" checked>\s*Let Google show this EPK in search results/, "the builder offers the switch, on by default");

const js = read("assets/epk.js");
assert.match(js, /search:\s*byId\("publicSearch"\)\?\.checked !== false/, "the builder saves the switch");
assert.match(js, /details\.search !== false/, "the builder shows the saved choice");
assert.match(js, /hiddenFromSearch === true \|\| privateId \|\| outreachId \|\| versionId/, "hidden EPKs and private links get noindex");
assert.match(js, /noindex,nofollow/);

const words = read("assets/i18n-music.js");
const count = (words.match(/"Let Google show this EPK in search results"/g) || []).length;
assert.ok(count >= 3, "translated in it, fr and es");

console.log("EPK Google switch: on by default, saved, hidden EPKs and private links noindex, translated.");
