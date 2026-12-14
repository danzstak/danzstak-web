const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
const start = api.indexOf("function isPromoterName");
const end = api.indexOf("function hasBookingContact", start);
assert.ok(start >= 0 && end > start, "venue quality helpers must exist");

const context = vm.createContext({});
vm.runInContext(api.slice(start, end), context);
const isBookableClub = vm.runInContext("isBookableClub", context);

assert.equal(isBookableClub({ name: "Bottom of the Hill", categories: ["Live Music Venue", "Bar", "Punk"] }, "DIY Punk"), true);
// Owner 2026-12-01: "another planet is a large promoter in the bayarea": promoters are listed under Promoters, tagged.
const isPromoterName = vm.runInContext("isPromoterName", context), mapPromoterLead = vm.runInContext("mapPromoterLead", context);
for (const name of ["Another Planet Entertainment", "Goldenvoice Productions", "Noise Pop Presents", "Folklore Concerts"]) assert.equal(isPromoterName(name), true, name);
for (const name of ["The Independent", "Musicians Entrance", "Public Works"]) assert.equal(isPromoterName(name), false, name);
assert.equal(mapPromoterLead({ name: "Another Planet Entertainment", categories: ["concert_hall", "Event planner"] }).kind, "promoter");
assert.equal(JSON.stringify(mapPromoterLead({ name: "Another Planet Entertainment", categories: ["concert_hall", "Event planner"] }).categories), JSON.stringify(["Promoter", "Event planner"]));
assert.match(api, /const mapPromoters = deduplicateVenues\(venueBatches\.flat\(\)\.filter\(place => nearby\(place, 60\) && isPromoterName\(place\.name\)/, "promoters on the map join the Promoters list");
// Owner 2026-12-01, a San Francisco search: "why does musicians entrance show up when that is the entrance for the san
// francisco symphony". Parts of a building, performing groups and companies are never rooms, whatever their category.
for (const name of ["Musicians Entrance", "Stage Door", "Davies Symphony Hall Box Office", "Fillmore Parking", "Will Call", "Paul Dresher Ensemble", "San Francisco Symphony", "Another Planet Entertainment", "Goldenvoice Productions", "Noise Pop Presents", "Sleeping Dragon Records"]) {
  assert.equal(isBookableClub({ name, categories: ["live_music_venue", "concert_hall"] }, "Techno"), false, `${name} is not a room`);
}
for (const name of ["The Independent", "Bimbo's 365 Club", "The Chapel", "Great American Music Hall", "Public Works", "Records Bar & Stage"]) {
  assert.equal(isBookableClub({ name, categories: ["live_music_venue"] }, "Techno"), true, `${name} is a room`);
}
assert.equal(isBookableClub({ name: "Kilowatt", categories: ["Bar", "Live Music"] }, "Rock"), true);
assert.equal(isBookableClub({ name: "Bill Graham Civic Auditorium", categories: ["Auditorium"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Bill Graham Civic Auditorium", categories: ["Auditorium", "Classical"] }, "Orchestra / Classical"), false, "classical searches must still reject oversized auditoriums");
assert.equal(isBookableClub({ name: "City Chamber Hall", categories: ["Classical", "Concert Hall", "Chamber Music"] }, "Orchestra / Classical"), true, "classical artists need appropriate bookable halls");
assert.equal(isBookableClub({ name: "City Symphony", categories: ["Symphony", "Orchestra"] }, "Rock"), false, "rock searches must not return orchestras");
assert.equal(isBookableClub({ name: "City Symphony", categories: ["Symphony", "Orchestra"] }, "Orchestra / Classical"), true, "orchestra searches must not be filtered to zero by rock-club rules");
assert.equal(isBookableClub({ name: "City Art Museum", categories: ["Museum", "Tourist Attraction"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Auto Shop", categories: ["Automotive Service"] }, "Metal"), false);
assert.equal(isBookableClub({ name: "Downtown Jazz Club", categories: ["Jazz", "Night Club"] }, "DIY Punk"), true, "a real mixed-programming club must remain discoverable even when genre suitability needs research");
assert.equal(isBookableClub({ name: "Another Planet Entertainment", categories: ["Concert Promoter", "Entertainment Company"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "Stamina DNB", categories: ["Music Promoter"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "SFGMC", categories: ["Choir"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "RHL Rehearsal Studios", categories: ["Rehearsal Studio"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "Martuni's", categories: ["Cocktail Bar"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "Martuni's", categories: ["Live Entertainment-Music", "Bar or Pub", "Cocktail Lounge"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "The Royale", categories: ["Bar or Pub", "Live Entertainment-Music", "Cocktail Lounge"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "Public Works", categories: ["Nightclub", "DJ", "Electronic"] }, "DIY Punk"), true, "discovery must not erase an actual venue because the requested genre differs");
assert.equal(isBookableClub({ name: "Public Works", categories: ["Nightclub", "DJ", "Electronic"] }, "DJ / Electronic"), true);
assert.equal(isBookableClub({ name: "The Knockout", categories: ["Live Music Venue", "Punk", "Rock"] }, "DIY Punk"), true);
assert.equal(isBookableClub({ name: "Small Room", categories: ["Live Entertainment-Music", "Bar or Pub"] }, "DIY Punk"), true, "genre searches must retain real music rooms whose public category is generic");
assert.equal(isBookableClub({ name: "Kantine am Berghain", categories: ["Live-Entertainment/Livemusik", "Bar oder Pub", "Theater, Musik und Kultur"] }, "DIY Punk"), true, "localized live-music categories must not erase a real Berlin room");
assert.equal(isBookableClub({ name: "Punch L!Ne Club Berlin", categories: ["Live-Entertainment/Livemusik"] }, "DIY Punk"), false, "localized categories must not turn a comedy room into a punk lead");
assert.equal(isBookableClub({ name: "Concert Concept", categories: ["Live-Entertainment/Livemusik", "Geschäftliche Dienstleistungen"] }, "DIY Punk"), false, "localized business-service listings are not venues");
assert.equal(isBookableClub({ name: "Kammermusiksaal", categories: ["Live-Entertainment/Livemusik", "Theater"] }, "DIY Punk"), false, "a chamber-music institution is not a punk room without genre evidence");
assert.equal(isBookableClub({ name: "Clusterfest", categories: ["Festival"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "SFJAZZ Center", categories: ["Jazz Workshop"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "PDE", categories: ["Orchestra"] }, "DIY Punk"), false);
assert.equal(isBookableClub({ name: "Musicians Entrance", categories: ["San Francisco Symphony", "Orchestra Facility"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Club Passport", categories: ["Passport Service", "Government Office"] }, "DJ / Electronic"), false);
assert.equal(isBookableClub({ name: "Top Notch DJ's and Event Services", categories: ["Live Entertainment-Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Robo Party Band", categories: ["Entertainment and Recreation", "Live Entertainment-Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Town & Country Event Center", categories: ["Live Entertainment-Music", "Event Space"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "The Grand", categories: ["Swimming Pool", "Live Entertainment-Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Richard Brunelle Performance Hall", categories: ["Live Entertainment-Music", "Theatre, Music and Culture"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Roseville Veterans Memorial Hall", categories: ["Live Entertainment-Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Störtebeker Festspiele", categories: ["Concert Venue", "Live Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Kurpavillon", categories: ["Concert Venue", "Live Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Stadthalle", categories: ["Concert Hall", "Live Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Konzertmuschel Heringsdorf", categories: ["Concert Venue", "Live Music"] }, "Rock"), false);
assert.equal(isBookableClub({ name: "Ostseebad Ahrenshoop", categories: ["Live Music Venue"] }, "Rock"), false);

const isVenueTypeMatch = vm.runInContext("isVenueTypeMatch", context);
assert.equal(isVenueTypeMatch({ name: "The DIY Space", categories: ["All Ages", "Independent"] }, "diy"), true);
assert.equal(isVenueTypeMatch({ name: "Roadhouse", categories: ["Live Music Bar"] }, "bar"), true);
assert.equal(isVenueTypeMatch({ name: "Night Room", categories: ["Nightclub"] }, "club"), true);
assert.equal(isVenueTypeMatch({ name: "Town Music Hall", categories: ["Concert Venue"] }, "hall"), true);
assert.equal(isVenueTypeMatch({ name: "Town Music Hall", categories: ["Concert Venue"] }, "bar"), false);

const leadContext = vm.createContext({});
vm.runInContext(api.slice(start, api.indexOf("function normalizedVenueText", start)), leadContext);
const isSupportedBookingLead = vm.runInContext("isSupportedBookingLead", leadContext);
assert.equal(isSupportedBookingLead({ name: "Real Room", categories: ["Live Music Venue"], websites: ["https://room.example"], emails: [], phones: [] }, "Rock"), true, "a real live room with a public contact path can be shown as a lead");
assert.equal(isSupportedBookingLead({ name: "Mystery Room", categories: ["Live Music Venue"], websites: [], emails: [], phones: [] }, "Rock"), true, "a real venue without a returned contact must remain visible as a research lead");
assert.equal(isSupportedBookingLead({ name: "Roger Morris Real Estate", categories: ["Real Estate"], websites: ["https://example.com"], emails: [], phones: [] }, "Rock"), false, "a contact path cannot make an unrelated business a venue");

const client = fs.readFileSync("assets/booking-agent.js", "utf8");
assert.match(client, /Search again for different clubs/);
assert.match(client, /excludeVenueKeys/);
assert.match(client, /variation:\s*searchVariation/);
assert.match(api, /name: "Public Works"[\s\S]*categories: \["Nightclub", "DJ", "Electronic"\]/);
assert.match(api, /name: "1015 Folsom"[\s\S]*"House", "Techno"/);
assert.match(api, /name: "Audio SF"[\s\S]*"House", "Techno"/);
assert.match(api, /name: "DNA Lounge"[\s\S]*dnalounge\.com\/contact/);
assert.match(api, /name: "Bimbo's 365 Club"[\s\S]*bimbos365club\.com\/contact/);
assert.match(api, /name: "Great American Music Hall"[\s\S]*info@gamh\.com/);
assert.match(api, /name: "August Hall"[\s\S]*booking@augusthallsf\.com/);
assert.match(api, /name: "Make-Out Room"[\s\S]*makeoutroom\.com/);
assert.match(api, /discoveryGenre[\s\S]*bar live music[\s\S]*concert club/, "discovery must search beyond the curated directory with several real-world club query shapes");
assert.match(api, /deduplicateVenues\(\[\.\.\.reviewed, \.\.\.discovered, \.\.\.curated/, "reviewed and live map discoveries must appear before curated fallback rooms");
assert.match(api, /slice\(0, 24\)/, "a dense city search must be able to return more than a short curated list");
assert.match(api, /name: "Hawthorne Theatre"[\s\S]*hawthornetheatre\.com\/booking/);
assert.match(api, /name: "Turn! Turn! Turn!"[\s\S]*turnturnturnpdx\.booking@gmail\.com/);
assert.match(api, /name: "Kelly's Olympian"[\s\S]*bookings@kellysolympian\.com/);
assert.match(api, /name: "Rockafairy"[\s\S]*contactus@rockafairy\.org/, "the I-5 search should include Medford's active all-ages room");
assert.match(api, /name: "Grape Street Bar & Grill"[\s\S]*grapestreetbar@gmail\.com/, "the I-5 search should include another current Medford live room");
assert.match(api, /name: "The Dip"[\s\S]*aaron@thedipredding\.com/, "the I-5 search should include Redding's published regional booking contact");
assert.match(api, /name: "Firehouse Lounge"[\s\S]*thefirehouselounge\.com/, "the I-5 search should include Anderson's current live room");
assert.match(api, /name: "The Crypt"[\s\S]*booking@thecryptbar\.com/, "the I-5 search should include Olympia's current punk and metal room");
assert.match(api, /name: "Victory Club"[\s\S]*info@victoryclubsalem\.com/, "the I-5 search should include a current Salem live room");
assert.match(api, /name: "The Roxy Theater"[\s\S]*theroxylongview\.com/, "the I-5 search should include a current Longview event room");
assert.match(api, /name: "The Basement on Allen"[\s\S]*thebasementonallen@gmail\.com/, "the I-5 search should include Kelso's small independently bookable show room");
assert.match(api, /name: "The 520 Event Center"[\s\S]*pnwdynamic\.com/, "the I-5 search should include Albany's all-ages heavy room");
assert.match(api, /name: "Common Fields"[\s\S]*commonfieldscorvallis\.com\/live-music/, "the I-5 search should include Corvallis's original-music room");
assert.match(api, /name: "Axe & Fiddle"[\s\S]*axeandfiddle\.com\/contact/, "the I-5 search should include Cottage Grove's active independent live room");
assert.match(api, /name: "The Rosebud Theatre"[\s\S]*booking@therosebudtheatre\.com/, "the I-5 search should include Roseburg's independent room");
assert.match(api, /name: "Mount Shasta Brewing Company"[\s\S]*mountshastabrewingcompany\.com/, "the I-5 search should include Weed's current all-ages live room");
assert.match(api, /name: "Dunsmuir Brewery Works"[\s\S]*dunsmuirbreweryworks\.com/, "the I-5 search should include Dunsmuir's current live-music brewpub");
assert.match(api, /name: "Jubilee Railroad Dining Car"[\s\S]*jubileerailroad\.com\/events-calendar/, "the I-5 search should include Dunsmuir's current independently programmed dining-car room");
assert.match(api, /name: "Enjoy Local"[\s\S]*enjoylocalredbluff\.com/, "the I-5 search should include Red Bluff's weekly music room");
assert.match(api, /genreTerms\.length && genreMatches\.length \? genreMatches : rooms/, "a verified small-town room must remain available when no exact genre-tagged room exists");
assert.match(api, /name: "Lost on Main"[\s\S]*ilovelost\.com/, "the I-5 search should include a current Chico music venue");
assert.match(api, /name: "Cafe Colonial"[\s\S]*booking@colonialpresents\.com/, "the I-5 search should include Sacramento's all-ages DIY room");
assert.doesNotMatch(api, /name: "Kilowatt"[^\n]+categories: \[[^\]]*"DJ"/);
assert.match(client, /seenVenueKeys/);
assert.match(client, /https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
assert.match(client, /Navigate full route in Google Maps/);
assert.match(client, /Navigate to this club/);
assert.match(client, /dir_action=navigate/);
assert.match(client, /https:\/\/maps\.apple\.com/);
assert.match(api, /pointLabel\.includes\("san francisco"\)/);
assert.match(api, /curatedPool\.filter\(place => isSupportedBookingLead\(place, genre\)/, "curated fallback rooms must pass the same venue-evidence gate as live discoveries");
assert.match(api, /discoveryGenre \? `\$\{discoveryGenre\} music club`/);
assert.match(api, /searchBounds/);
assert.match(api, /Filter: \{ BoundingBox:/);
assert.match(api, /slice\(0, 24\)/);
assert.match(api, /searchPath\.length >= 2[\s\S]*sampleCount = Math\.min\(5, searchPath\.length\)[\s\S]*Promise\.all\(samplePoints\.map/, "drawn routes must search several areas along the path instead of only its midpoint");
assert.match(api, /distanceToSearchPathMiles\(place\.position, searchPath\) <= 25/, "drawn-route results must stay close to the path");
const tourCandidateSource = api.slice(api.indexOf("async function tourCandidates"), api.indexOf("async function planTourRoute"));
assert.match(tourCandidateSource, /isSupportedBookingLead\(place, genre\)/, "every returned club must have live-room evidence, while incomplete contacts remain research leads");

const curatedStart = api.indexOf("const verifiedSanFranciscoRooms");
const curatedEnd = api.indexOf("async function tourCandidates", curatedStart);
const curatedContext = vm.createContext({
  now: () => 1_800_000_000,
  createHash: () => ({ update() { return this; }, digest() { return "0123456789abcdef0123456789abcdef"; } })
});
vm.runInContext(api.slice(curatedStart, curatedEnd), curatedContext);
const curatedVenueLeads = vm.runInContext("curatedVenueLeads", curatedContext);
const suitabilitySource = api.slice(api.indexOf("function venueSuitability("), api.indexOf("function isVenueTypeMatch("));
const suitabilityContext = vm.createContext({});
vm.runInContext(suitabilitySource, suitabilityContext);
const verifiedDiyScore = suitabilityContext.venueSuitability({
  name: "The Vera Project",
  categories: ["Nonprofit All Ages Venue", "DIY", "Punk", "Rock"],
  verifiedRoom: true,
  websites: ["https://theveraproject.org/booking-info/"],
  emails: ["booking@theveraproject.org"],
  phones: []
}, "DIY punk");
const genericMajorVenueScore = suitabilityContext.venueSuitability({
  name: "The Showbox",
  categories: ["Live Entertainment-Music", "Bar or Pub", "Night Club"],
  websites: ["https://showboxpresents.com"],
  emails: ["questions@showboxonline.com"],
  phones: []
}, "DIY punk");
assert.ok(verifiedDiyScore > genericMajorVenueScore, "a reviewed DIY room with an official booking path must rank above a generic major-venue map result");
const dunsmuirLeads = curatedVenueLeads({ label: "Dunsmuir, CA, United States", position: [-122.2719, 41.2120] }, "DIY punk", 0);
assert.deepEqual(Array.from(dunsmuirLeads, place => place.name), ["Dunsmuir Brewery Works", "Jubilee Railroad Dining Car"], "Dunsmuir route points must resolve to current local rooms rather than remain empty");
assert.equal(dunsmuirLeads.every(place => place.locality === "Dunsmuir" && place.contactVerificationRequired === true), true, "small-market leads must keep locality and confirmation warnings");
for (const [label, position, expectedName] of [
  ["Seattle, WA, United States", [-122.3350, 47.6090], "The Vera Project"],
  ["Kelso, WA, United States", [-122.9038, 46.1436], "The Basement on Allen"],
  ["Corvallis, OR, United States", [-123.2630, 44.5596], "Common Fields"],
  ["Cottage Grove, OR, United States", [-123.0611, 43.7971], "Axe & Fiddle"],
  ["Anderson, CA, United States", [-122.2989, 40.4496], "Firehouse Lounge"],
]) {
  const leads = curatedVenueLeads({ label, position }, "Rock", 0);
  assert.ok(Array.from(leads, place => place.name).includes(expectedName), `${label} must resolve to ${expectedName}`);
}
assert.match(api, /sourceName: "AWS Places public listing"/);
assert.match(api, /sourceName: "DanzStak curated public venue directory"/);
assert.match(api, /activityEvidence:/);
assert.match(api, /function deduplicateVenues\(places\)/);
assert.match(api, /\["la", "Los Angeles, California, United States"\]/, "common tour-city shorthand must not geocode LA as Laos");
const dedupeStart = api.indexOf("function normalizedVenueText");
const dedupeEnd = api.indexOf("const tourDirections", dedupeStart);
const dedupeContext = vm.createContext({});
// The merge keeps track of what Google gave (google-keep.mjs), so its helpers load first, as plain functions.
vm.runInContext(fs.readFileSync("infrastructure/auth-api/google-keep.mjs", "utf8").replace(/^export /gm, ""), dedupeContext);
vm.runInContext(api.slice(dedupeStart, dedupeEnd), dedupeContext);
const deduplicateVenues = vm.runInContext("deduplicateVenues", dedupeContext);
const deduped = deduplicateVenues([
  { venueKey: "a", name: "The Test Club", address: "123 Main St", locality: "Portland", websites: ["https://one.example"], emails: [], phones: [], categories: ["Punk"], sources: [{ name: "Public directory", url: "https://one.example" }] },
  { venueKey: "b", name: "Test", address: "123 Main Street", locality: "Portland", websites: [], emails: ["book@test.example"], phones: [], categories: ["Live Music Venue"], sources: [{ name: "Venue website", url: "https://venue.example" }] }
]);
assert.equal(deduped.length, 1, "minor name/address variations must not create duplicate venue leads");
assert.deepEqual(Array.from(deduped[0].emails), ["book@test.example"]);
assert.deepEqual(Array.from(deduped[0].sources, source => source.name), ["Public directory", "Venue website"], "deduplication must preserve evidence from every discovery source");
const mapClient = fs.readFileSync("assets/booking-map.js", "utf8");
assert.match(mapClient, /mapElement\.dataset\.mapInitialized/);
assert.match(mapClient, /toggleRouteDrawing/);
assert.match(mapClient, /L\.polyline\(routePoints/);
assert.match(mapClient, /ResizeObserver/);
assert.match(mapClient, /body\.searchBounds = searchBounds/);
assert.match(mapClient, /venueMarkers/);
assert.match(mapClient, /restoreSelectedVenues\(\)/, "selected clubs must survive a page reload in the booking session");
assert.match(mapClient, /persistSelectedVenues\(\)/, "booking-list changes must be preserved immediately");
assert.match(mapClient, /searchVisibleVenueArea/);
assert.match(mapClient, /map\.getBounds\(\)/);
assert.match(mapClient, /isSearchableBounds/);
assert.match(mapClient, /Your normal home-city search is still available below/);
assert.match(mapClient, /Search different clubs/);
assert.match(mapClient, /venueSources\(place\)/);
assert.match(mapClient, /place\.activityEvidence/);
assert.match(client, /place\.activityEvidence/);
assert.match(client, /listingCheckedText\(place\.discoveredAt\)/, "search cards must say when a public listing was checked");
assert.match(mapClient, /place\.discoveredAt/, "map pins must say when a public listing was checked");
assert.match(api, /discoveredAt: timestamp\(v\.discoveredAt\)/, "saved booking workspaces must preserve a validated listing-check timestamp");
assert.match(client, /venueType: venueType/, "the selected venue type must be sent with venue searches");
assert.match(api, /isVenueTypeMatch\(place, venueType\)/, "discovery must apply venue-type filtering to live and curated results");
assert.match(client, /venueSources\(place\)/);
assert.match(api, /sources: \[\{ name: "AWS Places public listing"/);
assert.match(api, /sources: \[\{ name: "DanzStak curated public venue directory"/);
assert.match(api, /discoveredAt: new Date\(now\(\) \* 1000\)\.toISOString\(\)/, "curated listings must disclose when they were checked");
assert.match(api, /sources, activityEvidence:/, "saved booking workspaces must preserve validated multi-source evidence");

console.log("Booking venue checks passed: positive music-room evidence is required and repeat searches request a different batch.");
