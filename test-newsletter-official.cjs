"use strict";
// SIGNAL-OFFICIAL, DanzStak News (spec 53 Part 4e; owner 9 Dec 2026: "yes you design the newsletter and code publishes
// it"; 23 Dec: "Sigmund should be doing danzstak publicity"). Checks:
// - without approvedBy "owner" nothing is sent, and Admin says it waits for the owner;
// - a second within 6 days, an outside link, a member count and a missing or too long field are refused;
// - it goes to the official account's own list only, from DanzStak, with each reader's unsubscribe link, and into Mix;
// - every brake still applies: the day's 2,000, a complaint, 5% bounces;
// - Stop on Admin halts a send in progress (at most ten emails later), one waiting for tomorrow and one left halfway;
//   nothing starts it again; only an owner can stop it; one admin-log line each;
// - a web request can't start it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

(async () => {
  const P = await import("./infrastructure/auth-api/official-publicity.mjs");
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const official = "11111111-1111-4111-8111-111111111111", other = "33333333-3333-4333-8333-333333333333", origin = "https://danzstak.com", DAY = 86400000;
  function world(fanCount) {
    const w = { clock: Date.parse("2026-12-24T18:00:00Z"), session: { userId: official }, outbox: [], mix: [], logged: [], attempts: new Map(), jobs: new Map(), waiting: new Map(), fans: new Map(), gate: 0, onSend: null, ids: 0 };
    for (let i = 1; i <= fanCount; i += 1) { const key = i.toString(16).padStart(64, "0"); w.fans.set(key, { emailKey: key, email: `fan${i}@example.test`, status: "yes", language: i % 2 ? "en" : "it", unsubToken: key.slice(32) }); }
    const mine = artistId => assert.equal(artistId, official, "only DanzStak's own list is read");
    const store = {
      async fansPage(artistId, after, limit) { mine(artistId); const keys = [...w.fans.keys()].sort().filter(key => !after || key > after); return { items: keys.slice(0, limit).map(key => ({ ...w.fans.get(key) })), next: keys.length > limit }; },
      async fanCount(artistId) { mine(artistId); return [...w.fans.values()].filter(fan => fan.status === "yes").length; },
      async latest() { const ids = [...w.jobs.keys()].sort(); return ids.length ? { ...w.jobs.get(ids.at(-1)) } : null; },
      async getJob(artistId, id) { return w.jobs.has(id) ? { ...w.jobs.get(id) } : null; },
      async createJob(job, until) { if (w.gate > w.clock) return false; w.gate = until; w.jobs.set(job.id, { ...job, leaseUntil: 0 }); return true; },
      async claim(artistId, id, now) { const job = w.jobs.get(id); if (!job || job.status !== "sending" || job.leaseUntil > now / 1000) return null; job.leaseUntil = now / 1000 + 60; return { ...job }; },
      async progress(artistId, id, fields) { const { keepLease, ...rest } = fields; Object.assign(w.jobs.get(id), rest, { leaseUntil: keepLease ? w.clock / 1000 + 60 : 0 }); },
      async askStop(artistId, id) { const job = w.jobs.get(id); if (!job || !["sending", "waiting"].includes(job.status)) return null; job.stopAsked = "owner"; return { ...job }; },
      async addEvent(artistId, id, field) { w.jobs.get(id)[field] += 1; return { ...w.jobs.get(id) }; },
      async fanOff(artistId, key, why) { Object.assign(w.fans.get(key), { status: "off", offReason: why }); },
      async waiting(job, resumeMs) { w.waiting.set(job.id, { artistId: job.artistId, id: job.id, resumeMs }); },
      async dueWaiting(now) { return [...w.waiting.values()].filter(row => row.resumeMs <= now); },
      async unwait(artistId, id) { w.waiting.delete(id); }, async signoff() { return ""; }, async mixAdd(entry) { w.mix.push(entry); }
    };
    w.letter = N.createNewsletter({
      authenticate: async () => w.session, accountEmail: async () => "", actOf: async () => "Someone else", corsHeaders: () => ({}), allowedOrigins: new Set([origin]),
      unsubscribeLink: token => `https://api.danzstak.com/fans/u/${token}`, newId: ms => `${ms.toString(36).padStart(9, "0")}-${String(++w.ids).padStart(8, "0")}`,
      clock: () => w.clock, sleep: async ms => { w.clock += ms; }, store, imagePrefix: async () => "danzstakprefix", imageLink: (a, n, i) => `https://api.danzstak.com/fans/img/${a}/${n}/${i}`,
      mail: { async send(mail) { w.clock += 5; w.outbox.push(mail); if (w.onSend) await w.onSend(w.outbox.length); } }
    });
    w.publicity = P.createPublicity({
      officialAccount: async () => official, signal: { officialState: async () => null, waiting: async () => [] }, newsletter: w.letter,
      store: { readAttempt: async kind => w.attempts.get(kind) || null, saveAttempt: async (kind, value) => { w.attempts.set(kind, value); }, clearAttempt: async kind => { w.attempts.delete(kind); }, log: async line => { w.logged.push(line); } },
      authenticate: async () => w.session, isOwner: async id => id === official, corsHeaders: () => ({}), allowedOrigins: new Set([origin]), clock: () => w.clock
    });
    w.send = (change = {}, more = { approvedBy: "owner" }) => w.publicity.invoke({ source: "danzstak.newsletter-send", newsletter: { ...news, ...change }, ...more });
    w.admin = body => w.publicity.handle({ requestContext: {}, headers: { origin }, queryStringParameters: body ? {} : { view: "publicity" }, body: body ? JSON.stringify(body) : undefined }, body ? "POST" : "GET", "/ops/sigmund");
    w.view = async () => JSON.parse((await w.admin()).body).newsletter;
    w.job = () => [...w.jobs.values()].at(-1);
    w.sns = (type, id, key, extra = {}) => ({ EventSource: "aws:sns", Sns: { Message: JSON.stringify({ eventType: type, mail: { tags: { DanzStakNewsArtist: [official], DanzStakNewsId: [id], DanzStakNewsFan: [key] } }, ...extra }) } });
    return w;
  }
  const news = { design: "backstage", subject: "New on DanzStak", preview: "Sigmund reads press kits now", message: "Sigmund now reads press kits.\n\nTry it at https://danzstak.com/sigmund.html.", button: { text: "Ask Sigmund", url: "https://danzstak.com/sigmund.html" } };

  // Refused: nothing sent, nothing in Mix.
  let w = world(25);
  for (const more of [{}, { approvedBy: "" }, { approvedBy: "sigmund" }, { approvedBy: true }]) { const answer = await w.send({}, more); assert.equal(answer.refused, true); assert.match(answer.why, /owner hasn't said yes/); }
  assert.equal((await w.view()).attempt.state, "waiting", "Admin: waiting for the owner"); assert.equal((await w.view()).attempt.title, news.subject);
  const refused = async (change, pattern) => { const answer = await w.send(change); assert.equal(answer.refused, true, JSON.stringify(change)); assert.match(answer.why, pattern); };
  for (const field of ["design", "subject", "preview", "message"]) await refused({ [field]: " " }, new RegExp(`${field} is missing`));
  await refused({ button: null }, /button needs/); await refused({ button: { text: "Go", url: "" } }, /button needs/); await refused({ design: "loud" }, /design has to be one of/);
  await refused({ subject: "x".repeat(121) }, /subject to 120/); await refused({ message: "x".repeat(8001) }, /message to 8000/); await refused({ preview: "x".repeat(151) }, /preview to 150/); await refused({ button: { ...news.button, text: "x".repeat(41) } }, /words to 40/);
  await refused({ button: { text: "Go", url: "https://example.com" } }, /button link isn't on/); await refused({ message: "See www.example.com" }, /message has a link/); await refused({ preview: "example.org" }, /preview has a link/); await refused({ subject: "bit.ly/x" }, /subject has a link/);
  await refused({ message: "We are 400 artists strong." }, /number of members or places/); await refused({ subject: "300 clubs added" }, /number of members or places/);
  await refused({ pictures: [{ key: "epk/someoneelse/11111111-1111-4111-8111-111111111111.jpg" }] }, /picture isn't one you uploaded/);
  assert.deepEqual(await w.send({}, { draft: true }), { drafted: true });
  assert.equal(w.outbox.length + w.mix.length + w.jobs.size + w.logged.length, 0, "nothing went out");

  // Sent to DanzStak's own list.
  const sent = await w.send();
  assert.equal(sent.status, "sent"); assert.equal(sent.sentTo, 25); assert.equal(sent.url, `https://danzstak.com/news.html?a=${official}&n=${sent.id}`);
  assert.equal(w.outbox.length, 25); assert.equal(new Set(w.outbox.map(mail => mail.to)).size, 25, "nobody twice");
  assert.ok(w.outbox.every(mail => mail.act === "DanzStak" && mail.tags.artistId === official && mail.text.includes(mail.unsubscribeLink) && /\/fans\/u\/[a-f0-9]{32}$/.test(mail.unsubscribeLink)), "from DanzStak, each with its own unsubscribe link");
  assert.match(w.outbox[1].text, /Annulla l'iscrizione/); assert.ok(w.outbox[0].html.includes("Ask Sigmund"));
  assert.equal(w.mix.length, 1); assert.equal(w.mix[0].id, sent.id, "in Mix");
  assert.deepEqual(w.logged.map(line => [line.action, line.note, line.by]), [["publicity_newsletter", news.subject, "sigmund"]]);
  let view = await w.view(); assert.equal(view.attempt, null); assert.equal(view.last.state, "sent"); assert.equal(view.last.canStop, false); assert.equal(Date.parse(view.nextAt), Date.parse(w.job().createdAt) + 6 * DAY);
  w.clock += 5 * DAY; const second = await w.send(); assert.match(second.why, /less than 6 days ago.*December 30.*San Francisco time/); assert.equal(w.outbox.length, 25);
  view = await w.view(); assert.equal(view.attempt.state, "refused"); assert.equal(view.last.id, sent.id, "the last one still shows");
  w.clock += DAY; assert.equal((await w.send()).status, "sent"); assert.equal(w.outbox.length, 50);
  w = world(5); const [a, b] = await Promise.all([w.send(), w.send()]); assert.equal([a, b].filter(answer => answer.refused).length, 1, "two at once: one goes out"); assert.equal(w.outbox.length, 5);
  assert.match((await world(0).send()).why, /Nobody is on DanzStak News/);

  // The brakes.
  w = world(2100); let out = await w.send();
  for (let i = 0; i < 40 && w.job().status === "sending"; i += 1) await w.letter.events([w.sns("Delivery", out.id, "")]);
  assert.equal(w.outbox.length, N.PER_DAY, "the day's limit"); assert.equal(w.job().status, "waiting"); assert.equal((await w.view()).last.canStop, true);
  // Stopped while it waits for tomorrow: tomorrow nothing goes out.
  let reply = await w.admin({ action: "publicity-stop", id: out.id }); assert.equal(reply.statusCode, 200); assert.equal(JSON.parse(reply.body).newsletter.last.state, "stopped"); assert.equal(JSON.parse(reply.body).newsletter.last.stoppedFor, "owner");
  w.clock += DAY; await w.letter.events([w.sns("Delivery", out.id, "")]); assert.equal(w.outbox.length, N.PER_DAY);
  assert.equal((await w.admin({ action: "publicity-stop", id: out.id })).statusCode, 409, "already stopped");
  for (const [type, extra, field, times] of [["Complaint", {}, "complaints", 1], ["Bounce", { bounce: { bounceType: "Permanent" } }, "bounces", 12]]) {
    w = world(900); out = await w.send(); assert.equal(w.job().status, "sending"); const before = w.outbox.length;
    await w.letter.events([...w.fans.keys()].slice(0, times).map(key => w.sns(type, out.id, key, extra)));
    assert.equal(w.job().status, "stopped", type); assert.equal(w.job().stoppedFor, field); assert.equal(w.outbox.length, before);
  }

  // Stop, pressed while a batch is going out.
  w = world(900); let pressed = null;
  w.onSend = async count => { if (count === 35) pressed = await w.admin({ action: "publicity-stop", id: w.job().id }); };
  out = await w.send();
  assert.equal(pressed.statusCode, 200); assert.equal(JSON.parse(pressed.body).newsletter.last.state, "stopping");
  assert.equal(w.outbox.length, 40, "the ten going out finish, nobody after them"); assert.equal(out.status, "stopped"); assert.equal(w.job().sent, 40); assert.equal(w.job().stoppedFor, "owner");
  await w.letter.events([w.sns("Delivery", out.id, "")]); await w.letter.run(official, out.id); assert.equal(w.outbox.length, 40, "nothing starts it again");
  assert.deepEqual(w.logged.map(line => [line.action, line.by]), [["publicity_newsletter", "sigmund"], ["publicity_stop", official]]);
  // Stopped between batches; and one whose server went away while stopping.
  w = world(900); out = await w.send(); assert.equal(w.job().status, "sending"); let count = w.outbox.length;
  w.session = { userId: other }; assert.equal((await w.admin({ action: "publicity-stop", id: out.id })).statusCode, 403); w.session = null; assert.equal((await w.admin({ action: "publicity-stop", id: out.id })).statusCode, 401); w.session = { userId: official };
  assert.equal(w.job().stopAsked, undefined, "only an owner stops it");
  await w.admin({ action: "publicity-stop", id: out.id }); assert.equal(w.job().status, "stopped"); await w.letter.events([w.sns("Delivery", out.id, "")]); assert.equal(w.outbox.length, count);
  w = world(900); out = await w.send(); w.job().leaseUntil = w.clock / 1000 + 60; await w.admin({ action: "publicity-stop", id: out.id }); assert.equal((await w.view()).last.state, "stopping");
  w.clock += 61000; assert.equal((await w.view()).last.state, "stopped");

  // Never from the web.
  assert.equal(P.isPublicityInvoke({ source: "danzstak.newsletter-send", approvedBy: "owner", newsletter: news }), true);
  assert.equal(P.isPublicityInvoke({ source: "danzstak.newsletter-send", approvedBy: "owner", newsletter: news, requestContext: { http: { method: "POST" } } }), false);
  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /UpdateExpression: "SET stopAsked = :owner", ConditionExpression: "#status IN \(:sending, :waiting\)"/); assert.match(index, /List-Unsubscribe-Post/); assert.match(index, /stopAsked: newsAttr\(item\.stopAsked\)/);
  // Admin's words, in every language, and the Stop button beside a newsletter still going out.
  const card = read("assets/ops-publicity.js"), list = read("assets/ops-campaigns.js");
  const words = Object.fromEntries(["it", "fr", "es"].map(lang => [lang, card.match(new RegExp(`\\n    ${lang}: (\\{.*\\}),?\\n`))[1]]).map(([lang, source]) => [lang, Object.keys(JSON.parse(source))]));
  assert.deepEqual(words.fr, words.it); assert.deepEqual(words.es, words.it);
  for (const [, text] of card.matchAll(/\bt\("([^"]+)"/g)) assert.ok(words.it.includes(text), `translated: ${text}`);
  assert.match(list, /if \(item\.canStop\) stopButton\(row, item\);/); assert.equal((list.match(/"Tap again to stop": /g) || []).length, 3);
  console.log("DanzStak News, sent by Sigmund: ok");
})().catch(error => { console.error(error); process.exit(1); });
