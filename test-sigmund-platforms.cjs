"use strict";
// Owner 26 Dec 2026: "teach also give sigmund how monitaztion of fb and other platforms work how they pay and what gets paid"; "users think the more
// subscriptions and followers they they think they get paid from facebook and the social platforms".
const assert = require("node:assert/strict");
(async () => {
  const P = await import("./infrastructure/auth-api/sigmund-platforms.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs"), told = P.platformKnowledge();
  assert.equal(P.PLATFORM_COURSE.length, 14); assert.equal(new Set(P.PLATFORM_COURSE.map(item => item.id)).size, 14);
  for (const item of P.PLATFORM_COURSE) { assert.ok(item.from.length); for (const from of item.from) assert.ok(from === "craft" || /^https:\/\//.test(from), item.id); if (/\d/.test(item.text)) assert.match(item.from[0], /^https:/, `${item.id}: a figure names its page`); }
  for (const [what, pattern] of Object.entries({ "followers don't pay": /followers and subscribers don't pay by themselves/, "no amount": /Never promise or guess an amount/, "never buy": /Never suggest buying followers/, "both YouTube rules": /4,000 watch hours[\s\S]*From 1 February 2027[^.]*8,000 watch hours/, "by date": /in force on the date in <now>/, "second hand": /X's numbers and Instagram Gifts were read second hand/, "no numbers": /Patreon and Twitch you have no numbers/, "first line": /first line of the answer/ })) assert.match(told, pattern, what);
  // The teacher's twelve check questions bring the course by plain words alone; these don't.
  for (const q of ["i got 12k followers on facebook when do they start paying me", "our band page has 8000 likes why is facebook not paying us", "if i get to 10000 on tiktok do i get a check every month", "my band has 3000 youtube subs can we make money", "does x still pay for ads in the replies", "someone used my song in a tiktok that got 2 million views do i get paid", "how many monthly listeners till spotify pays", "can i repost funny music clips and get paid on facebook", "guy says he can get me into facebook monetization for 300 bucks", "should i buy followers so i qualify", "ho 15mila follower su instagram quanto mi pagano", "cuanto paga facebook por cada mil seguidores"]) assert.ok(P.asksAboutPlatforms(q), q);
  for (const q of ["how much does the club pay us", "how do i press vinyl", "how do i get more followers", "what do i charge for a gig", "post on facebook for me", "can i embed youtube in my epk", ""]) assert.equal(P.asksAboutPlatforms(q), false, q);
  // End to end: the sorter's pick brings it, plain words bring it, others don't.
  const systems = [], sorted = [];
  const llm = { complete: async request => { if (request.purpose === "write") { systems.push(request.system); return { json: { answer: "Yes.", confidence: "guess", sources: [] }, usage: {} }; } sorted.push(request); return { json: { music: true, search: "", help: [], notes: [], now: false, site: { kind: "none", query: "", place: "" }, courses: /door to a program/.test(request.user) ? ["platforms"] : [] }, usage: {} }; } };
  class GetItemCommand { constructor(input) { this.input = input; } } class UpdateItemCommand { constructor(input) { this.input = input; } }
  const handle = S.createSigmund({ enabled: true, log: () => {}, tableName: "t", commands: { GetItemCommand, UpdateItemCommand }, db: { send: async () => ({}) }, authenticate: async () => ({ userId: "u" }), corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), allowedOrigins: new Set(), clock: () => Date.parse("2026-12-24T07:00:00Z"), llm });
  const ask = async question => (await handle({ rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "en" }) })).statusCode;
  for (const q of ["is there a door to a program", "do i get paid for followers on facebook", "how do i press vinyl"]) assert.equal(await ask(q), 200, q);
  assert.deepEqual(systems.map(text => text.includes("how social and streaming platforms pay, read")), [true, true, false]); assert.deepEqual(sorted[0].schema.properties.courses.items.enum, ["press", "pr", "events", "platforms"]);
  console.log("Sigmund's platforms course: followers don't pay, every figure with its page, right before and after 1 Feb 2027.");
})().catch(error => { console.error(error); process.exit(1); });
