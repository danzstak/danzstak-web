"use strict";
// The designed newsletter (owner 9 Dec 2026: "Should have a place for images and videos" and his checklist).
// - the email is HTML with a plain-text copy: preview line, masthead with the act and "Issue N", the words with
//   paragraphs, bullets, bold and links, up to 4 pictures with captions, one video, one green button, footer with the
//   act's EPK and the fan's unsubscribe link in their language;
// - everything the writer types is escaped; links are https only; a picture must be the writer's own upload;
// - the issue number counts up; a test shows pictures through their own address, a sent one through GET /fans/img/…,
//   which answers only for a picture that newsletter carries;
// - the route is in the deploy list and the smoke check.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const D = await import("./infrastructure/auth-api/newsletter-design.mjs");
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const origin = "https://danzstak.com", artist = "11111111-1111-4111-8111-111111111111", prefix = "a".repeat(24);
  const pic = n => `epk/${prefix}/${String(n).repeat(8)}-1111-4111-8111-111111111111.jpg`;

  // ---- The design on its own.
  const html = D.newsletterHtml({ act: "Eroticon", subject: "New record <out>", text: "Big news.\n\n- **Vinyl** first\n- Then https://eroticon.bandcamp.com/album/x.\n\nSee you", preheader: "Out Friday", images: [{ url: "https://img.example/1.jpg", caption: "At \"the\" studio" }], video: { url: "https://youtu.be/dQw4w9WgXcQ" }, button: { label: "Listen now", url: "https://eroticon.bandcamp.com" }, issue: 3, language: "it", unsubscribeLink: "https://api.danzstak.com/fans/u/abc", epkUrl: "https://danzstak.com/e/eroticon" });
  assert.match(html, /Out Friday/, "preview line");
  assert.match(html, /EROTICON|Eroticon/, "masthead");
  assert.match(html, /Numero 3/, "issue number in the fan's language");
  assert.match(html, /New record &lt;out&gt;/, "subject escaped");
  assert.match(html, /<ul[^>]*><li[^>]*><strong>Vinyl<\/strong> first<\/li>/, "bullets and bold");
  assert.match(html, /<a href="https:\/\/eroticon\.bandcamp\.com\/album\/x"/, "links, without the full stop after them");
  assert.match(html, /alt="At &quot;the&quot; studio"/, "caption escaped as the picture's text");
  assert.match(D.newsletterHtml({ act: "A", subject: "s", text: "t", tracks: [{ title: "Latch <On>", url: "https://x.example/t" }], unsubscribeLink: "https://u", language: "fr" }), /Écouter[\s\S]*href="https:\/\/x\.example\/t"[\s\S]*Latch &lt;On&gt;/, "track rows, escaped, in the fan's language");
  assert.match(html, /i\.ytimg\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg/, "a YouTube video shows its picture");
  assert.match(html, /Guarda il video/, "watch words in the fan's language");
  assert.match(html, /background:#15803D[^>]*>Listen now</, "one green button");
  assert.match(html, /https:\/\/danzstak\.com\/e\/eroticon/, "the act's EPK in the footer");
  assert.match(html, /Annulla l'iscrizione|Annulla l&#39;iscrizione/, "unsubscribe in the fan's language");
  assert.ok(!/<script|javascript:/i.test(html), "no scripts");
  const sneaky = D.newsletterHtml({ act: "<b>x</b>", subject: "s", text: "<img src=x onerror=alert(1)> javascript:alert(1)", unsubscribeLink: "https://u" });
  assert.ok(!sneaky.includes("<img src=x") && !sneaky.includes("<b>x</b>"), "the writer's words never become HTML");

  // ---- What the writer sends besides the words.
  const own = key => key.startsWith(`epk/${prefix}/`);
  assert.deepEqual(D.cleanExtras({ images: [{ key: "epk/other/x.jpg" }] }, own), { error: "That picture isn't one you uploaded. Add it again." });
  assert.match(D.cleanExtras({ images: [1, 2, 3, 4, 5].map(n => ({ key: pic(n) })) }, own).error, /Up to 4/);
  assert.equal(D.cleanExtras({ tracks: [{ title: "x", url: "http://x.example" }] }, own).error, "Each track link has to start with https://.");
  assert.match(D.cleanExtras({ tracks: [1, 2, 3, 4, 5].map(n => ({ title: `t${n}`, url: `https://x.example/${n}` })) }, own).error, /Up to 4 tracks/);
  assert.equal(D.cleanExtras({ video: { url: "http://youtube.com/x" } }, own).error, "The video link has to start with https://.");
  assert.equal(D.cleanExtras({ button: { url: "https://x.example" } }, own).error, "Write the words on your button.");
  assert.equal(D.cleanExtras({ button: { label: "Go", url: "javascript:alert(1)" } }, own).error, "The button link has to start with https://.");
  const fine = D.cleanExtras({ preheader: " Out\nFriday ", images: [{ key: pic(1), caption: "Hi" }, { key: pic(1) }], video: { url: "https://vimeo.com/1" }, button: { label: "Go", url: "https://x.example/a" } }, own);
  assert.deepEqual(fine, { preheader: "Out Friday", images: [{ key: pic(1), caption: "Hi" }], tracks: [], video: { url: "https://vimeo.com/1" }, button: { label: "Go", url: "https://x.example/a" }, look: "backstage" });

  // ---- Owner 9 Dec: six looks the writer picks. Each reads (ink on card, button words, masthead words ≥ 4.5:1),
  // a hero look puts the first picture edge to edge above the headline, an unknown look is Backstage.
  const lum = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  assert.deepEqual(D.LOOK_IDS, ["backstage", "poster", "zine", "studio", "neon", "festival"]);
  for (const [id, L] of Object.entries(D.LOOKS)) {
    for (const [fore, back, what] of [[L.ink, L.card, "words"], [L.muted, L.card, "small words"], [L.link, L.card, "links"], [L.buttonInk, L.button, "button"], [L.headInk, L.headBg, "masthead"], [L.headMuted, L.headBg, "issue line"], [L.card, L.ink, "video button"]]) {
      assert.ok(ratio(fore, back) >= 4.5, `${id}: ${what} ${fore} on ${back} is ${ratio(fore, back).toFixed(2)}:1`);
    }
    const html = D.newsletterHtml({ act: "Eroticon", subject: "Static Bloom", text: "Out now.", images: [{ url: "https://p.example/1.jpg", caption: "Cover" }, { url: "https://p.example/2.jpg" }], button: { label: "Listen", url: "https://x.example" }, unsubscribeLink: "https://u.example", look: id });
    assert.ok(html.includes(L.card) && html.includes(L.button), `${id}: its colours are in the email`);
    const first = html.indexOf("https://p.example/1.jpg"), headline = html.indexOf("<h1");
    assert.equal(first < headline, L.hero, `${id}: ${L.hero ? "the first picture leads" : "the headline leads"}`);
    assert.ok(html.indexOf("https://p.example/2.jpg") > headline, `${id}: other pictures follow the words`);
  }
  assert.equal(D.cleanLook("<script>"), "backstage"); assert.equal(D.cleanLook("neon"), "neon");
  assert.equal(D.cleanExtras({ look: "zine" }, own).look, "zine"); assert.equal(D.cleanExtras({ look: "nope" }, own).look, "backstage");

  // ---- Through the newsletter: test, send, issue numbers, the picture route.
  let clock = Date.parse("2026-12-09T10:00:00Z"), idCount = 0;
  const jobs = new Map(), outbox = [];
  const store = {
    async fansPage(a, after, limit) { return { items: after ? [] : [{ emailKey: "f".repeat(64), email: "fan@example.test", status: "yes", language: "fr", unsubToken: "t".repeat(32) }].slice(0, limit), next: false }; },
    async fanCount() { return 1; },
    async latest() { const ids = [...jobs.keys()].sort(); return ids.length ? { ...jobs.get(ids.at(-1)) } : null; },
    async getJob(a, id) { return jobs.has(id) ? { ...jobs.get(id) } : null; },
    async createJob(job) { jobs.set(job.id, { ...job, leaseUntil: 0 }); return true; },
    async claim(a, id) { const job = jobs.get(id); if (!job || job.status !== "sending") return null; return { ...job }; },
    async progress(a, id, fields) { const { keepLease, ...rest } = fields; Object.assign(jobs.get(id), rest); },
    async addEvent() {}, async fanOff() {}, async waiting() {}, async dueWaiting() { return []; }, async unwait() {},
    async countTest() { return true; }
  };
  const letter = N.createNewsletter({
    authenticate: async () => ({ userId: artist }), accountEmail: async () => "artist@example.test", actOf: async () => "Eroticon",
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), unsubscribeLink: token => `https://api.danzstak.com/fans/u/${token || "0".repeat(32)}`,
    newId: ms => `${ms.toString(36).padStart(9, "0")}-${String(++idCount).padStart(8, "0")}`, clock: () => clock, sleep: async () => {},
    store, mail: { async send(mail) { outbox.push(mail); } },
    imagePrefix: async () => prefix, imageLink: (a, id, i) => `https://api.danzstak.com/fans/img/${a}/${id}/${i}`,
    signImage: key => `https://cdn.example/${key}?signed`, epkUrlOf: async () => "https://danzstak.com/e/eroticon"
  });
  const call = (method, path, body) => letter.handle({ headers: { origin }, body: body ? JSON.stringify(body) : undefined }, method, path);
  const extras = { preheader: "Out Friday", images: [{ key: pic(1), caption: "Studio" }], video: { url: "https://youtu.be/dQw4w9WgXcQ" }, button: { label: "Listen", url: "https://eroticon.bandcamp.com" } };
  const bad = await call("POST", "/fans/newsletter/test", { subject: "s", text: "t", images: [{ key: "epk/someone-else/x.jpg" }] });
  assert.equal(bad.statusCode, 400, "someone else's picture is refused");
  assert.equal((await call("POST", "/fans/newsletter/test", { subject: "New record", text: "Out Friday.", language: "en", ...extras })).statusCode, 200);
  const test = outbox.pop();
  assert.ok(test.html.includes(`https://cdn.example/${pic(1)}?signed`), "a test shows the picture through its own address");
  assert.ok(test.html.includes("Issue 1"), "the test shows the next issue number");
  assert.ok(test.text.includes("Listen: https://eroticon.bandcamp.com"), "the plain-text copy has the button");
  const sent = await call("POST", "/fans/newsletter", { subject: "New record", text: "Out Friday.", fans: 1, ...extras });
  assert.equal(sent.statusCode, 200);
  assert.equal(JSON.parse(sent.body).last.issue, 1);
  const fan = outbox.pop(), job = [...jobs.values()][0];
  assert.ok(fan.html.includes(`https://api.danzstak.com/fans/img/${artist}/${job.id}/0`), "a sent newsletter's picture goes through the lasting route");
  assert.ok(fan.html.includes("Numéro 1") && fan.html.includes("Se désabonner"), "the fan's language");
  assert.ok(fan.html.includes("https://danzstak.com/e/eroticon"), "the act's EPK");
  const shown = await call("GET", `/fans/img/${artist}/${job.id}/0`);
  assert.equal(shown.statusCode, 302); assert.equal(shown.headers.location, `https://cdn.example/${pic(1)}?signed`);
  for (const path of [`/fans/img/${artist}/${job.id}/1`, `/fans/img/${artist}/nothere00/0`, "/fans/img/x/y/0"]) {
    const missing = await call("GET", path);
    assert.equal(missing.statusCode, 404, path); assert.equal(JSON.parse(missing.body).error, "That picture isn't here.");
  }
  assert.equal((await call("POST", `/fans/img/${artist}/${job.id}/0`)).statusCode, 405);
  clock += 25 * 3600000;
  await call("POST", "/fans/newsletter", { subject: "Second", text: "More.", fans: 1 });
  assert.equal([...jobs.values()].at(-1).issue, 2, "issue numbers count up");
  assert.ok(!outbox.pop().html.includes("<img src=\"https://api"), "no pictures, none drawn");

  // ---- Wiring.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(deploy.includes('"GET /fans/img/{artistId}/{newsId}/{index}"'), "route in the deploy list");
  assert.ok(smoke.includes("Newsletter pictures route reaches the function"), "smoke check");
  assert.ok(index.includes("multipart/alternative"), "the email carries HTML and plain text");
  console.log("Newsletter design: preview line, masthead with issue number, words with bullets/bold/links, pictures, video, one button, footer in the fan's language; escaped, https only, own pictures only; lasting picture route.");
})().catch(error => { console.error(error); process.exit(1); });
