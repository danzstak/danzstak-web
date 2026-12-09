"use strict";
// NEWS-ALL (owner 9 Dec 2026: "every member gets a newsletter", "every member receives DanzStak's"). DanzStak News is
// on by default: an automatic join ({ auto: true }) adds a member who was never on DanzStak's list, and never touches
// anyone already there; a member who stopped (Edit profile, or the email's unsubscribe link) stays off. Only DanzStak's
// own list can be joined automatically. In Europe the browser asks first (sign-up line, Mix card) instead.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const F = await import("./infrastructure/auth-api/fan-list.mjs");
  const origin = "https://danzstak.com", official = "99999999-9999-4999-8999-999999999999", artist = "11111111-1111-4111-8111-111111111111";
  const a = "22222222-2222-4222-8222-222222222222", b = "33333333-3333-4333-8333-333333333333";
  let session = null, tokenCount = 0;
  const records = new Map(), tokens = new Map();
  const emails = { [a]: "a@example.test", [b]: "b@example.test" };
  const list = F.createFanList({
    authenticate: async () => session, accountEmail: async userId => emails[userId] || "",
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]),
    target: async ({ member }) => member === "danzstak" ? { artistId: official, act: "DanzStak" } : member === artist ? { artistId: artist, act: "Eroticon" } : null,
    keyOf: async email => "k-" + email, randomToken: () => String(++tokenCount).padStart(32, "0"), countJoin: async () => true,
    sendConfirm: async () => { throw new Error("no confirm email for members"); },
    store: {
      async get(artistId, key) { const r = records.get(artistId + "|" + key); return r ? { ...r } : null; },
      async put(record) { records.set(record.artistId + "|" + record.emailKey, { ...record }); },
      async setStatus(artistId, key, fields) { const id = artistId + "|" + key; records.set(id, { ...records.get(id), ...fields }); },
      async getToken(token) { return tokens.get(token) || null; },
      async putToken(row) { tokens.set(row.token, { ...row }); }, async counts() { return {}; }
    }
  });
  const call = async (method, path, body, query) => { const res = await list({ headers: { origin }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path); return { status: res.statusCode, body: JSON.parse(res.body || "{}") }; };
  const status = id => records.get(`${official}|k-${emails[id]}`)?.status;

  // Never on the list: the automatic join adds them, with their own unsubscribe link.
  session = { userId: a };
  let res = await call("POST", "/fans/join", { member: "danzstak", auto: true, language: "it" });
  assert.equal(res.status, 200); assert.equal(res.body.joined, true); assert.equal(status(a), "yes");
  assert.ok([...tokens.values()].some(row => row.kind === "u" && row.artistId === official), "every email carries an unsubscribe link");
  // They stop from Edit profile: GET says off, and the automatic join never adds them back.
  await call("POST", "/fans/me", { member: "danzstak" });
  assert.equal((await call("GET", "/fans/me", null, { member: "danzstak" })).body.off, true);
  res = await call("POST", "/fans/join", { member: "danzstak", auto: true });
  assert.equal(res.body.joined, false); assert.equal(res.body.off, true); assert.equal(status(a), "off", "an off member stays off");
  // A tap on the switch (not automatic) still turns it back on: that is their own yes.
  res = await call("POST", "/fans/join", { member: "danzstak" });
  assert.equal(res.body.joined, true); assert.equal(status(a), "yes");
  // Unsubscribed by the email's link: off, and the automatic join leaves it off.
  const unsub = [...tokens.values()].find(row => row.kind === "u" && row.artistId === official && row.emailKey === "k-a@example.test");
  await list({ headers: {}, queryStringParameters: {} }, "POST", `/fans/u/${unsub.token}`);
  assert.equal(status(a), "off");
  assert.equal((await call("POST", "/fans/join", { member: "danzstak", auto: true })).body.joined, false);
  assert.equal(status(a), "off");
  // Only DanzStak's own list joins automatically; an artist's list always needs the fan's tap.
  session = { userId: b };
  assert.equal((await call("POST", "/fans/join", { member: artist, auto: true })).status, 400);
  assert.equal(records.get(`${artist}|k-b@example.test`), undefined);
  // Signed out: no automatic join (the signed-out path sends a confirm email and ignores auto).
  session = null;
  assert.equal((await call("POST", "/fans/join", { member: "danzstak", auto: true, email: "" })).status, 400);

  // Browser wiring: Europe asks (sign-up line, ticked; Mix card), elsewhere joins automatically and says how to stop.
  const news = fs.readFileSync("assets/danzstak-news.js", "utf8"), signup = fs.readFileSync("assets/signup-onboarding.js", "utf8");
  for (const code of [news, signup]) assert.match(code, /Europe\\\//, "Europe is decided by the time zone");
  assert.match(news, /auto: true/); assert.match(signup, /name="news" checked/); assert.match(signup, /auto: true/);
  const i18n = fs.readFileSync("assets/i18n-people.js", "utf8");
  for (const words of ["We'll email you DanzStak News every week or two. Untick if you don't want it.", "You get DanzStak news"]) assert.equal(i18n.split(JSON.stringify(words) + ":").length - 1, 3, `${words} in it, fr and es`);
  console.log("DanzStak News for every member: automatic join only for never-listed members, off stays off, artists' lists need a tap, Europe asks");
})().catch(error => { console.error(error); process.exit(1); });
