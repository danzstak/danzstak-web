"use strict";
// How to make an EPK, how-to-make-an-epk.html (owner approved the wording 20 Dec 2026, after the Rampify read of
// "how to make an epk"). A static page for search: the logo, no prices or counts, every DanzStak step as Help says it,
// the FAQ in the page and in its structured data word for word, links from the site root, no inline script or style.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const page = fs.readFileSync("how-to-make-an-epk.html", "utf8");
const text = page.split("<body>")[1].replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

assert.match(page, /<link rel="canonical" href="https:\/\/danzstak\.com\/how-to-make-an-epk\.html">/);
assert.match(page, /<h1>How to make an EPK<\/h1>/);
assert.match(page, /<img class="howto-logo" src="\/assets\/danzstak-logo-192\.png"[^>]*alt="DanzStak">/, "the logo is on the page");
assert.equal((page.match(/<h1/g) || []).length, 1, "one heading");
// No numbers in print (owner 15 Dec): no prices, no counts.
assert.doesNotMatch(text, /\$|€|£|\d/, "no prices or numbers in the words");
assert.doesNotMatch(page, /<script>|style="/, "no inline script or style under the page's CSP");
for (const m of page.matchAll(/(?:href|src)="([^"]+)"/g)) assert.ok(/^(\/|https:|#)/.test(m[1]), `"${m[1]}" is linked from the site root`);
assert.ok([...page.matchAll(/class="howto-go" href="([^"]+)"/g)].every(m => m[1] === "/epk.html"), "Build your EPK free opens the EPK Builder");

// DanzStak's own steps say what Help says.
const help = fs.readFileSync("infrastructure/auth-api/sigmund-help.mjs", "utf8");
for (const words of ["Save private draft", "Nobody sees a draft", "Find covers on my links", "Changing the look never changes your words", "DanzStak never asks for ID or a selfie", "Press PDF, Full PDF and a QR code", "Building it, editing it and sending it yourself are free, always", "Is this you?"])
  assert.ok(help.includes(words), `Help still says "${words}"`);

// The questions on the page are the FAQ structured data, word for word.
const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"].find(item => item["@type"] === "FAQPage");
const shown = [...page.slice(page.indexOf("<h2>Questions</h2>")).matchAll(/<h3>([^<]+)<\/h3>\s*<p>([^<]+)<\/p>/g)].map(m => [m[1], m[2]]);
assert.deepEqual(ld.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), shown, "structured data matches the questions on the page");
assert.equal(shown.length, 4);

assert.match(fs.readFileSync("sitemap.xml", "utf8"), /<loc>https:\/\/danzstak\.com\/how-to-make-an-epk\.html<\/loc>/);
const rules = JSON.parse(fs.readFileSync("infrastructure/amplify-custom-rules.json", "utf8"));
assert.ok(rules.some(r => r.source === "/how-to-make-an-epk.html/" && r.target === "/how-to-make-an-epk.html" && r.status === "301"), "the slash form 301s");
console.log("EPK how-to page: logo, no numbers, Help's words, FAQ data matches, in the sitemap.");
