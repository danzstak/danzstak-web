"use strict";
// Sigmund's extension is in the Chrome Web Store (owner 27 Dec 2026: "the ext was published to chrome store", "Yes, tell new members"): a new member is
// told once, a "Not now" stays with the account, and Sigmund no longer says he isn't there.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
(async () => {
  const S = await import("./infrastructure/auth-api/sigmund-store.mjs"), X = await import("./infrastructure/auth-api/sigmund-works.mjs"), M = await import("./infrastructure/auth-api/sigmund.mjs");
  // The account's side.
  const rows = new Map(), born = { ana: "2026-12-28T10:00:00.000Z", old: "2026-12-20T10:00:00.000Z", gone: "" }; let fail = false, asked = 0;
  const make = more => S.createStoreOffer({ readRow: async id => { if (fail) throw new Error("x"); return rows.get(id) || {}; }, saveAnswer: async (id, value) => { rows.set(id, { answer: { S: value } }); }, createdAt: async id => { asked += 1; return born[id]; }, ...more }), store = make();
  assert.deepEqual(await store.offer("ana", false), { offer: true }); assert.deepEqual(await store.offer("old", false), { offer: false }, "members from before aren't told"); assert.deepEqual(await store.offer("gone", false), { offer: false });
  assert.deepEqual(await make({ live: false }).offer("ana", false), { offer: false, later: true }); fail = true; assert.deepEqual(await store.offer("ana", false), { offer: false, later: true }, "a failed read is asked again"); fail = false;
  await store.answer("ana", "phone"); assert.deepEqual(await store.offer("ana", true), { offer: false }, "the phone said it once"); assert.deepEqual(await store.offer("ana", false), { offer: true }, "the first computer still tells them");
  for (const said of ["no", "added"]) { await store.answer("ana", said); asked = 0; assert.deepEqual([await store.offer("ana", false), await store.offer("ana", true), asked], [{ offer: false }, { offer: false }, 0]); }
  assert.equal(await store.answer("ana", "<b>"), false);
  // Through Sigmund's own route: signed in only, and a phone never overwrites an answer.
  const sent = [], C = class { constructor(input) { this.input = input; } }, G = class extends C {}, handler = who => M.createSigmund({ log: () => {}, db: { send: async command => { if (!(command instanceof G)) { sent.push(command.input); if (command.input.ConditionExpression) throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" }); } return {}; } }, commands: { GetItemCommand: G, UpdateItemCommand: C }, authenticate: async () => who, corsHeaders: () => ({ "access-control-allow-origin": "x" }), tableName: "t", accountCreatedAt: async () => born.ana });
  const ask = (who, method, path, extra) => handler(who)({ rawPath: path, headers: { origin: "x" }, requestContext: { http: { method } }, ...extra });
  let out = await ask("ana", "GET", "/sigmund", { queryStringParameters: { store: "computer" } }); assert.deepEqual([out.statusCode, JSON.parse(out.body)], [200, { offer: true }]);
  assert.equal((await ask(null, "GET", "/sigmund", { queryStringParameters: { store: "computer" } })).statusCode, 401); assert.equal((await ask("ana", "POST", "/sigmund/store", { body: '{"answer":"x"}' })).statusCode, 400);
  assert.equal((await ask("ana", "POST", "/sigmund/store", { body: '{"answer":"phone"}' })).statusCode, 200); assert.match(sent[0].ConditionExpression, /attribute_not_exists\(answer\)/); assert.equal((await ask("ana", "POST", "/sigmund/store", { body: '{"answer":"no"}' })).statusCode, 200); assert.equal(sent[1].ConditionExpression, undefined); assert.equal(sent[1].Key.tourId.S, S.STORE_SLOT);
  // One address everywhere, and what he says of it.
  const page = read("assets/sigmund-store.js"), chat = read("assets/sigmund.js"); assert.ok(page.includes(`STORE = "${S.STORE_URL}"`)); assert.ok(chat.includes(`CHROME_STORE = "${S.STORE_URL}"`)); assert.match(S.STORE_URL, /\/ceoclppblknajicldpimkajbgdodogon$/);
  for (const rule of [X.extensionRule(true), X.extensionRule(false)]) { assert.match(rule, /free in the Chrome Web Store/); assert.doesNotMatch(rule, /isn't in the Chrome Web Store/); assert.doesNotMatch(rule, /https?:/); }
  assert.match(chat, /if \(\/Chrome Web Store\/i\.test\(data\.answer\) && chromeHere\(\)\) storeButton\(said\);/); assert.equal((chat.match(/\bchromeAdd: "/g) || []).length, 4);
  // The page's side: every line in it, fr and es; no innerHTML; who is asked for at all.
  const words = JSON.parse(page.match(/WORDS = (\{.*\});/)[1]), lines = Object.keys(words.it); for (const code of ["it", "fr", "es"]) assert.deepEqual(Object.keys(words[code]), lines); for (const line of lines) assert.ok(page.split(JSON.stringify(line)).length > 4, line); assert.doesNotMatch(page, /innerHTML/);
  const calls = [], run = async ({ agent, touch = 0, kept = {}, dataset = {}, search = "", answer = { offer: false } }) => {
    calls.length = 0; const box = { window: {}, navigator: { userAgent: agent, maxTouchPoints: touch }, location: { search }, localStorage: { getItem: key => kept[key] || null, setItem: (key, value) => { kept[key] = value; } }, document: { documentElement: { dataset }, querySelector: () => null, visibilityState: "visible" }, fetch: async url => { calls.push(url); return { ok: true, json: async () => answer }; }, setTimeout };
    vm.runInNewContext(page, box); await box.window.danzstakSigmundStore.offer(); return { calls: [...calls], kept };
  };
  const desk = "Mozilla/5.0 (Windows NT 10.0) Chrome/143.0 Safari/537.36", iphone = "Mozilla/5.0 (iPhone) Safari/604.1", mac = "Mozilla/5.0 (Macintosh) Safari/605.1";
  assert.match((await run({ agent: desk })).calls[0], /store=computer$/); assert.match((await run({ agent: iphone })).calls[0], /store=phone$/); assert.match((await run({ agent: mac, touch: 5 })).calls[0], /store=phone$/, "an iPad"); assert.deepEqual((await run({ agent: mac })).calls, [], "Safari can't add it");
  assert.deepEqual((await run({ agent: desk, dataset: { sigmundExtension: "12" } })).calls, []); assert.deepEqual((await run({ agent: desk, kept: { danzstak_sigmund_here: "1" } })).calls, [], "not for who has it"); assert.deepEqual((await run({ agent: desk, search: "?invite=a" })).calls, [], "not on the way into a call");
  assert.equal((await run({ agent: desk })).kept.danzstak_sigmund_store, "done"); for (const answer of [{ offer: false, later: true }, { enabled: true }]) assert.equal((await run({ agent: desk, answer })).kept.danzstak_sigmund_store, undefined, "asked again another day");
  assert.match(read("assets/sigmund-extension.js"), /if \(here\(\)\) try \{ localStorage\.setItem\("danzstak_sigmund_here", "1"\)/);
  const steps = read("assets/signup-onboarding.js"); assert.ok(steps.indexOf("deviceStep();\n      if (!asked) void window.danzstakSigmundStore?.offer()") > 0, "after the first job and sign-up's own steps"); for (const file of ["feed.html", "profile.html", "bazaar.html"]) { const html = read(file); assert.ok(html.indexOf("assets/sigmund-store.js") > 0 && html.indexOf("assets/sigmund-store.js") < html.indexOf("assets/signup-onboarding.js"), file); }
  assert.match(read("infrastructure/auth-api/sigmund.mjs"), /Asked in general what DanzStak costs, say this fee too/, "question 773, 27 Dec: the general answer left the buyer's fee out");
  assert.match(read("infrastructure/auth-api/sigmund-works.mjs"), /filling in a form or a gig application on a website, you may say once in the chat that it's there/);
  console.log("PASS Sigmund in the Chrome Web Store: new members told once, the account remembers, one address");
})().catch(error => { console.error(error); process.exitCode = 1; });
