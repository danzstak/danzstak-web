"use strict";
// The public Christmas card, christmas.html (owner 2026-12-06): a Facebook-ready preview, the sign-up link, nothing
// personal from the mailing (no yes or unsubscribe links, no addresses, no template placeholders), words in it/fr/es.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const page = fs.readFileSync("christmas.html", "utf8");
const script = fs.readFileSync("assets/christmas.js", "utf8");
const meta = name => (page.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`)) || [])[1];

assert.equal(meta("og:url"), "https://danzstak.com/christmas.html");
assert.equal(meta("og:image"), "https://danzstak.com/assets/danzstak-christmas-card.jpg");
assert.equal(meta("og:image:width"), "1200");
assert.equal(meta("og:image:height"), "630");
assert.equal(meta("twitter:card"), "summary_large_image");
assert.ok(meta("og:title") && meta("og:description"), "title and description for the preview");

const jpg = fs.readFileSync("assets/danzstak-christmas-card.jpg");
assert.equal(jpg.readUInt16BE(0), 0xffd8, "card is a JPEG");
let at = 2, size = null;
while (at < jpg.length) { const marker = jpg.readUInt16BE(at); if (marker >= 0xffc0 && marker <= 0xffc2) { size = [jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)]; break; } at += 2 + jpg.readUInt16BE(at + 2); }
assert.deepEqual(size, [1200, 630], "card is 1200x630");
assert.ok(jpg.length < 300000, "card stays small");

assert.match(page, /href="https:\/\/danzstak\.com\/\?from=xmas-card"/, "Claim your place goes to sign-up");
assert.doesNotMatch(page + script, /\{\{|unsubscribe|token=|mailto:|@[a-z0-9-]+\.[a-z]{2,}/i, "nothing personal or from the mail template");
assert.match(page, /Content-Security-Policy" content="default-src 'self'; connect-src 'self' https:\/\/api\.danzstak\.com https:\/\/www\.rampify\.dev;/);
assert.doesNotMatch(page, /<script>|style="/, "no inline script or style under the page's CSP");

const keys = [...page.matchAll(/data-t="([a-z0-9]+)"/g)].map(match => match[1]);
for (const code of ["it", "fr", "es"]) {
  const block = script.match(new RegExp(`\\b${code}: \\{([^\\n]+)\\}`))[1];
  for (const key of [...keys, "left"]) assert.match(block, new RegExp(`\\b${key}: "`), `${code} has ${key}`);
}
assert.match(fs.readFileSync("service-worker.js", "utf8"), /"\/christmas\.html"/);
console.log("Christmas card page: preview tags, 1200x630 card, sign-up link, nothing personal, it/fr/es.");
