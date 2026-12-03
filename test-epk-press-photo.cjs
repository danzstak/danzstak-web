"use strict";
// The press photo the act already uses (owner 2026-12-03: "Ai should find the press foto I use"): epk-press-photo.js
// groups the same picture by a difference hash and picks the one found on the most different sites; copies go in once.
const assert = require("node:assert/strict");
const { hashFromGrey, distance, groups, mostUsed, SAME } = require("./assets/epk-press-photo.js");

// 9x8 grey grids: a picture, the same picture a little lighter and noisier (resized, recompressed), and a different one.
const picture = Array.from({ length: 72 }, (_, i) => (i * 37) % 255);
const again = picture.map((value, i) => Math.min(255, value * 1.05 + (i % 7 === 0 ? 2 : 0)));
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const other = Array.from({ length: 72 }, () => Math.floor(rnd() * 255));
const [a, b, c] = [picture, again, other].map(hashFromGrey);
assert.equal(a.length, 64);
assert.ok(distance(a, b) <= SAME, `the same picture stays within ${SAME} bits (${distance(a, b)})`);
assert.ok(distance(a, c) > SAME, `a different picture is far (${distance(a, c)})`);

const items = [
  { hash: a, site: "Bandcamp", pixels: 240 * 240 },
  { hash: c, site: "Bandcamp", pixels: 240 * 240 },
  { hash: b, site: "Spotify", pixels: 640 * 640 },
  { hash: b, site: "Resident Advisor", pixels: 300 * 300 },
  { hash: "", site: "Discogs", pixels: 0 }
];
assert.deepEqual(groups(items), [[0, 2, 3], [1]], "the same picture is one group; an unreadable one is left out");
assert.deepEqual(mostUsed(items), { best: 2, copies: [0, 3], sites: ["Bandcamp", "Spotify", "Resident Advisor"] }, "the sharpest copy of the picture on the most sites");
// The same picture twice on one site is not "used across the act's sites".
assert.equal(mostUsed([{ hash: a, site: "Bandcamp", pixels: 1 }, { hash: b, site: "Bandcamp", pixels: 2 }, { hash: c, site: "Spotify", pixels: 3 }]), null);
console.log("Press photo you use: ok (same picture grouped, different kept apart, most sites wins, sharpest copy, one site isn't enough)");
