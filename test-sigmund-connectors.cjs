"use strict";
// Sigmund's connectors (docs/sigmund-training/finder.md Part 8; owner 14 Dec 2026: "store the switches so sigmund can
// travel in and out of the site give sigmund connectors"). Offline, with fakes: the list and its start values, Google
// Places locked off, the switch item his memory allows, the finder's core never calling a service that is switched off
// (and not going out at all when the switches can't be read), the finder function reading the switches before it hands
// anything to the core, and Admin → Sigmund showing them in every language.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  const M = await import("./infrastructure/auth-api/sigmund-memory-table.mjs");
  const S = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
  const NOW = Date.parse("2026-12-14T11:00:00Z");

  // --- The list: the services the finder went out to before the switches existed start on; Google Places is locked off.
  assert.deepEqual(C.CONNECTOR_NAMES, ["web", "web-search", "judge", "radio-browser", "openstreetmap", "google-places", "inbox", "watch", "brand-watch", "aws-audit", "backups", "github-watch", "dns", "stripe-read", "art", "outreach-mail", "docs", "builds"]);
  assert.ok(Object.isFrozen(C.CONNECTORS) && C.CONNECTORS.every(Object.isFrozen), "nothing changes the list at run time");
  assert.deepEqual(C.connectorKey("web-search"), { pk: "settings", sk: "connector#web-search" });
  assert.equal(C.isConnector("judge"), true);
  assert.equal(C.isConnector("gmail"), false, "a connector isn't listed before it works");
  assert.equal(C.canSwitch("google-places"), false, "Google Places stays off while Google's terms bar it");
  assert.equal(C.canSwitch("web"), true);
  assert.equal(C.canSwitch("inbox"), true, "the inbox waits for the owner's tap, and he may give it");
  assert.equal(C.canSwitch("nope"), false);
  const starts = C.connectorStates();
  assert.deepEqual(starts.map(state => [state.name, state.on, state.locked]), [["web", true, false], ["web-search", true, false], ["judge", true, false], ["radio-browser", true, false], ["openstreetmap", true, false], ["google-places", false, true], ["inbox", false, false], ["watch", false, false], ["brand-watch", false, false], ["aws-audit", false, false], ["backups", false, false], ["github-watch", false, false], ["dns", true, false], ["stripe-read", false, false], ["art", false, false], ["outreach-mail", false, false], ["docs", false, false], ["builds", true, false]]);
  assert.ok(starts.every(state => state.at === ""), "a switch never written has no time");
  const set = C.connectorStates({ "web-search": { on: false, at: "2026-12-14T10:00:00.000Z" }, "google-places": { on: true, at: "2026-12-14T10:00:00.000Z" }, judge: { on: "yes" } });
  assert.deepEqual(set.find(state => state.name === "web-search"), { name: "web-search", on: false, at: "2026-12-14T10:00:00.000Z", locked: false });
  assert.equal(set.find(state => state.name === "google-places").on, false, "a locked connector is off whatever was stored");
  assert.equal(set.find(state => state.name === "judge").on, true, "a switch that isn't true or false is its start value");
  assert.deepEqual(C.connectorsOff(set), ["web-search", "google-places", "inbox", "watch", "brand-watch", "aws-audit", "backups", "github-watch", "stripe-read", "art", "outreach-mail", "docs"]);
  assert.deepEqual(C.connectorsOff(C.connectorStates(null)), ["google-places", "inbox", "watch", "brand-watch", "aws-audit", "backups", "github-watch", "stripe-read", "art", "outreach-mail", "docs"], "the inbox starts off: it reads the owner's mailbox; so do the watch (finder.md Part 13, point 7), the lookalike check (point 5) and the security check's four that reach AWS, GitHub and Stripe (dns is public and starts on)");
  assert.equal(C.canSwitch("watch"), true, "the watch waits for the owner's tap, and he may give it");
  assert.equal(C.connectorStates({ inbox: { on: true, at: "2026-12-14T10:00:00.000Z" } }).find(state => state.name === "inbox").on, true, "on once the owner allows it");

  // --- His memory: a switch is settings / connector#<name>, with on, when and a role, never a key or a person.
  const item = M.connectorItem({ name: "web-search", on: false, at: "2026-12-14T10:00:00.000Z", by: "owner" });
  assert.deepEqual(item, { pk: "settings", sk: "connector#web-search", on: false, at: "2026-12-14T10:00:00.000Z", by: "owner" });
  assert.doesNotThrow(() => M.guardItem(item), "a switch passes his memory's guard");
  assert.deepEqual(M.keys.settingsConnector("judge"), C.connectorKey("judge"), "the same key in his memory and on Admin");
  assert.throws(() => M.keys.settingsConnector("gmail"), /unknown connector/, "an unlisted connector has no key");
  assert.throws(() => M.guardItem({ pk: "settings", sk: "connector#gmail", on: true, at: "2026-12-14T10:00:00.000Z", by: "owner" }), "an unlisted connector is refused");
  assert.equal(M.connectorItem({ name: "web", on: "true", at: "2026-12-14T10:00:00.000Z", by: "owner" }).on, false, "only true turns a switch on");

  // --- The finder's core, with fakes: a service switched off is never called.
  const brain = { cities: [{ name: "Paris", country: "France", cc: "FR" }], lanes: { club: { queries: ["techno club {city}"] }, radio: { queries: ["community radio {city}"], stationTags: ["techno"] } } };
  const pages = {
    "https://club.example/": `<h1>Club</h1><p>2026-12-10</p><a href="https://linked.example/">Friends</a>`,
    "https://radio.example/": `<h1>Radio</h1><p>2026-12-10</p>`,
    "https://linked.example/": `<h1>Linked</h1><p>2026-12-10</p>`
  };
  const fakes = () => {
    const calls = { search: 0, stations: 0, fetch: 0, judge: 0, mx: 0 };
    const store = {
      runs: [], lastRuns: [],
      enabled: async () => true, brain: async () => brain, dayUsage: async () => ({ brave: 0, usd: 0 }), addDayUsage: async () => {},
      seen: async () => null, markSeen: async () => {}, exists: async () => false, saveRow: async () => true, saveContact: async () => {},
      bump: async () => {}, saveCursor: async () => {}, writeRun: async (id, report) => { store.runs.push(report); },
      saveLastRun: async summary => { store.lastRuns.push(summary); }
    };
    return {
      calls, store,
      deps: {
        search: { search: async () => { calls.search += 1; return [{ url: "https://club.example/" }]; } },
        stations: { search: async () => { calls.stations += 1; return [{ url: "https://radio.example/" }]; } },
        fetchPage: async url => { calls.fetch += 1; return pages[url] ? { ok: true, url, body: pages[url] } : null; },
        judge: async ({ host }) => { calls.judge += 1; return { code: "OK", sure: true, name: host, city: "Paris", country: "France", genres: ["techno"] }; },
        mx: async () => { calls.mx += 1; return "ok"; }, suppressed: async () => new Set(), store, clock: () => NOW
      }
    };
  };
  const run = async connectors => { const f = fakes(); const report = await S.createSigmundFinder({ ...f.deps, connectors, dryRun: false }).run(); return { ...f, report }; };

  const all = await run(undefined);
  assert.equal(all.report.stopped, "DONE", "no switches given: as before");
  assert.deepEqual(all.report.connectorsOff, []);
  assert.ok(all.calls.search > 0 && all.calls.stations > 0 && all.calls.judge > 0 && all.calls.fetch > 0, "every service is used when all are on");

  const noSearch = await run({ off: ["web-search"] });
  assert.equal(noSearch.calls.search, 0, "web search off: no search");
  assert.ok(noSearch.calls.stations > 0, "the station directory still runs");
  assert.equal(noSearch.report.stopped, "CONNECTOR_OFF:web-search", "the run says what it went without");
  assert.deepEqual(noSearch.report.connectorsOff, ["web-search"]);

  const noStations = await run({ off: ["radio-browser"] });
  assert.equal(noStations.calls.stations, 0, "the station directory off: no lookup");
  assert.ok(noStations.calls.search > 0);
  assert.equal(noStations.report.stations, 0);

  const noJudge = await run({ off: ["judge"] });
  assert.deepEqual([noJudge.calls.judge, noJudge.calls.search, noJudge.calls.stations], [0, 0, 0], "no judge: nothing is searched, since all a search finds is judged");
  assert.equal(noJudge.report.stopped, "CONNECTOR_OFF:judge");
  assert.equal(noJudge.report.links.found, 0, "and no link is followed");

  const noWeb = await run({ off: ["web"] });
  assert.deepEqual(noWeb.calls, { search: 0, stations: 0, fetch: 0, judge: 0, mx: 0 }, "the web off: he doesn't go out at all");
  assert.equal(noWeb.report.stopped, "CONNECTOR_OFF:web");
  assert.equal(noWeb.store.runs.length, 1, "the run still leaves its log");

  const unread = await run({ off: [], unread: true });
  assert.deepEqual(unread.calls, { search: 0, stations: 0, fetch: 0, judge: 0, mx: 0 }, "switches he can't read: no run");
  assert.equal(unread.report.stopped, "CONNECTORS_UNREAD");
  assert.doesNotThrow(() => M.guardItem(M.runLogItem(unread.report.at, unread.report)), "the run log with the switches passes his memory's guard");
  assert.doesNotThrow(() => M.guardItem(M.runLogItem(noSearch.report.at, noSearch.report)));

  // --- The finder function: it reads the switches and hands the core only what is on.
  const handlerRun = async ({ stored, fail = false }) => {
    const f = fakes();
    const built = {
      store: { ...f.store, connectors: async () => { if (fail) throw new Error("throttled"); return stored; }, suppressed: async () => new Set() },
      search: f.deps.search, stations: f.deps.stations, fetchPage: f.deps.fetchPage, mx: f.deps.mx,
      haiku: { complete: async () => { f.calls.judge += 1; return { json: { code: "OK", sure: true, name: "Club", city: "Paris", country: "France", genres: ["techno"] } }; } },
      sonnet: { complete: async () => { f.calls.judge += 1; return { json: { code: "OK", sure: true } }; } }
    };
    const handler = L.createFinderHandler({ env: { DRY_RUN: "1" }, clock: () => NOW, build: async () => built });
    const quiet = console.log;
    console.log = () => {}; // the function's own counts line
    try { return { ...f, out: await handler({ source: "aws.events", "detail-type": "Scheduled Event" }, { getRemainingTimeInMillis: () => 899000 }) }; } finally { console.log = quiet; }
  };
  const unreadRun = await handlerRun({ fail: true });
  assert.deepEqual(unreadRun.out, { ok: true, stopped: "CONNECTORS_UNREAD", dryRun: true }, "a failed read of the switches stops the run");
  assert.deepEqual(unreadRun.calls, { search: 0, stations: 0, fetch: 0, judge: 0, mx: 0 });
  const offRun = await handlerRun({ stored: { "web-search": { on: false, at: "2026-12-14T10:00:00.000Z" } } });
  assert.equal(offRun.out.stopped, "CONNECTOR_OFF:web-search");
  assert.equal(offRun.calls.search, 0, "a search switched off is never handed to the finder");
  assert.ok(offRun.calls.stations > 0);
  const judgeOff = await handlerRun({ stored: { judge: { on: false, at: "2026-12-14T10:00:00.000Z" } } });
  assert.equal(judgeOff.out.stopped, "CONNECTOR_OFF:judge");
  assert.deepEqual([judgeOff.calls.judge, judgeOff.calls.search, judgeOff.calls.stations], [0, 0, 0]);
  const startRun = await handlerRun({ stored: {} });
  assert.equal(startRun.out.stopped, "DONE", "no switch written: every connector at its start value");

  // The store reads one item per connector in his own table.
  const asked = [];
  const memoryItems = { "settings|connector#web-search": { pk: { S: "settings" }, sk: { S: "connector#web-search" }, on: { BOOL: false }, at: { S: "2026-12-14T10:00:00.000Z" }, by: { S: "owner" } } };
  class GetItemCommand { constructor(input) { this.input = input; this.name = "GetItemCommand"; } }
  const memDb = { send: async command => { asked.push(command.input); return { Item: memoryItems[`${command.input.Key.pk.S}|${command.input.Key.sk.S}`] }; } };
  const finderStore = L.createFinderStore({ db: memDb, s3: {}, commands: { GetItemCommand }, tables: { ops: "OPS", directory: "DIR" }, buckets: { brain: "B", contacts: "C" }, clock: () => NOW });
  assert.deepEqual(await finderStore.connectors(), { "web-search": { on: false, at: "2026-12-14T10:00:00.000Z" } });
  assert.deepEqual(asked.map(input => input.Key.sk.S).sort(), C.CONNECTOR_NAMES.map(name => `connector#${name}`).sort(), "one read a connector");
  assert.ok(asked.every(input => input.TableName === M.MEMORY_TABLE), "only his own table");
  const brokenStore = L.createFinderStore({ db: { send: async () => { throw new Error("throttled"); } }, s3: {}, commands: { GetItemCommand }, tables: { ops: "OPS", directory: "DIR" }, buckets: { brain: "B", contacts: "C" }, clock: () => NOW });
  await assert.rejects(brokenStore.connectors(), "a failed read is never taken for 'all on'");

  // --- Admin → Sigmund: the Connectors block, its words in every language, and no key on the page.
  const html = fs.readFileSync("ops.html", "utf8");
  for (const id of ["opsSigConnectors", "opsSigConTitle", "opsSigConNote", "opsSigConList"]) assert.match(html, new RegExp(`id="${id}"`), id);
  // Owner 18 Dec, "Tap again does nothing": a switch's answer (a refusal, "Sign in again") shows under the row that
  // was tapped, not in one line at the foot of the list, off the screen.
  assert.doesNotMatch(html, /id="opsSigConStatus"/, "no shared status line under the whole list");
  assert.match(html, /id="opsSigConnectors"[^>]*hidden/, "hidden until the status says what to show");
  const js = fs.readFileSync("assets/ops-sigmund.js", "utf8");
  assert.match(js, /el\("p", "ops-give__status ops-sig__con-status", ""\)/, "each connector row has its own status line");
  assert.doesNotMatch(js, /opsSigConStatus/, "no switch writes to a line at the foot of the list");
  const count = text => js.split(JSON.stringify(text)).length - 1; // how often a line is written, as a key or a value
  const wordsLine = js.match(/const CONNECTOR_WORDS = (\{.*\});/);
  assert.ok(wordsLine, "the page names each connector");
  const connectorWords = Function(`return ${wordsLine[1]}`)();
  assert.deepEqual(Object.keys(connectorWords).sort(), [...C.CONNECTOR_NAMES].sort(), "a name and a line for every connector, and none that isn't listed");
  // Each English line is a key in the it, fr and es word lists too (four times in all). A service's own name
  // (OpenStreetMap, Google Places) stays as it is in every language.
  const brandNames = ["OpenStreetMap", "Google Places"];
  for (const text of [...Object.values(connectorWords).flat().filter(text => !brandNames.includes(text)), "Connectors", "Stays off.", "On from the start", "Allow", "Take back"]) assert.ok(count(text) >= 4, `"${text}" in every language`);
  // The Auth API's refusal for a locked connector comes in English and the page says it in the owner's language.
  assert.match(fs.readFileSync("infrastructure/auth-api/sigmund-tasks.mjs", "utf8"), /reply\(409, \{ error: "This one stays off\." \}\)/);
  assert.equal(count("This one stays off."), 3, "the server's line is in the it, fr and es word lists");
  const stopWhy = Function(`return ${js.match(/const STOP_WHY = (\{.*?\});/)[1]}`)();
  for (const code of ["CONNECTORS_UNREAD", "CONNECTOR_OFF:web", "CONNECTOR_OFF:web-search", "CONNECTOR_OFF:judge", "NO_INBOX_KEY", "INBOX_AUTH", "INBOX_ERROR"]) {
    assert.ok(stopWhy[code], `${code} is told in words`);
    assert.ok(count(stopWhy[code]) >= 4, `${code}'s line in every language`);
  }
  // The inbox's line on Admin: its counts, why it stopped short, and the places by kind of answer, in every language.
  const answerWords = Function(`return ${js.match(/const ANSWER_WORDS = (\{.*?\});/)[1]}`)();
  const I = await import("./infrastructure/auth-api/sigmund-inbox.mjs");
  assert.deepEqual(Object.keys(answerWords).sort(), [...I.ANSWERS].sort(), "a word for every kind of answer the inbox tells apart");
  for (const text of [...Object.values(answerWords), "Inbox: {read} replies read, {suppressed} taken off the mailing list, {flagged} for you.", "Inbox (practice): {read} replies read, {suppressed} to take off the mailing list, {flagged} for you.", "For you: {places}."]) assert.ok(count(text) >= 4, `"${text}" in every language`);
  assert.match(html, /id="opsSigInbox" class="ops-sig__line" hidden/, "the inbox line is hidden until a run has read the inbox");
  assert.match(js, /box\.stopped === "CONNECTOR_OFF:inbox"/, "and stays hidden while the inbox is switched off");
  // While the inbox is off, its card carries Sigmund's ask (finder.md Part 8, point 1).
  const asks = Function(`return ${js.match(/const CONNECTOR_ASK = (\{.*?\});/)[1]}`)();
  assert.deepEqual(Object.keys(asks), ["inbox", "watch", "brand-watch", "aws-audit", "backups", "github-watch", "stripe-read", "art", "outreach-mail", "docs"]);
  // Every connector that starts off (and isn't locked) asks on its card, in every language. The security check's four asks
  // once went into the fetch helper's options by mistake and never showed (fixed with SIGMUND-ART).
  for (const name of C.CONNECTORS.filter(connector => !connector.start && !connector.locked).map(connector => connector.name)) {
    assert.ok(asks[name], `${name} asks on its card`);
    assert.ok(count(asks[name]) >= 4, `${name}'s ask in every language`);
  }
  assert.match(js, /const api = \(path, options = \{\}\) => fetch\(`\$\{API\}\$\{path\}`, \{ credentials: "include", cache: "no-store", \.\.\.options \}\);/, "the fetch helper carries only its options");
  assert.match(asks.inbox, /^May I read the replies to DanzStak's press releases and other releases\?/, "his ask, in the plan's words");
  assert.equal(count(asks.inbox), 4, "the ask in every language");
  assert.equal(count(asks.watch), 4, "the watch's ask in every language");
  assert.equal(count(asks["brand-watch"]), 4, "the lookalike check's ask in every language");
  assert.match(js, /!connector\.on && !connector\.locked && CONNECTOR_ASK\[connector\.name\]/, "shown only while the connector is off");
  assert.match(js, /action: "connector"/, "the page posts the connector action");
  assert.ok(!/apiKey|secret|danzstak\/ai\//i.test(C.CONNECTORS.map(connector => JSON.stringify(connector)).join("")), "a switch holds no key");
  const opsJs = fs.readFileSync("assets/ops.js", "utf8");
  assert.match(opsJs, /connector_\(on\|off\)/, "Admin's log tells the connector lines in words");

  console.log("Sigmund's connectors: checks passed");
})().catch(error => { console.error(error); process.exit(1); });
