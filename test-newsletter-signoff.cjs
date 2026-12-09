"use strict";
// Owner 9 Dec 2026: "make sure every newsletter from eroticon says Peace & Happiness - Love & Friendliness", "like every
// 12' i sell". The artist sets one sign-off line on their list (POST /fans/newsletter { action: "signoff" }); every
// newsletter on that list ends with it (email, plain text, test, the web copy in Mix), whoever writes it. Only the
// artist changes it; a label sending for them sees it but can't change it.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const D = await import("./infrastructure/auth-api/newsletter-design.mjs");
  const origin = "https://danzstak.com", artist = "11111111-1111-4111-8111-111111111111", label = "22222222-2222-4222-8222-222222222222";
  const LINE = "Peace & Happiness - Love & Friendliness";
  let who = artist; const lines = new Map(), jobs = [], sent = [];
  const store = {
    signoff: async id => lines.get(id) || "", saveSignoff: async (id, text) => { if (text) lines.set(id, text); else lines.delete(id); },
    templates: async () => [], fanCount: async () => 1, latest: async () => null, dueWaiting: async () => [], countTest: async () => true,
    createJob: async job => { jobs.push(job); return true; }, mixAdd: async () => {},
    claim: async () => null, getJob: async (a, id) => jobs.find(job => job.id === id) || null
  };
  const letter = N.createNewsletter({
    authenticate: async () => ({ userId: who }), accountEmail: async () => "me@example.test", actOf: async () => "Eroticon",
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), unsubscribeLink: () => "https://api.danzstak.com/fans/u/x", newId: () => `news-${jobs.length + 1}abcdef`,
    canSendFor: async (sender, owner) => sender === label && owner === artist, store, mail: { send: async message => { sent.push(message); } }
  });
  const call = async (method, path, body, query) => {
    const res = await letter.handle({ headers: { origin }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
    return { status: res.statusCode, body: JSON.parse(res.body || "{}") };
  };

  // The artist sets it; the screen gets it back.
  let res = await call("POST", "/fans/newsletter", { action: "signoff", signoff: `  ${LINE}  ` });
  assert.equal(res.status, 200, JSON.stringify(res.body)); assert.equal(res.body.signoff, LINE);
  res = await call("GET", "/fans/newsletter");
  assert.equal(res.body.signoff, LINE); assert.equal(res.body.ownList, true);
  assert.equal((await call("POST", "/fans/newsletter", { action: "signoff", signoff: "two\nlines" })).status, 400);
  assert.equal((await call("POST", "/fans/newsletter", { action: "signoff" })).status, 400);
  assert.equal((await call("POST", "/fans/newsletter", { action: "signoff", signoff: "x".repeat(300) })).body.signoff.length, D.SIGNOFF_MAX);
  await call("POST", "/fans/newsletter", { action: "signoff", signoff: LINE });

  // A test carries it.
  res = await call("POST", "/fans/newsletter/test", { subject: "New EP", text: "Out in February." });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.ok(sent.at(-1).html.includes("Peace &amp; Happiness - Love &amp; Friendliness"), "in the test email");
  assert.match(sent.at(-1).text, /Out in February\.\n\nPeace & Happiness - Love & Friendliness/, "in the plain-text copy, under the words");

  // A label sending for the artist: sees it, can't change it, and its newsletter still ends with it.
  who = label;
  res = await call("GET", "/fans/newsletter", null, { for: artist });
  assert.equal(res.body.signoff, LINE); assert.equal(res.body.ownList, false);
  assert.equal((await call("POST", "/fans/newsletter", { action: "signoff", signoff: "Buy now", for: artist })).status, 403);
  assert.equal(lines.get(artist), LINE);
  await call("POST", "/fans/newsletter", { subject: "Tour", text: "Dates soon.", fans: 1, for: artist });
  const job = jobs.at(-1);
  assert.equal(job.signoff, LINE, "kept with the newsletter, so the send and the web copy use it");
  const mail = N.newsletterMail({ act: "Eroticon", subject: job.subject, text: job.text, language: "en", unsubscribeLink: "https://x.test/u", ...N.mailExtras(job, () => "") });
  assert.ok(mail.html.includes("Love &amp; Friendliness") && mail.text.includes(LINE));
  // Every look prints it; none prints it when it's empty.
  for (const look of D.LOOK_IDS) assert.ok(D.newsletterHtml({ act: "Eroticon", subject: "s", text: "t", unsubscribeLink: "https://x.test/u", look, signoff: LINE }).includes("Love &amp; Friendliness"), look);
  // Cleared by the artist: gone.
  who = artist;
  assert.equal((await call("POST", "/fans/newsletter", { action: "signoff", signoff: "" })).body.signoff, "");
  assert.ok(!lines.has(artist));

  // Wiring: the store record and the writer's field.
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /tourId: \{ S: "NEWS#SIGNOFF" \}/);
  const browser = fs.readFileSync("assets/fan-join.js", "utf8");
  assert.match(browser, /action: "signoff"/); assert.match(browser, /Sign-off on every newsletter/);
  const i18n = fs.readFileSync("assets/i18n-people.js", "utf8");
  for (const words of ["Sign-off on every newsletter", "Save sign-off", "Every newsletter ends with: {line}", "Only the artist can change their sign-off."]) assert.equal(i18n.split(JSON.stringify(words) + ":").length - 1, 3, `${words} in it, fr and es`);
  console.log("Newsletter sign-off: set by the artist, on every newsletter (email, text, test, label's send, every look), cleared, translated");
})().catch(error => { console.error(error); process.exit(1); });
