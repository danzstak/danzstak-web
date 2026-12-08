"use strict";
// Newsletters (NEWS part 2). Checks:
// - only fans who said yes get it, each once, with their own unsubscribe link and the footer in their language;
// - a subject and a message are needed; a test goes only to the artist, at most 5 a day;
// - one newsletter a day; a list that changed since the screen counted it is not sent;
// - batches: at most 2,000 a day per artist, the rest carries on the next day, nobody twice;
// - a busy mail service stops the batch and the send carries on later from the same place;
// - the brake: a complaint (per 1,000 sent) or 5% bounces stops it; those addresses leave the list;
// - the artist sees counts only; signed out is 401; other sites can't post;
// - routes are in the deploy list, the smoke check and the paused-account list.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const R = await import("./infrastructure/auth-api/account-restriction.mjs");
  const origin = "https://danzstak.com", artist = "11111111-1111-4111-8111-111111111111";
  let clock = Date.parse("2026-12-08T10:00:00Z"), session = { userId: artist }, busyAfter = Infinity, idCount = 0;
  const fans = new Map(), jobs = new Map(), waiting = new Map(), outbox = [], tests = new Map();
  let gateUntil = 0;
  const addFans = (count, status = "yes", language = "en") => {
    for (let i = 0; i < count; i += 1) {
      const key = (fans.size + 1).toString(16).padStart(64, "0");
      fans.set(key, { emailKey: key, email: `fan${fans.size + 1}@example.test`, status, language, unsubToken: key.slice(32) });
    }
  };
  const store = {
    async fansPage(artistId, afterKey, limit) {
      const keys = [...fans.keys()].sort().filter(key => !afterKey || key > afterKey);
      return { items: keys.slice(0, limit).map(key => ({ ...fans.get(key) })), next: keys.length > limit };
    },
    async fanCount() { return [...fans.values()].filter(fan => fan.status === "yes").length; },
    async latest() { const ids = [...jobs.keys()].sort(); return ids.length ? { ...jobs.get(ids[ids.length - 1]) } : null; },
    async getJob(artistId, id) { return jobs.has(id) ? { ...jobs.get(id) } : null; },
    async createJob(job, until) { if (gateUntil > clock) return false; gateUntil = until; jobs.set(job.id, { ...job, leaseUntil: 0 }); return true; },
    async claim(artistId, id, now) { const job = jobs.get(id); if (!job || job.status !== "sending" || job.leaseUntil > now / 1000) return null; job.leaseUntil = now / 1000 + 60; return { ...job }; },
    async progress(artistId, id, fields) { const { keepLease, ...rest } = fields; Object.assign(jobs.get(id), rest, { leaseUntil: keepLease ? clock / 1000 + 60 : 0 }); },
    async addEvent(artistId, id, field) { jobs.get(id)[field] += 1; return { ...jobs.get(id) }; },
    async fanOff(artistId, key, why) { if (fans.has(key)) Object.assign(fans.get(key), { status: "off", offReason: why }); },
    async waiting(job, resumeMs) { waiting.set(job.id, { artistId: job.artistId, id: job.id, resumeMs }); },
    async dueWaiting(now) { return [...waiting.values()].filter(row => row.resumeMs <= now); },
    async unwait(artistId, id) { waiting.delete(id); },
    async countTest(artistId, day) { const n = (tests.get(day) || 0) + 1; if (n > N.TESTS_PER_DAY) return false; tests.set(day, n); return true; }
  };
  const letter = N.createNewsletter({
    authenticate: async () => session,
    accountEmail: async () => "artist@example.test",
    actOf: async () => "Eroticon",
    corsHeaders: () => ({ "access-control-allow-origin": origin }),
    allowedOrigins: new Set([origin]),
    unsubscribeLink: token => `https://api.danzstak.com/fans/u/${token || "0".repeat(32)}`,
    newId: ms => `${ms.toString(36).padStart(9, "0")}-${String(++idCount).padStart(8, "0")}`,
    clock: () => clock,
    sleep: async ms => { clock += ms; },
    store,
    mail: { async send(mail) { if (outbox.length >= busyAfter) throw Object.assign(new Error("busy"), { name: "TooManyRequestsException" }); clock += 5; outbox.push(mail); } }
  });
  const call = (method, path, body, from = origin) => letter.handle({ headers: { origin: from }, body: body ? JSON.stringify(body) : undefined }, method, path);
  const json = response => JSON.parse(response.body);
  const snsEvent = (type, job, fanKey, extra = {}) => ({ EventSource: "aws:sns", Sns: { Message: JSON.stringify({ eventType: type, mail: { tags: { DanzStakNewsArtist: [artist], DanzStakNewsId: [job], DanzStakNewsFan: [fanKey] } }, ...extra }) } });

  // ---- Words and the footer.
  assert.equal(N.cleanSubject("  Hi\r\n there \u0007 "), "Hi there");
  assert.equal(N.cleanSubject("x".repeat(300)).length, N.SUBJECT_MAX);
  for (const language of ["en", "it", "fr", "es"]) {
    const mail = N.newsletterMail({ act: "Eroticon", subject: "S", text: "Body", language, unsubscribeLink: "https://u" });
    assert.ok(mail.text.startsWith("Body\n\n--\n"), language);
    assert.ok(mail.text.includes("Eroticon") && mail.text.endsWith("https://u"), language);
  }
  assert.match(N.newsletterMail({ act: "A", subject: "S", text: "B", language: "it", unsubscribeLink: "x", test: true }).text, /^Questa è una prova/);
  assert.equal(N.braked({ sent: 500, complained: 1 }), "complaints");
  assert.equal(N.braked({ sent: 2000, complained: 1 }), "");
  assert.equal(N.braked({ sent: 19, bounced: 5 }), "");
  assert.equal(N.braked({ sent: 100, bounced: 5 }), "bounces");
  assert.equal(N.braked({ sent: 100, bounced: 4 }), "");

  // ---- Who may use it.
  assert.equal((await call("POST", "/fans/newsletter", { subject: "S", text: "T" }, "https://evil.test")).statusCode, 403);
  session = null; assert.equal((await call("GET", "/fans/newsletter")).statusCode, 401); session = { userId: artist };
  assert.equal(await letter.handle({ headers: { origin } }, "GET", "/fans/count"), null, "other /fans/ paths are not the newsletter's");
  assert.equal((await call("POST", "/fans/newsletter", { subject: "", text: "T" })).statusCode, 400);
  assert.equal((await call("POST", "/fans/newsletter", { subject: "S", text: " " })).statusCode, 400);
  assert.equal((await call("POST", "/fans/newsletter", { subject: "S", text: "x".repeat(N.TEXT_MAX + 1) })).statusCode, 400);
  let r = await call("POST", "/fans/newsletter", { subject: "S", text: "T" });
  assert.equal(r.statusCode, 409, "nobody on the list yet");

  // ---- A test goes only to the artist; 5 a day.
  r = await call("POST", "/fans/newsletter/test", { subject: "New record", text: "Out Friday.", language: "fr" });
  assert.equal(r.statusCode, 200);
  assert.equal(outbox.length, 1); assert.equal(outbox[0].to, "artist@example.test"); assert.match(outbox[0].text, /^Ceci est un test/); assert.equal(outbox[0].tags.newsId, "test");
  for (let i = 1; i < N.TESTS_PER_DAY; i += 1) assert.equal((await call("POST", "/fans/newsletter/test", { subject: "S", text: "T" })).statusCode, 200);
  assert.equal((await call("POST", "/fans/newsletter/test", { subject: "S", text: "T" })).statusCode, 429);
  outbox.length = 0;

  // ---- A small list: only yes fans, each once, own link, own language.
  addFans(3, "yes", "it"); addFans(2, "pending"); addFans(1, "off"); addFans(2, "yes", "es");
  r = await call("GET", "/fans/newsletter");
  assert.equal(json(r).fans, 5); assert.equal(json(r).last, null);
  assert.equal((await call("POST", "/fans/newsletter", { subject: "S", text: "T", fans: 7 })).statusCode, 409, "list changed since the screen counted it");
  r = await call("POST", "/fans/newsletter", { subject: "New record", text: "Out Friday.", fans: 5 });
  assert.equal(r.statusCode, 200);
  let last = json(r).last;
  assert.equal(last.status, "sent"); assert.equal(last.sent, 5); assert.equal(last.total, 5);
  assert.equal(outbox.length, 5);
  assert.equal(new Set(outbox.map(mail => mail.to)).size, 5);
  for (const mail of outbox) {
    const fan = [...fans.values()].find(row => row.email === mail.to);
    assert.equal(fan.status, "yes");
    assert.ok(mail.unsubscribeLink.endsWith(fan.unsubToken) && mail.text.endsWith(fan.unsubToken));
    assert.match(mail.text, fan.language === "it" ? /Annulla l'iscrizione/ : /Darse de baja/);
    assert.equal(mail.tags.fanKey, fan.emailKey); assert.equal(mail.act, "Eroticon");
  }
  assert.ok(!JSON.stringify(json(r)).includes("@"), "the artist never sees an address");

  // ---- One a day.
  assert.equal((await call("POST", "/fans/newsletter", { subject: "Again", text: "T" })).statusCode, 429);
  assert.ok(json(await call("GET", "/fans/newsletter")).nextAt);

  // ---- The brake: a complaint stops it, and that fan leaves the list.
  fans.clear(); outbox.length = 0; clock += 25 * 3600000;
  addFans(150);
  busyAfter = 40;
  r = await call("POST", "/fans/newsletter", { subject: "Tour", text: "Dates." });
  last = json(r).last;
  assert.equal(last.status, "sending", "a busy mail service stops the batch"); assert.equal(last.sent, 40);
  const complainer = [...fans.keys()].sort()[3];
  await letter.events([snsEvent("complaint", last.id, complainer)]);
  assert.equal(fans.get(complainer).status, "off");
  busyAfter = Infinity;
  last = json(await call("GET", "/fans/newsletter")).last;
  assert.equal(last.status, "stopped"); assert.equal(last.stoppedFor, "complaints"); assert.equal(last.complained, 1);
  assert.equal(outbox.length, 40, "nothing more after the brake");

  // ---- Busy, then carry on from the same place; nobody twice.
  fans.clear(); outbox.length = 0; clock += 25 * 3600000;
  addFans(250);
  busyAfter = 120;
  last = json(await call("POST", "/fans/newsletter", { subject: "Busy", text: "T" })).last;
  assert.equal(last.sent, 120); assert.equal(last.status, "sending");
  busyAfter = Infinity;
  // A delivery event carries it on.
  await letter.events([snsEvent("delivery", last.id, [...fans.keys()][0])]);
  last = json(await call("GET", "/fans/newsletter")).last;
  assert.equal(last.status, "sent"); assert.equal(last.sent, 250);
  assert.equal(outbox.length, 250); assert.equal(new Set(outbox.map(mail => mail.to)).size, 250, "nobody twice");

  // ---- A bounce takes that address off the list; 5% bounces stop the send.
  fans.clear(); outbox.length = 0; clock += 25 * 3600000;
  addFans(400);
  busyAfter = 100;
  last = json(await call("POST", "/fans/newsletter", { subject: "Bounce", text: "T" })).last;
  const keys = [...fans.keys()].sort();
  await letter.events([snsEvent("bounce", last.id, keys[0], { bounce: { bounceType: "Transient" } })]);
  assert.equal(fans.get(keys[0]).status, "yes", "a soft bounce changes nothing");
  for (let i = 0; i < 5; i += 1) await letter.events([snsEvent("bounce", last.id, keys[i], { bounce: { bounceType: "Permanent" } })]);
  assert.equal(fans.get(keys[0]).status, "off");
  busyAfter = Infinity;
  last = json(await call("GET", "/fans/newsletter")).last;
  assert.equal(last.status, "stopped"); assert.equal(last.stoppedFor, "bounces"); assert.equal(last.bounced, 5);

  // ---- 2,000 a day; the rest goes the next day.
  fans.clear(); outbox.length = 0; clock += 25 * 3600000;
  addFans(2300);
  for (let round = 0; round < 40 && json(await call("GET", "/fans/newsletter")).last.status !== "waiting"; round += 1) {
    if (round === 0) await call("POST", "/fans/newsletter", { subject: "Big", text: "T" });
    clock += 61000;
  }
  last = json(await call("GET", "/fans/newsletter")).last;
  assert.equal(last.status, "waiting"); assert.equal(last.sent, N.PER_DAY); assert.ok(last.resumeAt);
  clock = Date.parse(last.resumeAt) + 1000;
  for (let round = 0; round < 10 && json(await call("GET", "/fans/newsletter")).last.status !== "sent"; round += 1) clock += 61000;
  last = json(await call("GET", "/fans/newsletter")).last;
  assert.equal(last.status, "sent"); assert.equal(last.sent, 2300);
  assert.equal(new Set(outbox.map(mail => mail.to)).size, 2300, "every fan once");
  assert.equal(outbox.length, 2300);

  // ---- Mail events from booking mail are not the newsletter's.
  assert.equal(N.isNewsletterRecord(snsEvent("delivery", last.id, keys[0])), true);
  assert.equal(N.isNewsletterRecord({ EventSource: "aws:sns", Sns: { Message: JSON.stringify({ mail: { tags: { DanzStakSendId: ["x"] } } }) } }), false);
  assert.equal(N.isNewsletterRecord({ Sns: { Message: "not json" } }), false);

  // ---- Deploy, smoke check, paused accounts, wiring.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  for (const route of ["GET /fans/newsletter", "POST /fans/newsletter", "POST /fans/newsletter/test"]) assert.ok(deploy.includes(`"${route}"`), route);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\/fans\/newsletter/);
  assert.ok(R.blockedWhenPaused("POST", "/fans/newsletter") && R.blockedWhenPaused("POST", "/fans/newsletter/test"));
  assert.ok(!R.blockedWhenPaused("GET", "/fans/newsletter"));
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /newsletter\.handle\(event, method, path\)/);
  assert.match(index, /filter\(isNewsletterRecord\)/);
  assert.match(index, /List-Unsubscribe-Post: List-Unsubscribe=One-Click/);
  console.log("Newsletter tests passed.");
})().catch(error => { console.error(error); process.exit(1); });
