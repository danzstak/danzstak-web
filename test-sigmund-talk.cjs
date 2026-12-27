"use strict";
// Sigmund's extension opens to his chat (owner 27 Dec 2026: "what we doing today"): the question goes through the member's own DanzStak tab, the answer
// waits when the popup closes, nothing before the agreement, nothing of the open page.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8").replace(/\r\n/g, "\n"), code = name => read(`extensions/sigmund/${name}.js`);
(async () => {
  const session = {}, local = {}, hear = [], sent = [], closed = [], POPUP = "chrome-extension://x/popup.html"; let reply = { status: 200, data: {} }, hold = null;
  const area = kept => ({ get: async key => Object.fromEntries([key].flat().filter(name => name in kept).map(name => [name, kept[name]])), set: async values => { Object.assign(kept, JSON.parse(JSON.stringify(values))); }, remove: async key => { for (const name of [key].flat()) delete kept[name]; }, clear: async () => { for (const key of Object.keys(kept)) delete kept[key]; } });
  const tell = (message, sender) => { for (const run of [...hear]) run(message, sender, () => {}); };
  const box = vm.createContext({ URL, setTimeout: (run, ms) => { const timer = setTimeout(run, ms); timer.unref(); return timer; }, setInterval, clearInterval, chrome: { windows: { onRemoved: { addListener() {} } }, storage: { local: area(local), session: area(session) },
    runtime: { id: "x", getURL: file => `chrome-extension://x/${file}`, onInstalled: { addListener() {} }, onMessage: { addListener: run => hear.push(run), removeListener: run => hear.splice(hear.indexOf(run), 1) } },
    tabs: { create: async ({ url, active }) => { assert.deepEqual([url, active], ["https://danzstak.com/sigmund-works.html", false]); setTimeout(() => tell({ type: "works-ready" }, { id: "x", tab: { id: 7 }, url }), 5); return { id: 7 }; }, get: async () => ({}), remove: async id => { closed.push(id); }, sendMessage: async (id, message) => { sent.push(JSON.parse(JSON.stringify(message))); if (hold) await hold; if (reply instanceof Error) throw reply; return reply; } } } });
  box.self = box; box.importScripts = (...files) => files.forEach(file => vm.runInContext(read(`extensions/sigmund/${file}`), box)); vm.runInContext(code("background"), box); const main = hear[0];
  const talk = (question, url = POPUP) => new Promise(done => { main({ type: "talk", question, language: "en" }, { id: "x", url }, value => done({ ...value })); setTimeout(() => done("ignored"), 60); });
  await talk("Find me a gig"); assert.deepEqual([session, sent], [{}, []], "nothing before the agreement");
  await box.sigmundAgreed.yes(); assert.equal(await talk("Find me a gig", "https://danzstak.com/epk.html"), "ignored", "only his own popup"); assert.equal(sent.length, 0);
  reply = { status: 200, data: { answer: "Try the Docks.", sources: [{ url: "https://docks.example/play", title: "Play" }, { url: "javascript:1" }], form: "https://docks.example/form" } }; await talk("Find me a gig");
  assert.deepEqual(sent[0], { talk: "Find me a gig", history: [], language: "en", type: "works-ask" }, "the question and nothing of the open page"); assert.deepEqual(closed, [7], "his tab is closed after");
  assert.deepEqual(session.talk, [{ role: "member", text: "Find me a gig" }, { role: "sigmund", text: "Try the Docks.", sources: [{ url: "https://docks.example/play", title: "Play" }], form: "https://docks.example/form" }]); assert.equal(session.talking, 0);
  await talk("And after?"); assert.deepEqual(sent[1].history, [{ role: "member", text: "Find me a gig" }, { role: "sigmund", text: "Try the Docks." }]);
  reply = { status: 401, data: {} }; await talk("Hi"); assert.deepEqual(session.talk.at(-1), { role: "sigmund", text: "Log in to DanzStak, then ask me again.", known: true, login: true });
  reply = { status: 429, data: { error: "That's this month's questions." } }; await talk("Hi"); assert.equal(session.talk.at(-1).text, "That's this month's questions."); reply = new Error("gone"); await talk("Hi"); assert.equal(session.talk.at(-1).text, "I couldn't get through. Try again.");
  // One question at a time, and a chat forgotten while he thinks stays forgotten.
  let go; hold = new Promise(done => { go = done; }); reply = { status: 200, data: { answer: "Late" } }; const first = talk("One"), count = sent.length; await new Promise(done => setTimeout(done, 30)); await talk("Two"); assert.equal(sent.length, count + 1); await box.chrome.storage.session.remove(["talk", "talking"]); go(); await first; await new Promise(done => setTimeout(done, 20)); assert.equal(session.talk, undefined);
  // The page's side, the words, and no private data in the popup's code.
  assert.match(code("handoff"), /talk: message\.talk, history: message\.history/); assert.match(read("assets/sigmund-works.js"), /talk \? await post\("\/sigmund\/chat", \{ question: String\(talk\)\.slice\(0, 1000\)/); assert.doesNotMatch(code("talk"), /executeScript|tabs\.|innerHTML|storage\.local/);
  assert.ok(code("talk").includes('t("What we doing today?")')); const { STORE_FILES } = require("./scripts/build-sigmund-extension.cjs"); for (const file of ["talk.js", "desk.js"]) assert.ok(STORE_FILES.includes(file), file);
  const words = JSON.parse(code("talk").match(/WORDS = (\{.*\});/)[1]); for (const text of ["Log in to DanzStak, then ask me again.", "I couldn't get through. Try again.", "Here you go. It's just below."]) for (const language of ["it", "fr", "es"]) assert.ok(words[language][text], `${language}: ${text}`);
  console.log("PASS Sigmund opens to his chat: one question at a time through DanzStak, kept when the window closes, nothing before the agreement");
})().catch(error => { console.error(error); process.exitCode = 1; });
