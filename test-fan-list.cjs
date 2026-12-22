"use strict";
// Fan email lists (NEWS part 1; owner 8 Dec 2026: a "Get emails from <act>" button, confirmed by email). Checks:
// - a signed-in member joins in one tap with their account email; the artist can't join their own list;
// - anyone else gets one confirm email and is not on the list until they confirm (double opt-in); a GET of the confirm
//   link changes nothing (link scanners); an expired or used link changes nothing;
// - an address already on the list gets the same answer as a new one and no email;
// - unsubscribe: GET only asks, POST records it; leaving from the page works;
// - the artist sees counts only, never an address;
// - limits: too many signed-out tries answer 429 and send nothing;
// - every route is registered for the deploy and the family has a smoke check.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const F = await import("./infrastructure/auth-api/fan-list.mjs");
  const origin = "https://danzstak.com", artist = "11111111-1111-4111-8111-111111111111", fan = "22222222-2222-4222-8222-222222222222";
  let clock = Date.parse("2026-12-08T10:00:00Z"), session = null, allowed = true, tokenCount = 0;
  const records = new Map(), tokens = new Map(), sent = [], unsubs = [];
  const emails = { [fan]: "fan@example.test", [artist]: "artist@example.test" };
  const list = F.createFanList({
    onUnsubscribe: async (artistId, newsId) => { unsubs.push([artistId, newsId]); },
    authenticate: async () => session,
    accountEmail: async userId => emails[userId] || "",
    corsHeaders: () => ({ "access-control-allow-origin": origin }),
    allowedOrigins: new Set([origin]),
    target: async ({ epk, member }) => epk === "abcdef0123" || member === artist ? { artistId: artist, act: "Eroticon" } : null,
    keyOf: async email => "k-" + email,
    randomToken: () => String(++tokenCount).padStart(32, "0"),
    countJoin: async () => allowed,
    clock: () => clock,
    sendConfirm: async mail => { sent.push(mail); },
    store: {
      async get(artistId, key) { const r = records.get(artistId + "|" + key); return r ? { ...r } : null; },
      async put(record) { records.set(record.artistId + "|" + record.emailKey, { ...record }); },
      async setStatus(artistId, key, fields) { const id = artistId + "|" + key; assert.ok(records.has(id)); records.set(id, { ...records.get(id), ...fields }); },
      async getToken(token) { return tokens.get(token) || null; },
      async putToken(row) { assert.ok(!tokens.has(row.token), "tokens are never reused"); tokens.set(row.token, { ...row }); },
      async counts(artistId, since) {
        const rows = [...records.values()].filter(r => r.artistId === artistId);
        return { fans: rows.filter(r => r.status === "yes").length, thisWeek: rows.filter(r => r.status === "yes" && (r.confirmedAt || "") >= since).length, pending: rows.filter(r => r.status === "pending").length };
      }
    }
  });
  const call = (method, path, body, query) => list({ headers: { origin }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
  const json = response => JSON.parse(response.body);

  // ---- Signed out: one confirm email, not on the list until confirmed.
  let r = await call("POST", "/fans/join", { epk: "abcdef0123", email: " New@Example.test ", language: "it" });
  assert.equal(r.statusCode, 200); assert.deepEqual(json(r), { pending: true, act: "Eroticon" });
  assert.equal(sent.length, 1); assert.equal(sent[0].to, "new@example.test"); assert.equal(sent[0].language, "it");
  const mail = F.confirmEmail("it", "Eroticon", sent[0].token);
  assert.match(mail.subject, /Eroticon/); assert.ok(mail.text.includes(F.confirmLink(sent[0].token)));
  assert.equal(records.get(artist + "|k-new@example.test").status, "pending");
  assert.equal(json(await (session = { userId: artist }, call("GET", "/fans/count"))).fans, 0, "pending isn't on the list");
  session = null;

  // GET of the confirm link only asks; POST confirms.
  const confirmPath = `/fans/confirm/${sent[0].token}`;
  r = await call("GET", confirmPath);
  assert.equal(r.statusCode, 200); assert.match(r.body, /<form method="post"/); assert.match(r.headers["content-type"], /text\/html/);
  assert.equal(records.get(artist + "|k-new@example.test").status, "pending", "a GET changes nothing");
  r = await call("POST", confirmPath);
  assert.equal(records.get(artist + "|k-new@example.test").status, "yes");
  assert.doesNotMatch(r.body, /<form method="post" action="\/fans\/confirm/, "done page has no confirm button");
  // Used link: nothing changes, no error.
  r = await call("POST", confirmPath); assert.equal(r.statusCode, 200);

  // Already on the list: same answer, no email.
  r = await call("POST", "/fans/join", { epk: "abcdef0123", email: "new@example.test" });
  assert.deepEqual(json(r), { pending: true, act: "Eroticon" }); assert.equal(sent.length, 1, "no email to someone already on the list");

  // An expired confirm link changes nothing.
  r = await call("POST", "/fans/join", { member: artist, email: "late@example.test" });
  const lateToken = sent.at(-1).token;
  clock += (F.CONFIRM_HOURS + 1) * 3600000;
  r = await call("POST", `/fans/confirm/${lateToken}`);
  assert.equal(records.get(artist + "|k-late@example.test").status, "pending"); assert.match(r.body, /scaduto|expired/i);
  // A made-up token: the same expired page.
  r = await call("POST", "/fans/confirm/" + "f".repeat(32)); assert.equal(r.statusCode, 200);
  r = await call("POST", "/fans/confirm/not-a-token"); assert.equal(r.statusCode, 200);

  // ---- Bad input and limits.
  assert.equal((await call("POST", "/fans/join", { epk: "abcdef0123", email: "nope" })).statusCode, 400);
  assert.equal((await call("POST", "/fans/join", { epk: "0000000000", email: "a@b.test" })).statusCode, 404);
  allowed = false; const before = sent.length;
  assert.equal((await call("POST", "/fans/join", { epk: "abcdef0123", email: "spam@example.test" })).statusCode, 429);
  assert.equal(sent.length, before, "a refused try sends nothing"); allowed = true;
  assert.equal((await list({ headers: { origin: "https://evil.test" }, body: "{}" }, "POST", "/fans/join")).statusCode, 403);
  // An email that fails to send says try again.
  const failing = F.createFanList({ authenticate: async () => null, accountEmail: async () => "", corsHeaders: () => ({}), allowedOrigins: new Set([origin]), target: async () => ({ artistId: artist, act: "X" }), keyOf: async e => e, randomToken: () => String(++tokenCount).padStart(32, "0"), countJoin: async () => true, store: { get: async () => null, put: async () => {}, putToken: async () => {} }, sendConfirm: async () => { throw Object.assign(new Error("x"), { name: "MessageRejected" }); }, log: () => {} });
  assert.equal((await failing({ headers: { origin }, body: JSON.stringify({ epk: "a", email: "a@b.test" }) }, "POST", "/fans/join")).statusCode, 503);

  // ---- Signed in: one tap, no email; the artist can't join their own list.
  session = { userId: fan };
  r = await call("POST", "/fans/join", { member: artist });
  assert.deepEqual(json(r), { joined: true, act: "Eroticon" });
  assert.equal(records.get(artist + "|k-fan@example.test").status, "yes");
  assert.equal(sent.length, before, "a member gets no confirm email");
  assert.equal(json(await call("GET", "/fans/me", null, { member: artist })).joined, true);
  // Leave from the page.
  r = await call("POST", "/fans/me", { member: artist });
  assert.equal(json(r).joined, false); assert.equal(records.get(artist + "|k-fan@example.test").status, "off");
  assert.equal(json(await call("GET", "/fans/me", null, { epk: "abcdef0123" })).joined, false);
  session = { userId: artist };
  assert.equal((await call("POST", "/fans/join", { epk: "abcdef0123" })).statusCode, 400, "not your own list");
  assert.equal(json(await call("GET", "/fans/me", null, { epk: "abcdef0123" })).own, true);

  // ---- Unsubscribe link: GET asks, POST records it.
  const row = records.get(artist + "|k-new@example.test");
  // A newsletter's link names it (?n=): the form keeps it, and the unsubscribe counts against that newsletter, once.
  r = await call("GET", `/fans/u/${row.unsubToken}`, null, { n: "mf3k2a1-00000001" });
  assert.match(r.body, /<form method="post" action="\/fans\/u\/[0-9a-f]{32}\?n=mf3k2a1-00000001"/); assert.equal(records.get(artist + "|k-new@example.test").status, "yes");
  await call("POST", `/fans/u/${row.unsubToken}`, null, { n: "mf3k2a1-00000001" });
  assert.equal(records.get(artist + "|k-new@example.test").status, "off");
  await call("POST", `/fans/u/${row.unsubToken}`, null, { n: "mf3k2a1-00000001" });
  assert.deepEqual(unsubs, [[artist, "mf3k2a1-00000001"]], "counted once, against that newsletter");
  // A confirm token can't unsubscribe and an unsubscribe token can't confirm.
  r = await call("POST", `/fans/confirm/${row.unsubToken}`); assert.equal(records.get(artist + "|k-new@example.test").status, "off");

  // ---- Counts only, never an address.
  session = { userId: artist };
  r = await call("GET", "/fans/count");
  assert.deepEqual(json(r), { fans: 0, thisWeek: 0, pending: 1 });
  assert.doesNotMatch(r.body, /@/, "no address in the counts");
  session = null; assert.equal((await call("GET", "/fans/count")).statusCode, 401);

  // ---- Pages escape the act's name; the name is one line.
  const page = F.fanPage({ path: "/fans/u/x", view: "ask-off", language: "fr", act: "<b>Bad</b>\nAct" });
  assert.doesNotMatch(page.body, /<b>Bad/); assert.match(page.body, /lang="fr"/);
  assert.equal(F.cleanActName("A\r\nBcc: x"), "A Bcc: x");
  for (const language of ["en", "it", "fr", "es"]) { const m = F.confirmEmail(language, "Act", "a".repeat(32)); assert.ok(m.text.includes("https://api.danzstak.com/fans/confirm/" + "a".repeat(32)), language); }

  // ---- Deploy: every route registered, a smoke check for the family.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  for (const route of ["POST /fans/join", "GET /fans/me", "POST /fans/me", "GET /fans/count", "GET /fans/confirm/{token}", "POST /fans/confirm/{token}", "GET /fans/u/{token}", "POST /fans/u/{token}"]) assert.ok(deploy.includes(`"${route}"`), route);
  assert.match(smoke, /"\/fans\/count"/);
  assert.match(index, /startsWith\("\/fans\/"\)\) \{ const fanResponse = await newsSenders\.handle\(event, method, path\) \|\| await newsletter\.handle\(event, method, path\) \|\| await fanList/);

  // ---- A yes given at a ticket checkout or in SYNC (owner 22 Dec 2026): asking changes nothing, a yes joins once, their own unsubscribe link.
  {
    const member = "44444444-4444-4444-8444-444444444444"; emails[member] = "ticket@example.test";
    const id = artist + "|k-ticket@example.test";
    assert.deepEqual(await list.forMember(artist, member), { act: "Eroticon", joined: false }); assert.ok(!records.has(id));
    assert.deepEqual(await list.forMember(artist, member, { join: true, language: "it-IT,it" }), { act: "Eroticon", joined: true });
    const record = records.get(id); assert.equal(record.status, "yes"); assert.equal(record.language, "it"); assert.equal(tokens.get(record.unsubToken).kind, "u");
    await list.forMember(artist, member, { join: true }); assert.equal(records.get(id).unsubToken, record.unsubToken);
    assert.equal(await list.forMember(artist, artist, { join: true }), null, "never their own list");
  }
  console.log("Fan list checks passed: members join in one tap, everyone else confirms by email first, already-listed addresses learn nothing, scanners can't confirm or unsubscribe, the artist sees counts only, and every route is deployed.");
})().catch(error => { console.error(error); process.exit(1); });
