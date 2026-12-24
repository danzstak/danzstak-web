"use strict";
// Help by meaning (owner 22 Dec: "Build smarter search"): the sorter also picks the Help answers that cover the
// question from an index of every Help item, so a question in new words still finds its answer. The picks come after
// the rule-matched asks and before the keyword hits; an unknown id is dropped; an off-topic question never gets in
// because of a pick.
const assert = require("node:assert/strict");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs");
  const H = await import("./infrastructure/auth-api/sigmund-help.mjs");

  // The index names every Help item once, and the sorter's schema accepts only those ids.
  const ids = H.SIGMUND_HELP.en.map(item => item.id);
  assert.equal(S.HELP_INDEX.split("\n").length, ids.length);
  for (const id of ids) assert.ok(S.HELP_INDEX.includes(`${id}: `), id);
  assert.ok(S.CLASSIFY_SYSTEM.includes("<help-index>") && S.CLASSIFY_SYSTEM.includes("Pick by meaning"));
  for (const language of ["it", "fr", "es"]) assert.deepEqual(H.SIGMUND_HELP[language].map(item => item.id), ids, `${language} Help shares the ids`);

  // Merging: picks first, unknown ids dropped, no repeats, at most three picks, the list kept short.
  assert.deepEqual(S.withHelpPicks("en", ["tour-hq", "no-such-id", "money-test"], [{ id: "mix-post" }, { id: "tour-hq" }]).map(item => item.id), ["tour-hq", "money-test", "mix-post"]);
  assert.equal(S.withHelpPicks("en", ["tour-hq", "money-test", "mix-post", "mix-react"], []).length, 3);
  assert.deepEqual(S.withHelpPicks("en", undefined, [{ id: "mix-post" }]).map(item => item.id), ["mix-post"]);
  assert.equal(S.withHelpPicks("fr", ["tour-hq"], [])[0].q, H.SIGMUND_HELP.fr.find(item => item.id === "tour-hq").q, "in the member's language");

  // End to end with a fake model.
  const records = new Map(), keyOf = k => `${k.userId.S}|${k.tourId.S}`;
  class GetItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const db = { async send(command) {
    const input = command.input, k = keyOf(input.Key), item = records.get(k) || { ...input.Key };
    if (command instanceof GetItemCommand) return { Item: records.get(k) };
    const values = input.ExpressionAttributeValues;
    if (values[":c"]) { records.set(k, { ...item, cents: { N: String(Number(item.cents?.N || 0) + Number(values[":c"].N)) } }); return {}; }
    records.set(k, { ...item, asks: { N: String(Number(item.asks?.N || 0) + Number((values[":one"] || values[":n"]).N)) } }); return {};
  } };
  let classify;
  const calls = [];
  const llm = { async complete(request) {
    calls.push(request);
    return request.purpose === "extract" ? { json: classify, model: "claude-haiku-4-5", usage: { input: 300, output: 20 } } : { json: { answer: "Here it is.", sources: [1], confidence: "checked" }, model: "claude-sonnet-5-5", usage: { input: 3000, output: 400 } };
  } };
  const handler = S.createSigmund({ db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => "user_1", corsHeaders: origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {}, tableName: "Tours", llm: async () => llm, search: async () => ({ async search() { return []; } }), loadPrompt: async () => "P", clock: () => Date.UTC(2026, 11, 22, 20), log: () => {}, dailyAsks: 30 });
  const ask = question => handler({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "en" }) });

  // A question no keyword rule catches gets the picked answer in front of the writer.
  const q = "where can i look at all my upcoming shows at a glance";
  assert.ok(!S.withHelpAsks("en", q, S.searchHelp("en", q)).some(item => item.id === "tour-hq"), "keywords alone miss it");
  classify = { music: true, search: "", site: { kind: "none", query: "", place: "" }, notes: [], help: ["tour-hq"] };
  const r = await ask(q);
  assert.equal(r.statusCode, 200, r.body);
  const write = calls.filter(c => c.purpose === "write").pop();
  assert.match(write.user, /\[1\] What is Music HQ\?/, "the picked Help answer is first");
  assert.ok(JSON.parse(r.body).sources.some(source => source.url === "https://danzstak.com/help.html#tour-hq"));
  assert.equal(calls.find(c => c.purpose === "extract").maxTokens, 300);
  assert.ok(calls.find(c => c.purpose === "extract").schema.required.includes("help"));

  // An off-topic question with no Help pick stays off topic; a DanzStak question the sorter matched to Help is answered
  // even when it said music: false (live check: "creepy dms on here" got profile-block with music: false).
  classify = { music: false, search: "", site: { kind: "none", query: "", place: "" }, notes: [], help: [] };
  assert.equal(JSON.parse((await ask("whats the weather in denver tonight")).body).offTopic, true);
  classify = { music: false, search: "", site: { kind: "none", query: "", place: "" }, notes: [], help: ["no-such-id"] };
  assert.equal(JSON.parse((await ask("whats the weather in denver tonight")).body).offTopic, true, "an unknown id is no pick");
  classify = { music: false, search: "", site: { kind: "none", query: "", place: "" }, notes: [], help: ["profile-block"] };
  const dm = JSON.parse((await ask("somebody keeps sending me creepy dms what do i do")).body);
  assert.ok(!dm.offTopic, "answered");
  assert.match(calls.filter(c => c.purpose === "write").pop().user, /\[1\] [^\n]*[Bb]lock/);

  console.log("sigmund help picks: ok");
})().catch(error => { console.error(error); process.exit(1); });
