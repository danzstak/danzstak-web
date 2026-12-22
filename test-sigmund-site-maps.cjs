"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// The site pass's map leads (docs/sigmund-training/finder.md Part 4c; owner 13 Dec: "hyou also have access to
// googleopen maps"). Offline, with fakes: the name-and-place match, the Google Places and OpenStreetMap adapters (the
// calls they make and what they read back), and whole runs where a map names a site no search finds, Google says a
// place closed for good or sits in Switzerland, a map's place is another place, and OpenStreetMap names the site. A
// map lead is only a site to read: it is kept only when its own home page passes the same test as any search result,
// and nothing a map says is written to the row. Google stays inside its free calls (30 a day).
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
  const M = await import("./infrastructure/auth-api/sigmund-maps.mjs");
  const T = await import("./infrastructure/auth-api/sigmund-tasks.mjs");
  const NOW = Date.parse("2026-12-13T03:00:00Z");

  // The caps: 10 Google and 10 OpenStreetMap calls a run, 30 Google calls a day (31 x 30 = 930, under Google's
  // 1,000 free Place Details calls a month).
  assert.deepEqual(S.MAP_CAPS, { places: 10, osm: 10, placesDay: 30 });
  assert.ok(S.MAP_CAPS.placesDay * 31 < 1000);
  assert.deepEqual(S.MAP_VIA, { google: "google-places", osm: "openstreetmap", search: "web-search" });
  assert.ok(S.SITE_RESULTS.includes("closed"));
  assert.ok(L.SITE_FIELDS.includes("websiteFoundVia"));

  // The match, for a place a map found by name: the same name, and the row's street, postcode or town in its address.
  const row = { name: "The Lantern Hall", locality: "Springfield", address: "12 Elm St, Springfield, IL 62701" };
  assert.equal(S.mapMatches(row, { name: "Lantern Hall", address: "12 Elm St, Springfield, IL 62701, USA" }), true);
  assert.equal(S.mapMatches(row, { name: "Lantern Hall Springfield", address: "Springfield, IL, USA" }), true, "one name holding the other, the town");
  assert.equal(S.mapMatches(row, { name: "Lantern Hall", address: "4 Main St, Shelbyville, IL 62565, USA" }), false, "another town");
  assert.equal(S.mapMatches(row, { name: "Lantern Pub", address: "12 Elm St, Springfield, IL 62701, USA" }), false, "another name at the address");
  assert.equal(S.mapMatches({ name: "Bar", locality: "Springfield" }, { name: "Bar", address: "Springfield" }), false, "a name too short to match");

  // Google: a row keyed by Google's own place id is one Place Details call; any other row is an ids-only search (no
  // charge), then Place Details for the first id.
  assert.equal(M.googleIdOf("google-ChIJlanternhall000000000001"), "ChIJlanternhall000000000001");
  assert.equal(M.googleIdOf("google-0123456789abcdef0123"), "", "the 20-hex fallback key is not a Google id");
  assert.equal(M.googleIdOf("78c49a9e02df3a5c0c7c"), "");
  assert.equal(M.googlePlaces({ apiKey: "" }), null, "no key: no Google");
  const calls = [];
  const googleFetch = async (url, init) => {
    calls.push({ url, ...init, body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith(":searchText")) return { ok: true, json: async () => ({ places: [{ id: "ChIJfound00000000000000000" }, { id: "ChIJsecond0000000000000000" }] }) };
    if (url.includes("ChIJgone")) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, json: async () => ({ id: "x", displayName: { text: "Lantern Hall" }, formattedAddress: "12 Elm St, Springfield, IL 62701, USA", businessStatus: "OPERATIONAL", websiteUri: "http://lanternhall.example/?utm=maps", addressComponents: [{ shortText: "Springfield", types: ["locality"] }, { shortText: "us", types: ["country", "political"] }] }) };
  };
  const google = M.googlePlaces({ apiKey: "test-key", fetch: googleFetch });
  assert.deepEqual(await google.lookup({ venueKey: "google-ChIJlanternhall000000000001", name: "Lantern Hall" }), { name: "Lantern Hall", address: "12 Elm St, Springfield, IL 62701, USA", website: "http://lanternhall.example/?utm=maps", status: "OPERATIONAL", country: "US", byId: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${M.PLACES_HOST}/places/ChIJlanternhall000000000001`);
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].headers["X-Goog-FieldMask"], M.PLACES_FIELDS);
  assert.equal(M.PLACES_FIELDS, "id,displayName,formattedAddress,addressComponents,businessStatus,websiteUri", "never phone numbers, reviews or photos");
  assert.equal(calls[0].headers["X-Goog-Api-Key"], "test-key");
  assert.equal(calls[0].headers["user-agent"], M.MAP_UA);
  calls.length = 0;
  const byName = await google.lookup({ venueKey: "78c49a9e02df3a5c0c7c", name: "Lantern Hall", locality: "Springfield", address: "12 Elm St, Springfield" });
  assert.equal(byName.byId, false);
  assert.deepEqual(calls.map(call => [call.method, call.url]), [["POST", `${M.PLACES_HOST}/places:searchText`], ["GET", `${M.PLACES_HOST}/places/ChIJfound00000000000000000`]], "an ids-only search, then the first place");
  assert.equal(calls[0].headers["X-Goog-FieldMask"], "places.id", "the search asks for ids only (Google: no charge)");
  assert.deepEqual(calls[0].body, { textQuery: "Lantern Hall 12 Elm St, Springfield", pageSize: 3 });
  calls.length = 0;
  assert.equal(await google.lookup({ venueKey: "x0000000000000000001", name: "Lantern Hall", locality: "", address: "" }), null, "nowhere to look: no call");
  assert.equal(calls.length, 0);
  assert.equal(await google.lookup({ venueKey: "google-ChIJgone0000000000000000000", name: "Gone" }), null, "an error answer: no lead");

  // OpenStreetMap: one Overpass query for named places with a website within 250 m of the row's own position.
  const osmCalls = [];
  const osm = M.openStreetMap({ host: "https://overpass.test/api/interpreter", fetch: async (url, init) => {
    osmCalls.push({ url, ...init });
    return { ok: true, json: async () => ({ elements: [{ tags: { name: "Corner Spot", "contact:website": "https://cornerspot.example/" } }, { tags: { name: "Bakery", website: "https://bakery.example/" } }, { tags: { name: "No Site Cafe" } }, { tags: { name: "Odd", website: "javascript:alert(1)" } }] }) };
  } });
  assert.deepEqual(await osm.lookup({ name: "Corner Spot", lat: "39.7817", lon: "-89.6501" }), { places: [{ name: "Corner Spot", website: "https://cornerspot.example/" }, { name: "Bakery", website: "https://bakery.example/" }] }, "named places with a web address only");
  assert.equal(osmCalls[0].method, "POST");
  assert.equal(osmCalls[0].headers["user-agent"], M.MAP_UA, "an honest User-Agent");
  assert.equal(decodeURIComponent(osmCalls[0].body.replace(/^data=/, "")), M.overpassQuery(39.7817, -89.6501));
  assert.match(M.overpassQuery(39.7817, -89.6501), /around:250,39\.781700,-89\.650100/);
  assert.equal(await osm.lookup({ name: "Nowhere", lat: "", lon: "" }), null, "no position: no query");
  assert.equal(osmCalls.length, 1);

  // Whole runs. A site task over the clubs in Springfield, the maps faked.
  const rowsIn = [
    { venueKey: "google-ChIJlanternhall000000000001", kind: "club", name: "Lantern Hall", locality: "Springfield", country: "", address: "12 Elm St, Springfield", regions: [], lat: "", lon: "" },
    { venueKey: "google-ChIJshutclub00000000000001", kind: "club", name: "Shut Club", locality: "Springfield", country: "", address: "2 Oak St, Springfield", regions: [], lat: "", lon: "" },
    { venueKey: "grenz00000000000000a", kind: "club", name: "Grenz Bar", locality: "Springfield", country: "", address: "Grenzweg 4, Springfield", regions: [], lat: "", lon: "" },
    { venueKey: "other00000000000000a", kind: "club", name: "Mirror Room", locality: "Springfield", country: "", address: "8 Ash St, Springfield", regions: [], lat: "", lon: "" },
    { venueKey: "corner0000000000000a", kind: "club", name: "Corner Spot", locality: "Springfield", country: "", address: "5 Birch St, Springfield", regions: [], lat: "39.7817", lon: "-89.6501" }
  ];
  const pages = {
    "https://lanternhall.example/": "<title>Lantern Hall</title><p>Lantern Hall, 12 Elm St, Springfield. Shows every night.</p>",
    "https://cornerspot.example/": "<title>Corner Spot | Springfield</title><p>Corner Spot, 5 Birch St</p>",
    "https://mirrorroomshelbyville.example/": "<title>Mirror Room Shelbyville</title><p>Mirror Room, 1 Lake Rd, Shelbyville</p>"
  };
  const googleAnswers = {
    "google-ChIJlanternhall000000000001": { name: "Lantern Hall", address: "12 Elm St, Springfield, USA", website: "http://lanternhall.example/", status: "OPERATIONAL", country: "US", byId: true },
    "google-ChIJshutclub00000000000001": { name: "Shut Club", address: "2 Oak St, Springfield, USA", website: "https://shutclub.example/", status: "CLOSED_PERMANENTLY", country: "US", byId: true },
    "grenz00000000000000a": { name: "Grenz Bar", address: "Grenzweg 4, 4058 Springfield, Switzerland", website: "https://grenzbar.example/", status: "OPERATIONAL", country: "CH", byId: false },
    "other00000000000000a": { name: "Mirror Room", address: "1 Lake Rd, Shelbyville, USA", website: "https://mirrorroomshelbyville.example/", status: "OPERATIONAL", country: "US", byId: false }
  };
  const looked = { google: [], osm: [] }, searched = [], fetched = [];
  const maps = {
    google: { lookup: async entry => { looked.google.push(entry.venueKey); return googleAnswers[entry.venueKey] || null; } },
    osm: { lookup: async entry => { looked.osm.push(entry.venueKey); return { places: [{ name: "Corner Spot", website: "https://cornerspot.example/" }, { name: "Bakery", website: "https://bakery.example/" }] }; } }
  };
  const siteTask = count => ({ id: "aaaaaaaaaaaa", at: "2026-12-13T01:00:00.000Z", updatedAt: "2026-12-13T01:00:00.000Z", text: "", card: T.normalizeCard({ job: "site", kinds: ["club"], places: ["Springfield"], count }), cost: {}, status: "waiting", counts: { searched: 0, read: 0, kept: 0, verified: 0, held: 0, skipped: 0 }, emptyRuns: 0 });
  const makeStore = ({ dayPlaces = 0 } = {}) => {
    const store = {
      version: 1, list: [siteTask(5)], sites: [], marks: [], verdicts: [], contacts: [], day: [], lastRuns: [], runs: [],
      enabled: async () => true, brain: async () => ({ cities: [{ name: "Lisbon", country: "Portugal" }], lanes: { club: { queries: ["techno club {city}"] } } }),
      dayUsage: async () => ({ brave: 0, usd: 0, places: dayPlaces }), addDayUsage: async usage => { store.day.push(usage); },
      seen: async () => null, markSeen: async () => {}, exists: async () => false, saveRow: async () => true, saveContact: async (key, contact) => { store.contacts.push({ key, ...contact }); },
      bump: async () => {}, bumpVerified: async () => {}, saveCursor: async () => {}, writeRun: async (id, report) => { store.runs.push(report); },
      saveVerdict: async (key, fields) => { store.verdicts.push({ key, ...fields }); return true; }, saveVerifyFrom: async () => {},
      siteRows: async () => ({ rows: [], next: "" }), saveSiteFrom: async () => {},
      taskSiteRows: async (limit, options) => { const start = options.from ? rowsIn.findIndex(item => item.venueKey === options.from) + 1 : 0; const slice = rowsIn.slice(start, start + limit); return { rows: slice, next: start + limit < rowsIn.length ? slice.at(-1).venueKey : "" }; },
      saveSite: async (key, fields) => { store.sites.push({ key, ...fields }); return true; },
      markSiteTried: async (key, fields) => { store.marks.push({ key, ...fields }); },
      tasks: async () => ({ version: store.version, tasks: JSON.parse(JSON.stringify(store.list)) }),
      saveTasks: async apply => { store.list = apply(JSON.parse(JSON.stringify(store.list))); store.version += 1; return true; },
      saveLastRun: async summary => { store.lastRuns.push(summary); }
    };
    return store;
  };
  const deps = (store, withMaps = maps) => ({
    // No search finds any of these places' sites: only the maps can.
    search: { search: async query => { searched.push(query); return []; } },
    maps: withMaps,
    fetchPage: async url => { fetched.push(url); const body = pages[url]; return body === undefined ? null : { ok: true, url, body }; },
    judge: async () => ({ code: "OFF_TOPIC", sure: true }), mx: async () => "ok", suppressed: async () => new Set(), store, clock: () => NOW
  });

  const store = makeStore();
  const report = await S.createSigmundFinder({ ...deps(store), dryRun: false }).run();
  assert.equal(report.stopped, "DONE");
  assert.deepEqual(looked.google, rowsIn.slice(0, 4).map(item => item.venueKey).concat("corner0000000000000a"), "one Google call a place");
  assert.deepEqual(looked.osm, ["corner0000000000000a"], "OpenStreetMap only for a row with a position");
  assert.deepEqual(store.sites.map(item => [item.key, item.website, item.websiteFoundVia]), [["google-ChIJlanternhall000000000001", "https://lanternhall.example/", "google-places"], ["corner0000000000000a", "https://cornerspot.example/", "openstreetmap"]], "a site no search found, kept only after its own home page passed");
  for (const site of store.sites) for (const field of Object.keys(site).filter(name => name !== "key")) assert.ok(L.SITE_FIELDS.includes(field), `${field}: only the site fields`);
  assert.ok(!fetched.includes("https://grenzbar.example/") && !fetched.includes("https://shutclub.example/") && !fetched.includes("https://bakery.example/"), "a held or closed place's site, and another place's, are never read");
  assert.ok(fetched.includes("https://mirrorroomshelbyville.example/") === false, "a map place in another town is not a lead");
  assert.deepEqual(store.marks.map(item => [item.key, item.siteResult]), [["google-ChIJshutclub00000000000001", "closed"], ["other00000000000000a", "none"]], "closed for good: marked for the owner to look at, nothing deleted");
  assert.ok(store.marks.every(item => Object.keys(item).sort().join() === "key,siteCheckedAt,siteResult"), "nothing Google says is written: no status, no country, no address");
  assert.ok(!searched.some(query => /Shut Club|Grenz Bar/.test(query)), "a closed or Swiss place is not searched: no searches spent on it");
  assert.equal(searched.filter(query => /Lantern Hall/.test(query)).length, T.SITE_SEARCHES, "a lead still gets the five deep searches (a second matching site would mean nothing is kept)");
  assert.deepEqual([report.site.found, report.site.closed, report.site.held, report.site.none], [2, 1, 1, 1]);
  assert.deepEqual(report.site.maps, { google: 5, osm: 1, mismatch: 1, leads: 2, confirmed: 2 });
  assert.equal(report.site.searches, 3 * T.SITE_SEARCHES, "searches for the three places that were searched");
  assert.deepEqual(store.day.at(-1), { brave: report.searches, usd: store.day.at(-1).usd, places: 5 }, "the day's Google calls are kept for the next run's cap");
  assert.equal(store.list[0].counts.searched, 3, "3 of 5 searched: the closed and the Swiss place took no search");
  assert.equal(store.list[0].status, "used_up", "every place in the list looked at");
  assert.deepEqual(store.verdicts.map(item => item.key), ["google-ChIJlanternhall000000000001", "corner0000000000000a"], "each found site checked at once");
  assert.ok(!JSON.stringify(store.runs).includes("lanternhall") && !JSON.stringify(store.runs).includes("@"), "the run log holds counts only");

  // The day's Google calls used up (30): no Google call, the searches go on as before.
  looked.google.length = 0; looked.osm.length = 0;
  const spent = makeStore({ dayPlaces: S.MAP_CAPS.placesDay });
  const spentReport = await S.createSigmundFinder({ ...deps(spent), dryRun: false }).run();
  assert.deepEqual(looked.google, [], "no Google call past the day's 30");
  assert.equal(spentReport.site.maps.google, 0);
  assert.ok(spentReport.site.searches >= T.SITE_SEARCHES, "the places are still searched");
  assert.equal(spent.day.at(-1).places, 0);
  assert.ok(!spent.marks.some(item => item.siteResult === "closed"), "without Google, nothing is marked closed");

  // A dry run: the same lookups, nothing written.
  const dry = makeStore();
  const dryReport = await S.createSigmundFinder({ ...deps(dry), dryRun: true }).run();
  assert.deepEqual([dry.sites, dry.marks, dry.verdicts], [[], [], []]);
  assert.deepEqual([dryReport.site.found, dryReport.site.closed], [2, 1], "the run log shows what it would have done");

  // No maps (an older build, or no Places key): the site pass is as it was.
  const plain = makeStore();
  const plainReport = await S.createSigmundFinder({ ...deps(plain, null), dryRun: false }).run();
  assert.deepEqual(plainReport.site.maps, { google: 0, osm: 0, mismatch: 0, leads: 0, confirmed: 0 });
  assert.deepEqual(plain.sites, [], "no search finds these sites");

  // The owner's connector switches (finder.md Part 8): each map has its own; a map switched off is never asked.
  looked.google.length = 0; looked.osm.length = 0;
  const noOsm = makeStore();
  const noOsmReport = await S.createSigmundFinder({ ...deps(noOsm), connectors: { off: ["openstreetmap"] }, dryRun: false }).run();
  assert.deepEqual(looked.osm, [], "OpenStreetMap switched off: no Overpass query");
  assert.ok(looked.google.length > 0, "Google is its own switch");
  assert.equal(noOsmReport.site.maps.osm, 0);
  assert.deepEqual(noOsmReport.connectorsOff, ["openstreetmap"]);
  looked.google.length = 0; looked.osm.length = 0;
  const noGoogle = makeStore();
  const noGoogleReport = await S.createSigmundFinder({ ...deps(noGoogle), connectors: { off: ["google-places"] }, dryRun: false }).run();
  assert.deepEqual(looked.google, [], "Google Places off: no Google call");
  assert.deepEqual(looked.osm, ["corner0000000000000a"], "OpenStreetMap still asked for the row with a position");
  assert.equal(noGoogleReport.site.maps.google, 0);
  assert.equal(noGoogle.day.at(-1).places, 0, "no Google call counted against the day");

  // The Lambda: the day record keeps Google calls; the key is DanzStak's Places key from Secrets Manager.
  const sent = [];
  const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "UpdateItemCommand", "BatchGetItemCommand", "ScanCommand", "GetObjectCommand", "PutObjectCommand"].map(name => [name, class { constructor(input) { this.name = name; this.input = input; } }]));
  const lambdaStore = L.createFinderStore({ db: { send: async command => { sent.push(command); return command.name === "GetItemCommand" ? { Item: { places: { N: "7" } } } : {}; } }, s3: { send: async () => ({}) }, commands, tables: { ops: "OPS", directory: "DIR" }, buckets: { brain: "B", contacts: "C" }, clock: () => NOW });
  assert.equal((await lambdaStore.dayUsage()).places, 7);
  await lambdaStore.addDayUsage({ brave: 3, usd: 0.015, places: 2 });
  const add = sent.at(-1).input;
  assert.equal(add.UpdateExpression, "ADD brave :b, usd :u, places :p SET expiresAt = if_not_exists(expiresAt, :e)");
  assert.deepEqual(add.ExpressionAttributeValues[":p"], { N: "2" });
  const lambdaSource = fs.readFileSync("infrastructure/auth-api/sigmund-finder-lambda.mjs", "utf8");
  assert.match(lambdaSource, /GOOGLE_PLACES_SECRET_NAME \|\| "danzstak\/places\/google-key"/, "the key from Secrets Manager");
  assert.ok(!/process\.env\.GOOGLE_PLACES_API_KEY|env\.GOOGLE_PLACES_API_KEY/.test(lambdaSource), "never a plain setting (CLAUDE.md: a setting is visible in the console)");
  const template = fs.readFileSync("infrastructure/sigmund-finder/template.yaml", "utf8").replace(/\r\n/g, "\n");
  const keys = (template.split("Sid: SearchAndJudgeKeys")[1] || "").split("- Sid:")[0];
  assert.match(keys, /secret:danzstak\/places\/google-key-\*'/, "the role reads that one secret");
  assert.ok(!/GOOGLE_PLACES_API_KEY/.test(template), "the template sets no key");
  const mapsSource = fs.readFileSync("infrastructure/auth-api/sigmund-maps.mjs", "utf8");
  assert.ok(!/Mozilla|Chrome\//.test(mapsSource), "never a browser's name");

  console.log("test-sigmund-site-maps: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
