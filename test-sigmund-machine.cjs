"use strict";
// Sigmund Server, the link and Stop (docs/tasks/88-sigmund-server-link.md), against a small stand-in for the table that keeps its conditions. One code pairs one
// laptop; Stop always wins; "this isn't the band" is lifted only by DanzStak; the list can't be changed; nothing leaves the laptop while it may not.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8").replace(/\r\n/g, "\n");
(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-machine.mjs"), L = await import("./infrastructure/auth-api/lockdown.mjs");
  const BAND = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222", BOSS = "33333333-3333-4333-8333-333333333333";
  let now = Date.parse("2026-12-28T20:00:00Z"), level = 0; const table = require("./apps/sigmund-server/test/stand-in.cjs")(), { rows, db, commands } = table, audits = [], logs = [], quiet = [];
  const site = "https://danzstak.com", service = M.createSigmundMachine({
    store: M.createMachineStore({ db, commands, tableName: "T" }), authenticate: async event => event.who || null, isOwner: async who => who === BOSS, isOpen: who => who === BAND,
    bandName: async () => "Wrecking Hymn", lockdownLevel: async () => level, corsHeaders: () => ({}), allowedOrigin: origin => origin === site, audit: async line => { audits.push(line); }, quiet: async (...what) => { quiet.push(what); }, clock: () => now, log: (...line) => logs.push(line)
  });
  const out = answer => answer && { status: answer.statusCode, ...JSON.parse(answer.body) };
  const phone = async (body, { who = BAND, origin = site } = {}) => out(await service.handle({ who, headers: { origin }, body: body && JSON.stringify(body) }, body ? "POST" : "GET", "/machine"));
  const pair = async body => out(await service.handle({ headers: {}, body: JSON.stringify(body) }, "POST", "/machine/pair"));
  let token = ""; const beat = async (body = {}, key = token) => { now += 1000; return out(await service.handle({ headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ version: "0.1.0", boot: "boot-0001", ...body }) }, "POST", "/machine/beat")); };
  const desk = async (body, { who = BOSS, origin = site } = {}) => out(await service.desk({ who, headers: { origin }, queryStringParameters: body ? {} : { view: "machines" }, body: body && JSON.stringify(body) }, body ? "POST" : "GET", "/ops/sigmund"));
  const kinds = async () => (await phone()).list.map(line => line.kind);

  // Who may see it at all.
  assert.equal((await phone(null, { who: "" })).status, 401); assert.equal((await phone(null, { who: OTHER })).code, "NOT_OPEN"); assert.equal((await phone({ action: "stop" }, { origin: "https://evil.example" })).status, 403);
  assert.equal(await service.handle({ headers: {} }, "GET", "/machines"), null); assert.equal((await phone()).state, "none"); assert.equal((await phone({ action: "delete-list" })).status, 400);

  // One code, ten minutes, one laptop. A second code kills the first. The code is never kept in the open.
  const first = await phone({ action: "code" }), second = await phone({ action: "code" }); assert.match(second.code, /^[A-HJKMNP-TV-Z2-9]{8}$/); assert.ok(![...rows.values()].some(row => JSON.stringify(row).includes(second.code)));
  assert.equal((await pair({ code: first.code })).status, 404); assert.equal((await pair({ code: "AAAA2222" })).status, 404); assert.equal((await pair({ code: { $ne: 1 } })).status, 404);
  now += M.CODE_MS + 1; assert.equal((await pair({ code: second.code })).status, 404, "too old"); const third = await phone({ action: "code" });
  const made = await pair({ code: ` ${third.code.slice(0, 4).toLowerCase()}-${third.code.slice(4)} `, name: "STAGE-LAPTOP <b>", version: "0.1.0" }); assert.deepEqual([made.status, made.band], [200, "Wrecking Hymn"]); token = made.token;
  assert.equal((await pair({ code: third.code })).status, 404, "used once"); assert.ok(![...rows.values()].some(row => JSON.stringify(row).includes(token)), "only a print of the key is kept"); assert.equal((await phone({ action: "code" })).status, 409, "one laptop");
  let seen = await phone(); assert.deepEqual([seen.state, seen.laptop, seen.on], ["offline", "STAGE-LAPTOP b", true]); assert.ok(!JSON.stringify(seen).includes("print"));

  // On. The laptop's word to work is good only from this answer.
  // Never before the band has set him up (test-sigmund-setup.cjs).
  assert.deepEqual([(await beat()).on, (await beat()).work], [true, false]); await M.createMachineStore({ db, commands, tableName: "T" }).put(BAND, M.MACHINE_KEYS.setup, { step: 9, doneAt: "2026-12-28T20:00:00Z" });
  let got = await beat(); assert.deepEqual([got.on, got.work, got.held, got.next, got.band], [true, true, false, M.BEAT_S, "Wrecking Hymn"]); assert.equal((await phone()).state, "on");
  for (const key of ["", "x", `${token}x`, token.replace(/.$/, last => last === "A" ? "B" : "A"), `sgm1.${Buffer.from(OTHER).toString("base64url")}.${"A".repeat(43)}`, `${token}.more`]) assert.equal((await beat({}, key)).status, 401);
  now += M.CHECKING_MS; assert.deepEqual([(await phone()).state, (await phone()).on], ["checking", true], "two calls missed"); now += M.OFFLINE_MS - M.CHECKING_MS; assert.equal((await phone()).state, "offline"); await beat();
  // On, and nothing heard for ten minutes: told, with the moment he was last heard, which is what keeps it to once. A laptop that is stopped may be off.
  const heard = (await phone()).seenAt; await service.look(); assert.equal(quiet.length, 0); now += M.QUIET_MS + 1000; await service.look(); assert.deepEqual(quiet, [[BAND, heard]]); await phone({ action: "stop" }); await service.look(); assert.equal(quiet.length, 1); await phone({ action: "start", rev: (await phone()).rev }); await beat();

  // Stop from the phone: "stopping" until the laptop has heard it. An old Start can't undo it.
  const old = (await phone()).rev; seen = await phone({ action: "stop" }); assert.deepEqual([seen.state, seen.by], ["stopping", "phone"]); got = await beat(); assert.deepEqual([got.on, got.work], [false, false]); assert.equal((await phone()).state, "stopped");
  assert.equal((await phone({ action: "start", rev: old })).status, 409); assert.equal((await beat({ start: old })).problem, "CHANGED"); seen = await phone(); const same = seen.at; now += 5000; assert.equal((await phone({ action: "stop" })).at, same, "a second Stop changes nothing");
  seen = await phone({ action: "start", rev: seen.rev }); assert.equal(seen.on, true); assert.equal((await beat()).work, true);
  // Taken off and installed again (owner, 28 Dec 2026: "No code"): the app sent its Stop and lost its key. Silent and stopped, a code is right there; the old key works until the new laptop links, then never again.
  await beat({ stop: true }); assert.equal((await phone({ action: "code" })).status, 409, "it still answers"); now += M.OFFLINE_MS + 1; const again = await phone({ action: "code" }); assert.equal(again.status, 200); assert.equal((await beat()).status, 200); assert.equal((await pair({ code: again.code })).status, 404, "it came back in between: it stays");
  now += M.OFFLINE_MS + 1; const third2 = await phone({ action: "code" }), gone = token, back = await pair({ code: third2.code, name: "STAGE-LAPTOP" }); assert.equal(back.status, 200); token = back.token; assert.equal((await beat({}, gone)).status, 401); assert.deepEqual([(await beat()).on, (await beat()).work, (await phone()).state], [true, true, "on"], "on, and set up as before");
  // A Stop pressed while a Start is being written wins, whichever lands first.
  await phone({ action: "stop" }); let rev = (await phone()).rev; table.before = () => phone({ action: "stop" }); await phone({ action: "start", rev }); if ((await phone()).on) await phone({ action: "stop" });
  rev = (await phone()).rev; table.before = async () => { await phone({ action: "start", rev }); }; await phone({ action: "stop" }); table.before = null; rev = (await phone()).rev; await phone({ action: "start", rev }); table.before = () => beat({ stop: true }); await phone({ action: "stop" }); assert.equal((await phone()).on, false);
  // Stop on the laptop, kept while there was no internet and told later, beats an "on" from the server.
  await phone({ action: "start", rev: (await phone()).rev }); got = await beat({ stop: true }); assert.deepEqual([got.on, got.work, got.by], [false, false, "laptop"]); assert.deepEqual([(await phone()).state, (await phone()).by], ["stopped", "laptop"]);
  assert.equal((await beat({ start: got.rev })).work, true); const count = (await kinds()).length; assert.equal((await beat({ boot: "boot-0002" })).work, true); assert.deepEqual([(await kinds())[0], (await kinds()).length], ["back", count + 1]); await beat({ boot: "boot-0002" }); assert.equal((await kinds()).length, count + 1);

  await beat({ boot: "boot-0003", how: "hand" }); assert.equal((await kinds())[0], "opened"); await beat({ boot: "boot-0002", how: "windows" }); assert.equal((await kinds())[0], "back");

  // The lockdown switch: Stop works, nothing goes out at 2, and at 3 nobody starts or pairs.
  for (const [method, path] of [["POST", "/machine"], ["POST", "/machine/beat"]]) assert.equal(L.lockdownBlocks(3, method, path), ""); assert.equal(L.lockdownBlocks(3, "POST", "/machines"), "readonly");
  level = 2; got = await beat({ boot: "boot-0002" }); assert.deepEqual([got.on, got.work, got.closed], [true, false, true]); level = 3; seen = await phone({ action: "stop" }); assert.equal(seen.on, false); assert.deepEqual([(await phone({ action: "start", rev: seen.rev })).status, (await pair({ code: "AAAA2222" })).status], [503, 503]); level = 0;
  await phone({ action: "start", rev: (await phone()).rev });

  // "This isn't the band": Admin only, everything stops, neither end can start, and no answer says who said it.
  assert.equal((await desk(null, { who: "" })).status, 401); assert.equal((await desk(null, { who: BAND })).status, 403); assert.equal((await desk({ action: "act-hold", act: BAND }, { origin: "https://evil.example" })).status, 403); assert.equal(await service.desk({ headers: {}, body: '{"action":"page-on"}' }, "POST", "/ops/sigmund"), null);
  assert.equal((await desk({ action: "act-hold", act: OTHER })).status, 404); assert.equal(await service.stopped(BAND), false); let acts = (await desk({ action: "act-hold", act: BAND })).acts; assert.deepEqual(acts.map(act => [act.band, act.state]), [["Wrecking Hymn", "held"]]); assert.equal(await service.stopped(BAND), true);
  got = await beat({ boot: "boot-0002" }); assert.deepEqual([got.on, got.work, got.held, got.by], [false, false, true, "himself"]); seen = await phone(); assert.deepEqual([seen.state, seen.on], ["held", false]); assert.ok(!JSON.stringify([seen, got]).includes(BOSS));
  assert.equal((await phone({ action: "start", rev: seen.rev })).status, 423); assert.equal((await beat({ start: got.rev })).problem, "HELD"); assert.equal((await phone({ action: "act-lift" })).status, 400); await phone({ action: "stop" });
  // Taking the laptop off and pairing again is no way around it.
  await phone({ action: "remove" }); assert.equal((await beat()).status, 401); assert.equal((await phone()).state, "held"); assert.equal((await phone({ action: "code" })).status, 409); assert.equal((await desk()).acts[0].state, "held");
  await desk({ action: "act-lift", act: BAND }); assert.deepEqual(audits.map(line => [line.action, line.by, line.act]), [["act_hold", BOSS, BAND], ["act_lift", BOSS, BAND]]); assert.equal((await phone()).state, "none");
  const fresh = await phone({ action: "code" }); token = (await pair({ code: fresh.code, name: "Two" })).token; assert.equal((await beat()).work, true); await desk({ action: "act-hold", act: BAND }); await desk({ action: "act-lift", act: BAND });
  got = await beat(); assert.deepEqual([got.held, got.on, got.work], [false, true, true], "lifted, he goes on where he was"); await desk({ action: "act-hold", act: BAND }); await phone({ action: "stop" }); await desk({ action: "act-lift", act: BAND }); got = await beat(); assert.equal(got.on, false, "a Stop pressed meanwhile stays");
  // A hold on an act with no laptop on still stops the rest of his work for it.
  assert.equal(await service.hold(BAND), true); assert.equal(await service.hold(BAND), false); await service.lift(BAND);

  // The list only grows, and says what happened, never who.
  const list = (await phone()).list; assert.ok(["paired", "stop_phone", "stop_laptop", "start_phone", "start_laptop", "back", "held", "lifted", "removed"].every(kind => list.some(line => line.kind === kind)), JSON.stringify(list.map(line => line.kind))); assert.ok(list.every((line, n) => Object.keys(line).join() === "at,kind" && (!n || list[n - 1].at >= line.at)));
  assert.doesNotMatch(read("infrastructure/auth-api/sigmund-machine.mjs"), /store\.(?:take|put|swap)\([^)]*DID/); assert.deepEqual(logs, []);
  assert.ok([...rows.values()].every(row => row.userId.S !== M.CODES), "no code left behind");

  // Wired in: before the /sigmund catch-all, on the Page too, erased with the account, and the page may be signed in to.
  const index = read("infrastructure/auth-api/index.mjs"); assert.ok(index.indexOf("sigmundMachine.handle(event") < index.indexOf("await sigmundHandler()(event)")); assert.match(index, /isOpen: userId => isHouseAccount\(userId\)/); assert.match(index, /path === "\/sigmund-server\.html"\) return path/); assert.match(index, /actHeld: userId => sigmundMachine\.stopped/);
  assert.match(read("infrastructure/auth-api/house-page.mjs"), /if \(await actHeld\(userId\)\) return problem\("held"\)/); assert.match(read("infrastructure/auth-api/account-eraser.mjs"), /S\(ACTS\), tourId: S\(m\.userId\)/);
  console.log("PASS Sigmund's laptop link: one code for one laptop, Stop always wins, this isn't the band is DanzStak's to lift, and a list that only grows");
})().catch(error => { console.error(error); process.exitCode = 1; });
