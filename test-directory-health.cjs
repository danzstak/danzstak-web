"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// A tight database (owner 2026-12-13: "make a tight dbase"): the directory counted once a day for what makes it loose,
// each count with the job that cleans it. Read only and counts only: no name, address, email or key in the report, and
// nothing in the directory is changed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const H = await import("./infrastructure/auth-api/directory-health.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const NOW = Date.parse("2026-12-13T12:00:00Z");
  const row = (key, fields) => ({ venueKey: { S: key }, ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { S: value }])) });
  const old = new Date(NOW - 100 * 86400000).toISOString(), fresh = new Date(NOW - 86400000).toISOString();

  // Names, places and hosts.
  assert.equal(H.hostOf("https://www.Lantern.example/about"), "lantern.example");
  assert.equal(H.nameKey("The Lantern Hall (Main Room) - Tickets"), "lantern hall");
  assert.ok(H.isListing("m.facebook.com") && H.isListing("linktr.ee") && !H.isListing("lanternhall.example"));
  for (const place of [{ country: "DE" }, { country: "Germany" }, { regions: "US, CH" }, { locality: "Zürich" }, { locality: "Österreich" }, { address: "Hauptstr. 4, 70173 Stuttgart" }, { website: "https://club.at/" }, { locality: "St. Gallen" }]) assert.equal(H.heldPlace(place), true, JSON.stringify(place));
  for (const place of [{ regions: "Rio de Janeiro" }, { address: "Calle de Alcalá 4, Madrid" }, { locality: "Bernal Heights" }, { locality: "Essex" }, { website: "https://club.example/" }]) assert.equal(H.heldPlace(place), false, JSON.stringify(place));

  // One read, counted.
  const items = [
    row("meta-club-stats", {}),
    row("gone0000000000000001", { kind: "club", name: "Turned Away", status: "rejected" }),
    // Listed twice: the same site and name, same kind (one double; spec 49 Part 6c). The promoter of the same name is a
    // second role, not a double.
    row("club:lanternhall.example", { kind: "club", name: "Lantern Hall", locality: "Springfield", website: "https://lanternhall.example/", contactVerdict: "verified", contactCheckedAt: fresh, email: "booking@lanternhall.example", country: "US" }),
    row("google-ChIJlantern00000000000001", { kind: "club", name: "The Lantern Hall", locality: "Springfield", website: "https://www.lanternhall.example", contactVerdict: "verified", contactCheckedAt: fresh, regions: "US" }),
    row("78c49a9e02df3a5c0c7c", { kind: "promoter", name: "Lantern Hall", locality: "springfield", country: "US" }),
    // Two places on one listing site are not the same place; a short name in the same town is too common to match.
    row("aaaa0000000000000001", { kind: "club", name: "Mirror Room", locality: "Springfield", website: "https://www.facebook.com/mirrorroom", country: "US" }),
    row("aaaa0000000000000002", { kind: "club", name: "Glass Room", locality: "Springfield", website: "https://www.facebook.com/glassroom", country: "US" }),
    row("bbbb0000000000000001", { kind: "club", name: "Bar", locality: "Shelbyville", contactVerdict: "none-on-site", contactCheckedAt: fresh, country: "US", website: "https://bar-one.example/" }),
    row("bbbb0000000000000002", { kind: "club", name: "Bar", locality: "Shelbyville", contactVerdict: "none-on-site", contactCheckedAt: fresh, country: "US", website: "https://bar-two.example/" }),
    // Closed or dead: one count a row, however many signs.
    row("cccc0000000000000001", { kind: "club", name: "Dark Door", locality: "Ogdenville", contactVerdict: "site-down", contactCheckedAt: fresh, pressBounced: "2026-12-01", country: "US", website: "http://darkdoor.example/" }),
    row("outlet:wave.example", { kind: "outlet", name: "Wave Weekly", outletStatus: "maybe closed", contactVerdict: "none-on-site", contactCheckedAt: old, regions: "Rio de Janeiro", website: "https://wave.example/" }),
    row("radio:wave.example", { kind: "radio", name: "Wave FM", contactVerdict: "verified", contactCheckedAt: fresh, regions: "BR", website: "https://wave.example/listen" }),
    row("cccc0000000000000003", { kind: "record_shop", name: "Spin Shop", locality: "Capital City", siteResult: "closed", country: "US" }),
    // Addresses: on a row not verified, free mail, shared, and one held for the lawyer.
    row("dddd0000000000000001", { kind: "club", name: "Neon Club", locality: "North Haverbrook", website: "https://neonclub.example/", email: "neonclub@gmail.com", country: "US" }),
    row("dddd0000000000000002", { kind: "promoter", name: "Neon Nights", locality: "North Haverbrook", website: "https://neonnights.example/", email: "neonclub@gmail.com", contactVerdict: "free-mail", contactCheckedAt: fresh, country: "US" }),
    row("eeee0000000000000001", { kind: "club", name: "Tresor Hall", locality: "Leipzig", website: "https://tresorhall.example/", email: "info@tresorhall.example", contactVerdict: "verified", contactCheckedAt: fresh }),
    row("eeee0000000000000002", { kind: "club", name: "Kanal", website: "https://kanal.de/" }),
    // No kind (an old row) and an old lodging row: counted apart.
    row("ffff0000000000000001", { name: "Test Row" }),
    row("ffff0000000000000002", { kind: "lodging", name: "Sleep Inn", country: "US", contactVerdict: "wrong-type", contactCheckedAt: fresh })
  ];
  const report = H.directoryHealth(items, { now: NOW });
  assert.equal(report.rows, 17, "meta and rejected rows are not assets");
  assert.deepEqual(report.byKind, { club: 10, promoter: 2, outlet: 1, radio: 1, record_shop: 1, none: 1, lodging: 1 });
  assert.equal(report.verified, 4);
  assert.deepEqual(report.lines, { duplicates: 1, unchecked: 7, closed: 3, unverified: 2, freeMail: 2, held: 1, noCountry: 3, listing: 2, stale: 1 });
  assert.deepEqual(report.detail.duplicates, { groups: 1, extra: 1, sure: { groups: 1, extra: 1 }, look: { groups: 0, extra: 0, twoOwnSites: 0, twoVerified: 0, twoStreets: 0 }, otherTowns: 0, marked: 0,
    sameSiteOtherNames: 1, outletAndRadio: 1, sharedEmails: { addresses: 1, rows: 2 } });
  assert.ok(!("marks" in report.detail.duplicates), "the keys to mark never leave the server");
  assert.deepEqual(report.detail.unchecked, { noWebsite: 3, withWebsite: 4 });
  assert.deepEqual(report.detail.noContact, { "none-on-site": 3, "site-down": 1, "free-mail": 1, "wrong-type": 1 });
  assert.deepEqual(report.detail.closed, { siteDown: 1, noMx: 0, bounced: 0, pressBounced: 1, gradedDead: 0, checkedClosed: 0, maybeClosed: 1, googleClosed: 1 }, "Dark Door has two signs and counts once");
  assert.deepEqual(report.detail.unverified, { unchecked: 1, "free-mail": 1 });
  assert.deepEqual(report.detail.held, { rows: 2, withEmail: 1 }, "Leipzig with an address, and a .de site with none");
  assert.deepEqual(report.detail.other, { noKind: 1, lodging: 1, notHttps: 1, subpage: 1 });
  assert.deepEqual(report.detail.noCountry, { fillable: 0, byCountry: {} }, "none of the three without a country has an address that names one");
  assert.deepEqual(H.directoryHealth([row("gggg0000000000000001", { kind: "club", name: "Lantern", address: "1 Main St, Springfield, IL 62701" }), row("gggg0000000000000002", { kind: "club", name: "Spot", address: "1 Main St" })], { now: NOW }).detail.noCountry, { fillable: 1, byCountry: { US: 1 } }, "what the country fill could set");
  const words = JSON.stringify(report);
  for (const item of items) for (const value of Object.values(item)) if (String(value.S).length > 3 && !/^\d{4}-|^(club|promoter|outlet|radio|record_shop|lodging|verified|none-on-site|site-down|free-mail|wrong-type|closed|maybe closed|rejected|US|BR)$/.test(value.S)) assert.ok(!words.includes(value.S), `the report holds no ${value.S}`);
  assert.ok(!words.includes("@"), "no address");

  // The page: each count now, its 14-day line from the day records, and amber when it grew in 7 days.
  const days = O.lastDays(NOW);
  let tight = H.tightOf(days, { [days[2]]: { tight_duplicates: 5, tight_unchecked: 20 }, [days[6]]: { tight_duplicates: 0 } }, { report, countedAt: "2026-12-13T11:02:00.000Z" });
  const line = id => tight.lines.find(entry => entry.id === id);
  assert.deepEqual(tight.lines.map(entry => entry.id), H.TIGHT_LINES.map(entry => entry.id));
  assert.equal(line("duplicates").count, 1);
  assert.deepEqual(line("duplicates").series.slice(0, 7), [null, null, 5, 5, 5, 5, 0], "unknown before the first count");
  assert.equal(line("duplicates").grew, true, "0 a week ago, 1 now");
  assert.equal(line("unchecked").grew, false, "20 a week ago, 7 now");
  assert.equal(line("held").grew, false, "no count a week ago: not amber");
  assert.equal(line("duplicates").job, "merge");
  assert.deepEqual([tight.rows, tight.verified, tight.countedAt], [17, 4, "2026-12-13T11:02:00.000Z"]);
  tight = H.tightOf(days, {}, null);
  assert.ok(tight.lines.every(entry => entry.count === null) && tight.countedAt === "" && tight.rows === null, "never counted: unknown");

  // The store: one parallel read of the directory (only the fields it needs), the report kept, the day's counts kept.
  const commands = Object.fromEntries(["GetItemCommand", "UpdateItemCommand", "ScanCommand"].map(name => [name, class { constructor(input) { this.name = name; this.input = input; } }]));
  const makeDb = ({ claimRefused = false, slow = null } = {}) => {
    const sent = [];
    return { sent, send: async command => {
      sent.push(command);
      if (command.name === "ScanCommand") {
        if (slow) slow();
        const segment = command.input.Segment, start = Number(command.input.ExclusiveStartKey?.i?.N || 0);
        const mine = items.filter((_, index) => index % command.input.TotalSegments === segment);
        return { Items: mine.slice(start, start + 2), ...(start + 2 < mine.length ? { LastEvaluatedKey: { i: { N: String(start + 2) } } } : {}) };
      }
      if (command.name === "UpdateItemCommand" && command.input.ConditionExpression && claimRefused) { const error = new Error("no"); error.name = "ConditionalCheckFailedException"; throw error; }
      if (command.name === "GetItemCommand") return { Item: { report: { S: JSON.stringify(report) }, countedAt: { S: "2026-12-13T11:02:00.000Z" } } };
      return {};
    } };
  };
  let clockNow = NOW;
  const store = db => H.createTightStore({ db, commands, tables: { ops: "OPS", directory: "DIR" }, clock: () => clockNow, dayRecord: ms => ({ id: `ops#day#${new Date(ms).toISOString().slice(0, 10)}`, expires: 99 }) });
  let db = makeDb();
  const counted = await store(db).count({ deadline: NOW + 20000 });
  assert.deepEqual(counted, { rows: 17, countedAt: "2026-12-13T12:00:00.000Z" });
  const scans = db.sent.filter(command => command.name === "ScanCommand");
  assert.deepEqual([...new Set(scans.map(command => command.input.Segment))].sort(), [0, 1, 2, 3], "four parts read side by side");
  assert.ok(scans.every(command => command.input.TableName === "DIR" && command.input.TotalSegments === H.SEGMENTS));
  assert.deepEqual(Object.values(scans[0].input.ExpressionAttributeNames).sort(), [...H.HEALTH_FIELDS].sort(), "only the fields the count needs");
  const writes = db.sent.filter(command => command.name === "UpdateItemCommand");
  assert.deepEqual(writes.map(command => command.input.TableName), ["OPS", "OPS"], "nothing is written to the directory");
  assert.deepEqual(writes[0].input.Key, { sessionId: { S: H.HEALTH_ID } });
  assert.deepEqual(JSON.parse(writes[0].input.ExpressionAttributeValues[":report"].S), report);
  assert.equal(writes[0].input.ExpressionAttributeValues[":day"].S, "2026-12-13");
  assert.deepEqual(writes[1].input.Key, { sessionId: { S: "ops#day#2026-12-13" } });
  assert.deepEqual(Object.values(writes[1].input.ExpressionAttributeNames).filter(name => name !== "type"), H.TIGHT_LINES.map(entry => H.tightField(entry.id)));
  assert.equal(writes[1].input.ExpressionAttributeValues[":t0"].N, "1", "the day's count of rows listed twice");
  assert.deepEqual(await store(db).read(), { report, countedAt: "2026-12-13T11:02:00.000Z" });
  // Out of time: nothing kept, tried again next hour.
  db = makeDb({ slow: () => { clockNow += 6000; } });
  await assert.rejects(store(db).count({ deadline: NOW + 5000 }), error => error.name === "TightTimeout");
  assert.equal(db.sent.filter(command => command.name === "UpdateItemCommand").length, 0, "a count cut short keeps nothing");
  clockNow = NOW;
  // Once a day, from 11:00 UTC, claimed so two runs can't both count.
  clockNow = Date.parse("2026-12-13T10:59:00Z"); db = makeDb();
  assert.equal(await store(db).daily({ deadline: clockNow + 20000 }), null);
  assert.equal(db.sent.length, 0, "before 11:00 UTC: nothing read");
  clockNow = Date.parse("2026-12-13T11:05:00Z"); db = makeDb();
  assert.equal((await store(db).daily({ deadline: clockNow + 20000 })).rows, 17);
  const claim = db.sent[0].input;
  assert.match(claim.ConditionExpression, /countedDay <> :day/);
  assert.match(claim.ConditionExpression, /claimedAt < :cutoff/);
  assert.equal(claim.ExpressionAttributeValues[":cutoff"].S, "2026-12-13T10:15:00.000Z", "a try that died is tried again after 50 minutes");
  db = makeDb({ claimRefused: true });
  assert.equal(await store(db).daily({ deadline: clockNow + 20000 }), null, "already counted today, or another run is counting");
  assert.equal(db.sent.filter(command => command.name === "ScanCommand").length, 0);
  clockNow = NOW;

  // The summary shows the last count without counting; Count again counts it afresh, and its failure never fails the totals.
  const recounts = [];
  const make = ({ tightFails = false } = {}) => O.createOps({
    authenticate: async () => ({ userId: "owner" }), ownerSubs: async () => ["owner"], corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    sha256: value => crypto.createHash("sha256").update(value).digest("hex"), clock: () => NOW, getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    recountAssets: async () => ({ totals: { club: 1 } }),
    readTight: async () => ({ report, countedAt: "2026-12-13T11:02:00.000Z" }),
    recountTight: async () => { recounts.push(1); if (tightFails) throw Object.assign(new Error("x"), { name: "TightTimeout" }); return { rows: 18, countedAt: "2026-12-13T12:00:00.000Z" }; }
  });
  const call = async (ops, method, path) => ops.handle({ headers: { origin: "https://danzstak.com" } }, method, path);
  const summary = JSON.parse((await call(make(), "GET", "/ops/summary")).body);
  assert.equal(summary.tight.lines.find(entry => entry.id === "duplicates").count, 1);
  assert.equal(summary.tight.rows, 17);
  assert.equal(recounts.length, 0, "the summary counts nothing");
  let answer = await call(make(), "POST", "/ops/assets");
  assert.equal(answer.statusCode, 200);
  assert.deepEqual(JSON.parse(answer.body).tight, { rows: 18, countedAt: "2026-12-13T12:00:00.000Z" });
  answer = await call(make({ tightFails: true }), "POST", "/ops/assets");
  assert.equal(answer.statusCode, 200, "the totals are still counted");
  assert.equal(JSON.parse(answer.body).tight, null);

  // Wiring: the hourly schedule counts once a day between payouts and press pickup; Count again counts too.
  const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const hourly = source.slice(source.indexOf("async function hourly()"), source.indexOf("export const handler"));
  assert.ok(hourly.indexOf("shopRelease.releaseDue") < hourly.indexOf("tightStore().daily") && hourly.indexOf("tightStore().daily") < hourly.indexOf("pressPickup().run"), "after payouts, before pickup");
  assert.match(hourly, /tightStore\(\)\.daily\(\{ deadline: start \+ 25000 \}\)/);
  assert.match(source, /readTight: \(\) => tightStore\(\)\.read\(\)/);
  assert.match(source, /recountTight: \(\) => tightStore\(\)\.count\(/);
  const module = fs.readFileSync("infrastructure/auth-api/directory-health.mjs", "utf8");
  assert.ok(!/PutItemCommand|DeleteItemCommand|BatchWriteItemCommand|TransactWrite/.test(module), "the count writes nothing but its own record and the day's");
  assert.ok(!/tables\.directory[^\n]*UpdateItemCommand|UpdateItemCommand[^\n]*tables\.directory/.test(module), "never an update to the directory");
  assert.ok(!/console\.log/.test(module), "nothing printed");

  // The page: the section after Our assets, every word in Italian, French and Spanish, every count with its job.
  const page = fs.readFileSync("assets/ops.js", "utf8");
  assert.match(page, /\.\.\.\(data\.assets \? \[assetsSection\(data\.assets\)\] : \[\]\),\s*\.\.\.\(data\.tight \? \[tightSection\(data\.tight\)\] : \[\]\)/);
  const tightWords = JSON.parse(page.match(/const TIGHT_WORDS = (\{.*?\});\r?\n/)[1]);
  const labels = Function(`return ${page.match(/const TIGHT_LABELS = (\{.*?\});/)[1]}`)(), jobs = Function(`return ${page.match(/const TIGHT_JOBS = (\{.*?\});/)[1]}`)();
  assert.deepEqual(Object.keys(labels), H.TIGHT_LINES.map(entry => entry.id), "a label for every count");
  for (const entry of H.TIGHT_LINES) assert.ok(jobs[entry.job], `a job for ${entry.id}`);
  const needed = [...Object.values(labels), ...Object.values(jobs), "Tight database", "To mark {n}", "For a look {n}", "Marked {n}", "No website {n}", "With a website {n}", "Up in 7 days", "{v} of {n} rows have a verified contact", "Counts only. Nothing changes until you tap a fix."];
  for (const language of ["it", "fr", "es"]) for (const words of needed) assert.ok(tightWords[language][words], `${language}: ${words}`);

  console.log("Tight database: one read-only count a day (and on Count again) of rows listed twice, never checked, closed signs, unverified and free-mail addresses, held places, no country, social pages as websites and stale checks, each with the job that cleans it; counts only; nothing in the directory changes.");
})().catch(error => { console.error(error); process.exit(1); });
