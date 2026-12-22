"use strict";
// Sigmund's fixes after test set 5 (20 Dec, 54 of 55): the one miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const D = await load("infrastructure/auth-api/sigmund-data.mjs");
  const S = await load("infrastructure/auth-api/sigmund.mjs");

  // #267: "about 8 metal clubs in Paris", but higher-tier clubs that don't list metal took card spots.
  const rows = [
    { kind: "club", name: "Big Room", locality: "Paris", country: "FR", tier: "verified", genres: ["techno", "house"] },
    { kind: "club", name: "Grand Hall", locality: "Paris", country: "FR", tier: "replied", genres: ["pop"] },
    { kind: "club", name: "Noise Cave", locality: "Paris", country: "FR", tier: "found", genres: ["metal"] },
    { kind: "club", name: "Late Bar", locality: "Paris", country: "FR", tier: "found", categories: ["bar", "club", "live", "venue"], genres: ["rock", "punk", "indie", "garage", "metal"] },
    { kind: "club", name: "Lyon Metal", locality: "Lyon", country: "FR", tier: "verified", genres: ["metal"] }
  ];
  const ask = { kind: "clubs", query: "metal", place: "Paris" };
  const ranked = D.rankClubs(rows, ask).map(row => row.name);
  assert.deepEqual(ranked.slice(0, 2).sort(), ["Late Bar", "Noise Cave"], "places that list the genre come first");
  assert.ok(!ranked.includes("Lyon Metal"), "other towns stay out");
  assert.equal(D.countPlaces(rows, ask).count, 2, "the count and the first cards agree");
  // Every place the count matched shows the genre on its card, even as its 5th genre.
  for (const row of rows.filter(row => ["Noise Cave", "Late Bar"].includes(row.name))) {
    assert.match(D.clubCard(row).facts, /metal/, row.name);
  }
  // No genre asked: tier order stays as it was.
  assert.equal(D.rankClubs(rows, { kind: "clubs", query: "", place: "Paris" })[0].name, "Big Room");
  assert.match(S.RULES.join ? S.RULES.join("\n") : S.RULES, /never call an item by that genre unless its facts list it[^"]*#267/);

  console.log("sigmund eval fixes 7: ok");
})().catch(error => { console.error(error); process.exit(1); });
