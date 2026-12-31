"use strict";
// Ask Sigmund opens his browser extension from one tap (docs/tasks/83-sigmund-opens-helper.md; owner 27 Dec 2026: "can sigmund open the ext if its
// installed", "Build the button").
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), read = file => fs.readFileSync(file, "utf8"), code = read("assets/sigmund.js");

// What he takes for the ask, and what stays a question.
const one = name => code.split("\n").find(line => line.startsWith(`  const ${name} = `)), block = code.slice(code.indexOf("  const HELPER = "), code.indexOf("  function offerHelper"));
const job = here => new Function("document", `${one("plainAsk")}\n${one("LEAD")}\n${block}\nreturn helperJob`)({ documentElement: { dataset: here ? { sigmundOpens: "1" } : {} } }), here = job(true), away = job(false);
for (const ask of ["open the ext", "can you open your extension please", "Sigmund, open your browser helper", "apri l'estensione", "ouvre ton extension", "abre tu ayudante del navegador"]) { assert.deepEqual(here(ask), { job: "posts", to: "" }, ask); assert.deepEqual(away(ask), { job: "posts", to: "" }, `${ask}: he answers without it too`); }
for (const ask of ["schedule my posts on facebook", "plan 3 posts for instagram", "programma i miei post su facebook"]) { assert.deepEqual(here(ask), { job: "posts", to: "" }, ask); assert.equal(away(ask), null, ask); }
for (const ask of ["fill in this form https://fest.example/apply?x=1.", "compila questo modulo: https://fest.example/apply?x=1"]) { assert.deepEqual(here(ask), { job: "form", to: "https://fest.example/apply?x=1" }, ask); assert.equal(away(ask), null, ask); }
for (const ask of ["how do I open an extension cord store", "open calls near me", "fill my calendar with gigs", "what form do I fill https://a.example", "schedule a post", "rate my epk https://a.example/x", "fill in https://danzstak.com/epk.html", "fill in this form http://a.example"]) assert.equal(here(ask), null, ask);
assert.match(code, /POST_GIG\.test\(said\) && !\/\\b\(\?:calendar\|/, "a show for their own calendar isn't a posted gig");
for (const key of ["helperJob", "helperDo", "helperOpen", "helperPosts", "helperForm", "helperNone", "helperElse", "helperFailed"]) assert.equal((code.match(new RegExp(`\\b${key}: "`, "g")) || []).length, 4, key);

(async () => {
  // The extension: only DanzStak's own top page, the panel asked for before anything is waited for, never another page than its own two.
  const calls = [], hear = {}, box = vm.createContext({ URL, encodeURIComponent, chrome: { runtime: { id: "x", getURL: file => file, getManifest: () => ({ version: "1" }), onUpdateAvailable: { addListener() {} }, onInstalled: { addListener() {} }, onMessage: { addListener: run => { hear.message = run; } } }, storage: { local: { get: async () => ({}) }, session: { get: async () => ({}) } }, tabs: { create: async () => {} }, windows: { onRemoved: { addListener() {} } }, sidePanel: { setOptions: async at => { calls.push(at.path); }, open: async ({ tabId }) => { calls.push(tabId); if (box.closed) throw new Error("user gesture"); } } } });
  box.self = box; box.importScripts = (...files) => files.forEach(file => vm.runInContext(read(`extensions/sigmund/${file}`), box)); vm.runInContext(read("extensions/sigmund/background.js"), box);
  const say = (message, more = {}) => new Promise(done => { hear.message(message, { id: "x", url: "https://danzstak.com/feed.html", frameId: 0, tab: { id: 7 }, ...more }, value => done({ ...value })); }), open = { type: "open", job: "posts", to: "" };
  const asked = say(open); assert.deepEqual(calls, ["posts.html", 7], "straight from the tap"); assert.deepEqual(await asked, { ok: true });
  calls.length = 0; await say({ ...open, job: "form", to: "https://fest.example/a?b=1&tab=9" }); assert.deepEqual(calls, ["panel.html?tab=7&to=https%3A%2F%2Ffest.example%2Fa%3Fb%3D1%26tab%3D9", 7]); await say({ ...open, job: "../x" }); assert.equal(calls[2], "posts.html");
  calls.length = 0; for (const more of [{ url: "https://evil.example/" }, { url: "https://danzstak.com.evil.example/" }, { frameId: 3 }, { tab: undefined }]) assert.deepEqual(await say(open, more), { ok: false }); assert.deepEqual(calls, []);
  box.closed = true; assert.deepEqual(await say(open), { ok: false }, "Chrome said no: the page hears it");

  // On the page: this page's own message only, and a word back either way.
  const passed = [], answers = [], page = vm.createContext({ location: { origin: "https://danzstak.com" }, document: { documentElement: { dataset: {} } }, chrome: { runtime: { sendMessage: async message => { passed.push({ ...message }); if (page.gone) throw new Error("gone"); return { ok: true }; } } } });
  page.window = page; page.addEventListener = (_, run) => { page.hear = run; }; page.postMessage = message => answers.push({ ...message }); vm.runInContext(read("extensions/sigmund/opener.js"), page); assert.equal(page.document.documentElement.dataset.sigmundOpens, "1");
  const self = vm.runInContext("window", page), send = (data, more = {}) => page.hear({ source: self, origin: "https://danzstak.com", data, ...more }); await send({ type: "danzstak:sigmund-open", job: "form", to: "https://a.example/", extra: 1 }); assert.deepEqual([passed, answers], [[{ type: "open", job: "form", to: "https://a.example/" }], [{ type: "danzstak:sigmund-opened", ok: true }]]);
  await send({ type: "other" }); await send({ type: "danzstak:sigmund-open" }, { origin: "https://evil.example" }); await send({ type: "danzstak:sigmund-open" }, { source: {} }); assert.equal(passed.length, 1); page.gone = true; await send({ type: "danzstak:sigmund-open", job: "posts" }); assert.equal(answers.at(-1).ok, false);

  // The form's page opens only after Start and Chrome's own question, and never on a site he stays off.
  const panel = read("extensions/sigmund/panel.js"); assert.match(panel, /away = !start \|\| Boolean\(sigmundSites\.barred\(start\)\)/); assert.ok(panel.indexOf('chrome.permissions.request({ origins: origins(away ? "https://danzstak.com/" : start) })') < panel.indexOf("chrome.tabs.update(tabId, { url: to })")); assert.ok(panel.indexOf("chrome.permissions.request({ origins: origins(away") > 0);
  // A job asked for in the chat: offered under the answer, its words taken along, and started by itself only on DanzStak once that is allowed.
  assert.match(panel, /if \(said\.length > 2 && home && await chrome\.permissions\.contains/); assert.match(code, /else if \(helperHere\(\) && !data\.mark && !data\.first && !data\.tell && !data\.run && jobFor\(question\)\) offerHelper/);
  const jobs = history => new Function("document", "history", `${one("plainAsk")}\n${one("LEAD")}\n${block}\nreturn jobFor`)({ documentElement: { dataset: {} } }, history), jobFor = jobs([{ role: "member", text: "How do I add a show to my calendar?" }, { role: "sigmund", text: "Like this." }]);
  for (const ask of ["add my show on 14 March to my calendar", "can you update my EPK bio", "make a flyer for Friday", "i want you to apply to Harbour Festival", "metti il mio concerto nel calendario", "ajoute mon concert au calendrier", "añade mi concierto al calendario"]) assert.equal(jobFor(ask), ask, ask);
  for (const ask of ["how do I add a show to my calendar", "what is an EPK", "open calls near me", "who books Bar Neun", "add salt"]) assert.equal(jobFor(ask), "", ask); assert.equal(jobFor("do it for me please"), "How do I add a show to my calendar?"); assert.equal(jobs([])("do it"), "");
  calls.length = 0; box.closed = false; await say({ ...open, job: "do", ask: "add my show & more" }); assert.equal(calls[0], "panel.html?tab=7&job=add%20my%20show%20%26%20more");
  // The form he finds himself: only a page he cited, only a web page over https, and none when he isn't sure.
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), form = (n, sources = [1, 2]) => S.cleanAnswer({ answer: "Here.", confidence: "checked", sources, form: n }, 3).form;
  assert.deepEqual([form(2), form(3), form(0), form(9), form("x"), form(undefined)], [2, 0, 0, 0, 0, 0]);
  const server = read("infrastructure/auth-api/sigmund.mjs"); assert.match(server, /page\?\.kind === "web" && \/\^https:/); assert.match(server, /never say you filled in or sent anything/); assert.match(code, /if \(helperHere\(\) && [^\n]*offerHelper\(\{ job: "form", to: data\.form, found: true \}\)/);
  console.log("PASS Ask Sigmund opens his extension from one tap: the ask in four languages, DanzStak's own page only, nothing before Start");
})().catch(error => { console.error(error); process.exitCode = 1; });
