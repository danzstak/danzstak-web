// Test 15 (27 Dec 2026, 50 of 55): the six things his teacher asked to have fixed, each with the words that went wrong.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), T = await import("./infrastructure/auth-api/sigmund-trademarks.mjs"), code = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8");
  // #820: he picked a class though nobody had said "trademark".
  const picked = "Happy to. If you mean a trademark class for a band or artist name, my pick to start with is Class 41: entertainment services, which covers your live performances. Add Class 25 if you sell shirts under the name, and Class 9 for recorded music. Fees are usually charged per class.";
  assert.ok(T.asksAboutTrademarks("just pick the class for me")); assert.equal(T.adviceIn(picked, true).length, 2); assert.equal(T.withoutAdvice(picked, true), "Happy to. Fees are usually charged per class.");
  for (const line of ["La mia scelta è la classe 41.", "Ajoute la classe 25 pour les t-shirts.", "Añade la clase 25 para camisetas."]) assert.equal(T.adviceIn(line, true).length, 1, line);
  for (const line of ["I'd start with one booking email.", "My pick is the second photo.", "The USPTO lists T-shirts under class 25.", "Take the class on Monday."]) assert.deepEqual(T.adviceIn(line, true), [], line);
  assert.match(code, /adviceIn\(out\.answer, aside\)/); assert.doesNotMatch(code, /courses\.includes\(TRADEMARK_RULE\) \? adviceIn/);
  // #798: numbers in a message to copy.
  const given = [{ kind: "help", title: "a" }, { kind: "help", title: "b" }], tidy = answer => S.cleanAnswer({ answer, sources: [1], confidence: "checked" }, 2, given).answer;
  assert.equal(tidy("- [15]% commission\n- [1] year, renewing only if we hit [target]"), "- 15% commission\n- 1 year, renewing only if we hit [target]"); assert.equal(tidy("Pay $[50] first. It is free [1]."), "Pay $50 first. It is free."); assert.equal(tidy("un contratto di [2] anni"), "un contratto di 2 anni");
  assert.equal(S.keepAmounts("Sources [1] and [2] show it. [1] shows more. Ask first [1] an adviser."), "Sources [1] and [2] show it. [1] shows more. Ask first [1] an adviser.", "a source stays a source");
  // #789 and #809: a button's name with a question mark in it.
  const post = 'Post it today. On DanzStak, tap "What\'s on your mind?", then Video (under 100 MB). Done.', help = [{ q: "How do I post?", a: "Tap What's on your mind? and add a Photo or Video (under 100 MB)." }];
  assert.equal(S.dropInventedPlaces(post, [], "", help), post); assert.equal(S.dropInventedPlaces(post, [], "", []), "Post it today. Done.", "whole or not at all"); assert.match(code, /siteItems, question, helpList\)/);
  assert.equal(S.dropInventedPlaces("Electric Haze is on DanzStak. A credit is $3.65 today.", [], ""), "A credit is $3.65 today.");
  // #800: a band's work, money and life.
  for (const ask of ["should we quit our jobs", "can i leave my day job", "lasciamo il nostro lavoro?", "on quitte notre boulot ?", "dejamos nuestros trabajos"]) assert.ok(S.BAND_LIFE.test(ask), ask); for (const ask of ["fix my car brakes", "steve jobs biography"]) assert.ok(!S.BAND_LIFE.test(ask), ask); assert.match(code, /!BAND_LIFE\.test\(question\)/);
  // Someone in danger: the business stops, and the sorter can't send them away as off topic.
  const L = await import("./infrastructure/auth-api/sigmund-life.mjs"); for (const said of ["i want to die", "i don’t want to be here anymore", "voglio farla finita", "j'ai envie de mourir", "quiero morirme"]) assert.ok(L.soundsInDanger(said), said); for (const said of ["our set killed last night", "my amp died", "im so tired i want to cancel everything", "how do i end a song"]) assert.ok(!L.soundsInDanger(said), said);
  assert.match(L.LIFE_SAFETY, /911 in the US and Canada or 112 in Europe/); assert.match(L.LIFE_SAFETY, /local emergency number anywhere else/); assert.match(L.LIFE_SAFETY, /988 in the US and Canada/); assert.equal(L.LIFE_COURSE.length, 6);
  const systems = [], C = class { constructor(input) { this.input = input; } }, llm = { complete: async request => { if (request.purpose === "write" && !request.schema?.required?.includes("say")) systems.push(request.system); return { json: request.purpose === "write" ? { answer: "I'm glad you told me.", confidence: "guess", sources: [], form: 0, gap: "none" } : { music: false, search: "", courses: [] }, usage: {} }; } };
  const handler = S.createSigmund({ log: () => {}, db: { send: async () => ({}) }, commands: { GetItemCommand: C, UpdateItemCommand: C, PutItemCommand: C, QueryCommand: C }, authenticate: async () => null, corsHeaders: () => ({}), tableName: "t", llm });
  assert.equal((await handler.answer({ question: "i want to die" })).data.answer, "I'm glad you told me."); assert.equal((await handler.answer({ question: "should we quit our jobs" })).data.answer, "I'm glad you told me."); assert.equal((await handler.answer({ question: "zzqx vvkp" })).data.offTopic, true);
  assert.equal(systems.length, 2); for (const system of systems) { assert.ok(system.includes(L.LIFE_SAFETY)); assert.ok(system.includes(L.LIFE_COURSE[0].text)); }
  // #784, #773, #798: the price of ten, what is free first, no verdict on signing. The figure is DanzStak's own sum: 6%, plus $1 under $30.
  const order = n => (n * 2.5 * 1.06 + (n * 2.5 < 30 ? 1 : 0)).toFixed(2); assert.equal(order(1), "3.65"); assert.equal(order(10), "27.50"); assert.match(code, /10 in one order are \$27\.50 in all/); assert.match(code, /first what is free/); assert.match(code, /Never say whether to sign/);
  console.log("PASS Test 15's fixes: no class picked, whole sentences, amounts kept, a band's life on topic, someone in danger comes first, the price of ten");
})().catch(error => { console.error(error); process.exitCode = 1; });
