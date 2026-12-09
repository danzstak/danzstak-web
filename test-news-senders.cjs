"use strict";
// NEWS part 3: labels, managers and agencies the artist adds by @username. Checks:
// - only an artist (with an EPK) adds, by a real @username, never themselves or a paused account;
// - a sender works for at most 3 artists (more is paid and not open), an artist has at most 5 senders;
// - an added account writes to the artist's list in the artist's name; the artist sees who sent it;
// - nobody else can (403), a removed account stops at once, a paused artist's list is off;
// - the sender's test goes to the sender's own email; either side can end it;
// - routes are in the deploy list, the smoke check and the paused-account list.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/news-senders.mjs");
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const R = await import("./infrastructure/auth-api/account-restriction.mjs");
  const origin = "https://danzstak.com";
  const id = n => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;
  const artist = id(1), label = id(2), stranger = id(3);
  const members = new Map([["label", { userId: label, name: "Sleeping Dragon Records", handle: "label" }], ["artist", { userId: artist, name: "Eroticon", handle: "artist" }], ["stranger", { userId: stranger, name: "Stranger", handle: "stranger" }]]);
  for (let n = 10; n < 20; n += 1) members.set(`act${n}`, { userId: id(n), name: `Act ${n}`, handle: `act${n}` });
  const pausedIds = new Set();
  const pairs = new Map(); // artistId -> Map(senderId -> row)
  const store = {
    async senders(artistId) { return [...(pairs.get(artistId) || new Map()).values()].map(row => row.sender); },
    async sendsFor(senderId) { return [...pairs.entries()].filter(([, map]) => map.has(senderId)).map(([artistId, map]) => ({ artistId, act: map.get(senderId).act, addedAt: "x" })); },
    async add({ artistId, act, sender, at }) { const map = pairs.get(artistId) || new Map(); if (map.has(sender.userId)) return false; map.set(sender.userId, { act, sender: { ...sender, addedAt: at } }); pairs.set(artistId, map); return true; },
    async remove(artistId, senderId) { pairs.get(artistId)?.delete(senderId); },
    async allowed(senderId, artistId) { return Boolean(pairs.get(artistId)?.has(senderId)); }
  };
  let session = { userId: artist };
  const senders = S.createNewsSenders({
    authenticate: async () => session,
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]),
    findMember: async handle => members.get(handle.toLowerCase()) || null,
    actOf: async userId => [...members.values()].find(m => m.userId === userId)?.name || "",
    paused: async userId => pausedIds.has(userId),
    store
  });
  const call = (method, body, from = origin) => senders.handle({ headers: { origin: from }, body: body ? JSON.stringify(body) : undefined }, method, "/fans/senders");
  const json = response => JSON.parse(response.body);

  assert.equal(await senders.handle({ headers: {} }, "GET", "/fans/other"), null, "other paths aren't answered");
  session = null;
  assert.equal((await call("GET")).statusCode, 401, "signed out");
  session = { userId: artist };
  assert.equal((await call("POST", { add: "label" }, "https://evil.test")).statusCode, 403, "other sites can't post");
  assert.equal((await call("POST", { add: "a b" })).statusCode, 400, "a bad @username");
  assert.equal((await call("POST", { add: "@nobody" })).statusCode, 404, "an unknown @username");
  assert.equal((await call("POST", { add: "@artist" })).statusCode, 400, "not yourself");
  pausedIds.add(label);
  assert.equal((await call("POST", { add: "label" })).statusCode, 409, "a paused account can't be added");
  pausedIds.delete(label);
  session = { userId: stranger };
  // No EPK needed (owner 9 Dec: "Should not have to create an EPK to make a newsletter").
  const noEpk = json(await call("POST", { add: "label" }));
  assert.equal(noEpk.artist, true, "a member without an EPK has a list too");
  assert.equal(noEpk.senders.length, 1, "and can add a sender");
  assert.equal(json(await call("POST", { remove: label })).senders.length, 0);
  session = { userId: artist };
  let added = json(await call("POST", { add: "@Label" }));
  assert.equal(added.senders.length, 1);
  assert.deepEqual(Object.keys(added.senders[0]).sort(), ["addedAt", "handle", "name", "userId"], "the artist sees name and @username only");
  assert.equal(added.artist, true);
  assert.equal(json(await call("POST", { add: "label" })).senders.length, 1, "adding twice keeps one");

  // A sender works for at most 3 artists.
  for (const n of [10, 11]) { session = { userId: id(n) }; assert.equal((await call("POST", { add: "label" })).statusCode, 200); }
  session = { userId: id(12) };
  const fourth = await call("POST", { add: "label" });
  assert.equal(fourth.statusCode, 409, "a fourth artist can't add the same sender yet");
  assert.match(json(fourth).error, /3 artists/);
  session = { userId: label };
  const view = json(await call("GET"));
  assert.equal(view.sendsFor.length, 3, "the sender sees the artists it sends for");
  assert.equal(view.artist, true, "everyone has a list of their own");
  // An artist has at most 5 senders.
  session = { userId: id(13) };
  for (let n = 14; n < 19; n += 1) assert.equal((await call("POST", { add: `act${n}` })).statusCode, 200);
  assert.equal((await call("POST", { add: "act19" })).statusCode, 409, "a sixth sender");

  // Sending for the artist.
  const fans = 4, jobs = new Map(), outbox = [];
  let gate = 0, clock = Date.parse("2026-12-08T10:00:00Z");
  const letter = N.createNewsletter({
    authenticate: async () => session,
    accountEmail: async userId => userId === label ? "label@example.test" : "artist@example.test",
    actOf: async userId => (userId === artist ? "Eroticon" : "Other"),
    nameOf: async userId => (userId === label ? "Sleeping Dragon Records" : ""),
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]),
    unsubscribeLink: token => `https://api.danzstak.com/fans/u/${token || "0".repeat(32)}`,
    newId: ms => `${ms.toString(36).padStart(9, "0")}-00000001`,
    canSendFor: (senderId, artistId) => store.allowed(senderId, artistId),
    paused: async userId => pausedIds.has(userId),
    clock: () => clock, sleep: async () => {},
    store: {
      async fansPage(artistId) { return { items: Array.from({ length: fans }, (_, k) => ({ emailKey: String(k + 1).padStart(64, "0"), email: `fan${k}@example.test`, status: "yes", language: "en", unsubToken: "a".repeat(32), artistId })), next: false }; },
      async fanCount() { return fans; },
      async latest(artistId) { return [...jobs.values()].filter(job => job.artistId === artistId).pop() || null; },
      async getJob(artistId, jobId) { return jobs.has(jobId) ? { ...jobs.get(jobId) } : null; },
      async createJob(job, until) { if (gate > clock) return false; gate = until; jobs.set(job.id, { ...job }); return true; },
      async claim(artistId, jobId) { return { ...jobs.get(jobId) }; },
      async progress(artistId, jobId, fields) { const { keepLease, ...rest } = fields; Object.assign(jobs.get(jobId), rest); },
      async addEvent() {}, async fanOff() {}, async waiting() {}, async dueWaiting() { return []; }, async unwait() {},
      async countTest() { return true; }
    },
    mail: { async send(mail) { outbox.push(mail); } }
  });
  const news = (method, path, body, query) => letter.handle({ headers: { origin }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
  session = { userId: stranger };
  assert.equal((await news("GET", "/fans/newsletter", null, { for: artist })).statusCode, 403, "someone the artist didn't add");
  assert.equal((await news("POST", "/fans/newsletter", { for: artist, subject: "Hi", text: "News", fans })).statusCode, 403);
  session = { userId: label };
  const status = json(await news("GET", "/fans/newsletter", null, { for: artist }));
  assert.equal(status.fans, fans, "the sender sees the count");
  assert.equal(status.act, "Eroticon", "and whose list it is");
  assert.equal((await news("POST", "/fans/newsletter/test", { for: artist, subject: "Hi", text: "News" })).statusCode, 200);
  assert.equal(outbox.pop().to, "label@example.test", "the sender's test goes to the sender");
  pausedIds.add(artist);
  assert.equal((await news("POST", "/fans/newsletter", { for: artist, subject: "Hi", text: "News", fans })).statusCode, 409, "a paused artist's list is off");
  pausedIds.delete(artist);
  const sent = json(await news("POST", "/fans/newsletter", { for: artist, subject: "New record", text: "Out Friday.", fans }));
  assert.equal(sent.last.sent, fans);
  assert.equal(outbox.length, fans, "every fan once");
  assert.ok(outbox.every(mail => mail.act === "Eroticon" && mail.tags.artistId === artist), "in the artist's name, to the artist's list");
  session = { userId: artist };
  const seen = json(await news("GET", "/fans/newsletter"));
  assert.equal(seen.last.byName, "Sleeping Dragon Records", "the artist sees who sent it");
  assert.equal(seen.act, undefined);
  assert.equal(N.publicNews({ artistId: artist, by: artist, byName: "x" }).byName, "", "the artist's own send names nobody");

  // Either side ends it, and the next call is refused at once.
  session = { userId: artist };
  assert.equal(json(await call("POST", { remove: label })).senders.length, 0);
  session = { userId: label };
  assert.equal((await news("GET", "/fans/newsletter", null, { for: artist })).statusCode, 403, "removed: refused at once");
  assert.equal(json(await call("POST", { leave: id(10) })).sendsFor.length, 1, "the sender leaves an artist");

  // Wiring.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  for (const route of ["GET /fans/senders", "POST /fans/senders"]) assert.ok(deploy.includes(`"${route}"`), route);
  assert.ok(smoke.includes('"/fans/senders"'), "smoke check");
  assert.ok(R.blockedWhenPaused("POST", "/fans/senders"), "paused accounts can't add");
  assert.ok(/newsSenders\.handle\(event, method, path\)/.test(index), "routed");
  assert.ok(/canSendFor: \(senderId, artistId\) => newsSenderStore\.allowed/.test(index), "newsletter checks the pair");
  console.log("PASS news senders: add by @username, limits, send for the artist, remove, wiring");
})().catch(error => { console.error(error); process.exit(1); });
