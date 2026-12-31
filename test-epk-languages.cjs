"use strict";
// A press kit in the club's own language (docs/tasks/107-press-kit-languages.md): nothing without the act's yes, nothing lost in the translation, and the act's own words whenever in doubt.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
(async () => {
  const { createEpkLanguages, faithful, kitTexts, mapWords, pieces, translated, TRANSLATE_SCHEMA } = await import("./infrastructure/auth-api/epk-languages.mjs");
  const long = Array.from({ length: 40 }, (_, i) => `In ${1980 + i} the band played ${i + 1} shows and the room was full.`).join(" ") + "\n\nThe end of the story.";
  const kit = { artistName: "Paper Wolves", shortPitch: "Loud guitars since 1994", shortBio: "The band is from Oakland and plays the old rooms.", bio: long, achievements: ["Played with The Night Owls in 2011"], releases: ["Cold Stairs - 12-inch - 2019"], notableShows: ["The Blue Door, 2018"], lineup: ["Ana Ruiz - vocals"], stats: [{ value: "40", label: "shows a year" }], pressQuotes: [{ quote: "The best band in town", source: "The Paper" }], techRequirements: "2 DI boxes. Write to tech@paperwolves.example", publicDetails: { technical: false } };
  // Names, titles, shows and press quotes are never among the texts.
  const texts = kitTexts(kit).map(item => item.text); assert.equal(texts.length, 7); for (const never of ["Paper Wolves", "Cold Stairs - 12-inch - 2019", "The Blue Door, 2018", "The best band in town"]) assert.ok(!texts.includes(never), never);
  assert.deepEqual(mapWords(kit, text => text), kit, "mapping to itself changes nothing");
  // Faithful: numbers, links, names.
  assert.ok(faithful("Loud since 1994 with 1,000 fans", "Forte dal 1994 con 1.000 fan")); assert.ok(!faithful("Loud since 1994", "Forte dal 1949")); assert.ok(!faithful("Loud since 1994", "Forte da sempre")); assert.ok(!faithful("Played with The Night Owls", "Ha suonato con I Gufi", ["The Night Owls"])); assert.ok(!faithful("Write to a@b.example", "Scrivi")); assert.ok(!faithful("Hi", ""));
  assert.equal(pieces(long).join(""), long); assert.ok(pieces(long).every(piece => piece.length <= 1300) && pieces(long).length > 1);

  const rows = new Map(), db = { send: async command => { const { type, input } = command, id = `${input.Key.userId.S}|${input.Key.tourId.S}`; if (type === "get") return { Item: rows.get(id) }; if (type === "delete") { rows.delete(id); return {}; }
    const item = { ...(rows.get(id) || {}) }; const [set, remove] = input.UpdateExpression.split(" REMOVE "); for (const part of set.replace("SET ", "").split(", ")) { const [name, value] = part.split(" = "); item[input.ExpressionAttributeNames[name]] = input.ExpressionAttributeValues[value]; } for (const name of (remove || "").split(", ").filter(Boolean)) delete item[name]; rows.set(id, item); return {}; } };
  const make = type => class { constructor(input) { this.type = type; this.input = input; } }, commands = { GetItemCommand: make("get"), UpdateItemCommand: make("update"), DeleteItemCommand: make("delete") };
  let calls = 0, wrong = "", dead = false, taken = 0, back = 0; const made = [], out = []; let own = kit, shown = kit;
  const llm = { complete: async ({ purpose, user, schema }) => { calls++; if (dead) throw new Error("down"); assert.equal(purpose, "write"); assert.equal(schema, TRANSLATE_SCHEMA); const list = JSON.parse(user.replace(/<\/?texts>/g, "")); return { json: { texts: list.map(text => wrong && text.includes(wrong) ? "perso" : `IT ${text}`) } }; } };
  const words = createEpkLanguages({ db, commands, tableName: "t", llm, limit: { take: async () => { taken++; return { ok: true, usedAt: 1 }; }, giveBack: async () => { back++; } }, aiLog: { made: async (user, row) => made.push(row), out: async (user, row) => out.push(row) }, kitOf: async () => own, publicKitOf: async () => shown });
  const reader = language => words.forReader(shown, { ownerId: "u", epk: "main", language });

  dead = true; assert.equal((await words.act("u", "main", { action: "make", language: "it" })).status, 502); assert.equal(back, 1, "a translation that failed isn't counted"); dead = false;
  wrong = "Night Owls"; let answer = await words.act("u", "main", { action: "make", language: "it" }); assert.equal(answer.status, 200); let it = answer.body.languages.find(one => one.language === "it");
  assert.equal(it.words.filter(word => !word.to).length, 1, "a line that lost its number and name stays open"); assert.ok(it.words.find(word => word.from === long).to.startsWith("IT In 1980")); assert.ok(made[0].texts.length === 6 && made[0].language === "it", "what he wrote is in the log before anyone sees it");
  assert.deepEqual((await reader("it")).kit, kit, "no yes: the club reads the act's own words"); assert.equal((await reader("it")).words, undefined);
  wrong = ""; answer = await words.act("u", "main", { action: "make", language: "it" }); it = answer.body.languages[0]; assert.ok(it.words.every(word => word.to) && !it.on); const spent = calls; await words.act("u", "main", { action: "make", language: "it" }); assert.equal(calls, spent, "made once");
  // The yes: ticked, every box, only this kit's texts.
  const given = it.words.map(word => ({ from: word.from, to: word.from === kit.shortPitch ? "Chitarre forti dal 1994" : word.to }));
  assert.equal((await words.act("u", "main", { action: "show", language: "it", words: given })).status, 409); assert.equal((await words.act("u", "main", { action: "show", language: "it", approve: true, words: given.slice(1) })).status, 409); assert.equal((await reader("it")).words, undefined);
  answer = await words.act("u", "main", { action: "show", language: "it", approve: true, words: [...given, { from: "Somebody else's words", to: "x" }] }); assert.ok(answer.body.languages[0].live && answer.body.languages[0].words.every(word => word.ok)); assert.equal(out.length, 1); assert.ok(out[0].ai && out[0].yes && !out[0].words.includes("Somebody"));
  let club = await reader("it"); assert.deepEqual(club.words, { from: "en", language: "it" }); assert.equal(club.kit.shortPitch, "Chitarre forti dal 1994"); assert.equal(club.kit.aiWritten, true); assert.deepEqual(club.kit.releases, kit.releases); assert.deepEqual(club.kit.pressQuotes, kit.pressQuotes); assert.equal(club.kit.artistName, kit.artistName);
  for (const other of ["en", "fr", "de", undefined, "__proto__"]) assert.equal((await reader(other)).words, undefined, String(other));
  // A changed bio has no yes: the whole kit goes back to the act's own words until it has one. A changed small line only shows that line as written.
  own = shown = { ...kit, achievements: ["Played with The Night Owls in 2011", "New prize 2026"] }; assert.equal((await reader("it")).kit.achievements[1], "New prize 2026"); assert.equal((await reader("it")).kit.shortPitch, "Chitarre forti dal 1994");
  own = { ...kit, shortBio: "A new story from 2026." }; assert.ok(translated(own, [[kit.shortPitch, "x"]]) === null); shown = own; assert.equal((await reader("it")).words, undefined); assert.ok((await words.look("u", "main")).body.languages[0].words.some(word => !word.to));
  shown = own = kit; await words.act("u", "main", { action: "hide", language: "it" }); assert.equal((await reader("it")).words, undefined); assert.ok((await words.look("u", "main")).body.languages[0].words.every(word => word.to), "taken down, not thrown away");
  await words.forget("u", "main"); assert.equal(rows.size, 0); assert.equal((await words.act("u", "main", { action: "make", language: "en" })).status, 400); assert.ok(taken > 0);
  const broken = createEpkLanguages({ db: { send: async () => { throw new Error("x"); } }, commands, tableName: "t", kitOf: async () => kit, publicKitOf: async () => kit }); assert.deepEqual((await broken.forReader(kit, { ownerId: "u", epk: "main", language: "it" })).kit, kit, "a kit always opens");

  // Wiring.
  const server = read("infrastructure/auth-api/index.mjs"); assert.equal(server.split(".forReader(").length, 3, "the public link and the club's own link"); assert.match(server, /path === "\/epk\/words"/); assert.match(read("aws-deploy-auth-api.ps1"), /"POST \/epk\/words", "GET \/epk\/words"/); assert.match(read("scripts/deploy-smoke.cjs"), /\/epk\/words/);
  const page = read("assets/epk-languages.js"), html = read("epk.html"); assert.ok(html.indexOf("epk-languages.js") < html.indexOf("assets/epk.js")); assert.ok(!/innerHTML/.test(page));
  const tables = new Function(`${page.match(/const WORDS = \{[\s\S]*?\n  \};/)[0]} return WORDS;`)(), keys = Object.keys(tables.it); for (const language of ["fr", "es"]) assert.deepEqual(Object.keys(tables[language]), keys, language);
  for (const [, words] of page.matchAll(/say\("([^"]+)"/g)) assert.ok(keys.includes(words), words);
  console.log("PASS a press kit in the club's own language: the act's yes first, no number, link or name lost, the original whenever in doubt");
})().catch(error => { console.error(error); process.exit(1); });
