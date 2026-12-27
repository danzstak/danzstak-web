"use strict";
// Holiday and season looks (owner 2026-12-01): the calendar picks the right one, each can be picked on its own,
// every text pair reads at 4.5:1 or better, and a hometown layered on a season still reads.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const S = require("./assets/epk-seasons.js");
const H = require("./assets/hometown-looks.js");

const at = (y, m, d) => new Date(y, m - 1, d, 12);
const cases = [
  [at(2026, 12, 1), "christmas"], [at(2026, 12, 25), "christmas"], [at(2026, 12, 26), "christmas"],
  [at(2026, 12, 31), "newyear"], [at(2027, 1, 1), "newyear"], [at(2027, 1, 6), "newyear"],
  [at(2027, 1, 7), "winter"], [at(2027, 1, 20), "winter"],
  // 2027: Easter 28 Mar, so Mardi Gras is 9 Feb and Carnival runs 27 Jan – 9 Feb, before Valentine's.
  [at(2027, 1, 27), "carnival"], [at(2027, 2, 9), "carnival"], [at(2027, 2, 10), "valentine"], [at(2027, 2, 14), "valentine"],
  [at(2027, 2, 20), "winter"], [at(2027, 3, 21), "spring"], [at(2027, 5, 31), "spring"],
  [at(2027, 6, 1), "summer"], [at(2027, 8, 31), "summer"], [at(2027, 9, 1), "autumn"],
  [at(2027, 10, 15), "halloween"], [at(2027, 10, 31), "halloween"], [at(2027, 11, 2), "halloween"], [at(2027, 11, 3), "autumn"], [at(2027, 11, 30), "autumn"],
  // 2026: Easter 5 Apr, Mardi Gras 17 Feb: Carnival, Valentine's week wins 10-15 Feb, then Carnival to Mardi Gras.
  [at(2026, 2, 5), "carnival"], [at(2026, 2, 14), "valentine"], [at(2026, 2, 16), "carnival"], [at(2026, 2, 17), "carnival"], [at(2026, 2, 18), "winter"],
  [at(2028, 2, 29), "carnival"], [at(2032, 2, 29), "winter"]
];
for (const [date, id] of cases) assert.equal(S.seasonFor(date).id, id, date.toDateString());
assert.equal(new Date(S.easter(2027)).toISOString().slice(0, 10), "2027-03-28");
assert.equal(new Date(S.easter(2026)).toISOString().slice(0, 10), "2026-04-05");
// Every day of two years has a season.
for (let day = 0; day < 731; day++) assert.ok(S.seasonFor(new Date(2027, 0, 1 + day)), `day ${day}`);
assert.equal(S.resolve("holiday", at(2027, 7, 4)).id, "summer", "Seasonal follows the calendar");
assert.equal(S.resolve("halloween", at(2027, 7, 4)).id, "halloween", "a picked season stays put");
assert.equal(S.resolve("techno"), null);
// The closet (owner 14 Dec 2026: an EPK that picked a holiday look by name "goes back to default"): outside its own
// dates a holiday look shows Techno; inside them, and for the four seasons, nothing changes.
assert.deepEqual([...S.HOLIDAYS], ["christmas", "newyear", "valentine", "carnival", "halloween"]);
assert.equal(S.inCloset("christmas", at(2026, 12, 26)), false, "Christmas Day after: still Christmas on the 26th");
assert.equal(S.inCloset("christmas", at(2026, 12, 27)), true, "27 Dec: Christmas is in the closet");
assert.equal(S.inCloset("christmas", at(2027, 12, 1)), false, "back out on next year's dates");
assert.equal(S.inCloset("newyear", at(2027, 1, 6)), false); assert.equal(S.inCloset("newyear", at(2027, 1, 7)), true);
assert.equal(S.inCloset("halloween", at(2027, 7, 4)), true); assert.equal(S.inCloset("halloween", at(2027, 10, 31)), false);
assert.equal(S.inCloset("carnival", at(2027, 2, 9)), false); assert.equal(S.inCloset("carnival", at(2027, 2, 10)), true);
for (const id of ["winter", "spring", "summer", "autumn", "holiday", "techno"]) assert.equal(S.inCloset(id, at(2027, 7, 4)), false, `${id} is not a holiday`);
const epkSource = fs.readFileSync("assets/epk.js", "utf8");
assert.match(epkSource, /const chosen = seasons\(\)\?\.inCloset\?\.\(picked\) \? "techno" : picked;/, "the EPK shows Techno for a holiday look out of its dates");
assert.match(epkSource, /syncLookSwatches\(picked\)/, "the picker still shows what the member picked");

// Contrast: ink and accent on the ground, and the heading mark's ribbon, at 4.5:1 or better.
for (const s of S.SEASONS) {
  for (const [name, fg] of [["ink", s.ink], ["accent", s.accent]]) assert.ok(H.contrast(fg, s.ground) >= 4.5, `${s.id} ${name} ${H.contrast(fg, s.ground).toFixed(2)}`);
  // The ribbon only draws the heading mark and the hero's top edge: non-text, 3:1 (WCAG 1.4.11).
  assert.ok(H.contrast(s.ribbon, s.ground) >= 3, `${s.id} ribbon ${H.contrast(s.ribbon, s.ground).toFixed(2)}`);
  assert.ok(H.contrast(s.ink, s.page) >= 4.5, `${s.id} ink on page`);
  // A hometown on top of the season keeps 4.5:1 for every curated city.
  for (const city of H.CITIES) {
    const c = H.compose({ ground: s.ground, ink: s.ink, accent: s.accent }, H.hometownLook(city.name));
    assert.ok(H.contrast(c.ink, c.ground) >= 4.5 && H.contrast(c.accent, c.ground) >= 4.5, `${s.id} + ${city.id}`);
  }
}

// Wiring: the picker lists each, the server keeps each, the page loads the seasons before the builder.
const html = fs.readFileSync("epk.html", "utf8"), client = fs.readFileSync("assets/epk.js", "utf8"), api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
for (const id of S.IDS) {
  assert.match(html, new RegExp(`<option value="${id}">`), id);
  assert.match(api, new RegExp(`"${id}"`), `server keeps ${id}`);
  assert.match(client, new RegExp(`"${id}"`), `builder knows ${id}`);
}
assert.ok(html.indexOf("assets/epk-seasons.js") > 0 && html.indexOf("assets/epk-seasons.js") < html.indexOf("assets/epk.js?"), "seasons load before the builder");
assert.match(html, /id="epkLookSwatches"/);
assert.match(fs.readFileSync("service-worker.js", "utf8"), /"\/assets\/epk-seasons\.js"/, "works offline");
// Translations: every new picker line and swatch name in it/fr/es.
global.window = {}; require("./assets/i18n-music.js");
const dict = window.danzstakTranslations;
for (const key of ["Holidays and seasons", "Seasonal — changes with the calendar", "See each look", "Seasonal", "Christmas", "New Year's Eve", "Valentine's", "Carnival", "Winter", "Spring", "Summer", "Autumn", "Autumn — rust, amber and falling leaves"]) for (const lang of ["it", "fr", "es"]) assert.ok(dict[lang][key], `${lang}: ${key}`);
console.log(`EPK season checks passed: ${S.SEASONS.length} holiday and season looks, the calendar over two years (Carnival from Easter), contrast with and without ${H.CITIES.length} hometowns, picker, server, offline, it/fr/es.`);
