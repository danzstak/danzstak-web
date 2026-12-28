"use strict";
// Files from the band's phone to its own laptop (sigmund-files.mjs; owner 28 Dec 2026: "With uploads open", "To send files to the server"): only what he takes, only while the link may
// work, fetched once and then gone from DanzStak, and nobody else's.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const F = await import("./infrastructure/auth-api/sigmund-files.mjs"), M = await import("./infrastructure/auth-api/sigmund-machine.mjs"), BAND = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
  const { db, commands } = require("./apps/sigmund-server/test/stand-in.cjs")(), store = M.createMachineStore({ db, commands, tableName: "T" }), shelf = new Map(); let now = Date.parse("2026-12-28T20:00:00Z"), level = 0, n = 0;
  const files = F.createSigmundFiles({ store, keyOf: async (who, id) => `users/${who.slice(0, 4)}/laptop/sigmund/${id}`, signPut: key => `put:${key}`, signGet: key => `get:${key}`, head: async key => shelf.has(key) ? { size: shelf.get(key) } : null, drop: async key => { shelf.delete(key); }, randomId: () => String(n += 1).padStart(32, "a"), clock: () => now });
  const service = M.createSigmundMachine({ store, files, authenticate: async event => event.who, isOwner: async () => false, isOpen: () => true, bandName: async () => "B", lockdownLevel: async () => level, corsHeaders: () => ({}), allowedOrigin: () => true, clock: () => now });
  const out = got => ({ status: got.statusCode, ...JSON.parse(got.body) }), phone = async (body, who = BAND) => out(await service.handle({ who, headers: {}, body: body && JSON.stringify(body) }, body ? "POST" : "GET", "/machine")), open = (name, size = 5) => phone({ action: "file", do: "open", name, size });
  assert.equal((await open("a.mp4")).code, "NONE", "no laptop, no files"); const { token } = out(await service.handle({ headers: {}, body: JSON.stringify({ code: (await phone({ action: "code" })).code, name: "L" }) }, "POST", "/machine/pair"));
  const beat = async (more = {}) => out(await service.handle({ headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ version: "0.4.0", boot: "boot-0001", ...more }) }, "POST", "/machine/beat"));
  await store.put(BAND, M.MACHINE_KEYS.setup, { step: 9, doneAt: "2026-12-28T20:00:00Z" }); await beat({ version: "0.3.0" }); assert.equal((await open("a.mp4")).code, "APP", "an app that can't fetch"); assert.equal((await phone()).takes, false); await beat(); assert.equal((await phone()).takes, true);

  for (const [name, code] of [["song.WAV", "MUSIC"], ["song.m4a", "MUSIC"], ["run.exe", "KIND"], ["a.jpg.lnk", "KIND"], ["a.docm", "KIND"], ["plain", "KIND"]]) assert.deepEqual([(await open(name)).status, (await open(name)).code], [415, code], name);
  assert.equal((await open("a.mp4", F.FILE_MOST + 1)).code, "BIG"); for (const size of [0, -1, "x", 1.5, null]) assert.equal((await open("a.mp4", size)).code, "BAD"); assert.equal(F.cleanFile("..\\..\\C:/St<art>up/\u0007a.jpg"), "C St art up a.jpg"); assert.ok(F.cleanFile(`${"x".repeat(400)}.mp4`).endsWith(".mp4"));

  // Sent, fetched, gone.
  const one = await open("tour clip.mp4"), key = one.url.slice(4); assert.equal(one.status, 200); assert.equal((await beat()).files, undefined, "not before it is all there"); shelf.set(key, 5); assert.equal((await phone({ action: "file", do: "sent", id: one.id }, OTHER)).status, 409, "nobody else's"); assert.equal((await phone({ action: "file", do: "sent", id: one.id })).status, 200);
  assert.deepEqual((await phone()).files, [{ id: one.id, name: "tour clip.mp4" }]); assert.deepEqual((await beat()).files, [{ id: one.id, name: "tour clip.mp4", size: 5, url: `get:${key}` }]);
  await phone({ action: "stop" }); assert.equal((await beat()).files, undefined, "Stop stops files too"); await phone({ action: "start", rev: (await phone()).rev }); level = 2; assert.equal((await beat()).files, undefined); assert.equal((await open("b.pdf")).code, "LOCKDOWN"); level = 0;
  await beat({ got: ["x", null, { a: 1 }] }); assert.ok(shelf.has(key)); assert.equal((await beat({ got: [one.id] })).files, undefined); assert.equal(shelf.size, 0, "DanzStak keeps nothing"); assert.deepEqual((await phone()).files, []); await beat({ got: [one.id] }); assert.equal((await phone()).list.filter(row => row.kind === "file").length, 1);

  // Half a file is thrown out. One nobody fetches goes after seven days, one never finished after a day. Twenty at most.
  const half = await open("c.zip", 9); shelf.set(half.url.slice(4), 4); assert.equal((await phone({ action: "file", do: "sent", id: half.id })).code, "HALF"); assert.equal(shelf.size, 0);
  const kept = await open("d.pdf"); shelf.set(kept.url.slice(4), 5); await phone({ action: "file", do: "sent", id: kept.id }); await open("e.pdf"); now += F.HALF_MS + 1; await service.look(); assert.equal((await store.list(BAND, F.FILES)).length, 1); now += F.KEEP_MS; await service.look(); assert.deepEqual([(await store.list(BAND, F.FILES)).length, shelf.size], [0, 0]);
  await beat(); for (let i = 0; i < F.FILES_MOST; i += 1) assert.equal((await open(`${i}.jpg`)).status, 200); assert.equal((await open("more.jpg")).code, "MANY");
  // The laptop takes the same kinds as the server, no more.
  const rust = fs.readFileSync("apps/sigmund-server/link/src/lib.rs", "utf8"), kinds = [...rust.match(/const KINDS: \[&str; \d+\] = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map(found => found[1]), mine = fs.readFileSync("infrastructure/auth-api/sigmund-files.mjs", "utf8").match(/KINDS = new Set\("([^"]+)"/)[1].split(" "); assert.deepEqual([...kinds, "zip"].sort(), mine.sort());
  // The privacy page says how long a file waits, as the code keeps it.
  const policy = fs.readFileSync("privacy.html", "utf8"); assert.ok(policy.includes('<h3 id="sigmund-server">')); assert.ok(policy.includes(`or after ${F.KEEP_MS / 86400000} days if the laptop never fetches it`));
  console.log("PASS files to the laptop: taken by kind, fetched once, then gone from DanzStak");
})().catch(error => { console.error(error); process.exit(1); });
