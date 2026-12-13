"use strict";
// A tight database, the country fill (owner 2026-12-13: "make a tight dbase"): a row with no country and no regions gets
// the country its own address names plainly, only when the owner taps Fill on Admin. Never from a town alone, a
// website's ending or a guess; only `country`, `countrySource` and `countryCheckedAt` are written, and only on a row that
// still has neither a country nor regions.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const C = await import("./infrastructure/auth-api/country-fill.mjs");
  const H = await import("./infrastructure/auth-api/directory-health.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const NOW = Date.parse("2026-12-13T12:00:00Z");

  // The rules: what each address says plainly, and why.
  const said = {
    "1 Main St, Springfield, USA": ["US", "country name"],
    "1 Main St, Springfield, United States": ["US", "country name"],
    "Via Roma 1, 40121 Bologna, Italia": ["IT", "country name"],
    "Rue 1, Genève, Svizzera": ["CH", "country name"],
    "Ring 2, Wien, Österreich": ["AT", "country name"],
    "1 Main St, Paris, TX 75460": ["US", "state and ZIP"],
    "1 Main St, Springfield, IL 62701-1234": ["US", "state and ZIP"],
    "Berwyn IL 60402": ["US", "state and ZIP"],
    "Wilmington, DE 19801": ["US", "state and ZIP"],
    "1 Main St, Tulsa, Oklahoma 74119": ["US", "state and ZIP"],
    "1 Peachtree St, Atlanta, Georgia 30303": ["US", "state and ZIP"],
    "1 Rue, Montréal, QC H2X 1Y4": ["CA", "province and postal code"],
    "1 King St, Toronto, ON M5H 2N2": ["CA", "province and postal code"],
    "1 Smith St, Fitzroy, VIC 3065": ["AU", "state and postcode"],
    "1 Hay St, Perth, WA 6000": ["AU", "state and postcode"],
    "1 High St, London E1 6AN": ["GB", "UK postcode"],
    "1 Oldham St, M1 1JN": ["GB", "UK postcode"],
    "1 Royal Ave, Belfast BT1 1FP": ["GB", "UK postcode"],
    "1 Grafton St, Dublin 2": ["IE", "Irish postcode"],
    "1 Camden St, D02 ET97": ["IE", "Irish postcode"],
    "1 Oliver Plunkett St, Cork T23 NYN8": ["IE", "Irish postcode"],
    "Rua 1 – Bom Retiro – CEP 02348-080 – São Paulo": ["BR", "Brazilian CEP"],
    "10 Rue Oberkampf, 75011 Paris": ["FR", "postcode and city"],
    "10 Rue X, 75011 Paris Cedex 11": ["FR", "postcode and city"],
    "1 Rue, 13003 Marseille (Friche Belle de Mai)": ["FR", "postcode and city"],
    "Via Zamboni 3, 40121 Bologna BO": ["IT", "postcode and city"],
    "Via Zamboni 3, 40121 Bologna (BO)": ["IT", "postcode and city"],
    "Straat 1, 1012 AB Amsterdam": ["NL", "postcode and city"],
    "Straat 1, 1053BA Amsterdam": ["NL", "postcode and city"],
    "ul. Mokotowska 2, 00-950 Warszawa": ["PL", "postcode and city"],
    "Rua 1, 4000-123 Porto": ["PT", "postcode and city"],
    "Gatan 1, 214 22 Malmö": ["SE", "postcode and city"],
    "Ulice 1, 603 00 Brno": ["CZ", "postcode and city"],
    "Hauptstr. 4, 70173 Stuttgart": ["DE", "postcode and city"],
    "Strasse 1, 8005 Zürich": ["CH", "postcode and city"],
    "Straat 1, 9000 Gent": ["BE", "postcode and city"],
    "Gata 1, 0656 Oslo": ["NO", "postcode and city"],
    "Gata 1, 101 Reykjavík": ["IS", "postcode and city"],
    "Strada 1, 040542 Bucharest (Halele Carol)": ["RO", "postcode and city"],
    "Calle 1, 08012 Barcelona": ["ES", "postcode and city"],
    "東京都渋谷区宇田川町13-17 ライズビル地下": ["JP", "local script"],
    "大阪市西区南堀江2-13-26": ["JP", "local script"],
    "서울특별시 마포구 신촌로4길 22-8": ["KR", "local script"],
    "臺北市萬華區西寧南路177號": ["TW", "local script"]
  };
  for (const [address, [country, why]] of Object.entries(said)) assert.deepEqual(C.countryFromAddress(address), { country, why }, address);
  // Not said plainly: left as it is.
  const unsaid = [
    "", null, undefined, "Berlin", "Paris", "Torino", "Buenos Aires", "1 Main St, Atlanta, Georgia", "1 Main St, St Helier, Jersey",
    "Somewhere, DE 10115", // a Berlin postcode behind Germany's code, not Delaware
    "1 Main, ME 81000", "Str, ID 10110", // not a ZIP of Maine or Idaho
    "Str, NSW 3000", "Str, ON H2X 1Y4", // a postcode of another state or province
    "1 Rue, Montréal, QC", "Str, IL", "Str, CO", "Suite 2", "Str, London N1", "3", "Str, 1234 Main",
    "Str, 12345 Springfield", // a postcode and a town not in a known country's list
    "Str, 2000 Paris", // a city with another country's postcode format
    "Str, 70372 Stuttgart Bad Cannstatt", "Marghera (VE)", "São Paulo – SP"
  ];
  for (const address of unsaid) assert.equal(C.countryFromAddress(address), null, String(address));
  assert.ok(!C.COUNTRY_NAMES.has("georgia") && !C.COUNTRY_NAMES.has("jersey"), "a US state or a place elsewhere is never a country name");
  assert.ok(C.US_STATES.has("DC") && C.US_STATES.has("PR") && C.US_STATES.size === 52);

  // Which rows the fill may touch: assets with neither a country nor regions.
  const row = (key, fields) => ({ venueKey: { S: key }, ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { S: value }])) });
  assert.equal(C.needsCountry(row("aaaa0000000000000001", { address: "x, USA" })), true);
  assert.equal(C.needsCountry(row("aaaa0000000000000001", { address: "x, USA", regions: " " })), true, "blank regions are none");
  for (const fields of [{ country: "US" }, { regions: "US" }, { status: "rejected" }, { outletStatus: "rejected" }]) assert.equal(C.needsCountry(row("aaaa0000000000000001", { address: "x, USA", ...fields })), false, JSON.stringify(fields));
  assert.equal(C.needsCountry(row("meta-club-stats", {})), false);
  assert.equal(C.needsCountry({}), false);

  // The plan: one entry a row its address names, counts by country and by rule.
  const items = [
    row("meta-club-stats", {}),
    row("aaaa0000000000000001", { kind: "club", name: "Lantern Hall", address: "1 Main St, Springfield, IL 62701" }),
    row("aaaa0000000000000002", { kind: "club", name: "Corner Spot", address: "10 Rue Oberkampf, 75011 Paris" }),
    row("aaaa0000000000000003", { kind: "radio", name: "Wave FM", address: "1 Main St, Springfield, USA" }),
    row("aaaa0000000000000004", { kind: "club", name: "Tresor Hall", address: "Hauptstr. 4, 70173 Stuttgart" }),
    row("aaaa0000000000000005", { kind: "club", name: "Already", address: "1 Main St, Springfield, USA", country: "US" }),
    row("aaaa0000000000000006", { kind: "club", name: "Regional", address: "1 Main St, Springfield, USA", regions: "US" }),
    row("aaaa0000000000000007", { kind: "club", name: "Turned Away", address: "1 Main St, Springfield, USA", status: "rejected" }),
    row("aaaa0000000000000008", { kind: "club", name: "No Address" }),
    row("aaaa0000000000000009", { kind: "club", name: "Street Only", address: "1 Main St" }),
    row("aaaa0000000000000010", { kind: "outlet", name: "Paris Weekly", address: "Paris" })
  ];
  const plan = C.planCountryFill(items);
  assert.deepEqual(plan.fills, [
    { key: "aaaa0000000000000001", country: "US" }, { key: "aaaa0000000000000002", country: "FR" },
    { key: "aaaa0000000000000003", country: "US" }, { key: "aaaa0000000000000004", country: "DE" }
  ]);
  assert.deepEqual({ ...plan, fills: undefined }, { without: 7, fillable: 4, byCountry: { US: 2, FR: 1, DE: 1 }, byWhy: { "state and ZIP": 1, "postcode and city": 2, "country name": 1 }, fills: undefined });
  // The daily count shows the same number on the No country tile.
  assert.deepEqual(H.directoryHealth(items, { now: NOW }).detail.noCountry, { fillable: 4, byCountry: { US: 2, FR: 1, DE: 1 } });
  assert.equal(H.directoryHealth(items, { now: NOW }).lines.noCountry, 7);

  // The fill: one read (only the fields it needs), then one guarded write a row, never more than 16 at a time.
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
  const fill = (db, extra = {}) => C.createCountryFill({ db, commands, tables: { directory: "DIR" }, clock: () => clockNow, ...extra });
  let db = makeDb();
  let done = await fill(db).fill({ deadline: NOW + 20000 });
  assert.deepEqual(done, { without: 7, fillable: 4, filled: 4, changed: 0, failed: 0, left: 0, byCountry: { US: 2, FR: 1, DE: 1 } });
  const scans = db.sent.filter(command => command.name === "ScanCommand");
  assert.deepEqual([...new Set(scans.map(command => command.input.Segment))].sort(), [0, 1, 2, 3], "four parts read side by side");
  assert.ok(scans.every(command => command.input.TableName === "DIR" && command.input.TotalSegments === 4));
  assert.deepEqual(Object.values(scans[0].input.ExpressionAttributeNames).sort(), ["address", "country", "outletStatus", "regions", "status", "venueKey"], "only the fields the fill needs");
  const writes = db.sent.filter(command => command.name === "UpdateItemCommand");
  assert.deepEqual(Object.fromEntries(writes.map(command => [command.input.Key.venueKey.S, command.input.ExpressionAttributeValues[":c"].S]).sort()),
    { aaaa0000000000000001: "US", aaaa0000000000000002: "FR", aaaa0000000000000003: "US", aaaa0000000000000004: "DE" }, "each row its own address's country");
  for (const { input } of writes) {
    assert.equal(input.TableName, "DIR");
    assert.equal(input.UpdateExpression, "SET #c = :c, countrySource = :s, countryCheckedAt = :at", "three fields set, nothing removed");
    assert.equal(input.ConditionExpression, "attribute_exists(venueKey) AND attribute_not_exists(#c) AND (attribute_not_exists(#r) OR #r = :empty)", "only a row that still has neither");
    assert.deepEqual(input.ExpressionAttributeNames, { "#c": "country", "#r": "regions" });
    assert.equal(input.ExpressionAttributeValues[":s"].S, "address");
    assert.equal(input.ExpressionAttributeValues[":at"].S, "2026-12-13T12:00:00.000Z");
    assert.equal(input.ExpressionAttributeValues[":empty"].S, "");
  }
  // A row that gained a country meanwhile is left as it is; a write that fails is counted, never retried blind.
  db = makeDb({ refuse: new Set(["aaaa0000000000000002"]), fail: new Set(["aaaa0000000000000003"]) });
  done = await fill(db).fill({ deadline: NOW + 20000 });
  assert.deepEqual([done.filled, done.changed, done.failed, done.left], [2, 1, 1, 0]);
  // Never more than 16 writes at once.
  const many = Array.from({ length: 50 }, (_, index) => row(`bbbb${String(index).padStart(16, "0")}`, { kind: "club", name: `Club ${index}`, address: "1 Main St, Springfield, USA" }));
  db = makeDb({ rows: many });
  done = await fill(db).fill({ deadline: NOW + 20000 });
  assert.equal(done.filled, 50);
  assert.equal(db.most(), C.FILL_CONCURRENCY, "16 at a time");
  db = makeDb({ rows: many });
  await fill(db, { concurrency: 3 }).fill({ deadline: NOW + 20000 });
  assert.equal(db.most(), 3);
  // Out of time: stops, says how many are left, and the next tap goes on where it stopped.
  db = makeDb({ rows: many, tick: () => { clockNow += 1000; } });
  done = await fill(db).fill({ deadline: NOW + 2500 });
  assert.ok(done.filled > 0 && done.left > 0 && done.filled + done.left === 50, JSON.stringify(done));
  clockNow = NOW;
  // A read that runs out of time writes nothing.
  db = makeDb();
  const slowDb = { send: async command => { clockNow += 30000; return db.send(command); } };
  await assert.rejects(fill(slowDb).fill({ deadline: NOW + 20000 }), error => error.name === "FillTimeout");
  assert.equal(db.sent.filter(command => command.name === "UpdateItemCommand").length, 0);
  clockNow = NOW;
  // The plan alone reads and writes nothing.
  db = makeDb();
  assert.deepEqual(await fill(db).plan({ deadline: NOW + 20000 }), { without: 7, fillable: 4, byCountry: { US: 2, FR: 1, DE: 1 }, byWhy: { "state and ZIP": 1, "postcode and city": 2, "country name": 1 } });
  assert.equal(db.sent.filter(command => command.name === "UpdateItemCommand").length, 0);
  const module = fs.readFileSync("infrastructure/auth-api/country-fill.mjs", "utf8");
  assert.ok(!/PutItemCommand|DeleteItemCommand|BatchWriteItemCommand|TransactWrite|REMOVE /.test(module), "nothing is put, deleted or removed");
  assert.equal((module.match(/UpdateExpression:/g) || []).length, 1, "one kind of write");
  assert.ok(!/console\.|fetch\(/.test(module), "nothing printed, nothing fetched");

  // The route: owner only, two-step on the page, counts back and never a row.
  const printed = [], logged = [];
  let fills = 0;
  const make = ({ owner = true, fillFails = false } = {}) => O.createOps({
    authenticate: async () => ({ userId: owner ? "owner" : "member" }), ownerSubs: async () => ["owner"], corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    sha256: value => crypto.createHash("sha256").update(value).digest("hex"), clock: () => NOW, getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    print: line => printed.push(line), log: (...args) => logged.push(args.join(" ")),
    fillCountries: async () => { fills += 1; if (fillFails) throw Object.assign(new Error("x"), { name: "FillTimeout" }); return { without: 7, fillable: 4, filled: 3, changed: 1, failed: 0, left: 0, byCountry: { US: 2, FR: 1, DE: 1 }, fills: [{ key: "aaaa0000000000000001" }] }; }
  });
  const call = (ops, method, body, extra = {}) => ops.handle({ headers: { origin: "https://danzstak.com" }, body, ...extra }, method, "/ops/tight");
  let answer = await call(make(), "POST", JSON.stringify({ action: "fill-countries" }));
  assert.equal(answer.statusCode, 200);
  assert.deepEqual(JSON.parse(answer.body), { filled: 3, changed: 1, failed: 0, left: 0, fillable: 4, byCountry: { US: 2, FR: 1, DE: 1 } }, "counts only");
  assert.ok(!answer.body.includes("aaaa"), "no key reaches the page");
  assert.deepEqual(printed.map(line => JSON.parse(line)), [{ ops: "fill-countries", filled: 3, changed: 1, failed: 0, left: 0 }], "the log line is counts only");
  answer = await call(make(), "POST", Buffer.from(JSON.stringify({ action: "fill-countries" })).toString("base64"), { isBase64Encoded: true });
  assert.equal(answer.statusCode, 200, "a base64 body is read");
  assert.equal(fills, 2);
  for (const [body, status] of [[JSON.stringify({ action: "delete-rows" }), 400], [JSON.stringify({}), 400], ["{not json", 400], [undefined, 400]]) {
    answer = await call(make(), "POST", body);
    assert.equal(answer.statusCode, status, String(body));
  }
  assert.equal((await call(make(), "GET")).statusCode, 405);
  assert.equal((await call(make({ owner: false }), "POST", JSON.stringify({ action: "fill-countries" }))).statusCode, 403, "owner only");
  assert.equal((await make().handle({ headers: { origin: "https://evil.example" }, body: JSON.stringify({ action: "fill-countries" }) }, "POST", "/ops/tight")).statusCode, 403, "Admin's own origin only");
  assert.equal(fills, 2, "nothing filled on a refused call");
  answer = await call(make({ fillFails: true }), "POST", JSON.stringify({ action: "fill-countries" }));
  assert.equal(answer.statusCode, 503);
  assert.match(logged.join("\n"), /Countries could not be filled FillTimeout/);

  // Wiring: the server fills the directory table within the API's time; the page asks twice, then posts the one action.
  const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(source, /import \{ createCountryFill \} from "\.\/country-fill\.mjs";/);
  assert.match(source, /fillCountries: \(\) => countryFill\(\)\.fill\(\{ deadline: Date\.now\(\) \+ 22000 \}\)/);
  assert.match(source, /function countryFill\(\) \{\r?\n  return createCountryFill\(\{ db, commands: \{ ScanCommand, UpdateItemCommand \}, tables: \{ directory: venueDirectoryTable \} \}\);\r?\n\}/);
  assert.equal((source.match(/countryFill\(\)/g) || []).length, 2, "built once, called only from the Admin route");
  const page = fs.readFileSync("assets/ops.js", "utf8");
  const button = page.slice(page.indexOf("function fillButton("), page.indexOf("function tightSection("));
  assert.match(button, /if \(!armed\) \{ armed = true; button\.textContent = t\("Tap again to fill \{n\} countries"/, "the first tap only asks");
  assert.match(button, /api\("\/ops\/tight", \{ method: "POST", headers: \{ "content-type": "application\/json" \}, body: JSON\.stringify\(\{ action: "fill-countries" \}\) \}\)/);
  assert.match(page, /if \(line\.id === "noCountry" && detail\.noCountry\?\.fillable > 0\) node\.append\(fillButton\(detail\.noCountry\.fillable\)\)/, "the button only when there is something to fill");
  const tightWords = JSON.parse(page.match(/const TIGHT_WORDS = (\{.*?\});\r?\n/)[1]);
  for (const language of ["it", "fr", "es"]) for (const words of ["From addresses {n}", "Fill {n} countries", "Tap again to fill {n} countries", "Filling…", "Filled {n}.", "Filled {n}. {m} to go: tap Fill again.", "That didn't fill. Try again.", "Job: country from each address, on your tap", "Counts only. Nothing changes until you tap a fix."]) {
    assert.ok(tightWords[language][words], `${language}: ${words}`);
    for (const slot of words.match(/\{[a-z]\}/g) || []) assert.ok(tightWords[language][words].includes(slot), `${language}: ${words} keeps ${slot}`);
  }

  console.log("Country fill: a country only where a row's own address says it plainly (a country's name, a state and its ZIP, a province, a UK, Irish or Brazilian postcode, a postcode and a known city, Japanese, Korean or Taiwanese script); only country, its source and the date are written, only on rows that still have neither a country nor regions, 16 at a time, only on the owner's second tap; counts back, never a row.");
})().catch(error => { console.error(error); process.exit(1); });
