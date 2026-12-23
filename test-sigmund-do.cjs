"use strict";
// Sigmund does what he's asked (owner 23 Dec 2026: "make sigmund more ai like", "every task oj danzstak"). The list is closed,
// covers the Menu, costs no question within a day's bounds, and changes nothing for questions or for the connector.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
(async () => {
  const D = await import("./infrastructure/auth-api/sigmund-do.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  // Every screen in the Menu is a task he knows. These aren't things to do for a member: help and legal pages, the owner's
  // Admin, and the $5 card (its own page asks for the card).
  const NOT = ["help.html", "ops.html", "claim.html", "support.html", "privacy.html", "terms.html"], menu = fs.readFileSync("feed.html", "utf8").split('class="menu-profile-header"')[1].split("</aside>")[0];
  const HASH = { "#groups": "/feed.html?view=groups", "#hq": "/feed.html?view=hq", "#events": "/feed.html?view=events", "#settings": "/feed.html?view=settings", "feed.html?view=feed": "/feed.html", "profile.html": "make_profile", "epk.html": "make_epk", "newsletters.html": "make_newsletter" };
  const urls = new Set(Object.values(D.SIGMUND_TASKS).map(task => task.url).filter(Boolean)), links = [...menu.matchAll(/<a[^>]* href="([^"]+)"|<a href="([^"]+)"/g)].map(match => match[1] || match[2]);
  assert.ok(links.length > 18, "the Menu was read");
  for (const link of new Set(links)) if (!NOT.includes(link)) { const to = HASH[link] || `/${link}`; assert.ok(urls.has(to) || D.SIGMUND_TASKS[to], `Menu "${link}" has no task in sigmund-do.mjs`); }
  for (const [id, task] of Object.entries(D.SIGMUND_TASKS)) { assert.ok(Boolean(task.act) !== Boolean(task.url) && task.what, id); if (task.url) assert.match(task.url, /^\/[\w-]+\.html([?#][\w=&#]+)?$/, id); }
  for (const line of Object.values(D.TASK_LINES)) assert.deepEqual(Object.keys(line).sort(), ["en", "es", "fr", "it"]);

  // Only a task on the list, only its own fields.
  assert.deepEqual(D.cleanTask({ do: "make_epk", from: "facebook", url: "https://evil.example" }, "it"), { task: { id: "make_epk", act: "epk", from: "facebook" }, answer: "Ci penso io. Guarda la pagina." });
  assert.equal(D.cleanTask({ do: "make_epk", from: "somewhere" }).task.from, ""); assert.deepEqual(D.cleanTask({ do: "event" }).task, { id: "event", url: "/feed.html?view=events" });
  for (const bad of [null, {}, { do: "none" }, { do: "pay" }, { do: "constructor" }, { do: "__proto__" }]) assert.equal(D.cleanTask(bad), null);
  // The page knows each thing he does himself.
  const went = [], win = {}; vm.runInNewContext(fs.readFileSync("assets/sigmund-drive.js", "utf8"), { window: win, location: { pathname: "/feed.html", search: "", assign: url => went.push(url) } });
  for (const task of Object.values(D.SIGMUND_TASKS).filter(task => task.act)) { const before = went.length; win.danzstakSigmundDrive.go(task.act); assert.equal(went.length, before + 1, task.act); }
  went.length = 0; win.danzstakSigmundDrive.go("epk", "facebook"); win.danzstakSigmundDrive.go("sort"); win.danzstakSigmundDrive.go("epk", "danzstak");
  assert.deepEqual(went, ["/epk.html?sigmund=sort", "/profile.html?sigmund=sort", "/epk.html?sigmund=drive"]);

  // Through Ask Sigmund.
  const rows = new Map(), id = input => JSON.stringify(input.Key);
  class GetItemCommand { constructor(input) { this.input = input; } } class UpdateItemCommand { constructor(input) { this.input = input; } }
  const db = { async send(command) { const { input } = command, row = rows.get(id(input)) || {}; if (command instanceof GetItemCommand) return { Item: rows.get(id(input)) }; const [, field, name] = /ADD (\w+) :(\w+)/.exec(input.UpdateExpression) || []; if (field) row[field] = { N: String(Number(row[field]?.N || 0) + Number(input.ExpressionAttributeValues[`:${name}`].N)) }; rows.set(id(input), row); return { Attributes: row }; } };
  const calls = [], saved = []; let task = { do: "make_epk", from: "facebook" };
  const llm = { async complete(request) { calls.push(request); return request.purpose === "extract" ? { json: { music: true, search: "", notes: [], help: [], site: { kind: "none", query: "", place: "" }, ...(request.schema.properties.task ? { task } : {}) }, usage: { input: 1, output: 1 } } : { json: { answer: "An answer.", sources: [], confidence: "likely" }, usage: { input: 1, output: 1 } }; } };
  const memory = { async history() { return []; }, async notes() { return []; }, async save(...args) { saved.push(args); }, async addNotes() { return []; }, async saveSearch() {}, remembering: reader => reader, async cachedSearch() { return null; } };
  const handler = S.createSigmund({ db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => "user_1", corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "Tours", llm: async () => llm, search: async () => null, loadPrompt: async () => "", memory, clock: () => Date.UTC(2026, 11, 23, 2), log: () => {}, dailyAsks: 30 });
  const ask = async (question, more = { tasks: true }) => { const answer = await handler({ requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ question, language: "en", ...more }) }); return { status: answer.statusCode, ...JSON.parse(answer.body) }; };
  let got = await ask("yo make me a new epk with my fb stuff");
  assert.deepEqual([got.status, got.task, got.answer], [200, { id: "make_epk", act: "epk", from: "facebook" }, "On it. Watch the page."]);
  assert.equal(got.asksLeftToday, 30, "no question used"); assert.deepEqual(calls.map(call => call.purpose), ["extract"], "no answer written"); assert.equal(saved.length, 1, "kept, so \"same with the newsletter\" has something to go on");
  assert.match(calls[0].system, /make_newsletter/);
  // A question stays a question; a page that can't act, and files, never get a task.
  task = { do: "none", from: "" }; got = await ask("what goes in an epk?"); assert.equal(got.task, undefined); assert.equal(got.asksLeftToday, 29);
  task = { do: "make_epk", from: "" }; calls.length = 0; got = await ask("make me an epk", {}); assert.equal(got.task, undefined); assert.equal(calls[0].system, S.CLASSIFY_SYSTEM, "the same check as before"); assert.equal(calls[0].schema.properties.task, undefined);
  // After a day's worth of them they count like questions, so nobody runs him all day for free.
  const used = got.asksLeftToday; for (let i = 0; i < D.FREE_TASKS_A_DAY - 1; i++) got = await ask("make me an epk"); assert.equal(got.asksLeftToday, used); got = await ask("make me an epk"); assert.equal(got.asksLeftToday, used - 1);
  console.log("Sigmund does what he's asked: a closed list that covers the Menu, no question used within the day's bounds, questions and the connector unchanged.");
})().catch(error => { console.error(error); process.exit(1); });
