"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// A tight database, addresses that aren't verified (owner 2026-12-13: "make a tight dbase"; spec 49 Part 6d). The
// owner's rule: an address is kept only when verified on the place's own site, never a free-mail or maybe-person one.
// Only what that rule already settles is moved out, only on the owner's two taps, only while the row still holds the
// same unverified address. Never checked: Sigmund re-checks. Blocked: the owner's call. Held places and rows sent the
// release: never touched. No address leaves the server.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const H = await import("./infrastructure/auth-api/directory-health.mjs");
  const A = await import("./infrastructure/auth-api/address-moveout.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const NOW = Date.parse("2026-12-13T12:00:00Z");
  const row = (key, fields) => ({ venueKey: { S: key }, ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { S: value }])) });
  const club = (key, fields) => row(key, { kind: "club", name: `Club ${key}`, locality: "Springfield", country: "US", website: `https://${key}.example/`, ...fields });

  const items = [
    row("meta-club-stats", { email: "x@meta.example" }),
    club("rejected01", { email: "a@rejected01.example", contactVerdict: "not-on-site", status: "rejected" }),
    club("verified01", { email: "booking@verified01.example", contactVerdict: "verified" }),
    club("noemail01", { contactVerdict: "not-on-site" }),
    // Moved out: what the rule already settles.
    club("free01", { email: "bookings.club@gmail.com" }),
    club("free02", { email: "club@isp-mail.example", contactVerdict: "free-mail" }),
    club("free03", { email: "club@hotmail.co.uk", contactVerdict: "blocked" }),
    club("person01", { email: "j.doe@person01.example", contactVerdict: "maybe-person" }),
    club("notsite01", { email: " Info@NotSite01.example ", contactVerdict: "not-on-site" }),
    club("nonesite01", { email: "info@nonesite01.example", contactVerdict: "none-on-site" }),
    club("down01", { email: "info@down01.example", contactVerdict: "site-down" }),
    club("nomx01", { email: "info@nomx01.example", contactVerdict: "no-mx" }),
    club("bounce01", { email: "info@bounce01.example", contactVerdict: "bounced" }),
    // Counted, not moved: blocked (the owner's call), never checked (Sigmund re-checks), another verdict.
    club("blocked01", { email: "info@blocked01.example", contactVerdict: "blocked" }),
    club("recheck01", { email: "info@recheck01.example" }),
    club("recheck02", { email: "info@recheck02.example", website: "" }),
    club("lodging01", { kind: "lodging", email: "desk@lodging01.example", contactVerdict: "wrong-type" }),
    // Never touched: held for the lawyer (even a free-mail address there), and a row sent the release.
    club("held01", { email: "info@held01.example", contactVerdict: "not-on-site", country: "DE" }),
    club("held02", { email: "club@gmail.com", locality: "Berlin", country: "" }),
    club("sent01", { email: "info@sent01.example", contactVerdict: "not-on-site", invitedAt: "2026-12-11T09:00:00.000Z" })
  ];
  const plan = H.planAddresses(items);
  assert.deepEqual(plan.moves, [
    { key: "free01", was: "bookings.club@gmail.com", why: "free-mail" },
    { key: "free02", was: "club@isp-mail.example", why: "free-mail" },
    { key: "free03", was: "club@hotmail.co.uk", why: "free-mail" },
    { key: "person01", was: "j.doe@person01.example", why: "maybe-person" },
    { key: "notsite01", was: " Info@NotSite01.example ", why: "not-on-site" },
    { key: "nonesite01", was: "info@nonesite01.example", why: "none-on-site" },
    { key: "down01", was: "info@down01.example", why: "site-down" },
    { key: "nomx01", was: "info@nomx01.example", why: "no-mx" },
    { key: "bounce01", was: "info@bounce01.example", why: "bounced" }
  ], "the address exactly as stored, so the guard matches it");
  assert.deepEqual({ ...plan, moves: undefined }, {
    moveOut: { total: 9, "free-mail": 3, "maybe-person": 1, "not-on-site": 1, "none-on-site": 1, "site-down": 1, "no-mx": 1, bounced: 1 },
    recheck: { withSite: 1, noSite: 1 }, blocked: 1, held: 2, sent: 1, other: { "wrong-type": 1 }, moves: undefined
  });

  // The daily count: the same split on Addresses not verified; never an address or a key.
  const report = H.directoryHealth(items, { now: NOW });
  assert.equal(report.lines.unverified, 16, "every address on a row that isn't verified");
  assert.deepEqual(report.detail.addresses, Object.fromEntries(Object.entries(plan).filter(([name]) => name !== "moves")), "the same split, without the addresses");
  assert.ok(!JSON.stringify(report).includes("@"), "no address in the report");
  assert.ok(!JSON.stringify(report).includes("notsite01"), "no key in the report");

  // The move: one read (the count's fields), then one guarded write a row, never more than 16 at a time.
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
  const mover = (db, extra = {}) => A.createAddressMoveOut({ db, commands, tables: { directory: "DIR" }, clock: () => clockNow, ...extra });
  let db = makeDb();
  let done = await mover(db).moveOut({ deadline: NOW + 20000 });
  assert.deepEqual(done, { moveOut: 9, byWhy: { "free-mail": 3, "maybe-person": 1, "not-on-site": 1, "none-on-site": 1, "site-down": 1, "no-mx": 1, bounced: 1 }, recheck: 2, blocked: 1, held: 2, sent: 1, done: 9, changed: 0, failed: 0, left: 0 });
  assert.ok(!JSON.stringify(done).includes("@"), "no address comes back");
  const scans = db.sent.filter(command => command.name === "ScanCommand");
  assert.deepEqual([...new Set(scans.map(command => command.input.Segment))].sort(), [0, 1, 2, 3], "four parts read side by side");
  assert.deepEqual(Object.values(scans[0].input.ExpressionAttributeNames).sort(), [...H.HEALTH_FIELDS].sort(), "the daily count's fields, nothing else");
  const writes = db.sent.filter(command => command.name === "UpdateItemCommand").map(command => command.input);
  assert.deepEqual(writes.map(input => input.Key.venueKey.S).sort(), plan.moves.map(move => move.key).sort(), "only the rows to move");
  for (const input of writes) {
    const move = plan.moves.find(entry => entry.key === input.Key.venueKey.S);
    assert.equal(input.TableName, "DIR");
    assert.equal(input.UpdateExpression, "REMOVE #e SET #why = :why, #at = :at", "the address and nothing else leaves; why and when are kept");
    assert.equal(input.ConditionExpression, "attribute_exists(#vk) AND #e = :was AND (attribute_not_exists(#v) OR #v <> :verified)", "only while the row holds the same address, still not verified");
    assert.deepEqual(input.ExpressionAttributeNames, { "#vk": "venueKey", "#e": "email", "#v": "contactVerdict", "#why": "emailMovedOut", "#at": "emailMovedOutAt" });
    assert.deepEqual(input.ExpressionAttributeValues, { ":was": { S: move.was }, ":verified": { S: "verified" }, ":why": { S: move.why }, ":at": { S: "2026-12-13T12:00:00.000Z" } });
    assert.ok(!("ReturnValues" in input), "nothing comes back from the table");
  }
  assert.deepEqual([...A.MOVE_FIELDS], ["emailMovedOut", "emailMovedOutAt"]);
  for (const never of ["verified01", "blocked01", "recheck01", "recheck02", "lodging01", "held01", "held02", "sent01"]) assert.ok(!writes.some(input => input.Key.venueKey.S === never), `${never} is never written`);
  // An address that changed or was verified meanwhile is left as it is; a write that fails is counted, never retried blind.
  db = makeDb({ refuse: new Set(["notsite01"]), fail: new Set(["down01"]) });
  done = await mover(db).moveOut({ deadline: NOW + 20000 });
  assert.deepEqual([done.done, done.changed, done.failed, done.left], [7, 1, 1, 0]);
  // Never more than 16 writes at once.
  const many = Array.from({ length: 50 }, (_, index) => club(`many${String(index).padStart(4, "0")}`, { email: `info@many${index}.example`, contactVerdict: "not-on-site" }));
  db = makeDb({ rows: many });
  done = await mover(db).moveOut({ deadline: NOW + 20000 });
  assert.equal(done.done, 50);
  assert.equal(db.most(), A.MOVE_CONCURRENCY, "16 at a time");
  db = makeDb({ rows: many });
  await mover(db, { concurrency: 3 }).moveOut({ deadline: NOW + 20000 });
  assert.equal(db.most(), 3);
  // Out of time: stops, says how many are left, and the next tap goes on where it stopped.
  db = makeDb({ rows: many, tick: () => { clockNow += 1000; } });
  done = await mover(db).moveOut({ deadline: NOW + 2500 });
  assert.ok(done.done > 0 && done.left > 0 && done.done + done.left === 50, JSON.stringify(done));
  clockNow = NOW;
  // A read that runs out of time writes nothing.
  db = makeDb();
  const slowDb = { send: async command => { clockNow += 30000; return db.send(command); } };
  await assert.rejects(mover(slowDb).moveOut({ deadline: NOW + 20000 }), error => error.name === "MoveTimeout");
  assert.equal(db.sent.filter(command => command.name === "UpdateItemCommand").length, 0);
  clockNow = NOW;
  // The plan alone reads and writes nothing.
  db = makeDb();
  assert.deepEqual(await mover(db).plan({ deadline: NOW + 20000 }), { moveOut: 9, byWhy: { "free-mail": 3, "maybe-person": 1, "not-on-site": 1, "none-on-site": 1, "site-down": 1, "no-mx": 1, bounced: 1 }, recheck: 2, blocked: 1, held: 2, sent: 1 });
  assert.equal(db.sent.filter(command => command.name === "UpdateItemCommand").length, 0);
  const module = fs.readFileSync("infrastructure/auth-api/address-moveout.mjs", "utf8");
  assert.ok(!/PutItemCommand|DeleteItemCommand|BatchWriteItemCommand|TransactWrite/.test(module), "nothing is put or deleted");
  assert.equal((module.match(/UpdateExpression:/g) || []).length, 1, "one kind of write");
  assert.ok(!/console\.|fetch\(/.test(module), "nothing printed, nothing fetched");

  // The route: owner only, two-step on the page, counts back and never a row or an address.
  const printed = [], logged = [];
  let moved = 0;
  const make = ({ owner = true, moveFails = false } = {}) => O.createOps({
    authenticate: async () => ({ userId: owner ? "owner" : "member" }), ownerSubs: async () => ["owner"], corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    sha256: value => crypto.createHash("sha256").update(value).digest("hex"), clock: () => NOW, getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    print: line => printed.push(line), log: (...args) => logged.push(args.join(" ")),
    moveOutAddresses: async () => { moved += 1; if (moveFails) throw Object.assign(new Error("x"), { name: "MoveTimeout" }); return { moveOut: 9, byWhy: { "free-mail": 3 }, recheck: 2, blocked: 1, held: 2, sent: 1, done: 8, changed: 1, failed: 0, left: 0, moves: [{ key: "free01", was: "bookings.club@gmail.com" }] }; }
  });
  const call = (ops, method, body, extra = {}) => ops.handle({ headers: { origin: "https://danzstak.com" }, body, ...extra }, method, "/ops/tight");
  let answer = await call(make(), "POST", JSON.stringify({ action: "move-out-addresses" }));
  assert.equal(answer.statusCode, 200);
  assert.deepEqual(JSON.parse(answer.body), { done: 8, changed: 1, failed: 0, left: 0, moveOut: 9, recheck: 2, blocked: 1 }, "counts only");
  assert.ok(!answer.body.includes("@") && !answer.body.includes("free01"), "no address or key reaches the page");
  assert.deepEqual(printed.map(line => JSON.parse(line)), [{ ops: "move-out-addresses", done: 8, changed: 1, failed: 0, left: 0 }], "the log line is counts only");
  assert.equal((await call(make({ owner: false }), "POST", JSON.stringify({ action: "move-out-addresses" }))).statusCode, 403, "owner only");
  assert.equal((await make().handle({ headers: { origin: "https://evil.example" }, body: JSON.stringify({ action: "move-out-addresses" }) }, "POST", "/ops/tight")).statusCode, 403, "Admin's own origin only");
  assert.equal((await call(make(), "POST", JSON.stringify({ action: "delete-addresses" }))).statusCode, 400);
  assert.equal(moved, 1, "nothing moved on a refused call");
  answer = await call(make({ moveFails: true }), "POST", JSON.stringify({ action: "move-out-addresses" }));
  assert.equal(answer.statusCode, 503);
  assert.match(logged.join("\n"), /Addresses could not be moved out MoveTimeout/);
  assert.ok(!logged.join("\n").includes("@"));

  // Wiring: the server moves within the API's time; the page asks twice, then posts the one action.
  const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(source, /import \{ createAddressMoveOut \} from "\.\/address-moveout\.mjs";/);
  assert.match(source, /moveOutAddresses: \(\) => addressMoveOut\(\)\.moveOut\(\{ deadline: Date\.now\(\) \+ 22000 \}\)/);
  assert.match(source, /function addressMoveOut\(\) \{\r?\n  return createAddressMoveOut\(\{ db, commands: \{ ScanCommand, UpdateItemCommand \}, tables: \{ directory: venueDirectoryTable \} \}\);\r?\n\}/);
  assert.equal((source.match(/addressMoveOut\(\)/g) || []).length, 2, "built once, called only from the Admin route");
  const page = fs.readFileSync("assets/ops.js", "utf8");
  const button = page.slice(page.indexOf("function moveButton("), page.indexOf("function tightSection("));
  assert.match(button, /if \(!armed\) \{ armed = true; button\.textContent = t\("Tap again to move out \{n\} addresses"/, "the first tap only asks");
  assert.match(button, /api\("\/ops\/tight", \{ method: "POST", headers: \{ "content-type": "application\/json" \}, body: JSON\.stringify\(\{ action: "move-out-addresses" \}\) \}\)/);
  assert.match(page, /if \(line\.id === "unverified" && addresses\?\.moveOut\?\.total > 0\) node\.append\(moveButton\(addresses\.moveOut\.total\)\)/, "the button only when there is something to move");
  const tightWords = JSON.parse(page.match(/const TIGHT_WORDS = (\{.*?\});\r?\n/)[1]);
  for (const language of ["it", "fr", "es"]) for (const words of ["Move out {n}", "Re-check {n}", "Blocked {n}", "Move out {n} addresses", "Tap again to move out {n} addresses", "Moving out…", "Moved out {n}.", "Moved out {n}. {m} to go: tap Move out again.", "That didn't move out. Try again.", "Job: move out on your tap; Sigmund re-checks the rest"]) {
    assert.ok(tightWords[language][words], `${language}: ${words}`);
    for (const slot of words.match(/\{[a-z]\}/g) || []) assert.ok(tightWords[language][words].includes(slot), `${language}: ${words} keeps ${slot}`);
  }

  console.log("Addresses not verified: only what the owner's rule already settles (free mail, maybe-person, not or none on the place's own site, the place gone) is moved out, on the owner's two taps, only while the row holds the same unverified address; never checked and blocked are counted for Sigmund and the owner; held places and rows sent the release are never touched; no address leaves the server");
})().catch(error => { console.error(error); process.exit(1); });
