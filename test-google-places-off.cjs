"use strict";
// Google Places is off (owner 2026-12-14, "you choose"; GOOGLE_PLACES_ON in google-keep.mjs). Runs the club search's real
// googlePlacesSearch from index.mjs with a key reader and a fetch that fail the test if touched: it must answer "skipped"
// without reading the key or calling Google. Sigmund's finder must not read the Places secret or build a Google map while
// the switch is off.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

(async () => {
  const keep = await import("./infrastructure/auth-api/google-keep.mjs");
  assert.equal(keep.GOOGLE_PLACES_ON, false, "Google Places stays off until the owner says otherwise");

  const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const start = source.indexOf("async function googlePlacesSearch(");
  // The function ends at the first "}" alone on a line (CI checks files out on Windows, so lines may end in \r\n).
  const close = /\r?\n\}\r?\n/g; close.lastIndex = start;
  const found = start > 0 ? close.exec(source) : null;
  const end = found ? found.index + found[0].length : -1;
  assert.ok(start > 0 && end > start, "googlePlacesSearch is where the test expects it");
  const touched = [];
  const context = vm.createContext({
    GOOGLE_PLACES_ON: keep.GOOGLE_PLACES_ON,
    googlePlacesKey: async () => { touched.push("key"); return "fixture-key"; },
    fetch: async url => { touched.push(String(url)); throw new Error("Google must not be called"); },
    mapLimit: async (items, limit, fn) => { for (const item of items) await fn(item); },
    AbortController, setTimeout, clearTimeout, googlePlace: place => place, Math, String, JSON, Error
  });
  vm.runInContext(source.slice(start, end) + "\nthis.googlePlacesSearch = googlePlacesSearch;", context);
  const result = await context.googlePlacesSearch({ label: "Springfield", position: [-90.1, 38.1], languageCode: "en" }, ["night club", "live music venue"], 30);
  assert.equal(result.skipped, true, "the club search skips Google");
  assert.deepEqual(Array.from(result.places), [], "and gets no Google places");
  assert.deepEqual(touched, [], "neither the key nor Google was touched");

  // The switch on (the day the owner turns it back on): the same function reads the key and calls Google.
  const onContext = vm.createContext({ ...context, GOOGLE_PLACES_ON: true });
  vm.runInContext(source.slice(start, end) + "\nthis.googlePlacesSearch = googlePlacesSearch;", onContext);
  touched.length = 0;
  await onContext.googlePlacesSearch({ label: "Springfield", position: [-90.1, 38.1], languageCode: "en" }, ["night club"], 30).catch(() => {});
  assert.ok(touched.includes("key"), "on, it reads the key (so the off test above is real)");

  const finder = fs.readFileSync("infrastructure/auth-api/sigmund-finder-lambda.mjs", "utf8");
  assert.match(finder, /import \{ GOOGLE_HOLD, GOOGLE_PLACES_ON \} from "\.\/google-keep\.mjs";/, "the finder reads the same switch");
  assert.match(finder, /GOOGLE_PLACES_ON \? secret\(env\.GOOGLE_PLACES_SECRET_NAME \|\| "danzstak\/places\/google-key"/, "off: the finder never reads the Places secret");
  assert.match(finder, /maps: \{ google: GOOGLE_PLACES_ON \? googlePlaces\(\{ apiKey: placesKey \}\) : null,/, "off: no Google map lead");
  console.log("Google Places off: the club search answers skipped without reading the key or calling Google, and Sigmund's finder reads no Places secret and builds no Google map; one switch (google-keep.mjs) turns both.");
})().catch(error => { console.error(error); process.exit(1); });
