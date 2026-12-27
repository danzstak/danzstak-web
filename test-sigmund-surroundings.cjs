"use strict";
// Owner 27 Dec 2026: "Sigmund should send me to do in a notification that makes it to my device not just in danzstak"; "sigmund needs to be
// aware of its surroundings". Each hour he looks at the real thing; a change is one notice to each owner, never to a member, never twice.
const assert = require("node:assert/strict"), fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-surroundings.mjs"), N = await import("./infrastructure/auth-api/sigmund-now.mjs");
  const xml = version => `<gupdate><daystart elapsed_days="1"/><app appid="${M.EXTENSION_ID}" cohort="1::" status="ok"><updatecheck codebase="https://x/a.crx" protected="0" size="1" status="ok" version="${version}"/></app></gupdate>`, none = `<gupdate><app appid="${M.EXTENSION_ID}" status="error-unknownApplication"/></gupdate>`;
  assert.deepEqual(M.storeAnswer(xml("2.4.2")), { live: true, version: "2.4.2" }); assert.deepEqual(M.storeAnswer(none), { live: false, version: "" });
  for (const unclear of ["", "<html>busy</html>", xml("2.4.2").replace(M.EXTENSION_ID, "a".repeat(32)), xml("x")]) assert.equal(M.storeAnswer(unclear), null, "an unclear answer proves nothing");

  class GetItemCommand { constructor(input) { this.input = input; } } class PutItemCommand { constructor(input) { this.input = input; } }
  const rows = new Map(), bell = new Map(); let time = Date.parse("2026-12-28T00:07:00Z"), down = "";
  const db = { async send({ input, constructor }) {
    if (input.TableName === down) throw Object.assign(new Error("x"), { name: "Down" });
    if (constructor === GetItemCommand) return { Item: rows.get(input.Key.sessionId.S) };
    if (input.TableName === "bell") { const key = `${input.Item.userEmail.S}|${input.Item.eventId.S}`; if (bell.has(key)) throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" }); bell.set(key, input.Item); return {}; }
    rows.set(input.Item.sessionId.S, input.Item); return {};
  } };
  const fact = { store: xml("2.4.2"), serverCode: "aaa", deploy: { number: 297, status: "completed", conclusion: "cancelled", url: "https://github.com/danzstak/danzstak-web/actions/runs/1" }, liveCheck: { number: 5, status: "completed", conclusion: "success", url: "" }, alarms: [{ name: "DanzStak-A", state: "OK" }], security: { date: "2026-12-27", red: 0 }, lockLevel: 0, reports: 0, safety: 0, tickets: 0 };
  const reader = name => async () => { if (fact[name] instanceof Error) throw fact[name]; return fact[name]; };
  const make = () => M.createSurroundings({ db, commands: { GetItemCommand, PutItemCommand }, tableName: "facts", noticesTable: "bell", ownerSubs: async () => ["o1", "o2"], emailForUser: async id => `${id}@x.test`, languageOf: async email => email.startsWith("o2") ? "it" : "en", ...Object.fromEntries(Object.keys(fact).map(name => [name, reader(name)])), clock: () => time });
  const hour = async change => { Object.assign(fact, change || {}); time += 3600000; const had = new Set(bell.keys()); await make().run(); return [...bell].filter(([key]) => !had.has(key) && key.startsWith("o1")).map(([, item]) => item); };
  const titles = async change => (await hour(change)).map(item => item.title.S);

  assert.deepEqual(await titles(), [], "the first look learns, it doesn't announce what was already so");
  assert.deepEqual(await titles(), [], "nothing changed, nothing said");
  let out = await hour({ store: xml("2.7.0") });
  assert.equal(out[0].title.S, "I'm in the Chrome store now: version 2.7.0."); assert.equal(out[0].type.S, "sigmund_news"); assert.equal(out[0].place.S, M.STORE_PAGE);
  assert.ok([...bell.values()].some(item => item.userEmail.S === "o2@x.test" && item.title.S.includes("versione 2.7.0")), "each owner in their own language");
  assert.deepEqual(await titles({ store: none }), [], "one missing answer is not yet news"); assert.deepEqual(await titles({ store: xml("2.7.0") }), [], "it was a hiccup");
  await titles({ store: none }); assert.match((await titles())[0], /gone from the Chrome store/); assert.deepEqual(await titles(), [], "said once"); assert.match((await titles({ store: xml("2.7.0") }))[0], /in the Chrome store now/, "and when it is back");
  assert.deepEqual(await titles({ store: new Error("offline") }), [], "a failed look says nothing"); assert.deepEqual(await titles({ store: xml("2.7.0") }), []);

  out = await hour({ deploy: { number: 298, status: "waiting", conclusion: "", url: "https://github.com/danzstak/danzstak-web/actions/runs/298" } });
  assert.equal(out[0].title.S, "Update #298 waits for your Approve in GitHub."); assert.equal(out[0].type.S, "sigmund_todo"); assert.match(out[0].place.S, /runs\/298$/, "the tap opens that very run");
  assert.deepEqual(await titles({ deploy: { number: 298, status: "completed", conclusion: "success", url: "" } }), [], "a practice run is never called live");
  assert.deepEqual(await titles({ serverCode: "bbb" }), ["The site's server update is live."], "live only when the running code changed");
  assert.match((await titles({ deploy: { number: 299, status: "completed", conclusion: "failure", url: "" } }))[0], /#299 failed/);
  assert.match((await titles({ alarms: [{ name: "DanzStak-Secret-Name", state: "ALARM" }] }))[0], /alarm is going off/); assert.ok(![...bell.values()].some(item => JSON.stringify(item).includes("Secret-Name")), "never the alarm's name");
  assert.deepEqual(await titles(), []); assert.match((await titles({ security: { date: "2026-12-28", red: 2 } }))[0], /security check is red/); assert.deepEqual(await titles(), [], "once a morning");
  assert.deepEqual(await titles({ lockLevel: 3 }), ["The site is locked down."]); assert.deepEqual(await titles({ lockLevel: new Error("x") }), []); assert.deepEqual(await titles({ lockLevel: 0 }), ["The site is open again."]);
  assert.deepEqual(await titles({ reports: 2 }), ["Members' reports waiting for you: 2."]); assert.deepEqual(await titles({ reports: 1 }), [], "fewer is not a to-do");

  // Owners that can't be read, or a record that can't be read: the change is told an hour later, not lost and not repeated.
  down = "bell"; Object.assign(fact, { store: xml("2.8.0") }); time += 3600000; await assert.rejects(make().run()); down = ""; assert.match((await titles())[0], /2\.8\.0/);
  down = "facts"; const held = bell.size; await assert.rejects(make().run()); assert.equal(bell.size, held); down = "";

  // Where a tap may go, and the words.
  for (const bad of ["https://evil.test", "javascript:alert(1)", "https://github.com/other/repo/actions/runs/1", "ops.html#x\" onclick", ""]) assert.equal(M.safePlace(bad), "ops.html", bad);
  for (const kind of M.surroundingKinds) { const said = ["en", "it", "fr", "es"].map(language => M.saySurrounding({ kind, v: "1.2", n: 3 }, language)); assert.equal(new Set(said).size, 4, kind); assert.ok(said.every(text => text.length <= 80 && !/[{}]/.test(text)), `${kind} fits a lock screen whole`); }

  // His answers: a member hears what the store shows; the rest is the owner's.
  const facts = JSON.parse(rows.get(M.STATE_ID).facts.S), now = N.createSigmundNow({ surroundings: async () => facts, isOwner: async id => id === "o1", clock: () => time, shows: async () => [], stories: async () => [], epks: async () => [], calls: async () => ({ calls: [] }), posts: async () => [], summary: async () => null, sales: async () => [], tickets: async () => [], reports: async () => [], safety: async () => [], connector: async () => [] });
  const forAll = JSON.stringify([await now.himself(), await now.news({ userId: "m" })]); assert.match(forAll, /version 2\.8\.0/); assert.ok(!/red|locked|Approve|alarm/i.test(forAll), "security is never told to a member"); assert.equal(await now.office("m"), null);
  assert.match((await now.office("o1")).facts, /Security check of 2026-12-28: 2 red/);
  assert.match(M.ownerSurroundings(facts, time + 9 * 3600000)[0], /too old/, "an old record is never told as now"); assert.equal(M.publicSurroundings(facts, time + 9 * 3600000), "");
  for (const question of ["is the extension live?", "what version is the chrome extension", "Is Sigmund out on the Chrome Web Store?", "l'estensione è disponibile?"]) assert.equal(N.asksAboutHimself(question), true, question);
  for (const question of ["how do I price merch?", "can I get a visa extension?", "is my single out"]) assert.equal(N.asksAboutHimself(question), false, question);

  // Wiring: beside the hourly work, in a lockdown too; the bell and the push open the place.
  const index = read("infrastructure/auth-api/index.mjs"), job = index.slice(index.indexOf("async function hourly()"), index.indexOf("export const handler"));
  assert.ok(job.indexOf("surroundings().run()") < job.indexOf("lockLevel") && job.includes("await looked;"));
  assert.match(read("service-worker.js"), /post-gig\|ops\)\\\.html/); assert.match(read("assets/feed-enhancements.js"), /"sigmund_todo", "sigmund_news"\]\.includes\(kind\) \? \{ href/); assert.ok(fs.existsSync("assets/sigmund-face.jpg"));
  assert.match(read("infrastructure/call-signaling/template.yaml"), /type==='sigmund_todo'\|\|type==='sigmund_news'/);
  console.log("Sigmund looks at his surroundings: changes reach the owners once, in their language, and his answers use what he saw.");
})().catch(error => { console.error(error); process.exit(1); });
