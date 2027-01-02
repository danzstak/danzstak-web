"use strict";
// Sigmund is for registered users (owner 1 Jan 2027: "you made sigmund free for every user no its for registered users").
// No way to ask him without an account, and his public page shows only the way in, in four languages.
const assert = require("node:assert/strict"), fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8");
const index = read("infrastructure/auth-api/index.mjs");
assert.ok(!fs.existsSync("infrastructure/auth-api/sigmund-guest.mjs"));
assert.doesNotMatch(index, /sigmund-guest|sigmundGuest|guest === true/, "no door for a visitor: a question without an account is answered 401");
const page = read("sigmund.html"), script = read("assets/sigmund-open.js");
assert.doesNotMatch(page, /<form|<textarea|<input|<script>|style="|No sign-up|no account/i);
assert.doesNotMatch(script, /fetch\(|sigmund\/chat|innerHTML|localStorage/);
assert.match(page, /href="\/\?src=sigmund" data-so="join"/); assert.match(page, /href="https:\/\/api\.danzstak\.com\/auth\/login\?next=%2Ffeed\.html" data-so="login"/);
for (const key of new Set([...page.matchAll(/data-so="(\w+)"/g)].map(match => match[1]))) assert.equal((script.slice(0, script.indexOf("const language")).match(new RegExp(`\\b${key}: "`, "g")) || []).length, 4, `${key} in four languages`);
const english = script.slice(script.indexOf("const EN"), script.indexOf("const WORDS"));
for (const [, key, text] of page.matchAll(/data-so="(\w+)">([^<]+)</g)) assert.ok(english.includes(`"${text}"`), `the page and its script say the same: ${key}`);
assert.match(page, /og:image" content="https:\/\/danzstak\.com\/assets\/danzstak-sigmund-card\.jpg/); assert.match(page, /so-face" src="\/assets\/sigmund-face\.jpg/, "his face, not the logo");
assert.match(read("sitemap.xml"), /danzstak\.com\/sigmund\.html/);
for (const file of ["gigs.html", "assets/gigs.js"]) assert.doesNotMatch(read(file), /no account needed|senza account\."|sans compte\."|sin cuenta\."/, `${file} no longer offers him without an account`);
console.log("PASS Sigmund is for members: no visitor asking, the public page shows the way in, four languages.");
