"use strict";
// Sigmund's own memory table, DANZSTAK-Sigmund (docs/sigmund-training/finder.md Part 3, slice 3a). Offline, with a fake
// store: a key for each row of the spec's table; no item ever holds an address, a phone number or page text, nested or
// not; ties are host to host; TTL on look logs (2 years) and run logs (180 days); a search rests after 3 empty uses; a
// refusing site rests 90 days; the owner's correction is read before the judge and wins; a place checked by hand is not
// read again before its recheck date. (The members' chat memory is test-sigmund-memory.cjs.)
const assert = require("node:assert/strict");
const fs = require("node:fs");

class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class PutItemCommand extends Command {}
class BatchGetItemCommand extends Command {}
class QueryCommand extends Command {}

(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-memory-table.mjs");
  const NOW = Date.parse("2026-12-13T03:00:00.000Z"), DAY = 86400000;
  const refused = (fn, why) => assert.throws(fn, error => error instanceof M.MemoryRefused && (!why || error.why === why), why || "refused");

  // Constants the spec names.
  assert.equal(M.MEMORY_TABLE, "DANZSTAK-Sigmund");
  assert.equal(M.TEXT_MAX, 500);
  assert.equal(M.LOG_DAYS, 730, "look logs: 2 years");
  assert.equal(M.RUN_DAYS, 180);
  assert.equal(M.RECHECK_DAYS, 30, "the 30-day recheck");
  assert.equal(M.SEARCH_EMPTY_USES, 3);
  assert.equal(M.SEARCH_REST_DAYS, 60);
  assert.equal(M.SITE_REST_DAYS, 90);
  assert.deepEqual(M.CORRECTIONS, ["closed", "wrong_kind", "wrong_city", "never"]);
  assert.deepEqual(M.REFUSED_STATUSES, [403, 429]);

  // Keys: one for each row of the spec's table.
  const k = M.keys, at = "2026-12-13T03:00:00.000Z";
  assert.deepEqual(k.placeNow("https://www.Club.example/events"), { pk: "place#club.example", sk: "now" }, "a host, never a page or www");
  assert.deepEqual(k.placeLog("club.example", NOW), { pk: "place#club.example", sk: `log#${at}` });
  assert.deepEqual(k.placeOwner("club.example"), { pk: "place#club.example", sk: "owner" });
  assert.deepEqual(k.placeTie("club.example", "shop.example"), { pk: "place#club.example", sk: "tie#shop.example" });
  assert.deepEqual(k.taskCard("0123456789ab"), { pk: "task#0123456789ab", sk: "card" });
  assert.deepEqual(k.taskProgress("0123456789ab"), { pk: "task#0123456789ab", sk: "progress" });
  assert.deepEqual(k.lessonSearch("club", "Berlin", "techno club {city}"), { pk: "lesson#search", sk: "club#Berlin#techno club {city}" });
  assert.deepEqual(k.lessonCity("outlet", "Paris"), { pk: "lesson#city", sk: "outlet#Paris" });
  assert.deepEqual(k.lessonSite("radio.example"), { pk: "lesson#site", sk: "radio.example" });
  for (const part of ["cities", "lanes", "templates", "cursor#club", "cursor#radio_stations"]) assert.deepEqual(k.brain(part), { pk: "brain", sk: part });
  assert.deepEqual(k.brainHistory(NOW), { pk: "brain#history", sk: at });
  assert.deepEqual(k.dayUsage("2026-12-13"), { pk: "day#2026-12-13", sk: "usage" });
  assert.deepEqual(k.runLog(NOW), { pk: "run#2026-12-13", sk: at });
  assert.deepEqual(k.settingsSwitch(), { pk: "settings", sk: "switch" });
  refused(() => k.placeNow("Not A Host"), "not a host");
  refused(() => k.taskCard("../other"), "bad task id");
  refused(() => k.lessonSearch("lodging", "Berlin", "x"), "unknown lane");
  refused(() => k.lessonSearch("club", "Berlin#now", "x"), "bad city");
  refused(() => k.brain("secrets"), "unknown brain part");
  refused(() => k.dayUsage("2026-02-30"), "bad date");
  refused(() => M.guardItem({ pk: "sigmund#seen:club.example", sk: "now" }), "not one of the table's rows");
  refused(() => M.guardItem({ pk: "place#club.example", sk: "anything" }), "not one of the table's rows");

  // The guard: no address, no phone number, no page text, anywhere in an item, nested values and field names included.
  const run = (report = {}) => M.runLogItem(NOW, report);
  assert.ok(M.guardItem(run({ searches: 60, codes: { OK: 3 }, stopped: "CAP", at })), "counts pass");
  const addresses = ["desk@example.com", "Desk@Example.COM", "mailto:desk", "desk%40example.com", "desk&#64;example.com", "desk [at] example [dot] com", "desk(at)example.com", "write to desk @ example.com".replace(" @ ", "@")];
  for (const value of addresses) {
    refused(() => M.guardItem(run({ note: value })), "an email address");
    refused(() => M.guardItem(run({ deep: { list: [1, { inner: [value] }] } })), "an email address");
  }
  refused(() => M.guardItem(run({ ["desk@example.com"]: 1 })), "an email address in a field name");
  for (const value of ["+1 415 555 0100", "(415) 555-0100", "030/5550100", "+33 1 55 55 01 00", "0039 055 555 0100", "tel:5550100", "call 5550100 today"]) {
    refused(() => M.guardItem(run({ note: value })), "a phone number");
    refused(() => M.guardItem(run({ deep: [[{ note: value }]] })), "a phone number");
  }
  refused(() => M.guardItem(run({ page: "x".repeat(501) })), "page text");
  refused(() => M.guardItem(run({ pages: [{ words: "y".repeat(2000) }] })), "page text");
  assert.ok(M.guardItem(run({ longest: "z".repeat(500) })), "500 characters is still short");
  for (const field of ["email", "emails", "to", "phone", "contactName", "contactEmail", "person", "firstName", "text", "html", "body", "snippet"]) {
    refused(() => M.guardItem(run({ [field]: "" })), "a contact, person or page field");
  }
  // A run's report counts the judge's codes, PERSON among them: a code names a count, never a contact field (the run
  // log holds every code; the guard refused PERSON until the 3b check below found it). Only the exact code passes.
  assert.doesNotThrow(() => M.guardItem(run({ codes: { OK: 2, PERSON: 1, NO_INTAKE: 3 } })));
  refused(() => M.guardItem(run({ codes: { Person: 1 } })), "a contact, person or page field");
  refused(() => M.guardItem(run({ codes: { PERSON: "write to booking@club.example" } })), "an email address");
  // Not phone numbers: times, dates, task ids in a key, page addresses, counts.
  assert.ok(M.guardItem(M.placeLogItem({ host: "club.example", at: NOW, code: "OK", verdict: "verified" })));
  assert.ok(M.guardItem(M.taskProgressItem("123456789012", { searched: 1234567, id: "123456789012" }, NOW)), "a task id is not a phone");
  assert.ok(M.guardItem(run({ page: "https://club.example/?page_id=12345678", when: "2026-12-13T03:00:00.000Z", day: "2026-12-13" })));
  refused(() => M.guardItem(run({ page: "https://club.example/contact?to=desk@example.com" })), "an email address");
  // The refusal never repeats what it refused.
  try { M.guardItem(run({ note: "desk@example.com" })); assert.fail("refused"); } catch (error) { assert.ok(!/desk|example/.test(error.message)); }
  try { M.guardItem(run({ note: "+1 415 555 0100" })); assert.fail("refused"); } catch (error) { assert.ok(!/415|555/.test(error.message)); }

  // place#<host> / now: the latest look, recheckAfter 30 days unless the judge's code says longer; the page it was read
  // on must be the place's own.
  const look = M.placeNowItem({ host: "club.example", kind: "club", code: "OK", reason: "  active,   takes bookings ", at: NOW, foundVia: "link:promoter.example", contactVerdict: "verified", contactCheckedAt: NOW, readOn: "https://www.club.example/booking" });
  assert.equal(look.recheckAfter, new Date(NOW + 30 * DAY).toISOString());
  assert.equal(look.reason, "active, takes bookings");
  assert.equal(look.foundBy, "sigmund");
  assert.ok(!("expiresAt" in look), "the latest look is kept");
  assert.equal(M.placeNowItem({ host: "club.example", code: "PLATFORM", at: NOW }).recheckAfter, new Date(NOW + 365 * DAY).toISOString());
  assert.equal(M.placeNowItem({ host: "club.example", at: NOW, foundBy: "claude-day-verifier", foundVia: "hand" }).recheckAfter, new Date(NOW + 30 * DAY).toISOString(), "a hand check: 30 days");
  assert.equal(M.placeNowItem({ host: "club.example", reason: "r".repeat(900), at: NOW }).reason.length, M.REASON_MAX);
  refused(() => M.placeNowItem({ host: "club.example", readOn: "https://other.example/contact", at: NOW }), "a page that is not the place's own");
  refused(() => M.placeNowItem({ host: "club.example", kind: "lodging", at: NOW }), "unknown kind");
  refused(() => M.placeNowItem({ host: "club.example", code: "MAYBE", at: NOW }), "unknown judge code");
  refused(() => M.placeNowItem({ host: "club.example", foundBy: "someone", at: NOW }), "unknown finder");
  refused(() => M.placeNowItem({ host: "club.example", foundVia: "a friend", at: NOW }), "unknown way it was found");
  refused(() => M.guardItem(M.placeNowItem({ host: "club.example", reason: "write to desk@example.com", at: NOW })), "an email address");

  // TTL: each look's log 2 years, each run log 180 days, in epoch seconds.
  const logItem = M.placeLogItem({ host: "club.example", at: NOW, code: "OK", verdict: "verified" });
  assert.deepEqual(Object.keys(logItem).sort(), ["code", "expiresAt", "pk", "sk", "verdict"], "a log holds the code and the verdict only");
  assert.equal(logItem.expiresAt, Math.floor(NOW / 1000) + 730 * 86400);
  assert.equal(run().expiresAt, Math.floor(NOW / 1000) + 180 * 86400);
  assert.ok(Number.isInteger(logItem.expiresAt) && logItem.expiresAt < 1e11, "seconds, not milliseconds");

  // Ties: organisations only, host to host.
  const tie = M.tieItem({ host: "club.example", other: "https://shop.example/", tie: "sells_tickets_for", readOn: "https://club.example/tickets", at: NOW });
  assert.deepEqual([tie.pk, tie.sk, tie.tie], ["place#club.example", "tie#shop.example", "sells_tickets_for"]);
  assert.ok(M.guardItem(tie));
  refused(() => M.tieItem({ host: "club.example", other: "Some Person", tie: "books_at", at: NOW }), "not a host");
  refused(() => M.tieItem({ host: "club.example", other: "instagram.com", tie: "books_at", at: NOW }), "a tie to a person or a platform, not an organisation");
  refused(() => M.tieItem({ host: "club.example", other: "www.club.example", tie: "books_at", at: NOW }), "a tie to itself");
  refused(() => M.tieItem({ host: "club.example", other: "shop.example", tie: "friend_of", at: NOW }), "unknown tie");
  refused(() => M.guardItem({ pk: "place#club.example", sk: "tie#facebook.com", tie: "plays", at }), "a tie to a person or a platform, not an organisation");
  refused(() => M.guardItem({ ...tie, person: "" }), "a contact, person or page field");

  // The rest of the rows.
  assert.deepEqual(M.ownerCorrectionItem({ host: "club.example", correction: "wrong_kind", kind: "record_shop", at: NOW }), { pk: "place#club.example", sk: "owner", correction: "wrong_kind", at, by: "owner", kind: "record_shop" });
  assert.equal(M.ownerCorrectionItem({ host: "club.example", correction: "wrong_city", city: " Lyon ", at: NOW }).city, "Lyon");
  refused(() => M.ownerCorrectionItem({ host: "club.example", correction: "wrong_kind", at: NOW }), "the right kind is missing");
  refused(() => M.ownerCorrectionItem({ host: "club.example", correction: "delete", at: NOW }), "unknown correction");
  assert.deepEqual(M.dayUsageItem("2026-12-13", { brave: 61, judge: 2.7, usd: 0.3051, note: "x", pk: 1, nested: { a: 1 } }), { pk: "day#2026-12-13", sk: "usage", brave: 61, judge: 2, usd: 0.305 }, "counts only");
  assert.deepEqual(M.switchItem({ enabled: true, at: NOW, by: "owner" }), { pk: "settings", sk: "switch", finderEnabled: true, at, by: "owner" });
  assert.equal(M.switchItem({ enabled: "yes", at: NOW, by: "owner" }).finderEnabled, false, "only true switches it on");
  refused(() => M.switchItem({ enabled: true, at: NOW, by: "someone" }), "unknown editor");
  const brain = M.brainItem("cities", [{ name: "Berlin", country: "DE", cc: "DE" }, { name: "Paris", country: "FR", cc: "FR" }], NOW, "owner");
  assert.ok(M.guardItem(brain), "a city's name is not a person's");
  assert.deepEqual(M.brainHistoryItem("cities", brain.value, NOW, "owner").part, "cities");
  assert.ok(M.guardItem(M.taskCardItem("0123456789ab", { job: "find", kinds: ["club"], places: ["Lisbon"], words: "techno clubs in Lisbon" }, NOW)));
  refused(() => M.guardItem(M.taskCardItem("0123456789ab", { words: "w".repeat(501) }, NOW)), "page text");

  // A search used 3 times in a row with nothing new rests 60 days; anything new resets the count.
  let lesson = null;
  const use = (found, when) => (lesson = M.searchLesson(lesson, { lane: "club", city: "Berlin", template: "techno club {city}", at: when, found, kept: found }));
  use(0, NOW); use(0, NOW + DAY);
  assert.equal(lesson.emptyInRow, 2); assert.ok(!M.resting(lesson, NOW + DAY));
  use(2, NOW + 2 * DAY);
  assert.equal(lesson.emptyInRow, 0, "a search that found something starts again");
  use(0, NOW + 3 * DAY); use(0, NOW + 4 * DAY); assert.ok(!M.resting(lesson, NOW + 4 * DAY));
  use(0, NOW + 5 * DAY);
  assert.equal(lesson.restUntil, new Date(NOW + 65 * DAY).toISOString(), "3 empty uses: 60 days off");
  assert.ok(M.resting(lesson, NOW + 64 * DAY)); assert.ok(!M.resting(lesson, NOW + 66 * DAY));
  assert.deepEqual([lesson.uses, lesson.found, lesson.kept, lesson.emptyInRow], [6, 2, 2, 0]);
  // A city: places per search, used up when every search of its lane rests.
  const city = M.cityLesson(M.cityLesson(null, { lane: "club", city: "Berlin", at: NOW, searches: 3, found: 2 }), { lane: "club", city: "Berlin", at: NOW, searches: 1, found: 0, usedUp: M.cityUsedUp([lesson], NOW + 6 * DAY) });
  assert.deepEqual([city.searches, city.found, city.perSearch], [4, 2, 0.5]);
  assert.equal(city.restUntil, new Date(NOW + 60 * DAY).toISOString());
  assert.equal(M.cityUsedUp([], NOW), false);

  // A site that refused us (403, 429, robots.txt) rests 90 days; one that was down only counts.
  assert.deepEqual([403, 429, 404, 500, 0].map(M.siteOutcome), ["refused", "refused", "", "down", "down"]);
  let site = M.siteLesson(null, { host: "radio.example", at: NOW, outcome: "down" });
  assert.equal(site.restUntil, ""); assert.equal(site.down, 1);
  site = M.siteLesson(site, { host: "radio.example", at: NOW, outcome: "refused" });
  assert.equal(site.restUntil, new Date(NOW + 90 * DAY).toISOString());
  assert.deepEqual(M.mayRead(NOW + 89 * DAY, { site }), { read: false, why: "site-rests" });
  assert.deepEqual(M.mayRead(NOW + 91 * DAY, { site }), { read: true, why: "" });
  assert.equal(M.siteLesson(null, { host: "radio.example", at: NOW, outcome: "robots" }).restUntil, new Date(NOW + 90 * DAY).toISOString());
  refused(() => M.siteLesson(null, { host: "radio.example", at: NOW, outcome: "slow" }), "unknown site outcome");

  // The owner's correction wins over the judge; Closed and Never mean the judge is not asked.
  const judged = { code: "OK", sure: true, kind: "club", name: "Club", city: "Paris", country: "FR" };
  assert.deepEqual(M.applyCorrection(null, judged), { ...judged, by: "judge" });
  assert.equal(M.applyCorrection(null, null), null);
  assert.deepEqual(M.applyCorrection({ correction: "wrong_kind", kind: "record_shop" }, judged), { ...judged, kind: "record_shop", by: "owner", correction: "wrong_kind" });
  assert.deepEqual(M.applyCorrection({ correction: "wrong_city", city: "Lyon" }, judged), { ...judged, city: "Lyon", by: "owner", correction: "wrong_city" });
  assert.equal(M.applyCorrection({ correction: "wrong_kind", kind: "record_shop" }, { ...judged, code: "STALE" }).code, "STALE", "the judge still decides what the owner didn't");
  for (const correction of ["closed", "never"]) {
    assert.ok(M.skipsJudge({ correction }));
    const out = M.applyCorrection({ correction }, judged);
    assert.equal(out.by, "owner"); assert.equal(out.keep, false); assert.notEqual(out.code, "OK");
    assert.equal(M.mayRead(NOW + 1000 * DAY, { owner: { correction } }).read, false, `${correction}: never read again`);
  }

  // A place checked by hand (or by him) is not read again before its recheck date.
  const hand = M.placeNowItem({ host: "shop.example", kind: "record_shop", at: NOW, foundBy: "claude-night-stalker", foundVia: "hand", contactVerdict: "verified" });
  assert.deepEqual(M.mayRead(NOW + 29 * DAY, { place: hand }), { read: false, why: "recheck" });
  assert.deepEqual(M.mayRead(NOW + 31 * DAY, { place: hand }), { read: true, why: "" });

  // The memory over a store: every write goes through the guard (a test scans every write), reads come back.
  const items = new Map(), writes = [], id = key => `${key.pk}|${key.sk}`;
  const store = {
    async get(key) { return items.get(id(key)) || null; },
    async getMany(list) { return list.map(key => items.get(id(key))).filter(Boolean).reverse(); },
    async put(item) { writes.push(JSON.parse(JSON.stringify(item))); items.set(id(item), item); },
    async query(pk, { prefix = "", limit = 50 } = {}) { return [...items.values()].filter(item => item.pk === pk && item.sk.startsWith(prefix)).slice(0, limit); }
  };
  let clock = NOW;
  const memory = M.createSigmundMemory({ store, clock: () => clock });
  assert.deepEqual(await memory.mayRead("club.example"), { read: true, why: "" }, "a place he never saw");
  await memory.rememberLook({ host: "club.example", kind: "club", code: "OK", foundVia: "search", contactVerdict: "verified", readOn: "https://club.example/contact" });
  assert.equal((await memory.place("club.example")).place.code, "OK");
  assert.equal((await memory.logs("club.example")).length, 1, "a log for the look");
  assert.deepEqual(await memory.mayRead("club.example"), { read: false, why: "recheck" });
  clock += 31 * DAY;
  assert.deepEqual(await memory.mayRead("club.example"), { read: true, why: "" });
  // Read before the judge: Never means the judge is never called; a kind correction wins over its answer.
  let asked = 0;
  const ask = async () => { asked += 1; return judged; };
  await memory.correct("club.example", { correction: "never" });
  assert.equal((await memory.judge("club.example", ask)).code, "NEVER"); assert.equal(asked, 0, "the judge is not asked");
  assert.deepEqual(await memory.mayRead("club.example"), { read: false, why: "never" });
  await memory.correct("club.example", { correction: "wrong_kind", kind: "promoter" });
  assert.equal((await memory.judge("club.example", ask)).kind, "promoter"); assert.equal(asked, 1);
  assert.equal((await memory.judge("other.example", ask)).by, "judge");
  await memory.addTie({ host: "club.example", other: "promoter.example", tie: "presents", readOn: "https://club.example/events" });
  assert.equal((await memory.ties("club.example"))[0].sk, "tie#promoter.example");
  for (let n = 0; n < 3; n += 1) await memory.searchUsed({ lane: "outlet", city: "Paris", template: "music zine {city}", found: 0 });
  assert.ok(M.resting(await store.get(k.lessonSearch("outlet", "Paris", "music zine {city}")), clock));
  await memory.siteAnswered("radio.example", "robots");
  assert.deepEqual(await memory.mayRead("radio.example"), { read: false, why: "site-rests" });
  await memory.cityUsed({ lane: "outlet", city: "Paris", found: 1 });
  await memory.logRun(clock, { searches: 60, saved: { club: 2 } });
  await assert.rejects(memory.write(run({ note: "desk@example.com" })), M.MemoryRefused);
  await assert.rejects(memory.addTie({ host: "club.example", other: "linktr.ee", tie: "plays" }), M.MemoryRefused);
  await assert.rejects(memory.rememberLook({ host: "club.example", reason: "call +1 415 555 0100" }), M.MemoryRefused);
  const before = writes.length;
  await assert.rejects(memory.write({ pk: "place#club.example", sk: "now", body: "<html>" }), M.MemoryRefused);
  assert.equal(writes.length, before, "a refused item never reaches the store");
  // Every write that reached the store: no address, no phone number, no string over 500 characters.
  assert.equal(writes.length, 11, "the look and its log, 2 corrections, a tie, 3 searches, a site, a city, a run");
  const strings = value => (value && typeof value === "object" ? Object.entries(value).flatMap(([field, inner]) => [field, ...strings(inner)]) : typeof value === "string" ? [value] : []);
  for (const item of writes) for (const value of strings(item)) {
    assert.ok(!/@|mailto:|tel:/i.test(value), "no address in a write");
    assert.ok(value.length <= 500, "no page text in a write");
    assert.ok(!/\+?\d(?:[\s().\/-]{0,2}\d){6,14}/.test(value.replace(/\d{4}-\d{2}-\d{2}(T[\d:.]+Z)?/g, "")), "no phone number in a write");
  }
  assert.ok(writes.filter(item => item.sk.startsWith("log#") || item.pk.startsWith("run#")).every(item => Number.isInteger(item.expiresAt)), "TTL on every log and run");

  // DynamoDB, injected: the table's own name, the guard on put, items marshalled both ways, batch reads retried.
  const sent = [], table = new Map();
  let unprocessedOnce = true;
  const db = { async send(command) {
    sent.push(command);
    const input = command.input;
    if (command instanceof PutItemCommand) { table.set(`${input.Item.pk.S}|${input.Item.sk.S}`, input.Item); return {}; }
    if (command instanceof GetItemCommand) return { Item: table.get(`${input.Key.pk.S}|${input.Key.sk.S}`) };
    if (command instanceof BatchGetItemCommand) {
      const wanted = input.RequestItems["DANZSTAK-Sigmund"].Keys;
      if (unprocessedOnce && wanted.length > 1) { unprocessedOnce = false; return { Responses: { "DANZSTAK-Sigmund": [table.get(`${wanted[0].pk.S}|${wanted[0].sk.S}`)].filter(Boolean) }, UnprocessedKeys: { "DANZSTAK-Sigmund": { Keys: wanted.slice(1) } } }; }
      return { Responses: { "DANZSTAK-Sigmund": wanted.map(key => table.get(`${key.pk.S}|${key.sk.S}`)).filter(Boolean) } };
    }
    if (command instanceof QueryCommand) return { Items: [...table.values()].filter(item => item.pk.S === input.ExpressionAttributeValues[":pk"].S && item.sk.S.startsWith(input.ExpressionAttributeValues[":prefix"]?.S || "")) };
    throw new Error("unexpected command");
  } };
  const dynamo = M.dynamoMemoryStore({ db, commands: { GetItemCommand, PutItemCommand, BatchGetItemCommand, QueryCommand } });
  const live = M.createSigmundMemory({ store: dynamo, clock: () => NOW });
  await live.rememberLook({ host: "zine.example", kind: "outlet", code: "OK", contactVerdict: "none-on-site" });
  await live.correct("zine.example", { correction: "wrong_city", city: "Lyon" });
  await live.logRun(NOW, { searches: 3, codes: { OK: 1 }, dryRun: true, nothing: null });
  assert.ok(sent.every(command => command.input.TableName === "DANZSTAK-Sigmund" || command.input.RequestItems?.["DANZSTAK-Sigmund"]), "only its own table");
  const saved = table.get(`run#2026-12-13|${at}`);
  assert.deepEqual(saved.report, { M: { searches: { N: "3" }, codes: { M: { OK: { N: "1" } } }, dryRun: { BOOL: true }, nothing: { NULL: true } } });
  assert.equal(saved.expiresAt.N, String(Math.floor(NOW / 1000) + 180 * 86400));
  const known = await live.place("zine.example");
  assert.equal(known.place.kind, "outlet"); assert.equal(known.owner.city, "Lyon"); assert.equal(known.site, null);
  assert.ok(sent.filter(command => command instanceof BatchGetItemCommand).length >= 2, "unprocessed keys are asked again");
  assert.equal((await live.logs("zine.example")).length, 1);
  await assert.rejects(dynamo.put(run({ note: "desk@example.com" })), M.MemoryRefused, "the store guards on its own too");
  assert.equal(table.size, 4);
  assert.deepEqual(M.unmarshal(M.marshal({ a: [1, "b", true, null, { c: 2 }] })), { a: [1, "b", true, null, { c: 2 }] });

  // The module: no AWS SDK at the top, nothing that sends, no Scan or delete.
  const source = fs.readFileSync("infrastructure/auth-api/sigmund-memory-table.mjs", "utf8");
  assert.ok(!/@aws-sdk/.test(source), "no AWS SDK import; the client and commands are passed in");
  assert.ok(!/Scan|Delete/.test(source.replace(/^\s*\/\/.*$/gm, "")), "no scan and no delete");
  assert.ok(!/client-ses|SendEmail|SendRawEmail|nodemailer|smtp|console\.log/i.test(source));

  // ===== The watch's rows (SIGMUND-WATCH part 2): a site as he last read it, and a mention kept once =====
  {
    const W = await import("./infrastructure/auth-api/sigmund-watch.mjs");
    assert.deepEqual(M.keys.siteNow("https://www.Zine.example/x"), { pk: "site#zine.example", sk: "now" }, "a host, never a page or www");
    const fp = W.pathFingerprint("https://news.zine.example/a");
    assert.deepEqual(M.keys.mention("zine.example", fp), { pk: "mention#zine.example", sk: `path#${fp}` });
    refused(() => M.keys.mention("zine.example", "../x"));
    refused(() => M.keys.siteNow("Not A Host"), "not a host");
    const site = M.siteNowItem({ host: "zine.example", kinds: ["sent", "read"], firstAt: "2026-12-01T00:00:00Z", lastAt: "2026-12-10T00:00:00Z", lastReadAt: NOW, state: "moved", movedTo: "https://newzine.example/", mentions: 2 });
    assert.deepEqual(site, { pk: "site#zine.example", sk: "now", host: "zine.example", kinds: ["sent", "read"], firstAt: "2026-12-01T00:00:00.000Z", lastAt: "2026-12-10T00:00:00.000Z", lastReadAt: "2026-12-13T03:00:00.000Z", state: "moved", movedTo: "newzine.example", mentions: 2, change: "", changeWhy: "", changedAt: "" });
    assert.ok(M.guardItem(site), "a watched site passes the guard");
    refused(() => M.siteNowItem({ host: "zine.example", lastReadAt: NOW, state: "hacked" }), "unknown watch state");
    refused(() => M.siteNowItem({ host: "zine.example", lastReadAt: NOW, state: "read", kinds: ["Sent Mail"] }), "bad touch kinds");
    refused(() => M.siteNowItem({ host: "zine.example", lastReadAt: NOW, state: "moved", movedTo: "editor@newzine.example" }), "moved to something that is not a host");
    const row = { host: "zine.example", page: "https://news.zine.example/a", title: "DanzStak  opens\nits doors", term: "DanzStak", foundAt: NOW };
    const mention = M.mentionItem({ ...row, fp });
    assert.deepEqual(mention, { pk: "mention#zine.example", sk: `path#${fp}`, host: "zine.example", page: "https://news.zine.example/a", title: "DanzStak opens its doors", term: "DanzStak", foundAt: "2026-12-13T03:00:00.000Z" });
    assert.ok(M.guardItem(mention), "a mention passes the guard: no quote, no address");
    refused(() => M.mentionItem({ ...row, fp, page: "https://other.example/a" }), "a page that is not the site's own");
    refused(() => M.mentionItem({ ...row, fp, page: "http://zine.example/a" }), "a page that is not the site's own");
    assert.equal(M.mentionItem({ ...row, fp, title: "x".repeat(300) }).title.length, 120);

    // keepMention: "new" the first time, "known" after; a title the guard refuses is dropped, the mention kept without it.
    const items = new Map(), id = key => `${key.pk}|${key.sk}`, puts = [];
    const store = { async get(key) { return items.get(id(key)) || null; }, async getMany() { return []; }, async put(item) { puts.push(item); items.set(id(item), item); }, async query() { return []; } };
    const memory = M.createSigmundMemory({ store, clock: () => NOW });
    assert.equal(await memory.keepMention(row), "new");
    assert.equal(await memory.keepMention(row), "known", "a page is kept once");
    assert.equal(puts.length, 1);
    assert.equal(await memory.keepMention({ ...row, page: "https://zine.example/b", title: "Call DanzStak on +1 415 555 0100" }), "new");
    assert.equal(puts.at(-1).title, "", "a phone number in a title is never kept; the mention is");
    await memory.watchedSite({ host: "zine.example", kinds: ["sent"], lastReadAt: NOW, state: "read", mentions: 2 });
    assert.equal(puts.at(-1).pk, "site#zine.example");
    for (const item of puts) assert.ok(M.guardItem(item), "every write passes the guard");
  }

  console.log("test-sigmund-memory-table: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
