"use strict";
// Sigmund's memory (owner 2026-12-08: "A dbase needs to be made so Sigmund does not forget"; chose all three):
// each member's chats (private, on any device, cleared any time), short notes about the member (seen and deleted by
// them, nothing private kept), and the pages and searches he read on the web (shared, no member data, hashed keys).
const assert = require("node:assert/strict");
const fs = require("node:fs");

class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class PutItemCommand extends Command {}
class DeleteItemCommand extends Command {}
class UpdateItemCommand extends Command {}

(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-memory.mjs");
  const S = await import("./infrastructure/auth-api/sigmund.mjs");
  const records = new Map(), keyOf = k => `${k.userId.S}|${k.tourId.S}`;
  const db = { async send(command) {
    const input = command.input;
    if (command instanceof GetItemCommand) return { Item: records.get(keyOf(input.Key)) };
    if (command instanceof PutItemCommand) { records.set(keyOf(input.Item), structuredClone(input.Item)); return {}; }
    if (command instanceof DeleteItemCommand) { records.delete(keyOf(input.Key)); return {}; }
    // UpdateItem: the asks and cost counters only.
    const k = keyOf(input.Key), item = records.get(k) || { ...input.Key }, values = input.ExpressionAttributeValues;
    if (values[":c"]) { records.set(k, { ...item, cents: { N: String(Number(item.cents?.N || 0) + Number(values[":c"].N)) } }); return {}; }
    const asks = Number(item.asks?.N || 0);
    if (input.ConditionExpression && asks >= Number(values[":cap"].N)) throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" });
    records.set(k, { ...item, asks: { N: String(asks + Number((values[":one"] || values[":n"]).N)) } }); return {};
  } };
  let clock = Date.UTC(2026, 11, 8, 12);
  const memory = M.createSigmundMemory({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand }, tableName: "Tours", clock: () => clock });

  // Notes: short, music life only, nothing private; the same fact said again replaces the old one; 20 at most.
  assert.equal(M.cleanNote("Plays bass in Night Shift"), "Plays bass in Night Shift");
  for (const bad of ["my email is ana@band.it", "call me on +39 333 123 4567", "my wife is sick", "my password is hunter2", "lives at 12 Main Street", "x"]) assert.equal(M.cleanNote(bad), "", bad);
  let notes = await memory.addNotes("u1", ["Plays bass in Night Shift", "my email is ana@band.it", "Working on a debut EP", "From Oakland", "a fourth note is ignored"]);
  assert.deepEqual(notes.map(n => n.text), ["Plays bass in Night Shift", "Working on a debut EP", "From Oakland"]);
  notes = await memory.addNotes("u1", ["plays bass in night shift!"]);
  assert.equal(notes.length, 3, "the same fact isn't kept twice"); assert.equal(notes[0].text, "plays bass in night shift!");
  for (let n = 0; n < 25; n += 1) await memory.addNotes("u1", [`Note number ${n} about the band`]);
  assert.equal((await memory.notes("u1")).length, M.NOTES_MAX);
  assert.deepEqual(await memory.notes("u2"), [], "each member's notes are their own");

  // Chats: question and answer kept, the last 40 turns, 180 days after the last chat.
  await memory.save("u1", "How do I pitch a club?", { answer: "Short and specific.", sources: [{ kind: "web", title: "Guide", url: "https://x.example/" }], cards: [] });
  let chat = await memory.history("u1");
  assert.deepEqual(chat.map(turn => turn.role), ["member", "sigmund"]); assert.equal(chat[1].sources[0].url, "https://x.example/");
  for (let n = 0; n < 30; n += 1) await memory.save("u1", `q${n}`, { answer: `a${n}` });
  chat = await memory.history("u1");
  assert.equal(chat.length, M.CHAT_TURNS); assert.equal(chat[chat.length - 1].text, "a29");
  assert.equal(Number(records.get("u1|SIGMUND#CHAT").expiresAt.N), Math.floor((clock + 180 * 86400000) / 1000));

  // The web: a page read once isn't fetched again for 7 days; a search is kept a day; keys carry no words.
  let fetched = 0;
  const reader = memory.remembering(async url => { fetched += 1; return { ok: true, title: "Royalties", text: "Mechanical   royalties are paid for copies." }; });
  assert.equal((await reader("https://pro.example/royalties")).text, "Mechanical   royalties are paid for copies.");
  assert.equal((await reader("https://pro.example/royalties")).text, "Mechanical royalties are paid for copies.");
  assert.equal(fetched, 1, "the second read comes from memory");
  clock += 8 * 86400000;
  await reader("https://pro.example/royalties"); assert.equal(fetched, 2, "after 7 days he reads it again");
  await memory.saveSearch("Music Royalties", [{ url: "https://a.example/", title: "A", site: "a.example", snippet: "s", extra: "dropped" }]);
  assert.deepEqual(await memory.cachedSearch("  music royalties "), [{ url: "https://a.example/", title: "A", site: "a.example", snippet: "s" }]);
  assert.ok([...records.keys()].filter(k => k.startsWith("sigmund-web|")).every(k => /\|(page|search)#[a-f0-9]{64}$/.test(k)), "web keys are hashes");
  clock += 2 * 86400000;
  assert.equal(await memory.cachedSearch("music royalties"), null, "a search is kept a day");

  // Forgetting: one note, or everything.
  const one = (await memory.notes("u1"))[0];
  assert.ok(!(await memory.forgetNote("u1", one.id)).some(n => n.id === one.id));
  await memory.forgetAll("u1");
  assert.deepEqual(await memory.history("u1"), []); assert.deepEqual(await memory.notes("u1"), []);

  // Sigmund with memory: the stored chat is the conversation, notes reach him, searches and pages are remembered.
  let classify = { music: true, search: "music royalties explained", notes: ["Plays bass in Night Shift", "my password is x"], site: { kind: "none", query: "", place: "" } };
  const calls = [];
  const llm = { async complete(request) { calls.push(request); return request.purpose === "extract" ? { json: classify, model: "claude-haiku-4-5", usage: { input: 1, output: 1 } } : { json: { answer: "Royalties come from copies and plays.", sources: [1] }, model: "claude-sonnet-5-5", usage: { input: 1, output: 1 } }; } };
  let searches = 0, reads = 0;
  const search = { async search() { searches += 1; return [{ url: "https://pro.example/guide", title: "Guide", site: "pro.example", snippet: "snip" }]; } };
  const readPage = async () => { reads += 1; return { ok: true, title: "Guide", text: "Performance royalties come from plays." }; };
  const handler = S.createSigmund({ db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => "u3", corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "Tours", llm: async () => llm, search: async () => search, readPage: async () => readPage, memory, loadPrompt: async () => "", clock: () => clock, dailyAsks: 10 });
  const call = (method, route, body) => handler({ requestContext: { http: { method } }, rawPath: route, headers: { origin: "https://danzstak.com" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const body = r => JSON.parse(r.body);

  let state = body(await call("GET", "/sigmund"));
  assert.equal(state.memory, true); assert.deepEqual(state.history, []); assert.deepEqual(state.notes, []);
  const first = await call("POST", "/sigmund/chat", { question: "How do royalties work?", language: "en", history: [{ role: "member", text: "the page's own words are ignored" }] });
  assert.equal(first.statusCode, 200, first.body);
  assert.deepEqual(body(first).notes.map(n => n.text), ["Plays bass in Night Shift"], "notes kept, the private one dropped");
  assert.doesNotMatch(calls.find(c => c.purpose === "extract").user, /page's own words/, "the stored chat is the conversation");
  calls.length = 0;
  await call("POST", "/sigmund/chat", { question: "And for a cover?", language: "en" });
  const write = calls.find(c => c.purpose === "write");
  assert.match(write.user, /<member-notes>[\s\S]*Plays bass in Night Shift/, "he knows what the member told him");
  assert.match(write.user, /<conversation>[\s\S]*How do royalties work\?/, "he remembers the last chat");
  assert.equal(searches, 1, "the same search isn't paid for twice"); assert.equal(reads, 1, "the same page isn't read twice");
  state = body(await call("GET", "/sigmund"));
  assert.equal(state.history.length, 4, "the chat comes back on any device");
  assert.equal((await call("POST", "/sigmund/forget", { note: "nope" })).statusCode, 400);
  // Owner 2026-12-23: "Sigmund should know to erase the chat". The chat goes, the notes stay.
  // "or save a chat": a copy, once, opened by its member only; no model, no question.
  const before = calls.length, get = (saved, who = handler) => who({ requestContext: { http: { method: "GET" } }, rawPath: "/sigmund", queryStringParameters: { saved }, headers: { origin: "https://danzstak.com" } });
  const kept = body(await call("POST", "/sigmund/chat", { save: true })).saved;
  assert.equal(kept.length, 1); assert.equal(kept[0].title, "How do royalties work?"); assert.equal(calls.length, before, "no model");
  assert.equal(body(await call("POST", "/sigmund/chat", { save: true })).saved.length, 1, "the same chat isn't saved twice");
  assert.equal(body(await get(kept[0].id)).turns.length, 4); assert.equal((await get("000000000000")).statusCode, 404);
  assert.equal(body(await get("all")).saved[0].turns.length, 4, "Download my data has its words");
  assert.deepEqual(body(await call("POST", "/sigmund/forget", { chat: true })), { history: [] });
  assert.deepEqual(body(await call("POST", "/sigmund/chat", { save: true })), { empty: true });
  const cleared = body(await call("GET", "/sigmund"));
  assert.deepEqual(cleared.history, []); assert.equal(cleared.notes.length, 1, "what he remembers stays"); assert.equal(cleared.saved.length, 1, "the saved copy stays");
  for (let n = 0; n < M.SAVED_MAX; n++) { await memory.save("u9", `Question ${n}`, { answer: "a" }); assert.ok((await memory.saveChat("u9")).list); }
  await memory.save("u9", "One more", { answer: "a" }); assert.deepEqual(await memory.saveChat("u9"), { full: true }); assert.equal((await memory.savedList("u9")).length, M.SAVED_MAX);
  const gone = (await memory.savedList("u9"))[0].id; assert.equal((await memory.forgetSaved("u9", gone)).length, M.SAVED_MAX - 1); assert.equal(await memory.savedChat("u9", gone), null);
  assert.deepEqual(body(await call("POST", "/sigmund/forget", { note: state.notes[0].id })).notes, []);
  assert.deepEqual(body(await call("POST", "/sigmund/forget", { all: true })), { notes: [], history: [] });
  assert.deepEqual(body(await call("GET", "/sigmund")).history, []); assert.deepEqual(body(await call("GET", "/sigmund")).saved, [], "forget everything takes the saved chats too");

  // Wiring: the Lambda gives him memory, the route is deployed, the panel shows it, the download includes it.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /memory: createSigmundMemory\(/);
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"POST \/sigmund\/forget"/);
  const panel = fs.readFileSync("assets/sigmund.js", "utf8");
  assert.match(panel, /\/sigmund\/forget/); assert.match(panel, /function renderMemory/);
  // Typed, "clear this chat" is an ask in every language; a question about clearing something else goes to Sigmund.
  const source = /new RegExp\("\^\(\?:\(\?:ok[\s\S]*?\)\*\$"\)/.exec(panel)[0], norm = /const plainAsk = [^\n]+/.exec(panel)[0], saving = /const SAVE_ASK = [\s\S]*?\)\*\$"\);/.exec(panel)[0];
  const asksToClear = new Function(`const CLEAR_ASK = ${source}; ${norm} return text => CLEAR_ASK.test(plainAsk(text));`)(), asksToSave = new Function(`${saving} ${norm} return text => SAVE_ASK.test(plainAsk(text));`)();
  for (const text of ["Save this chat", "keep this conversation", "Can you save the chat for me?", "Salva questa chat", "Enregistre cette conversation", "Guarda este chat"]) assert.ok(asksToSave(text) && !asksToClear(text), text);
  for (const text of ["How do I save money on tour?", "Save this chat and email it to Ana", "Save my EPK", "Keep a chat going with a promoter?"]) assert.equal(asksToSave(text), false, text);
  for (const text of ["Clear this chat", "clear chat", "Erase the chat.", "Clear the chatbox", "clear chat box", "Can you delete this conversation?", "sigmund please clear my chat history", "Cancella questa chat", "puoi svuotare la chat?", "Efface cette conversation", "Supprime la discussion s'il te plaît", "Borra este chat", "vacía la conversación"]) assert.equal(asksToClear(text), true, text);
  for (const text of ["How do I clear a sample?", "How do I delete a group chat?", "Delete my profile", "Clear my profile posts", "Delete my messages", "delete my account", "Clear this chat and book me a gig", "Don't clear this chat", "Can I delete a chat with a promoter?", "Cancella il mio profilo", "chat"]) assert.equal(asksToClear(text), false, text);
  // The phone's own chat clears on the same words (owner's phone, 28 Dec 2026: "clear this chat" was answered, not done).
  const phone = fs.readFileSync("assets/sigmund-server-chat.js", "utf8"); assert.ok(phone.includes(source) && phone.includes(norm)); assert.match(phone, /CLEAR_ASK\.test\(plainAsk\(text\)\)\) return wipe\(\)/);
  for (const words of ["What Sigmund remembers", "Cosa ricorda Sigmund", "Ce dont Sigmund se souvient", "Lo que recuerda Sigmund"]) assert.ok(panel.includes(words), words);
  assert.match(fs.readFileSync("assets/account-export.js", "utf8"), /sigmund: "\/sigmund\?saved=all"/);
  assert.match(fs.readFileSync("assets/account-export-core.js", "utf8"), /sigmund: \{ chats:[^\n]*savedChats:/);
  // Owner 2026-12-08: "Sigmund played bass in the gills from the bayarea" (in his rules, so the private prompt can't lose it).
  assert.match(S.RULES, /played bass in The Gills, a band from the San Francisco Bay Area/);
  assert.match(S.RULES, /host The Fishbowl Report with your sidekick Shredder/);
  assert.match(S.FALLBACK_PROMPT, /You host The Fishbowl Report, a show with your sidekick Shredder/);
  console.log("Sigmund's memory: chats on any device, notes the member controls (nothing private), shared web memory, forget one or all");
})().catch(error => { console.error(error); process.exit(1); });
