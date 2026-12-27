"use strict";
// The trademark sheet (docs/tasks/85-trademark-sheet.md): nothing picked for the member, nothing sent, the fee added up, words in four languages.
const assert = require("node:assert/strict"), fs = require("node:fs"), T = require("./assets/trademark.js"), read = file => fs.readFileSync(file, "utf8");
const page = read("assets/trademark.js"), body = page.replace(/WORDS = \{.*\};/, "");
for (const lang of ["it", "fr", "es"]) assert.deepEqual(Object.keys(T.WORDS[lang]), Object.keys(T.WORDS.it));
for (const text of Object.keys(T.WORDS.it)) { assert.ok(body.includes(JSON.stringify(text)) || body.includes(`"${text.replaceAll("×", "\\u00d7")}"`), `not used: ${text}`); for (const lang of ["it", "fr", "es"]) assert.deepEqual((T.WORDS[lang][text].match(/\{\w+\}/g) || []).sort(), (text.match(/\{\w+\}/g) || []).sort(), text); }
for (const [, text] of body.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)) assert.ok(T.WORDS.it[text.replaceAll("\\u00d7", "×")], text);
// A new sheet has no class, basis or owner; junk in the store never reaches the page.
assert.deepEqual(T.clean(null), { name: "", kind: "", owner: "", classes: {}, agreed: null }); assert.deepEqual(T.clean({ name: 5, kind: "all", classes: { 7: {}, 41: { using: "maybe", first: "soon", goods: 3 } } }), { name: "", kind: "", owner: "", classes: { 41: { goods: "", using: "", first: "", across: "" } }, agreed: null });
assert.deepEqual(T.fees(T.clean({ classes: { 41: { using: "yes" }, 9: { using: "no" }, 25: {} } })), { marks: 1, count: 3, now: 1050, later: 150 }); const both = T.fees(T.clean({ kind: "both", classes: { 41: { using: "yes" }, 25: { using: "no" } } })); assert.deepEqual([both.now, both.later], [1400, 300]); assert.deepEqual(T.CLASSES.map(([id]) => id), ["41", "9", "25", "16"]);
assert.doesNotMatch(body, /innerHTML|fetch\(|XMLHttpRequest|sendBeacon/); assert.match(body, /"I'm not a lawyer\. I can show you what the USPTO says\. What to file is your call\."/); assert.doesNotMatch(page, /type in your answers/);
const html = read("trademark.html"); assert.match(html, /connect-src 'self' https:\/\/www\.rampify\.dev;/); assert.match(html, /noindex/); assert.doesNotMatch(html, /api\.danzstak/);
for (const file of ["/trademark.html", "/assets/trademark.js", "/assets/trademark.css"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file);
assert.match(read("infrastructure/amplify-custom-rules.json"), /"\/trademark\.html\/"/); assert.match(read("infrastructure/auth-api/index.mjs"), /path === "\/trademark\.html"/); assert.equal((read("assets/sigmund.js").match(/nameSheet: "/g) || []).length, 4);
// The box is the member's to tick, and a new version of its words is ticked again.
assert.equal(T.clean({ agreed: { version: "2026-01-01", at: "2026-12-27T01:00:00.000Z" } }).agreed, null); assert.equal(T.clean({ agreed: { version: T.NOTICE } }).agreed, null); assert.deepEqual(T.clean({ agreed: { version: T.NOTICE, at: "2026-12-27T01:00:00.000Z" } }).agreed, { version: T.NOTICE, at: "2026-12-27T01:00:00.000Z" });
assert.match(body, /if \(!sheet\.agreed\) \{ before\(\); return; \}/); assert.doesNotMatch(body, /box\.checked = true/); for (const text of ["not a law firm", "does not give legal advice", "does not create an attorney-client relationship"]) assert.ok(body.includes(text), text);
const terms = read("terms.html"); assert.match(terms, /id="not-a-law-firm"/); assert.match(terms, /do not provide legal advice, and using them does not create an attorney-client relationship/); assert.doesNotMatch(body, /you should file|covers your business|good chance/i);
console.log("PASS trademark sheet: the member picks everything, the fee adds up, nothing leaves the device, four languages");
