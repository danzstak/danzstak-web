"use strict";
// Sigmund's fixes after the 20 Dec listing test: each point has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const D = await load("infrastructure/auth-api/sigmund-data.mjs");
  const { SIGMUND_HELP } = await load("infrastructure/auth-api/sigmund-help.mjs");

  // Fee: Sigmund's rules give both parts of the buyer's fee (Help is checked in every language by test-help.cjs).
  const rules = read("infrastructure/auth-api/sigmund.mjs");
  assert.match(rules, /the buyer pays 6% of the price plus \$1 when the order is under \$30/);
  for (const code of ["en", "it", "fr", "es"]) {
    const fee = JSON.stringify((SIGMUND_HELP[code] || []).filter(item => /6\s?%/.test(item.a)));
    assert.match(fee, /(\$1\b|\b1\s?\$)/, `${code}: Sigmund's Help copy keeps the $1`);
  }

  // The EPK look that follows the calendar is "Seasonal", never "Holiday", in Help and in Sigmund's copy of it.
  assert.ok(!/\bHoliday\b/.test(JSON.stringify(SIGMUND_HELP)), "Sigmund's Help never says Holiday");
  for (const code of ["en", "es"]) assert.ok(!/\bHoliday\b/.test(read(`assets/help-content.${code}.js`)), `${code}: Help never says Holiday`);
  assert.match(read("assets/help-content.en.js"), /Seasonal, which changes with the calendar/);
  assert.match(read("assets/help-content.es.js"), /De temporada, que cambia con el calendario/);

  // Never an invented row: a place said to be on DanzStak stays only when this turn's lookup returned it.
  const found = [{ kind: "club", title: "The Palladium", subtitle: "Worcester", facts: "Worcester, MA · live venue" }];
  const answer = "There are clubs on DanzStak in Massachusetts. The Palladium in Worcester is on DanzStak. The Raven Room has a row on DanzStak. Use the Booking Agent to pitch them.";
  const kept = S.dropInventedPlaces(answer, found, "metal clubs in Massachusetts");
  assert.ok(kept.includes("The Palladium in Worcester is on DanzStak."));
  assert.ok(!kept.includes("Raven Room"), "an invented row is taken out");
  assert.ok(kept.includes("Use the Booking Agent"), "the rest of the answer stays");
  assert.equal(S.dropInventedPlaces("The Worcester row on DanzStak lists Electric Haze.", [], "clubs near Boston"), "", "the Worcester row he cited is dropped");
  assert.equal(S.dropInventedPlaces("Try Electric Haze in Worcester.", [], ""), "Try Electric Haze in Worcester.", "a place not said to be on DanzStak is left to the other rules");
  assert.match(rules, /out\.answer = dropInventedPlaces\(dropInsideNames\(out\.answer\), siteItems, question, helpList\);\n\s*if \(!out\.answer\)/, "applied before the answer goes out");

  // One radio station, one card: same website domain, or the same frequency in the same town.
  const radio = [
    { kind: "radio", name: "XRAY.fm", website: "https://xray.fm/", locality: "Portland", genres: ["indie"] },
    { kind: "radio", name: "KXRY", website: "https://www.xray.fm/about", locality: "Portland", genres: ["indie"] },
    { kind: "radio", name: "KBOO 90.7 FM", website: "https://kboo.fm/", locality: "Portland", genres: ["indie"] },
    { kind: "radio", name: "Community 90.7", website: "https://other.example/", locality: "Portland", genres: ["indie"] },
    { kind: "radio", name: "WXYZ 90.7", website: "https://wxyz.example/", locality: "Seattle", genres: ["indie"] }
  ];
  const merged = D.mergeRadioTwins(radio);
  assert.deepEqual(merged.map(row => row.name), ["XRAY.fm / KXRY", "KBOO 90.7 FM / Community 90.7", "WXYZ 90.7"]);
  const shown = D.rankClubs(radio.slice(0, 2), { kind: "radio", query: "", place: "Portland" });
  assert.equal(shown.length, 1);
  assert.deepEqual(shown[0].name.split(" / ").sort(), ["KXRY", "XRAY.fm"], "one card with both names");
  assert.equal(D.countPlaces(radio.slice(0, 2), { kind: "radio", query: "", place: "Portland" }).count, 1, "counted once");

  // Kind check: lodging is never a radio station, club or promoter; a venue or club is never a promoter.
  assert.equal(D.wrongKind({ kind: "radio", name: "Generator Hostel" }), true);
  assert.equal(D.wrongKind({ kind: "club", name: "Hotel Utah", categories: ["hotel"] }), true);
  assert.equal(D.wrongKind({ kind: "promoter", name: "Sunset B&B" }), true);
  assert.equal(D.wrongKind({ kind: "promoter", name: "Night Moves", categories: ["live venue"] }), true);
  assert.equal(D.wrongKind({ kind: "promoter", name: "Club Night Crew", categories: ["promoter"] }), false, "a promoter of club nights stays");
  assert.equal(D.wrongKind({ kind: "club", name: "The Chapel", categories: ["live venue"] }), false);
  const clubs = [
    { kind: "club", name: "Hostel Beats", categories: ["hostel"], locality: "Berlin" },
    { kind: "club", name: "Tresor", categories: ["club"], locality: "Berlin" }
  ];
  assert.deepEqual(D.rankClubs(clubs, { kind: "clubs", query: "", place: "Berlin" }).map(row => row.name), ["Tresor"]);
  assert.equal(D.countPlaces(clubs, { kind: "clubs", query: "", place: "Berlin" }).count, 1);
  assert.ok(!/UpdateItem|PutItem|BatchWrite/.test(read("infrastructure/auth-api/sigmund-data.mjs")), "display only: no row is changed");

  console.log("sigmund listing fixes (20 Dec): ok");
})().catch(error => { console.error(error); process.exit(1); });
