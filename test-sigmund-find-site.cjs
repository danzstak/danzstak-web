"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// Places saved with no website (docs/sigmund-training/finder.md Part 4c): Sigmund searches five times, five different
// ways, for the place's own site (owner 13 Dec: "do deep searches", "atleast 5 of the,", "dig deep"), keeps it only when that site's own home page shows the place's name and where it is and says it is the
// place's site, writes the website fields only where the row still has none, and checks the row at once. Offline, with
// fakes: the asks that make a site task and its cost, the matching rules, the regular site pass and its cap, a site
// task sharing the owner's searches, a dry run, the store's scan and its guarded write, and the role's one new right.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
  const T = await import("./infrastructure/auth-api/sigmund-tasks.mjs");
  const NOW = Date.parse("2026-12-13T03:00:00Z");
  const ADDRESS = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;

  // The asks. A site task is places already saved with no website; "all" or "every" means the most a task takes.
  assert.ok(T.TASK_JOBS.includes("site"));
  assert.equal(T.DEFAULT_COUNT.site, 100);
  const read = words => { const card = T.readAsk(words); return [card.job, card.kinds.length, card.places, card.count]; };
  assert.deepEqual(read("find the websites of the clubs in Oslo"), ["site", 1, ["Oslo"], 100]);
  assert.deepEqual(read("find sites for places without one"), ["site", 5, [], 100]);
  assert.equal(T.SITE_SEARCHES, 5, "at least 5 deep searches a place");
  assert.equal(T.SITE_COUNT_MAX, 120, "one site task: 600 searches at most");
  assert.deepEqual(read("find websites for all places without one"), ["site", 5, [], 120], "all: the most one site task takes");
  assert.deepEqual(read("clubs in Lisbon with no website"), ["site", 1, ["Lisbon"], 100]);
  assert.deepEqual(read("check clubs in Oslo without a website"), ["site", 1, ["Oslo"], 100], "a row with no website can only be given one first");
  assert.deepEqual(read("find the site of every club in Ireland"), ["site", 1, ["Ireland"], 120]);
  assert.deepEqual(read("find websites for 40 record shops in Osaka"), ["site", 1, ["Osaka"], 40]);
  assert.deepEqual(read("find clubs with websites in Oslo"), ["find", 1, ["Oslo"], 50], "clubs that have websites: a find");
  assert.deepEqual(read("find music websites in Oslo"), ["find", 5, ["Oslo"], 50]);
  assert.deepEqual(read("verify all assets"), ["check", 5, [], 500], "the other jobs read as before");
  assert.deepEqual(read("follow links from the clubs in Mexico City"), ["links", 1, ["Mexico City"], 30]);
  assert.equal(T.isGoAsk("go gather assets"), true);
  assert.equal(T.isGoAsk("go find the websites"), false, "a site task always gets the card");
  assert.equal(T.askRule("find listing sites for clubs"), "list", "the rules come first");
  assert.equal(T.normalizeCard({ job: "site", kinds: ["club"], count: 9999 }).count, T.SITE_COUNT_MAX);
  assert.equal(T.normalizeCard({ job: "check", count: 400 }).count, 400, "the other jobs keep their own most");
  assert.deepEqual(T.taskCost(T.normalizeCard({ job: "site", count: 100 })), { searches: 500, calls: 0, pages: 100, usd: 2.5, runs: 17 }, "5 searches a place, no model call, 30 a run");
  assert.deepEqual(T.taskCost(T.normalizeCard({ job: "site", count: 500 })), { searches: 600, calls: 0, pages: 120, usd: 3, runs: 20 }, "cut to 120 places: never more than 600 searches");
  assert.equal(T.taskCost(T.normalizeCard({ job: "site", count: 1 })).searches, 5);

  // The search and the matching rules.
  assert.equal(S.siteNameKey("The Bowery Ballroom (NYC) - Live Music"), "bowery ballroom");
  assert.equal(S.siteNameKey("Café Oto"), "cafe oto");
  assert.deepEqual(S.siteQueries({ name: "Bodega Alley", locality: "Springfield", country: "United States", address: "123 Main St, Springfield, IL 62701, USA", kind: "club" }),
    ['"Bodega Alley" Springfield', '"Bodega Alley" "123 Main St"', '"Bodega Alley" Springfield official website', '"Bodega Alley" Springfield club bar live music', "Bodega Alley Springfield contact"], "five different searches: town, street, official site, kind words, contact");
  assert.deepEqual(S.siteQueries({ name: "Rare \"Grooves\"", locality: "Leeds", country: "", address: "", kind: "record_shop" }),
    ['"Rare Grooves" Leeds records', '"Rare Grooves" Leeds', '"Rare Grooves" Leeds official website', '"Rare Grooves" Leeds record shop vinyl', "Rare Grooves Leeds contact"], "no street: the town again, plainly");
  for (const kind of T.TASK_KINDS) assert.equal(new Set(S.siteQueries({ name: "Some Place", locality: "Leeds", kind })).size, T.SITE_SEARCHES, `${kind}: always 5 different searches`);
  assert.deepEqual(S.siteQueries({ name: "Bodega Alley", locality: "" }), [], "no town, no search");
  assert.deepEqual(S.siteQueries({ name: "Bar", locality: "Leeds" }), [], "a name too short to match");
  assert.equal(S.streetOf("123 Main St, Springfield, IL 62701, USA"), "123 main");
  assert.equal(S.streetOf("Carrer de Pujades 12, 08005 Barcelona, Spain"), "pujades 12");
  assert.equal(S.streetOf("Springfield"), "");
  assert.equal(S.postcodeOf("123 Main St, Springfield, IL 62701, USA"), "62701");
  assert.equal(S.postcodeOf("1 Old St, London EC1V 9HL, UK"), "ec1v 9hl");
  assert.equal(S.postcodeOf("Kongens gate 1, 0153 Oslo, Norway", "Oslo"), "0153 oslo", "four digits only beside the town");
  assert.equal(S.postcodeOf("Kongens gate 1, 0153, Norway", ""), "");
  const row = { name: "Bodega Alley", locality: "Springfield", address: "123 Main St, Springfield, IL 62701, USA" };
  const ok = (host, html, r = row) => S.confirmSite({ row: r, host, html });
  assert.equal(ok("bodegaalley.example", "<title>Home</title><h1>Bodega Alley</h1><p>123 Main Street</p>").ok, true, "name, street, and the domain carries the name");
  assert.equal(ok("thebodega.example", "<title>Bodega Alley | Live music</title><p>Bodega Alley · Springfield IL 62701</p>").ok, true, "name, postcode, and the title carries the name");
  assert.equal(ok("bodegaalley.example", "<p>Bodega Alley, Springfield</p>").ok, true, "the town is enough when the domain carries the name");
  assert.equal(ok("barsofspringfield.example", "<title>Bars of Springfield</title><p>Bodega Alley, 123 Main St, Springfield</p>").why, "not-own", "a guide that lists the place is not its site");
  assert.equal(ok("thebodega.example", "<title>Bodega Alley</title><p>Bodega Alley, Springfield</p>").why, "no-place", "the town alone, on a site whose domain doesn't carry the name");
  assert.equal(ok("bodegaalley.example", "<p>Welcome, 123 Main St</p>").why, "no-name");
  assert.equal(ok("bodegaalley.example", "<p>Bodega Alley 123 Main St. This domain is for sale.</p>").why, "parked");
  assert.equal(ok("bodegaalley.example", "<p>Bodega Alley 123 Main St casino slot gacor judi togel</p>").why, "hijacked");
  assert.equal(ok("luxclub.example", "<p>Lux, 1 Rua A</p>", { name: "Lux", locality: "Lisbon", address: "Rua A 1, Lisbon" }).why, "short-name", "a three-letter name is too common to match");
  assert.equal(ok("springfield.example", "<p>Springfield Music Hall, Springfield</p>", { name: "Springfield Music Hall", locality: "Springfield", address: "" }).ok, false, "the town's own domain doesn't carry the place's name");
  assert.equal(ok("springfieldmusic.example", "<p>Springfield Music Hall, Springfield</p>", { name: "Springfield Music Hall", locality: "Springfield", address: "" }).ok, true);
  assert.equal(ok("alley.example", "<title>The Alley</title><p>The Bodega Alley Bar, 123 Main St</p>").ok, false, "a longer name on the page is a different place");
  assert.equal(ok("bodega-alley.example", "<p>Bodega &amp; Alley</p>", { name: "Bodega & Alley", locality: "Springfield", address: "" }).ok, false, "no street, postcode or town on the page: not kept");
  assert.equal(ok("bodega-alley.example", "<p>Bodega &amp; Alley — Springfield</p>", { name: "Bodega & Alley", locality: "Springfield", address: "" }).ok, true, "entities and hyphens read like the name");

  // A site task's number counts the places searched for; the others count what they kept.
  assert.equal(S.taskProgress({ job: "site" }, { searched: 4, kept: 1 }), 4);
  assert.equal(S.taskProgress({ job: "find" }, { searched: 4, kept: 1 }), 1);
  const siteTask = (id, extra = {}) => ({ id, at: "2026-12-13T01:00:00.000Z", updatedAt: "2026-12-13T01:00:00.000Z", text: "", card: T.normalizeCard({ job: "site", kinds: ["club"], places: ["Springfield"], count: 3 }), cost: {}, status: "waiting", counts: { searched: 0, read: 0, kept: 0, verified: 0, held: 0, skipped: 0 }, emptyRuns: 0, ...extra });
  const after = tally => S.taskAfterRun(siteTask("aaaaaaaaaaaa"), { turn: true, rule: null, exhausted: false, progress: { query: 0, from: "x" }, tally });
  assert.equal(after({ searched: 3, kept: 0 }).status, "done", "searched for 3 places: done, whatever turned up");
  assert.equal(after({ searched: 2, kept: 0 }).emptyRuns, 0, "searching is progress");
  assert.equal(after({ searched: 0, held: 2 }).emptyRuns, 1);

  // Whole runs, with fakes.
  const pages = {
    "https://bodegaalley.example/": `<title>Bodega Alley | Live music</title><h1>Bodega Alley</h1><p>123 Main Street, Springfield</p><a href="/contact">Contact</a>`,
    "https://bodegaalley.example/contact": `<p>Booking: <a href="mailto:booking@bodegaalley.example">booking@bodegaalley.example</a></p>`,
    "https://cityguide.example/": "<title>City Guide</title><p>Best bars in Springfield</p>",
    "https://nightowlbar.example/": "<title>Night Owl</title><p>Night Owl, 9 Elm St, Springfield</p>",
    "https://nightowlspringfield.example/": "<title>Night Owl Springfield</title><p>Night Owl - 9 Elm Street - Springfield</p>",
    "https://gareclub.example/": "<title>Gare Club</title><p>Gare Club, 4 Rail Rd, Springfield</p>",
    "https://springfieldnights.example/": "<title>Springfield Nights</title><p>Rhythm Room, 55 Oak St, Springfield</p>",
    "https://deepcut.example/": "<title>Deep Cut</title><p>Deep Cut, 3 Vine St, Springfield. Open Thursday to Sunday.</p>",
    "https://echohall.example/": { url: "https://parked-co.example/", body: "<title>Echo Hall</title><p>Echo Hall 7 Pine St</p>" },
    "https://lanternhall.example/": `<title>Lantern Hall</title><h1>Lantern Hall</h1><p>8 Lamp St, Springfield</p>`
  };
  const hits = {
    "Bodega Alley": ["https://www.yelp.com/biz/bodega-alley", "https://bodegaalley.example/events", "https://cityguide.example/bars/bodega"],
    "Night Owl": ["https://nightowlbar.example/"],
    "Gare Club": ["https://gareclub.example/"],
    "Quiet Place": ["https://facebook.com/quietplace", "https://www.tripadvisor.com/x", "https://foursquare.com/v/quiet"],
    "Rhythm Room": ["https://springfieldnights.example/venues/rhythm-room"],
    "Echo Hall": ["https://echohall.example/"],
    "Down Bar Lounge": ["https://downbar.example/"],
    "Lantern Hall": ["https://www.facebook.com/lanternhall", "https://lanternhall.example/"],
    "Shut Page Club": ["https://www.instagram.com/shutpageclub"]
  };
  const rowsIn = [
    { venueKey: "78c49a9e02df3a5c0c7c", kind: "club", name: "Bodega Alley", locality: "Springfield", country: "United States", address: "123 Main St, Springfield, IL 62701, USA", regions: [] },
    { venueKey: "google-ChIJnightowl0001", kind: "club", name: "Night Owl", locality: "Springfield", country: "United States", address: "9 Elm St, Springfield, IL 62701, USA", regions: [] },
    { venueKey: "gare0000000000000001", kind: "club", name: "Gare Club", locality: "Springfield", country: "", address: "4 Rail Rd, Springfield", regions: [] },
    { venueKey: "quiet000000000000001", kind: "club", name: "Quiet Place", locality: "Springfield", country: "", address: "", regions: [] },
    { venueKey: "rhythm00000000000001", kind: "club", name: "Rhythm Room", locality: "Springfield", country: "", address: "55 Oak St, Springfield", regions: [] },
    { venueKey: "deepcut0000000000001", kind: "club", name: "Deep Cut", locality: "Springfield", country: "", address: "3 Vine St, Springfield", regions: [] },
    { venueKey: "echo0000000000000001", kind: "club", name: "Echo Hall", locality: "Springfield", country: "", address: "7 Pine St, Springfield", regions: [] },
    { venueKey: "down0000000000000001", kind: "club", name: "Down Bar Lounge", locality: "Springfield", country: "", address: "", regions: [] },
    { venueKey: "boom0000000000000001", kind: "club", name: "Boom Room", locality: "Springfield", country: "", address: "", regions: [] },
    { venueKey: "partly00000000000001", kind: "club", name: "Partly Gone", locality: "Springfield", country: "", address: "", regions: [] },
    { venueKey: "berlin00000000000001", kind: "club", name: "Tresor Nacht", locality: "Berlin", country: "Germany", address: "", regions: [] },
    { venueKey: "notown00000000000001", kind: "promoter", name: "Somewhere Crew", locality: "", country: "", address: "", regions: [] },
    { venueKey: "nokind00000000000001", kind: "", name: "Odd Row", locality: "Springfield", country: "", address: "", regions: [] },
    ...Array.from({ length: 3 }, (_, i) => ({ venueKey: `filler${i}0000000000000`, kind: "club", name: `Filler Venue ${i}`, locality: "Springfield", country: "", address: "", regions: [] }))
  ];
  // Rows whose only "website" is a social or listing page (spec Part 4c), and one with its own site already.
  const socialRows = [
    { venueKey: "ownsite0000000000001", kind: "club", name: "Own Site Bar", locality: "Springfield", country: "", address: "", regions: [], website: "https://ownsitebar.example/" },
    { venueKey: "lantern0000000000001", kind: "club", name: "Lantern Hall", locality: "Springfield", country: "", address: "8 Lamp St, Springfield", regions: [], website: "https://www.facebook.com/lanternhall" },
    { venueKey: "shutpage000000000001", kind: "club", name: "Shut Page Club", locality: "Springfield", country: "", address: "", regions: [], website: "https://foursquare.com/v/shut-page-club" }
  ];
  const brain = { cities: [{ name: "Lisbon", country: "Portugal" }, { name: "Porto", country: "Portugal" }], lanes: { club: { queries: ["techno club {city}", "club night {city}", "underground club {city}"] }, outlet: { queries: ["music blog {city}"] } } };
  const makeStore = ({ siteRows = rowsIn, taskRows = rowsIn, tasks = [], dayBrave = 0 } = {}) => {
    const store = {
      version: 3, list: JSON.parse(JSON.stringify(tasks)), saved: [], contacts: [], verdicts: [], sites: [], marks: [], siteFrom: [], siteCalls: [], taskSiteCalls: [], lastRuns: [], runs: [], bumps: [],
      enabled: async () => true, brain: async () => brain, dayUsage: async () => ({ brave: dayBrave, usd: 0 }), addDayUsage: async () => {},
      seen: async () => null, markSeen: async () => {}, exists: async host => host === "gareclub.example",
      saveRow: async row => { store.saved.push(row); return true; }, saveContact: async (key, contact) => { store.contacts.push({ key, ...contact }); },
      bump: async () => {}, bumpVerified: async kind => { store.bumps.push(kind); }, saveCursor: async () => {}, writeRun: async (id, report) => { store.runs.push(report); },
      saveVerdict: async (key, fields) => { store.verdicts.push({ key, ...fields }); return true; }, saveVerifyFrom: async () => {},
      siteRows: async limit => { store.siteCalls.push(limit); return { rows: siteRows.slice(0, limit), next: siteRows.length > limit ? siteRows[limit - 1].venueKey : "" }; },
      taskSiteRows: async (limit, options) => {
        store.taskSiteCalls.push({ limit, ...options });
        const matching = taskRows.filter(item => options.kinds.includes(item.kind) && S.matchesPlace(item, options.places));
        const start = options.from ? matching.findIndex(item => item.venueKey === options.from) + 1 : 0;
        const slice = matching.slice(start, start + limit);
        return { rows: slice, next: start + limit < matching.length ? slice.at(-1).venueKey : "" };
      },
      saveSite: async (key, fields, was = "") => { store.sites.push({ key, ...fields, ...(was ? { was } : {}) }); return true; },
      markSiteTried: async (key, fields, was = "") => { store.marks.push({ key, ...fields, ...(was ? { was } : {}) }); },
      saveSiteFrom: async key => { store.siteFrom.push(key); },
      tasks: async () => ({ version: store.version, tasks: JSON.parse(JSON.stringify(store.list)) }),
      saveTasks: async apply => { store.list = apply(JSON.parse(JSON.stringify(store.list))); store.version += 1; return true; },
      saveLastRun: async summary => { store.lastRuns.push(summary); }
    };
    return store;
  };
  const names = [...rowsIn, ...socialRows].map(item => item.name);
  const searched = [], fetched = [];
  const deps = store => ({
    search: { search: async query => {
      searched.push(query);
      const name = names.find(value => query.includes(value)) || "";
      if (name === "Boom Room" || (name === "Partly Gone" && /contact$/.test(query))) throw new Error("search down");
      // Deep searches: a site only the "official website" search turns up, and a second own-looking site the same way.
      if (/official website$/.test(query) && name === "Deep Cut") return [{ url: "https://deepcut.example/" }];
      if (/official website$/.test(query) && name === "Night Owl") return [{ url: "https://nightowlspringfield.example/" }];
      return (hits[name] || []).map(url => ({ url }));
    } },
    fetchPage: async url => { fetched.push(url); const page = pages[url]; return page === undefined ? null : typeof page === "string" ? { ok: true, url, body: page } : { ok: true, ...page }; },
    judge: async () => ({ code: "OFF_TOPIC", sure: true }), mx: async () => "ok", suppressed: async () => new Set(), store, clock: () => NOW
  });
  const siteSearches = () => searched.filter(query => names.some(name => query.includes(name)));

  // The regular site pass: SITE_RUN searches a run, two whole places, from where the last pass stopped; the lanes take
  // the rest.
  const regular = makeStore();
  searched.length = 0; fetched.length = 0;
  const report = await S.createSigmundFinder({ ...deps(regular), dryRun: false }).run();
  assert.equal(report.stopped, "DONE");
  assert.equal(regular.siteCalls[0], S.SITE_RUN * 2);
  assert.equal(S.SITE_RUN / T.SITE_SEARCHES, 2, "two places a run");
  assert.equal(siteSearches().length, S.SITE_RUN, "10 site searches, 5 for each place");
  assert.deepEqual(siteSearches().slice(0, 5), S.siteQueries(rowsIn[0]), "the site pass goes before the lanes, all five searches for a place");
  assert.equal(report.searches, S.SITE_RUN + S.runPlan(brain, { braveTotal: S.RUN_CAPS.brave - S.SITE_RUN, stationTotal: 0 }).length, "the lanes take the searches that are left");
  assert.deepEqual([report.site.rows, report.site.searches, report.site.found, report.site.ambiguous], [2, 10, 1, 1]);
  assert.ok(!fetched.some(url => /yelp|tripadvisor|facebook|foursquare/.test(url)), "a platform or listing result is never read");
  assert.ok(fetched.includes("https://bodegaalley.example/") && !fetched.includes("https://bodegaalley.example/events"), "the home page, not the page the search pointed to");
  assert.deepEqual(regular.sites, [{ key: "78c49a9e02df3a5c0c7c", website: "https://bodegaalley.example/", websiteFoundOn: "https://bodegaalley.example/", websiteFoundAt: "2026-12-13T03:00:00.000Z", websiteFoundBy: "sigmund-site-finder", websiteFoundVia: "web-search", siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "found" }]);
  for (const field of Object.keys(regular.sites[0]).filter(name => name !== "key")) assert.ok(L.SITE_FIELDS.includes(field), `${field} is a site field`);
  assert.deepEqual(regular.verdicts.map(item => [item.key, item.contactVerdict, item.contactFoundOn]), [["78c49a9e02df3a5c0c7c", "verified", "https://bodegaalley.example/contact"]], "checked at once; a row with a plain id is checked like any other");
  assert.deepEqual(regular.contacts.map(item => item.key), ["78c49a9e02df3a5c0c7c"], "the desk goes only to the private contact store");
  assert.deepEqual(regular.bumps, ["club"], "the row was already counted: only the verified count moves");
  assert.deepEqual(regular.marks.map(item => [item.key, item.siteResult]), [["google-ChIJnightowl0001", "ambiguous"]], "a second own-looking site, turned up only by a later search: nothing kept");
  assert.deepEqual(regular.siteFrom, ["google-ChIJnightowl0001"], "the next pass goes on after the last place handled");
  assert.deepEqual(regular.saved, [], "no new row");
  assert.ok(!ADDRESS.test(JSON.stringify(regular.runs[0])) && !ADDRESS.test(JSON.stringify(regular.lastRuns[0])), "the run log holds counts only");

  // A social or listing page as the only website: its own site is searched for the same way, written only over that
  // same page, and the page is kept as websiteListing. A row with its own site already is not this pass's.
  assert.equal(S.notOwnSite("www.facebook.com") && S.notOwnSite("foursquare.com") && S.notOwnSite("linktr.ee"), true);
  assert.equal(S.notOwnSite("ownsitebar.example") || S.notOwnSite(""), false);
  const social = makeStore({ siteRows: socialRows });
  searched.length = 0; fetched.length = 0;
  const socialReport = await S.createSigmundFinder({ ...deps(social), dryRun: false }).run();
  assert.ok(!searched.some(query => query.includes("Own Site Bar")), "a row with its own site is never searched");
  assert.deepEqual([socialReport.site.rows, socialReport.site.listing, socialReport.site.found, socialReport.site.none], [2, 2, 1, 1]);
  assert.deepEqual(social.sites, [{ key: "lantern0000000000001", website: "https://lanternhall.example/", websiteFoundOn: "https://lanternhall.example/", websiteFoundAt: "2026-12-13T03:00:00.000Z", websiteFoundBy: "sigmund-site-finder", websiteFoundVia: "web-search", siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "found", websiteListing: "https://www.facebook.com/lanternhall", was: "https://www.facebook.com/lanternhall" }], "the page it had is kept, and the write waits on it");
  assert.deepEqual(social.marks, [{ key: "shutpage000000000001", siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "none", was: "https://foursquare.com/v/shut-page-club" }], "tried: marked only while the row still shows that page");
  assert.ok(!fetched.some(url => /facebook|instagram|foursquare/.test(url)), "the social page itself is never read");
  assert.deepEqual(social.verdicts.map(item => item.key), ["lantern0000000000001"], "the own site is checked at once");

  // A place starts only when all its searches fit: 3 searches left today, so none is spent on a place.
  const tight = makeStore({ dayBrave: S.DAY_CAPS.brave - 3 });
  searched.length = 0;
  const tightReport = await S.createSigmundFinder({ ...deps(tight), dryRun: false }).run();
  assert.equal(tightReport.site.searches, 0, "no place half searched");
  assert.deepEqual([tight.sites, tight.marks, tight.siteFrom], [[], [], []], "the pass keeps its position");
  assert.equal(tightReport.searches, 3, "the lanes take the 3");

  // A site task over two runs: 6 places a run (30 searches), every outcome, its rows from its own position.
  const task = makeStore({ siteRows: [], tasks: [siteTask("aaaaaaaaaaaa", { card: T.normalizeCard({ job: "site", kinds: ["club", "promoter"], places: [], count: 12 }) })] });
  searched.length = 0;
  const first = await S.createSigmundFinder({ ...deps(task), dryRun: false }).run();
  assert.deepEqual(task.taskSiteCalls[0], { limit: 12, from: "", kinds: ["club", "promoter"], places: [] }, "rows for twice the places the searches allow");
  assert.equal(siteSearches().length, 30);
  assert.deepEqual([first.site.rows, first.site.found, first.site.ambiguous, first.site.duplicate, first.site.none], [6, 2, 1, 1, 2]);
  assert.equal(task.list[0].status, "running");
  assert.equal(task.list[0].progress.from, "deepcut0000000000001", "the seventh place had no room: it waits for the next run");
  assert.deepEqual(task.sites.map(item => [item.key, item.website]), [["78c49a9e02df3a5c0c7c", "https://bodegaalley.example/"], ["deepcut0000000000001", "https://deepcut.example/"]], "Deep Cut: found only by the third search");
  assert.deepEqual(task.verdicts.map(item => [item.key, item.contactVerdict]), [["78c49a9e02df3a5c0c7c", "verified"], ["deepcut0000000000001", "none-on-site"]], "both checked at once");
  searched.length = 0;
  const second = await S.createSigmundFinder({ ...deps(task), dryRun: false }).run();
  assert.deepEqual([second.site.rows, second.site.unread, second.site.held, second.site.noTown, second.site.none], [8, 4, 1, 1, 2]);
  assert.equal(task.list[0].status, "done", "searched for the 12 places asked");
  assert.deepEqual({ ...task.list[0].counts, read: 0 }, { searched: 12, read: 0, kept: 2, verified: 1, held: 1, skipped: 11 }, "searched: places; kept: sites found; verified: desks (the row with no kind is not a task row)");
  assert.ok(task.list[0].counts.read >= 9);
  assert.equal(task.list[0].progress.from, "filler10000000000000");
  assert.deepEqual(task.marks.map(item => [item.key, item.siteResult]), [["google-ChIJnightowl0001", "ambiguous"], ["gare0000000000000001", "duplicate"], ["quiet000000000000001", "none"], ["rhythm00000000000001", "none"], ["filler00000000000000", "none"], ["filler10000000000000", "none"]], "two sites, another row's site, no site, a guide that lists it");
  assert.ok(task.marks.every(item => Object.keys(item).sort().join() === "key,siteCheckedAt,siteResult"));
  assert.ok(!task.marks.some(item => /echo|down|boom|partly|berlin|notown/.test(item.key)), "a moved or unreadable site, failed searches (even one of five), a held or town-less place: left as it was");
  assert.ok(!searched.some(query => /Tresor|Somewhere|Odd Row/.test(query)), "Germany is held, a place with no town and a row with no kind are not searched");
  assert.deepEqual(second.tasks, [{ id: "aaaaaaaaaaaa", job: "site", status: "done", ...Object.fromEntries(Object.entries(second.tasks[0]).filter(([key]) => S.TASK_COUNTS.includes(key))) }]);
  assert.ok(!JSON.stringify(task.sites).includes("@") && !JSON.stringify(task.marks).includes("@"));

  // The owner's 30 searches, shared oldest first: 21 for an older find task leave 9, room for one whole place.
  const nowhere = Array.from({ length: 7 }, (_, i) => `Nowhere${i}`);
  const many = Array.from({ length: 40 }, (_, i) => ({ venueKey: `many${String(i).padStart(2, "0")}00000000000000`, kind: "club", name: `Many Venue ${i}`, locality: "Springfield", country: "", address: "", regions: [] }));
  const older = { ...siteTask("bbbbbbbbbbbb"), card: T.normalizeCard({ job: "find", kinds: ["club"], places: nowhere, count: 50 }) }; // 21 searches
  const newer = siteTask("cccccccccccc", { at: "2026-12-13T02:00:00.000Z", card: T.normalizeCard({ job: "site", kinds: ["club"], places: [], count: 50 }) });
  const shared = makeStore({ siteRows: [], taskRows: many, tasks: [newer, older] });
  searched.length = 0;
  const sharedReport = await S.createSigmundFinder({ ...deps(shared), dryRun: false }).run();
  assert.equal(shared.list.find(item => item.id === "bbbbbbbbbbbb").counts.searched, 21, "the older find task first");
  const sharedSite = shared.list.find(item => item.id === "cccccccccccc");
  assert.equal(sharedSite.counts.searched, 1, "one place: the 4 searches left can't take another");
  assert.equal(sharedReport.site.searches, 5);
  assert.equal(sharedSite.status, "running");
  assert.equal(sharedSite.progress.from, many[0].venueKey);

  // A dry run writes nothing: no website, no mark, no position, no verdict, no task.
  const dry = makeStore({ tasks: [siteTask("aaaaaaaaaaaa")] });
  const dryReport = await S.createSigmundFinder({ ...deps(dry), dryRun: true }).run();
  assert.deepEqual([dry.sites, dry.marks, dry.siteFrom, dry.verdicts, dry.contacts], [[], [], [], [], []]);
  assert.equal(dry.version, 3);
  assert.equal(dryReport.site.found, 1, "but the run log shows what it would have done");

  // A store with no site methods (an older Lambda): the run goes on without the site pass.
  const older2 = makeStore();
  delete older2.siteRows; delete older2.taskSiteRows;
  const plain = await S.createSigmundFinder({ ...deps(older2), dryRun: false }).run();
  assert.equal(plain.stopped, "DONE");
  assert.equal(plain.site.searches, 0);

  // The store: the scan, its position, and the one guarded write.
  const sent = [];
  let refuse = false;
  const settings = { sessionId: { S: "ops#sigmund" }, siteFrom: { S: "abc123def456" } };
  const db = { send: async command => {
    sent.push(command);
    if (command.name === "GetItemCommand") return { Item: command.input.Key.sessionId.S === "ops#sigmund" ? settings : undefined };
    if (command.name === "ScanCommand") return { Items: [
      { venueKey: { S: "78c49a9e02df3a5c0c7c" }, kind: { S: "club" }, name: { S: "Bodega Alley" }, address: { S: "123 Main St, Springfield" }, locality: { S: "Springfield" }, country: { S: "United States" } },
      { venueKey: { S: "ownsite0000000000001" }, kind: { S: "club" }, name: { S: "Own Site Bar" }, locality: { S: "Springfield" }, website: { S: "https://ownsitebar.example/" } },
      { venueKey: { S: "lantern0000000000001" }, kind: { S: "club" }, name: { S: "Lantern Hall" }, locality: { S: "Springfield" }, website: { S: "https://www.facebook.com/lanternhall" } },
      { venueKey: { S: "meta-x" }, name: { S: "x" } }
    ] };
    if (command.name === "UpdateItemCommand" && refuse) { const error = new Error("taken"); error.name = "ConditionalCheckFailedException"; throw error; }
    return {};
  } };
  const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "UpdateItemCommand", "BatchGetItemCommand", "ScanCommand", "GetObjectCommand", "PutObjectCommand"].map(name => [name, class { constructor(input) { this.name = name; this.input = input; } }]));
  const store = L.createFinderStore({ db, s3: { send: async () => ({}) }, commands, tables: { ops: "OPS", directory: "DIR" }, buckets: { brain: "B", contacts: "C" }, clock: () => NOW });
  const listedRegular = await store.siteRows(5);
  assert.deepEqual(listedRegular.rows, [
    { venueKey: "78c49a9e02df3a5c0c7c", kind: "club", name: "Bodega Alley", address: "123 Main St, Springfield", locality: "Springfield", country: "United States", regions: [], lat: "", lon: "" },
    { venueKey: "lantern0000000000001", kind: "club", name: "Lantern Hall", address: "", locality: "Springfield", country: "", regions: [], lat: "", lon: "", website: "https://www.facebook.com/lanternhall" }
  ], "no website or only a social page; never a row with its own site, never meta-* records");
  const scan = sent.find(command => command.name === "ScanCommand").input;
  assert.equal(scan.TableName, "DIR");
  assert.deepEqual(scan.ExclusiveStartKey, { venueKey: { S: "abc123def456" } }, "the regular pass goes on from its saved position");
  assert.match(scan.FilterExpression, /^attribute_not_exists\(#cv\) AND \(attribute_not_exists\(#sc\) OR #sc < :retry\) AND attribute_exists\(#n\)/, "no verdict, not looked up lately, a name (the website is read and judged by its host)");
  assert.match(scan.FilterExpression, /#s <> :rejected/);
  assert.match(scan.FilterExpression, /#k <> :lodging/);
  assert.equal(scan.ExpressionAttributeValues[":retry"].S, new Date(NOW - S.SITE_RETRY_DAYS * 86400000).toISOString());
  assert.equal(scan.ProjectionExpression, "#vk, #k, #n, #a, #c, #r, #l, #la, #lo, #w", "with its position, for the OpenStreetMap lead, and its website");
  for (const name of Object.keys(scan.ExpressionAttributeNames)) assert.ok(scan.FilterExpression.includes(name) || scan.ProjectionExpression.includes(name), `${name} is used`);
  assert.ok(!/email|contact(?!Verdict)/i.test(JSON.stringify(scan.ExpressionAttributeNames)), "the scan never reads an address field");
  await store.taskSiteRows(5, { kinds: ["club", "lodging"], places: ["Springfield"] });
  const taskScan = sent.filter(command => command.name === "ScanCommand").at(-1).input;
  assert.match(taskScan.FilterExpression, /#k IN \(:k0\)$/, "a task's kinds only (never lodging)");
  assert.ok(!taskScan.ExclusiveStartKey, "a task goes from its own position");
  // The check and links scans are as they were.
  await store.taskRows(5, { kinds: ["club"], unchecked: true });
  assert.match(sent.filter(command => command.name === "ScanCommand").at(-1).input.FilterExpression, /^attribute_not_exists\(#cv\) AND attribute_exists\(#w\)/);
  assert.equal(sent.filter(command => command.name === "ScanCommand").at(-1).input.ProjectionExpression, "#vk, #k, #w, #c, #r, #l");

  const fields = { website: "https://bodegaalley.example/", websiteFoundOn: "https://bodegaalley.example/", websiteFoundAt: "2026-12-13T03:00:00.000Z", websiteFoundBy: "sigmund-site-finder", websiteFoundVia: "web-search", siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "found" };
  assert.equal(await store.saveSite("78c49a9e02df3a5c0c7c", fields), true);
  const write = sent.filter(command => command.name === "UpdateItemCommand").at(-1).input;
  assert.equal(write.TableName, "DIR");
  assert.deepEqual(write.Key, { venueKey: { S: "78c49a9e02df3a5c0c7c" } });
  assert.equal(write.ConditionExpression, "attribute_exists(#vk) AND (attribute_not_exists(#website) OR #website = :empty)", "only where the row still has no website");
  assert.deepEqual(Object.values(write.ExpressionAttributeNames).sort(), ["venueKey", ...L.SITE_FIELDS.filter(name => name !== "websiteListing")].sort(), "the website fields and the key: nothing else");
  assert.ok(!("ReturnValues" in write));
  assert.ok(!("websiteListing" in fields), "a row that had no website keeps none");
  for (const name of Object.keys(write.ExpressionAttributeNames)) assert.ok(write.UpdateExpression.includes(name) || write.ConditionExpression.includes(name));
  refuse = true;
  assert.equal(await store.saveSite("78c49a9e02df3a5c0c7c", fields), false, "a row that has a website by now is left as it is");
  assert.equal(await store.markSiteTried("quiet000000000000001", { siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "none" }), false);
  refuse = false;
  await store.markSiteTried("quiet000000000000001", { siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "none" });
  const mark = sent.filter(command => command.name === "UpdateItemCommand").at(-1).input;
  assert.equal(mark.UpdateExpression, "SET #siteCheckedAt = :siteCheckedAt, #siteResult = :siteResult");
  assert.equal(mark.ConditionExpression, "attribute_exists(#vk) AND (attribute_not_exists(#website) OR #website = :empty)");
  // Over a social or listing page: only while the row still shows that same page, which is kept.
  const page = "https://www.facebook.com/lanternhall";
  assert.equal(await store.saveSite("lantern0000000000001", { ...fields, websiteListing: page }, page), true);
  const over = sent.filter(command => command.name === "UpdateItemCommand").at(-1).input;
  assert.equal(over.ConditionExpression, "attribute_exists(#vk) AND (#website = :was)", "only while the row still shows the page it had");
  assert.equal(over.ExpressionAttributeValues[":was"].S, page);
  assert.equal(over.ExpressionAttributeValues[":websiteListing"].S, page);
  assert.ok(!(":empty" in over.ExpressionAttributeValues), "every value is used");
  assert.deepEqual(Object.values(over.ExpressionAttributeNames).sort(), ["venueKey", ...L.SITE_FIELDS].sort());
  await store.markSiteTried("lantern0000000000001", { siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "none" }, page);
  assert.equal(sent.filter(command => command.name === "UpdateItemCommand").at(-1).input.ConditionExpression, "attribute_exists(#vk) AND (#website = :was)");
  await assert.rejects(store.saveSite("ownsite0000000000001", { ...fields, websiteListing: "https://ownsitebar.example/" }, "https://ownsitebar.example/"), /Only a social or listing page/, "an own website is never written over");
  await assert.rejects(store.saveSite("lantern0000000000001", { ...fields, websiteListing: "https://www.facebook.com/other" }, page), /the page the row had/);
  await assert.rejects(store.saveSite("lantern0000000000001", { ...fields, websiteListing: page }), /the page the row had/, "websiteListing only with the page the row had");
  await assert.rejects(store.saveSite("k00000000001", { ...fields, name: "x" }), /Not a site field/, "never a name, an address or a status");
  await assert.rejects(store.saveSite("k00000000001", { ...fields, contactVerdict: "verified" }), /Not a site field/, "never a verdict");
  await assert.rejects(store.saveSite("k00000000001", { ...fields, website: "" }), /only a found site/);
  await assert.rejects(store.markSiteTried("k00000000001", { siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "found" }), /only a found site/);
  await assert.rejects(store.markSiteTried("k00000000001", { siteCheckedAt: "2026-12-13T03:00:00.000Z", siteResult: "maybe" }), /No site result/);
  await store.saveSiteFrom("filler10000000000000");
  assert.equal(sent.at(-1).input.UpdateExpression, "SET siteFrom = :k");
  assert.equal(sent.at(-1).input.Key.sessionId.S, "ops#sigmund");
  await store.saveSiteFrom("");
  assert.equal(sent.at(-1).input.UpdateExpression, "REMOVE siteFrom", "at the end, the next pass starts again from the top");

  // The finder's role: one more update right on the directory, for these fields only.
  const template = fs.readFileSync("infrastructure/sigmund-finder/template.yaml", "utf8").replace(/\r\n/g, "\n");
  const block = (template.split("Sid: SiteOnRowsWithoutOne")[1] || "").split("- Sid:")[0];
  assert.match(block, /Action: \['dynamodb:UpdateItem'\]/);
  assert.match(block, /table\/DANZSTAK-VenueDirectory'/);
  assert.equal((block.match(/dynamodb:Attributes: \[([^\]]+)\]/) || [])[1], ["venueKey", ...L.SITE_FIELDS].map(name => `'${name}'`).join(", "), "the same fields as SITE_FIELDS");
  assert.match(block, /dynamodb:ReturnValues: \['NONE'\]/);
  assert.ok(!/email|contact|name'|address|status/i.test(block.split("Condition:")[1] || ""), "never an address, a name, a status or a verdict");

  console.log("test-sigmund-find-site: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
