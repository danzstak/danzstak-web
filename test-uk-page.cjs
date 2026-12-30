"use strict";
// The UK sign-up page, uk.html (owner 2026-12-08: "make a uk page"): a Facebook-ready preview, every button goes to
// sign-up with ?src=uk (counted as "UK page" in Admin → Watch), nothing personal, words in it/fr/es.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const page = fs.readFileSync("uk.html", "utf8");
const script = fs.readFileSync("assets/uk.js", "utf8");
const meta = name => (page.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`)) || [])[1];

assert.equal(meta("og:url"), "https://danzstak.com/uk.html");
assert.equal(meta("og:image"), "https://danzstak.com/assets/danzstak-uk-card.jpg");
assert.equal(meta("og:image:width"), "1200");
assert.equal(meta("og:image:height"), "630");
assert.equal(meta("twitter:card"), "summary_large_image");
assert.ok(meta("og:title") && meta("og:description"), "title and description for the preview");

const jpg = fs.readFileSync("assets/danzstak-uk-card.jpg");
assert.equal(jpg.readUInt16BE(0), 0xffd8, "card is a JPEG");
let at = 2, size = null;
while (at < jpg.length) { const marker = jpg.readUInt16BE(at); if (marker >= 0xffc0 && marker <= 0xffc2) { size = [jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)]; break; } at += 2 + jpg.readUInt16BE(at + 2); }
assert.deepEqual(size, [1200, 630], "card is 1200x630");
assert.ok(jpg.length < 300000, "card stays small");

const links = [...page.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
assert.ok(links.length >= 2 && links.every(href => href === "https://danzstak.com/?src=uk"), "every button goes to sign-up with ?src=uk");
assert.match(fs.readFileSync("infrastructure/auth-api/ops.mjs", "utf8"), /SOURCE_TAGS = [^\n]*"uk"/, "the server counts uk");
assert.match(fs.readFileSync("assets/ops.js", "utf8"), /uk: "UK page"/, "Admin → Watch names it");
assert.doesNotMatch(page + script, /\{\{|unsubscribe|token=|mailto:|@[a-z0-9-]+\.[a-z]{2,}/i, "nothing personal or from the mail template");
assert.match(page, /Content-Security-Policy" content="default-src 'self'; connect-src 'self' https:\/\/api\.danzstak\.com https:\/\/www\.rampify\.dev;/);
assert.doesNotMatch(page, /<script>|style="/, "no inline script or style under the page's CSP");

const keys = [...page.matchAll(/data-t="([a-z0-9]+)"/g)].map(match => match[1]);
for (const code of ["it", "fr", "es"]) {
  const block = script.match(new RegExp(`\\b${code}: \\{([^\\n]+)\\}`))[1];
  for (const key of [...keys, "left"]) assert.match(block, new RegExp(`\\b${key}: "`), `${code} has ${key}`);
}
assert.match(fs.readFileSync("service-worker.js", "utf8"), /"\/uk\.html"/);
// DanzStak is for everybody (owner 2026-12-08: "its for everybody", "all types of users"): the page never addresses
// only the music scene, and it says what non-musicians get (selling what they make, chat and calls) as well as music.
assert.doesNotMatch(page, /underground/i, "the UK page speaks to everyone, not only the underground");
assert.match(page, /Sell what you make/, "makers and sellers are invited");
assert.match(page, /Chat and call free/, "chat and calls are offered");
assert.match(page, /Play music\? Get booked/, "music stays one section, not the whole page");
// No waitlist (owner 29 Dec 2026: "there should be no wait-list"): the buttons always say sign up.
assert.doesNotMatch(script, /waitlist|\bwait: "|status\.open === false/i, "no waitlist words or full state");
console.log("UK page: preview tags, 1200x630 card, every button to sign-up with ?src=uk, counted, nothing personal, it/fr/es.");

// Amplify can serve this page at /uk/ as well as /uk.html: a relative "assets/..." then points at /uk/assets/ and the page
// loads unstyled (owner 8 Dec: "that url is going to https://danzstak.com/eu/", "the html is not right"). Every local
// file is linked from the site root.
for (const m of fs.readFileSync("uk.html", "utf8").matchAll(/(?:href|src)="([^"]+)"/g)) {
  assert.ok(/^(\/|https:|#|mailto:)/.test(m[1]), `uk.html links "${m[1]}" relative to the page's address`);
}
