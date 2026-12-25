"use strict";
// Sigmund, the connector, part 1 (SIGMUND-MCP, docs/tasks/64-sigmund-connector.md): the MCP handshake, the tool list
// the directories check (title, all three hints, plain descriptions, no agent or agency), the signed-out tools, messy
// towns and genres, no email or phone ever leaving, held / rejected / removed / Google rows never shown, Europe's clubs (DACH too) shown with no contact, the join
// line with its app tag in every answer and language, the limits per network address, counts with no text or address,
// plain-sentence errors, and the wiring (route, deploy route list, smoke check, source tags).
const assert = require("node:assert/strict");
const fs = require("fs");

class Conditional extends Error { constructor() { super("conditional"); this.name = "ConditionalCheckFailedException"; } }
function fakeDb() {
  const items = new Map(), writes = [];
  return {
    items, writes,
    async send(command) {
      const input = command.input;
      writes.push(input);
      const id = `${input.Key.userId.S}|${input.Key.tourId.S}`;
      const item = items.get(id) || {};
      if (/calls :one/.test(input.UpdateExpression)) {
        const cap = Number(input.ExpressionAttributeValues[":cap"].N);
        if ((item.calls || 0) >= cap) throw new Conditional();
        item.calls = (item.calls || 0) + 1;
      } else {
        for (const name of Object.values(input.ExpressionAttributeNames || {})) item[name] = (item[name] || 0) + 1;
      }
      items.set(id, item);
      return {};
    }
  };
}
class UpdateItemCommand { constructor(input) { this.input = input; } }

const rows = [
  { venueKey: "osm-1", kind: "club", name: "Fabric", locality: "London", address: "77a Charterhouse St", website: "https://www.fabriclondon.com", categories: "nightclub · techno", tier: "verified", bookings: 2, email: "booking@fabric.example", phone: "+44 20 0000 0000" },
  { venueKey: "osm-2", kind: "club", name: "Corsica Studios", locality: "London", website: "https://corsicastudios.com", categories: "music venue", email: "hello@corsica.example" },
  { venueKey: "osm-3", kind: "promoter", name: "Hold Promotions", locality: "London", status: "rejected", rejectedWhy: "google-terms-hold" },
  { venueKey: "google-abc", kind: "club", name: "Google Only", locality: "London" },
  { venueKey: "osm-4", kind: "club", name: "Gone Room", locality: "London", tier: "removed" },
  { venueKey: "osm-5", kind: "club", name: "Tresor", locality: "Berlin", website: "https://tresorberlin.com" },
  { venueKey: "osm-6", kind: "club", name: "Club Koeln", locality: "Köln", website: "https://club.example" },
  { venueKey: "osm-7", kind: "club", name: "Zurich Room", locality: "Zürich", country: "CH", website: "https://room.example" },
  { venueKey: "osm-8", kind: "club", name: "Leeds Hifi", locality: "Leeds", categories: "drum and bass · club", website: "https://leedshifi.example" },
  { venueKey: "out-1", kind: "outlet", name: "Punk Paper", regions: ["UK"], genres: ["punk", "hardcore"], outletKind: "webzine", website: "https://punkpaper.example", contactVerdict: "verified", email: "news@punkpaper.example" },
  { venueKey: "out-2", kind: "outlet", name: "Gone Mag", regions: ["UK"], genres: ["punk"], outletStatus: "left" },
  { venueKey: "out-3", kind: "outlet", name: "Metal Blatt", regions: ["DE"], genres: ["metal"], website: "https://metal.de" },
  { venueKey: "rad-1", kind: "radio", name: "Leeds Radio", locality: "Leeds", categories: "dnb · jungle", website: "https://radio.example", phone: "+44 1" },
  { venueKey: "rs-1", kind: "record_shop", name: "Jumbo Records", locality: "Leeds", address: "St Johns Centre, Leeds", categories: "record shop · punk", website: "https://jumborecords.example" }
];

(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-mcp.mjs");

  // Messy input (spec 9b).
  assert.equal(M.genreOf("tekno"), "techno");
  assert.equal(M.genreOf("D&B"), "drum and bass");
  assert.equal(M.genreOf("dnb night"), "drum and bass");
  assert.equal(M.genreOf("hiphop"), "hip hop");
  assert.equal(M.genreOf("hc"), "punk");
  assert.deepEqual(M.townWords("Cologne"), ["koln"]);
  assert.ok(M.townMatches(M.townWords("londn"), "London"), "a small typo still matches");
  assert.ok(M.townMatches(M.townWords("brooklin"), "Brooklyn"));
  assert.ok(!M.townMatches(M.townWords("leeds"), "London"));

  // find_clubs: public fields only, verified first, held / rejected / removed / Google / DACH never.
  const london = M.findClubs(rows, { town: "londn", genre: "tekno" });
  assert.equal(london.town, "London", "says which town it took");
  assert.equal(london.genre, "techno");
  assert.deepEqual(london.results.map(card => card.name), ["Fabric"]);
  assert.equal(london.results[0].standing, "booked 2 DanzStak bands");
  const everyone = M.findClubs(rows, { town: "London" });
  assert.deepEqual(everyone.results.map(card => card.name), ["Fabric", "Corsica Studios"], "held, Google and removed rows never show");
  const missing = M.findClubs(rows, { town: "London", genre: "jazz" });
  assert.equal(missing.genreMissing, true, "no jazz listed: says so and shows the town");
  assert.equal(missing.results.length, 2);
  // Europe's clubs show too, DACH included (owner 19 Dec: "show europe clubs too"), with no contact, like every row.
  assert.deepEqual(M.findClubs(rows, { town: "berln" }).results.map(card => card.name), ["Tresor"]);
  for (const town of ["Cologne", "Koln", "Köln"]) assert.deepEqual(M.findClubs(rows, { town }).results.map(card => card.name), ["Club Koeln"], town);
  assert.deepEqual(M.findClubs(rows, { town: "Zurich" }).results.map(card => card.name), ["Zurich Room"]);
  assert.equal(M.isDach(rows[5]), true);
  assert.equal(M.isDach(rows[0]), false);
  assert.deepEqual(M.findClubs(rows, { town: "leeds", genre: "d n b" }).results.map(card => card.name), ["Leeds Hifi"]);
  assert.equal(M.findClubs(rows, { town: "" }).error, "town");
  const paged = M.findClubs(rows, { town: "London", limit: 1 });
  assert.equal(paged.results.length, 1);
  assert.ok(paged.next);
  assert.deepEqual(M.findClubs(rows, { town: "London", limit: 1, cursor: paged.next }).results.map(card => card.name), ["Corsica Studios"]);
  assert.equal(M.findClubs(rows, { town: "London", limit: 500 }).results.length <= M.LIST_MAX, true);

  // find_outlets.
  assert.deepEqual(M.findOutlets(rows, { genre: "hardcore", region: "uk" }).results.map(card => card.name), ["Punk Paper"], "a gone outlet never shows");
  assert.deepEqual(M.findOutlets(rows, { genre: "metal" }).results.map(card => card.name), ["Metal Blatt"]);
  assert.deepEqual(M.findOutlets(rows, { region: "Leeds", kind: "radio" }).results.map(card => card.name), ["Leeds Radio"]);
  assert.deepEqual(M.findOutlets(rows, { genre: "punk", region: "leeds", kind: "record_shop" }).results.map(card => card.name), ["Jumbo Records"]);
  assert.equal(M.findOutlets(rows, {}).error, "place");

  // Nothing private ever leaves: every card from every search holds only the public fields.
  const allCards = [...everyone.results, ...M.findClubs(rows, { town: "Leeds" }).results, ...M.findOutlets(rows, { region: "uk" }).results, ...M.findOutlets(rows, { region: "leeds" }).results];
  for (const card of allCards) {
    for (const field of Object.keys(card)) assert.ok(["name", "kind", "type", "town", "website", "standing"].includes(field), `only public fields (${field})`);
    assert.doesNotMatch(JSON.stringify(card), /@|\+44|booking|phone|email/i);
  }

  // The tool list the directories read.
  const BANNED = /\byou must\b|\balways call\b|\bignore\b|\binstructions?\b|\bagent\b|\bagency\b|\bmcp\b|\bplugin\b|\bbest\b|\bamazing\b/i;
  assert.deepEqual(M.TOOLS.map(tool => tool.name), ["ask_sigmund", "find_clubs", "find_outlets", "review_epk", "plan_run", "write_press_release", "plan_promo"]);
  for (const tool of M.TOOLS) {
    assert.ok(tool.name.length <= 64 && /^[a-z_]+$/.test(tool.name));
    assert.ok(tool.title && tool.annotations.title === tool.title, `${tool.name} has a title`);
    for (const hint of ["readOnlyHint", "destructiveHint", "openWorldHint"]) assert.equal(typeof tool.annotations[hint], "boolean", `${tool.name} sets ${hint}`);
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.doesNotMatch(`${tool.title} ${tool.description}`, BANNED, `${tool.name} words`);
    assert.doesNotMatch(tool.description, /https?:\/\//, "no links in descriptions");
    assert.equal(tool.inputSchema.type, "object");
    assert.equal(tool.inputSchema.additionalProperties, false);
    assert.equal(tool.outputSchema?.type, "object", `${tool.name} says what its answer holds`);
  }

  // The server.
  let asked = null, answerStatus = 200;
  const logs = [];
  const db = fakeDb();
  const server = M.createSigmundMcp({
    db, commands: { UpdateItemCommand }, tableName: "tours",
    loadDirectory: async () => rows,
    ask: async question => { asked = question; return answerStatus === 200 ? { status: 200, data: { answer: "Start with the clubs that book touring acts.", sources: [{ title: "Help", url: "https://danzstak.com/help.html#x" }, { kind: "club", title: "Card" }] } } : { status: answerStatus, data: { error: "x", resting: answerStatus === 503 } }; },
    salt: "test", clock: () => Date.parse("2026-12-19T04:30:00Z"), log: (message, details) => logs.push([message, details])
  });
  const post = (body, { agent = "Claude-User", ip = "203.0.113.9" } = {}) => server.handle({ requestContext: { http: { method: "POST", sourceIp: ip } }, headers: { "user-agent": agent }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const result = response => JSON.parse(response.body);

  const init = result(await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } }));
  assert.equal(init.result.protocolVersion, "2025-06-18");
  assert.deepEqual(init.result.capabilities, { tools: { listChanged: false } });
  assert.equal(init.result.serverInfo.title, "Sigmund by DanzStak");
  assert.equal(result(await post({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } })).result.protocolVersion, M.MCP_PROTOCOLS[0], "an unknown version gets the newest");
  assert.equal((await post({ jsonrpc: "2.0", method: "notifications/initialized" })).statusCode, 202);
  assert.deepEqual(result(await post({ jsonrpc: "2.0", id: 3, method: "ping" })).result, {});
  assert.equal(result(await post({ jsonrpc: "2.0", id: 4, method: "tools/list" })).result.tools.length, M.TOOLS.length);
  assert.equal(result(await post({ jsonrpc: "2.0", id: 5, method: "nope" })).error.code, -32601);
  assert.equal((await post("not json")).statusCode, 400);
  assert.equal((await post([{ jsonrpc: "2.0", id: 1, method: "ping" }])).statusCode, 400, "one message at a time");
  const get = await server.handle({ requestContext: { http: { method: "GET" } }, headers: {} });
  assert.equal(get.statusCode, 405);
  assert.equal(get.headers.allow, "POST");
  assert.match(JSON.parse(get.body).error, /^Sigmund answers POST/);

  // Tools: where it came from with the app tag, no invitation or offer, languages.
  const clubs = result(await post({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "find_clubs", arguments: { town: "Londn", genre: "tekno" } } })).result;
  assert.equal(clubs.isError, false);
  assert.match(clubs.content[0].text, /^Clubs and promoters in London, techno:/);
  assert.match(clubs.content[0].text, /Fabric \(club, London\) https:\/\/www\.fabriclondon\.com: booked 2 DanzStak bands/);
  assert.match(clubs.content[0].text, /From Sigmund on DanzStak: https:\/\/danzstak\.com\/\?src=mcp-claude$/);
  assert.doesNotMatch(clubs.content[0].text, /@|\+44/);
  assert.deepEqual(clubs.structuredContent.results.map(card => card.name), ["Fabric"]);
  // Every answer holds what its tool says it holds, and nothing the tool didn't name.
  const fits = (value, schema, at) => {
    const types = [schema.type].flat(), type = value === null ? "null" : Array.isArray(value) ? "array" : Number.isInteger(value) ? "integer" : typeof value;
    assert.ok(types.includes(type), `${at} is ${types.join(" or ")}, not ${type}`);
    if (type === "array") value.forEach((item, i) => fits(item, schema.items, `${at}[${i}]`));
    if (type === "object") {
      for (const key of schema.required) assert.ok(Object.hasOwn(value, key), `${at}.${key}`);
      for (const [key, item] of Object.entries(value)) { assert.ok(schema.properties[key], `${at}.${key} is named`); fits(item, schema.properties[key], `${at}.${key}`); }
    }
  };
  const shaped = M.createSigmundMcp({ db: fakeDb(), commands: { UpdateItemCommand }, tableName: "tours", loadDirectory: async () => rows,
    ask: async () => ({ status: 200, data: { answer: "Start local.", sources: [{ title: "Help", url: "https://danzstak.com/help.html" }] } }),
    write: async () => ({ status: 200, data: { text: "A draft." } }) });
  for (const [name, args] of Object.entries({ ask_sigmund: { question: "how do i get a gig" }, find_clubs: { town: "London" }, find_outlets: { region: "uk" }, plan_run: { towns: ["Leeds", "London"] }, write_press_release: { act: "Night Signal", about: "Our single Static is out in March." } })) {
    const out = JSON.parse((await shaped.handle({ requestContext: { http: { method: "POST", sourceIp: "192.0.2.9" } }, headers: {}, body: JSON.stringify({ jsonrpc: "2.0", id: 61, method: "tools/call", params: { name, arguments: args } }) })).body).result;
    assert.equal(out.isError, false, `${name}: ${out.content[0].text}`);
    fits(out.structuredContent, M.TOOLS.find(tool => tool.name === name).outputSchema, name);
  }
  assert.equal(M.languageNames({ languages: ["uk", "Italian"] }), "Italian", "uk the language code is Ukrainian, never the United Kingdom");
  const gpt = result(await post({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "find_outlets", arguments: { genre: "punk", region: "UK", language: "it" } } }, { agent: "openai-mcp/1.0.0" })).result;
  assert.match(gpt.content[0].text, /^Stampa, radio e negozi di dischi, punk, UK:/);
  assert.match(gpt.content[0].text, /Da Sigmund su DanzStak: https:\/\/danzstak\.com\/\?src=mcp-chatgpt/);
  const other = result(await post({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "find_clubs", arguments: { town: "Berlin", language: "es" } } }, { agent: "curl/8" })).result;
  assert.match(other.content[0].text, /^Clubs y promotores en Berlin:\n\n- Tresor \(club, Berlin\) https:\/\/tresorberlin\.com: in DanzStak's directory/);
  const nowhere = result(await post({ jsonrpc: "2.0", id: 81, method: "tools/call", params: { name: "find_clubs", arguments: { town: "Reykjavik", language: "es" } } })).result;
  assert.match(nowhere.content[0].text, /Todavía no hay clubs ni promotores en Reykjavik en DanzStak\./);
  assert.match(other.content[0].text, /src=mcp-other/);
  const ask = result(await post({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "ask_sigmund", arguments: { question: "how do i get a gig in leeds", language: "fr" } } })).result;
  assert.deepEqual(asked, { question: "how do i get a gig in leeds", language: "fr" });
  assert.match(ask.content[0].text, /^Start with the clubs that book touring acts\.\n\nSources :\n- Help: https:\/\/danzstak\.com\/help\.html#x\n\nDe Sigmund sur DanzStak : https:\/\/danzstak\.com\/\?src=mcp-claude/);
  assert.equal(ask.structuredContent.sources.length, 1, "only sources with a link");
  for (const lang of M.MCP_LANGUAGES) for (const [key, value] of Object.entries(M.MCP_WORDS.en)) assert.equal(typeof M.MCP_WORDS[lang][key], typeof value, `${lang}.${key}`);

  // Errors are plain sentences, never a code.
  const errors = [
    [{ name: "find_clubs", arguments: {} }, "Tell me a town or city, like Berlin or Leeds."],
    [{ name: "find_outlets", arguments: {} }, "Tell me a genre or a region, like techno or Italy."],
    [{ name: "ask_sigmund", arguments: { question: "" } }, "Ask a music business question, like how to get a gig in Berlin."]
  ];
  for (const [params, words] of errors) {
    const out = result(await post({ jsonrpc: "2.0", id: 10, method: "tools/call", params })).result;
    assert.equal(out.isError, true);
    assert.equal(out.content[0].text, words);
  }
  answerStatus = 503;
  assert.equal(result(await post({ jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "ask_sigmund", arguments: { question: "royalties?" } } })).result.content[0].text, M.MCP_WORDS.en.busy, "the daily cost cap answers in words");
  answerStatus = 502;
  assert.equal(result(await post({ jsonrpc: "2.0", id: 12, method: "tools/call", params: { name: "ask_sigmund", arguments: { question: "royalties?" } } })).result.content[0].text, M.MCP_WORDS.en.cantWrite);
  assert.equal(result(await post({ jsonrpc: "2.0", id: 13, method: "tools/call", params: { name: "make_art", arguments: {} } })).error.code, -32602, "no picture tool");
  const broken = M.createSigmundMcp({ db: fakeDb(), commands: { UpdateItemCommand }, tableName: "tours", loadDirectory: async () => { throw new Error("down"); } });
  const down = JSON.parse((await broken.handle({ requestContext: { http: { method: "POST", sourceIp: "198.51.100.1" } }, headers: {}, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "find_clubs", arguments: { town: "Leeds" } } }) })).body).result;
  assert.equal(down.content[0].text, "The directory didn't answer. Try again in a minute.");
  const noModel = M.createSigmundMcp({ db: fakeDb(), commands: { UpdateItemCommand }, tableName: "tours", loadDirectory: async () => rows, ask: null });
  const asleep = JSON.parse((await noModel.handle({ requestContext: { http: { method: "POST", sourceIp: "198.51.100.2" } }, headers: {}, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "ask_sigmund", arguments: { question: "hi there" } } }) })).body).result;
  assert.equal(asleep.content[0].text, "Sigmund can't write right now. Try again in a few minutes.");
  const stillFinds = JSON.parse((await noModel.handle({ requestContext: { http: { method: "POST", sourceIp: "198.51.100.2" } }, headers: {}, body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "find_clubs", arguments: { town: "Leeds" } } }) })).body).result;
  assert.equal(stillFinds.isError, false, "with the model off, directory tools still work");

  // Limits: 30 calls an hour per network address; listing tools isn't a call.
  const limited = M.createSigmundMcp({ db: fakeDb(), commands: { UpdateItemCommand }, tableName: "tours", loadDirectory: async () => rows, clock: () => Date.parse("2026-12-19T05:00:00Z") });
  const call = ip => limited.handle({ requestContext: { http: { method: "POST", sourceIp: ip } }, headers: {}, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "find_clubs", arguments: { town: "Leeds" } } }) });
  for (let i = 0; i < M.MCP_LIMITS.hour; i++) assert.equal(JSON.parse((await call("192.0.2.7")).body).result.isError, false);
  assert.equal(JSON.parse((await call("192.0.2.7")).body).result.content[0].text, "That's a lot of questions this hour. Try again in a little while.");
  assert.equal(JSON.parse((await call("192.0.2.8")).body).result.isError, false, "another network has its own count");

  // Counts and logs: tool, app, outcome; never the question, an address or a town.
  const stored = JSON.stringify([...db.items.entries()]) + JSON.stringify(db.writes) + JSON.stringify(logs);
  assert.doesNotMatch(stored, /203\.0\.113\.9|how do i get a gig|Londn|leeds/i);
  const counts = [...db.items.entries()].find(([id]) => id.startsWith("sigmund-mcp|COUNT#2026-12-19"))[1];
  assert.equal(counts.find_clubs__claude, 3);
  assert.equal(counts.find_clubs__other, 1);
  assert.equal(counts.find_outlets__chatgpt, 1);
  assert.equal(counts.ask_sigmund__claude >= 1, true);
  assert.equal(counts.outcome__bad_input, 3);

  // Ask Sigmund's own answer for the connector: no memory saved, no member count, the daily cost cap still counted.
  const S = await import("./infrastructure/auth-api/sigmund.mjs");
  const keys = [];
  let memoryWrites = 0;
  const sigmundDb = { async send(command) { keys.push(command.input.Key.tourId.S); return { Item: { cents: { N: "0" } } }; } };
  class GetItemCommand { constructor(input) { this.input = input; } }
  const realSigmund = S.createSigmund({
    db: sigmundDb, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => null, corsHeaders: () => ({}), tableName: "tours", log: () => {},
    llm: { complete: async ({ purpose }) => purpose === "extract" ? { json: { music: true, search: "" }, usage: {} } : { json: { answer: "Ask the club's booker.", confidence: "checked", sources: [] }, usage: {} } },
    memory: { save: async () => { memoryWrites++; }, addNotes: async () => { memoryWrites++; return []; }, history: async () => [], notes: async () => [], cachedSearch: async () => null }
  });
  const real = await realSigmund.answer({ question: "how do i get a gig", language: "en" });
  assert.equal(real.status, 200);
  assert.equal(real.data.answer, "Ask the club's booker.");
  assert.equal(memoryWrites, 0, "nothing saved to anyone's memory");
  assert.ok(keys.every(key => key.startsWith("SIGMUND#COST#")), "only the shared cost cap is read and written");
  assert.equal((await realSigmund.answer({ question: "  ", language: "it" })).status, 400);
  const resting = S.createSigmund({ db: { send: async () => ({ Item: { cents: { N: "99999" } } }) }, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => null, corsHeaders: () => ({}), tableName: "tours", llm: { complete: async () => ({}) } });
  assert.equal((await resting.answer({ question: "royalties?" })).data.resting, true, "past the daily cost cap he rests");

  // Wiring.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /if \(path === MCP_PATH\) return await sigmundMcp\(\)\.handle\(event\);/);
  assert.ok(index.indexOf("if (path === MCP_PATH)") < index.indexOf('if (path === "/sigmund" || path?.startsWith("/sigmund/"))'));
  const projection = index.match(/ProjectionExpression: "venueKey, #kind, #name, locality, address, website, categories, genres[^"]*"/)[0];
  assert.doesNotMatch(projection, /email|phone|contactFoundOn|invite|submission/);
  assert.match(index, /ask: question => sigmundHandler\(\)\.answer\(question\)/);
  const sigmund = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8");
  assert.match(sigmund, /handler\.answer = answer;/);
  assert.match(sigmund, /if \(memory && userId\) \{/, "the connector's answers are never saved to anyone's memory");
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"GET \/mcp", "POST \/mcp"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\["Sigmund connector", "\/mcp"\]/);
  const ops = await import("./infrastructure/auth-api/ops.mjs");
  for (const app of M.MCP_APPS) assert.equal(ops.sourceTag(`mcp-${app}`), `mcp-${app}`, `sign-ups from ${app} count under their tag`);

  console.log("PASS Sigmund connector part 1: handshake, tools, public fields only, held rows out, Europe's clubs in, join line, limits, counts, wiring");
})().catch(error => { console.error(error); process.exit(1); });
