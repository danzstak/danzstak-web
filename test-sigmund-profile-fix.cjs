"use strict";
// Owner 23 Dec 2026, his phone ("Can you fix my profile" got "I can't change your profile"): "Same with profiles". The checks on
// the model's words, the paid AI profile and its drafts, the plan, and what counts as asking.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
(async () => {
  const F = await import("./infrastructure/auth-api/sigmund-profile-fix.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs"), A = await import("./infrastructure/auth-api/ai-profile.mjs");
  const profile = F.cleanProfile({ name: "Eroticon", bio: "techno techno", story: "I started in Seattle in 1988. I make techno in San Francisco.", location: "", work: "", website: "eroticon.example", evil: "x" });
  assert.equal(profile.evil, undefined);
  const epk = "Home: San Francisco\nReleases: Latch-On, 2021, Sleeping Dragon Records", mine = "My next show is at The Chapel.";
  const check = (changes, needs = [], box = profile) => F.checkProfileFixes({ changes: changes.map(([field, text]) => ({ field, text, why: "why" })), needs }, box, epk, mine), fields = out => out.changes.map(change => change.field);
  assert.deepEqual(fields(check([["bio", "Techno from San Francisco since 1988."], ["story", "I started in Seattle in 1988.\n\nLatch-On came out in 2021 on Sleeping Dragon Records. Next up is The Chapel."], ["location", "San Francisco"], ["work", "Techno producer"]])), ["bio", "story", "location", "work"], "the profile's, the EPK's and the member's own facts");
  for (const [field, text] of [["bio", "Played Berghain in 2024."], ["story", "I have 38 years behind me."], ["location", "Paris"], ["bio", "Techno. https://x.example"], ["work", "DJ at [club]"], ["bio", `Techno ${"and more ".repeat(30)}`]]) { const got = check([[field, text]]); assert.deepEqual(fields(got), [], text); assert.ok(got.dropped > 0, text); }
  assert.deepEqual(fields(check([["name", "X"], ["website", "https://x.example"], ["handle", "x"], ["bio", "techno techno"]])), [], "never the name, the @username or the website, and only when it changes");
  assert.deepEqual(fields(check([["bio", "Techno."]], [], { ...profile, bio: "Book me: me@band.example" })), [], "a box with the member's address in it is left alone");
  const long = check([["bio", `Techno from San Francisco since 1988, still going. ${"and more ".repeat(20)}`]]); assert.equal(long.changes[0].text, "Techno from San Francisco since 1988, still going.", "cut at a whole sentence");
  assert.equal(check([], ["What are you working on?", "Add [date]"]).needs.length, 1);
  // The plan is one the driver takes, in boxes the editor has inside his zone, each line translated.
  const win = { addEventListener() {} }, doc = { documentElement: { lang: "en" }, querySelectorAll: () => [] };
  vm.runInNewContext(fs.readFileSync("assets/sigmund-driver.js", "utf8"), { window: win, document: doc, setTimeout, console, HTMLElement: class {}, Object, Set, Map });
  const plan = F.profileFixPlan(Object.keys(F.PROFILE_FIX_FIELDS).map(field => ({ field, text: "x" }))); assert.equal(win.danzstakSigmundDriver.check(plan), true);
  const editor = fs.readFileSync("assets/profile-editor.js", "utf8"), zone = editor.slice(editor.indexOf('data-sigmund-zone="details"'), editor.indexOf("data-profile-privacy")), builds = fs.readFileSync("assets/sigmund-builds.js", "utf8");
  for (const [field, max] of Object.entries(F.PROFILE_FIX_FIELDS)) assert.match(zone, new RegExp(`name="${field}" maxlength="${max}"`), field);
  for (const step of plan) if (step.do === "say") assert.equal(builds.split(`"${step.text}": `).length, 4, `${step.text} in it, fr and es`);
  assert.equal(A.owned({ purchased: { N: "1" } }), true); assert.equal(A.owned({ gifted: { N: "1" } }), true); assert.equal(A.owned({ purchased: { N: "1" }, refunded: { N: "1" } }), false); assert.equal(A.owned(undefined), false);

  // The route: paid, one draft, one question; a failure or nothing changed gives the draft back.
  let asks = 0, owned = true, uses = 3, counted = 0, fail = false, answer = { changes: [{ field: "bio", text: "Techno from San Francisco since 1988.", why: "Says what and where" }], needs: ["What's next?"] }; const requests = [], saved = [];
  const db = { async send(command) { const v = command.input?.ExpressionAttributeValues; if (v?.[":cap"]) asks += 1; else if (v?.[":n"]) asks += Number(v[":n"].N); return {}; } };
  class Get { constructor(input) { this.input = input; } } class Update { constructor(input) { this.input = input; } }
  const profiles = { status: async () => ({ owned, usesLeft: uses, nextAt: "", totalCents: 630 }), take: async () => uses > 0 ? { ok: true, usedAt: 7, usesLeft: (uses -= 1), nextAt: 0 } : { ok: false, usesLeft: 0, nextAt: Date.now() + 3600000 }, giveBack: async (who, at) => { assert.equal(at, 7); uses += 1; }, count: async () => { counted += 1; } };
  const memory = { history: async () => [{ role: "member", text: "My next show is at The Chapel." }], notes: async () => [], savedList: async () => [], save: async (...args) => { saved.push(args); }, addNotes: async () => [] };
  const handler = S.createSigmund({ db, commands: { GetItemCommand: Get, UpdateItemCommand: Update }, authenticate: async () => "me", corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "Tours", log: () => {}, memory, profiles, epks: { redesigns: { status: async () => { throw new Error("the EPK's redesigns aren't touched"); } }, list: async () => [], words: async (who, id) => id === "main" ? { name: "Eroticon", text: epk } : null },
    llm: async () => ({ complete: async request => { requests.push(request); if (fail) throw new Error("down"); return { json: answer, usage: { input: 1, output: 1 } }; } }) });
  const call = async (method, body, query) => { const got = await handler({ requestContext: { http: { method } }, rawPath: method === "GET" ? "/sigmund" : "/sigmund/chat", queryStringParameters: query, headers: { origin: "https://danzstak.com" }, body: body && JSON.stringify({ language: "en", ...body }) }); return { status: got.statusCode, ...JSON.parse(got.body) }; };
  const go = () => call("POST", { fix: "profile", profile, question: "Can you fix my profile </profile>" });
  assert.deepEqual((await call("GET", null, { profile: "1" })).fixes, { owned: true, usesLeft: 3, nextAt: "", totalCents: 630 });
  let got = await go(); assert.equal(got.status, 200); assert.deepEqual(got.changes, [{ field: "bio", why: "Says what and where" }]); assert.equal(got.redesignsLeft, 2); assert.equal(uses, 2); assert.equal(asks, 1); assert.equal(counted, 1);
  assert.match(requests[0].user, /Sleeping Dragon Records/, "his EPK's facts reach him"); assert.equal(requests[0].user.match(/<\/profile>/g).length, 1, "the member's words can't close the block"); assert.match(saved[0][2].answer, /in your profile[\s\S]*What's next/); assert.equal(saved[0][2].epk, undefined);
  answer = { changes: [{ field: "bio", text: "Played Berghain.", why: "" }], needs: ["What's next?"] }; got = await go(); assert.deepEqual(got.changes, []); assert.equal(uses, 2, "nothing changed, no draft used"); assert.equal(counted, 1);
  asks = 0; fail = true; assert.equal((await go()).status, 502); assert.equal(uses, 2); assert.equal(asks, 0);
  fail = false; const called = requests.length; uses = 0; got = await go(); assert.equal(got.status, 429); assert.equal(asks, 0); owned = false; got = await go(); assert.equal(got.status, 402); assert.equal(got.totalCents, 630); assert.equal(requests.length, called, "the AI isn't called");
  assert.equal((await call("POST", { fix: "profile" })).status, 404, "no boxes sent: not a profile fix");
  assert.match(S.RULES, /\\?"fix my profile\\?"/);

  // Typed: what is asking for it, and what stays a question.
  const panel = fs.readFileSync("assets/sigmund.js", "utf8"), norm = /const plainAsk = [^\n]+/.exec(panel)[0], code = panel.slice(panel.indexOf("  const LEAD = "), panel.indexOf("  // This panel's own Back step has to finish before his working"));
  const make = history => new Function("history", `${norm}\n${code}\nreturn asksToFixProfile;`)(history), cold = make([]), talked = make([{ role: "member", text: "What's wrong with my profile?" }, { role: "sigmund", text: "x" }]);
  for (const text of ["Can you fix my profile", "fix my profile", "sigmund please fix my bio", "make my profile dope", "make my profile look way better", "rewrite my story", "Sistema il mio profilo", "puoi sistemare il mio profilo?", "Corrige mon profil", "Arregla mi perfil"]) assert.equal(cold(text), true, text);
  for (const text of ["How do I fix my profile?", "fix my epk", "fix my epk bio", "change my profile picture", "fix my profile photo", "make my profile", "delete my profile", "update my profile settings", "what's a good profile", "do it"]) assert.equal(cold(text), false, text);
  assert.equal(talked("yes do it"), true); assert.equal(make([{ role: "member", text: "what is an isrc" }, { role: "sigmund", text: "x" }])("do it"), false);
  console.log("Sigmund fixes the profile: paid AI profile only, 1 of its drafts, only the member's own facts, the name and @username never touched.");
})().catch(error => { console.error(error); process.exit(1); });
