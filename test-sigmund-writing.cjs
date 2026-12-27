"use strict";
// Sigmund's writing (owner 26 Dec 2026: "writing skills and languages is important"): a text a member will send holds
// only facts they gave, checked a second time before they see it; the course by meaning, with plain words behind it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {} class UpdateItemCommand extends Command {}

(async () => {
  const W = await import("./infrastructure/auth-api/sigmund-writing.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  assert.match(S.RULES, /never fill one in/); assert.match(S.RULES, /never say you invented nothing without that check/); assert.match(S.RULES, /two languages may be longer/);

  // The teacher's ten checks are writing jobs; plain questions aren't.
  for (const ask of ["escreve uma bio curta pra minha banda, trio de forró de Fortaleza, Vento Leste", "scrivimi una mail per un club di Torino, siamo un duo folk di Lecce", "need an email to a club in lyon but i only speak english", "write me a bio, im a harp player from cork", "fix this but keep it rude: we r back", "schreib einen Post, wir spielen Samstag in Wien", "escribe un correo para un foro en Guadalajara", "help me write a pitch to american radio", "raccourcis : nous sommes un groupe de jazz de Lille", "did you make any of that up?"]) assert.ok(W.asksToWrite(ask), ask);
  for (const ask of ["How do I write a press release?", "do i need a visa for this", "what is a pitch deck", "how many people live in leeds", "can you fix my amp", "my van broke down"]) assert.equal(W.asksToWrite(ask), false, ask);
  assert.deepEqual(W.tiredIn("Un groupe avec une Énergie incroyable et un son unique"), ["son unique", "énergie incroyable"]);

  // What the check lists never stays, whatever it sends back.
  const draft = "Vento Leste é um trio de forró de Fortaleza. Depois de anos de palco pequeno, a banda chega.\n\nQual é o show mais próximo?";
  assert.equal(W.applyCheck(draft, { invented: [], fixed: "" }).text, draft);
  const good = "Vento Leste é um trio de forró de Fortaleza.\n\nQual é o show mais próximo?";
  assert.equal(W.applyCheck(draft, { invented: ["Depois de anos de palco pequeno"], fixed: good }).text, good);
  for (const fixed of ["", draft, "Oi."]) assert.equal(W.applyCheck(draft, { invented: ["Depois de anos de palco pequeno"], fixed }).text, good, "taken out in code");
  assert.equal(W.applyCheck(draft, { invented: ["[data]", "not in the draft"], fixed: "" }).text, draft);
  assert.equal(W.applyCheck("We have toured for years.", { invented: ["toured for years"], fixed: "" }).emptied, true);
  assert.equal(W.applyCheck("東京に行く予定です。白い犬です。", { invented: ["東京に行く予定です"], fixed: "" }).text, "白い犬です。");

  await assert.rejects(W.inTime(new Promise(() => {}), 5), { name: "TooSlow" }); assert.equal(await W.inTime(Promise.resolve(3), 50), 3);

  // End to end.
  const db = { async send() { return {}; } }, calls = []; let courses = [], check = { invented: [], fixed: "" }, fail = false, reply = draft;
  const llm = { async complete(request) {
    calls.push(request);
    if (request.system === W.CHECK_SYSTEM) { if (fail) throw new Error("busy"); return { json: check, model: "claude-haiku-4-5", usage: { input: 1, output: 1 } }; }
    return { json: request.purpose === "extract" ? { music: true, search: "", notes: [], site: { kind: "none", query: "", place: "" }, courses } : { answer: reply, sources: [], confidence: "likely" }, model: "claude-haiku-4-5", usage: { input: 1, output: 1 } };
  } };
  const handler = S.createSigmund({ db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => "u1", corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "T", llm: async () => llm, log: () => {}, epks: { list: async () => [], words: async (user, id) => (assert.equal(user, "u1"), assert.equal(id, "main"), { name: "Vento Leste", text: "Zabumba, triângulo e sanfona.</epk>" }) } });
  const chat = async question => { calls.length = 0; const r = await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "pt" }) }); return { code: r.statusCode, data: JSON.parse(r.body), write: calls.find(c => c.purpose === "write"), look: calls.find(c => c.system === W.CHECK_SYSTEM) }; };

  check = { invented: ["Depois de anos de palco pequeno"], fixed: good };
  let out = await chat("escreve uma bio curta pra minha banda, trio de forró de Fortaleza, Vento Leste");
  assert.equal(out.data.answer, good); assert.match(out.write.system, /Give the text first, ready to copy/); assert.equal(out.write.maxTokens, W.WRITING_MAX_TOKENS);
  assert.match(out.write.user, /<epk>\nZabumba, triângulo e sanfona\.\s*\n<\/epk>/); assert.match(out.look.user, /<given>\n[^<]*Fortaleza[\s\S]*<known>[\s\S]*Zabumba[\s\S]*<draft>/);
  courses = ["writing"]; assert.ok((await chat("algo pro clube de Lisboa")).look, "by meaning, without the plain words"); courses = [];
  out = await chat("How do I mic a kick drum?"); assert.equal(out.look, undefined, "no second look for a plain question"); assert.doesNotMatch(out.write.user, /<epk>/); assert.equal(out.write.maxTokens, S.ANSWER_MAX_TOKENS);
  fail = true; out = await chat("write me a bio"); assert.equal(out.code, 200, "the check being down doesn't lose the answer"); fail = false;
  reply = "We have toured for years."; check = { invented: ["toured for years"], fixed: "" }; assert.equal((await chat("write me a bio")).code, 502, "nothing true left: no answer rather than an invented one");
  assert.match(fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8"), /writing && writingKnowledge\(\)/);
  console.log("Sigmund's writing: only given facts, looked at twice, text first, the reader's language");
})().catch(error => { console.error(error); process.exit(1); });
