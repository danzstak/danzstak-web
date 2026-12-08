"use strict";
// NEWS part 1 (owner 8 Dec 2026): "Get emails from <act>". At 320/360/390/430 with touch, English and Italian:
// - a public EPK shows the card right under the Book button; signed out, a tap on the centre of the green button
//   opens the email field, a wrong address is refused on the page, Send posts the EPK id and the address, and the
//   card says to check the email (nothing about being on the list);
// - signed in, one tap joins (no address sent from the page), "Stop emails" leaves;
// - the artist's own EPK shows the counts and Write to your fans (a test, then Send on the second tap), never a join button; a page with no list (the server's 404) shows nothing;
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
  en: { get: "Get emails from Eroticon", send: "Send me a link", check: "Check your email to confirm. The link works for 48 hours.", on: "You're on Eroticon's list.", stop: "Stop emails", offer: "Get Eroticon's emails too?", yes: "Yes", bad: "Enter a valid email address.", count: "3 fans on your list · 1 new this week", write: "Write to your fans", sendTo: "Send to 3 fans", again: "Tap again to send to 3", tested: "Test sent to your account's email.", done: "Last newsletter sent to 3 of 3 fans.", noSubject: "Write a subject." },
  it: { get: "Ricevi le email di Eroticon", send: "Mandami un link", check: "Controlla la tua email per confermare. Il link vale 48 ore.", on: "Sei nella lista di Eroticon.", stop: "Basta email", offer: "Vuoi ricevere anche le email di Eroticon?", yes: "Sì", bad: "Inserisci un indirizzo email valido.", count: "3 fan nella tua lista · 1 nuovo questa settimana", write: "Scrivi ai tuoi fan", sendTo: "Invia a 3 fan", again: "Tocca di nuovo per inviare a 3", tested: "Prova inviata all'email del tuo account.", done: "Ultima newsletter inviata a 3 fan su 3.", noSubject: "Scrivi un oggetto." }
};

async function open(browser, { width, locale, url, who, noList = false }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage(), errors = [], calls = [], state = { joined: false };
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
    if (p.startsWith("/fans/")) {
      calls.push({ method, p, search: url.search, body: request.postData() ? request.postDataJSON() : null });
      if (noList) return reply({ error: "That page isn't on DanzStak any more." }, 404);
      if (p === "/fans/me" && method === "GET") return who === "out" ? reply({ error: "Sign in first." }, 401) : reply(who === "artist" ? { own: true, joined: false, act: "Eroticon" } : { joined: state.joined, act: "Eroticon" });
      if (p === "/fans/me" && method === "POST") { state.joined = false; return reply({ joined: false, act: "Eroticon" }); }
      if (p === "/fans/join") { if (who === "out") return reply({ pending: true, act: "Eroticon" }); state.joined = true; return reply({ joined: true, act: "Eroticon" }); }
      if (p === "/fans/count") return reply({ fans: 3, thisWeek: 1, pending: 2 });
      if (p === "/fans/newsletter" && method === "GET") return reply({ fans: 3, last: null, nextAt: "", perDay: 2000 });
      if (p === "/fans/newsletter/test") return reply({ tested: true });
      if (p === "/fans/newsletter" && method === "POST") return reply({ last: { id: "x", subject: "New record", status: "sent", total: 3, sent: 3, bounced: 0, complained: 0 }, nextAt: "2026-12-09T10:00:00Z" });
    }
    if (p === "/auth/refresh" && who === "out") return reply({ error: "Sign in first." }, 401);
    if (p === "/auth/session") return who === "out" ? reply({}, 401) : reply({ authenticated: true, user: { sub: who === "artist" ? artist : me, email: "a@example.test" } });
    if (p.startsWith("/epk/public/")) return reply({ kit, publicId: "abcdef0123", published: true, publishedAt: "2026-12-01T00:00:00Z" });
    if (p === "/profiles") return reply({ profile: { memberId: artist, name: "Eroticon", handle: "eroticon", bio: "", isOwner: false, cloudProfile: true } });
    if (p === "/secure-posts") return reply({ posts: [] });
    if (p === "/friends") return reply({ friends: [], outgoing: [], incoming: [], count: 0 });
    if (p === "/friends/of") return reply({ isOwner: false, friends: [], mutualCount: 0, listVisible: true, count: 0 });
    if (p === "/follows" && method === "POST") { state.following = true; return reply({ isFollowing: true, followers: 1 }); }
    if (p.startsWith("/follows/") && method === "DELETE") { state.following = false; return reply({ isFollowing: false, followers: 0 }); }
    if (p === "/friends/request") return reply({ requested: true });
    if (p.startsWith("/follows")) return reply({ memberId: artist, isOwner: false, followers: state.following ? 1 : 0, following: 0, isFollowing: Boolean(state.following), followsYou: false });
    if (p === "/signup/status") return reply({ open: true, left: 100 });
    return reply({});
  });
  await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, calls };
}

async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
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

      // ---- Signed out on a public EPK.
      let { context, page, errors, calls } = await open(browser, { width, locale, url: "/epk.html?id=abcdef0123", who: "out" });
      const card = page.locator(".ds-fan-join");
      await card.waitFor({ timeout: 20000 });
      const place = await page.evaluate(() => { const card = document.querySelector(".ds-fan-join"), book = document.querySelector("#epkPreview .epk-lean-book"); return { afterBook: Boolean(book && book.nextElementSibling === card) }; });
      assert.ok(place.afterBook, `${where}: right under the Book button`);
      const go = card.locator(".ds-fan-join-go");
      assert.equal((await go.innerText()).trim(), w.get, `${where}: words`);
      const look = await go.evaluate(node => ({ fg: getComputedStyle(node).color, bg: getComputedStyle(node).backgroundColor, card: getComputedStyle(node.closest(".ds-fan-join")).backgroundColor, cardFg: getComputedStyle(node.closest(".ds-fan-join")).color }));
      assert.ok(ratio(nums(look.fg), nums(look.bg)) >= 4.5, `${where}: button readable`);
      assert.ok(ratio(nums(look.cardFg), nums(look.card)) >= 4.5, `${where}: card readable`);
      await noOverflow(page, where);
      if (width === 390) await card.screenshot({ path: path.join(output, `epk-signed-out-${width}-${lang}.png`) });
      await centreTap(page, go, `${where} Get emails`);
      const input = card.locator("input[type=email]");
      await input.waitFor();
      assert.equal(await input.getAttribute("autocomplete"), "email");
      const send = card.locator(".ds-fan-join-go");
      assert.equal((await send.innerText()).trim(), w.send);
      await input.fill("not-an-address");
      await centreTap(page, send, `${where} Send (bad address)`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-join-status")?.textContent === text, w.bad);
      assert.equal(calls.filter(c => c.p === "/fans/join").length, 0, `${where}: a bad address never reaches the server`);
      await input.fill("fan@example.test");
      if (width === 390) await card.screenshot({ path: path.join(output, `epk-email-${width}-${lang}.png`) });
      await centreTap(page, send, `${where} Send`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-join-line")?.textContent === text, w.check);
      const join = calls.find(c => c.p === "/fans/join");
      assert.deepEqual({ epk: join.body.epk, email: join.body.email, language: join.body.language }, { epk: "abcdef0123", email: "fan@example.test", language: lang }, `${where}: posts the EPK id and the address`);
      assert.deepEqual(errors, [], `${where}: no page errors (signed out)`);
      await context.close();

      // ---- Signed in: one tap joins, Stop emails leaves.
      ({ context, page, errors, calls } = await open(browser, { width, locale, url: "/epk.html?id=abcdef0123", who: "fan" }));
      await page.locator(".ds-fan-join-go").waitFor({ timeout: 20000 });
      await centreTap(page, page.locator(".ds-fan-join-go"), `${where} Get emails (signed in)`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-join-line")?.textContent === text, w.on);
      const tap = calls.find(c => c.p === "/fans/join");
      assert.equal(tap.body.email, undefined, `${where}: a member's join sends no address from the page`);
      const stop = page.locator(".ds-fan-join-quiet");
      assert.equal((await stop.innerText()).trim(), w.stop);
      if (width === 390) await page.locator(".ds-fan-join").screenshot({ path: path.join(output, `epk-joined-${width}-${lang}.png`) });
      await centreTap(page, stop, `${where} Stop emails`);
      await page.waitForFunction(() => Boolean(document.querySelector(".ds-fan-join .ds-fan-join-go")));
      assert.ok(calls.some(c => c.p === "/fans/me" && c.method === "POST"), `${where}: leaving posts to /fans/me`);
      assert.deepEqual(errors, [], `${where}: no page errors (signed in)`);
      await context.close();

      // ---- The artist's own EPK: counts, then "Write to your fans" (NEWS part 2), never a join button.
      ({ context, page, errors, calls } = await open(browser, { width, locale, url: "/epk.html?id=abcdef0123", who: "artist" }));
      await page.waitForFunction(text => document.querySelector(".ds-fan-join-count")?.textContent === text, w.count, { timeout: 20000 });
      const write = page.locator(".ds-fan-news > .ds-fan-join-go");
      await write.waitFor({ timeout: 20000 });
      assert.equal((await write.innerText()).trim(), w.write, `${where}: write words`);
      assert.equal(await page.locator(".ds-fan-join").getByText(w.get).count(), 0, `${where}: the artist gets no join button on their own EPK`);
      if (width === 390) await page.locator(".ds-fan-join").screenshot({ path: path.join(output, `epk-own-${width}-${lang}.png`) });
      await centreTap(page, write, `${where} Write to your fans`);
      const sendNews = page.locator(".ds-fan-news-form .ds-fan-join-go"), testNews = page.locator(".ds-fan-news-form .ds-fan-join-quiet");
      await sendNews.waitFor();
      assert.equal((await sendNews.innerText()).trim(), w.sendTo, `${where}: the number it goes to`);
      for (const [node, label] of [[page.locator("#dsFanNewsSubject"), "subject"], [page.locator("#dsFanNewsText"), "message"], [testNews, "test"]]) {
        const box = await node.boundingBox(); assert.ok(box.height >= 44, `${where}: ${label} is at least 44px (${box.height})`);
      }
      await centreTap(page, sendNews, `${where} Send (empty)`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-form .ds-fan-join-status")?.textContent === text, w.noSubject);
      await page.locator("#dsFanNewsSubject").fill("New record");
      await page.locator("#dsFanNewsText").fill("Out Friday on Sleeping Dragon. https://eroticon.bandcamp.com");
      await centreTap(page, testNews, `${where} Send me a test`);
      await page.waitForFunction(text => document.querySelector(".ds-fan-news-form .ds-fan-join-status")?.textContent === text, w.tested);
      await noOverflow(page, `${where} writer`);
      if (width === 390) await page.locator(".ds-fan-join").screenshot({ path: path.join(output, `epk-write-${width}-${lang}.png`) });
      await centreTap(page, sendNews, `${where} Send (first tap)`);
      assert.equal((await sendNews.innerText()).trim(), w.again, `${where}: the first tap only asks`);
      assert.ok(!calls.some(c => c.p === "/fans/newsletter" && c.method === "POST"), `${where}: nothing sent on the first tap`);
      await centreTap(page, sendNews, `${where} Send (second tap)`);
      await page.waitForFunction(text => [...document.querySelectorAll(".ds-fan-news-last")].some(node => node.textContent === text), w.done);
      const posted = calls.find(c => c.p === "/fans/newsletter" && c.method === "POST");
      assert.equal(posted.body.fans, 3); assert.equal(posted.body.subject, "New record");
      assert.equal(await page.locator(".ds-fan-news > .ds-fan-join-go").count(), 0, `${where}: one a day, no second Write`);
      assert.deepEqual(errors, [], `${where}: no page errors (artist)`);
      await context.close();

      // ---- A page with no list: nothing drawn.
      ({ context, page, errors, calls } = await open(browser, { width, locale, url: "/epk.html?id=abcdef0123", who: "fan", noList: true }));
      await page.waitForFunction(() => document.querySelector("#epkPreview .epk-lean-book"), null, { timeout: 20000 });
      await page.waitForTimeout(400);
      assert.equal(await page.locator(".ds-fan-join").count(), 0, `${where}: no list, no card`);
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
    console.log("Fan join checks passed at 320-430px in English and Italian: the card sits under the Book button, signed-out visitors confirm by email, members join and leave in one tap, the artist sees counts and writes to their fans (test, then a two-tap Send), no list draws nothing, and the profile's mail button joins and leaves; after Follow one line offers the emails, Yes joins, ✕ hides it for the visit, Follow alone never joins.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
