"use strict";
// A tight database, rows listed twice (owner 2026-12-13: "make a tight dbase"; spec 49 Part 6c). Only groups that are
// plainly one place are marked, each extra row with the row that stays; nothing is merged or deleted, and nothing is
// written until the owner taps twice on Admin. Groups anything contradicts are counted for a look, never marked.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const H = await import("./infrastructure/auth-api/directory-health.mjs");
  const M = await import("./infrastructure/auth-api/duplicate-marks.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const NOW = Date.parse("2026-12-13T12:00:00Z");
  const row = (key, fields) => ({ venueKey: { S: key }, ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { S: value }])) });

  // A town is the part before its first comma.
  assert.equal(H.townKey("Iowa City, IA"), "iowa city");
  assert.equal(H.townKey("  Los  Angeles , CA"), "los angeles");
  assert.equal(H.townKey(""), "");

  const items = [
    row("meta-club-stats", { kind: "club", name: "Neck of the Woods", locality: "San Francisco" }),
    row("gone0000000000000001", { kind: "club", name: "Neck of the Woods", locality: "San Francisco", status: "rejected" }),
    // A member's map row and a finder's row: one place. The verified one stays.
    row("google-ChIJneck0000000000000001", { kind: "club", name: "Neck of the Woods", locality: "San Francisco", website: "https://neckofthewoodssf.com/", contactVerdict: "verified", email: "booking@neckofthewoodssf.example", address: "406 Clement St, San Francisco, CA 94118" }),
    row("a078881eef6d5f000001", { kind: "club", name: "Neck of the Woods", locality: "San Francisco", website: "https://www.neckofthewoodssf.com", contactVerdict: "none-on-site", address: "406 Clement St" }),
    // The same town written two ways.
    row("google-ChIJelrays00000000000001", { kind: "club", name: "Elray's Live & Dive", locality: "Iowa City", website: "https://elraysliveanddive.com/", contactVerdict: "maybe-person" }),
    row("club:elraysliveanddive.com", { kind: "club", name: "Elray's Live & Dive", locality: "Iowa City, IA", website: "https://elraysliveanddive.com/", contactVerdict: "maybe-person", firstSeenAt: "2026-11-01T00:00:00.000Z" }),
    // The same own site and name, one row with no town: one place, joined by the site.
    row("google-ChIJelsewhere000000000001", { kind: "club", name: "Elsewhere", locality: "", website: "https://elsewhere.club/", contactVerdict: "verified", email: "info@elsewhere.example" }),
    row("98ea0465000000000001", { kind: "club", name: "Elsewhere", locality: "Brooklyn", website: "https://elsewhere.club/", contactVerdict: "verified", email: "info@elsewhere.example" }),
    // A chain in two towns: never joined.
    row("cccc0000000000000001", { kind: "club", name: "Keys on Main", locality: "Tacoma", website: "https://keysonmain.com/" }),
    row("cccc0000000000000002", { kind: "club", name: "Keys on Main", locality: "Seattle", website: "https://keysonmain.com/" }),
    // Two own sites: for a look.
    row("dddd0000000000000001", { kind: "club", name: "Holocene", locality: "Portland", website: "https://holocene.org/", contactVerdict: "verified", email: "info@holocene.example" }),
    row("dddd0000000000000002", { kind: "club", name: "Holocene", locality: "Portland", website: "https://holocene.ticketsinportland.com/" }),
    // Two different verified addresses: for a look.
    row("dddd0000000000000003", { kind: "record_shop", name: "Spin Palace", locality: "Oakland", contactVerdict: "verified", email: "shop@spinpalace.example" }),
    row("dddd0000000000000004", { kind: "record_shop", name: "Spin Palace", locality: "Oakland", contactVerdict: "verified", email: "orders@spinpalace-two.example" }),
    // Two street numbers that share nothing: for a look.
    row("dddd0000000000000005", { kind: "club", name: "The Vera Project", locality: "Seattle", address: "305 Harrison St, Seattle, WA 98109" }),
    row("dddd0000000000000006", { kind: "club", name: "The Vera Project", locality: "Seattle", address: "161 Republican St, Seattle, WA 98109" }),
    // Two roles, not doubles: a station as an outlet and as radio, a club and a promoter of one name.
    row("outlet:kgnu.org", { kind: "outlet", name: "KGNU Community Radio", website: "https://kgnu.org/", contactVerdict: "verified" }),
    row("radio:kgnu.org", { kind: "radio", name: "KGNU Community Radio", locality: "Boulder", website: "https://kgnu.org/", contactVerdict: "verified" }),
    row("eeee0000000000000001", { kind: "club", name: "Lantern Hall", locality: "Springfield" }),
    row("eeee0000000000000002", { kind: "promoter", name: "Lantern Hall", locality: "Springfield" }),
    // A name under 4 letters is too common; listing pages are not own sites, so they never split a group.
    row("ffff0000000000000001", { kind: "club", name: "Bar", locality: "Shelbyville" }),
    row("ffff0000000000000002", { kind: "club", name: "Bar", locality: "Shelbyville" }),
    row("ffff0000000000000003", { kind: "promoter", name: "Medford Cowork Collective", locality: "Medford", website: "https://www.facebook.com/medfordcowork" }),
    row("ffff0000000000000004", { kind: "promoter", name: "Medford Cowork Collective", locality: "Medford", website: "https://www.eventbrite.com/o/medford-cowork" })
  ];
  let plan = H.planDuplicates(items);
  assert.deepEqual(plan.marks, [
    { key: "a078881eef6d5f000001", keeper: "google-ChIJneck0000000000000001", why: "name-town" },
    { key: "club:elraysliveanddive.com", keeper: "google-ChIJelrays00000000000001", why: "name-town" },
    { key: "98ea0465000000000001", keeper: "google-ChIJelsewhere000000000001", why: "site-name" },
    { key: "ffff0000000000000004", keeper: "ffff0000000000000003", why: "name-town" }
  ]);
  assert.deepEqual({ ...plan, marks: undefined }, { sure: { groups: 4, extra: 4 }, look: { groups: 3, extra: 3, twoOwnSites: 1, twoVerified: 1, twoStreets: 1 }, otherTowns: 1, marked: 0, marks: undefined });
  const keys = plan.marks.flatMap(mark => [mark.key, mark.keeper]);
  for (const never of ["meta-club-stats", "gone0000000000000001", "cccc0000000000000001", "cccc0000000000000002", "outlet:kgnu.org", "radio:kgnu.org", "eeee0000000000000001", "eeee0000000000000002", "ffff0000000000000001", "dddd0000000000000001", "dddd0000000000000005"])
    assert.ok(!keys.includes(never), `${never} is never marked`);

  // Which row stays, in order: the one marks point to, verified, sent the release, own site, any verdict, a street
  // address, a Google place, first seen, then by key.
  const stays = rows => H.planDuplicates(rows).marks[0].keeper;
  const pair = (a, b) => [row("k1", { kind: "club", name: "Echo Room", locality: "Reno", ...a }), row("k2", { kind: "club", name: "Echo Room", locality: "Reno", ...b })];
  assert.equal(stays(pair({ contactVerdict: "verified" }, { invitedAt: "2026-12-01" })), "k1", "verified before sent the release");
  assert.equal(stays(pair({ website: "https://echoroom.example/" }, { invitedAt: "2026-12-01" })), "k2", "sent the release before an own site");
  assert.equal(stays(pair({ contactVerdict: "none-on-site" }, { website: "https://echoroom.example/" })), "k2", "an own site before a verdict");
  assert.equal(stays(pair({ address: "12 Main St" }, { contactVerdict: "blocked" })), "k2", "a verdict before an address");
  assert.equal(stays([row("google-ChIJecho", { kind: "club", name: "Echo Room", locality: "Reno" }), row("k0", { kind: "club", name: "Echo Room", locality: "Reno", address: "12 Main St" })]), "k0", "an address before a Google place");
  assert.equal(stays([row("k0", { kind: "club", name: "Echo Room", locality: "Reno" }), row("google-ChIJecho", { kind: "club", name: "Echo Room", locality: "Reno" })]), "google-ChIJecho", "a Google place before a plain row");
  assert.equal(stays(pair({ firstSeenAt: "2026-12-10" }, { firstSeenAt: "2026-11-10" })), "k2", "the first seen");
  assert.equal(stays(pair({}, {})), "k1", "then by key");
  // Marks already made: the row they point to stays, the rest go to it; a group all marked is done.
  plan = H.planDuplicates([...pair({}, { contactVerdict: "verified", duplicateOf: "k1" }), row("k3", { kind: "club", name: "Echo Room", locality: "Reno", contactVerdict: "verified" })]);
  assert.deepEqual(plan.marks, [{ key: "k3", keeper: "k1", why: "name-town" }]);
  assert.equal(plan.marked, 1);
  plan = H.planDuplicates(pair({}, { duplicateOf: "k1" }));
  assert.deepEqual([plan.marks, plan.sure, plan.marked], [[], { groups: 0, extra: 0 }, 1]);

  // The daily count: listed twice is what is left to mark and what needs a look; the marked wait on the owner's merge.
  const health = H.directoryHealth(items, { now: NOW });
  assert.equal(health.lines.duplicates, 7);
  assert.deepEqual(health.detail.duplicates.sure, { groups: 4, extra: 4 });
  assert.equal(health.detail.duplicates.otherTowns, 1);
  assert.ok(!JSON.stringify(health).includes("ffff0000"), "no key in the report");
  assert.ok(H.HEALTH_FIELDS.includes("duplicateOf") && H.HEALTH_FIELDS.includes("firstSeenAt") && H.HEALTH_FIELDS.includes("invitedAt"));
  assert.ok(!H.HEALTH_FIELDS.includes("phone"), "nothing the plan doesn't need");

  // The marks: one read (the count's fields), then one guarded write a row, never more than 16 at a time.
  const commands = Object.fromEntries(["ScanCommand", "UpdateItemCommand"].map(name => [name, class { constructor(input) { this.name = name; this.input = input; } }]));
  const makeDb = ({ refuse = new Set(), fail = new Set(), tick = null, rows = items } = {}) => {
    const sent = [];
    let inFlight = 0, most = 0;
    return { sent, most: () => most, send: async command => {
      sent.push(command);
      if (command.name === "ScanCommand") {
        const segment = command.input.Segment, start = Number(command.input.ExclusiveStartKey?.i?.N || 0);
        const mine = rows.filter((_, index) => index % command.input.TotalSegments === segment);
        return { Items: mine.slice(start, start + 2), ...(start + 2 < mine.length ? { LastEvaluatedKey: { i: { N: String(start + 2) } } } : {}) };
      }
      inFlight += 1; most = Math.max(most, inFlight);
      await new Promise(resolve => setImmediate(resolve));
      inFlight -= 1;
      if (tick) tick();
      const key = command.input.Key.venueKey.S;
      if (refuse.has(key)) throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" });
      if (fail.has(key)) throw Object.assign(new Error("slow down"), { name: "ProvisionedThroughputExceededException" });
      return {};
    } };
  };
  let clockNow = NOW;
  const marks = (db, extra = {}) => M.createDuplicateMarks({ db, commands, tables: { directory: "DIR" }, clock: () => clockNow, ...extra });
  let db = makeDb();
  let done = await marks(db).mark({ deadline: NOW + 20000 });
  assert.deepEqual(done, { sure: 4, groups: 4, look: 3, otherTowns: 1, marked: 0, done: 4, changed: 0, failed: 0, left: 0 });
  const scans = db.sent.filter(command => command.name === "ScanCommand");
  assert.deepEqual([...new Set(scans.map(command => command.input.Segment))].sort(), [0, 1, 2, 3], "four parts read side by side");
  assert.ok(scans.every(command => command.input.TableName === "DIR" && command.input.TotalSegments === 4));
  assert.deepEqual(Object.values(scans[0].input.ExpressionAttributeNames).sort(), [...H.HEALTH_FIELDS].sort(), "the daily count's fields, nothing else");
  const writes = db.sent.filter(command => command.name === "UpdateItemCommand").map(command => command.input);
  assert.deepEqual(writes.map(input => [input.Key.venueKey.S, input.ExpressionAttributeValues[":d"].S, input.ExpressionAttributeValues[":w"].S]).sort(), H.planDuplicates(items).marks.map(mark => [mark.key, mark.keeper, mark.why]).sort(), "each extra row, pointing to the row that stays");
  for (const input of writes) {
    assert.equal(input.TableName, "DIR");
    assert.equal(input.UpdateExpression, "SET #d = :d, #w = :w, #at = :at");
    assert.equal(input.ConditionExpression, "attribute_exists(#vk) AND attribute_not_exists(#d)", "only a row with no mark yet");
    assert.deepEqual(input.ExpressionAttributeNames, { "#vk": "venueKey", "#d": "duplicateOf", "#w": "duplicateWhy", "#at": "duplicateMarkedAt" });
    assert.deepEqual(Object.values(input.ExpressionAttributeNames).slice(1), [...M.MARK_FIELDS], "only the mark's three fields");
    assert.equal(input.ExpressionAttributeValues[":at"].S, "2026-12-13T12:00:00.000Z");
    assert.ok(!("ReturnValues" in input));
  }
  assert.ok(!writes.some(input => H.planDuplicates(items).marks.some(mark => mark.keeper === input.Key.venueKey.S)), "the row that stays is never written");
  // A row marked meanwhile is left as it is; a write that fails is counted, never retried blind.
  db = makeDb({ refuse: new Set(["a078881eef6d5f000001"]), fail: new Set(["98ea0465000000000001"]) });
  done = await marks(db).mark({ deadline: NOW + 20000 });
  assert.deepEqual([done.done, done.changed, done.failed, done.left], [2, 1, 1, 0]);
  // Never more than 16 writes at once.
  const many = Array.from({ length: 50 }, (_, index) => [row(`bbbb${String(index).padStart(16, "0")}`, { kind: "club", name: `Club Number ${index}`, locality: "Springfield", contactVerdict: "verified" }), row(`bbbc${String(index).padStart(16, "0")}`, { kind: "club", name: `Club Number ${index}`, locality: "Springfield" })]).flat();
  db = makeDb({ rows: many });
  done = await marks(db).mark({ deadline: NOW + 20000 });
  assert.equal(done.done, 50);
  assert.equal(db.most(), M.MARK_CONCURRENCY, "16 at a time");
  db = makeDb({ rows: many });
  await marks(db, { concurrency: 3 }).mark({ deadline: NOW + 20000 });
  assert.equal(db.most(), 3);
  // Out of time: stops, says how many are left, and the next tap goes on where it stopped.
  db = makeDb({ rows: many, tick: () => { clockNow += 1000; } });
  done = await marks(db).mark({ deadline: NOW + 2500 });
  assert.ok(done.done > 0 && done.left > 0 && done.done + done.left === 50, JSON.stringify(done));
  clockNow = NOW;
  // A read that runs out of time writes nothing.
  db = makeDb();
  const slowDb = { send: async command => { clockNow += 30000; return db.send(command); } };
  await assert.rejects(marks(slowDb).mark({ deadline: NOW + 20000 }), error => error.name === "MarkTimeout");
  assert.equal(db.sent.filter(command => command.name === "UpdateItemCommand").length, 0);
  clockNow = NOW;
  // The plan alone reads and writes nothing.
  db = makeDb();
  assert.deepEqual(await marks(db).plan({ deadline: NOW + 20000 }), { sure: 4, groups: 4, look: 3, otherTowns: 1, marked: 0 });
  assert.equal(db.sent.filter(command => command.name === "UpdateItemCommand").length, 0);
  const module = fs.readFileSync("infrastructure/auth-api/duplicate-marks.mjs", "utf8");
  assert.ok(!/PutItemCommand|DeleteItemCommand|BatchWriteItemCommand|TransactWrite|REMOVE /.test(module), "nothing is put, deleted or removed");
  assert.equal((module.match(/UpdateExpression:/g) || []).length, 1, "one kind of write");
  assert.ok(!/console\.|fetch\(/.test(module), "nothing printed, nothing fetched");

  // The route: owner only, two-step on the page, counts back and never a row.
  const printed = [], logged = [];
  let marked = 0;
  const make = ({ owner = true, markFails = false } = {}) => O.createOps({
    authenticate: async () => ({ userId: owner ? "owner" : "member" }), ownerSubs: async () => ["owner"], corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    sha256: value => crypto.createHash("sha256").update(value).digest("hex"), clock: () => NOW, getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    print: line => printed.push(line), log: (...args) => logged.push(args.join(" ")),
    fillCountries: async () => { throw new Error("not this one"); },
    markDoubles: async () => { marked += 1; if (markFails) throw Object.assign(new Error("x"), { name: "MarkTimeout" }); return { sure: 4, groups: 4, look: 3, otherTowns: 1, marked: 0, done: 3, changed: 1, failed: 0, left: 0, marks: [{ key: "ffff0000000000000004" }] }; }
  });
  const call = (ops, method, body, extra = {}) => ops.handle({ headers: { origin: "https://danzstak.com" }, body, ...extra }, method, "/ops/tight");
  let answer = await call(make(), "POST", JSON.stringify({ action: "mark-doubles" }));
  assert.equal(answer.statusCode, 200);
  assert.deepEqual(JSON.parse(answer.body), { done: 3, changed: 1, failed: 0, left: 0, sure: 4, look: 3 }, "counts only");
  assert.ok(!answer.body.includes("ffff"), "no key reaches the page");
  assert.deepEqual(printed.map(line => JSON.parse(line)), [{ ops: "mark-doubles", done: 3, changed: 1, failed: 0, left: 0 }], "the log line is counts only");
  assert.equal((await call(make({ owner: false }), "POST", JSON.stringify({ action: "mark-doubles" }))).statusCode, 403, "owner only");
  assert.equal((await make().handle({ headers: { origin: "https://evil.example" }, body: JSON.stringify({ action: "mark-doubles" }) }, "POST", "/ops/tight")).statusCode, 403, "Admin's own origin only");
  assert.equal((await call(make(), "POST", JSON.stringify({ action: "merge-doubles" }))).statusCode, 400, "no merge, no delete");
  assert.equal(marked, 1, "nothing marked on a refused call");
  answer = await call(make({ markFails: true }), "POST", JSON.stringify({ action: "mark-doubles" }));
  assert.equal(answer.statusCode, 503);
  assert.match(logged.join("\n"), /Doubles could not be marked MarkTimeout/);

  // Wiring: the server marks the directory table within the API's time; the page asks twice, then posts the one action.
  const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(source, /import \{ createDuplicateMarks \} from "\.\/duplicate-marks\.mjs";/);
  assert.match(source, /markDoubles: \(\) => duplicateMarks\(\)\.mark\(\{ deadline: Date\.now\(\) \+ 22000 \}\)/);
  assert.match(source, /function duplicateMarks\(\) \{\r?\n  return createDuplicateMarks\(\{ db, commands: \{ ScanCommand, UpdateItemCommand \}, tables: \{ directory: venueDirectoryTable \} \}\);\r?\n\}/);
  assert.equal((source.match(/duplicateMarks\(\)/g) || []).length, 2, "built once, called only from the Admin route");
  const page = fs.readFileSync("assets/ops.js", "utf8");
  const button = page.slice(page.indexOf("function markButton("), page.indexOf("function tightSection("));
  assert.match(button, /if \(!armed\) \{ armed = true; button\.textContent = t\("Tap again to mark \{n\} doubles"/, "the first tap only asks");
  assert.match(button, /api\("\/ops\/tight", \{ method: "POST", headers: \{ "content-type": "application\/json" \}, body: JSON\.stringify\(\{ action: "mark-doubles" \}\) \}\)/);
  assert.match(page, /if \(line\.id === "duplicates" && doubles\?\.sure\?\.extra > 0\) node\.append\(markButton\(doubles\.sure\.extra\)\)/, "the button only when there is something to mark");
  const tightWords = JSON.parse(page.match(/const TIGHT_WORDS = (\{.*?\});\r?\n/)[1]);
  for (const language of ["it", "fr", "es"]) for (const words of ["To mark {n}", "For a look {n}", "Marked {n}", "Mark {n} doubles", "Tap again to mark {n} doubles", "Marking…", "Marked {n}.", "Marked {n}. {m} to go: tap Mark again.", "That didn't mark. Try again.", "Job: marks for you to merge, on your tap"]) {
    assert.ok(tightWords[language][words], `${language}: ${words}`);
    for (const slot of words.match(/\{[a-z]\}/g) || []) assert.ok(tightWords[language][words].includes(slot), `${language}: ${words} keeps ${slot}`);
  }

  console.log("Doubles: one place listed twice (same kind; same name and town, or same own site and name with no other town) is marked with the row that stays, only on the owner's two taps; chains, two roles and groups with two own sites, two verified addresses or two street numbers are counted for a look, never marked; nothing is merged or deleted");
})().catch(error => { console.error(error); process.exit(1); });
