"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// Sigmund finds the assets (docs/sigmund-training/finder.md; spec 53 Part 1b). The finder's core, run offline with
// fakes: own-site only, the four-part contact test, a person's or free-mail address never kept, Germany and Austria
// held, caps, the kill switch, the brain, the ledger, a dry run that writes nothing, and a run log with counts only.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const NOW = Date.parse("2026-12-13T03:00:00Z");

  // Lanes: clubs and outlets 35%, radio 20%, record shops and crews 5%; a plan always adds up to the searches.
  assert.equal(S.LANES.reduce((sum, lane) => sum + lane.share, 0).toFixed(2), "1.00");
  assert.deepEqual(S.lanePlan(60), { club: 21, outlet: 21, radio: 12, record_shop: 3, crew: 3 });
  for (const total of [1, 7, 10, 33, 60]) assert.equal(Object.values(S.lanePlan(total)).reduce((a, b) => a + b, 0), total);
  assert.equal(S.LANES.find(lane => lane.lane === "crew").kind, "promoter", "crews are saved as promoters");
  assert.deepEqual(S.RUN_CAPS, { brave: 60, fetches: 400, haiku: 300, sonnet: 20, stations: 6, verify: 40, links: 30, ms: 900000 });
  assert.equal(S.COST.verify, 0, "checking a row already in the directory costs no search");
  assert.deepEqual(S.VERIFY_KINDS, ["club", "promoter", "record_shop", "radio", "outlet"], "never lodging");
  assert.equal(S.VERIFIER_BY, "sigmund-verifier");
  assert.equal(S.STATION_RESULTS, 20);
  assert.equal(S.COST.stations, 0, "a station-directory lookup costs nothing");
  assert.deepEqual(S.DAY_CAPS, { brave: 400, usd: 3 });
  assert.equal(S.STALE_DAYS, 183);
  for (const code of ["OK", "PLATFORM", "STALE", "NO_DATE", "PARKED", "HIJACKED", "OFF_TOPIC", "MAINSTREAM", "NO_INTAKE", "REFUSES", "DUPLICATE", "BAD_NAME", "PERSON", "NOT_CREW"]) {
    assert.ok(S.JUDGE_CODES.includes(code), code);
    assert.ok(S.RECHECK_DAYS[code] > 0, `${code} has a recheck time`);
  }
  assert.equal(S.ledgerKey("club.example"), "seen:club.example");

  // Cities: Berlin and Paris first, whatever the brain's order; an Italian city never leads.
  const brain = {
    cities: [{ name: "Milan", country: "Italy" }, { name: "Lyon", country: "France" }, { name: "Paris", country: "France" }, { name: "Berlin", country: "Germany" }],
    lanes: { club: { queries: ["techno club {city}"] }, outlet: { queries: ["music magazine {city}", "no city here"] }, radio: { queries: ["community radio {city}"] }, record_shop: { queries: ["record shop {city}"] }, crew: { queries: ["techno collective {city}"] } }
  };
  assert.deepEqual(S.cityOrder(brain).map(city => city.name), ["Berlin", "Paris", "Milan", "Lyon"]);
  assert.deepEqual(S.cityOrder({ cities: [{ name: "Rome", country: "Italy" }, { name: "Bologna", country: "Italy" }, { name: "Lisbon", country: "Portugal" }] }).map(city => city.name), ["Lisbon", "Rome", "Bologna"]);
  assert.deepEqual(S.laneQueries(brain, "club", 2).map(item => item.query), ["techno club Berlin", "techno club Paris"]);
  assert.equal(S.laneQueries(brain, "outlet", 9).length, 4, "a template without {city} is never searched");
  assert.deepEqual(S.laneQueries({ ...brain, lanes: { club: { queries: ["techno club {city}"], cursor: 2 } } }, "club", 2).map(item => item.city), ["Milan", "Lyon"], "the next run starts where the last one stopped");
  const order = S.runQueries(brain, 60).map(item => item.lane);
  assert.deepEqual(order.slice(0, 5), ["club", "outlet", "radio", "record_shop", "crew"], "lanes are taken in turn, so an early stop still touches every lane");

  // The radio lane's station-directory lookups: each country of the cities, in city order, each station tag. Germany,
  // Austria, Switzerland and Liechtenstein are never looked up; a lookup carries no city, so the town comes from the site.
  const radioBrain = {
    cities: [{ name: "Milan", country: "Italy", cc: "it" }, { name: "Lyon", country: "France", cc: "FR" }, { name: "Paris", country: "France", cc: "FR" }, { name: "Berlin", country: "Germany", cc: "DE" }, { name: "Vienna", country: "Austria", cc: "AT" }, { name: "Nowhere", country: "Nowhere" }],
    lanes: { ...brain.lanes, radio: { queries: ["community radio {city}"], stationTags: ["techno", "community radio", "<script>", ""] } }
  };
  const lookups = S.stationQueries(radioBrain, 10);
  assert.deepEqual(lookups.map(item => `${item.countrycode} ${item.tag}`), ["FR techno", "FR community radio", "IT techno", "IT community radio"], "Paris first, each country once, no DACH, bad tags dropped");
  assert.ok(lookups.every(item => item.lane === "radio" && item.source === "stations" && item.city === ""));
  assert.equal(lookups[0].country, "France");
  assert.deepEqual(S.stationQueries({ ...radioBrain, lanes: { ...radioBrain.lanes, radio: { ...radioBrain.lanes.radio, stationCursor: 3 } } }, 2).map(item => `${item.countrycode} ${item.tag}`), ["IT community radio", "FR techno"], "the next run starts where the last one stopped, and wraps");
  assert.deepEqual(S.stationQueries(brain, 6), [], "no tags or no country codes: no lookups");
  assert.equal(S.stationQueries(radioBrain, 0).length, 0);
  const plan = S.runPlan(radioBrain, { braveTotal: 60, stationTotal: 3 });
  assert.equal(plan.filter(item => item.source !== "stations").length, S.runQueries(radioBrain, 60).length, "the lookups never take a Brave search's place");
  assert.equal(plan.filter(item => item.source === "stations").length, 3);
  const firstLookup = plan.findIndex(item => item.source === "stations");
  assert.equal(plan[firstLookup - 1].lane, "radio", "a lookup follows a radio search");
  assert.deepEqual(S.runPlan(radioBrain, { braveTotal: 60, stationTotal: 0 }).map(item => item.query), S.runQueries(radioBrain, 60).map(item => item.query), "without lookups the plan is the searches alone");
  assert.equal(S.runPlan(radioBrain, { braveTotal: 1, stationTotal: 2 }).filter(item => item.source === "stations").length, 2, "lookups left over go at the end");

  // Hosts and platforms: a search result is only a pointer; platforms, listings and paid lists are never a place's own site.
  assert.equal(S.hostOf("https://www.Club.example/path?x=1"), "club.example");
  assert.equal(S.hostOf("ftp://club.example"), "");
  assert.equal(S.hostOf("https://user:pw@club.example"), "");
  assert.equal(S.baseDomain("events.club.co.uk"), "club.co.uk");
  for (const host of ["instagram.com", "m.facebook.com", "ra.co", "club.bandcamp.com", "duotrope.com", "indiebible.com", "thevinylmap.com", "recordstores.love", "globalmedialist.com", "radio-browser.info"]) assert.ok(S.isPlatform(host), host);
  assert.ok(!S.isPlatform("berghain.berlin"));

  // Germany, Austria (and Switzerland, as the sends do): held by domain or by the country of the search or the judge.
  assert.ok(S.coldEmailBlocked("club.de"));
  assert.ok(S.coldEmailBlocked("club.at"));
  assert.ok(S.coldEmailBlocked("club.com", "Germany"));
  assert.ok(S.coldEmailBlocked("club.com", "", "Österreich"));
  assert.ok(!S.coldEmailBlocked("club.fr", "France"));

  // Addresses: only a desk on the site's own domain is a role address. A word counts whole or with a separator.
  const cls = (email, host = "club.example", kind = "club") => S.classifyAddress(email, host, kind);
  assert.equal(cls("booking@club.example"), "role");
  assert.equal(cls("booking.berlin@club.example"), "role");
  assert.equal(cls("info@events.club.example"), "role", "a sub-domain of the site counts as the site's own");
  assert.equal(cls("hi@club.example"), "role");
  assert.equal(cls("hilda@club.example"), "maybe-person", "hi@ is a desk, hilda@ is a person");
  assert.equal(cls("livia@club.example"), "maybe-person");
  assert.equal(cls("gigi@club.example"), "maybe-person");
  assert.equal(cls("barbara@club.example"), "maybe-person");
  assert.equal(cls("ana.rossi@club.example"), "maybe-person");
  assert.equal(cls("booking@gmail.com"), "free-mail");
  assert.equal(cls("booking@agency.example"), "other-domain", "an agency's address is not the club's");
  for (const local of ["privacy", "jobs", "careers", "press", "tickets", "boxoffice", "noreply", "webmaster", "sales", "ads"]) assert.equal(cls(`${local}@club.example`), "not-desk", local);
  assert.equal(cls("press@mag.example", "mag.example", "outlet"), "role", "press@ is a desk for an outlet, never for a club");
  assert.equal(cls("editor@mag.example", "mag.example", "outlet"), "role");
  assert.equal(cls("magexample@mag.example", "mag.example", "outlet"), "maybe-person", "a short brand is not guessed");
  assert.equal(cls("brooklynvegan@brooklynvegan.com", "brooklynvegan.com", "outlet"), "role", "the outlet's own name is a desk");
  assert.equal(cls("shop@vinyl.example", "vinyl.example", "record_shop"), "role");
  assert.equal(cls("not an email"), "invalid");
  // Words the managing session found stored as desks on 13 Dec: desks in other languages count, subscriptions and
  // prayer lines never do.
  for (const local of ["prensa", "presse", "editorinchief", "tipsa", "production", "programdirector", "contactus", "eventos"]) assert.equal(cls(`${local}@mag.example`, "mag.example", "outlet"), "role", local);
  for (const local of ["prenumeration", "newsletter", "prayer", "mailorder", "abonnement"]) assert.equal(cls(`${local}@mag.example`, "mag.example", "outlet"), "not-desk", local);
  assert.equal(cls("priya@mag.example", "mag.example", "outlet"), "maybe-person", "pr@ is a desk, priya@ is a person");
  // Promotion desks in other languages (measured 15 Dec: a Polish station's promocja@ was a desk to the Day Verifier and a
  // person to Sigmund). Named words, never "promo" plus anything: promod@ stays a person.
  for (const local of ["promocja", "promozione", "promozioni", "promocion", "promocao", "promotie"]) {
    assert.equal(cls(`${local}@radio.example`, "radio.example", "radio"), "role", local);
    assert.equal(cls(`${local}@club.example`), "role", `${local} (club)`);
  }
  assert.equal(cls("promod@radio.example", "radio.example", "radio"), "maybe-person", "a first name that starts with promo is a person");

  // The four-part test.
  const verdict = (emails, extra = {}) => S.contactVerdict({ emails, siteHost: "club.example", kind: "club", foundOn: "https://club.example/contact", ...extra });
  assert.deepEqual(verdict(["info@club.example", "booking@club.example"]), { verdict: "verified", to: "booking@club.example", foundOn: "https://club.example/contact" }, "the booking desk wins over info@");
  assert.equal(verdict(["booking@club.example"], { mx: "none" }).verdict, "no-mx");
  assert.equal(verdict(["booking@club.example"], { mx: "err" }).verdict, "held");
  assert.equal(verdict(["booking@club.example"], { suppressed: new Set(["booking@club.example"]) }).verdict, "suppressed");
  assert.deepEqual(verdict(["booking@club.example", "info@club.example"], { suppressed: new Set(["booking@club.example"]) }).to, "info@club.example", "a suppressed address is never the one kept");
  assert.equal(verdict(["ana@club.example"]).verdict, "maybe-person");
  assert.equal(verdict(["club@gmail.com"]).verdict, "free-mail");
  assert.equal(verdict(["privacy@club.example"]).verdict, "none-on-site");
  assert.equal(verdict([]).verdict, "none-on-site");
  for (const out of [verdict(["ana@club.example"]), verdict(["club@gmail.com"]), verdict(["booking@club.example"], { mx: "none" })]) assert.ok(!("to" in out), "only a verified verdict carries an address");

  // The page itself: parked, hijacked, no date, stale.
  const fresh = "<p>Next: 12 December 2026</p>";
  assert.equal(S.preJudge({ host: "club.example", html: fresh, nowMs: NOW }), "");
  assert.equal(S.preJudge({ host: "instagram.com", html: fresh, nowMs: NOW }), "PLATFORM");
  assert.equal(S.preJudge({ host: "club.example", html: "This domain is for sale! Buy this domain today.", nowMs: NOW }), "PARKED");
  assert.equal(S.preJudge({ host: "club.example", html: `${fresh} slot gacor casino judi togel`, nowMs: NOW }), "HIJACKED");
  assert.equal(S.preJudge({ host: "club.example", html: "<p>Welcome to the club</p>", nowMs: NOW }), "NO_DATE");
  assert.equal(S.preJudge({ host: "club.example", html: "<p>Last party 2025-03-01</p>", nowMs: NOW }), "STALE");
  assert.equal(S.preJudge({ host: "club.example", html: '<time datetime="2026-11-30">Sat</time>', nowMs: NOW }), "", "a <time datetime> counts");
  assert.equal(S.newestDate("Dec 5, 2026 and 01/02/2026 and 2026-13-40", NOW), Date.UTC(2026, 11, 5), "impossible dates are ignored");
  assert.equal(S.newestDate("2031-01-01", NOW), null, "a date years ahead is not a sign of life");
  // Dates as places really write them (18 Dec checks of live club, shop and radio home pages): most were missed.
  const fri = (html, why) => assert.equal(S.preJudge({ host: "club.example", html, nowMs: NOW }), "", why);
  fri("<li>Fri 18 Dec</li><li>Sat 19 Dec</li>", "a calendar's days with no year count");
  fri("<p>Fri, Jan 22 Shabazz Palaces</p>", "month then day, no year");
  fri("<p>Dec. 25 Holiday hours</p>", "a short month with a full stop");
  fri("<p>FR 18.12. 23:00 Techno</p>", "the German and Dutch day.month.");
  fri("<p>Vie. 18. Dic Nitsa</p>", "Spanish short month");
  fri("<p>jusqu'au 17 décembre inclus</p>", "French month");
  fri("<p>maandag 20 juni</p>", "Dutch month");
  fri("<p>News (2026/12/09)</p>", "a year/month/day with slashes");
  fri('<meta property="article:modified_time" content="2026-12-10T07:36:20Z">', "a meta tag's date");
  fri('<script type="application/ld+json">{"dateModified":"2026-12-01T17:25:23+01:00"}</script>', "structured data's date");
  fri('<time datetime="2026-12-12T22:00:00+01:00">Sat</time>', "a <time> with a time of day");
  assert.equal(S.newestDate("Fri 18 Dec", NOW), Date.UTC(2026, 11, 18), "no year: the nearest such day");
  assert.equal(S.newestDate("Jan 9", NOW), Date.UTC(2027, 0, 9), "no year: next month is next year");
  assert.equal(S.newestDate("Nov 26", NOW), Date.UTC(2026, 10, 26), "no year: last month is this year");
  assert.equal(S.newestDate("23 de diciembre de 2025", NOW), Date.UTC(2025, 11, 23), "a year written out is kept");
  assert.equal(S.newestDate("18. Dezember 2024", NOW), Date.UTC(2024, 11, 18));
  assert.equal(S.newestDate("Dec 18, 2019 and 18 December 2019 and 18.12. 2019", NOW), Date.UTC(2019, 11, 18), "a dated day is never read as this year's");
  assert.equal(S.preJudge({ host: "club.example", html: "<p>Our last night was 18 December 2019</p>", nowMs: NOW }), "STALE");
  for (const words of ["Set 1 and Set 2", "Check out 12 new records", "you may 2 guests", "31 Feb", "version 1.2.3", "doors 22.30.", "2 days ago 5 people", "Room 18:00"]) {
    assert.equal(S.newestDate(words, NOW), null, `not a date: ${words}`);
  }

  // The budget: per-run caps, the day's Brave cap and the day's dollars, and the clock.
  let t = NOW;
  const budget = S.createBudget({ runCaps: { brave: 2, fetches: 1, haiku: 1, sonnet: 0, ms: 1000 }, dayUsed: { brave: 0, usd: 0 }, endMs: NOW + 1000, clock: () => t });
  assert.ok(budget.take("brave") && budget.take("brave") && !budget.take("brave"), "run cap");
  assert.ok(budget.take("fetches") && !budget.take("fetches"));
  assert.ok(!budget.take("sonnet"), "a zero cap allows none");
  t = NOW + 1000;
  assert.ok(!budget.take("haiku") && budget.timeUp(), "nothing after the time is up");
  const day = S.createBudget({ dayUsed: { brave: 399, usd: 0 }, endMs: Infinity, clock: () => NOW });
  assert.ok(day.take("brave") && !day.take("brave"), "400 Brave searches a day, across runs");
  const dollars = S.createBudget({ dayUsed: { brave: 0, usd: 2.999 }, endMs: Infinity, clock: () => NOW });
  assert.ok(!dollars.take("brave"), "US$3 a day, across runs");

  // A whole run, with fakes.
  const pages = {
    "https://club-a.example/": { body: `<h1>Club A</h1><p>Fri 11 Dec 2026</p><a href="https://club-a.example/contact">Contact</a><a href="mailto:ana@club-a.example">Ana</a>` },
    "https://club-a.example/contact": { body: `<p>Booking: <a href="mailto:booking@club-a.example">booking@club-a.example</a></p>` },
    "https://club-b.example/": { body: `<h1>Club B</h1><p>2026-12-01</p><p>Write to clubb@gmail.com</p>` },
    "https://old.example/": { body: "<p>See you in 2019-05-01</p>" },
    "https://mag.example/": { body: `<h1>Mag</h1><p>2026-12-10</p><p>editor@mag.example</p>` },
    "https://redirect.example/": { url: "https://elsewhere.example/", body: "<p>2026-12-10 editor@elsewhere.example</p>" },
    "https://berlin-club.example/": { body: `<p>2026-12-10 booking@berlin-club.example</p>` },
    "https://person.example/": { body: "<p>2026-12-10 I am a DJ</p>" }
  };
  const results = {
    club: ["https://club-a.example/x", "https://instagram.com/club", "https://club-b.example", "https://old.example", "https://known.example", "https://berlin-club.example"],
    outlet: ["https://mag.example/about", "https://redirect.example", "https://club-a.example/again", "https://person.example"]
  };
  const makeStore = ({ enabled = true, brainValue = brain, dayUsed = { brave: 0, usd: 0 } } = {}) => {
    const store = {
      writes: [], looks: [], rows: [], contacts: [], seen: new Map([["seen.example", { recheckAfter: "2027-01-01T00:00:00Z" }]]), bumps: [], runs: [], cursors: {}, day: [],
      enabled: async () => enabled, brain: async () => brainValue, dayUsage: async () => dayUsed,
      addDayUsage: async usage => { store.day.push(usage); },
      seen: async host => store.seenMap.get(host) || null, markSeen: async (host, code, recheckAfter, look = {}) => { store.writes.push(["seen", host, code]); store.looks.push({ host, ...look }); store.seenMap.set(host, { code, recheckAfter }); },
      exists: async host => host === "known.example",
      saveRow: async row => { store.writes.push(["row", row.venueKey]); store.rows.push(row); return true; },
      saveContact: async (key, contact) => { store.writes.push(["contact", key]); store.contacts.push({ key, ...contact }); },
      bump: async (kind, verified) => { store.writes.push(["bump", kind]); store.bumps.push([kind, verified]); },
      saveCursor: async (lane, n) => { store.writes.push(["cursor", lane]); store.cursors[lane] = n; },
      writeRun: async (id, report) => { store.runs.push({ id, report }); }
    };
    store.seenMap = new Map([["seen.example", { recheckAfter: "2027-01-01T00:00:00Z" }]]);
    return store;
  };
  const searched = [], fetched = [], judged = [], mxAsked = [];
  const deps = store => ({
    search: { search: async query => { searched.push(query); return (/club/.test(query) && /Berlin/.test(query) ? results.club : /magazine/.test(query) && /Berlin/.test(query) ? results.outlet : []).map(url => ({ url })); } },
    fetchPage: async url => { fetched.push(url); const page = pages[url]; return page ? { ok: true, url: page.url || url, body: page.body } : null; },
    judge: async ({ model, host, kind }) => {
      judged.push([model, host]);
      if (host === "person.example") return { code: "PERSON", sure: true };
      if (host === "club-b.example" && model === "haiku") return { code: "OK", sure: false, name: "Club B" };
      return { code: "OK", sure: true, name: host === "mag.example" ? "Mag" : host === "berlin-club.example" ? "Berlin Club" : host === "club-b.example" ? "Club B" : "Club A", city: "Berlin", country: host === "mag.example" ? "France" : "", genres: ["techno"] };
    },
    mx: async domain => { mxAsked.push(domain); return "ok"; },
    suppressed: async () => new Set(),
    store, clock: () => NOW
  });

  // Live run (dryRun false): what is saved, what is kept private, what is skipped.
  const store = makeStore();
  const report = await S.createSigmundFinder({ ...deps(store), dryRun: false }).run();
  assert.equal(report.stopped, "DONE");
  assert.equal(report.dryRun, false);
  assert.ok(searched.length <= 60);
  assert.ok(!fetched.some(url => /instagram/.test(url)), "a platform is never opened");
  assert.ok(!fetched.includes("https://known.example/"), "a place already in the directory is not read again");
  assert.equal(report.skipped.exists, 1);
  assert.ok(report.skipped.platform >= 1);
  assert.equal(fetched.filter(url => url === "https://club-a.example/").length, 1, "one host is read once a run");
  // The night shift: a find from a Berlin search is held, its address never read, and never goes into the directory.
  // Owner 19 Dec: "Hunt DACH clubs". The three clubs judged OK go into the directory with name, town and website only:
  // contactVerdict "dach-held", no address read, no contact stored, counted as saved and as dach, never as verified.
  assert.deepEqual(store.rows.map(row => row.venueKey).sort(), ["club:berlin-club.example", "club:club-a.example", "club:club-b.example"]);
  for (const row of store.rows) {
    assert.equal(row.contactVerdict, "dach-held");
    assert.equal(row.locality, "Berlin");
    assert.ok(!("contactFoundOn" in row) && !("verifiedAt" in row), "no address page, never verified");
    assert.ok(!/@/.test(JSON.stringify(row)));
  }
  assert.deepEqual(report.dach, { club: 3 });
  assert.deepEqual(report.verified, {});
  assert.deepEqual(store.bumps, [["club", false], ["club", false], ["club", false]], "the totals move, the verified count doesn't");
  assert.deepEqual(report.held, { "dach-held": 1 }, "the outlet judged OK stays a candidate");
  const heldLooks = store.looks.filter(look => look.contactVerdict).map(look => [look.host, look.contactVerdict]).sort();
  assert.deepEqual(heldLooks, [["berlin-club.example", "dach-held"], ["club-a.example", "dach-held"], ["club-b.example", "dach-held"], ["mag.example", "dach-held"]], "each is kept in his memory with its verdict, the search was for Berlin whatever the outlet's own country");
  assert.equal(store.looks.find(look => look.host === "club-a.example").readOn, "https://club-a.example/", "the own page it was read on");
  assert.deepEqual(store.contacts, [], "nothing from Germany goes into the contact store");
  assert.ok(!/@/.test(JSON.stringify(store.looks)), "no address in his memory's looks");
  assert.ok(judged.some(([model, host]) => model === "sonnet" && host === "club-b.example"), "an unsure Haiku asks Sonnet");
  assert.ok(!store.looks.some(look => /redirect|elsewhere|old\.example|person\.example/.test(look.host) && look.contactVerdict), "a redirect off-site, a stale site and a person are never candidates");
  assert.equal(report.codes.STALE, 1);
  assert.equal(report.codes.PERSON, 1);
  assert.equal(report.flagged, 1);
  assert.equal(report.skipped.unread, 1, "the redirect to another site is not read");
  assert.equal(store.bumps.length, 3, "the totals move only for what went in");
  assert.ok(store.writes.some(([what, host, code]) => what === "seen" && host === "old.example" && code === "STALE"), "the ledger keeps what was judged");
  assert.ok(store.writes.some(([what, host, code]) => what === "seen" && host === "known.example" && code === "DUPLICATE"));
  assert.equal(store.runs.length, 1);
  assert.match(store.runs[0].id, /^sigmund#run#2026-12-13T03:00:00\.000Z$/);
  assert.ok(!/@/.test(JSON.stringify(store.runs[0].report)), "the run log never holds an address");
  // Part 3b: the run log is kept in his own table, through its guard: a full run's report (every count filled in) passes.
  const memoryTable = await import("./infrastructure/auth-api/sigmund-memory-table.mjs");
  assert.doesNotThrow(() => memoryTable.guardItem(memoryTable.runLogItem(store.runs[0].report.at, store.runs[0].report)), "a whole run's report is counts only, as his memory requires");
  // Each look tells his ledger how the place was found and what kind the lane looked for (place#<host> / now).
  assert.ok(store.looks.length > 0 && store.looks.every(look => /^(?:search|station|link:[a-z0-9.-]+|task:[a-f0-9]{12})$/.test(look.via)), "every look says how the place was found");
  assert.ok(store.looks.some(look => look.via === "search" && look.kind), "a search result carries its lane's kind");
  assert.ok(store.looks.every(look => !look.via.startsWith("link:") || store.looks.some(other => other.host === look.via.slice(5))), "a link names the place it was read on, which was looked at first");
  assert.equal(store.day.length, 1);
  assert.equal(store.day[0].brave, report.searches);
  assert.ok(store.cursors.club >= 1, "each lane's place in the city list moves on");

  // Outside Germany and Austria the address is read and kept privately.
  const parisBrain = { cities: [{ name: "Paris", country: "France" }], lanes: { club: { queries: ["techno club {city}"] } } };
  const parisStore = makeStore({ brainValue: parisBrain });
  const parisDeps = deps(parisStore);
  parisDeps.search = { search: async () => [{ url: "https://club-a.example" }, { url: "https://club-b.example" }] };
  parisDeps.judge = async ({ host }) => ({ code: "OK", sure: true, name: host, country: "France" });
  mxAsked.length = 0;
  const paris = await S.createSigmundFinder({ ...parisDeps, dryRun: false }).run();
  const parisA = parisStore.rows.find(row => row.venueKey === "club:club-a.example");
  assert.equal(parisA.contactVerdict, "verified");
  assert.equal(parisA.verifiedAt, new Date(NOW).toISOString(), "a row says when it was verified");
  assert.equal(parisA.sourceUrl, "https://club-a.example/", "the row says which own page it came from");
  assert.equal(parisA.contactCheckedBy, "sigmund-finder");
  assert.equal(parisA.contactFoundOn, "https://club-a.example/contact", "the page the address was read on is kept with the row");
  assert.ok(!("coldEmailBlocked" in parisA));
  assert.deepEqual(parisStore.contacts.map(contact => [contact.key, contact.to, contact.foundOn]), [["club:club-a.example", "booking@club-a.example", "https://club-a.example/contact"]], "only the verified desk is kept, in the private store");
  assert.deepEqual(parisStore.rows.map(row => row.venueKey), ["club:club-a.example"], "only the verified find goes in");
  assert.equal(parisStore.looks.find(look => look.host === "club-b.example" && look.contactVerdict).contactVerdict, "free-mail", "a free-mail find stays a candidate in his memory; its address is never kept");
  assert.deepEqual(paris.held, { "free-mail": 1 });
  for (const row of parisStore.rows) assert.ok(!JSON.stringify(row).match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i), `no address on the directory row ${row.venueKey}`);
  assert.deepEqual(mxAsked, ["club-a.example"]);
  assert.deepEqual(paris.verified, { club: 1 });
  assert.ok(!/@/.test(JSON.stringify(paris)));

  // Station lookups: the directory only points to a homepage. The station is read and judged on its own site like any
  // search result, saved as radio, and the lookups spend their own cap, never Brave's.
  const stationBrain = { cities: [{ name: "Paris", country: "France", cc: "FR" }], lanes: { radio: { queries: ["community radio {city}"], stationTags: ["techno", "house"], stationCursor: 5 } } };
  pages["https://radio-a.example/"] = { body: `<h1>Radio A</h1><p>2026-12-10</p><p>Studio: studio@radio-a.example</p>` };
  pages["https://radio-b.example/"] = { body: `<h1>Radio B</h1><p>2026-12-10</p><p>Write to radiob@gmail.com</p>` };
  const asked = [];
  const stationStore = makeStore({ brainValue: stationBrain });
  const stationDeps = deps(stationStore);
  stationDeps.search = { search: async query => { searched.push(query); return []; } };
  stationDeps.stations = { search: async query => { asked.push(query); return [{ url: "https://radio-a.example/listen" }, { url: "https://radio-browser.info/station/1" }, { url: "https://radio-a.example/again" }, { url: "https://radio-b.example" }, "not a result", null]; } };
  stationDeps.judge = async ({ host, city, lane, kind }) => { judged.push(["station", host, city, lane, kind]); return { code: "OK", sure: true, name: host === "radio-a.example" ? "Radio A" : "Radio B", city: "Paris", country: "France", genres: ["techno"] }; };
  searched.length = 0;
  const stationOut = await S.createSigmundFinder({ ...stationDeps, dryRun: false }).run();
  assert.equal(stationOut.stopped, "DONE");
  assert.equal(stationOut.stations, 2, "both of the brain's lookups ran (one country, two tags)");
  assert.deepEqual(asked, [{ tag: "house", countrycode: "FR", limit: S.STATION_RESULTS }, { tag: "techno", countrycode: "FR", limit: S.STATION_RESULTS }], "cursor 5 of 2 lookups starts at the second");
  assert.equal(stationOut.searches, searched.length, "a lookup is never counted as a Brave search");
  assert.equal(stationStore.day[0].brave, searched.length, "the day's Brave spend holds the searches only");
  assert.deepEqual(stationStore.rows.map(row => row.venueKey).sort(), ["radio:radio-a.example"], "only the verified station goes in");
  const radioA = stationStore.rows.find(row => row.venueKey === "radio:radio-a.example");
  assert.equal(radioA.kind, "radio");
  assert.equal(radioA.locality, "Paris", "the town comes from the station's own site");
  assert.equal(radioA.contactVerdict, "verified");
  assert.equal(stationStore.looks.find(look => look.host === "radio-b.example" && look.contactVerdict).contactVerdict, "free-mail", "the free-mail station stays a candidate");
  assert.deepEqual(stationStore.contacts.map(contact => contact.key), ["radio:radio-a.example"]);
  assert.ok(judged.some(([tag, host, city, lane, kind]) => tag === "station" && host === "radio-a.example" && city === "" && lane === "radio" && kind === "radio"), "the judge is told no city for a lookup");
  assert.ok(stationOut.skipped.platform >= 1, "the directory's own pages are never a station's site");
  assert.equal(stationStore.cursors.radio_stations, 7, "the lookups' place moves on by the lookups made");
  assert.equal(S.STATION_CURSOR, "radio_stations");
  assert.ok(!/@/.test(JSON.stringify(stationOut)));
  // Without the directory, or with its cap spent, no lookup is made and the searches run as before.
  const noStations = makeStore({ brainValue: stationBrain });
  asked.length = 0;
  const noStationsOut = await S.createSigmundFinder({ ...deps(noStations), dryRun: false }).run();
  assert.equal(noStationsOut.stations, 0);
  assert.ok(!("radio_stations" in noStations.cursors));
  const lookupBudget = S.createBudget({ dayUsed: {}, endMs: NOW + 1000, clock: () => NOW });
  for (let i = 0; i < S.RUN_CAPS.stations; i += 1) assert.ok(lookupBudget.take("stations"));
  assert.ok(!lookupBudget.take("stations"), "six lookups a run");
  assert.equal(lookupBudget.runUsd(), 0);
  assert.ok(!S.createBudget({ runCaps: { brave: 1 }, dayUsed: {}, endMs: NOW + 1000, clock: () => NOW }).take("stations"), "a cap that names no lookups allows none");

  // A dry run writes nothing but the run log and the day's spend.
  const dry = makeStore();
  const dryReport = await S.createSigmundFinder(deps(dry)).run();
  assert.equal(dryReport.dryRun, true, "dry run is the default");
  assert.deepEqual(dry.writes, [], "no row, contact, ledger, counter or cursor in a dry run");
  assert.equal(dry.runs.length, 1);
  assert.equal(dry.day.length, 1);
  assert.deepEqual(dryReport.held, { "dach-held": 1 }, "the dry run still says what it would have held");
  assert.deepEqual(dryReport.dach, { club: 3 }, "and the DACH clubs it would have saved");

  // The kill switch, the brain, the ledger and the suppression list are read first; without one, nothing runs.
  for (const [label, store, expected] of [["off", makeStore({ enabled: false }), "OFF"], ["no brain", makeStore({ brainValue: null }), "NO_BRAIN"], ["empty brain", makeStore({ brainValue: { lanes: {}, cities: [] } }), "NO_BRAIN"], ["no ledger", makeStore({ dayUsed: null }), "NO_LEDGER"]]) {
    searched.length = 0;
    const out = await S.createSigmundFinder({ ...deps(store), dryRun: false }).run();
    assert.equal(out.stopped, expected, label);
    assert.equal(searched.length, 0, `${label}: no search`);
    assert.deepEqual(store.writes, [], `${label}: nothing written`);
    assert.equal(store.runs.length, 1, `${label}: the run log says why`);
  }
  const noSupp = makeStore();
  const noSuppOut = await S.createSigmundFinder({ ...deps(noSupp), suppressed: async () => { throw new Error("down"); }, dryRun: false }).run();
  assert.equal(noSuppOut.stopped, "NO_SUPPRESSION_LIST", "without the suppression list nothing is checked");
  // No search key (14 Dec 2026): no web search is made or counted, no lane's place moves and no search learns that it finds
  // nothing; the station directory still runs and the run log says NO_SEARCH_KEY, not DONE.
  for (const noKey of [null, {}]) {
    const keyless = makeStore({ brainValue: stationBrain });
    searched.length = 0; asked.length = 0;
    const keylessOut = await S.createSigmundFinder({ ...stationDeps, store: keyless, search: noKey, dryRun: false }).run();
    assert.equal(keylessOut.stopped, "NO_SEARCH_KEY");
    assert.equal(keylessOut.searches, 0, "no search is counted");
    assert.equal(searched.length, 0);
    assert.equal(keylessOut.stations, 2, "the station lookups need no search key");
    assert.equal(keyless.day[0].brave, 0, "no search is charged to the day");
    assert.deepEqual(Object.keys(keyless.cursors), [S.STATION_CURSOR], "only the lookups' place moves; no lane skips searches it never made");
    assert.equal(keyless.runs.length, 1);
    assert.equal(keyless.runs[0].report.stopped, "NO_SEARCH_KEY", "the run log says why");
  }

  // The day's cap ends a run cleanly; the time limit leaves room to write the run log.
  const capped = makeStore({ dayUsed: { brave: 400, usd: 0 } });
  searched.length = 0;
  assert.equal((await S.createSigmundFinder({ ...deps(capped), dryRun: false }).run()).stopped, "CAP");
  assert.equal(searched.length, 0);
  let clockNow = NOW;
  const slow = makeStore();
  const slowDeps = deps(slow);
  slowDeps.clock = () => clockNow;
  slowDeps.search = { search: async () => { clockNow += 5 * 60 * 1000; return []; } };
  const slowOut = await S.createSigmundFinder({ ...slowDeps, dryRun: false }).run();
  assert.equal(slowOut.stopped, "TIME");
  assert.ok(slowOut.searches <= 3, "15 minutes less a minute's margin");
  assert.equal((await S.createSigmundFinder({ ...deps(makeStore()), dryRun: false }).run({ stopByMs: NOW })).stopped, "TIME", "the Lambda's own time left is respected");

  // A failure mid-run still leaves a run log.
  const broken = makeStore();
  broken.exists = async () => { throw new Error("table down"); };
  const brokenOut = await S.createSigmundFinder({ ...deps(broken), dryRun: false }).run();
  assert.equal(brokenOut.stopped, "ERROR");
  assert.equal(broken.runs.length, 1);

  // The verify pass: rows already in the directory with no verdict, read on their own site with the same test.
  Object.assign(pages, {
    "https://shop-v.example/": { body: `<h1>Shop V</h1><a href="https://shop-v.example/contact">Contact</a>` },
    "https://shop-v.example/contact": { body: `<p>Bookings: booking@shop-v.example</p>` },
    "https://zine-f.example/": { body: `<p>Write to zinef@gmail.com</p>` },
    "https://taken.example/": { body: `<p>info@taken.example</p>` },
    "https://moved.example/": { url: "https://other.example/", body: `<p>info@other.example</p>` }
  });
  const uncheckedRows = [
    { venueKey: "club:shop-v.example", kind: "club", website: "http://www.shop-v.example/events" },
    { venueKey: "outlet:zine-f.example", kind: "outlet", website: "https://zine-f.example/" },
    { venueKey: "outlet:berlin-mag.example", kind: "outlet", website: "https://berlin-mag.example/", regions: ["Germany · Berlin"] },
    { venueKey: "club:dach.de", kind: "club", website: "https://dach.de/" },
    { venueKey: "radio:facebook.com", kind: "radio", website: "https://facebook.com/someradio" },
    { venueKey: "lodging:hotel.example", kind: "lodging", website: "https://hotel.example/" },
    { venueKey: "record_shop:taken.example", kind: "record_shop", website: "https://taken.example/" },
    { venueKey: "promoter:down.example", kind: "promoter", website: "https://down.example/" },
    { venueKey: "club:moved.example", kind: "club", website: "https://moved.example/" }
  ];
  const verifyStore = (rows = uncheckedRows, next = "club:zzz.example") => {
    const store = makeStore();
    Object.assign(store, {
      listed: 0, verdicts: [], verifiedBumps: [], from: [],
      unchecked: async limit => { store.listed += 1; store.limitAsked = limit; return { rows, next }; },
      saveVerdict: async (key, fields) => { store.writes.push(["verdict", key]); store.verdicts.push({ key, ...fields }); return key !== "record_shop:taken.example"; },
      bumpVerified: async kind => { store.writes.push(["verifiedBump", kind]); store.verifiedBumps.push(kind); },
      saveVerifyFrom: async key => { store.writes.push(["verifyFrom", key]); store.from.push(key); }
    });
    return store;
  };
  fetched.length = 0;
  const vStore = verifyStore();
  const vOut = await S.createSigmundFinder({ ...deps(vStore), dryRun: false }).run();
  assert.equal(vOut.stopped, "DONE");
  assert.equal(vStore.listed, 1);
  assert.equal(vStore.limitAsked, 40, "at most 40 rows a run");
  assert.ok(fetched.includes("https://shop-v.example/") && fetched.includes("https://shop-v.example/contact"), "the row's own site, then its contact page");
  for (const host of ["berlin-mag.example", "dach.de", "facebook.com", "hotel.example"]) assert.ok(!fetched.some(url => url.includes(host)), `${host} is not read`);
  assert.deepEqual(vOut.verify.skipped, { platform: 2, dach: 2, unread: 2, mxError: 0, taken: 1 }, "platforms and lodging, DACH, unreadable or moved sites, and a row someone else checked first");
  assert.equal(vOut.verify.rows, 3);
  assert.deepEqual(vOut.verify.verdicts, { verified: 1, "free-mail": 1 });
  assert.deepEqual(vOut.verify.verified, { club: 1 });
  const shopVerdict = vStore.verdicts.find(item => item.key === "club:shop-v.example");
  assert.deepEqual(shopVerdict, { key: "club:shop-v.example", contactVerdict: "verified", contactCheckedAt: "2026-12-13T03:00:00.000Z", contactCheckedBy: "sigmund-verifier", contactFoundOn: "https://shop-v.example/contact" });
  assert.deepEqual(vStore.verdicts.find(item => item.key === "outlet:zine-f.example"), { key: "outlet:zine-f.example", contactVerdict: "free-mail", contactCheckedAt: "2026-12-13T03:00:00.000Z", contactCheckedBy: "sigmund-verifier" }, "no address and no found-on page for a free-mail verdict");
  assert.ok(!vStore.verdicts.some(item => /dach|berlin-mag|facebook|hotel|down|moved/.test(item.key)), "no verdict for a row that was not read");
  assert.ok(!JSON.stringify(vStore.verdicts).includes("@"), "a verdict never carries an address");
  assert.ok(vStore.contacts.some(item => item.key === "club:shop-v.example" && item.to === "booking@shop-v.example"), "the verified desk goes only to the private contacts file");
  assert.ok(!vStore.contacts.some(item => item.key === "record_shop:taken.example"), "a row someone else checked first keeps their verdict: nothing stored");
  assert.deepEqual(vStore.verifiedBumps, ["club"], "the verified counter moves; the total doesn't (the row was already counted)");
  assert.deepEqual(vStore.from, ["club:zzz.example"], "the next pass starts where the scan stopped");
  assert.ok(!JSON.stringify(vOut).includes("@"), "the run log holds counts only");

  // A failed MX lookup (not "no MX") writes no verdict: the row is read again on a later pass.
  const mxStore = verifyStore([uncheckedRows[0]], "");
  const mxOut = await S.createSigmundFinder({ ...deps(mxStore), mx: async () => { throw new Error("dns down"); }, dryRun: false }).run();
  assert.equal(mxOut.verify.skipped.mxError, 1);
  assert.deepEqual(mxStore.verdicts, []);
  assert.deepEqual(mxStore.from, [""]);

  // A dry run reads and counts, and writes no verdict, contact, counter or position.
  const vDry = verifyStore();
  const vDryOut = await S.createSigmundFinder(deps(vDry)).run();
  assert.equal(vDryOut.verify.rows, 3);
  assert.deepEqual(vDry.writes, []);

  // The verify pass needs no search key either.
  const vKeyless = verifyStore();
  const vKeylessOut = await S.createSigmundFinder({ ...deps(vKeyless), search: null, dryRun: false }).run();
  assert.equal(vKeylessOut.stopped, "NO_SEARCH_KEY");
  assert.equal(vKeylessOut.verify.rows, 3, "rows are still read on their own sites");
  assert.equal(vKeylessOut.searches, 0);

  // The cap: 40 rows a run. A run stopped early starts the next one right after the last row it handled.
  const many = Array.from({ length: 45 }, (_, i) => ({ venueKey: `radio:r${String(i).padStart(2, "0")}.facebook.com`, kind: "radio", website: `https://r${i}.facebook.com/` }));
  const capStore = verifyStore(many, "radio:zz.example");
  const capOut = await S.createSigmundFinder({ ...deps(capStore), dryRun: false }).run();
  assert.equal(capOut.verify.skipped.platform, 40);
  assert.deepEqual(capStore.from, ["radio:r39.facebook.com"]);
  const emptyStore = verifyStore([], "");
  await S.createSigmundFinder({ ...deps(emptyStore), dryRun: false }).run();
  assert.deepEqual(emptyStore.from, [""], "the end of the table starts the next pass from the top");

  // Out of time: no verify pass. A store without the verify methods (older wiring) skips it too.
  const lateStore = verifyStore();
  assert.equal((await S.createSigmundFinder({ ...deps(lateStore), dryRun: false }).run({ stopByMs: NOW })).stopped, "TIME");
  assert.equal(lateStore.listed, 0);
  assert.equal(report.verify.rows, 0, "no verify pass without the store's unchecked list");

  // The budget keeps every cap it is given, the verify pass's and the links' too (before run 4 those were kept only by
  // trimming the list first).
  const caps = S.createBudget({ dayUsed: { brave: 0, usd: 0 }, endMs: Infinity, clock: () => NOW });
  for (let i = 0; i < 40; i += 1) assert.ok(caps.take("verify"));
  assert.ok(!caps.take("verify"), "40 rows a run, kept by the budget itself");
  for (let i = 0; i < 30; i += 1) assert.ok(caps.take("links"));
  assert.ok(!caps.take("links"), "30 link pointers a run");
  assert.equal(caps.runUsd(), 0, "rows and links cost nothing on their own; their reads and judge calls are counted where they happen");
  assert.ok(!caps.take("nothing"), "an unknown kind is refused");

  // Link pointers (run 4): the links on a page judged OK are pointers, like a search result. Only other sites, never a
  // platform or a service, one per site, at most five from a page.
  assert.equal(S.LINKS_PER_PAGE, 5);
  assert.equal(S.COST.links, 0);
  const linkPage = [
    '<a href="/about">About</a><a href="https://www.home.example/x">Self</a><a href="https://events.home.example/">Self too</a>',
    '<a href="mailto:booking@home.example">Mail</a><a href="#top">Top</a><a href="javascript:void(0)">x</a>',
    '<a href="https://instagram.com/home">IG</a><a href="https://www.ticketmaster.com/e/1">Tickets</a><a href="https://wordpress.org/">WP</a>',
    "<a class='x' href='https://crew.example/events'>Crew</a><a href=\"http://shop.example\">Shop</a><a href=\"https://www.crew.example/\">Crew again</a>",
    '<a href="https://sub.radio.co.uk/live">Radio</a><a href="https://other.radio.co.uk/">Same radio site</a>',
    '<a href="https://a.example/">A</a><a href="https://b.example/">B</a><a href="https://c.example/">C</a>'
  ].join("");
  assert.deepEqual(S.outboundLinks(linkPage, "https://home.example/", "home.example"), ["crew.example", "shop.example", "sub.radio.co.uk", "a.example", "b.example"], "same site, mail, platforms and services left out; one per site; five at most");
  assert.deepEqual(S.outboundLinks(linkPage, "https://home.example/", "home.example", 2), ["crew.example", "shop.example"]);
  assert.deepEqual(S.outboundLinks('<a href="https://home.fr/">FR</a><a href="https://shop.home.co.uk/">UK</a><a href="https://homestead.example/">Other</a>', "https://home.example/", "home.example"), ["homestead.example"], "the same name under another ending is the same place");
  assert.deepEqual(S.outboundLinks("", "https://home.example/", "home.example"), []);
  assert.deepEqual(S.outboundLinks('<a href="https://user:pw@x.example/">x</a><a href="ftp://y.example/">y</a>', "https://home.example/", "home.example"), [], "only plain web links");

  // A whole run with links. A Paris club judged OK links to a crew, a record shop, a site that is none of the lanes,
  // a place already in the directory and a platform. Each new one is read on its own site and judged, and the judge
  // says which kind it is. A place found through a link adds no links of its own (one hop).
  Object.assign(pages, {
    "https://club-p.example/": { body: `<h1>Club P</h1><p>2026-12-12</p><a href="https://crew-p.example/">Crew P</a><a href="https://shop-p.example/">Shop P</a><a href="https://design-studio.example/">Site by</a><a href="https://known.example/">Known</a><a href="https://instagram.com/clubp">IG</a><p>booking@club-p.example</p>` },
    "https://crew-p.example/": { body: `<h1>Crew P</h1><p>Next night 2026-12-19</p><p>Write to booking@crew-p.example</p><a href="https://deep.example/">Deeper</a>` },
    "https://shop-p.example/": { body: `<h1>Shop P</h1><p>New in 2026-12-11</p><p>info@shop-p.example</p>` },
    "https://design-studio.example/": { body: "<p>We build websites. 2026-12-01</p>" },
    "https://deep.example/": { body: "<p>2026-12-01</p>" }
  });
  const linkJudged = [];
  const linkBrain = { cities: [{ name: "Paris", country: "France" }], lanes: { club: { queries: ["techno club {city}"] } } };
  const linkDeps = store => {
    const d = deps(store);
    d.search = { search: async () => [{ url: "https://club-p.example/" }] };
    d.judge = async ({ host, lane, kind, city, country }) => {
      linkJudged.push({ host, lane, kind, city, country });
      if (host === "club-p.example") return { code: "OK", sure: true, kind: "club", name: "Club P", city: "Paris", country: "France", genres: ["techno"] };
      if (host === "crew-p.example") return { code: "OK", sure: true, kind: "crew", name: "Crew P", city: "", country: "", genres: ["house"] };
      if (host === "shop-p.example") return { code: "OK", sure: true, kind: "record_shop", name: "Shop P", city: "Paris", country: "France", genres: [] };
      return { code: "OK", sure: true, kind: "", name: "Design Studio" };
    };
    return d;
  };
  const linkStore = makeStore({ brainValue: linkBrain });
  fetched.length = 0;
  const linkOut = await S.createSigmundFinder({ ...linkDeps(linkStore), dryRun: false }).run();
  assert.equal(linkOut.stopped, "DONE");
  assert.deepEqual(linkStore.rows.map(row => row.venueKey).sort(), ["club:club-p.example", "promoter:crew-p.example", "record_shop:shop-p.example"], "a crew is saved as a promoter, a shop as a record shop; a site that is none of the lanes is not saved");
  assert.deepEqual(linkOut.links, { found: 4, read: 3, saved: 2, held: 0 }, "the known place costs no read; the platform is never a pointer");
  assert.ok(!fetched.includes("https://deep.example/"), "one hop: a place found through a link adds no links of its own");
  assert.ok(!fetched.includes("https://known.example/"));
  const crewJudge = linkJudged.find(call => call.host === "crew-p.example");
  assert.deepEqual([crewJudge.lane, crewJudge.kind, crewJudge.city, crewJudge.country], ["link", "", "Paris", "France"], "a link names no lane; the linking page's town is only a hint");
  const crewRow = linkStore.rows.find(row => row.venueKey === "promoter:crew-p.example");
  assert.equal(crewRow.firstFoundVia, "link:club-p.example");
  assert.equal(crewRow.locality, "", "the linking page's town is never saved on the linked place");
  assert.equal(crewRow.country, "");
  assert.equal(crewRow.sourceUrl, "https://crew-p.example/", "everything saved comes from the place's own site");
  assert.equal(crewRow.contactVerdict, "verified");
  assert.equal(linkStore.rows.find(row => row.venueKey === "club:club-p.example").firstFoundVia, undefined, "a searched place carries no link mark");
  assert.deepEqual(linkStore.contacts.map(contact => contact.key).sort(), ["club:club-p.example", "promoter:crew-p.example", "record_shop:shop-p.example"]);
  assert.ok(linkStore.writes.some(([what, host, code]) => what === "seen" && host === "design-studio.example" && code === "OFF_TOPIC"), "a link that is none of the lanes is kept in the ledger as off topic");
  assert.deepEqual(linkStore.bumps.map(([kind]) => kind).sort(), ["club", "promoter", "record_shop"]);
  assert.ok(!/@/.test(JSON.stringify(linkStore.runs[0].report)), "the run log never holds an address");

  // Linked from a place in Germany: held like the place itself, whatever the linked site's own domain says.
  const berlinLinks = makeStore({ brainValue: { cities: [{ name: "Berlin", country: "Germany" }], lanes: { club: { queries: ["techno club {city}"] } } } });
  const berlinDeps = linkDeps(berlinLinks);
  berlinDeps.judge = async ({ host }) => ({ code: "OK", sure: true, kind: host === "crew-p.example" ? "crew" : host === "shop-p.example" ? "record_shop" : host === "club-p.example" ? "club" : "", name: host, city: "", country: "" });
  mxAsked.length = 0;
  await S.createSigmundFinder({ ...berlinDeps, dryRun: false }).run();
  // A club or crew linked from Berlin goes in with no address (owner 19 Dec: "Hunt DACH clubs"); the record shop stays a candidate.
  assert.deepEqual(berlinLinks.rows.map(row => row.venueKey).sort(), ["club:club-p.example", "promoter:crew-p.example"]);
  assert.ok(berlinLinks.rows.every(row => row.contactVerdict === "dach-held" && !("contactFoundOn" in row)));
  assert.equal(berlinLinks.looks.find(look => look.host === "shop-p.example" && look.contactVerdict).contactVerdict, "dach-held", "the shop stays a candidate in his memory");
  assert.deepEqual(berlinLinks.contacts, [], "nothing linked from Germany goes into the contact store");
  assert.deepEqual(mxAsked, [], "no address is even looked at");

  // A dry run reads and judges the links too, and writes nothing.
  const linkDry = makeStore({ brainValue: linkBrain });
  const linkDryOut = await S.createSigmundFinder(linkDeps(linkDry)).run();
  assert.equal(linkDryOut.links.read, 3);
  assert.equal(linkDryOut.links.saved, 2, "counted as it would be saved");
  assert.deepEqual(linkDry.writes, []);

  // Out of time after the searches: no link is read.
  const lateLinks = makeStore({ brainValue: linkBrain });
  const lateLinkDeps = linkDeps(lateLinks);
  let lateNow = NOW;
  lateLinkDeps.clock = () => lateNow;
  lateLinkDeps.search = { search: async () => { lateNow = NOW + S.RUN_CAPS.ms; return [{ url: "https://club-p.example/" }]; } };
  const lateLinkOut = await S.createSigmundFinder({ ...lateLinkDeps, dryRun: false }).run();
  assert.equal(lateLinkOut.stopped, "TIME");
  assert.equal(lateLinkOut.links.read, 0);

  // Reading addresses the way the hand-run finder does: every form on the page, script code left out.
  const cf = (email, key = 0x5a) => key.toString(16).padStart(2, "0") + [...email].map(ch => (ch.charCodeAt(0) ^ key).toString(16).padStart(2, "0")).join("");
  assert.equal(S.cfDecode(cf("desk@zine.example")), "desk@zine.example");
  assert.equal(S.cfDecode("zz12"), "", "not hex: nothing");
  assert.equal(S.cfDecode("5a1"), "", "odd length: nothing");
  const forms = `
    <a href="mailto:Booking%40club.example?subject=hi">Mail us</a>
    <p>news&#64;zine.example</p>
    <a class="__cf_email__" data-cfemail="${cf("tips@zine.example")}">[email&#160;protected]</a>
    <a href="/cdn-cgi/l/email-protection#${cf("music@radio.example", 0x31)}">write</a>
    <p>editor [at] mag [dot] example</p><p>shop at records dot example</p>
    <script>var x = "tracker@ads.example";</script>
    <script type="application/ld+json">{"email":"office@club.example"}</script>
    <style>.a{background:url(logo@2x.png)}</style>
    <img src="hero@2x.jpg"><p>someone@example.com</p>`;
  const got = S.readAddresses(forms).sort();
  assert.deepEqual(got, ["booking@club.example", "editor@mag.example", "music@radio.example", "news@zine.example", "office@club.example", "shop@records.example", "tips@zine.example"], "mailto, entities, Cloudflare (both forms), spelled-out forms and JSON-LD; script code, images and placeholder domains left out");
  const scripted = `<script>window.shop={"email":"shop@records.example","theme":"help@themes.example","enc":"desk%40records.example"}</script>
    <div data-email="events@records.example"></div><!-- <p>old@records.example</p> -->
    <a href="https://records.example/form?to=hello%40records.example">Write</a>`;
  assert.deepEqual(S.readAddresses(scripted, "records.example").sort(), ["desk@records.example", "events@records.example", "hello@records.example", "shop@records.example"], "script data on the own domain, attributes and a link's own address count; a theme's address and a commented-out one do not");
  assert.deepEqual(S.readAddresses(scripted).sort(), ["events@records.example", "hello@records.example"], "without the site's name, script code is not read");
  const crowded = Array.from({ length: 6 }, (_, i) => `<p>person${i}@shop.example</p>`).join("") + "<p>orders@shop.example</p>";
  assert.ok(S.readAddresses(crowded).includes("orders@shop.example"), "an address listed after others is still read (no cap of 3)");
  assert.equal(S.readAddresses(Array.from({ length: 80 }, (_, i) => `<p>a${i}@shop.example</p>`).join("")).length, S.MAX_ADDRESSES);
  assert.deepEqual(S.readAddresses(""), []);

  // The pages read after the home page: same site, the kind's own words first, at most CONTACT_PAGES.
  assert.equal(S.CONTACT_PAGES, 3);
  const nav = `<a href="/about">About</a><a href="http://www.zine.example/submissions#form">Submit</a><a href="https://other.example/contact">Partner</a>
    <a href="/shop">Shop</a><a href="/press-kit.pdf">Press</a><a href="/team">Team</a><a href="/contact">Contact</a>`;
  assert.deepEqual(S.contactPages(nav, "https://zine.example/", "zine.example", "outlet"), ["https://www.zine.example/submissions", "https://zine.example/contact", "https://zine.example/about"], "submissions and contact first for an outlet; another site, a PDF and the shop never");
  assert.deepEqual(S.contactPages(nav, "https://zine.example/", "zine.example", "club"), ["https://zine.example/contact", "https://zine.example/about", "https://www.zine.example/submissions"], "contact first for a club");
  assert.deepEqual(S.contactPages(`<a href="/%7B%7Bbookingurl%7D%7D">Booking</a><a href="/{{contact}}">Contact</a><a href="/about">About</a>`, "https://club.example/", "club.example", "club"), ["https://club.example/about", "https://club.example/contact"], "a link the site's template never filled in is not read");
  assert.deepEqual(S.contactPages("<p>no links</p>", "https://shop.example/", "shop.example", "record_shop"), ["https://shop.example/contact", "https://shop.example/about"], "a page that links nothing: /contact and /about");
  assert.deepEqual(S.contactPages("<p>no links</p>", "https://shop.example/", "shop.example", "record_shop", "https://elsewhere.example/contact"), ["https://shop.example/contact", "https://shop.example/about"], "the judge's page on another site is not read");
  assert.deepEqual(S.contactPages(`<a href="/about">About</a>`, "https://shop.example/", "shop.example", "record_shop", "https://shop.example/impressum"), ["https://shop.example/about", "https://shop.example/impressum", "https://shop.example/contact"], "the judge's page on the same site is read");

  // An outlet's stories never take the pages (measured 14 Dec on 80 outlets the hand check had verified): a dated path,
  // a long slug or a long number counts only by its own short words.
  assert.equal(S.storyLink("/2026/12/03/three-tracks/"), true);
  assert.equal(S.storyLink("/kultur-noje/tio-dansande-man-under-press-omsint-triptyk/"), true);
  assert.equal(S.storyLink("/publiadige/redazionali/il-pettorale-1.13195810"), true);
  assert.equal(S.storyLink("/services/submit-a-story-idea/"), false);
  assert.equal(S.storyLink("/how-to-write-for-racket"), false);
  const paper = `<a href="/kultur-noje/tio-dansande-man-under-press-omsint-triptyk/">Tio dansande män under press: omsint triptyk utvidgar tiden</a>
    <a href="/kristinehamn/foreningar-delade-ut-pengar-infor-jul/">Föreningar delade ut pengar inför jul i Kristinehamn</a>
    <a href="/2026/09/26/editorial-staffing-changes-at-the-magazine/">Editorial staffing changes at the magazine this autumn</a>
    <a href="/info/tipsa-oss/">Tipsa oss</a><a href="/get-in-touch/">Get in touch</a>`;
  assert.deepEqual(S.contactPages(paper, "https://paper.example/", "paper.example", "outlet"), ["https://paper.example/info/tipsa-oss/", "https://paper.example/get-in-touch/", "https://paper.example/contact"], "an outlet: stories with press, info or editorial in their headline are not read; tip and get-in-touch pages are");
  assert.deepEqual(S.contactPages(`<a href="/2019/05/write-to-the-newsroom-and-our-editors/">Contact</a>`, "https://paper.example/", "paper.example", "outlet"), ["https://paper.example/2019/05/write-to-the-newsroom-and-our-editors/", "https://paper.example/contact", "https://paper.example/about"], "a dated link whose own words say Contact is read");
  assert.deepEqual(S.contactPages(paper, "https://paper.example/", "paper.example", "club").slice(0, 1), ["https://paper.example/kultur-noje/tio-dansande-man-under-press-omsint-triptyk/"], "other kinds read links as before");
  const formsPaper = `<a href="/services/submit-a-photo/">Submit a photo</a><a href="/services/submit-a-story-idea/">Submit a story idea</a>
    <a href="/services/submit-sports-results/">Submit sports results</a><a href="/services/contact/">Contact us</a>`;
  assert.deepEqual(S.contactPages(formsPaper, "https://daily.example/", "daily.example", "outlet"), ["https://daily.example/services/submit-a-photo/", "https://daily.example/services/contact/", "https://daily.example/services/submit-a-story-idea/"], "an outlet: submission pages and the contact page take turns");
  assert.equal(S.bylineLink("/staff/robin-hebrock/"), true);
  assert.equal(S.bylineLink("/about/staff"), false);
  const bylines = `<a href="/contact-us/">Place a classified ad</a><a href="/staff/robin-hebrock/">Robin Hebrock</a><a href="/author/bill-evans/">Bill Evans</a>
    <a href="/contact-us/">Contact Us</a><a href="/submit-news/">Submit News</a><a href="/about/staff">Our staff</a>`;
  assert.deepEqual(S.contactPages(bylines, "https://times.example/", "times.example", "outlet"), ["https://times.example/contact-us/", "https://times.example/submit-news/", "https://times.example/about/staff"], "an outlet: a writer's byline page is not read; the staff list is");
  const service = `<a href="/services/contact-our-subscriber-center/">Contact our subscriber center</a><a href="/services/submit-a-photo/">Submit a photo</a>
    <a href="/services/submit-a-story-idea/">Submit a story idea</a><a href="/services/contact/">Contact us</a>`;
  assert.deepEqual(S.contactPages(service, "https://daily.example/", "daily.example", "outlet"), ["https://daily.example/services/submit-a-photo/", "https://daily.example/services/contact/", "https://daily.example/services/submit-a-story-idea/"], "an outlet: the subscriber center comes after the newsroom's pages");
  assert.deepEqual(S.contactPages(`<a href="/about-us/">About us</a>`, "https://zine.example/", "zine.example", "outlet"), ["https://zine.example/about-us/", "https://zine.example/contact", "https://zine.example/about"], "an outlet that links fewer pages also reads /contact and /about");
  assert.deepEqual(S.contactPages(`<a href="/contact/">Contact</a>`, "https://zine.example/", "zine.example", "outlet"), ["https://zine.example/contact/", "https://zine.example/about"], "not /contact twice");
  // Every kind fills what is left with /contact and /about: a club that links only its contact page can name the
  // booking desk on /about (measured 14 Dec on the Day Verifier's 121 rows: one more desk, the same one the hand found).
  assert.deepEqual(S.contactPages(`<a href="/contact">Contact</a>`, "https://club.example/", "club.example", "club"), ["https://club.example/contact", "https://club.example/about"], "a club that links only its contact page also reads /about");
  assert.deepEqual(S.contactPages(`<a href="/about-us/">About us</a>`, "https://club.example/", "club.example", "club"), ["https://club.example/about-us/", "https://club.example/contact", "https://club.example/about"], "a club that links fewer pages reads /contact and /about too");
  assert.deepEqual(S.contactPages(`<a href="/booking">Booking</a><a href="/contact">Contact</a><a href="/about">About</a>`, "https://club.example/", "club.example", "club"), ["https://club.example/booking", "https://club.example/contact", "https://club.example/about"], "a club that links three pages: nothing added");

  // The desk reader: stops at the first desk, a refusal stops the walk, the address keeps the page it was read on.
  const deskPages = {
    "https://mag.example/contact": { ok: true, url: "https://mag.example/contact", body: "<p>info@mag.example</p>" },
    "https://mag.example/submissions": { ok: true, url: "https://mag.example/submissions", body: "<p>Pitches: editor@mag.example</p>" },
    "https://mag.example/about": { ok: true, url: "https://mag.example/about", body: "<p>office@mag.example</p>" },
    "https://wall.example/contact": { ok: false, reason: "refused" },
    "https://away.example/contact": { ok: true, url: "https://elsewhere.example/contact", body: "<p>editor@elsewhere.example</p>" }
  };
  const deskFetched = [];
  const deskFetch = async url => { deskFetched.push(url); return deskPages[url] || { ok: false, reason: "unreachable" }; };
  const okMx = async () => "ok";
  const magHome = { ok: true, url: "https://mag.example/", body: `<a href="/contact">Contact</a><a href="/submissions">Submissions</a><a href="/about">About</a>` };
  let deskTaken = 0;
  const reader = S.deskContactReader({ fetchPage: deskFetch, mx: okMx, take: () => { deskTaken += 1; return true; } });
  const magOut = await reader({ page: magHome, host: "mag.example", kind: "outlet" });
  assert.deepEqual(magOut, { verdict: "verified", to: "editor@mag.example", foundOn: "https://mag.example/submissions" }, "the editor's desk, with the page it was read on");
  assert.deepEqual(deskFetched, ["https://mag.example/contact", "https://mag.example/submissions"], "a desk found: the about page is not read");
  assert.equal(deskTaken, 2, "each page read takes one fetch from the budget");
  deskFetched.length = 0;
  const infoOut = await reader({ page: { ...magHome, body: `<a href="/contact">Contact</a><a href="/about">About</a>` }, host: "mag.example", kind: "outlet" });
  assert.equal(infoOut.to, "info@mag.example", "no editor's desk: the general address");
  assert.equal(infoOut.foundOn, "https://mag.example/contact");
  assert.deepEqual(deskFetched, ["https://mag.example/contact", "https://mag.example/about"], "every contact page read when no desk turns up");
  deskFetched.length = 0;
  const wall = await reader({ page: { ok: true, url: "https://wall.example/", body: `<a href="/contact">Contact</a><a href="/about">About</a>` }, host: "wall.example", kind: "club" });
  assert.equal(wall.verdict, "none-on-site");
  assert.deepEqual(deskFetched, ["https://wall.example/contact"], "a site that refuses us is left alone after the first refusal");
  const away = await reader({ page: { ok: true, url: "https://away.example/", body: `<a href="/contact">Contact</a>` }, host: "away.example", kind: "outlet" });
  assert.equal(away.verdict, "none-on-site", "a page that moved to another site is not read");
  // A club that links only its contact page: the booking desk named on /about is read; a desk on /contact stops there.
  Object.assign(deskPages, {
    "https://room.example/contact": { ok: true, url: "https://room.example/contact", body: "<p>info@room.example</p>" },
    "https://room.example/about": { ok: true, url: "https://room.example/about", body: "<p>Bookings: booking@room.example</p>" },
    "https://hall.example/contact": { ok: true, url: "https://hall.example/contact", body: "<p>booking@hall.example</p>" }
  });
  deskFetched.length = 0;
  const room = await reader({ page: { ok: true, url: "https://room.example/", body: `<a href="/contact">Contact</a>` }, host: "room.example", kind: "club" });
  assert.deepEqual(room, { verdict: "verified", to: "booking@room.example", foundOn: "https://room.example/about" }, "a club's booking desk on /about");
  assert.deepEqual(deskFetched, ["https://room.example/contact", "https://room.example/about"]);
  deskFetched.length = 0;
  const hall = await reader({ page: { ok: true, url: "https://hall.example/", body: `<a href="/contact">Contact</a>` }, host: "hall.example", kind: "club" });
  assert.equal(hall.to, "booking@hall.example");
  assert.deepEqual(deskFetched, ["https://hall.example/contact"], "a desk on the contact page: /about is not read");
  const noBudget = S.deskContactReader({ fetchPage: deskFetch, mx: okMx, take: () => false });
  deskFetched.length = 0;
  assert.equal((await noBudget({ page: magHome, host: "mag.example", kind: "outlet" })).verdict, "none-on-site");
  assert.deepEqual(deskFetched, [], "no fetches left: only the page already read");
  const suppressedReader = S.deskContactReader({ fetchPage: deskFetch, mx: okMx, suppressed: new Set(["editor@mag.example"]) });
  const supOut = await suppressedReader({ page: magHome, host: "mag.example", kind: "outlet" });
  assert.equal(supOut.to, "info@mag.example", "a suppressed desk is passed over, and the walk goes on to the next role address");
  const noMx = S.deskContactReader({ fetchPage: deskFetch, mx: async () => "none" });
  assert.equal((await noMx({ page: magHome, host: "mag.example", kind: "outlet" })).verdict, "no-mx");
  assert.equal(S.deskRank("booking@club.example", "club"), 0);
  assert.equal(S.deskRank("info@club.example", "club"), 1);

  // The www name, tried once when the bare name can't be read; never after a refusal.
  const wwwPages = {
    "https://bare-shop.example/": null,
    "https://www.bare-shop.example/": { ok: true, url: "https://www.bare-shop.example/", body: "<p>Records. shop@bare-shop.example</p>" },
    "https://shut-shop.example/": { ok: false, reason: "refused" },
    "https://www.shut-shop.example/": { ok: true, url: "https://www.shut-shop.example/", body: "<p>info@shut-shop.example</p>" }
  };
  const wwwFetched = [];
  const wwwStore = verifyStore([
    { venueKey: "record_shop:bare-shop.example", kind: "record_shop", website: "https://bare-shop.example/" },
    { venueKey: "record_shop:shut-shop.example", kind: "record_shop", website: "https://shut-shop.example/" }
  ], "");
  const wwwDeps = { ...deps(wwwStore), fetchPage: async url => { wwwFetched.push(url); return wwwPages[url] ?? { ok: false, reason: "unreachable" }; } };
  const wwwOut = await S.createSigmundFinder({ ...wwwDeps, dryRun: false }).run();
  assert.deepEqual(wwwOut.verify.verdicts, { verified: 1 }, "the shop read on its www name");
  assert.equal(wwwStore.verdicts.find(item => item.key === "record_shop:bare-shop.example").contactFoundOn, "https://www.bare-shop.example/");
  assert.ok(!wwwFetched.includes("https://www.shut-shop.example/"), "a site that refused us is not tried again on its www name");
  assert.equal(wwwOut.verify.skipped.unread, 1);

  // The same place under another website: the directory already has this kind of place with this name in this town,
  // or this run judged one OK. It is marked DUPLICATE in the ledger and not saved; a short name or no town proves nothing.
  const K = await import("./infrastructure/auth-api/place-key.mjs");
  assert.equal(K.samePlaceKey("club", "The Sucre (Lyon) - Club", "Lyon, France"), "club sucre lyon");
  assert.equal(K.samePlaceKey("club", "Le Sucre", "Lyon"), "club le sucre lyon", "only an English \"the\" is dropped");
  assert.equal(K.samePlaceKey("club", "Bar", "Lyon"), "", "a name of fewer than 4 letters or digits proves nothing");
  assert.equal(K.samePlaceKey("club", "Le Sucre", ""), "", "no town proves nothing");
  assert.equal(K.samePlaceKey("", "Le Sucre", "Lyon"), "");
  const lyonBrain = { cities: [{ name: "Lyon", country: "France" }], lanes: { club: { queries: ["techno club {city}"] } } };
  const twinNames = { "sucre-old.example": "Sucre", "salon-a.example": "Petit Salon", "salon-b.example": "Petit Salon!", "bar-a.example": "Bar", "bar-b.example": "Bar", "nowhere.example": "Nowhere Club" };
  const twinPages = Object.fromEntries(Object.keys(twinNames).map(host => [`https://${host}/`, { ok: true, url: `https://${host}/`, body: "<p>2026-12-10 booking@" + host + "</p>" }]));
  const askedKeys = [];
  const twinStore = makeStore({ brainValue: lyonBrain });
  twinStore.knownPlace = async key => { askedKeys.push(key); return key === "club sucre lyon"; };
  const twinDeps = {
    ...deps(twinStore),
    search: { search: async () => Object.keys(twinNames).map(host => ({ url: `https://${host}/` })) },
    fetchPage: async url => twinPages[url] || null,
    judge: async ({ host }) => ({ code: "OK", sure: true, name: twinNames[host], city: host === "nowhere.example" ? "" : "Lyon", country: "France" })
  };
  const twinOut = await S.createSigmundFinder({ ...twinDeps, dryRun: false }).run();
  const twinKeys = twinStore.rows.map(row => row.venueKey).sort();
  assert.ok(!twinKeys.includes("club:sucre-old.example"), "a place the directory already has by name and town is not added again");
  assert.ok(twinKeys.includes("club:salon-a.example") && !twinKeys.includes("club:salon-b.example"), "the second site of a place found this run is not added");
  assert.ok(twinKeys.includes("club:bar-a.example") && twinKeys.includes("club:bar-b.example"), "two places with a short name are both kept");
  assert.equal(twinOut.skipped.sameName, 2);
  assert.equal(twinOut.codes.DUPLICATE, 2);
  assert.ok(twinStore.writes.some(([what, host, code]) => what === "seen" && host === "sucre-old.example" && code === "DUPLICATE"), "the ledger remembers it, so it is not read again for a year");
  assert.ok(twinStore.writes.some(([what, host, code]) => what === "seen" && host === "salon-b.example" && code === "DUPLICATE"));
  assert.ok(!askedKeys.includes("") && askedKeys.includes("club sucre lyon"), "the store is asked only with a key that proves something");
  assert.ok(!twinStore.writes.some(([what, key]) => what === "row" && /sucre-old|salon-b/.test(key)));
  const plainStore = makeStore({ brainValue: lyonBrain });
  const plainOut = await S.createSigmundFinder({ ...deps(plainStore), search: twinDeps.search, fetchPage: twinDeps.fetchPage, judge: twinDeps.judge, dryRun: false }).run();
  assert.equal(plainOut.skipped.sameName, 1, "a store without the directory check still skips a second site found in the same run");
  assert.ok(plainStore.rows.some(row => row.venueKey === "club:sucre-old.example"));

  // Part 3c: his lessons. A search that found nothing new 3 times rests, and so does a city once every search of its lane
  // rests; a site that refused us rests 90 days; the owner's Never is never read. Each search run teaches its lesson.
  const FUTURE = "2027-02-01T00:00:00.000Z";
  const lessonBrain = { cities: [{ name: "Paris", country: "France" }, { name: "Lyon", country: "France" }], lanes: { club: { queries: ["techno club {city}", "club night {city}"] } } };
  assert.deepEqual(S.laneQueries(lessonBrain, "club", 9).map(item => [item.query, item.template, item.step]), [["techno club Paris", "techno club {city}", 1], ["club night Paris", "club night {city}", 2], ["techno club Lyon", "techno club {city}", 3], ["club night Lyon", "club night {city}", 4]], "each search carries its template and how far past the cursor it is");
  const lessonPages = { "https://new-a.example/": { body: "<h1>Salle A</h1><p>2026-12-10</p><p>booking@new-a.example</p>" } };
  const lessonStore = ({ searchRest = "", seenExtra = {} } = {}) => {
    const store = makeStore({ brainValue: JSON.parse(JSON.stringify(lessonBrain)) });
    store.used = []; store.cities = []; store.sites = [];
    for (const [host, value] of Object.entries(seenExtra)) store.seenMap.set(host, value);
    store.lessons = async () => ({ searches: { "club#Paris#techno club {city}": { restUntil: FUTURE } }, cities: { "club#Lyon": { restUntil: FUTURE } } });
    store.searchUsed = async use => { store.used.push(use); return { ...use, restUntil: searchRest }; };
    store.cityUsed = async use => { store.cities.push(use); return { ...use, restUntil: use.usedUp ? FUTURE : "" }; };
    store.siteAnswered = async (host, outcome) => { store.sites.push([host, outcome]); return { host, outcome }; };
    return store;
  };
  const lessonSearched = [], lessonFetched = [];
  const lessonDeps = store => ({
    ...deps(store),
    search: { search: async query => { lessonSearched.push(query); if (/fails/.test(query)) throw new Error("down"); return ["https://new-a.example/x", "https://known.example", "https://refuse.example", "https://rest-site.example", "https://never.example"].map(url => ({ url })); } },
    fetchPage: async url => { lessonFetched.push(url); if (/refuse\.example/.test(url)) return { ok: false, reason: "refused" }; const page = lessonPages[url]; return page ? { ok: true, url, body: page.body } : null; },
    judge: async () => ({ code: "OK", sure: true, name: "Salle A", city: "Paris", country: "France", genres: ["techno"] })
  });
  const seenExtra = { "rest-site.example": { code: "", recheckAfter: "", read: false, why: "site-rests" }, "never.example": { code: "", recheckAfter: "", read: false, why: "never" } };
  const taught = lessonStore({ seenExtra });
  const taughtOut = await S.createSigmundFinder({ ...lessonDeps(taught), dryRun: false }).run();
  assert.equal(taughtOut.stopped, "DONE");
  assert.deepEqual(lessonSearched, ["club night Paris"], "a resting search and a resting city are passed over; the next search takes their place");
  assert.equal(taughtOut.lessons.searchesResting, 1);
  assert.equal(taughtOut.lessons.citiesResting, 2, "both of Lyon's searches rest with their city");
  assert.equal(taught.cursors.club, 2, "the cursor moves past the resting search and the one searched");
  assert.ok(!lessonFetched.some(url => /rest-site|never\.example/.test(url)), "a resting site and the owner's Never are not read");
  assert.equal(taughtOut.lessons.sitesResting, 1);
  assert.equal(taughtOut.lessons.ownerSaid, 1);
  assert.deepEqual(taught.sites, [["refuse.example", "refused"]], "a site that refused us is kept as its lesson (it rests 90 days in his memory)");
  assert.equal(taughtOut.lessons.sitesNoted, 1);
  assert.deepEqual(taught.used, [{ lane: "club", city: "Paris", template: "club night {city}", found: 2, kept: 1 }], "the search's lesson: two places new to him (the one already listed, the resting and the owner's are not), one verified and kept");
  assert.equal(taughtOut.lessons.searchesKept, 1);
  assert.deepEqual(taught.cities, [{ lane: "club", city: "Paris", searches: 1, found: 2, usedUp: false }], "Paris still has a search that doesn't rest");
  assert.doesNotThrow(() => memoryTable.guardItem(memoryTable.runLogItem(taughtOut.at, taughtOut)), "the lesson counts pass his memory's guard");
  // The third empty use: the search rests now, and with it Paris for clubs (its other search already rests).
  lessonSearched.length = 0;
  const usedUp = lessonStore({ searchRest: FUTURE, seenExtra });
  const usedUpOut = await S.createSigmundFinder({ ...lessonDeps(usedUp), dryRun: false }).run();
  assert.equal(usedUpOut.lessons.searchesNowResting, 1);
  assert.equal(usedUp.cities[0].usedUp, true, "every search of the lane rests in Paris: the city is used up for clubs");
  assert.equal(usedUpOut.lessons.citiesNowResting, 1);
  // A dry run reads the lessons and passes over what rests, but teaches nothing.
  lessonSearched.length = 0;
  const dryLessons = lessonStore({ seenExtra });
  await S.createSigmundFinder({ ...lessonDeps(dryLessons), dryRun: true }).run();
  assert.deepEqual(lessonSearched, ["club night Paris"]);
  assert.deepEqual([dryLessons.used, dryLessons.cities, dryLessons.sites], [[], [], []], "a dry run writes no lesson");
  // A search that failed teaches nothing (it is not an empty search).
  const failing = lessonStore({ seenExtra });
  failing.brain = async () => ({ cities: [{ name: "Paris", country: "France" }], lanes: { club: { queries: ["fails {city}"] } } });
  const failOut = await S.createSigmundFinder({ ...lessonDeps(failing), dryRun: false }).run();
  assert.equal(failOut.searches, 1);
  assert.deepEqual(failing.used, [], "a failed search is not counted as finding nothing");
  assert.deepEqual(failing.cities, []);
  // A store with no lessons plans as before.
  assert.deepEqual(S.runPlan(lessonBrain, { braveTotal: 60, stationTotal: 0 }).map(item => item.query), S.runPlan(lessonBrain, { braveTotal: 60, stationTotal: 0, rests: null }).map(item => item.query));
  assert.equal(S.runPlan(lessonBrain, { braveTotal: 60, stationTotal: 0 }).length, 4);

  // The night list check (owner 24 Dec 2026: "yes let sigmund check lists at night"): an open list points to sites; each is
  // read on its own website with the four-part desk test, and only a verified desk becomes a row.
  Object.assign(pages, {
    "https://news-a.example/": { body: `<h1>News A</h1><a href="https://news-a.example/contact">Contact us</a>` },
    "https://news-a.example/contact": { body: `<p>Tips: newsroom@news-a.example</p>` },
    "https://news-b.example/": { body: `<p>Write to newsb@gmail.com</p>` },
    "https://news-p.example/": { body: `<p>This domain is for sale. Buy this domain.</p>` }
  });
  const listEntries = [
    { host: "news-a.example", name: "News A", kind: "outlet", region: "Ohio", country: "United States", countryCode: "US", topics: "local news", outletKind: "news site", sourceUrl: "https://lists.example/news" },
    { host: "news-b.example", name: "News B", kind: "outlet", region: "Ohio" },
    { host: "news-p.example", name: "News P", kind: "outlet" },
    { host: "known.example", name: "Known", kind: "outlet" },
    { host: "seen.example", name: "Seen", kind: "outlet" },
    { host: "news-down.example", name: "Down", kind: "outlet" },
    { host: "facebook.com", name: "FB", kind: "outlet" },
    { host: "nameless.example", name: "", kind: "outlet" },
    { host: "hotel2.example", name: "Hotel", kind: "lodging" }
  ];
  const listStore = (entries = listEntries, from = 5, total = 400) => {
    const store = makeStore();
    Object.assign(store, { listFrom: [], asked: 0,
      listEntries: async limit => { store.asked = limit; return { name: "us-local-news", from, total, entries }; },
      saveListFrom: async n => { store.writes.push(["listFrom", n]); store.listFrom.push(n); } });
    return store;
  };
  fetched.length = 0;
  const lStore = listStore();
  const lOut = await S.createSigmundFinder({ ...deps(lStore), search: null, dryRun: false }).run();
  assert.equal(lStore.asked, 150, "at most 150 list sites a run");
  assert.equal(lOut.lists.listed, 9);
  assert.equal(lOut.lists.read, 4, "only the four new, own sites are read");
  for (const host of ["known.example", "seen.example", "facebook.com", "nameless.example", "hotel2.example"]) assert.ok(!fetched.some(url => url.includes(host)), `${host} is not read`);
  assert.deepEqual(lOut.lists.skipped, { bad: 2, platform: 1, dach: 0, seen: 1, known: 1, unread: 1, parked: 1, unfit: 0, unjudged: 0, mxError: 0, taken: 0 });
  assert.deepEqual(lOut.lists.verdicts, { verified: 1, "free-mail": 1 });
  assert.deepEqual(lOut.lists.added, { outlet: 1 });
  const listed = lStore.rows.find(row => row.venueKey === "outlet:news-a.example");
  assert.ok(listed, "the verified site becomes a row");
  assert.equal(lStore.rows.length, 1, "nothing else from the list goes into the directory");
  assert.equal(listed.name, "News A");
  assert.equal(listed.regions, "Ohio");
  assert.equal(listed.countryCode, "US");
  assert.equal(listed.topics, "local news");
  assert.equal(listed.outletStatus, "candidate");
  assert.equal(listed.contactVerdict, "verified");
  assert.equal(listed.contactCheckedBy, "sigmund-list-checker");
  assert.equal(listed.contactFoundOn, "https://news-a.example/contact");
  assert.equal(listed.firstFoundVia, "list:us-local-news");
  assert.equal(listed.sourceUrl, "https://lists.example/news");
  assert.ok(!/@/.test(JSON.stringify(listed)), "a row never carries an address");
  assert.ok(lStore.contacts.some(item => item.key === "outlet:news-a.example" && item.to === "newsroom@news-a.example"), "the desk goes only to the private contacts file");
  assert.deepEqual(lStore.bumps, [["outlet", true]], "one more outlet, verified");
  assert.ok(lStore.looks.some(look => look.host === "news-b.example" && look.via === "list" && look.contactVerdict === "free-mail"), "a site that fails is remembered with its verdict, not added");
  assert.ok(lStore.writes.some(write => write[0] === "seen" && write[1] === "news-p.example" && write[2] === "PARKED"));
  assert.deepEqual(lStore.listFrom, [14], "the next run starts after the slice");
  assert.ok(!JSON.stringify(lOut).includes("@"), "the run log holds counts only");
  assert.equal(lOut.lists.judged, 0, "a news site isn't judged: its desk is enough");
  {
  // Venue lists (26 Dec 2026): a hotel with a working desk address is no club. Those kinds are judged first, and never saved unjudged.
  const newDay = new Date(deps(makeStore()).clock?.() ?? Date.now()).toISOString().slice(0, 10), venue = (host, name, extra = {}) => ({ host, name, kind: "club", country: "France", ...extra });
  const venuePages = Object.fromEntries(["v-club", "v-hotel", "v-german", "v-silent", "v-old"].map(name => [`https://${name}.example/`, { ok: true, url: `https://${name}.example/`, body: `<h1>${name}</h1><p>${name === "v-old" ? "12 March 2019" : newDay} concert</p><p>Booking: booking@${name}.example</p>` }]));
  const venueDeps = (store, more = {}) => ({ ...deps(store), search: null, dryRun: false, fetchPage: async url => venuePages[url] || { ok: false, reason: "down" }, judge: async ({ host, kind }) => { judged.push([host, kind]); return host.startsWith("v-silent") ? null : host.startsWith("v-hotel") ? { code: "OFF_TOPIC", sure: true } : { code: "OK", sure: true, name: "The Cellar", city: "Lyon", country: host.startsWith("v-german") ? "Germany" : "France" }; }, ...more });
  let judged = []; const venues = [venue("v-club.example", "Rock &amp;amp; Roll Cellar"), venue("v-hotel.example", "Grand Hotel"), venue("v-german.example", "Keller", { country: "" }), venue("v-silent.example", "Silent"), venue("v-old.example", "Old Hall")];
  const vStore = listStore(venues, 0, 5), vOut = await S.createSigmundFinder(venueDeps(vStore)).run();
  assert.deepEqual(vStore.rows.map(row => [row.venueKey, row.name]), [["club:v-club.example", "Rock & Roll Cellar"]], "only the club, its name without HTML codes");
  assert.equal(judged.length, 4, "a site with only old dates is refused before the judge"); assert.equal(vOut.lists.judged, 4); assert.deepEqual([vOut.lists.skipped.unfit, vOut.lists.skipped.dach, vOut.lists.skipped.unjudged], [2, 1, 1]);
  assert.ok(!vStore.looks.some(look => look.host === "v-silent.example"), "no answer: read again another night"); assert.ok(vStore.writes.some(write => write[0] === "seen" && write[1] === "v-hotel.example" && write[2] === "OFF_TOPIC"));
  // The day's money is gone: the pass stops at the first club and the next run starts there. The judge switched off: clubs wait, news goes on.
  judged = []; const broke = listStore(venues, 0, 5); broke.dayUsage = async () => ({ brave: 0, usd: 3 }); await S.createSigmundFinder(venueDeps(broke)).run(); assert.deepEqual([broke.rows, judged, broke.listFrom], [[], [], [0]]);
  assert.equal(S.LIST_CAPS.judged * S.COST.listJudge <= 0.1, true, "a run's list judging stays small beside the hunt");
  // Names: the two saved on 25 Dec, as the search results' judge gave them.
  for (const [raw, name] of [["SHOCK-RECORDS &amp;amp; COFFEE", "SHOCK-RECORDS & COFFEE"], ["Ella &amp;amp; Louis", "Ella & Louis"]]) { const nStore = listStore([venue("v-club.example", raw)], 0, 1); await S.createSigmundFinder(venueDeps(nStore)).run(); assert.equal(nStore.rows[0].name, name); }
  }
  {
  // The second look (owner 26 Dec 2026): no date on a club's, promoter's or record shop's home page, so one linked page, or this year and its own address.
  const pad = "Live music, a long bar and a good room in the middle of the old town. ".repeat(3), read = [], asked = [], told = {};
  const site = (host, body, more = {}) => Object.fromEntries([["", body], ...Object.entries(more)].map(([path, html]) => [`https://${host}/${path}`, { ok: true, url: `https://${host}/${path}`, body: html }]));
  const web = { ...site("gigs.example", `<p>${pad}</p><a href="/cart">Cart</a><a href="/privacy">Privacy news</a><a href="/news.php">News</a><a href="gigs.php">Dates</a><p>booking@gigs.example</p>`, { "gigs.php": "<li>Sat 19 Dec The Band</li>" }),
    ...site("shop.example", `<p>${pad} Open Mon to Sat 11 to 19. © 2026</p><p>info@shop.example</p>`), ...site("noaddress.example", `<p>${pad} © 2026</p><p>shop@gmail.com</p>`),
    ...site("stale.example", `<p>${pad} © 2026</p><a href="/news">Actualités</a><p>info@stale.example</p>`, { news: "<p>12 March 2019: we moved</p>" }), ...site("radio.example", `<p>${pad} © 2026</p><a href="/events">Events</a><p>info@radio.example</p>`, { events: "<li>Sat 19 Dec</li>" }),
    ...site("empty.example", "<p>© 2026</p><a href='/events'>Events</a><p>info@empty.example</p>", { events: "<li>Sat 19 Dec</li>" }), ...site("dated.example", `<p>${pad} Sat 19 Dec</p><p>booking@dated.example</p>`), ...site("fair.example", `<p>${pad} Trade fair 2026</p><p>info@fair.example</p>`) };
  const twice = (store, entries, more = {}) => S.createSigmundFinder({ ...deps(store), search: null, dryRun: false, fetchPage: async url => { read.push(url); return web[url] || { ok: false, reason: "down" }; }, judge: async ({ host, text, dateChecked }) => { asked.push(host); told[host] = dateChecked; assert.ok(!text.includes("The Band"), "the judge reads the home page, as before"); return host.startsWith("fair") ? { code: "OFF_TOPIC", sure: true } : { code: "OK", sure: true, name: host, city: host, country: "France" }; }, ...more }).run();
  const names = [["gigs", "club"], ["shop", "record_shop"], ["noaddress", "record_shop"], ["stale", "promoter"], ["empty", "club"], ["fair", "club"]].map(([name, kind]) => ({ host: `${name}.example`, name, kind, country: "France" })), sStore = listStore(names, 0, 6), sOut = await twice(sStore, names);
  assert.deepEqual(sStore.rows.map(row => row.venueKey).sort(), ["club:gigs.example", "record_shop:shop.example"]); assert.deepEqual([...asked].sort(), ["fair.example", "gigs.example", "shop.example"]);
  assert.deepEqual(sOut.noDate, { looked: 6, byLink: { passed: 1, ok: 1 }, byYear: { passed: 2, ok: 1 } });
  const kept = Object.fromEntries(sStore.writes.filter(write => write[0] === "seen").map(write => [write[1], write[2]])); assert.deepEqual([kept["noaddress.example"], kept["stale.example"], kept["empty.example"], kept["fair.example"]], ["NO_DATE", "STALE", "NO_DATE", "OFF_TOPIC"]);
  assert.ok(read.includes("https://gigs.example/gigs.php") && !read.some(url => /cart|privacy|news\.php|empty\.example\/events/.test(url)), "one linked page, the programme before the news");
  // The hunt does the same; a radio station keeps the old rule.
  const hunt = (host, kind) => { const store = makeStore(); return twice(store, [], { search: { search: async () => [{ url: `https://${host}/` }] } }).then(out => ({ out, store, kind })); };
  assert.equal(S.SECOND_LOOK_KINDS.includes("radio") || S.SECOND_LOOK_KINDS.includes("outlet"), false); const hunted = await hunt("gigs.example"); assert.equal(hunted.out.codes.OK, 1); assert.deepEqual(hunted.out.noDate.byLink, { passed: 1, ok: 1 });
  await hunt("dated.example"); assert.deepEqual([told["gigs.example"], told["shop.example"], told["dated.example"]], [true, true, undefined], "the judge is told the activity was checked only after a second look");
  // January: last year's still counts; March: it doesn't. A Spanish poster page isn't a shopping cart.
  const look = (nowMs, year) => S.secondLook({ page: { url: "https://shop.example/", body: `<p>${pad} ${year}</p><p>info@shop.example</p>` }, host: "shop.example", nowMs, fetchPage: async () => null, take: () => true }).then(out => out.code);
  assert.deepEqual([await look(Date.UTC(2027, 0, 5), 2026), await look(Date.UTC(2027, 2, 5), 2026), await look(Date.UTC(2027, 2, 5), 2027)], ["", "NO_DATE", ""]);
  const pick = links => S.datedPage(links.map(([href, label]) => `<a href="${href}">${label}</a>`).join(""), "https://c.example/", "c.example").replace("https://c.example", "");
  assert.equal(pick([["/cartelera", "Conciertos"]]), "/cartelera"); assert.equal(pick([["/newsletter", "News"], ["https://other.example/events", "Events"], ["/programm.pdf", "Programm"], ["#events", "Events"]]), ""); assert.equal(pick([["/a/b/events", "x"], ["/aktuelles", "Aktuelles"], ["/spielplan", "Spielplan"]]), "/spielplan");
  }
  // The end of the list: the next run starts over.
  const lEnd = listStore(listEntries.slice(0, 2), 398, 400);
  await S.createSigmundFinder({ ...deps(lEnd), search: null, dryRun: false }).run();
  assert.deepEqual(lEnd.listFrom, [0]);
  // A dry run reads and counts, and writes nothing.
  const lDry = listStore();
  const lDryOut = await S.createSigmundFinder({ ...deps(lDry), search: null }).run();
  assert.deepEqual(lDryOut.lists.added, { outlet: 1 });
  assert.deepEqual(lDry.writes, []);
  // No list, no list pass.
  const noList = listStore();
  noList.listEntries = async () => null;
  const noListOut = await S.createSigmundFinder({ ...deps(noList), search: null, dryRun: false }).run();
  assert.equal(noListOut.lists.listed, 0);
  assert.deepEqual(noList.listFrom, []);

  // The module never sends: no SES, no SMTP, no mail client.
  const source = fs.readFileSync("infrastructure/auth-api/sigmund-finder.mjs", "utf8");
  assert.ok(!/client-ses|SendEmail|SendRawEmail|nodemailer|smtp/i.test(source), "the finder has no way to send");
  assert.ok(!/console\.log/.test(source), "nothing is printed; the run log holds counts only");

  console.log("test-sigmund-finder: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
