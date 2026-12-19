"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// The finder runs the owner's tasks from Admin → Sigmund (docs/sigmund-training/finder.md Part 4; owner 13 Dec: "i should
// be able top prompt sigmund "go gather assets" and it goes and get whats in the asset row in the admin ops", "and
// sigmund should know how to verify the asset and how to insert the asset ointo the dbase"). Offline, with fakes:
// a task's searches, its share of a run, the own-site judge and the four-part test on what it finds, the rows it adds
// (addedBy, an outlet as a candidate, no address), the asset counters, check and links tasks, done and used up, the
// owner's pause or cancel kept, a dry run that changes no task, and the last run on Admin.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
  const T = await import("./infrastructure/auth-api/sigmund-tasks.mjs");
  const NOW = Date.parse("2026-12-13T03:00:00Z");
  const ADDRESS = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;

  // One set of words for both sides: the Admin box and the finder agree on the record, the kinds and the shares.
  assert.equal(T.TASKS_ID, "sigmund#tasks");
  assert.equal(L.SETTINGS_ID, T.SETTINGS_ID, "the switch and the last run live in one record");
  assert.equal(L.DAY_PREFIX, T.DAY_PREFIX, "today's spend is read where the finder writes it");
  assert.deepEqual(S.DAY_CAPS, T.DAY_CAPS, "Admin shows the finder's own day caps");
  assert.deepEqual([...T.TASK_KINDS].sort(), [...S.VERIFY_KINDS].sort(), "every kind on the card can be searched and checked");
  for (const kind of T.TASK_KINDS) assert.ok(S.KIND_LANE[kind], `${kind} has a lane`);
  assert.equal(S.KIND_LANE.promoter, "crew", "promoters are searched in the crew lane");
  assert.equal(T.TASK_RUN.searches * 2, S.RUN_CAPS.brave, "tasks take up to half a run's searches (30 of 60)");
  assert.ok(T.TASK_RUN.verify <= S.RUN_CAPS.verify && T.TASK_RUN.links <= S.RUN_CAPS.links);
  assert.equal(T.PRICE.search, S.COST.brave, "the card's price is the finder's own cost per search");
  assert.equal(T.PRICE.call, S.COST.haiku);

  // A task's searches: the brain's templates for its kinds, with its places and genres, each template round over every
  // place and kind before the next, never more than the card was priced at.
  const brain = {
    cities: [{ name: "Berlin", country: "Germany", cc: "DE" }, { name: "Paris", country: "France", cc: "FR" }, { name: "Lisbon", country: "Portugal", cc: "PT" }, { name: "Milan", country: "Italy", cc: "IT" }],
    lanes: {
      club: { queries: ["techno club {city}", "club night {city}", "underground club {city}", "fourth {city}", "{genre} rave {city}"] },
      outlet: { queries: ["music magazine {city}", "music blog {city}"] },
      radio: { queries: ["community radio {city}"] },
      record_shop: { queries: ["record shop {city}"] },
      crew: { queries: ["techno collective {city}"] }
    }
  };
  const card = raw => T.normalizeCard(raw);
  const lisbonPorto = S.taskQueries(brain, card({ job: "find", kinds: ["club"], places: ["Lisbon", "Porto"], count: 20 }));
  assert.deepEqual(lisbonPorto.map(item => item.query), ["techno club Lisbon", "techno club Porto", "club night Lisbon", "club night Porto", "underground club Lisbon", "underground club Porto"], "3 searches a place and kind, round by round");
  assert.equal(lisbonPorto.length, T.taskCost(card({ job: "find", kinds: ["club"], places: ["Lisbon", "Porto"], count: 20 })).searches, "exactly what the card was priced at");
  assert.deepEqual(lisbonPorto[0], { lane: "club", query: "techno club Lisbon", city: "Lisbon", country: "Portugal", where: "Lisbon", held: false }, "a town the brain knows comes with its country");
  assert.deepEqual(lisbonPorto[1], { lane: "club", query: "techno club Porto", city: "", country: "", where: "Porto", held: false }, "a place the brain doesn't know is a hint, never saved as a town or a country");
  const genred = S.taskQueries(brain, card({ job: "find", kinds: ["club", "record_shop"], places: ["Lisbon"], genres: ["house"], count: 10 }));
  assert.deepEqual(genred.map(item => item.query), ["house rave Lisbon", "house record shop Lisbon", "house club Lisbon", "house vinyl store Lisbon", "house club night Lisbon", "house records Lisbon"], "the brain's {genre} template first, then the genre words, 3 a place and kind");
  const gather = card({ job: "find", kinds: [], places: [], genres: [], count: 50 });
  const everywhere = S.taskQueries(brain, gather);
  assert.equal(everywhere.length, 32, "go gather assets: every template round (up to 3 a lane) over the brain's 4 towns and every kind: 8 a town, fewer than the 50 priced");
  assert.deepEqual(everywhere.slice(0, 5).map(item => [item.lane, item.where]), [["club", "Berlin"], ["outlet", "Berlin"], ["radio", "Berlin"], ["record_shop", "Berlin"], ["crew", "Berlin"]], "everywhere follows the lanes in the brain's town order, Berlin and Paris first");
  assert.ok(everywhere.filter(item => item.where === "Berlin").every(item => item.held), "Berlin: found places are held");
  assert.ok(everywhere.filter(item => item.where !== "Berlin").every(item => !item.held));
  // A card stored with places ["everywhere"] (17 Dec) runs as everywhere: the brain's towns, never "music magazine everywhere".
  const stored = S.taskQueries(brain, card({ job: "find", kinds: ["outlet"], places: ["everywhere"], genres: [], count: 5 }));
  assert.deepEqual(stored.map(item => item.query), ["music magazine Berlin", "music magazine Paris", "music magazine Lisbon", "music magazine Milan", "music blog Berlin"], "5 searches over the brain's towns, as priced");
  assert.ok(stored.every(item => !/everywhere/i.test(item.query)));
  assert.equal(S.openTasks([{ id: "aaaaaaaaaaaa", at: "2026-12-17T21:09:30.009Z", status: "waiting", card: { job: "find", kinds: ["outlet"], places: ["everywhere"], genres: [], count: 5 } }])[0].card.places.length, 0, "the finder reads a stored card the same way");
  const bigBrain = { cities: Array.from({ length: 300 }, (_, i) => ({ name: `Town${i}`, country: "Spain" })), lanes: brain.lanes };
  assert.equal(S.taskQueries(bigBrain, gather).length, 50, "never more searches than the card was priced at");
  assert.equal(S.taskQueries(bigBrain, card({ job: "find", kinds: T.TASK_KINDS, places: Array.from({ length: 20 }, (_, i) => `Town${i}`), genres: ["a", "b", "c", "d", "e"], count: 500 })).length <= T.TASK_LIMITS.searches, true);
  for (const place of ["Vienna", "Wien", "Zürich", "zurich", "Austria", "Liechtenstein", "München"]) assert.ok(S.taskQueries(brain, card({ job: "find", kinds: ["club"], places: [place] }))[0].held, `${place}: held`);
  for (const place of ["Lisbon", "Bernalda", "Paris"]) assert.ok(!S.taskQueries(brain, card({ job: "find", kinds: ["club"], places: [place] }))[0].held, `${place}: not held`);
  assert.deepEqual(S.taskQueries({ cities: brain.cities, lanes: {} }, card({ job: "find", kinds: ["club"], places: ["Lisbon"] })), [], "no templates, no searches");

  // Which directory rows are in a task's places.
  assert.ok(S.matchesPlace({ country: "Ireland" }, ["ireland"]));
  assert.ok(S.matchesPlace({ locality: "Mexico City" }, ["Mexico City"]));
  assert.ok(S.matchesPlace({ locality: "Zürich" }, ["Zurich"]), "accents don't matter");
  assert.ok(S.matchesPlace({ regions: ["Germany · Berlin"] }, ["Berlin"]));
  assert.ok(!S.matchesPlace({ locality: "Cork", country: "Ireland" }, ["Dublin"]));
  assert.ok(S.matchesPlace({ locality: "Cork" }, []), "no places: everywhere");

  // The open tasks a run takes: waiting or running, oldest first; paused, finished and odd records are left alone.
  const task = (id, extra = {}) => ({ id, at: "2026-12-13T01:00:00.000Z", updatedAt: "2026-12-13T01:00:00.000Z", text: "", card: card({ job: "find", kinds: ["club"], places: ["Lisbon"], count: 2 }), cost: {}, status: "waiting", counts: { searched: 0, read: 0, kept: 0, verified: 0, held: 0, skipped: 0 }, emptyRuns: 0, ...extra });
  const open = S.openTasks([task("bbbbbbbbbbbb", { at: "2026-12-13T02:00:00.000Z" }), task("aaaaaaaaaaaa"), task("cccccccccccc", { status: "paused" }), task("dddddddddddd", { status: "done" }), task("not-an-id"), null]);
  assert.deepEqual(open.map(item => item.id), ["aaaaaaaaaaaa", "bbbbbbbbbbbb"]);
  assert.equal(open[0].rule, "", "no rule broken");
  assert.equal(S.openTasks([task("eeeeeeeeeeee", { card: { job: "find", kinds: ["club"], places: ["indie bible"] } })])[0].rule, "list", "a card that breaks a rule is caught again at run time");

  // A task after a run.
  const run = (extra = {}) => ({ turn: true, rule: null, exhausted: false, progress: { query: 3, from: "" }, tally: { searched: 3, read: 5, kept: 1, verified: 1, held: 0, skipped: 4 }, ...extra });
  assert.equal(S.taskAfterRun(task("aaaaaaaaaaaa"), run()).status, "running");
  assert.equal(S.taskAfterRun(task("aaaaaaaaaaaa"), run({ tally: { kept: 2 } })).status, "done", "done when it has kept the number asked");
  assert.equal(S.taskAfterRun(task("aaaaaaaaaaaa"), run({ exhausted: true })).status, "used_up", "used up when nothing is left to search");
  assert.equal(S.taskAfterRun(task("aaaaaaaaaaaa", { emptyRuns: 2 }), run({ tally: { searched: 3 } })).status, "used_up", "used up after 3 runs in a row that kept nothing");
  assert.equal(S.taskAfterRun(task("aaaaaaaaaaaa", { emptyRuns: 2 }), run()).emptyRuns, 0, "a run that kept something starts the count again");
  assert.equal(S.taskAfterRun(task("aaaaaaaaaaaa"), run({ turn: false })).status, "waiting", "a task the run never reached stays as it was");
  assert.equal(S.taskAfterRun(task("aaaaaaaaaaaa"), run({ rule: "list" })).status, "stopped");
  assert.deepEqual(S.taskAfterRun(task("aaaaaaaaaaaa", { counts: { searched: 3, read: 1, kept: 0, verified: 0, held: 1, skipped: 2 } }), run()).counts, { searched: 6, read: 6, kept: 1, verified: 1, held: 1, skipped: 6 });
  const merged = S.mergeTaskUpdates([task("aaaaaaaaaaaa", { status: "paused" }), task("bbbbbbbbbbbb", { status: "cancelled" }), task("cccccccccccc"), task("dddddddddddd")], [{ id: "aaaaaaaaaaaa", ...run({ tally: { kept: 2 } }) }, { id: "bbbbbbbbbbbb", ...run() }, { id: "cccccccccccc", ...run() }], "2026-12-13T03:10:00.000Z");
  assert.equal(merged[0].status, "paused", "the owner paused it during the run: it stays paused");
  assert.equal(merged[0].counts.kept, 2, "and still keeps what the run found");
  assert.equal(merged[1].status, "cancelled", "a cancel stays a cancel");
  assert.equal(merged[2].status, "running");
  assert.equal(merged[2].updatedAt, "2026-12-13T03:10:00.000Z");
  assert.deepEqual(merged[3], task("dddddddddddd"), "a task the run didn't touch is left exactly as it was");

  // Whole runs, with fakes.
  const fresh = "<p>Next: 11 Dec 2026</p>";
  const pages = {
    "https://lux.example/": `<h1>Lux</h1>${fresh}<a href="https://lux.example/contact">Contact</a><a href="https://crew-x.example/">Crew X</a>`,
    "https://lux.example/contact": `<p>Booking: <a href="mailto:booking@lux.example">booking@lux.example</a></p>`,
    "https://gare.example/": `<h1>Gare</h1>${fresh}<p>booking@gare.example</p>`,
    "https://third.example/": `<h1>Third</h1>${fresh}<p>booking@third.example</p>`,
    "https://old.example/": "<p>2019-05-01</p>",
    "https://mag-pt.example/": `<h1>Mag</h1>${fresh}<p>editor@mag-pt.example</p>`,
    "https://wien-club.example/": `<h1>Wien Club</h1>${fresh}<p>booking@wien-club.example</p>`,
    "https://crew-x.example/": `<h1>Crew X</h1>${fresh}<p>booking@crew-x.example</p>`,
    "https://radio-cork.example/": `<h1>Radio Cork</h1>${fresh}<p>studio@radio-cork.example</p>`,
    "https://radio-dub.example/": `<h1>Radio Dub</h1>${fresh}<p>studio@radio-dub.example</p>`,
    "https://mexclub.example/": `<h1>Mex Club</h1>${fresh}<a href="https://crew-m.example/">Crew M</a><a href="https://instagram.com/mex">ig</a>`,
    "https://crew-m.example/": `<h1>Crew M</h1>${fresh}<p>booking@crew-m.example</p>`
  };
  const results = query => /club Lisbon/.test(query) ? ["https://lux.example/", "https://gare.example/", "https://third.example/", "https://old.example/"]
    : /magazine Lisbon/.test(query) ? ["https://mag-pt.example/"]
    : /club Vienna/.test(query) ? ["https://wien-club.example/"] : [];
  const makeStore = ({ tasks = [], enabled = true, brainValue = brain, rows = [], unchecked = [] } = {}) => {
    const store = {
      version: 3, list: JSON.parse(JSON.stringify(tasks)), saved: [], contacts: [], bumps: [], verdicts: [], runs: [], lastRuns: [], taskRowCalls: [], uncheckedCalls: [], seenMap: new Map(),
      enabled: async () => enabled, brain: async () => brainValue, dayUsage: async () => ({ brave: 0, usd: 0 }), addDayUsage: async () => {},
      seen: async host => store.seenMap.get(host) || null, markSeen: async (host, code, recheckAfter, look = {}) => { store.seenMap.set(host, { code, recheckAfter, verdict: look.contactVerdict || "" }); },
      exists: async host => host === "known.example",
      saveRow: async row => { store.saved.push(row); return true; },
      saveContact: async (key, contact) => { store.contacts.push({ key, ...contact }); },
      bump: async (kind, verified) => { store.bumps.push([kind, verified]); },
      bumpVerified: async kind => { store.bumps.push([kind, "verified-only"]); },
      saveCursor: async () => {}, writeRun: async (id, report) => { store.runs.push(report); },
      saveVerdict: async (key, fields) => { store.verdicts.push([key, fields.contactVerdict]); return true; },
      saveVerifyFrom: async () => {},
      unchecked: async limit => { store.uncheckedCalls.push(limit); return { rows: unchecked.slice(0, limit), next: "" }; },
      taskRows: async (limit, options) => {
        store.taskRowCalls.push({ limit, ...options });
        const matching = rows.filter(row => (!options.unchecked || !row.checked) && options.kinds.includes(row.kind) && S.matchesPlace(row, options.places));
        const start = options.from ? matching.findIndex(row => row.venueKey === options.from) + 1 : 0;
        const slice = matching.slice(start, start + limit);
        return { rows: slice, next: start + limit < matching.length ? slice.at(-1).venueKey : "" };
      },
      tasks: async () => ({ version: store.version, tasks: JSON.parse(JSON.stringify(store.list)) }),
      saveTasks: async apply => { store.list = apply(JSON.parse(JSON.stringify(store.list))); store.version += 1; return true; },
      saveLastRun: async summary => { store.lastRuns.push(summary); }
    };
    return store;
  };
  const searched = [];
  const deps = store => ({
    search: { search: async query => { searched.push(query); return results(query).map(url => ({ url })); } },
    fetchPage: async url => (url in pages ? { ok: true, url, body: pages[url] } : null),
    judge: async ({ host }) => ({
      code: "OK", sure: true, kind: /^crew/.test(host) ? "crew" : "", genres: ["techno"],
      name: { "lux.example": "Lux", "gare.example": "Gare", "third.example": "Third", "mag-pt.example": "Mag PT", "wien-club.example": "Wien Club", "crew-x.example": "Crew X", "crew-m.example": "Crew M" }[host] || "Place",
      city: "", country: host === "wien-club.example" ? "" : ""
    }),
    mx: async () => "ok", suppressed: async () => new Set(), store, clock: () => NOW
  });

  // A find task, live: its searches come first, what it finds is judged on its own site, checked, saved and counted.
  const lisbon = task("aaaaaaaaaaaa", { card: card({ job: "find", kinds: ["club", "outlet"], places: ["Lisbon"], count: 3 }) });
  const live = makeStore({ tasks: [lisbon] });
  searched.length = 0;
  const report = await S.createSigmundFinder({ ...deps(live), dryRun: false }).run();
  assert.equal(report.stopped, "DONE");
  assert.equal(searched[0], "techno club Lisbon", "the owner's task goes before the regular lanes");
  assert.deepEqual(live.saved.filter(row => row.foundForTask === "aaaaaaaaaaaa").map(row => row.venueKey), ["club:lux.example", "club:gare.example", "club:third.example"], "three kept, then the task stops searching");
  const lux = live.saved.find(row => row.venueKey === "club:lux.example");
  assert.equal(lux.addedBy, "sigmund", "every row says who added it");
  assert.equal(lux.contactVerdict, "verified", "the desk on the site's own contact page passed the four-part test");
  assert.equal(lux.contactFoundOn, "https://lux.example/contact");
  assert.equal(lux.country, "Portugal", "the task's town is one the brain knows");
  assert.equal(lux.sourceName, "Sigmund, from the place's own website");
  assert.ok(!("outletStatus" in lux), "only outlets are Signal candidates");
  for (const row of live.saved) assert.ok(!ADDRESS.test(JSON.stringify(row)), `no address on the row ${row.venueKey}`);
  assert.ok(live.contacts.some(contact => contact.key === "club:lux.example"), "the verified desk goes only to the private contact store");
  assert.ok(live.bumps.some(([kind, verified]) => kind === "club" && verified === true), "Our assets: the total and the verified count move");
  assert.equal(live.list[0].status, "done");
  assert.deepEqual(live.list[0].counts, { searched: 1, read: 4, kept: 3, verified: 3, held: 0, skipped: 0 }, "Lux's contact page is a page read too");
  assert.deepEqual(live.list[0].progress, { query: 1, from: "" });
  assert.equal(live.list[0].updatedAt, "2026-12-13T03:00:00.000Z");
  assert.deepEqual(report.tasks, [{ id: "aaaaaaaaaaaa", job: "find", status: "done", searched: 1, read: 4, kept: 3, verified: 3, held: 0, skipped: 0 }]);
  assert.ok(searched.length <= S.RUN_CAPS.brave, "the task's search counts in the run's 60");
  assert.equal(live.lastRuns.length, 1);
  assert.deepEqual(Object.keys(live.lastRuns[0]).sort(), ["at", "dryRun", "found", "held", "saved", "searches", "stopped", "tasks", "usd", "verified"]);
  assert.equal(live.lastRuns[0].saved, live.saved.length);
  assert.equal(live.lastRuns[0].tasks, 1);
  assert.ok(!ADDRESS.test(JSON.stringify(live.runs[0])) && !ADDRESS.test(JSON.stringify(live.lastRuns[0])), "the run log and the last run hold counts only");
  // A link from a full task's place is an ordinary pointer; crews are saved as promoters.
  const crewRow = live.saved.find(row => row.venueKey === "promoter:crew-x.example");
  assert.ok(crewRow, "the crew Lux links to was read and saved");
  assert.equal(crewRow.firstFoundVia, "link:lux.example");
  assert.ok(!("foundForTask" in crewRow), "the task was already full");

  // Outlets start as candidates for The Signal.
  const outlets = makeStore({ tasks: [task("aaaaaaaaaaaa", { card: card({ job: "find", kinds: ["outlet"], places: ["Lisbon"], count: 5 }) })] });
  await S.createSigmundFinder({ ...deps(outlets), dryRun: false }).run();
  const mag = outlets.saved.find(row => row.venueKey === "outlet:mag-pt.example");
  assert.equal(mag.outletStatus, "candidate");
  assert.equal(mag.addedBy, "sigmund");

  // Vienna (not in the brain): the club goes into the directory with no address (owner 19 Dec: "Hunt DACH clubs"), the
  // address never read, nothing in the contact store.
  const vienna = makeStore({ tasks: [task("aaaaaaaaaaaa", { card: card({ job: "find", kinds: ["club"], places: ["Vienna"], count: 5 }) })] });
  await S.createSigmundFinder({ ...deps(vienna), dryRun: false }).run();
  const wien = vienna.saved.find(row => row.venueKey === "club:wien-club.example");
  assert.equal(wien?.contactVerdict, "dach-held", "an Austrian club goes in, held from mail");
  assert.equal(vienna.seenMap.get("wien-club.example").verdict, "dach-held");
  assert.ok(!vienna.contacts.some(contact => contact.key === "club:wien-club.example"), "nothing from Austria goes into the contact store");
  assert.equal(vienna.list[0].counts.kept, 1);

  // Half the run's searches at most: two tasks, oldest first; the regular lanes get what is left.
  const many = Array.from({ length: 40 }, (_, i) => `Nowhere${i}`);
  const older = task("aaaaaaaaaaaa", { card: card({ job: "find", kinds: ["club"], places: many.slice(0, 7), count: 50 }) });
  const newer = task("bbbbbbbbbbbb", { at: "2026-12-13T02:00:00.000Z", card: card({ job: "find", kinds: ["club"], places: many.slice(7, 27), genres: ["acid", "dub"], count: 50 }) }); // 120 searches
  const shared = makeStore({ tasks: [newer, older] });
  searched.length = 0;
  const sharedReport = await S.createSigmundFinder({ ...deps(shared), dryRun: false }).run();
  const byTask = Object.fromEntries(shared.list.map(item => [item.id, item.counts.searched]));
  assert.deepEqual(byTask, { bbbbbbbbbbbb: 9, aaaaaaaaaaaa: 21 }, "the older task's 21 searches first, the newer one gets the rest of the 30");
  assert.equal(sharedReport.searches, 30 + S.runPlan(brain, { braveTotal: 30, stationTotal: 0 }).length, "the regular lanes take the other 30 (as many as this small brain has)");
  assert.ok(!searched.some(query => /\{genre\}/.test(query)), "a {genre} template is never searched as it is");
  assert.ok(searched.slice(0, 30).every(query => /Nowhere/.test(query)) && !searched.slice(30).some(query => /Nowhere/.test(query)));
  assert.equal(shared.list.find(item => item.id === "aaaaaaaaaaaa").status, "used_up", "every search done, nothing found");
  assert.equal(shared.list.find(item => item.id === "bbbbbbbbbbbb").status, "running");
  assert.equal(shared.list.find(item => item.id === "bbbbbbbbbbbb").progress.query, 9, "the next run goes on from here");
  assert.equal(shared.list.find(item => item.id === "bbbbbbbbbbbb").emptyRuns, 1);
  for (let i = 0; i < 2; i += 1) await S.createSigmundFinder({ ...deps(shared), dryRun: false }).run();
  assert.equal(shared.list.find(item => item.id === "bbbbbbbbbbbb").status, "used_up", "3 runs in a row with nothing new: used up");
  assert.equal(shared.list.find(item => item.id === "bbbbbbbbbbbb").counts.searched, 69, "9, then 30, then 30: searches were left, but nothing new turned up");

  // A check task: the verify pass on the rows that match its kinds and places, a verdict only where there is none;
  // the regular pass doesn't read the same rows again.
  const radioRows = [
    { venueKey: "radio:radio-cork.example", kind: "radio", website: "https://radio-cork.example/", locality: "Cork", country: "Ireland", regions: [] },
    { venueKey: "radio:radio-paris.example", kind: "radio", website: "https://radio-paris.example/", locality: "Paris", country: "France", regions: [] },
    { venueKey: "club:club-dub.example", kind: "club", website: "https://club-dub.example/", locality: "Dublin", country: "Ireland", regions: [] },
    { venueKey: "radio:radio-dub.example", kind: "radio", website: "https://radio-dub.example/", locality: "Dublin", country: "Ireland", regions: [] }
  ];
  const check = makeStore({ tasks: [task("cccccccccccc", { card: card({ job: "check", kinds: ["radio"], places: ["Ireland"], count: 5 }) })], rows: radioRows, unchecked: radioRows });
  await S.createSigmundFinder({ ...deps(check), dryRun: false }).run();
  assert.deepEqual(check.taskRowCalls[0], { limit: 5, from: "", kinds: ["radio"], places: ["Ireland"], unchecked: true }, "its kinds, its places, only rows nobody has checked");
  assert.deepEqual(check.verdicts.filter(([key]) => /radio-(cork|dub)/.test(key)), [["radio:radio-cork.example", "verified"], ["radio:radio-dub.example", "verified"]]);
  assert.equal(check.verdicts.filter(([key]) => key === "radio:radio-cork.example").length, 1, "one verdict a row: the regular pass passes over it");
  assert.deepEqual({ ...check.list[0].counts, read: 0 }, { searched: 0, read: 0, kept: 2, verified: 2, held: 0, skipped: 0 });
  assert.ok(check.list[0].counts.read >= 2, "each row's own pages read count");
  assert.equal(check.list[0].status, "used_up", "every matching row checked before 5: nothing left to check");
  assert.equal(check.uncheckedCalls[0], S.RUN_CAPS.verify - 2, "the regular pass gets what the task left of the verify cap");
  assert.ok(check.bumps.some(([kind, how]) => kind === "radio" && how === "verified-only"), "a row already counted: only the verified count moves");
  const capped = makeStore({ tasks: [task("cccccccccccc", { card: card({ job: "check", kinds: ["radio", "club"], places: [], count: 500 }) })], rows: Array.from({ length: 60 }, (_, i) => ({ venueKey: `radio:r${i}.example`, kind: "radio", website: `https://r${i}.example/`, locality: "", country: "", regions: [] })) });
  await S.createSigmundFinder({ ...deps(capped), dryRun: false }).run();
  assert.equal(capped.taskRowCalls[0].limit, T.TASK_RUN.verify, "a check task reads at most 20 rows a run");
  assert.equal(capped.list[0].progress.from, "radio:r19.example", "the next run goes on after the last row read");
  assert.equal(capped.list[0].status, "running");

  // A links task: the places it names, their own pages' links, each read and judged on its own site.
  const mexRows = [{ venueKey: "club:mexclub.example", kind: "club", website: "https://mexclub.example/", locality: "Mexico City", country: "Mexico", regions: [] }];
  const links = makeStore({ tasks: [task("dddddddddddd", { card: card({ job: "links", kinds: ["club"], places: ["Mexico City"], count: 30 }) })], rows: mexRows });
  await S.createSigmundFinder({ ...deps(links), dryRun: false }).run();
  assert.deepEqual(links.taskRowCalls[0], { limit: T.TASK_RUN.links, from: "", kinds: ["club"], places: ["Mexico City"], unchecked: false });
  const crewM = links.saved.find(row => row.venueKey === "promoter:crew-m.example");
  assert.ok(crewM, "the crew the club links to is read on its own site and saved");
  assert.equal(crewM.foundForTask, "dddddddddddd");
  assert.equal(crewM.firstFoundVia, "link:mexclub.example");
  assert.equal(crewM.locality, "", "the linking club's town is never saved on the linked place");
  assert.equal(links.list[0].counts.kept, 1);
  assert.ok(!links.saved.some(row => /instagram/.test(row.venueKey)), "a platform link is never a place");

  // A dry run changes no task and writes no row, but the run log and Admin show what it would have done.
  const dry = makeStore({ tasks: [lisbon] });
  const dryReport = await S.createSigmundFinder({ ...deps(dry), dryRun: true }).run();
  assert.deepEqual(dry.saved, []);
  assert.equal(dry.version, 3, "no task written");
  assert.equal(dry.list[0].status, "waiting");
  assert.equal(dryReport.tasks[0].kept, 3);
  assert.equal(dry.lastRuns[0].dryRun, true);

  // Paused tasks wait; a card that now breaks a rule is stopped without a search; a switched-off finder shows its last
  // real run; a run with no brain says so.
  const paused = makeStore({ tasks: [task("aaaaaaaaaaaa", { status: "paused" }), task("ffffffffffff", { card: { job: "find", kinds: ["club"], places: ["duotrope"] } })] });
  searched.length = 0;
  await S.createSigmundFinder({ ...deps(paused), dryRun: false }).run();
  assert.ok(!searched.some(query => /duotrope/i.test(query)), "a listing site is never searched for");
  assert.equal(paused.list[0].counts.searched, 0, "a paused task takes no searches");
  assert.equal(paused.list[0].status, "paused");
  assert.equal(paused.list[1].status, "stopped");
  const off = makeStore({ tasks: [lisbon], enabled: false });
  await S.createSigmundFinder({ ...deps(off), dryRun: false }).run();
  assert.deepEqual(off.lastRuns, []);
  assert.equal(off.list[0].status, "waiting");
  const noBrain = makeStore({ brainValue: null });
  await S.createSigmundFinder({ ...deps(noBrain), dryRun: false }).run();
  assert.equal(noBrain.lastRuns[0].stopped, "NO_BRAIN");

  // The owner cancels while the run goes on: his cancel stays.
  const raced = makeStore({ tasks: [lisbon] });
  raced.saveTasks = async apply => { const now = JSON.parse(JSON.stringify(raced.list)); now[0].status = "cancelled"; raced.list = apply(now); return true; };
  await S.createSigmundFinder({ ...deps(raced), dryRun: false }).run();
  assert.equal(raced.list[0].status, "cancelled");
  assert.equal(raced.list[0].counts.kept, 3);

  // The store: the tasks record, its version check, the task rows' scan, the last run.
  const sent = [];
  let clashes = 0;
  const items = { "sigmund#tasks": { sessionId: { S: "sigmund#tasks" }, tasks: { S: JSON.stringify([lisbon]) }, version: { N: "7" } } };
  const db = { send: async command => {
    sent.push(command);
    const input = command.input;
    if (command.name === "GetItemCommand") return { Item: items[input.Key.sessionId.S] };
    if (command.name === "PutItemCommand" && input.Item.sessionId?.S === "sigmund#tasks") {
      if (clashes > 0) { clashes -= 1; items["sigmund#tasks"].version = { N: String(Number(items["sigmund#tasks"].version.N) + 1) }; const e = new Error("clash"); e.name = "ConditionalCheckFailedException"; throw e; }
      items["sigmund#tasks"] = input.Item;
      return {};
    }
    if (command.name === "ScanCommand") return { Items: [
      { venueKey: { S: "radio:a.example" }, kind: { S: "radio" }, website: { S: "https://a.example/" }, locality: { S: "Cork" }, country: { S: "Ireland" } },
      { venueKey: { S: "radio:b.example" }, kind: { S: "radio" }, website: { S: "https://b.example/" }, locality: { S: "Lyon" }, country: { S: "France" } },
      { venueKey: { S: "meta-x" }, website: { S: "https://x.example/" } }
    ] };
    return {};
  } };
  const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "UpdateItemCommand", "BatchGetItemCommand", "ScanCommand", "GetObjectCommand", "PutObjectCommand"].map(name => [name, class { constructor(input) { this.name = name; this.input = input; } }]));
  const store = L.createFinderStore({ db, s3: { send: async () => ({}) }, commands, tables: { ops: "OPS", directory: "DIR" }, buckets: { brain: "B", contacts: "C" }, clock: () => NOW });
  const read = await store.tasks();
  assert.equal(read.version, 7);
  assert.equal(read.tasks[0].id, "aaaaaaaaaaaa");
  assert.equal(sent[0].input.ConsistentRead, true, "the tasks are read as they are now");
  clashes = 1;
  assert.equal(await store.saveTasks(list => list.map(item => ({ ...item, status: "running" }))), true, "an owner's change in between: read again, then kept");
  const put = sent.filter(command => command.name === "PutItemCommand").at(-1);
  assert.equal(put.input.TableName, "OPS");
  assert.equal(put.input.ConditionExpression, "version = :v");
  assert.equal(put.input.ExpressionAttributeValues[":v"].N, "8", "written over the version just read");
  assert.equal(put.input.Item.version.N, "9");
  assert.equal(put.input.Item.type.S, "sigmund_tasks");
  assert.equal(JSON.parse(put.input.Item.tasks.S)[0].status, "running");
  clashes = 5;
  assert.equal(await store.saveTasks(list => list), false, "three clashes in a row: left for the next run");
  clashes = 0;
  const none = L.createFinderStore({ db: { send: async () => ({}) }, s3: { send: async () => ({}) }, commands, tables: { ops: "OPS", directory: "DIR" }, buckets: { brain: "B", contacts: "C" }, clock: () => NOW });
  assert.deepEqual(await none.tasks(), { version: 0, tasks: [] });
  assert.equal(await none.saveTasks(list => list), false, "no record yet: nothing to save");
  const listed = await store.taskRows(5, { kinds: ["radio", "lodging"], places: ["Ireland"], unchecked: false });
  assert.deepEqual(listed.rows.map(row => row.venueKey), ["radio:a.example"], "only the task's places; meta-* records never");
  const scan = sent.filter(command => command.name === "ScanCommand").at(-1).input;
  assert.equal(scan.TableName, "DIR");
  assert.match(scan.FilterExpression, /#k IN \(:k0\)/, "only the task's kinds (never lodging)");
  assert.equal(scan.ExpressionAttributeValues[":k0"].S, "radio");
  assert.ok(!/#cv/.test(scan.FilterExpression) && !("#cv" in scan.ExpressionAttributeNames), "a links task reads checked rows too, and names nothing it doesn't use");
  for (const name of Object.keys(scan.ExpressionAttributeNames)) assert.ok(scan.FilterExpression.includes(name) || scan.ProjectionExpression.includes(name), `${name} is used`);
  assert.ok(!/email/i.test(scan.ProjectionExpression + JSON.stringify(scan.ExpressionAttributeNames)), "the scan never reads an address");
  await store.taskRows(5, { kinds: ["club"], unchecked: true });
  assert.match(sent.filter(command => command.name === "ScanCommand").at(-1).input.FilterExpression, /^attribute_not_exists\(#cv\) AND attribute_exists\(#w\)/, "a check task: unchecked rows only");
  await store.saveLastRun({ at: "2026-12-13T03:00:00.000Z", dryRun: false, searches: 60, saved: 4, verified: 2, usd: 0.9, stopped: "DONE", tasks: 1 });
  const last = sent.filter(command => command.name === "UpdateItemCommand").at(-1).input;
  assert.equal(last.Key.sessionId.S, "ops#sigmund");
  assert.equal(last.UpdateExpression, "SET lastRun = :r", "only the last run: never the switch");

  // Admin reads the last run the finder writes.
  const status = T.createSigmundTasks({
    db: { send: async command => ({ Item: command.input.Key.sessionId?.S === "ops#sigmund" ? { lastRun: last.ExpressionAttributeValues[":r"] } : command.input.Key.pk?.S === "settings" ? { finderEnabled: { BOOL: true } } : undefined }) },
    commands: { GetItemCommand: commands.GetItemCommand, TransactWriteItemsCommand: commands.PutItemCommand }, tableName: "OPS", logTable: "TOURS",
    authenticate: async () => ({ userId: "owner" }), isOwner: async () => true, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), randomId: () => "abcdefabcdef", clock: () => NOW
  });
  const answer = await status.handle({ headers: { origin: "https://danzstak.com" } }, "GET", "/ops/sigmund");
  assert.deepEqual(JSON.parse(answer.body).lastRun, { at: "2026-12-13T03:00:00.000Z", dryRun: false, searches: 60, saved: 4, verified: 2, usd: 0.9, stopped: "DONE" });

  // The finder's role may read and write the tasks record and the last run, and nothing else of the owner's.
  const template = fs.readFileSync("infrastructure/sigmund-finder/template.yaml", "utf8").replace(/\r\n/g, "\n");
  const keys = (template.match(/dynamodb:LeadingKeys: \[([^\]]+)\]/) || [])[1] || "";
  const patterns = keys.split(",").map(value => value.trim().replace(/^'|'$/g, ""));
  const allowed = key => patterns.some(pattern => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(key));
  assert.ok(allowed(T.TASKS_ID) && allowed(T.SETTINGS_ID), "the tasks record and ops#sigmund are in the role's keys");
  assert.ok(!allowed("ops#ads") && !allowed("session-123"), "no other record");
  assert.ok(allowed(T.DAY_PREFIX + "2026-12-13"), "the day's spend stays in the sessions table");
  assert.ok(!allowed("sigmund#seen:club.example") && !allowed("sigmund#run#2026-12-13T03:00:00.000Z"), "the old ledger and run log are out of reach since Part 3b");

  // The finder's code never sends and never prints a task's words.
  const source = fs.readFileSync("infrastructure/auth-api/sigmund-finder.mjs", "utf8");
  assert.ok(!/client-ses|SendEmail|nodemailer|smtp/i.test(source));
  assert.ok(!/console\.log/.test(source));

  console.log("test-sigmund-task-run: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
