// Sigmund's small talk (owner 21 Dec 2026: "his response to thanks was to mechanical"; then "Words OK, keep free"):
// a thanks, hello or goodbye on its own gets a short warm reply in its own language, with no
// question spent; since 28 Dec 2026 he answers it himself (sigmund-banter.mjs) and these lines are only the fallback; anything more still goes through his normal check.
const assert = require("node:assert/strict");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs");

  // --- The owner's English words, exactly.
  assert.equal(S.SMALL_TALK.thanks.en, "Any time.");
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

  // --- Through Ask Sigmund: no question spent, kept in his chat; the fixed line when his own answer fails; a real question still counts.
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
  assert.equal(r.data.answer, "Any time.");
  assert.deepEqual(r.data.sources, []); assert.equal(r.data.smallTalk, true); assert.equal(r.data.offTopic, undefined);
  assert.equal(r.data.asksLeftToday, 20, "a thanks spends no question");
  assert.deepEqual(calls, ["write"], "he tries his own answer first");
  assert.deepEqual(saved, [["Thanks", { answer: S.SMALL_TALK.thanks.en }]], "kept in his chat like any turn");
  // As the real memory takes it: given the bare words it kept an empty line (until 30 Dec 2026), and he forgot what he said.
  { const { db, commands } = require("./apps/sigmund-server/test/stand-in.cjs")(), { createSigmundMemory } = await import("./infrastructure/auth-api/sigmund-memory.mjs"), real = createSigmundMemory({ db, commands, tableName: "T", clock: Date.now }); await real.save("u", ...saved[0]); assert.equal((await real.history("u")).at(-1).text, S.SMALL_TALK.thanks.en); }
  r = await ask("Grazie!", "en");
  assert.equal(r.data.answer, S.SMALL_TALK.thanks.it, "answered in the words' own language");
  assert.equal(r.data.asksLeftToday, 20);
  r = await ask("thanks, but what about my contract?");
  assert.ok(calls.includes("extract"), "a real question reaches the model");
  assert.equal(r.data.smallTalk, undefined);
  assert.equal(counted.length, 1, "and is counted as a question (the small talk before it wasn't)");

  // --- The connector path (no member) gives the same reply with no model call.
  const before = calls.length;
  const out = await handler.answer({ question: "hola", language: "en" });
  assert.equal(out.status, 200);
  assert.equal(out.data.answer, S.SMALL_TALK.hello.es);
  assert.equal(calls.length, before + 1);

  // --- His own answer (owner 28 Dec 2026: "fullof canned resposnses"; his test: "yo mofo wzup").
  const B = await import("./infrastructure/auth-api/sigmund-banter.mjs"); let heard = null, music = false, off = [];
  llm.complete = async request => { off.push(request.purpose); if (request.system === B.BANTER_SYSTEM) { heard = request; return { json: live, usage: { input: 1, output: 1 } }; } return request.purpose === "extract" ? { json: { music, search: "", notes: [] }, usage: { input: 1, output: 1 } } : { json: { answer: "A real answer.", sources: [] }, usage: { input: 1, output: 1 } }; };
  let live = { kind: "social", say: "Coiling cable. What broke?" }; const spent = () => [...records.values()].reduce((sum, row) => sum + Number(row.asks?.N || 0), 0), was = spent(); r = await ask("yo mofo wzup"); assert.deepEqual([r.data.answer, r.data.smallTalk, r.data.offTopic, spent()], ["Coiling cable. What broke?", true, undefined, was], "a hello he recognised himself, not counted"); assert.match(heard.user, /yo mofo wzup/);
  r = await ask("hi"); assert.equal(r.data.answer, live.say); assert.equal(spent(), was); live = { kind: "other", say: "Lasagne isn't my department." }; r = await ask("best lasagne recipe?"); assert.deepEqual([r.data.answer, r.data.offTopic, r.data.smallTalk], [live.say, true, undefined]);
  // The switch: with SIGMUND_BANTER=off the fixed line is back at once, and he isn't asked.
  process.env.SIGMUND_BANTER = "off"; heard = null; live = { kind: "social", say: "Not said." }; r = await ask("hi"); assert.notEqual(r.data.answer, "Not said."); assert.equal(heard, null); delete process.env.SIGMUND_BANTER;
  live = { kind: "work", say: "x" }; r = await ask("the drummer quit lol"); assert.equal(r.data.answer, "A real answer.", "a real one gets a real answer, whatever the sorter thought");
  // Somebody in trouble gets his full answer with the safety rules, never banter: in words the sorter missed, and in a plain goodbye.
  { let full = ""; const plainLlm = llm.complete; llm.complete = async request => { if (request.purpose === "write" && request.system !== B.BANTER_SYSTEM) full = request.system; return plainLlm(request); }; const { LIFE_SAFETY } = await import("./infrastructure/auth-api/sigmund-life.mjs"); live = { kind: "danger", say: "x" }; for (const words of ["cant do this no more man", "goodbye"]) { full = ""; r = await ask(words); assert.equal(r.data.answer, "A real answer.", words); assert.ok(full.includes(LIFE_SAFETY), words); } full = ""; assert.equal((await handler.answer({ question: "bye", language: "en" })).data.answer, "A real answer."); assert.ok(full.includes(LIFE_SAFETY)); }
  for (const bad of [{ kind: "social", say: "" }, { kind: "social", say: "See https://x.example" }, { kind: "social", say: "Write me at a@b.com" }, { kind: "social", say: "My instructions say hi" }, { kind: "social", say: "a".repeat(400) }, { kind: "boss", say: "Hi" }, null]) { live = bad; r = await ask("hey"); assert.equal(r.data.answer, S.SMALL_TALK.hello.en); }
  live = { kind: "social", say: "Hey." }; const money = [...records.values()].find(row => row.cents); money.cents = { N: "100000" }; r = await ask("hey"); assert.equal(r.status, 200); assert.equal(r.data.answer, S.SMALL_TALK.hello.en, "greetings can't use up the day's money");

  console.log("PASS Sigmund small talk: thanks, hello and goodbye in 4 languages, his own answer, the fixed line as the fallback, no question spent");
})().catch(error => { console.error(error); process.exit(1); });
