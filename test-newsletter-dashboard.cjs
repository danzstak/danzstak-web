"use strict";
// NEWS-DASHBOARD (task 45): what each newsletter did, counts only. Checks:
// - the sent email counts opens (a 1-pixel picture) and taps (every link: tracks, video, button, EPK, links in the
//   words) and says so in its footer; a test email and the web copy count nothing;
// - a tap goes only to a link the newsletter carries (by kind and place), never to an address in the request;
//   an unknown kind, place or newsletter is our 404 and counts nothing;
// - the open picture is the same GIF whatever the address;
// - each fan's unsubscribe link names the newsletter, and an unsubscribe counts against it;
// - history: newest first, sent and Mix state, opens, unsubscribes, bounces, spam reports and taps per link; signed in
//   only; no address anywhere; the routes are in the deploy list and the smoke check.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const D = await import("./infrastructure/auth-api/newsletter-design.mjs");
  const origin = "https://danzstak.com", artist = "11111111-1111-4111-8111-111111111111";
  let clock = Date.parse("2026-12-09T10:00:00Z"), idCount = 0, session = { userId: artist };
  const jobs = new Map(), outbox = [], counts = [];
  let gate = 0;
  const store = {
    async fansPage() { return { items: [{ emailKey: "a".repeat(64), email: "fan@example.test", status: "yes", language: "it", unsubToken: "b".repeat(32) }], next: false }; },
    async fanCount() { return 1; },
    async latest() { const ids = [...jobs.keys()].sort(); return ids.length ? { ...jobs.get(ids.at(-1)) } : null; },
    async getJob(a, id) { return jobs.has(id) ? { ...jobs.get(id) } : null; },
    async createJob(job, until) { if (gate > clock) return false; gate = until; jobs.set(job.id, { ...job, leaseUntil: 0 }); return true; },
    async claim(a, id, now) { const job = jobs.get(id); if (!job || job.status !== "sending") return null; job.leaseUntil = now / 1000 + 60; return { ...job }; },
    async progress(a, id, fields) { const { keepLease, ...rest } = fields; Object.assign(jobs.get(id), rest, { leaseUntil: 0 }); },
    async count(a, id, field) {
      const job = jobs.get(id); if (!job) throw Object.assign(new Error("gone"), { name: "ConditionalCheckFailedException" });
      counts.push(field);
      if (field.startsWith("tap_")) { job.taps = { ...(job.taps || {}) }; job.taps[field] = (job.taps[field] || 0) + 1; } else job[field] = (job[field] || 0) + 1;
    },
    async history() { return [...jobs.values()].sort((x, y) => y.id.localeCompare(x.id)).map(job => ({ ...job })); },
    async mixAdd() {}, async templates() { return []; }, async countTest() { return true; }
  };
  const letter = N.createNewsletter({
    authenticate: async () => session, accountEmail: async () => "artist@example.test", actOf: async () => "Eroticon",
    corsHeaders: () => ({ "access-control-allow-origin": origin }), allowedOrigins: new Set([origin]),
    unsubscribeLink: (token, newsId) => `https://api.danzstak.com/fans/u/${token}${newsId ? `?n=${newsId}` : ""}`,
    tapLink: (a, id, kind, index) => `https://api.danzstak.com/fans/go/${a}/${id}/${kind}/${index}`,
    openLink: (a, id) => `https://api.danzstak.com/fans/o/${a}/${id}`,
    epkUrlOf: async () => "https://danzstak.com/e/eroticon",
    newId: ms => `${ms.toString(36).padStart(9, "0")}-${String(++idCount).padStart(8, "0")}`,
    clock: () => clock, sleep: async () => {}, store, mail: { async send(mail) { outbox.push(mail); } }
  });
  const call = (method, path, body, query) => letter.handle({ headers: { origin }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
  const json = r => JSON.parse(r.body);
  const words = "New record out.\n\nPre-order: https://eroticon.bandcamp.com/album/latch-on\nTickets: https://ra.co/events/123";
  const send = { subject: "Latch-On", text: words, tracks: [{ title: "Latch-On", url: "https://eroticon.bandcamp.com/track/latch-on" }], video: { url: "https://www.youtube.com/watch?v=abcdefghijk" }, button: { label: "Get tickets", url: "https://ra.co/events/123" }, fans: 1 };

  // A test counts nothing.
  await call("POST", "/fans/newsletter/test", send);
  assert.doesNotMatch(outbox[0].html, /fans\/go\/|fans\/o\//, "a test email counts nothing");
  // The sent email: every link counted, the pixel, the footer line, the newsletter's own unsubscribe link.
  let r = await call("POST", "/fans/newsletter", send);
  assert.equal(r.statusCode, 200, r.body);
  const job = [...jobs.values()][0], mail = outbox.at(-1), base = `https://api.danzstak.com/fans/go/${artist}/${job.id}`;
  for (const target of ["track/0", "video/0", "button/0", "epk/0", "link/0", "link/1"]) assert.ok(mail.html.includes(`${base}/${target}`), `the email counts ${target}`);
  assert.doesNotMatch(mail.html, /href="https:\/\/(eroticon\.bandcamp|ra\.co|www\.youtube)/, "no link skips the counter");
  assert.ok(mail.html.includes(`src="https://api.danzstak.com/fans/o/${artist}/${job.id}"`), "the open picture");
  assert.match(mail.html, /Eroticon vede quanti hanno aperto questa email e toccato i link, mai chi\./, "the footer says what is counted, in the fan's language");
  assert.equal(mail.unsubscribeLink, `https://api.danzstak.com/fans/u/${"b".repeat(32)}?n=${job.id}`);
  // The web copy counts nothing.
  assert.doesNotMatch(D.newsletterHtml({ act: "X", subject: "s", text: "https://a.example/x", web: true }), /fans\/go\/|fans\/o\/|never who/);

  // Taps: on to the newsletter's own link, counted.
  const go = async (target, query) => call("GET", `/fans/go/${artist}/${job.id}/${target}`, null, query);
  const expect = { "track/0": "https://eroticon.bandcamp.com/track/latch-on", "video/0": "https://www.youtube.com/watch?v=abcdefghijk", "button/0": "https://ra.co/events/123", "epk/0": "https://danzstak.com/e/eroticon", "link/0": "https://eroticon.bandcamp.com/album/latch-on", "link/1": "https://ra.co/events/123" };
  for (const [target, url] of Object.entries(expect)) { r = await go(target); assert.equal(r.statusCode, 302, target); assert.equal(r.headers.location, url, target); }
  await go("track/0");
  // Never anywhere else; nothing counted.
  const before = counts.length;
  for (const bad of ["track/1", "link/2", "shop/0", "track/99", "video/1"]) { r = await go(bad); assert.equal(r.statusCode, 404, bad); assert.equal(json(r).error, "That link isn't here."); }
  r = await go("track/0", { url: "https://evil.example" }); assert.equal(r.headers.location, expect["track/0"], "the address in the request is never used");
  r = await call("GET", `/fans/go/${artist}/nothere0000/track/0`); assert.equal(r.statusCode, 404);
  assert.equal(counts.length, before + 1, "only the good tap counted");

  // Opens: the same GIF whatever the address.
  for (const path of [`/fans/o/${artist}/${job.id}`, `/fans/o/${artist}/${job.id}`, "/fans/o/x/y"]) {
    r = await call("GET", path); assert.equal(r.statusCode, 200); assert.equal(r.headers["content-type"], "image/gif"); assert.equal(r.isBase64Encoded, true);
  }
  // An unsubscribe from this newsletter's link.
  await letter.unsubscribed(artist, job.id);
  await letter.unsubscribed(artist, "../bad");
  jobs.get(job.id).bounced = 1; jobs.get(job.id).complained = 0;

  // History.
  r = await call("GET", "/fans/newsletter/history");
  assert.equal(r.statusCode, 200, r.body);
  const [row] = json(r).newsletters;
  assert.equal(row.subject, "Latch-On"); assert.equal(row.sent, 1); assert.equal(row.opens, 2); assert.equal(row.unsubs, 1); assert.equal(row.bounced, 1);
  assert.equal(row.tapped, 8);
  assert.deepEqual(row.taps.map(tap => [tap.kind, tap.label, tap.count]), [["track", "Latch-On", 3], ["video", "", 1], ["button", "Get tickets", 1], ["epk", "", 1], ["link", "eroticon.bandcamp.com", 1], ["link", "ra.co", 1]]);
  assert.doesNotMatch(r.body, /fan@example\.test|b{32}/, "no address, no token");
  session = null; assert.equal((await call("GET", "/fans/newsletter/history")).statusCode, 401);
  session = { userId: artist };

  // Wiring.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), fan = fs.readFileSync("infrastructure/auth-api/fan-list.mjs", "utf8");
  assert.match(index, /onUnsubscribe: \(artistId, newsId\) => newsletter\.unsubscribed\(artistId, newsId\)/);
  assert.match(index, /\?n=\$\{newsId\}/);
  assert.match(fan, /onUnsubscribe\(row\.artistId, newsId\)/);
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  for (const route of ["GET /fans/newsletter/history", "GET /fans/o/{artistId}/{newsId}", "GET /fans/go/{artistId}/{newsId}/{kind}/{index}"]) assert.ok(deploy.includes(`"${route}"`), route);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\/fans\/go\/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\/smoke0000\/track\/0/);
  console.log("Newsletter dashboard checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
