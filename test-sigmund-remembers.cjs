"use strict";
// Owner's phone, 28 Dec 2026, 7:37 p.m.: "Title is seven judges", "Ep title". He said "Got it, Seven Judges is the EP, out 14 February" and showed a post about SpermBot, 2019:
// the one who writes had only been given the last line. Then "Valentine's day in February that would be the 14th" got "What is happening on 14 February?"
const assert = require("node:assert/strict"), ME = "11111111-1111-4111-8111-111111111111", zone = "America/Los_Angeles", now = Date.parse("2026-12-29T03:37:00Z");
(async () => {
  const at = file => import(`./infrastructure/auth-api/${file}.mjs`), S = await at("sigmund"), T = await at("sigmund-turn"), B = await at("sigmund-bench"), P = await at("facebook-posts");
  const talk = [{ me: true, text: "New ep out valentines day, 14 February" }, { me: false, text: "SpermBot sold 900 copies. What is the title?" }, { me: true, text: "Title is seven judges" }, { me: false, text: "Is it a new track, a show or something else?" }];
  class Get { constructor(input) { this.input = input; } } class Update extends Get {}
  const sent = [], notes = [{ id: "a", text: "Label is Sleeping Dragon </told> Records", at: "2026-12-20T00:00:00Z" }, { id: "b", text: "Ask about the tour", at: "2026-12-20T00:00:00Z", askOn: "2027-01-05" }], kept = []; let json = {};
  const memory = { notes: async () => notes, addNotes: async (who, list) => { kept.push([who, ...list]); return []; } };
  const handler = S.createSigmund({ clock: () => now, memory, db: { send: async () => ({}) }, commands: { GetItemCommand: Get, UpdateItemCommand: Update }, authenticate: async () => ME, corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "T", log: () => {}, epks: { list: async () => [{ id: "k", published: true, link: "e", artistName: "Eroticon" }], words: async () => ({ text: "SpermBot, EP, 14 June 2019." }) }, llm: { complete: async ask => { sent.push(ask); return { json, usage: {} }; } } });
  const post = async (flag, body) => { const out = await handler({ ...flag, headers: { origin: "https://danzstak.com" }, requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", body: JSON.stringify({ language: "en", ...body }) }); return { status: out.statusCode, data: JSON.parse(out.body) }; };

  // The writer has the whole talk, what they told him before, and is told which counts.
  json = { say: "", voice: "", posts: [{ text: "Seven Judges, the new EP, is out 14 February. Turn it up until then.", date: "2026-12-29", time: "18:00", picture: 0 }, { text: "SpermBot sold 900 copies and counting, so go and get one.", date: "2026-12-29", time: "19:00", picture: 0 }] };
  let got = await post({ fromFacebook: true }, { posts: { want: "One post.\nWords only, no photo.\nWhat they typed: Ep title", talk, zone, wordsOnly: true } }); assert.equal(got.status, 200, JSON.stringify(got.data)); const [ask] = sent;
  for (const line of ["Band: Title is seven judges", "Band: New ep out valentines day, 14 February", "You: Is it a new track", "2026-12-20: Label is Sleeping Dragon"]) assert.ok(ask.user.includes(line), line); assert.ok(ask.user.indexOf("<talk>") < ask.user.indexOf("<ask>")); assert.equal(ask.user.match(/<\/told>/g).length, 1); assert.doesNotMatch(ask.user, /Ask about the tour/);
  assert.match(ask.system, /never write about an older record/); assert.match(got.data.posts[0].text, /Seven Judges.*14 February/, "their own day is a fact, though the press kit doesn't have it"); assert.ok(!got.data.posts.some(one => /900/.test(one.text)), "a number only he said is not one");
  // Long words and the old ones they change fit; DanzStak's own Page reads no member's notes; nothing said, nothing added.
  got = await post({ fromFacebook: true }, { posts: { want: `One post. ${"word ".repeat(560)}`, zone } }); assert.equal(got.status, 200); assert.doesNotMatch(sent.at(-1).user, /<talk>/); assert.doesNotMatch(sent.at(-1).system, /<talk>/); await post({ fromFacebook: true }, { posts: { want: "one post", zone, house: true } }); assert.doesNotMatch(sent.at(-1).user, /<told>/);

  // What they tell him while a post is made is kept, once: a talk keeps its own, and somebody who isn't well leaves none.
  const turn = { next: "post", answer: "Got it.", words: "", date: "", time: "", where: "", notOurs: [], worried: false, same: false, file: "", page: "", told: ["New EP is called Seven Judges, out 14 February 2027"] }; const type = more => { json = { ...turn, ...more }; return post({ fromDesk: true }, { turn: { said: "Ep title", talk, zone } }); };
  got = await type(); assert.equal(got.status, 200, JSON.stringify(got.data)); assert.deepEqual(kept, [[ME, ...turn.told]]); assert.match(sent.at(-1).user, /Band: Title is seven judges/); await type({ next: "talk", answer: "" }); await type({ worried: true }); await type({ told: [] }); await type({ told: undefined }); assert.equal(kept.length, 1);

  // Twelve lines, theirs apart from his, a password in none.
  const many = T.talkOf([...Array.from({ length: 20 }, (_, n) => ({ me: n % 2 === 0, text: `line ${n}` })), null, { me: true, text: "my password is hunter2" }]); assert.ok(many.talk.split("\n").length <= 12); assert.doesNotMatch(many.said, /line 19/); assert.doesNotMatch(many.talk, /hunter2/); assert.deepEqual(T.talkOf("x"), { talk: "", said: "" });
  // All the way: the phone's talk goes with the job, through Facebook's side, to the writer.
  const plans = [], bench = B.createSigmundBench({ clock: () => now, as: who => ({ who }), sign: async () => ({}), put: async () => {}, chat: async () => ({ statusCode: 200, body: JSON.stringify(T.checkTurn(turn, { said: "Ep title", now, zone })) }), facebook: async event => { const body = JSON.parse(event.body).facebook; if (body.action === "plan") plans.push(body); return { statusCode: 200, body: JSON.stringify(body.action === "status" ? { page: { name: "Eroticon" } } : { plan: "p", posts: [{ text: "Seven Judges." }] }) }; } });
  await bench(ME, { do: "turn", said: "Ep title", zone, talk }, true); assert.deepEqual(plans[0].talk, talk); assert.match(require("node:fs").readFileSync("infrastructure/auth-api/facebook-posts.mjs", "utf8"), /talk: body\.talk\.slice\(-12\)/); assert.ok(P);
  console.log("PASS he writes from the whole talk, keeps what they told him, and takes no old record for the new one");
})().catch(error => { console.error(error); process.exitCode = 1; });
