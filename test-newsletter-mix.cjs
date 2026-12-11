"use strict";
// NEWS-MIX (owner 9 Dec 2026: "add publish newsletter to the mix as well showing up in the rotation with bazaar items
// and epks"). Checks:
// - a newsletter sent with Mix on (the default) gets one public Mix record (act, subject, preview line, first picture);
//   sent with mix: false it gets none;
// - the web page (GET /fans/view/<artist>/<id>) shows it without any fan's unsubscribe link or "why you got this";
//   a newsletter not in Mix, or unknown, is our own 404;
// - Take it off Mix removes the record and the page; putting it back restores both; never touches a running send's lease;
// - Mix lists them (newest first, 30 days, one per act); the eraser removes them; the deploy list and smoke check carry the route.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const D = await import("./infrastructure/auth-api/newsletter-design.mjs");
  const origin = "https://danzstak.com", artist = "11111111-1111-4111-8111-111111111111";
  let clock = Date.parse("2026-12-09T10:00:00Z"), idCount = 0;
  const jobs = new Map(), mix = new Map(), leases = [];
  let gate = 0;
  const store = {
    async fansPage() { return { items: [{ emailKey: "a".repeat(64), email: "fan@example.test", status: "yes", language: "en", unsubToken: "b".repeat(32) }], next: false }; },
    async fanCount() { return 1; },
    async latest() { const ids = [...jobs.keys()].sort(); return ids.length ? { ...jobs.get(ids.at(-1)) } : null; },
    async getJob(a, id) { return jobs.has(id) ? { ...jobs.get(id) } : null; },
    async createJob(job, until) { if (gate > clock) return false; gate = until; jobs.set(job.id, { ...job, leaseUntil: 0 }); return true; },
    async claim(a, id, now) { const job = jobs.get(id); if (!job || job.status !== "sending") return null; job.leaseUntil = now / 1000 + 60; return { ...job }; },
    async progress(a, id, fields) { const { keepLease, ...rest } = fields; leases.push(id); Object.assign(jobs.get(id), rest, { leaseUntil: 0 }); },
    async setMix(a, id, value) { jobs.get(id).mix = value; },
    async mixAdd(entry) { mix.set(`${entry.id}#${entry.artistId}`, entry); },
    async mixRemove(a, id) { mix.delete(`${id}#${a}`); },
    async templates() { return []; }
  };
  const letter = N.createNewsletter({
    authenticate: async () => ({ userId: artist }), accountEmail: async () => "artist@example.test", actOf: async () => "Eroticon",
    corsHeaders: () => ({ "access-control-allow-origin": origin }), allowedOrigins: new Set([origin]),
    unsubscribeLink: token => `https://api.danzstak.com/fans/u/${token}`,
    imagePrefix: async () => "abc123", imageLink: (a, id, i) => `https://api.danzstak.com/fans/img/${a}/${id}/${i}`,
    newId: ms => `${ms.toString(36).padStart(9, "0")}-${String(++idCount).padStart(8, "0")}`,
    clock: () => clock, sleep: async () => {}, store, mail: { async send() {} }
  });
  const call = (method, path, body, query) => letter.handle({ headers: { origin }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
  const json = r => JSON.parse(r.body);
  const key = "epk/abc123/" + "c".repeat(8) + "-cccc-4ccc-8ccc-" + "c".repeat(12) + ".jpg";

  // Sent with Mix on (default).
  let r = await call("POST", "/fans/newsletter", { subject: "New record out", text: "Latch-On is out now.", preheader: "Vinyl only", images: [{ key, caption: "Sleeve" }], fans: 1 });
  assert.equal(r.statusCode, 200, r.body);
  const first = [...jobs.values()][0];
  assert.equal(first.mix, "yes");
  assert.equal(json(r).last.mix, true);
  assert.equal(mix.size, 1);
  const entry = [...mix.values()][0];
  assert.deepEqual({ act: entry.act, subject: entry.subject, preheader: entry.preheader }, { act: "Eroticon", subject: "New record out", preheader: "Vinyl only" });
  assert.equal(entry.picture, `https://api.danzstak.com/fans/img/${artist}/${first.id}/0`);

  // The web page: the newsletter, no fan's link.
  r = await call("GET", `/fans/view/${artist}/${first.id}`, null, { lang: "it" });
  assert.equal(r.statusCode, 200, r.body);
  const page = json(r).news;
  assert.equal(page.subject, "New record out");
  assert.match(page.html, /Latch-On is out now/);
  assert.match(page.html, /<base target="_blank">/);
  assert.doesNotMatch(page.html, /fans\/u\//, "no unsubscribe link on the web copy");
  assert.doesNotMatch(page.html, /Annulla l'iscrizione|ti sei iscritto/, "no fan words on the web copy");
  assert.doesNotMatch(r.body, /fan@example\.test/);
  // The email itself still carries them.
  assert.match(D.newsletterHtml({ act: "X", subject: "s", text: "t", unsubscribeLink: "https://api.danzstak.com/fans/u/zz" }), /fans\/u\/zz/);

  // Unknown or not public: our 404.
  r = await call("GET", `/fans/view/${artist}/zzzzzzzzzz`);
  assert.equal(r.statusCode, 404); assert.equal(json(r).error, "This newsletter isn't public.");
  r = await call("GET", `/fans/view/not-an-id/x`); assert.equal(r.statusCode, 404);

  // Take it off Mix, put it back; the lease of a running send is never touched.
  jobs.get(first.id).status = "sending"; jobs.get(first.id).leaseUntil = 999; leases.length = 0;
  r = await call("POST", "/fans/newsletter", { action: "mix-off", id: first.id });
  assert.equal(r.statusCode, 200, r.body); assert.equal(json(r).last.mix, false);
  assert.equal(mix.size, 0); assert.equal(jobs.get(first.id).mix, "no"); assert.equal(jobs.get(first.id).leaseUntil, 999); assert.equal(leases.length, 0);
  assert.equal((await call("GET", `/fans/view/${artist}/${first.id}`)).statusCode, 404);
  r = await call("POST", "/fans/newsletter", { action: "mix-on", id: first.id });
  assert.equal(r.statusCode, 200); assert.equal(mix.size, 1); assert.equal((await call("GET", `/fans/view/${artist}/${first.id}`)).statusCode, 200);
  assert.equal((await call("POST", "/fans/newsletter", { action: "mix-off", id: "nothere123" })).statusCode, 404);

  // Sent with Mix off: no record, no page.
  clock += 25 * 3600000;
  r = await call("POST", "/fans/newsletter", { subject: "Only for fans", text: "Secret show.", mix: false, fans: 1 });
  assert.equal(r.statusCode, 200, r.body);
  const second = [...jobs.values()].find(job => job.subject === "Only for fans");
  assert.equal(second.mix, "no"); assert.equal(mix.size, 1);
  assert.equal((await call("GET", `/fans/view/${artist}/${second.id}`)).statusCode, 404);

  // Server wiring.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /async function mixNewsletters\(\)/);
  assert.match(index, /MIX_DAYS \* 86400000/);
  assert.match(index, /acts\.has\(artistId\)/, "one newsletter per act in Mix");
  assert.match(index, /\.\.\.body, news[,}]/, "Mix slots carry newsletters");
  assert.match(fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8"), /"epk-share-card", "news-mix"[,\]]/, "the eraser removes Mix newsletters");
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"GET \/fans\/view\/\{artistId\}\/\{newsId\}"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\/fans\/view\/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\/smoke0000/);
  console.log("Newsletter in Mix checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
