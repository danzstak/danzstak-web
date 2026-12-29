"use strict";
// Sigmund knows the DanzStak database (finder.md Part 24). The data map is checked against the code: every kind DanzStak
// keeps is in it, and every field the code writes or reads for a kind is in that kind's entry, so a new field fails here
// until the map says what it means and whether a member may see it. Held, rejected, removed and closed rows never come
// back or count; DACH rows only while the hold is off; every card carries public fields only; statuses are plain words.
const assert = require("node:assert/strict");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { pathToFileURL } = require("url");
const path = require("path");
// CI checks out with CRLF on Windows: read every source file with plain \n line ends.
const source = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const load = file => import(pathToFileURL(path.resolve(file)).href);

// The keys of the first object literal after `start` in `source` (top level only).
function literalKeys(source, start) {
  const at = source.indexOf(start);
  assert.ok(at >= 0, `code moved: ${start}`);
  let i = source.indexOf("{", at + start.length), depth = 0, out = [], token = "";
  for (let j = i; j < source.length; j += 1) {
    const c = source[j];
    if (c === '"' || c === "'" || c === "`") { const end = source.indexOf(c, j + 1); j = end; continue; }
    if (c === "{" || c === "(" || c === "[") { depth += 1; token = ""; continue; }
    if (c === "}" || c === ")" || c === "]") { depth -= 1; if (depth === 0) break; continue; }
    if (depth === 1) {
      if (/[A-Za-z0-9_$]/.test(c)) token += c;
      else if (c === ":" && token) { out.push(token); token = ""; }
      else if (c === "," || /\s/.test(c)) token = c === "," ? "" : token;
      else token = "";
      if (c === ",") token = "";
    }
  }
  return [...new Set(out)];
}
const projectionFields = expression => expression.split(",").map(part => part.trim().replace(/^#/, "")).filter(Boolean);

(async () => {
  const M = await load("infrastructure/auth-api/sigmund-data-map.mjs");
  const A = await load("infrastructure/auth-api/asset-totals.mjs");
  const C = await load("infrastructure/auth-api/club-directory.mjs");
  const G = await load("infrastructure/auth-api/signal.mjs");
  const N = await load("infrastructure/auth-api/newsletter.mjs");
  const D = await load("infrastructure/auth-api/sigmund-data.mjs");
  const index = source("infrastructure/auth-api/index.mjs");

  // 1. Every kind: the directory's asset kinds and the rest Part 24 names.
  for (const kind of [...A.ASSET_KINDS, "epk", "shop_item", "event", "signal_story", "newsletter", "tribe", "profile"]) assert.ok(M.mapOf(kind), `the map has ${kind}`);
  for (const entry of M.SIGMUND_DATA_MAP) {
    assert.ok(entry.say && entry.lives?.table && entry.lives?.partition && entry.source, `${entry.kind}: where it lives, how it was found`);
    for (const [field, [meaning, open]] of Object.entries(entry.fields)) assert.ok(meaning && typeof open === "boolean", `${entry.kind}.${field} says what it means and whether it is public`);
  }

  // 2. The fields, from the code.
  const fromCode = {};
  const sample = { venueKey: "osm-node-1", name: "X", position: [1, 2], kind: "club" };
  const directory = new Set([
    ...Object.keys(C.clubFromPlace(sample)), ...C.CLUB_CSV_COLUMNS, ...A.ASSET_CSV_COLUMNS,
    ...[...C.clubStatsUpdate("T", "k", { tier: "found", payToPlay: {} }, "now").UpdateExpression.matchAll(/(?:^SET |, )#?(\w+) =/g)].map(match => match[1]),
    ...[...index.matchAll(/TableName: venueDirectoryTable,\s*ProjectionExpression: "([^"]+)"/g)].flatMap(match => projectionFields(match[1]))
  ]);
  for (const kind of A.ASSET_KINDS) fromCode[kind] = [...directory];
  const epkSearch = source("infrastructure/auth-api/epk-search.mjs");
  fromCode.epk = [...literalKeys(epkSearch, "const card = entry =>"), ...literalKeys(epkSearch, "const results = rank(all, q).map(entry =>")];
  const market = source("infrastructure/auth-api/marketplace.mjs");
  fromCode.shop_item = [...literalKeys(market, "function productView(item, own) {\n  const result ="), ...literalKeys(market, "if (own) Object.assign(result,"), ...literalKeys(market, "function bazaarProductView(item) {\n  return").filter(key => key !== "productView")];
  const tickets = source("infrastructure/auth-api/ticketing.mjs");
  fromCode.event = literalKeys(tickets, "function eventView(item,tiers,own=false,sign=()=>\"\"){return");
  const story = { id: { S: "abcdefghi-0123abcd" }, headline: { S: "A headline here" }, body: { S: "x".repeat(60) }, translatedFrom: { S: "it" }, byline: { S: "danzstak" } };
  fromCode.signal_story = [...new Set([...Object.keys(G.publicStory(story, { withBody: true })), ...Object.keys(G.publicStory(story, { withBody: false })), "points"])];
  fromCode.newsletter = Object.keys(N.publicNews({ id: "n" }));
  const tribeItem = index.match(/PutItemCommand\(\{ TableName: groupsTable, Item: (\{[^\n]*?\}) \}, ConditionExpression/);
  assert.ok(tribeItem, "the Tribe's META row is written where the map test reads it");
  fromCode.tribe = [...tribeItem[1].matchAll(/(\w+): \{ S:/g)].map(match => match[1]);
  fromCode.profile = literalKeys(index, "async readProfile(accountId, known) {\n    const found").length ? literalKeys(index.slice(index.indexOf("async readProfile(accountId, known)")), "    return") : [];
  if (process.env.SHOW_MAP_FIELDS) console.log(JSON.stringify(fromCode));
  for (const [kind, fields] of Object.entries(fromCode)) {
    assert.ok(fields.length >= 3, `${kind}: fields were read from the code`);
    const missing = fields.filter(field => !(field in M.mapOf(kind).fields));
    assert.deepEqual(missing, [], `${kind}: in the code but not in sigmund-data-map.mjs`);
  }
  // The check bites: a map without a field the code has fails.
  const without = { ...M.mapOf("club").fields }; delete without.contactVerdict;
  assert.ok(fromCode.club.some(field => !(field in without)), "a missing field is caught");

  // 3. Held, rejected, removed, closed and Google rows never show or count; DACH shows while the hold is off.
  const rows = [
    { kind: "club", name: "Open Room", locality: "Berlin", genres: ["techno"], tier: "found", contactVerdict: "verified", checkedAt: "2026-12-10T00:00:00Z", email: "booker@open.example", phone: "+4930000000", venueKey: "osm-1" },
    { kind: "club", name: "Held Room", locality: "Berlin", tier: "found", status: "rejected", rejectedWhy: "google-terms-hold" },
    { kind: "club", name: "Rejected Room", locality: "Berlin", status: "rejected" },
    { kind: "club", name: "Gone Room", locality: "Berlin", tier: "removed" },
    { kind: "club", name: "Google Room", locality: "Berlin", venueKey: "google-abc" },
    { kind: "outlet", name: "Closed Mag", locality: "Berlin", outletStatus: "closed" },
    { kind: "outlet", name: "Open Mag", regions: ["Berlin"], outletKind: "magazine", genres: ["techno"] },
    { kind: "record_shop", name: "Hard Wax", locality: "Berlin", categories: "record shop · vinyl" },
    { kind: "radio", name: "Kiosk", locality: "Brussels" }
  ];
  assert.deepEqual(rows.filter(row => M.shownRow(row)).map(row => row.name), ["Open Room", "Open Mag", "Hard Wax", "Kiosk"]);
  assert.deepEqual(D.rankClubs(rows, { kind: "clubs", query: "techno", place: "berln" }).map(row => row.name), ["Open Room"], "typos match; held rows never");
  assert.deepEqual(D.rankClubs(rows, { kind: "outlets", query: "", place: "Berlin" }).map(row => row.name), ["Open Mag"]);
  assert.deepEqual(D.rankClubs(rows, { kind: "record_shops", query: "", place: "Berlin" }).map(row => row.name), ["Hard Wax"]);
  assert.deepEqual(D.countPlaces(rows, { kind: "clubs", query: "tekno", place: "Berlin" }), { kind: "club", place: "Berlin", genre: "techno", count: 1 }, "held rows are never counted");
  const held = execFileSync(process.execPath, ["-e", `import(${JSON.stringify(pathToFileURL(path.resolve("infrastructure/auth-api/sigmund-data-map.mjs")).href)}).then(M => console.log(JSON.stringify([M.shownRow({ kind: "club", name: "Tresor", locality: "Berlin" }), M.shownRow({ kind: "club", name: "Fabric", locality: "London" })].map(Boolean))))`], { env: { ...process.env, DANZSTAK_DACH_HOLD: "on" } }).toString().trim();
  assert.equal(held, "[false,true]", "with the DACH hold on, DACH rows never come back");

  // 4. Statuses in plain words.
  const now = Date.parse("2026-12-19T12:00:00Z");
  assert.match(M.plainStatus(rows[0], now), /^checked · checked on Dec 9, 2026$/);
  assert.match(M.plainStatus({ kind: "club", lastSeenAt: "2026-09-01T00:00:00Z" }, now), /^found, not checked yet · checked on Aug 31, 2026, may have changed$/);
  assert.match(M.plainStatus({ kind: "club", tier: "replied", payToPlayFee: 1 }, now), /they answer pitches · they ask bands to pay to play/);
  assert.match(M.plainStatus({ kind: "club", tier: "verified", bookings: 1 }, now), /booked 1 DanzStak band/);

  // 5. Cards carry public fields only: no contact, no member id, no key, whatever the row holds.
  const cards = [
    ...rows.filter(row => M.shownRow(row)).map(row => D.clubCard(row, now)),
    D.shopCard({ id: "11111111-1111-4111-8111-111111111111", title: "Tee", shopName: "S", memberId: "member-123", priceCents: 100, imageUrl: "https://x.example/a.jpg" }),
    D.epkCard({ name: "Act", genres: ["punk"], hometown: "Leeds", url: "https://danzstak.com/e/act", picture: "", verified: false, pitch: "Loud" })
  ];
  for (const card of cards) {
    const text = JSON.stringify(card);
    assert.doesNotMatch(text, /booker@|\+4930|member-123|osm-1|google-/, `public fields only: ${card.title}`);
    assert.deepEqual(Object.keys(card).filter(key => M.NEVER_SHOWN.includes(key)), []);
  }
  assert.match(D.clubCard(rows[0], now).facts, /checked on Dec 9, 2026/);

  // 6. What Sigmund reads about the data: plain words, never a table, partition or key.
  const knows = M.dataKnowledge();
  assert.doesNotMatch(knows, /DANZSTAK-|DanzStak-|venueKey|partition|\bpk\b|\bsk\b|GROUP#|EVENT#/);
  for (const words of ["checked", "found, not checked yet", "may have changed", "contact unlock", "never say or show", "about N"]) assert.ok(knows.toLowerCase().includes(words.toLowerCase()), words);

  // 7. Wiring: Ask Sigmund's sorter knows every kind; the directory read never asks for email or phone; counts reach
  // only a signed-in member.
  const sigmund = source("infrastructure/auth-api/sigmund.mjs");
  assert.match(sigmund, /enum: \["none", \.\.\.SIGMUND_DATA_KINDS\]/);
  assert.match(sigmund, /\$\{table \? phoneRules\(\) : RULES\}\\n\\n\$\{dataKnowledge\(\)\}/);
  assert.match(sigmund, /DanzStak's own database first/);
  assert.match(sigmund, /if \(siteAsk && signedIn && countOnDanzStak\)/);
  const projection = index.match(/const directoryRows = [\s\S]*?ProjectionExpression: "([^"]+)"/)[1];
  assert.doesNotMatch(projection, /email|phone|contact(?!Verdict)/i);
  assert.match(index, /countOnDanzStak: ask => sigmundData\(\)\.count\(ask\)/);

  // Through Sigmund: a signed-in member's answer carries the count; the connector's (no member) never does.
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  class GetItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const db = { async send() { return {}; } };
  const writes = [];
  const llm = { async complete(request) {
    if (request.purpose === "extract") return { json: { music: true, search: "", site: { kind: "clubs", query: "techno", place: "Berlin" }, notes: [] }, model: "claude-haiku-4-5", usage: { input: 1, output: 1 } };
    writes.push(request); return { json: { answer: "Open Room.", sources: [], confidence: "likely" }, model: "claude-sonnet-5-5", usage: { input: 1, output: 1 } };
  } };
  const find = D.createSigmundData({ loadClubs: async () => rows, clock: () => now });
  const sig = S.createSigmund({ db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => "u1", corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "T", llm: async () => llm, findOnDanzStak: find, countOnDanzStak: find.count, clock: () => now, log: () => {} });
  const member = await sig({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question: "how many techno clubs in berlin on danzstak", language: "en" }) });
  assert.equal(member.statusCode, 200, member.body);
  assert.match(writes[0].user, /<danzstak>\nAbout 1 techno club rows in Berlin on DanzStak/);
  assert.match(writes[0].user, /club: Open Room\n.*checked/);
  await sig.answer({ question: "how many techno clubs in berlin on danzstak" });
  assert.doesNotMatch(writes[1].user, /About \d+/, "the connector's answers never carry a count");
  await sig.answer({ question: "how many techno clubs in berlin on danzstak", signedIn: true });
  assert.match(writes[2].user, /About 1 /, "the owner's listing test answers as a signed-in member");

  console.log("Sigmund's data map: every kind and field the code has, plain-word statuses, held/rejected/removed/DACH-held rows never shown or counted, public fields only, counts only for members.");
})().catch(error => { console.error(error); process.exit(1); });
