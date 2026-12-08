"use strict";
// Owner 2026-12-01: "the hometown theme should come from the users home town not pre canned themes".
// POST /hometown-look makes a town's look once (Amazon Location for the place, the AI for the colours of the place itself)
// and keeps it for everyone; a small daily limit on new towns per member; a failed try gives its place back; only plain
// colours, a listed motif and plain text ever leave or get stored; the prompt forbids flags, team colours and logos.
const assert = require("node:assert/strict");

(async () => {
  const H = await import("./infrastructure/auth-api/hometown-look.mjs");
  const records = new Map(), keyOf = k => `${k.userId.S}|${k.tourId.S}`;
  class GetItemCommand { constructor(input) { this.input = input; } }
  class PutItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const db = { async send(command) {
    const input = command.input;
    if (command instanceof GetItemCommand) return { Item: records.get(keyOf(input.Key)) };
    if (command instanceof PutItemCommand) { records.set(keyOf(input.Item), input.Item); return {}; }
    const k = keyOf(input.Key), item = records.get(k) || { ...input.Key }, towns = Number(item.towns?.N || 0);
    if (input.ConditionExpression && towns >= Number(input.ExpressionAttributeValues[":max"].N)) throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" });
    const add = Number((input.ExpressionAttributeValues[":one"] || input.ExpressionAttributeValues[":minus"]).N);
    records.set(k, { ...item, towns: { N: String(towns + add) } }); return {};
  } };
  let answer = { known: true, ground: "#33241C", accent: "#e08a3c", motif: "arches", vibe: { en: "Portico terracotta and ochre", it: "Terracotta e ocra dei portici", fr: "Terre cuite et ocre des portiques", es: "Terracota y ocre de los pórticos" } };
  // The shared rolling limit (ai-limits.mjs), counted per member here.
  const taken = new Map();
  const limit = { take: async (who, feature) => { assert.equal(feature, "hometown"); const n = (taken.get(who) || 0) + 1; if (n > 3) return { ok: false, nextAt: Date.UTC(2026, 11, 2, 9) }; taken.set(who, n); return { ok: true, usedAt: n }; },
    giveBack: async who => { taken.set(who, (taken.get(who) || 1) - 1); return true; }, refusal: at => ({ error: "You've used this 3 times in 24 hours. The next one opens in 21 h 0 min.", limited: true, nextAt: new Date(at).toISOString() }) };
  const calls = [];
  const llm = { async complete(request) { calls.push(request); if (answer === "fail") throw new Error("down"); return { json: answer, usage: { input: 50, output: 40 } }; } };
  let user = "user_1";
  const handler = H.createHometownLook({
    db, commands: { GetItemCommand, PutItemCommand, UpdateItemCommand }, authenticate: async () => user, corsHeaders: () => ({}), tableName: "Tours",
    llm: async () => llm, geocode: async town => /nowhere/i.test(town) ? null : { position: [11.3426, 44.4949], locality: "Bologna", countryCode: "IT", label: "Bologna, Emilia-Romagna, Italia" },
    clock: () => Date.UTC(2026, 11, 1, 12), log: () => {}, limit
  });
  const post = (town, raw) => handler({ requestContext: { http: { method: "POST" } }, rawPath: "/hometown-look", headers: { origin: "https://danzstak.com" }, body: raw ?? JSON.stringify({ town }) });
  const body = r => JSON.parse(r.body);

  assert.equal(await handler({ requestContext: { http: { method: "GET" } }, rawPath: "/other" }), null, "other paths aren't ours");
  assert.equal((await handler({ requestContext: { http: { method: "GET" } }, rawPath: "/hometown-look", headers: {} })).statusCode, 405);
  user = null; assert.equal((await post("Bologna")).statusCode, 401); user = "user_1";
  assert.equal((await post(" , ")).statusCode, 400);

  // Made once from the town itself.
  const first = await post("Bologna, Italia");
  assert.equal(first.statusCode, 200, first.body);
  assert.deepEqual(body(first).look, { name: "Bologna", ground: "#33241c", accent: "#e08a3c", motif: "arches", vibe: answer.vibe, key: "bologna,italia", lat: 44.49, lon: 11.34 });
  assert.match(calls[0].system, /Never use a flag, coat of arms, sports team, logo, brand, transit livery/);
  assert.match(calls[0].system, /landscape and light/);
  assert.match(calls[0].user, /<town>Bologna, Emilia-Romagna, Italia<\/town>\n<country>IT<\/country>/, "the place as Amazon Location found it");
  assert.equal(calls[0].purpose, "extract", "the small, cheap model");
  // Kept for everyone: the same town (any spelling of its case and accents) costs nothing the second time.
  user = "user_2";
  const again = await post("  BOLOGNA,  italia ");
  assert.equal(body(again).cached, true); assert.equal(calls.length, 1, "no second AI call for a known town");
  // The cache key is a hash: the town text isn't stored in the key.
  assert.ok([...records.keys()].some(k => /^hometown-look\|TOWN#[0-9a-f]{32}$/.test(k)) && ![...records.keys()].some(k => /bologna/i.test(k)));

  // A bad answer (not a colour, an unknown motif, markup) is never stored or sent; the try is given back.
  answer = { known: true, ground: "red", accent: "#ffffff", motif: "skull", vibe: { en: "<script>x</script>" } };
  const bad = await post("Tacoma");
  assert.equal(bad.statusCode, 502); assert.doesNotMatch(bad.body, /script|skull/);
  assert.equal(taken.get("user_2") || 0, 0, "a failed try gives its place back");
  answer = "fail"; assert.equal((await post("Tacoma")).statusCode, 502);
  // A town nobody can find still gets a look from its name.
  answer = { known: false, ground: "#26302c", accent: "#8fd0b0", motif: "rain", vibe: { en: "Grey rain, <b>green</b> moss", it: "", fr: "x".repeat(200), es: "Lluvia" } };
  const nowhere = await post("Nowhere Springs");
  assert.equal(nowhere.statusCode, 200);
  assert.deepEqual(body(nowhere).look.vibe, { en: "Grey rain, b green /b moss", fr: "x".repeat(70), es: "Lluvia" }, "plain text only, capped, empty lines dropped");
  assert.equal(body(nowhere).look.lat, undefined, "no made-up coordinates");
  // A daily limit on new towns per member (known towns stay free).
  assert.equal((await post("Olympia")).statusCode, 200);
  assert.equal((await post("Spokane")).statusCode, 200);
  assert.equal((await post("Boise")).statusCode, 429);
  assert.equal((await post("Bologna, Italia")).statusCode, 200, "a known town is still free after the limit");
  // Bad JSON is a missing town, not a crash.
  assert.equal((await post(null, "{nope")).statusCode, 400);

  // The one shape a saved look may have.
  assert.equal(H.cleanTownLook({ name: "X", ground: "#123456", accent: "#abcdef", motif: "javascript:" }), null);
  assert.equal(H.cleanTownLook({ name: "", ground: "#123456", accent: "#abcdef", motif: "rain" }), null);
  assert.deepEqual(H.cleanTownLook({ name: "Oly", ground: "#123456", accent: "#ABCDEF", motif: "rain", lat: 200, lon: 0, extra: "no" }), { name: "Oly", ground: "#123456", accent: "#abcdef", motif: "rain", vibe: {} });
  assert.equal(H.townKey("  Bologná ,  Italia "), "bologna,italia");
  // The same key in the builder (assets/epk.js) so a saved look is matched to its town.
  const fs = require("node:fs");
  assert.ok(fs.readFileSync("assets/epk.js", "utf8").includes('const townKey = text => String(text || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9,]+/g, " ").replace(/\\s*,\\s*/g, ",").replace(/\\s+/g, " ").replace(/^[ ,]+|[ ,]+$/g, "").slice(0, 80);'), "builder and server make the same town key");
  // Wiring.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /path === "\/hometown-look"/);
  assert.match(index, /cleanTownLook\(data\.hometownSkin\?\.look\)/, "a saved EPK keeps only a clean look");
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"POST \/hometown-look"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\["Hometown look", "\/hometown-look"\]/);
  console.log("Hometown look checks passed: made once from the town itself (place from Amazon Location, colours from the AI, no flags/teams/logos), kept for everyone under a hashed key, bad answers never stored, failed tries given back, 3 new towns every 24 hours (rolling), known towns free, plain text only, wiring.");
})().catch(error => { console.error(error); process.exitCode = 1; });
