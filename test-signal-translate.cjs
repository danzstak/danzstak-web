"use strict";
// The Signal in the reader's language (owner 11 Dec 2026: "Along with Danzstak members articles translated"). Checks:
// - a reader whose language differs from a story's gets the headline and story translated (?lang= first, then the
//   browser's Accept-Language), marked translatedFrom; a reader in the story's own language gets the original;
// - each story is translated once per language and kept on its record; an edit of the words translates again;
// - ?original=1 shows the author's own words; the article page says "Translated from …" and links to the original;
// - a translation that fails or is too slow never holds the page: the original shows;
// - the issue carries the reader's language and its "Around the scene" headlines put that language first.
const assert = require("node:assert/strict");

(async () => {
  const S = await import("./infrastructure/auth-api/signal.mjs");
  const origin = "https://danzstak.com";
  const artist = "11111111-1111-4111-8111-111111111111";
  const rows = new Map();
  const key = (userId, tourId) => `${userId}|${tourId}`;
  let updates = 0;
  const db = {
    async send(command) {
      const input = command.input, name = command.constructor.name;
      if (name === "PutItemCommand") { rows.set(key(input.Item.userId.S, input.Item.tourId.S), input.Item); return {}; }
      if (name === "GetItemCommand") return { Item: rows.get(key(input.Key.userId.S, input.Key.tourId.S)) };
      if (name === "DeleteItemCommand") { rows.delete(key(input.Key.userId.S, input.Key.tourId.S)); return {}; }
      if (name === "UpdateItemCommand") {
        updates += 1;
        const item = rows.get(key(input.Key.userId.S, input.Key.tourId.S));
        if (!item) throw Object.assign(new Error("gone"), { name: "ConditionalCheckFailedException" });
        item[input.ExpressionAttributeNames["#f"]] = input.ExpressionAttributeValues[":v"];
        return {};
      }
      if (name === "QueryCommand") {
        const partition = input.ExpressionAttributeValues[":p"]?.S || input.ExpressionAttributeValues[":u"]?.S;
        const prefix = input.ExpressionAttributeValues[":s"]?.S || "";
        let items = [...rows.values()].filter(item => item.userId.S === partition && item.tourId.S.startsWith(prefix)).sort((a, b) => a.tourId.S.localeCompare(b.tourId.S));
        if (input.ScanIndexForward === false) items.reverse();
        return { Items: items.slice(0, input.Limit || 1000) };
      }
      throw new Error(`unexpected ${name}`);
    }
  };
  class GetItemCommand { constructor(input) { this.input = input; } }
  class PutItemCommand { constructor(input) { this.input = input; } }
  class QueryCommand { constructor(input) { this.input = input; } }
  class DeleteItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const calls = [];
  let mode = "ok";
  const translate = async ({ text, from, to }) => {
    calls.push(`${from}>${to}`);
    if (mode === "fail") throw Object.assign(new Error("down"), { name: "ServiceUnavailableException" });
    if (mode === "slow") await new Promise(resolve => setTimeout(resolve, 200));
    return `[${to}] ${text}`;
  };
  const scene = async () => [
    { outlet: "Mixmag", site: "https://mixmag.net", language: "en", headline: "English news", link: "https://mixmag.net/a", at: "2026-12-10T10:00:00Z", picture: "" },
    { outlet: "Soundwall", site: "https://www.soundwall.it", language: "it", headline: "Notizia italiana", link: "https://www.soundwall.it/a", at: "2026-12-09T10:00:00Z", picture: "" }
  ];
  const now = Date.parse("2026-12-09T12:00:00Z");
  const signal = S.createSignal({
    db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand }, tableName: "tours",
    authenticate: async () => ({ userId: artist }), corsHeaders: () => ({ "access-control-allow-origin": origin }), allowedOrigins: new Set([origin]),
    epkOf: async () => ({ epkId: "eroticon-sf", act: "Eroticon", genres: ["Techno"], hometown: "Bologna", photoKey: "", logoKey: "" }),
    mediaPrefix: async () => "aaa", scene, translate, translateBudgetMs: 80, clock: () => now
  });
  const call = (method, path, { body, query, language } = {}) => signal.handle({ headers: { origin, ...(language ? { "accept-language": language } : {}) }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
  const json = response => JSON.parse(response.body);

  const posted = await call("POST", "/signal/stories", { body: { kind: "tour", headline: "Eroticon in tour a Bologna e Milano", body: "Il tour parte da Bologna il 12 gennaio.\n\nPoi Milano e Roma.", city: "Bologna", link: "", language: "it" } });
  assert.equal(posted.statusCode, 201);
  const id = json(posted).story.id;

  // An Italian reader: the original, nothing translated.
  let issue = json(await call("GET", "/signal/issue/current", { query: { lang: "it" } }));
  assert.equal(issue.language, "it", "the issue says which language it was made for");
  assert.equal(issue.stories[0].headline, "Eroticon in tour a Bologna e Milano");
  assert.equal(issue.stories[0].translatedFrom, undefined, "a story in the reader's own language is not marked");
  assert.equal(calls.length, 0, "nothing translated for a reader of the story's language");
  assert.deepEqual(issue.scene.map(row => row.language), ["it", "en"], "the Italian headlines first for an Italian reader");

  // An English reader (?lang=): translated, marked, and kept on the record.
  issue = json(await call("GET", "/signal/issue/current", { query: { lang: "en" } }));
  assert.equal(issue.stories[0].headline, "[en] Eroticon in tour a Bologna e Milano", "the headline in the reader's language");
  assert.equal(issue.stories[0].translatedFrom, "it", "marked as translated from Italian");
  assert.match(issue.stories[0].deck, /^\[en\] Il tour parte/, "the deck comes from the translated story");
  assert.equal(issue.stories[0].language, "en");
  assert.deepEqual(issue.scene.map(row => row.language), ["en", "it"], "English headlines first for an English reader");
  assert.equal(calls.length, 2, "headline and story, once");
  assert.equal(updates, 1, "the translation is kept on the story's record");
  json(await call("GET", "/signal/issue/current", { query: { lang: "en" } }));
  assert.equal(calls.length, 2, "the next English reader gets the kept translation: no new call");

  // The browser's language when ?lang= is missing or not one of The Signal's languages.
  issue = json(await call("GET", "/signal/issue/current", { query: { lang: "xx" }, language: "fr-FR,fr;q=0.9" }));
  assert.equal(issue.language, "fr");
  assert.equal(issue.stories[0].headline, "[fr] Eroticon in tour a Bologna e Milano", "a French browser reads it in French");

  // Portuguese (owner 11 Dec: "And Portuguese for Brazil and Portugal"): a Brazilian or Portuguese browser reads it in Portuguese.
  issue = json(await call("GET", "/signal/issue/current", { language: "pt-PT,pt;q=0.9" }));
  assert.equal(issue.language, "pt");
  assert.equal(issue.stories[0].headline, "[pt] Eroticon in tour a Bologna e Milano", "pt-PT reads Portuguese");
  assert.equal(json(await call("GET", "/signal/issue/current", { language: "pt-BR" })).language, "pt", "pt-BR too");
  assert.match((await call("GET", `/share/signal/${id}`, { language: "pt-BR" })).body, /<html lang="pt">[\s\S]*Traduzido de: italiano/, "the article page frame in Portuguese");

  // The article page: translated, says so, links to the original; ?original=1 is the author's own words.
  const page = await call("GET", `/share/signal/${id}`, { language: "de-DE" });
  assert.match(page.body, /<html lang="de">/, "the page in the reader's language");
  assert.ok(page.body.includes("[de] Eroticon in tour a Bologna e Milano"), "the headline translated");
  assert.match(page.body, /class="sg-art__tr">Übersetzt aus: Italienisch · <a href="https:\/\/api\.danzstak\.com\/share\/signal\/[^"]+\?original=1" lang="it">Leggi l&#39;originale<\/a>/, "says where it came from, the original one tap away");
  assert.equal(page.headers.vary, "Accept-Language", "caches keep one page per language");
  const original = await call("GET", `/share/signal/${id}`, { query: { original: "1" }, language: "de-DE" });
  assert.ok(original.body.includes("Eroticon in tour a Bologna e Milano") && !original.body.includes("[de]"), "?original=1: the author's words");
  assert.ok(!original.body.includes("sg-art__tr"), "no translation note on the original");
  assert.equal(json(await call("GET", `/signal/story/${id}`, { query: { lang: "es" } })).story.translatedFrom, "it", "one story by its own route, translated");

  // An edit of the words translates again; the old translation is never shown for new words.
  const item = [...rows.values()].find(row => row.id?.S === id);
  item.headline = { S: "Eroticon in tour: aggiunta Roma" };
  const before = calls.length;
  issue = json(await call("GET", "/signal/issue/current", { query: { lang: "en" } }));
  assert.equal(issue.stories[0].headline, "[en] Eroticon in tour: aggiunta Roma");
  assert.equal(calls.length, before + 2, "new words, new translation");

  // Translation down or slow: the original shows, the page never waits or fails.
  mode = "fail";
  item.headline = { S: "Eroticon: nuove date a Napoli" };
  const failed = await call("GET", "/signal/issue/current", { query: { lang: "es" } });
  assert.equal(failed.statusCode, 200, "a failed translation never fails the issue");
  assert.equal(json(failed).stories[0].headline, "Eroticon: nuove date a Napoli", "the original instead");
  mode = "slow";
  const slow = json(await call("GET", "/signal/issue/current", { query: { lang: "de" } }));
  assert.equal(slow.stories[0].headline, "Eroticon: nuove date a Napoli", "too slow: the original now");
  await new Promise(resolve => setTimeout(resolve, 300));
  mode = "ok";
  assert.equal(json(await call("GET", "/signal/issue/current", { query: { lang: "de" } })).stories[0].headline, "[de] Eroticon: nuove date a Napoli", "kept for the next reader once it finished");

  // Without a translator (or the language not one of The Signal's), everyone gets the original.
  const plain = S.createSignal({ db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand }, tableName: "tours", authenticate: async () => null, corsHeaders: () => ({}), allowedOrigins: new Set([origin]), epkOf: async () => null, clock: () => now });
  const untranslated = JSON.parse((await plain.handle({ headers: {}, queryStringParameters: { lang: "en" } }, "GET", "/signal/issue/current")).body);
  assert.equal(untranslated.stories[0].headline, "Eroticon: nuove date a Napoli");
  assert.equal(untranslated.stories[0].translatedFrom, undefined);

  // The front page asks for its reader's language and marks translated stories.
  const fs = require("node:fs");
  const page2 = fs.readFileSync("assets/signal.js", "utf8");
  assert.ok(page2.includes("/signal/issue/current?lang=${language}"), "the front page sends the reader's language");
  for (const code of ["it", "fr", "es", "de", "pt"]) assert.match(page2, new RegExp(`    ${code}: \\{ translatedFrom: "[^"]+\\{language\\}"`), `"Translated from" in ${code}`);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /createSignal\(\{\s*db, commands: \{[^}]*UpdateItemCommand[^}]*\}[\s\S]{0,200}translate: translateText/, "the Auth API gives The Signal Amazon Translate and keeps translations");
  console.log("The Signal translation checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
