"use strict";
// Budget rooms only (owner 2026-12-01: "Stop suggesting $400 a night hotel rooms. Can you put the hotel prices in the mock
// schedule", "Parc 55 is an expensive hotel"). The tour plan suggests hostels, motels and budget inns, never upscale
// hotels, cheapest kind first, each with a typical nightly price; the browser and the server use the same rules.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { pathToFileURL } = require("node:url");
const browser = require("./assets/budget-rooms.js");
(async () => {
  const server = await import(pathToFileURL(path.resolve("infrastructure/auth-api/budget-rooms.mjs")).href);
  const names = ["Parc 55 San Francisco - A Hilton Hotel", "Hilton San Francisco Union Square", "Hotel Nikko Luxury", "Fairmont San Francisco", "Hyatt Regency", "Marriott Marquis", "The Westin St. Francis", "Kimpton Alton", "Omni Hotel", "Palace Hotel", "Resort at Squaw", "HI San Francisco Downtown Hostel", "Green Tortoise Hostel", "Motel 6 San Francisco", "Super 8 by Wyndham", "Days Inn", "Travelodge by the Bay", "Best Western Plus", "La Quinta Inn", "Hampton Inn", "Some Hotel", ""];
  for (const name of names) assert.deepEqual(browser.roomTier(name), server.roomTier(name), `the browser and the server agree on "${name}"`);
  for (const name of names.slice(0, 11)) assert.equal(browser.roomTier(name), null, `never suggested: ${name}`);
  assert.equal(browser.roomTier("Some Hotel"), null, "a hotel whose name says nothing about price is not suggested");
  assert.deepEqual(browser.roomTier("Green Tortoise Hostel"), { tier: "hostel", night: 45 });
  assert.deepEqual(browser.roomTier("Motel 6 San Francisco"), { tier: "motel", night: 85 });
  assert.deepEqual(browser.roomTier("La Quinta Inn"), { tier: "inn", night: 125 });
  const places = [{ name: "Parc 55 San Francisco - A Hilton Hotel", distanceMiles: 0.2 }, { name: "La Quinta Inn", distanceMiles: 1 }, { name: "Motel 6", distanceMiles: 3 }, { name: "Days Inn", distanceMiles: 2 }, { name: "Green Tortoise Hostel", distanceMiles: 5 }];
  const picked = browser.budgetRooms(places);
  assert.deepEqual(picked.map(p => p.name), ["Green Tortoise Hostel", "Days Inn", "Motel 6", "La Quinta Inn"], "cheapest kind first, then nearest; the Hilton is gone");
  assert.deepEqual(picked.map(p => p.nightly), [45, 85, 85, 125]);
  assert.deepEqual(server.budgetRooms(places), picked);
  // Wired in: the server keeps only budget rooms; the plan's sleep column and the room cards use them with a price.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), agent = fs.readFileSync("assets/booking-agent.js", "utf8"), page = fs.readFileSync("booking.html", "utf8");
  assert.match(index, /const rooms = budgetRooms\(hotelResults\.filter/); // suggested for the night, the first two shown
  assert.ok(!/saveFoundPlaces\(rooms/.test(index), "the finder saves no room (owner 2026-12-12: lodging is not an asset)");
  assert.ok(!/assetChange\("lodging"/.test(index), "no lodging total is raised");
  assert.match(index, /const hotels = budgetRooms\(deduplicateVenues\(/);
  assert.match(agent, /danzstakBudgetRooms\?\.budgetRooms\(market\?\.hotels/, "saved plans are filtered too");
  assert.match(agent, /about \$\{money\.format\(room\.nightly\)\}\/night/);
  assert.ok(page.indexOf("assets/budget-rooms.js") > 0 && page.indexOf("assets/budget-rooms.js") < page.indexOf("assets/booking-agent.js"));
  assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/assets/budget-rooms.js"'));
  const music = fs.readFileSync("assets/i18n-music.js", "utf8");
  assert.equal((music.match(/"about \{\}\/night"/g) || []).length, 3, "the price reads in Italian, French and Spanish");
  console.log("Budget rooms: ok (no upscale hotels, cheapest kind first, typical nightly price in the plan and on room cards, browser and server agree).");
})().catch(error => { console.error(error); process.exitCode = 1; });
