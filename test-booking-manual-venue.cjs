"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { createHash } = require("node:crypto");

const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
const helper = api.slice(api.indexOf("async function addManualBookingVenue("), api.indexOf("const verifiedSanFranciscoRooms"));
let authenticated = "owner-a", lookup, savedReview;
class GeocodeCommand { constructor(input) { this.input = input; } }
class PutItemCommand { constructor(input) { this.input = input; } }
const savedClubs = [];
const opened = [];
const context = vm.createContext({
  saveFoundClubs: async venues => { savedClubs.push(...venues); },
  URL, createHash, GeocodeCommand, PutItemCommand,
  sha256: value => createHash("sha256").update(value).digest("hex"),
  now: () => Date.parse("2026-10-30T12:00:00Z") / 1000,
  corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
  getAuthenticatedUser: async () => authenticated,
  parseJsonBody: event => event.body,
  tourGenres: new Set(["DIY Punk", "Metal", "Rock", "DJ / Electronic", "Hip-Hop", "Jazz", "Orchestra / Classical", "Other"]),
  supportTicketsTable: "DANZSTAK-SupportTickets",
  isHouseAccount: id => id === "house-act",
  houseOpens: async (id, clubs) => { opened.push([id, ...clubs.map(club => club.name)]); },
  db: { send: async command => { savedReview = command.input; return {}; } },
  geoPlaces: { send: async command => {
    lookup = command.input;
    return { ResultItems: [{ Position: [-122.42, 37.76], Address: { Locality: "San Francisco" } }] };
  } }
});
vm.runInContext(helper, context);
const request = (body, origin = "https://danzstak.com") => context.addManualBookingVenue({ headers: { origin }, body });

(async () => {
  assert.equal((await request({}, "https://evil.example")).statusCode, 403);
  authenticated = "";
  assert.equal((await request({})).statusCode, 401);
  authenticated = "owner-a";
  const classification = { genre: "DIY Punk", venueType: "diy" };
  assert.equal((await request({ name: "Room", address: "100 Music St", ...classification })).statusCode, 400, "a public contact is required");
  assert.equal((await request({ name: "Room", address: "100 Music St", website: "http://insecure.example", ...classification })).statusCode, 400, "websites must use HTTPS");
  assert.equal((await request({ name: "Room", address: "100 Music St", website: "https://room.example", genre: "Comedy", venueType: "club" })).statusCode, 400, "unsupported classifications must be rejected");
  const response = await request({ name: "The Room", address: "100 Music St, San Francisco", website: "https://room.example/book", email: "BOOKING@ROOM.EXAMPLE", phone: "+1 415 555 1212", ...classification });
  assert.equal(response.statusCode, 200);
  const venue = JSON.parse(response.body).venue;
  assert.equal(lookup.QueryText, "100 Music St, San Francisco");
  assert.deepEqual(Array.from(venue.position), [-122.42, 37.76]);
  assert.deepEqual(Array.from(venue.emails), ["booking@room.example"]);
  assert.equal(venue.sourceName, "Member-added public booking lead");
  assert.equal(venue.contactVerificationRequired, true);
  assert.ok(venue.categories.includes("DIY Punk"));
  assert.ok(venue.categories.includes("diy"));
  assert.match(venue.activityEvidence, /Verify the official website/);
  assert.equal(savedClubs.length, 0, "a club not certified public stays in the member's own list only");
  assert.equal(opened.length, 0, "a member's own club stays locked until they open it");
  authenticated = "house-act"; await request({ name: "Mail Room", address: "100 Music St", email: "booking@room.example", ...classification }); await request({ name: "No Mail", address: "100 Music St", website: "https://room.example", ...classification });
  assert.deepEqual(opened, [["house-act", "Mail Room"]], "the owner's own acts never pay for a club they typed in"); authenticated = "owner-a";
  const uncertified = await request({ name: "The Room", address: "100 Music St", website: "https://room.example", submitForReview: true, ...classification });
  assert.equal(uncertified.statusCode, 400, "directory review requires public-venue certification");
  const reviewed = await request({ name: "The Room", address: "100 Music St", website: "https://room.example", submitForReview: true, publicVenueCertified: true, ...classification });
  assert.equal(JSON.parse(reviewed.body).reviewSubmitted, true);
  assert.deepEqual(savedClubs.map(club => club.name), ["The Room"], "a club certified public joins the club database (owner 2026-12-01)");
  assert.equal(savedReview.Item.status.S, "pending-review");
  assert.equal(savedReview.Item.category.S, "venue-directory");
  assert.equal(savedReview.Item.publicVenueCertified.BOOL, true);
  assert.equal(savedReview.Item.userEmail, undefined, "the review queue must not duplicate account email addresses");

  const markup = fs.readFileSync("booking.html", "utf8");
  const client = fs.readFileSync("assets/booking-map.js", "utf8");
  for (const id of ["manualVenueForm", "manualVenueName", "manualVenueAddress", "manualVenueWebsite", "manualVenueEmail", "manualVenuePhone", "manualVenueGenre", "manualVenueType", "manualVenueReview", "manualVenueCertification", "manualVenueStatus"]) {
    assert.match(markup, new RegExp(`id=["']${id}["']`), `${id} must be present`);
  }
  assert.match(client, /\/tour\/manual-venue/, "the missing-club form must use the authenticated geocoder");
  assert.match(client, /selectedVenues\.set\(venueIdentity\(place\), place\)/, "a resolved club must enter the private booking list");
  assert.match(client, /addVenueMarker\(place, true\)/, "a resolved club must be pinned on the map");
  assert.match(client, /publicVenueCertified/, "the client must certify public information before directory review");
  console.log("Manual venue checks passed: auth, validation, public contacts, geocoding, private selection, moderated review, and map pinning.");
})().catch(error => { console.error(error); process.exitCode = 1; });
