"use strict";
// Sigmund builds the AI products, part 2 (spec 66; owner 23 Dec: "users should be able to type you drive and sigmund biulds
// the product"): the plans the routes send, the owner's switch, the day's counts, and "you drive".
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file => fs.readFileSync(file, "utf8");
(async () => {
  const P = await import("./infrastructure/auth-api/sigmund-plan.mjs"), B = await import("./infrastructure/auth-api/sigmund-builds.mjs");
  // The driver's own check, so a plan the server makes is always one he takes.
  const window = { dispatchEvent() {}, addEventListener() {} };
  vm.runInNewContext(read("assets/sigmund-driver.js"), { window, document: { documentElement: {} }, CustomEvent: class {}, setTimeout });
  const { check } = window.danzstakSigmundDriver;
  const kit = { hometown: "Oakland, California", genres: ["punk", "ska"], shortPitch: "Loud.", shortBio: "Short.", bio: "Long\nstory.", lineup: ["Ana - drums"], releases: Array.from({ length: 30 }, (_, n) => `Record ${n}`), notableShows: ["Gilman\n1999"], achievements: ["A prize"], stats: [{ value: "15+", label: "years" }], fansOf: ["Rancid"], liveFacts: [{ label: "Set", text: "45 min" }, { text: "All ages" }], formats: [{ name: "Full band", detail: "4 people" }], musicLinks: [{ label: "Latch On", url: "https://x.bandcamp.com" }], videoLinks: [], socialLinks: [{ label: "IG", url: "https://instagram.com/x" }], topCities: ["Berkeley"], upcomingShows: [{ date: "2027-01-02", event: "Show", venue: "Gilman", city: "Berkeley" }], pressQuotes: [{ quote: "Loud", source: "Zine" }], availableFor: ["Clubs"], teamContacts: [{ role: "Label", name: "Us", email: "" }] };
  const plans = { epk: P.epkPlan({ kit, look: "punk" }), redesign: P.epkPlan({ kit, look: "punk" }, { redesign: true }), profile: P.profilePlan({ bio: "Bio", location: "Oakland", work: "Drummer", website: "https://x.test", handles: ["a"] }), shop: P.shopPlan({ name: "Shop", about: "Vinyl" }), listing: P.listingPlan({ title: "LP", description: "Orange", condition: "New" }), news: P.newsPlan({ subject: "New LP", text: "Out now.\nCome." }) };
  for (const [name, plan] of Object.entries(plans)) {
    assert.ok(check(plan), `${name}: the driver takes it`);
    assert.equal(plan.at(-1).do, "say", `${name}: ends by saying it's ready`);
    assert.ok(!plan.some(step => /price|save|publish|send|pay|handle/i.test(step.field || step.list || step.button || "")), `${name}: no price, button or @username in a plan`);
  }
  assert.ok(plans.epk.some(step => step.do === "fill" && step.field === "releases" && step.text.split("\n").length === 30), "a long list goes in whole");
  assert.deepEqual(plans.epk.find(step => step.list === "notableShows"), { do: "addRow", list: "notableShows", row: "Gilman 1999" });
  assert.deepEqual(plans.epk.find(step => step.field === "upcomingShows").text, "2027-01-02 | Show | Gilman | Berkeley");
  assert.ok(!plans.epk.some(step => /videos/.test(step.text || "")), "nothing is said about a section with nothing in it");
  assert.deepEqual(P.epkPlan({ kit: {} }), []); assert.deepEqual(P.profilePlan(null), []);
  assert.ok(!P.epkPlan({ kit, look: "x y\"]" }).some(step => step.do === "pickLook"), "a look that isn't a plain name is left out");

  // Every line he says, and every opening line of a flow, in Italian, French and Spanish.
  const lines = new Set(Object.values(plans).flat().filter(step => step.do === "say").map(step => step.text));
  for (const text of read("infrastructure/auth-api/sigmund-plan.mjs").matchAll(/(?:step|say)\((?:redesign \? )?"([^"]+)"(?: : "([^"]+)")?/g)) { lines.add(text[1]); if (text[2]) lines.add(text[2]); }
  for (const file of ["epk-ai", "profile-ai", "shop-ai"]) for (const pair of read(`assets/${file}.js`).match(/HIS_LINES = \{([^\n]+)\};/)[1].matchAll(/: "([^"]+)"/g)) lines.add(pair[1]);
  lines.add("What's new? Tell me and I'll write your newsletter.");
  for (const lang of ["it", "fr", "es", "en"]) {
    const win = { addEventListener() {} };
    vm.runInNewContext(read("assets/sigmund-builds.js"), { window: win, document: { documentElement: { lang } }, location: { search: "" }, URLSearchParams, navigator: {} });
    for (const text of lines) { const said = win.danzstakSigmundBuilds.line(text); if (lang === "en") assert.equal(said, ""); else { assert.ok(said, `${lang}: ${text}`); assert.equal(text.includes("{n}"), said.includes("{n}"), `${lang}: ${text}`); } }
  }

  // The switch and the counts.
  const saved = { on: undefined }, counted = []; let fail = false, now = 0;
  const cors = origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {};
  const make = extra => B.createSigmundBuilds({ db: { async send() { if (fail) throw new Error("x"); return saved.on === undefined ? {} : { Item: { on: { BOOL: saved.on } } }; } }, commands: { GetItemCommand: class {} }, authenticate: async event => event.user, corsHeaders: cors, bump: async counts => counted.push(counts), clock: () => now, ...extra });
  const builds = make(), sent = data => ({ statusCode: 200, headers: {}, body: JSON.stringify(data) }), body = response => JSON.parse(response.body);
  assert.equal(await builds.on(), true, "on until the owner turns it off");
  assert.equal(body(await builds.decorate("/profile/ai", sent({ owned: true }))).sigmundBuilds, true);
  assert.equal(body(await builds.decorate("/profile/ai/draft", sent({ draft: { bio: "B" } }))).plan[1].text, "B");
  assert.equal(body(await builds.decorate("/shop/ai/listing", sent({ draft: { title: "LP" }, listingsLeft: 9 }))).listingsLeft, 9);
  assert.match(body(await builds.decorate("/epk/ai/step", sent({ job: { kind: "redesign", draft: { kit } } }))).job.plan.at(-1).text, /redesign/);
  assert.equal(body(await builds.decorate("/epk/ai/step", sent({ job: { status: "reading", draft: null } }))).job.plan, undefined);
  assert.equal(body(await builds.decorate("/fans/newsletter", sent({ ai: { available: true } }))).ai.sigmundBuilds, true);
  assert.equal(body(await builds.decorate("/fans/newsletter/ai", sent({ draft: { subject: "S", text: "T" } }))).plan.length, 5);
  const refusal = { statusCode: 402, headers: {}, body: "{\"needsPayment\":true}" };
  assert.equal(await builds.decorate("/profile/ai/draft", refusal), refusal, "a refusal passes untouched");
  saved.on = false; now += 61000;
  const plain = sent({ draft: { bio: "B" } }); assert.equal(await builds.decorate("/profile/ai/draft", plain), plain, "off: exactly the route's own answer");
  fail = true; now += 61000; assert.equal(await builds.on(), false, "unread: today's own screens"); fail = false; saved.on = true;
  assert.equal(await make({ enabled: false }).on(), false);
  const post = (data, user = "m1", origin = "https://danzstak.com") => builds.handle({ headers: { origin }, body: JSON.stringify(data), user }, "POST", "/sigmund/chat");
  assert.equal(await post({ question: "How do I book a tour?" }), null, "a question goes on to Ask Sigmund");
  assert.equal((await post({ build: "started" })).statusCode, 200); assert.deepEqual(counted, [{ buildsStarted: 1 }]);
  assert.equal((await post({ build: "signups" })).statusCode, 400); assert.equal((await post({ build: "started" }, null)).statusCode, 401); assert.equal((await post({ build: "started" }, "m1", "https://evil.test")).statusCode, 403);
  assert.equal(counted.length, 1);
  const { COUNTER_FIELDS } = await import("./infrastructure/auth-api/ops.mjs");
  for (const field of Object.values(B.BUILD_COUNTS)) { assert.ok(COUNTER_FIELDS.includes(field)); assert.ok(read("assets/ops.js").includes(`c.${field}`), `Admin shows ${field}`); }
  const index = read("infrastructure/auth-api/index.mjs");
  assert.ok(index.indexOf("sigmundBuilds.handle(event, method, path)") < index.indexOf("await sigmundHandler()(event)"), "counts are taken before a question could be charged");
  assert.match(read("infrastructure/auth-api/ai-epk.mjs"), /id: job\.id, kind: job\.kind === "redesign"/, "the page can tell a redesign from a build");

  // "You drive".
  const drive = pathname => { const win = {}; vm.runInNewContext(read("assets/sigmund-drive.js"), { window: win, location: { pathname } }); return win.danzstakSigmundDrive.read; };
  const say = drive("/feed.html");
  for (const [text, product] of [["you drive", ""], ["You drive!", ""], ["ok you drive", ""], ["You drive my EPK", "epk"], ["you drive, build my profile please", "profile"], ["take the wheel and make my shop", "shop"], ["you drive the newsletter", "newsletter"], ["Guida tu", ""], ["guida tu il mio profilo", "profile"], ["Tu conduis ma boutique", "shop"], ["À toi de conduire", ""], ["Conduce tú mi tienda", "shop"]]) assert.equal(say(text)?.product, product, text);
  for (const text of ["How far can you drive in a day?", "you drive me crazy with these fees", "should you drive a van on tour", "who drives the van", "epk", "you drive a hard bargain, what does a promoter take", ""]) assert.equal(say(text), null, text);
  assert.equal(say("epk", { waiting: true }).product, "epk"); assert.equal(say("what does an epk need to have in it", { waiting: true }), null);
  assert.equal(drive("/epk.html")("you drive").product, "epk"); assert.equal(drive("/store.html")("you drive my profile").product, "profile");
  // "Clean up my profile".
  for (const text of ["clean up my profile", "Sigmund, clean up my profile please", "can you clean my posts", "tidy up my page", "Pulisci il mio profilo", "sistema i miei post", "nettoie mon profil", "Limpia mi perfil"]) assert.equal(say(text)?.product, "cleanup", text);
  for (const text of ["how do I clean up my profile?", "clean up my contract", "who cleans the venue after the show"]) assert.equal(say(text), null, text);
  console.log("Sigmund builds: plans he takes for the EPK, redesign, profile, shop, item and newsletter, every line in it/fr/es, the owner's switch, counts that use no question, and \"you drive\".");
})().catch(error => { console.error(error); process.exitCode = 1; });
