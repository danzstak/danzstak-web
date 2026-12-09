"use strict";
// NEWS part 1 (owner 8 Dec 2026): "Get emails from <act>". At 320/360/390/430 with touch, English and Italian:
// - owner 9 Dec ("The newsletter is for the artist only and not the recipient of the EPK"): no EPK page carries the
//   list, signed out, signed in or the artist's own, and it never asks the server about it;
// - the artist's count and "Write to your fans" (a test, then Send on the second tap) are on newsletters.html;
// - owner 9 Dec: six templates and Blank as 44px chips; a template opens a short form (title, date, link, cover…) and
//   "Use these" writes the subject, preview line, message, picture and button; your own saved templates are chips,
//   saved from the writer and deleted on a second tap;
//   over written words a chip asks first; with 0 fans the writer still opens (test only, no Send) and the draft is kept;
// - on an artist's profile a mail icon button sits in the action row after Follow; a tap joins, a second tap leaves;
// - 44px targets, readable (4.5:1), no sideways scroll, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".webp": "image/webp" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const output = path.resolve("docs/screenshots/fan-join");
const me = "11111111-1111-4111-8111-111111111111", artist = "22222222-2222-4222-8222-222222222222";
const kit = { artistName: "Eroticon", genres: ["techno"], hometown: "San Francisco", shortBio: "Techno since 1988.", shortPitch: "Peace & Happiness - Love & Friendliness", publicDetails: { bookingEmail: true, bookingPhone: false, technical: false, hospitality: false, contacts: false }, bookingEmail: "booking@example.test", bookingName: "Shawn" };
const WORDS = {
  en: { get: "Get emails from Eroticon", send: "Send me a link", check: "Check your email to confirm. The link works for 48 hours.", on: "You're on Eroticon's list.", stop: "Stop emails", offer: "Get Eroticon's emails too?", yes: "Yes", bad: "Enter a valid email address.", count: "3 fans on your list · 1 new this week", write: "Write to your fans", sendTo: "Send to 3 fans", again: "Tap again to send to 3", tested: "Test sent to your account's email.", done: "Last newsletter sent to 3 of 3 fans.", noSubject: "Write a subject.", listTitle: "Your email list", releaseSubject: "New release: Static Bloom", fillTitle: "Fill in Release title first.", https: "Links start with https://", useThese: "Use these", cancel: "Cancel", saveTemplate: "Save template", nameIt: "Give your template a name.", replace: "Tap again to replace your words", writeOne: "Write a newsletter", listen: "Listen now", mixOff: "Take it off Mix", mixOn: "Put it in Mix" },
  it: { get: "Ricevi le email di Eroticon", send: "Mandami un link", check: "Controlla la tua email per confermare. Il link vale 48 ore.", on: "Sei nella lista di Eroticon.", stop: "Basta email", offer: "Vuoi ricevere anche le email di Eroticon?", yes: "Sì", bad: "Inserisci un indirizzo email valido.", count: "3 fan nella tua lista · 1 nuovo questa settimana", write: "Scrivi ai tuoi fan", sendTo: "Invia a 3 fan", again: "Tocca di nuovo per inviare a 3", tested: "Prova inviata all'email del tuo account.", done: "Ultima newsletter inviata a 3 fan su 3.", noSubject: "Scrivi un oggetto.", listTitle: "La tua lista email", releaseSubject: "Nuova uscita: Static Bloom", fillTitle: "Prima completa Titolo dell'uscita.", https: "I link iniziano con https://", useThese: "Usa questi", cancel: "Annulla", saveTemplate: "Salva modello", nameIt: "Dai un nome al modello.", replace: "Tocca di nuovo per sostituire il tuo testo", writeOne: "Scrivi una newsletter", listen: "Ascolta ora", mixOff: "Toglila dal Mix", mixOn: "Mettila nel Mix" }
};

async function open(browser, { width, locale, url, who, noList = false, fans = 3 }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage(), errors = [], calls = [], state = { joined: false, templates: [{ id: "t0", name: "Monthly update", subject: "This month at Eroticon HQ", text: "Here's what we've been up to.", images: [], button: { label: "Shop", url: "https://shop.example.test" } }] };
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
    const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET,POST,DELETE", "access-control-allow-headers": "content-type" };
    const reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (p.startsWith("/fans/") && p !== "/fans/senders") {
      calls.push({ method, p, search: url.search, body: request.postData() ? request.postDataJSON() : null });
      if (noList) return reply({ error: "That page isn't on DanzStak any more." }, 404);
      if (p === "/fans/me" && method === "GET") return who === "out" ? reply({ error: "Sign in first." }, 401) : reply(who === "artist" ? { own: true, joined: false, act: "Eroticon" } : { joined: state.joined, act: "Eroticon" });
      if (p === "/fans/me" && method === "POST") { state.joined = false; return reply({ joined: false, act: "Eroticon" }); }
      if (p === "/fans/join") { if (who === "out") return reply({ pending: true, act: "Eroticon" }); state.joined = true; return reply({ joined: true, act: "Eroticon" }); }
      if (p === "/fans/count") return reply(fans ? { fans, thisWeek: 1, pending: 2 } : { fans: 0, thisWeek: 0, pending: 0 });
      if (p === "/fans/newsletter" && method === "GET") return reply({ fans, last: null, nextAt: "", perDay: 2000, templates: state.templates });
      if (p === "/fans/newsletter/templates") {
        const body = JSON.parse(request.postData() || "{}");
        if (body.action === "save") state.templates = [...state.templates, { id: "t" + state.templates.length, name: body.name, subject: body.subject, text: body.text, images: body.images, button: body.button }];
        else state.templates = state.templates.filter(item => item.id !== body.id);
        return reply({ templates: state.templates });
      }
      if (p === "/fans/newsletter/test") return reply({ tested: true });
      if (p === "/fans/newsletter" && method === "POST") { const sent = request.postDataJSON() || {}; const mix = sent.action ? sent.action === "mix-on" : sent.mix !== false; return reply({ last: { id: "x", subject: "New record", status: "sent", total: 3, sent: 3, bounced: 0, complained: 0, mix }, nextAt: "2026-12-09T10:00:00Z" }); }
    }
    if (p === "/auth/refresh" && who === "out") return reply({ error: "Sign in first." }, 401);
    if (p === "/auth/session") return who === "out" ? reply({}, 401) : reply({ authenticated: true, user: { sub: who === "artist" ? artist : me, email: "a@example.test" } });
    if (p.startsWith("/epk/outreach/")) return reply({ kit, publicId: "abcdef0123", published: true });
    if (p.startsWith("/epk/public/")) return reply({ kit, publicId: "abcdef0123", published: true, publishedAt: "2026-12-01T00:00:00Z" });
    if (p === "/profiles") return reply({ profile: { memberId: artist, name: "Eroticon", handle: "eroticon", bio: "", isOwner: false, cloudProfile: true } });
    if (p === "/secure-posts") return reply({ posts: [] });
    if (p === "/friends") return reply({ friends: [], outgoing: [], incoming: [], count: 0 });
    if (p === "/friends/of") return reply({ isOwner: false, friends: [], mutualCount: 0, listVisible: true, count: 0 });
    if (p === "/follows" && method === "POST") { state.following = true; return reply({ isFollowing: true, followers: 1 }); }
    if (p.startsWith("/follows/") && method === "DELETE") { state.following = false; return reply({ isFollowing: false, followers: 0 }); }
    if (p === "/friends/request") return reply({ requested: true });
    if (p.startsWith("/follows")) return reply({ memberId: artist, isOwner: false, followers: state.following ? 1 : 0, following: 0, isFollowing: Boolean(state.following), followsYou: false });
    // Owner 9 Dec: a picture uploads through the same EPK-purpose upload as the EPK builder.
    if (p === "/stories" && method === "POST") { calls.push({ method, p, body: request.postDataJSON() }); return reply({ uploadUrl: "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com/put", mediaKey: `epk/${"a".repeat(24)}/11111111-1111-4111-8111-111111111111.jpg`, mediaType: "image" }); }
    if (p === "/fans/senders" && method === "GET") return reply({ artist: who === "artist", senders: [], sendsFor: [], freeArtists: 3, maxSenders: 5 });
    if (p === "/signup/status") return reply({ open: true, left: 100 });
    return reply({});
  });
  await page.route("https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com/**", route => { calls.push({ method: route.request().method(), p: "media-put" }); return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, body: "" }); });
  await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, calls };
}

async function centreTap(page, locator, label) {
  await locator.evaluate(node => node.scrollIntoView({ block: "center" })); // clear of the sticky header
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, `${label}: 44px target (${box?.height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `${label}: nothing covers its centre`);
  await page.touchscreen.tap(x, y);
}
const luminance = rgb => { const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const nums = c => (String(c).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
async function noOverflow(page, label) { const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(over <= 0, `${label}: no sideways scroll (${over}px)`); }

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    const runs = [320, 360, 390, 430].map(width => ({ width, lang: "en" })).concat([{ width: 390, lang: "it" }, { width: 320, lang: "it" }]);
    for (const { width, lang } of runs) {
      const where = `${width}px ${lang}`, w = WORDS[lang], locale = lang === "it" ? "it-IT" : "en-US";

      // ---- Owner 9 Dec: the EPK goes to bookers, so no email list on any EPK page, whoever opens it.
      for (const who of ["out", "fan", "artist"]) {
        for (const url of ["/epk.html?id=abcdef0123", "/epk.html?outreach=out123"]) {
          const run = await open(browser, { width, locale, url, who });
          await run.page.waitForFunction(() => document.querySelector("#epkPreview .epk-lean-book"), null, { timeout: 20000 });
          await run.page.waitForTimeout(400);
          assert.equal(await run.page.locator(".ds-fan-join, .ds-fan-news").count(), 0, `${where} ${who} ${url}: no email list on the EPK`);
          assert.equal(await run.page.getByText(w.get).count() + await run.page.getByText(w.listTitle).count(), 0, `${where} ${who} ${url}: no newsletter words`);
          assert.deepEqual(run.calls.filter(c => c.p.startsWith("/fans/")), [], `${where} ${who} ${url}: never asks about the list`);
          assert.deepEqual(run.errors, [], `${where} ${who} ${url}: no page errors`);
          if (width === 390 && who === "artist" && !url.includes("outreach")) await run.page.screenshot({ path: path.join(output, `epk-own-no-list-${width}-${lang}.png`) });
          await run.context.close();
        }
      }

      // ---- The artist's list lives on newsletters.html: counts, then "Write to your fans" (NEWS part 2).
      let { context, page, errors, calls } = await open(browser, { width, locale, url: "/newsletters.html", who: "artist" });
      await page.waitForFunction(text => document.querySelector(".news__count")?.textContent === text, w.count, { timeout: 20000 });
      const write = page.locator(".ds-fan-news > .ds-fan-join-go");
      await write.waitFor({ timeout: 20000 });
      assert.equal((await write.innerText()).trim(), w.write, `${where}: write words`);
      if (width === 390) await page.locator(".news__block").first().screenshot({ path: path.join(output, `newsletters-own-${width}-${lang}.png`) });
      await centreTap(page, write, `${where} Write to your fans`);
      const sendNews = page.locator(".ds-fan-news-form .ds-fan-join-go[type=submit]"), testNews = page.locator(".ds-fan-news-row .ds-fan-join-quiet");
      await sendNews.waitFor();
      assert.equal((await sendNews.innerText()).trim(), w.sendTo, `${where}: the number it goes to`);
      // Templates you fill in (owner 9 Dec: "users can just plug the info & assets into and send it").
      const chips = page.locator(".ds-fan-news-templates:not(.ds-fan-news-mine) .ds-fan-news-chip");
      assert.equal(await chips.count(), 7, `${where}: six templates and Blank`);
      for (let i = 0; i < 7; i++) { const box = await chips.nth(i).boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${where}: chip ${i} 44px, inside the screen`); }
      const release = page.locator('.ds-fan-news-chip[data-template="release"]');
      await centreTap(page, release, `${where} New release template`);
      const plug = page.locator(".ds-fan-news-plug");
      await plug.waitFor();
      const use = plug.getByRole("button", { name: w.useThese, exact: true });
      await centreTap(page, use, `${where} Use these (empty)`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-plug .ds-fan-join-status")?.textContent === text, w.fillTitle);
      await plug.locator('[data-plug="title"]').fill("Static Bloom");
      await plug.locator('[data-plug="date"]').fill("2026-12-19");
      await plug.locator('[data-plug="link"]').fill("eroticon.bandcamp.com");
      await centreTap(page, use, `${where} Use these (bad link)`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-plug .ds-fan-join-status")?.textContent === text, w.https);
      await plug.locator('[data-plug="link"]').fill("https://eroticon.bandcamp.com/album/static-bloom");
      await plug.locator('input[type="file"]').setInputFiles({ name: "cover.jpg", mimeType: "image/jpeg", buffer: fs.readFileSync(path.join(root, "assets/sigmund-face.jpg")) });
      await plug.locator(".ds-fan-news-plug-picture img").waitFor();
      for (const node of await plug.locator("input:not([type=file]), textarea, button:not([hidden])").all()) { if (!await node.isVisible()) continue; const box = await node.boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1, `${where}: template form control 44px, inside the screen`); }
      await noOverflow(page, `${where} template form`);
      if (width === 390) await plug.screenshot({ path: path.join(output, `newsletters-template-form-${width}-${lang}.png`) });
      await centreTap(page, use, `${where} Use these`);
      await plug.waitFor({ state: "detached" });
      assert.equal(await page.locator("#dsFanNewsSubject").inputValue(), w.releaseSubject, `${where}: the template writes the subject`);
      assert.ok((await page.locator("#dsFanNewsText").inputValue()).includes("Static Bloom"), `${where}: and the message`);
      assert.ok((await page.locator("#dsFanNewsPreheader").inputValue()).length > 0, `${where}: and the preview line`);
      assert.equal(await page.locator("#dsFanNewsButtonLink").inputValue(), "https://eroticon.bandcamp.com/album/static-bloom", `${where}: the button goes to the listen link`);
      assert.equal(await page.locator(".ds-fan-news-media .ds-fan-news-picture").count(), 1, `${where}: the cover is in the newsletter`);
      assert.equal(await page.locator(".ds-fan-news-caption").inputValue(), "Static Bloom", `${where}: captioned with the title`);
      assert.equal(await page.locator('.ds-fan-news-look[aria-checked="true"]').getAttribute("data-look"), "poster", `${where}: New release starts on the Poster design`);
      const show = page.locator('.ds-fan-news-chip[data-template="show"]');
      await centreTap(page, show, `${where} Show template (asks)`);
      assert.equal((await show.innerText()).trim(), w.replace, `${where}: over written words the first tap only asks`);
      assert.equal(await page.locator("#dsFanNewsSubject").inputValue(), w.releaseSubject, `${where}: nothing replaced yet`);
      await noOverflow(page, `${where} templates`);
      if (width === 390) await page.locator(".news__block").first().screenshot({ path: path.join(output, `newsletters-templates-${width}-${lang}.png`) });
      await centreTap(page, show, `${where} Show template (opens its form)`);
      await plug.waitFor();
      await centreTap(page, plug.getByRole("button", { name: w.cancel, exact: true }), `${where} Cancel the form`);
      await plug.waitFor({ state: "detached" });
      assert.equal(await page.locator("#dsFanNewsSubject").inputValue(), w.releaseSubject, `${where}: Cancel changes nothing`);
      // Your own saved template (owner 9 Dec: "create their own template that they can save").
      const mineChip = page.locator('.ds-fan-news-mine .ds-fan-news-chip');
      assert.equal(await mineChip.count(), 1, `${where}: the saved template is a chip`);
      await centreTap(page, mineChip, `${where} saved template (asks)`);
      await centreTap(page, mineChip, `${where} saved template`);
      assert.equal(await page.locator("#dsFanNewsSubject").inputValue(), "This month at Eroticon HQ", `${where}: the saved template goes in`);
      assert.equal(await page.locator("#dsFanNewsButton").inputValue(), "Shop", `${where}: with its button`);
      await centreTap(page, page.locator('.ds-fan-news-chip[data-template="blank"]'), `${where} Blank (asks)`);
      await centreTap(page, page.locator('.ds-fan-news-chip[data-template="blank"]'), `${where} Blank`);
      assert.equal(await page.locator("#dsFanNewsSubject").inputValue() + await page.locator("#dsFanNewsText").inputValue(), "", `${where}: Blank empties it`);
      // Pictures, a video and one button (owner 9 Dec).
      const add = page.locator(".ds-fan-news-add").first();
      const addBox = await add.boundingBox(); assert.ok(addBox.height >= 44, `${where}: Add a picture is 44px (${addBox.height})`);
      await page.locator('.ds-fan-news-media input[type="file"]').setInputFiles({ name: "studio.jpg", mimeType: "image/jpeg", buffer: fs.readFileSync(path.join(root, "assets/sigmund-face.jpg")) });
      await page.locator(".ds-fan-news-picture").waitFor();
      assert.equal(calls.find(c => c.p === "/stories").body.purpose, "epk", `${where}: uploads as the EPK's pictures`);
      assert.ok(calls.some(c => c.p === "media-put"), `${where}: the picture is put`);
      await page.locator(".ds-fan-news-caption").fill("In the studio");
      const removeBox = await page.locator(".ds-fan-news-media .ds-fan-news-picture-remove").boundingBox(); assert.ok(removeBox.width >= 44 && removeBox.height >= 44, `${where}: remove is 44px`);
      await centreTap(page, page.locator(".ds-fan-news-add").nth(1), `${where} Add a track`);
      const trackInputs = page.locator(".ds-fan-news-track input");
      await trackInputs.nth(0).fill("Latch On"); await trackInputs.nth(1).fill("https://eroticon.bandcamp.com/track/latch-on");
      for (let i = 0; i < 2; i++) { const box = await trackInputs.nth(i).boundingBox(); assert.ok(box.height >= 44, `${where}: track field ${i} 44px`); }
      await page.locator("#dsFanNewsPreheader").fill("Out Friday");
      await page.locator("#dsFanNewsVideo").fill("https://youtu.be/dQw4w9WgXcQ");
      await page.locator("#dsFanNewsButton").fill(w.listen);
      await page.locator("#dsFanNewsButtonLink").fill("https://eroticon.bandcamp.com");
      for (const id of ["#dsFanNewsPreheader", "#dsFanNewsVideo", "#dsFanNewsButton", "#dsFanNewsButtonLink"]) { const box = await page.locator(id).boundingBox(); assert.ok(box.height >= 44, `${where}: ${id} 44px`); }
      await noOverflow(page, `${where} media`);
      if (width === 390) await page.locator(".ds-fan-news-media").screenshot({ path: path.join(output, `newsletters-media-${width}-${lang}.png`) });
      for (const [node, label] of [[page.locator("#dsFanNewsSubject"), "subject"], [page.locator("#dsFanNewsText"), "message"], [testNews, "test"]]) {
        const box = await node.boundingBox(); assert.ok(box.height >= 44, `${where}: ${label} is at least 44px (${box.height})`);
      }
      await centreTap(page, sendNews, `${where} Send (empty)`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-form .ds-fan-join-status")?.textContent === text, w.noSubject);
      await page.locator("#dsFanNewsSubject").fill("New record");
      await page.locator("#dsFanNewsText").fill("Out Friday on Sleeping Dragon. https://eroticon.bandcamp.com");
      await centreTap(page, testNews, `${where} Send me a test`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-form .ds-fan-join-status")?.textContent === text, w.tested);
      const tested = calls.filter(c => c.p === "/fans/newsletter/test").at(-1).body;
      assert.deepEqual(tested.tracks, [{ title: "Latch On", url: "https://eroticon.bandcamp.com/track/latch-on" }], `${where}: the test carries the track`);
      assert.deepEqual({ preheader: tested.preheader, images: tested.images, video: tested.video, button: tested.button }, { preheader: "Out Friday", images: [{ key: `epk/${"a".repeat(24)}/11111111-1111-4111-8111-111111111111.jpg`, caption: "In the studio" }], video: { url: "https://youtu.be/dQw4w9WgXcQ" }, button: { label: w.listen, url: "https://eroticon.bandcamp.com" } }, `${where}: the test carries the picture, video and button`);
      // Email designs (owner 9 Dec): six swatches, 44px, one picked.
      const swatches = page.locator(".ds-fan-news-look");
      assert.equal(await swatches.count(), 6, `${where}: six designs`);
      for (let i = 0; i < 6; i++) { const box = await swatches.nth(i).boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${where}: design ${i} 44px, inside the screen`); }
      await centreTap(page, page.locator('.ds-fan-news-look[data-look="neon"]'), `${where} Neon design`);
      assert.equal(await page.locator('.ds-fan-news-look[aria-checked="true"]').count(), 1, `${where}: one design picked`);
      if (width === 390) await page.locator(".ds-fan-news-looks").screenshot({ path: path.join(output, `newsletters-designs-${width}-${lang}.png`) });
      await centreTap(page, testNews, `${where} test in Neon`);
      await page.waitForFunction(() => document.querySelectorAll(".ds-fan-news-form > .ds-fan-join-status").length);
      await page.waitForTimeout(300);
      assert.equal(calls.filter(c => c.p === "/fans/newsletter/test").at(-1).body.look, "neon", `${where}: the test is in the picked design`);
      await noOverflow(page, `${where} writer`);
      await centreTap(page, page.locator(".ds-fan-news-save-open"), `${where} Save as my template`);
      await centreTap(page, page.getByRole("button", { name: w.saveTemplate, exact: true }), `${where} Save (no name)`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-form > .ds-fan-join-status")?.textContent === text, w.nameIt);
      await page.locator("input[id^=dsFanNewsTemplateName]").fill("Release day");
      await centreTap(page, page.getByRole("button", { name: w.saveTemplate, exact: true }), `${where} Save template`);
      await page.waitForFunction(() => document.querySelectorAll(".ds-fan-news-mine .ds-fan-news-chip").length === 2);
      const savedBody = calls.find(c => c.p === "/fans/newsletter/templates").body;
      assert.equal(savedBody.action, "save"); assert.equal(savedBody.name, "Release day"); assert.equal(savedBody.subject, "New record");
      assert.equal(savedBody.images.length, 1, `${where}: the template keeps the picture`); assert.equal(savedBody.look, "neon", `${where}: and the design`); assert.ok(!("language" in savedBody), `${where}: no language in a template`);
      // Delete takes two taps.
      const del = page.locator(".ds-fan-news-mine-remove").last();
      await centreTap(page, del, `${where} delete template (asks)`);
      assert.ok(!calls.some(c => c.p === "/fans/newsletter/templates" && c.body.action === "delete"), `${where}: the first tap only asks`);
      await centreTap(page, del, `${where} delete template`);
      await page.waitForFunction(() => document.querySelectorAll(".ds-fan-news-mine .ds-fan-news-chip").length === 1);
      // NEWS-MIX: "Also post it in Mix" is on by default, a 44px row.
      const mixRow = page.locator(".ds-fan-news-mix");
      assert.equal(await mixRow.locator("input").isChecked(), true, `${where}: Also post it in Mix is on`);
      assert.ok((await mixRow.boundingBox()).height >= 44, `${where}: the Mix choice is 44px`);
      await centreTap(page, sendNews, `${where} Send (first tap)`);
      assert.equal((await sendNews.innerText()).trim(), w.again, `${where}: the first tap only asks`);
      assert.ok(!calls.some(c => c.p === "/fans/newsletter" && c.method === "POST"), `${where}: nothing sent on the first tap`);
      await centreTap(page, sendNews, `${where} Send (second tap)`);
      await page.waitForFunction(text => [...document.querySelectorAll(".ds-fan-news-last")].some(node => node.textContent === text), w.done);
      const posted = calls.find(c => c.p === "/fans/newsletter" && c.method === "POST");
      assert.equal(posted.body.fans, 3); assert.equal(posted.body.subject, "New record");
      assert.equal(posted.body.mix, true, `${where}: the send puts it in Mix`);
      // The last newsletter's line: in Mix, with one tap to take it off and one to put it back.
      const mixToggle = page.locator(".ds-fan-news-mixtoggle");
      assert.equal((await mixToggle.innerText()).trim(), w.mixOff, `${where}: Take it off Mix`);
      assert.ok((await mixToggle.boundingBox()).height >= 44, `${where}: the Mix button is 44px`);
      await centreTap(page, mixToggle, `${where} Take it off Mix`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-mixtoggle")?.textContent === text, w.mixOn);
      assert.deepEqual(calls.filter(c => c.p === "/fans/newsletter" && c.body?.action).map(c => [c.body.action, c.body.id]), [["mix-off", "x"]], `${where}: one mix-off call`);
      assert.equal(posted.body.images.length, 1, `${where}: the send carries the picture`); assert.equal(posted.body.look, "neon", `${where}: and the design`); assert.equal(posted.body.button.url, "https://eroticon.bandcamp.com");
      assert.equal(await page.locator(".ds-fan-news > .ds-fan-join-go").count(), 0, `${where}: one a day, no second Write`);
      assert.deepEqual(errors, [], `${where}: no page errors (artist)`);
      await context.close();

      // ---- No fans yet: the writer still opens, test only, and the draft is kept on the phone.
      ({ context, page, errors, calls } = await open(browser, { width, locale, url: "/newsletters.html", who: "artist", fans: 0 }));
      const first = page.locator(".ds-fan-news > .ds-fan-join-go");
      await first.waitFor({ timeout: 20000 });
      assert.equal((await first.innerText()).trim(), w.writeOne, `${where}: Write a newsletter with no fans`);
      await centreTap(page, first, `${where} Write a newsletter`);
      await page.locator("#dsFanNewsSubject").waitFor();
      assert.equal(await page.locator(".ds-fan-news-form .ds-fan-join-go[type=submit]").count(), 0, `${where}: no Send with no fans`);
      await page.locator("#dsFanNewsSubject").fill("Hello");
      await page.locator("#dsFanNewsText").fill("First one.");
      await centreTap(page, page.locator(".ds-fan-news-row .ds-fan-join-quiet"), `${where} test with no fans`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-form .ds-fan-join-status")?.textContent === text, w.tested);
      if (width === 390) await page.locator(".news__block").first().screenshot({ path: path.join(output, `newsletters-no-fans-${width}-${lang}.png`) });
      await page.reload({ waitUntil: "domcontentloaded" });
      await centreTap(page, page.locator(".ds-fan-news > .ds-fan-join-go"), `${where} Write again`);
      await page.locator("#dsFanNewsSubject").waitFor();
      assert.equal(await page.locator("#dsFanNewsSubject").inputValue(), "Hello", `${where}: the draft was kept`);
      assert.deepEqual(errors, [], `${where}: no page errors (no fans)`);
      await context.close();

      // ---- An artist's profile: a mail icon button after Follow.
      ({ context, page, errors, calls } = await open(browser, { width, locale, url: `/profile.html?member=${artist}`, who: "fan" }));
      const mail = page.locator(".profile-actions .profile-fan-action");
      await mail.waitFor({ timeout: 20000 });
      const row = await page.evaluate(() => { const nodes = [...document.querySelectorAll(".profile-actions > *")].filter(n => n.getClientRects().length); const mail = document.querySelector(".profile-fan-action"), follow = document.querySelector(".profile-follow-action"); return { afterFollow: !follow || follow.nextElementSibling === mail, w: mail.getBoundingClientRect().width, h: mail.getBoundingClientRect().height, href: mail.querySelector("svg use")?.getAttribute("href") || "", label: mail.getAttribute("aria-label") }; });
      assert.ok(row.afterFollow, `${where}: after Follow`);
      assert.ok(row.w >= 44 && row.h >= 44, `${where}: 44px icon button (${row.w}x${row.h})`);
      assert.match(row.href, /#mail$/, `${where}: the mail icon`);
      assert.equal(row.label, w.get, `${where}: its name`);
      await noOverflow(page, `${where} profile`);
      await centreTap(page, mail, `${where} profile mail`);
      await page.waitForFunction(() => document.querySelector(".profile-fan-action")?.dataset.state === "joined");
      assert.match(await mail.evaluate(node => node.querySelector("svg use").getAttribute("href")), /#mail-fill$/, `${where}: filled once joined`);
      if (width === 390) await page.locator(".profile-actions").screenshot({ path: path.join(output, `profile-joined-${width}-${lang}.png`) });
      await centreTap(page, mail, `${where} profile mail again`);
      await page.waitForFunction(() => document.querySelector(".profile-fan-action")?.dataset.state === "none");
      assert.equal(await page.locator(".profile-fan-offer").count(), 0, `${where}: no email offer before Follow`);

      // ---- Owner 8 Dec: after Follow, one line asks "Get <act>'s emails too?"; Yes joins (never automatic: GDPR).
      const joinsBefore = calls.filter(c => c.p === "/fans/join").length;
      const follow = page.locator(".profile-actions .profile-follow-action");
      await centreTap(page, follow, `${where} Follow`);
      const offer = page.locator(".profile-fan-offer");
      await offer.waitFor({ timeout: 10000 });
      assert.equal(calls.filter(c => c.p === "/fans/join").length, joinsBefore, `${where}: Follow alone never joins the list`);
      assert.equal((await offer.locator(".profile-fan-offer-text").innerText()).trim(), w.offer, `${where}: offer words`);
      const yes = offer.locator(".profile-fan-offer-yes");
      assert.equal((await yes.innerText()).trim(), w.yes, `${where}: Yes words`);
      const offerLook = await page.evaluate(() => { const box = document.querySelector(".profile-fan-offer"), yes = box.querySelector(".profile-fan-offer-yes"), no = box.querySelector(".profile-fan-offer-no"), r = box.getBoundingClientRect(); return { left: r.left, right: r.right, vw: window.innerWidth, no: no.getBoundingClientRect().height, noW: no.getBoundingClientRect().width, fg: getComputedStyle(yes).color, bg: getComputedStyle(yes).backgroundColor, tfg: getComputedStyle(box).color, tbg: getComputedStyle(box).backgroundColor }; });
      assert.ok(offerLook.left >= 0 && offerLook.right <= offerLook.vw, `${where}: offer inside the screen`);
      assert.ok(offerLook.no >= 44 && offerLook.noW >= 44, `${where}: ✕ is 44px`);
      assert.ok(ratio(nums(offerLook.fg), nums(offerLook.bg)) >= 4.5 && ratio(nums(offerLook.tfg), nums(offerLook.tbg)) >= 4.5, `${where}: offer readable`);
      await noOverflow(page, `${where} offer`);
      if (width === 390 || width === 320) await page.locator(".profile-actions").evaluate(n => n.parentElement.scrollIntoView({ block: "center" }));
      if (width === 390 || width === 320) await page.screenshot({ path: path.join(output, `profile-follow-offer-${width}-${lang}.png`) });
      await centreTap(page, yes, `${where} Yes`);
      await offer.waitFor({ state: "detached" });
      await page.waitForFunction(() => document.querySelector(".profile-fan-action")?.dataset.state === "joined");
      assert.deepEqual(calls.filter(c => c.p === "/fans/join").slice(-1)[0].body.member, artist, `${where}: Yes joins this artist's list`);
      // Leave again, unfollow, follow again: ✕ hides it and it is not asked again this visit.
      await centreTap(page, mail, `${where} leave after Yes`);
      await page.waitForFunction(() => document.querySelector(".profile-fan-action")?.dataset.state === "none");
      await centreTap(page, follow, `${where} Unfollow`);
      await page.waitForFunction(() => document.querySelector(".profile-follow-action")?.dataset.state === "none");
      await centreTap(page, follow, `${where} Follow again`);
      await offer.waitFor();
      await centreTap(page, offer.locator(".profile-fan-offer-no"), `${where} No thanks`);
      await offer.waitFor({ state: "detached" });
      await centreTap(page, follow, `${where} Unfollow 2`);
      await page.waitForFunction(() => document.querySelector(".profile-follow-action")?.dataset.state === "none");
      await centreTap(page, follow, `${where} Follow 3`);
      await page.waitForTimeout(400);
      assert.equal(await offer.count(), 0, `${where}: not asked again after ✕`);
      assert.deepEqual(errors, [], `${where}: no page errors (profile)`);
      await context.close();
    }
    console.log("Fan join checks passed at 320-430px in English and Italian: no EPK page (public or pitch, any viewer) shows or asks about the list, the artist sees counts and writes to their fans on Newsletters (test, then a two-tap Send), and the profile's mail button joins and leaves; after Follow one line offers the emails, Yes joins, ✕ hides it for the visit, Follow alone never joins.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
