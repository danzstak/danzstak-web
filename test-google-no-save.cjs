"use strict";
// Google Places results are shown, never saved (owner 2026-12-14: "ok do it"; google-keep.mjs). Runs the club search's
// real merge (deduplicateVenues from index.mjs) on a place Google and OpenStreetMap both found, then the save filter:
// nothing Google gave (name, address, position, website, phone, categories) may reach the directory, and a place only
// Google found is not saved at all.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

(async () => {
  const keep = await import("./infrastructure/auth-api/google-keep.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const start = source.indexOf("function normalizedVenueText(");
  const end = source.indexOf("let reviewedVenueCache", start);
  assert.ok(start > 0 && end > start, "the merge helpers are where the test expects them");
  const context = vm.createContext({ mergeVenue: keep.mergeVenue, withProvenance: keep.withProvenance });
  vm.runInContext(source.slice(start, end) + "\nthis.deduplicateVenues = deduplicateVenues;", context);

  const google = {
    venueKey: "google-ChIJfixture0000000000000000", name: "The Rumble Room", address: "12 Main St, Springfield", locality: "Springfield",
    position: [-90.1, 38.1], distanceMiles: 1.2, websites: ["https://google-said.example/"], emails: [], phones: ["+1 555 0100"],
    categories: ["night club"], sourceName: "Google Places", sourceUrl: "https://maps.google.example/?cid=1"
  };
  const osm = {
    venueKey: "osm-node-42", name: "Rumble Room", address: "12 Main Street", locality: "Springfield",
    position: [-90.1001, 38.1001], distanceMiles: 1.3, websites: ["https://rumbleroom.example/"], emails: [], phones: [],
    categories: ["nightclub"], sourceName: "OpenStreetMap", sourceUrl: "https://www.openstreetmap.org/node/42"
  };
  const googleOnly = { ...google, venueKey: "google-ChIJonlyGoogle000000000000", name: "Only On Google", address: "9 Side St, Springfield", websites: ["https://only-google.example/"], phones: ["+1 555 0199"] };

  // Google first, as when its answer arrives before the other sources: the merged record must still be the OSM place.
  for (const order of [[google, osm], [osm, google]]) {
    const merged = context.deduplicateVenues(order.map(place => JSON.parse(JSON.stringify(place))));
    assert.equal(merged.length, 1, "Google and OpenStreetMap name one place");
    const [place] = merged;
    assert.ok(place.websites.includes("https://google-said.example/"), "the member still sees Google's website live");
    assert.ok(place.phones.includes("+1 555 0100"), "the member still sees Google's phone live");
    const saved = keep.savable(place);
    assert.ok(saved, "a place OpenStreetMap also found is saved");
    assert.equal(saved.venueKey, "osm-node-42", "saved under the OpenStreetMap key, never Google's");
    assert.equal(saved.name, "Rumble Room", "saved with OpenStreetMap's name");
    assert.equal(saved.address, "12 Main Street", "saved with OpenStreetMap's address");
    assert.deepEqual(saved.position, [-90.1001, 38.1001], "saved with OpenStreetMap's position");
    assert.equal(saved.sourceName, "OpenStreetMap");
    assert.deepEqual(saved.websites, ["https://rumbleroom.example/"], "Google's website is not saved");
    assert.deepEqual(saved.phones, [], "Google's phone is not saved");
    assert.deepEqual(saved.categories, ["nightclub"], "Google's categories are not saved");
  }

  const [onlyGoogle] = context.deduplicateVenues([JSON.parse(JSON.stringify(googleOnly))]);
  assert.equal(keep.savable(onlyGoogle), null, "a place only Google found is not saved");
  assert.equal(keep.savable({ ...googleOnly }), null, "a Google place that skipped the merge is not saved either");
  const lead = { venueKey: "web-lead-1", name: "Night Shift Presents", position: [1, 2], websites: ["https://nightshift.example/"], sourceName: "Brave Search" };
  assert.deepEqual(keep.savable(lead), lead, "places from other finders are saved as they are");

  // The save path uses the filter before anything is written.
  assert.match(source, /\(places \|\| \[\]\)\.map\(savable\)\.filter\(Boolean\)\.map\(place => clubFromPlace/, "saveFoundPlaces filters through savable first");
  assert.match(source, /import \{ (?:GOOGLE_PLACES_ON, )?mergeVenue, savable, withProvenance \} from "\.\/google-keep\.mjs";/);

  console.log("PASS test-google-no-save.cjs (Google's part of a merged place and Google-only places are shown, never saved).");
})().catch(error => { console.error(error); process.exit(1); });
