// Sigmund's small talk (owner 21 Dec 2026: "his response to thanks was to mechanical"; then "Words OK, keep free"):
// a thanks, hello or goodbye on its own gets a short warm reply in its own language, with no model call and no
// question spent; anything more still goes through his normal check.
const assert = require("node:assert/strict");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs");

  // --- The owner's English words, exactly.
  assert.equal(S.SMALL_TALK.thanks.en, "You're welcome. Good luck with it. I'm here when you need me.");
  assert.equal(S.SMALL_TALK.hello.en, "Hey! What are you working on?");
  assert.equal(S.SMALL_TALK.bye.en, "See you. Good luck out there.");
  for (const kind of ["thanks", "hello", "bye"]) assert.deepEqual(Object.keys(S.SMALL_TALK[kind]).sort(), ["en", "es", "fr", "it"]);

  // --- Each kind in all four languages, with punctuation, emoji, a lead-in or his name.
  const cases = [
    ["Thanks", "thanks", "en"], ["thank you!", "thanks", "en"], ["Thank you 🙏", "thanks", "en"], ["ok thanks sigmund", "thanks", "en"], ["thx", "thanks", "en"], ["Cheers!", "thanks", "en"], ["appreciate it", "thanks", "en"],
    ["Grazie mille!", "thanks", "it"], ["grazie", "thanks", "it"], ["Merci beaucoup !", "thanks", "fr"], ["merci", "thanks", "fr"], ["¡Gracias!", "thanks", "es"], ["muchas gracias", "thanks", "es"],
    ["hi", "hello", "en"], ["Hey!", "hello", "en"], ["Hello there", "hello", "en"], ["Buongiorno", "hello", "it"], ["Bonjour !", "hello", "fr"], ["Hola", "hello", "es"],
    ["Bye!", "bye", "en"], ["see you later", "bye", "en"], ["goodbye 👋", "bye", "en"], ["Arrivederci", "bye", "it"], ["au revoir", "bye", "fr"], ["Adiós", "bye", "es"], ["hasta luego", "bye", "es"]
  ];
  for (const [question, kind, language] of cases) {
    const got = S.smallTalk(question);
    assert.ok(got, `${question} is small talk`);
    assert.equal(got.kind, kind, question); assert.equal(got.language, language, question);
    assert.equal(got.answer, S.SMALL_TALK[kind][language], question);
  }
  // Words that greet first and say goodbye later in a talk.
  assert.equal(S.smallTalk("ciao").kind, "hello");
  assert.equal(S.smallTalk("ciao", { talking: true }).kind, "bye");
  assert.equal(S.smallTalk("Salut", { talking: true }).language, "fr");

  // --- Anything more goes through the normal check.
  for (const question of ["thanks, but what about my contract?", "thank you for the music", "thanks?", "hey what is a rider", "hi, can you check my EPK", "thanks for the help with the booking at the club last week", "Hello, Goodbye by The Beatles"]) {
    assert.equal(S.smallTalk(question), null, `${question} is a real message`);
  }

  // --- Through Ask Sigmund: no model call, no question spent, kept in his chat; a real question still counts.
  const records = new Map();
  const counted = [];
  const keyOf = (table, key) => `${table}|${Object.values(key).map(value => value.S).join("|")}`;
  class GetItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const db = { async send(command) {
    const input = command.input, k = keyOf(input.TableName, input.Key);
    if (command instanceof GetItemCommand) return { Item: records.get(k) };
    const item = records.get(k) || { ...input.Key }, values = input.ExpressionAttributeValues || {};
    const add = /ADD (\w+) :(\w+)/.exec(input.UpdateExpression);
    if (add && add[1] === "asks" && values[`:${add[2]}`]?.N === "1") counted.push(input.Key);
    if (add) item[add[1]] = { N: String(Number(item[add[1]]?.N || 0) + Number(values[`:${add[2]}`].N)) };
    records.set(k, item);
    return {};
  } };
  const calls = [], saved = [];
  const llm = { async complete(request) { calls.push(request.purpose); return request.purpose === "extract" ? { json: { music: true, search: "", notes: [] }, usage: { input: 1, output: 1 } } : { text: "A real answer about the contract.", usage: { input: 1, output: 1 } }; } };
  const memory = { async history() { return []; }, async notes() { return []; }, async save(userId, question, answer) { saved.push([question, answer]); }, async addNotes() { return []; }, async saveSearch() {}, remembering: reader => reader };
  const handler = S.createSigmund({ db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => "user_1", corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "Tours", llm: async () => llm, search: async () => null, loadPrompt: async () => "", memory, clock: () => Date.UTC(2026, 11, 22, 2), log: () => {}, dailyAsks: 30 });
  const ask = async (question, language = "en") => {
    const response = await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language }) });
    return { status: response.statusCode, data: JSON.parse(response.body) };
  };
  let r = await ask("Thanks");
  assert.equal(r.status, 200);
  assert.equal(r.data.answer, "You're welcome. Good luck with it. I'm here when you need me.");
  assert.deepEqual(r.data.sources, []); assert.equal(r.data.smallTalk, true); assert.equal(r.data.offTopic, undefined);
  assert.equal(r.data.asksLeftToday, 30, "a thanks spends no question");
  assert.equal(calls.length, 0, "no model call");
  assert.deepEqual(saved, [["Thanks", S.SMALL_TALK.thanks.en]], "kept in his chat like any turn");
  r = await ask("Grazie!", "en");
  assert.equal(r.data.answer, S.SMALL_TALK.thanks.it, "answered in the words' own language");
  assert.equal(r.data.asksLeftToday, 30);
  r = await ask("thanks, but what about my contract?");
  assert.ok(calls.length > 0, "a real question reaches the model");
  assert.equal(r.data.smallTalk, undefined);
  assert.equal(counted.length, 1, "and is counted as a question (the small talk before it wasn't)");

  // --- The connector path (no member) gives the same reply with no model call.
  const before = calls.length;
  const out = await handler.answer({ question: "hola", language: "en" });
  assert.equal(out.status, 200);
  assert.equal(out.data.answer, S.SMALL_TALK.hello.es);
  assert.equal(calls.length, before, "no model call for the connector either");

  console.log("PASS Sigmund small talk: thanks, hello and goodbye in 4 languages, no model call, no question spent");
})().catch(error => { console.error(error); process.exit(1); });
