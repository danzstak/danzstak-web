"use strict";
// "Open the uspto and start an application", "The server should take over my computer and open the browser" (owner, 28 Dec 2026; docs/tasks/96-sigmund-opens-a-form.md):
// one page from a set list, by its short name, once, on the band's own laptop. An address never travels, and Stop, an old app or a late laptop opens nothing.
const assert = require("node:assert/strict"), fs = require("node:fs"), BAND = "11111111-1111-4111-8111-111111111111", zone = "America/Los_Angeles";
(async () => {
  const at = file => import(`./infrastructure/auth-api/${file}.mjs`), O = await at("sigmund-opens"), M = await at("sigmund-machine"), B = await at("sigmund-bench"), T = await at("sigmund-turn");
  const { db, commands } = require("./apps/sigmund-server/test/stand-in.cjs")(), store = M.createMachineStore({ db, commands, tableName: "T" }); let now = Date.parse("2026-12-29T03:33:00Z"), n = 0, read = {};
  const opens = O.createSigmundOpens({ store, randomId: () => (n += 1).toString(16).padStart(32, "a"), clock: () => now });
  const chat = async event => { const body = JSON.parse(event.body); return { statusCode: 200, body: JSON.stringify(body.turn ? T.checkTurn({ next: "open", answer: "", words: "", date: "", time: "", where: "", notOurs: [], worried: false, same: false, file: "", page: "", ...read }, { said: body.turn.said, now, zone }) : { answer: "Straight talk." }) }; };
  const bench = B.createSigmundBench({ opens, clock: () => now, as: who => ({ who, headers: {} }), sign: async () => ({}), put: async () => {}, chat, facebook: async () => ({ statusCode: 200, body: "{}" }) });
  const service = M.createSigmundMachine({ store, opens, work: bench, authenticate: async event => event.who, isOwner: async () => false, isOpen: () => true, bandName: async () => "Eroticon", lockdownLevel: async () => 0, corsHeaders: () => ({}), allowedOrigin: () => true, clock: () => now });
  const out = got => ({ status: got.statusCode, ...JSON.parse(got.body) }), phone = async body => out(await service.handle({ who: BAND, headers: {}, body: body && JSON.stringify(body) }, body ? "POST" : "GET", "/machine")), work = job => phone({ action: "work", job: { zone, language: "en", ...job } }), say = said => work({ do: "turn", said });
  const { token } = out(await service.handle({ headers: {}, body: JSON.stringify({ code: (await phone({ action: "code" })).code, name: "HP" }) }, "POST", "/machine/pair")); await store.put(BAND, M.MACHINE_KEYS.setup, { step: 9, doneAt: "2026-12-28T20:00:00Z" });
  const beat = async (more = {}, version = "0.6.0") => out(await service.handle({ headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ version, boot: "boot-0001", ...more }) }, "POST", "/machine/beat")), state = async id => (await work({ do: "opened", id })).state;

  // An app that can't: the address goes to the phone and nothing waits for the laptop.
  await beat({}, "0.5.0"); read = { page: "uspto-apply" }; let got = await say("open the uspto and start an application"); assert.deepEqual([got.next, got.page.url, got.app, got.opening], ["open", "https://trademarkcenter.uspto.gov/", true, undefined]); assert.equal((await beat({}, "0.5.0")).open, undefined);
  // Asked, told by name alone, opened once, on his list.
  await beat(); got = await say("open the uspto"); const id = got.opening; assert.equal(await state(id), "coming"); assert.deepEqual((await beat()).open, { id, page: "uspto-apply" }); assert.equal((await beat({}, "0.5.0")).open, undefined);
  await beat({ opened: "somebody-else" }); assert.equal(await state(id), "coming"); assert.equal((await beat({ opened: id })).open, undefined); assert.equal(await state(id), "open"); await beat({ opened: id }); assert.equal((await phone()).list.filter(one => one.kind === "page").length, 1); assert.equal(await state("x"), "gone");
  // Too late: it doesn't pop up on somebody's screen later. A new ask takes the place of the old one.
  got = await say("again"); now += O.OPEN_MS + 1; assert.equal((await beat()).open, undefined); assert.equal(await state(got.opening), "gone"); const first = (await say("again")).opening; read = { page: "bmi" }; const second = await say("bmi then"); assert.deepEqual((await beat()).open, { id: second.opening, page: "bmi" }); assert.equal(await state(first), "gone");
  // Their music services came with 0.7: an app that doesn't know the name yet sends the address to the phone, and never waits for it.
  read = { page: "tunecore" }; got = await say("open my tunecore"); assert.deepEqual([got.page.url, got.page.theirs, got.app, got.opening], ["https://www.tunecore.com/", true, true, undefined]); await beat({}, "0.7.0"); got = await say("open my tunecore"); assert.ok(got.opening); assert.equal((await beat({}, "0.6.0")).open, undefined); assert.deepEqual((await beat({}, "0.7.0")).open, { id: got.opening, page: "tunecore" }); await beat({ opened: got.opening }, "0.7.0"); read = { page: "bmi" };
  // Stopped: nothing opens, and nothing new can be asked for.
  await phone({ action: "stop" }); assert.equal((await beat()).open, undefined); assert.equal((await say("open it")).code, "STOPPED"); await phone({ action: "start", rev: (await phone()).rev }); assert.equal((await bench(BAND, { do: "opened", id })).status, 403, "the phone alone asks");
  // A page that isn't on the list, whatever the model says, is a talk; so is a row somebody wrote by hand.
  for (const page of ["", "https://evil.example/", "constructor", "__proto__", 5]) { read = { page }; assert.equal((await say("open that")).next, "talk", String(page)); assert.equal(await opens.ask(BAND, page), null); } await store.put(BAND, O.OPEN_ROW, { id: "h", page: "https://evil.example/", at: new Date(now).toISOString() }); assert.equal((await beat()).open, undefined);
  assert.equal(T.checkTurn({ next: "open", page: "bmi", worried: true }, { said: "x", now, zone }).next, "talk"); assert.equal(T.checkTurn({ next: "talk", answer: "", page: "bmi" }, { said: "x", now, zone }).page, "");
  await phone({ action: "remove" }); assert.equal((await store.list(BAND, O.OPEN_ROW)).length, 0);

  // The app has the same pages, and the same addresses as the Royalties page.
  const rust = fs.readFileSync("apps/sigmund-server/link/src/lib.rs", "utf8"), here = Object.fromEntries([...rust.match(/const PAGES[\s\S]*?\];/)[0].matchAll(/\("([^"]+)", "([^"]+)"\)/g)].map(([, name, url]) => [name, url])); assert.deepEqual(here, Object.fromEntries(Object.entries(O.PAGES).map(([name, one]) => [name, one.url])));
  const { ORGS } = require("./assets/royalties-core.js"); for (const [name, org] of Object.entries(ORGS)) assert.equal(O.PAGES[name].url, org.form, name);
  console.log("PASS a page opens on the laptop: by name, once, in time, and never after a Stop");
})().catch(error => { console.error(error); process.exitCode = 1; });
