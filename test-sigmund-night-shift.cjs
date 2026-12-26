"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// SIGMUND-NIGHT-SHIFT, part 1 (queue row SIGMUND-NIGHT-SHIFT; owner 17 Dec 2026: "sigmund should night stalk and then
// verify the results then put the results in the dbase and the run a systems check every morning"): an unverified find
// is never written to the directory (it stays a candidate in his memory, with its verdict), a verified one goes in with
// when it was verified and the own page its address was read on, each night run is kept in counts, and a night with a
// run missing, or the finder switched off, is red. Runs offline with fakes.
const assert = require("node:assert/strict");

(async () => {
  const F = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const N = await import("./infrastructure/auth-api/sigmund-night.mjs");
  const at = (time) => Date.parse(`2026-12-18T${time}Z`);

  // The window: the rule's six UTC hours (owner 26 Dec: midnight and 1 a.m. added) are midnight-5 a.m. in San Francisco in winter and 1-6 a.m. in summer, and fall on
  // the same calendar day in both, so a night is its UTC date.
  assert.deepEqual(N.NIGHT_HOURS_UTC, [8, 9, 10, 11, 12, 13]);
  assert.deepEqual(N.nightOf(at("08:00:03")), { night: "2026-12-18", hour: 8 }, "midnight San Francisco in December");
  for (const file of ["infrastructure/sigmund-finder/template.yaml"]) assert.match(require("node:fs").readFileSync(`${__dirname}/${file}`, "utf8"), new RegExp(`cron\\(0 ${N.NIGHT_HOURS_UTC[0]}-${N.NIGHT_HOURS_UTC.at(-1)} \\?`), "the rule and the night report agree");
  assert.deepEqual(N.nightOf(at("10:00:02")), { night: "2026-12-18", hour: 10 }, "2 a.m. San Francisco in December");
  assert.deepEqual(N.nightOf(Date.parse("2026-07-01T13:00:00Z")), { night: "2026-07-01", hour: 13 }, "6 a.m. San Francisco in July");
  assert.equal(N.nightOf(at("14:00:00")), null, "6 a.m. in December is past the last run");
  assert.equal(N.nightOf(at("19:00:00")), null, "a Run now at 11 a.m. is not part of the night");
  assert.equal(N.nightOf(at("07:59:59")), null);
  const sf = ms => new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", hour12: false }).formatToParts(new Date(ms));
  for (const day of ["2026-12-18", "2027-07-01"]) for (const hour of N.NIGHT_HOURS_UTC) {
    const parts = Object.fromEntries(sf(Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`)).map(part => [part.type, part.value]));
    assert.equal(`${parts.year}-${parts.month}-${parts.day}`, day, "the night's UTC date is its San Francisco date");
    assert.ok(Number(parts.hour) % 24 <= 6, `inside midnight-9 a.m. San Francisco (${day} ${hour}:00Z)`);
  }
  assert.equal(N.nightToShow(at("07:00:00")), "2026-12-17", "before the first run, last night shows");
  assert.equal(N.nightToShow(at("10:05:00")), "2026-12-18");
  assert.equal(N.nightToShow(Date.parse("2026-12-19T01:00:00Z")), "2026-12-18", "5 p.m. San Francisco still shows that morning's night");

  // A night with no run at all: every hour is red once its 20 minutes have passed, and so are the verify and the
  // database (a step that didn't run alarms).
  const none = N.nightLines(null, at("15:00:00"));
  assert.equal(none.night, "2026-12-18");
  assert.deepEqual(none.lines[0].runs.map(run => run.state), ["missed", "missed", "missed", "missed", "missed", "missed"]);
  assert.deepEqual(none.lines.map(line => line.state), ["red", "red", "red"]);
  assert.equal(none.red, 8);
  // Before its time an hour is only due; 20 minutes after its start, with no run, it is missed.
  const early = N.nightLines(null, at("08:10:00"));
  assert.deepEqual(early.lines[0].runs.map(run => run.state), ["due", "due", "due", "due", "due", "due"]);
  assert.equal(early.red, 0);
  assert.equal(early.lines[0].state, "running");
  assert.equal(N.nightLines(null, at("08:21:00")).lines[0].runs[0].state, "missed");

  // A whole night: five runs, then the finder switched off for the 5 a.m. one.
  const report = (time, extra = {}) => ({ at: `2026-12-18T${time}Z`, stopped: "DONE", dryRun: false, codes: { OK: 4, STALE: 2 }, saved: { club: 1, outlet: 1 }, verified: { club: 1, outlet: 1 }, held: { "none-on-site": 1, "dach-held": 1 }, ...extra });
  let night = null;
  for (const time of ["08:00:01.000", "09:00:01.000", "10:00:01.000", "11:00:00.500", "12:00:02.000"]) night = N.addRun(night, N.nightRun(report(time)));
  night = N.addRun(night, N.nightRun(report("13:00:00.000", { stopped: "OFF", codes: {}, saved: {}, verified: {}, held: {} })));
  assert.equal(night.runs.length, 6);
  assert.ok(!/@/.test(JSON.stringify(night)), "counts and times only");
  assert.deepEqual(Object.keys(night.runs[0]).sort(), ["added", "at", "byKind", "dryRun", "found", "held", "stopped", "verified"]);
  const lines = N.nightLines(night, at("15:00:00"));
  assert.deepEqual(lines.lines[0].runs.map(run => run.state), ["done", "done", "done", "done", "done", "off"]);
  assert.equal(lines.lines[0].runs[5].stopped, "OFF", "the stop word says why the hour did nothing");
  assert.equal(lines.lines[0].state, "red");
  assert.equal(lines.lines[0].ran, 5);
  assert.deepEqual(lines.lines[1], { step: "verify", state: "green", found: 20, verified: 10, held: 10 });
  assert.deepEqual(lines.lines[2], { step: "insert", state: "green", added: 10, byKind: { club: 5, outlet: 5 } });
  assert.equal(lines.red, 1);
  // The morning's saved report opens with the night, and stays clean (no address, key or IP).
  const Sec = await import("./infrastructure/auth-api/sigmund-security.mjs");
  const file = Sec.reportFile({ security: { date: "2026-12-18", at: "2026-12-18T15:20:00.000Z", red: 0, amber: 0, green: 1, lines: [] }, night: lines });
  assert.deepEqual(Object.keys(file).slice(0, 3), ["date", "at", "night"], "the night's steps first");
  assert.ok(Sec.reportIsClean(file));
  assert.ok(!("night" in Sec.reportFile({ security: { date: "2026-12-18", at: "", red: 0, amber: 0, green: 0, lines: [] } })), "no night record, no night section");
  // A practice run is amber and adds nothing; a new night starts afresh; a run outside the window isn't kept.
  const practice = N.addRun(null, N.nightRun(report("10:00:00.000", { dryRun: true })));
  assert.equal(N.nightLines(practice, at("10:30:00")).lines[0].runs[2].state, "practice");
  assert.equal(N.nightLines(practice, at("10:30:00")).lines[2].added, 0);
  assert.equal(N.addRun(night, N.nightRun({ ...report("10:00:00.000"), at: "2026-12-19T10:00:00Z" })).runs.length, 1);
  assert.equal(N.addRun(night, N.nightRun({ ...report("10:00:00.000"), at: "2026-12-18T19:00:00Z" })), night);
  let many = null;
  for (let i = 0; i < 14; i += 1) many = N.addRun(many, N.nightRun(report(`12:${String(i).padStart(2, "0")}:00.000`)));
  assert.equal(many.runs.length, N.RUNS_KEPT, "a night keeps its newest runs only");
  assert.equal(N.parseNight("not json"), null);
  assert.equal(N.parseNight(JSON.stringify(night)).night, "2026-12-18");
  // Yesterday's record never fills tonight's lines.
  assert.equal(N.nightLines(night, Date.parse("2026-12-19T15:00:00Z")).lines[0].runs.every(run => run.state === "missed"), true);

  // The finder: each verdict that isn't "verified" stays out of the directory; the verified find goes in.
  const runFinder = async ({ page, country = "France", time = "10:00:00", enabled = true }) => {
    const store = {
      rows: [], looks: [], contacts: [], bumps: [], nights: [], seenMap: new Map(),
      enabled: async () => enabled, brain: async () => ({ cities: [{ name: "Paris", country }], lanes: { club: { queries: ["techno club {city}"] } } }),
      dayUsage: async () => ({ brave: 0, usd: 0 }), addDayUsage: async () => {}, seen: async () => null, exists: async () => false,
      markSeen: async (host, code, recheckAfter, look = {}) => { store.looks.push({ host, code, ...look }); },
      saveRow: async row => { store.rows.push(row); return true; },
      saveContact: async (key, contact) => { store.contacts.push({ key, ...contact }); },
      bump: async (kind, verified) => { store.bumps.push([kind, verified]); },
      saveCursor: async () => {}, writeRun: async () => {}, saveLastRun: async () => {},
      saveNight: async run => { store.nights.push(run); }
    };
    const out = await F.createSigmundFinder({
      search: { search: async () => [{ url: "https://salle.example/" }] },
      fetchPage: async url => url === "https://salle.example/" ? { ok: true, url, body: `<h1>Salle</h1><p>2026-12-10</p>${page}` } : null,
      judge: async () => ({ code: "OK", sure: true, name: "Salle", city: "Paris", country, genres: ["techno"] }),
      mx: async domain => domain === "nomx.example" ? "none" : "ok",
      suppressed: async () => new Set(["info@salle.example"]),
      store, clock: () => at(time), dryRun: false
    }).run();
    return { out, store };
  };
  const cases = [
    ["none-on-site", "<p>No address here</p>"],
    ["free-mail", "<p>salle@gmail.com</p>"],
    ["maybe-person", "<p>ana.lopez@salle.example</p>"],
    ["suppressed", "<p>info@salle.example</p>"]
  ];
  for (const [verdict, page] of cases) {
    const { out, store } = await runFinder({ page });
    assert.deepEqual(store.rows, [], `${verdict}: never written to the directory`);
    assert.deepEqual(store.contacts, [], `${verdict}: no address kept`);
    assert.deepEqual(store.bumps, [], `${verdict}: the totals don't move`);
    assert.deepEqual(out.held, { [verdict]: 1 }, `${verdict}: counted as held`);
    const look = store.looks.find(item => item.host === "salle.example");
    assert.equal(look.code, "OK");
    assert.equal(look.contactVerdict, verdict, `${verdict}: a candidate in his memory, with its verdict`);
    assert.ok(!/@/.test(JSON.stringify(store.looks)), `${verdict}: no address in his memory`);
  }
  const dach = await runFinder({ page: "<p>booking@salle.example</p>", country: "Germany" });
  // Owner 19 Dec: "Hunt DACH clubs": a club in Germany goes in with name, town and website, its address never read.
  assert.equal(dach.store.rows.length, 1, "Germany: the club goes in");
  assert.equal(dach.store.rows[0].contactVerdict, "dach-held");
  assert.ok(!/@/.test(JSON.stringify(dach.store.rows)) && !("contactFoundOn" in dach.store.rows[0]), "Germany: never an address, whatever the site says");
  assert.deepEqual(dach.store.contacts, [], "Germany: nothing in the contact store");
  assert.equal(dach.store.looks.find(item => item.host === "salle.example").contactVerdict, "dach-held");
  const kept = await runFinder({ page: "<p>booking@salle.example</p>" });
  assert.equal(kept.store.rows.length, 1, "the verified find goes in");
  const row = kept.store.rows[0];
  assert.equal(row.contactVerdict, "verified");
  assert.equal(row.verifiedAt, new Date(at("10:00:00")).toISOString(), "with when it was verified");
  assert.equal(row.contactFoundOn, "https://salle.example/", "and the own page the address was read on");
  assert.equal(row.sourceUrl, "https://salle.example/", "and the page it came from");
  assert.ok(!/@/.test(JSON.stringify(row)), "never an address on the row");
  assert.deepEqual(kept.store.contacts.map(contact => [contact.key, contact.to]), [["club:salle.example", "booking@salle.example"]], "the address only in the private contact store");
  assert.deepEqual(kept.store.bumps, [["club", true]]);
  // Each night run adds itself to the night, in counts; a switched-off run too; a run outside the window doesn't.
  assert.deepEqual(kept.store.nights.map(run => [run.at, run.found, run.verified, run.added, run.held]), [["2026-12-18T10:00:00.000Z", 1, 1, 1, 0]]);
  const off = await runFinder({ page: "", enabled: false, time: "11:00:00" });
  assert.deepEqual(off.store.nights.map(run => run.stopped), ["OFF"], "a switched-off night run is kept, so it shows red");
  assert.deepEqual((await runFinder({ page: "<p>booking@salle.example</p>", time: "19:00:00" })).store.nights, [], "a daytime run isn't part of the night");

  console.log("Sigmund's night shift: only verified finds go in, the night in counts, a missed run is red.");
})().catch(error => { console.error(error); process.exit(1); });
