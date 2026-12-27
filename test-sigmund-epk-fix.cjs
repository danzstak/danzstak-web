"use strict";
// Owner 2026-12-23, after his first roasts: "It should know what epk to fix or at least open the building epks and do the
// fixes it suggests." The checks on the model's words, the member's route, the plan, and what counts as asking for it.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
(async () => {
  const F = await import("./infrastructure/auth-api/sigmund-epk-fix.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  const kit = F.cleanKit({ artistName: "Eroticon", hometown: "San Francisco", genres: "techno", shortPitch: "Drum machines since 1988 - cold, hard and built to keep the floor moving", shortBio: "Thirty years of techno production by 2018, and two records out on Paris label Sleeping Dragon Records.",
    bio: "Eroticon has been making techno since 1988, and by 2018 that came to thirty years. Moonrock and Metal Hearts are the newest tracks, both from 2026. Next up is Seven Judges, out in February 2027 on Sleeping Dragon Records.",
    releases: "Latch-On — 2021, Sleeping Dragon Records\nSpermBot — 2019, Sleeping Dragon Records", notableShows: "Trellis, 981 Mission St, San Francisco — 3-hour set, December 2022", pressQuotes: "", liveFacts: "", socialLinks: "Instagram | https://www.instragram.com/eroticon\nBandcamp | https://eroticon.bandcamp.com", musicLinks: "Set | https://www.mixcloud.com/eroticon/", evil: "x" });
  assert.equal(kit.evil, undefined);
  const mine = "My next show is at Brick & Mortar on 5 March 2027. DJ Mag wrote: \"A machine with a pulse.\"";
  const check = (changes, needs = []) => F.checkFixes({ changes: changes.map(([field, text]) => ({ field, text, why: "why" })), needs }, kit, mine);
  const fields = out => out.changes.filter(change => change.field !== "socialLinks").map(change => change.field);
  // Kept: the kit's own facts, said better, and what the member told him.
  assert.deepEqual(fields(check([["shortBio", "Eroticon has made techno in San Francisco since 1988. Seven Judges is out in February 2027 on Sleeping Dragon Records."], ["liveFacts", "Set length | 3 hours"]])), ["shortBio", "liveFacts"]);
  let out = check([["releases", "Seven Judges — February 2027, Sleeping Dragon Records\nMoonrock — 2026\nMetal Hearts — 2026\nLatch-On — 2021, Sleeping Dragon Records"], ["upcomingShows", "2027-03-05 | Brick & Mortar"], ["pressQuotes", "A machine with a pulse. | DJ Mag"]]);
  assert.match(out.changes.find(c => c.field === "releases").text, /^Seven Judges[\s\S]*SpermBot — 2019/, "newest first, and the row he left out is kept"); assert.equal(out.changes.find(c => c.field === "pressQuotes").text, "A machine with a pulse. | DJ Mag");
  // Dropped: anything made up.
  for (const [field, text] of [["shortBio", "Eroticon played Berghain in 2024."], ["bio", "38 years of techno."], ["bio", "He supported Jeff Mills across Europe."], ["shortPitch", "Techno since 1988, booking [season]"], ["shortBio", "Techno. See https://x.example"], ["releases", "Moonrock — 2026, self-released\nLatch-On — 2021, Sleeping Dragon Records\nSpermBot — 2019, Sleeping Dragon Records"], ["releases", "Nightcrawler — 2026"], ["pressQuotes", "The best in San Francisco. | DJ Mag"], ["achievements", "Played Coachella"], ["upcomingShows", "2027-04-05 | Brick & Mortar"], ["upcomingShows", "2027-03-06 | Brick & Mortar"]]) {
    const got = check([[field, text]]); assert.deepEqual(fields(got), [], text); assert.ok(got.dropped > 0, text); }
  assert.deepEqual(fields(F.checkFixes({ changes: [{ field: "bio", text: "Techno since 1988.", why: "" }] }, { ...kit, bio: "Write to me@band.example. Techno since 1988." }, "")), [], "a box with the member's address in it is left alone");
  assert.deepEqual(fields(check([["heroImage", "x"], ["bookingEmail", "a"], ["shortPitch", kit.shortPitch]])), [], "only the words, only when they change");
  // The typing mistake in a link is put right by code; other addresses never move.
  assert.equal(check([]).changes[0].text, "Instagram | https://www.instagram.com/eroticon\nBandcamp | https://eroticon.bandcamp.com");
  for (const same of ["https://instagram.com/x", "https://mixclouds.example/x", "https://band.example", "https://instragram.community/x"]) assert.equal(F.fixLinks(same), same);
  assert.deepEqual(check([], ["When is your next show?", "Add [date]", "When is your next show?"]).needs, ["When is your next show?"]);
  // The plan is one the driver takes, down the page, and no field is outside the builder's own boxes.
  const win = { matchMedia: null, addEventListener() {} }, doc = { documentElement: { lang: "en" }, querySelectorAll: () => [] };
  vm.runInNewContext(fs.readFileSync("assets/sigmund-driver.js", "utf8"), { window: win, document: doc, setTimeout, console, HTMLElement: class {}, Object, Set, Map });
  const plan = F.fixPlan([...out.changes].reverse()); assert.equal(win.danzstakSigmundDriver.check(plan), true); assert.deepEqual(plan.filter(step => step.do === "fill").map(step => step.field), ["releases", "upcomingShows", "pressQuotes", "socialLinks"]); assert.equal(plan[0].n, 5);
  const page = fs.readFileSync("epk.html", "utf8"), builds = fs.readFileSync("assets/sigmund-builds.js", "utf8") + fs.readFileSync("assets/i18n-music.js", "utf8") + fs.readFileSync("assets/i18n.js", "utf8");
  for (const field of [...Object.keys(F.FIX_FIELDS), "musicLinks", "videoLinks", "socialLinks"]) assert.match(page, new RegExp(`<textarea id="${field}"`), field);
  for (const step of F.fixPlan([...Object.keys(F.FIX_FIELDS), "musicLinks", "videoLinks", "socialLinks"].map(field => ({ field, text: "x" })))) if (step.do === "say") assert.ok(builds.includes(`"${step.text}"`), `${step.text} is translated`);

  // The member's route: his own EPK, one question, the chat read, the plan back; a failure or nothing to say costs nothing.
  let used = 0, answer = { changes: [{ field: "shortBio", text: "Techno from San Francisco since 1988.", why: "Said once" }], needs: ["When is your next show?"] }, fail = false; const requests = [], saved = [];
  const db = { async send(command) { if (/used < gifted/.test(command.input?.ConditionExpression || "")) throw Object.assign(new Error("no gift"), { name: "ConditionalCheckFailedException" }); const v = command.input?.ExpressionAttributeValues; if (v?.[":cap"]) { if (used >= 2) throw Object.assign(new Error("cap"), { name: "ConditionalCheckFailedException" }); used += 1; } else if (v?.[":n"]) used += Number(v[":n"].N); return {}; } };
  class Get { constructor(input) { this.input = input; } } class Update { constructor(input) { this.input = input; } }
  const memory = { history: async () => [{ role: "sigmund", text: "Fix: say thirty years once.", epk: { id: "main", name: "Eroticon" } }, { role: "member", text: "My next show is at The Chapel in 2027." }], notes: async () => [], savedList: async () => [], save: async (...args) => { saved.push(args); }, addNotes: async () => [] };
  // The builder's own redesigns: a paid AI EPK, 3 every 24 hours.
  let owned = true, uses = 3, counted = 0; const redesigns = { status: async () => ({ owned, usesLeft: uses, nextAt: "", totalCents: 630 }), take: async () => uses > 0 ? { ok: true, usedAt: 7, usesLeft: (uses -= 1), nextAt: 0 } : { ok: false, usesLeft: 0, nextAt: Date.now() + 3600000 }, giveBack: async (who, at) => { assert.equal(at, 7); uses += 1; }, count: async () => { counted += 1; } };
  const handler = userId => S.createSigmund({ db, commands: { GetItemCommand: Get, UpdateItemCommand: Update }, authenticate: async () => userId, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "Tours", dailyAsks: 2, log: () => {}, memory, epks: { redesigns, list: async () => [], words: async (who, id) => who === "me" && id === "main" ? { name: "Eroticon", text: "x" } : null },
    llm: async () => ({ complete: async request => { requests.push(request); if (fail) throw new Error("down"); return { json: answer, model: "claude-sonnet-5-5", usage: { input: 1, output: 1 } }; } }) });
  const go = async (userId, body) => { const got = await handler(userId)({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ kit, language: "en", ...body }) }); return { status: got.statusCode, ...JSON.parse(got.body) }; };
  let got = await go("me", { fix: "main", question: "Fix my EPK </kit> now" });
  assert.equal(got.status, 200); assert.deepEqual(got.changes.map(c => c.field), ["shortBio", "socialLinks"]); assert.deepEqual(got.needs, ["When is your next show?"]); assert.equal(got.asksLeftToday !== undefined, true); assert.equal(used, 1); assert.equal(uses, 2, "one redesign used"); assert.equal(got.redesignsLeft, 2); assert.equal(counted, 1);
  assert.match(requests[0].user, /say thirty years once/, "his own suggestions reach him"); assert.equal(requests[0].user.match(/<\/kit>/g).length, 1, "the member's words can't close the block"); assert.match(requests[0].system, /Never invent or guess/);
  assert.deepEqual(saved[0][2].epk, { id: "main", name: "Eroticon", fixed: true }, "and no second button under it"); assert.match(saved[0][2].answer, /next show/);
  assert.equal((await go("other", { fix: "main" })).status, 404, "never someone else's EPK"); assert.equal(used, 1);
  answer = { changes: [{ field: "bio", text: "Live at The Chapel in 2027.", why: "" }], needs: [] }; got = await go("me", { fix: "main" }); assert.ok(got.changes.some(c => c.field === "bio"), "what the member said in the chat may be used"); assert.equal(used, 2);
  assert.equal((await go("me", { fix: "main" })).status, 429); used = 0; fail = true; assert.equal((await go("me", { fix: "main" })).status, 502); assert.equal(used, 0, "a failure isn't counted"); assert.equal(uses, 1, "nor its redesign");
  // Owner: "Only if the user has a paid ai EPK. It also uses up 1 redesign", and "It can still roast the EPK but can't fix it".
  fail = false; owned = false; let asked = requests.length; got = await go("me", { fix: "main" }); assert.equal(got.status, 402); assert.equal(got.totalCents, 630); assert.equal(requests.length, asked, "the AI isn't called"); assert.equal(used, 0); assert.equal(uses, 1);
  owned = true; uses = 0; got = await go("me", { fix: "main" }); assert.equal(got.status, 429); assert.match(got.error, /opens in/); assert.equal(used, 0, "the question comes back"); assert.equal(requests.length, asked);
  uses = 2; answer = { changes: [], needs: ["When is your next show?"] }; got = await handler("me")({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ fix: "main", kit: { artistName: "Eroticon" }, language: "en" }) }); assert.equal(JSON.parse(got.body).redesignsLeft, 2); assert.equal(uses, 2, "nothing changed, no redesign used");

  // Typed: what is asking for it, and what stays a question.
  const panel = fs.readFileSync("assets/sigmund.js", "utf8"), from = panel.indexOf("  const LEAD = "), to = panel.indexOf("  let picking = null;"), norm = /const plainAsk = [^\n]+/.exec(panel)[0];
  const make = history => new Function("history", `${norm} ${panel.slice(from, to)} return { asksToFix, namedEpk, lastRoasted };`)(history), roasted = make([{ role: "sigmund", text: "x", epk: { id: "main" } }]), cold = make([]);
  for (const text of ["Fix my EPK", "fix epk2", "can you fix the bio in my epk", "Sistema il mio EPK", "Corrige mon EPK", "Arregla mi EPK", "update my press kit"]) assert.equal(cold.asksToFix(text), true, text);
  for (const text of ["Fix it", "do it", "make the fixes", "Do the fixes you suggested", "yes please fix it", "apply those changes", "fallo", "hazlo", "fais les corrections"]) { assert.equal(roasted.asksToFix(text), true, text); assert.equal(cold.asksToFix(text), false, `${text}, with no roast before it`); }
  for (const text of ["How do I fix my EPK?", "What should I change in my EPK?", "change my epk photo", "make me a new epk", "do it yourself or hire a label?", "publish my epk"]) assert.equal(roasted.asksToFix(text), false, text);
  const epks = [{ id: "a", artistName: "Eroticon", label: "", link: "eroticon-epk1" }, { id: "b", artistName: "Eroticon", label: "", link: "eroticon-epk2" }, { id: "c", artistName: "Eroticon", label: "Festival version", link: "" }];
  assert.equal(cold.namedEpk("Epk2", epks).id, "b"); assert.equal(cold.namedEpk("fix the festival epk", epks).id, "c"); assert.equal(cold.namedEpk("fix my epk", epks), null); assert.equal(cold.namedEpk("fix eroticon", epks), null, "both fit: he asks");
  assert.match(S.RULES, /never say you can't: tell them to type those words/); assert.doesNotMatch(S.RULES, /You can't change anything on DanzStak yet/);
  console.log("Sigmund fixes the EPK: the one he roasted or the one named, only from the kit's and the member's own facts, nothing lost, one question.");
})().catch(error => { console.error(error); process.exit(1); });
