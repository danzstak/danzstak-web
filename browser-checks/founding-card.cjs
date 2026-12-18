"use strict";
// FOUNDING-GIFT (owner 2026-12-17). A member with the founding member gift sees one card at the top of Mix ("Founding
// member gift", "A free AI EPK and AI profile are waiting for you.", Build my AI EPK) until the AI EPK is built or they
// close it; the bell says "Founding member gift: a free AI EPK and AI profile" and opens the EPK builder.
// Mix at 320/360/390/430/1280px in English, and 390px in Italian: the card is first and stays first as posts load, nothing
// scrolls sideways, Build my AI EPK and the close button are 44px tap targets, a tap at the centre of the close icon
// closes it and tells the server once, and a reload doesn't bring it back. No card when the server says no. The landing
// page's line above Sign Up offers the gift in English and Italian at every width, with no number.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111";
const posts = Array.from({ length: 12 }, (_, i) => ({ postId: `33333333-3333-4333-8333-3333333333${String(i + 10)}`, userId: "22222222-2222-4222-8222-222222222222", authorName: "Night Shift", content: `Post number ${i + 1}.`, createdAt: new Date(Date.UTC(2026, 11, 17, 12 - i)).toISOString(), audience: "public", isOwner: false, viewCount: 1 }));
const notice = { type: "gift", product: "founding", quantity: 1, name: "DanzStak", memberId: "", picture: "", preview: "", createdAt: new Date(Date.now() - 600e3).toISOString(), unread: true };
const want = {
  "en-US": { title: "Founding member gift", text: "A free AI EPK and AI profile are waiting for you.", go: "Build my AI EPK", close: "Close the founding member gift", bell: "Founding member gift: a free AI EPK and AI profile" },
  "it-IT": { title: "Regalo da membro fondatore", text: "Un AI EPK e un profilo AI gratis ti aspettano.", go: "Crea il mio AI EPK", close: "Chiudi il regalo da membro fondatore", bell: "Regalo da membro fondatore: un AI EPK e un profilo AI gratis" }
};

(async () => {
  const browser = await launch(), failures = [];
  const open = async ({ width, locale, answer, hash = "" }) => {
    const context = await browser.newContext({ viewport: { width, height: 844 }, locale, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
    await context.addInitScript(() => { try { localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {} });
    const page = await context.newPage(), errors = [], asked = { get: 0, closes: [] };
    page.on("pageerror", error => errors.push(String(error)));
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), p = new URL(request.url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
      if (p === "/founding" && request.method() === "POST") { asked.closes.push(JSON.parse(request.postData() || "{}")); return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify({ gift: true, show: false }) }); }
      if (p === "/founding") asked.get += 1;
      const body = p === "/auth/session" ? { authenticated: true, user: { sub: me, email: "me@example.test" } }
        : p === "/profiles" ? { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true, cloudProfile: true } }
        : p === "/founding" ? answer
        : p === "/notifications" ? { notifications: [] } : p === "/engagement-notifications" ? { notifications: [notice] }
        : p === "/secure-posts" ? { posts } : p === "/stories" ? { stories: [], reels: [] } : p === "/settings/posts" ? { hiddenPostIds: [] } : {};
      return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
    });
    await page.goto(`${base}/feed.html${hash}`, { waitUntil: "domcontentloaded" });
    return { context, page, errors, asked };
  };
  try {
    for (const [locale, words] of Object.entries(want)) for (const width of [320, 360, 390, 430, 1280]) {
      if (locale === "it-IT" && width !== 390) continue;
      const label = `${locale} ${width}px`, fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      const { context, page, errors, asked } = await open({ width, locale, answer: { gift: true, show: true } });
      try { await page.waitForSelector("#feed > [data-founding-card]", { timeout: 20000 }); }
      catch { failures.push(`${label}: no founding card in Mix`); await context.close(); continue; }
      await page.locator("#feed > article.post").first().waitFor({ timeout: 20000 }).catch(() => fail(false, "no posts loaded"));
      await page.waitForTimeout(500);
      const card = await page.evaluate(() => {
        const row = document.querySelector("#feed > [data-founding-card]"), box = row.querySelector(".mix-founding"), go = row.querySelector(".mix-founding__go"), close = row.querySelector(".mix-founding__close"), icon = close?.querySelector("svg");
        const r = box.getBoundingClientRect(), g = go.getBoundingClientRect(), c = close.getBoundingClientRect(), i = icon.getBoundingClientRect();
        const hit = document.elementFromPoint(i.left + i.width / 2, i.top + i.height / 2);
        return {
          first: document.querySelector("#feed").firstElementChild === row, cards: document.querySelectorAll("[data-founding-card]").length,
          title: row.querySelector(".mix-founding__title")?.textContent, text: row.querySelector(".mix-founding__text")?.textContent, go: go.textContent, href: go.getAttribute("href"), close: close.getAttribute("aria-label"),
          goH: g.height, closeW: c.width, closeH: c.height, iconMid: Math.abs((i.left + i.width / 2) - (c.left + c.width / 2)) <= 1 && Math.abs((i.top + i.height / 2) - (c.top + c.height / 2)) <= 1,
          hitClose: hit?.closest(".mix-founding__close") === close, inside: r.left >= 0 && r.right <= innerWidth + 0.5, closeInside: c.right <= r.right + 0.5 && c.top >= r.top - 0.5,
          overlap: !(c.bottom <= row.querySelector(".mix-founding__title").getBoundingClientRect().top || c.left >= row.querySelector(".mix-founding__title").getBoundingClientRect().right),
          sideways: document.documentElement.scrollWidth - innerWidth
        };
      });
      fail(card.first && card.cards === 1, `the card is first in Mix, once: ${JSON.stringify({ first: card.first, cards: card.cards })}`);
      fail(card.title === words.title, `title reads "${card.title}"`);
      fail(card.text === words.text, `text reads "${card.text}"`);
      fail(card.go === words.go && card.href === "epk.html", `Build my AI EPK reads "${card.go}" and opens "${card.href}"`);
      fail(card.close === words.close, `close is named "${card.close}"`);
      fail(card.goH >= 44, `Build my AI EPK is ${card.goH}px tall`);
      fail(card.closeW >= 44 && card.closeH >= 44, `close is ${card.closeW}×${card.closeH}px`);
      fail(card.iconMid && card.hitClose, "the close icon sits in the middle of its button, and its centre is the button");
      fail(card.inside && card.closeInside, "the card and its close button are inside the screen");
      fail(!card.overlap, "the close button doesn't cover the title");
      fail(card.sideways <= 0, `sideways scroll ${card.sideways}px`);
      // Owner 12 Dec ("UNISON throughout"): the same space above the first mark and under the last.
      await page.evaluate(fs.readFileSync(path.join(__dirname, "ink-gaps.js"), "utf8"));
      const gap = await page.evaluate(() => window.__ink(document.querySelector("#feed > [data-founding-card]")));
      fail(Math.abs(gap.top - gap.bottom) <= 1 && gap.top >= 11 && gap.bottom <= 15, `the same space top and bottom: ${JSON.stringify(gap)}`);
      // More posts load: the card stays first.
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(600); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
      fail(await page.evaluate(() => document.querySelector("#feed").firstElementChild?.matches("[data-founding-card]")), "the card stays first as posts load");
      if (width === 390 && locale === "en-US") await page.screenshot({ path: "docs/screenshots/founding-card-390.png" }).catch(() => {});
      // A tap at the centre of the close icon closes it and tells the server once.
      const point = await page.$eval(".mix-founding__close svg", node => { const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      if (width < 760) await page.touchscreen.tap(point.x, point.y); else await page.mouse.click(point.x, point.y);
      await page.waitForTimeout(400);
      fail(!(await page.$("[data-founding-card]")), "a centre tap on the close icon closes the card");
      fail(asked.closes.length === 1 && asked.closes[0]?.close === true, `closing told the server once: ${JSON.stringify(asked.closes)}`);
      // A reload in the same visit doesn't bring it back (the server also has it closed).
      const before = asked.get;
      await page.reload({ waitUntil: "domcontentloaded" }); await page.locator("#feed > article.post").first().waitFor({ timeout: 20000 }).catch(() => {}); await page.waitForTimeout(500);
      fail(!(await page.$("[data-founding-card]")) && asked.get === before, "no card after a reload, and no second ask");
      if (errors.length) fail(false, `page errors ${errors.join(" | ")}`);
      await context.close();
    }
    // The server says no: no card, nothing moves.
    for (const answer of [{ gift: false, show: false }, { gift: true, show: false }, {}]) {
      const { context, page, errors } = await open({ width: 390, locale: "en-US", answer });
      await page.locator("#feed > article.post").first().waitFor({ timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(700);
      if (await page.$("[data-founding-card]")) failures.push(`no card when the server answers ${JSON.stringify(answer)}`);
      if (errors.length) failures.push(`page errors ${errors.join(" | ")}`);
      await context.close();
    }
    // The bell: the founding notice, the DanzStak logo, a 44px row that opens the EPK builder, in English and Italian.
    for (const [locale, words] of Object.entries(want)) for (const width of [320, 360, 390, 430, 1280]) {
      if (locale === "it-IT" && width !== 390) continue;
      const label = `bell ${locale} ${width}px`;
      const { context, page, errors } = await open({ width, locale, answer: { gift: true, show: false }, hash: "#notifications" });
      try { await page.waitForSelector('.notification-row[data-kind="gift"]', { timeout: 20000 }); }
      catch { failures.push(`${label}: no founding notice in Notifications`); await context.close(); continue; }
      const row = await page.$eval('.notification-row[data-kind="gift"]', node => { const r = node.getBoundingClientRect(); return { text: node.querySelector(".ds-row__text")?.textContent.trim(), href: node.querySelector(".ds-row__target")?.getAttribute("href") || "", h: r.height, right: r.right, img: node.querySelector("img")?.getAttribute("src") || "" }; });
      if (row.text !== words.bell) failures.push(`${label}: the notice reads "${row.text}"`);
      if (!/epk\.html$/.test(row.href)) failures.push(`${label}: the notice opens "${row.href}", expected the EPK builder`);
      if (row.h < 44) failures.push(`${label}: the row is ${row.h}px tall`);
      if (row.right > width + 0.5) failures.push(`${label}: the row runs past the screen`);
      if (!/danzstak-logo/.test(row.img)) failures.push(`${label}: the picture is "${row.img}", not the DanzStak logo`);
      if (width === 390 && locale === "en-US") {
        const box = await page.$eval('.notification-row[data-kind="gift"] .ds-row__text', node => { const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        await Promise.all([page.waitForURL(/epk\.html/, { timeout: 10000 }).catch(() => failures.push(`${label}: a centre tap did not open the EPK builder`)), page.touchscreen.tap(box.x, box.y)]);
      }
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await context.close();
    }
    // The landing page, signed out, places open: the line right above Sign Up offers the gift; no number, no price.
    for (const [locale, line] of [["en-US", "Founding members get a free AI EPK and AI profile. Sign up free."], ["it-IT", "I membri fondatori ricevono gratis un AI EPK e un profilo AI. Iscriviti gratis."]]) for (const width of [320, 360, 390, 430, 1280]) {
      const label = `landing ${locale} ${width}px`;
      const context = await browser.newContext({ viewport: { width, height: 844 }, locale, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
      await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, locale);
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        if (p === "/auth/session") return route.fulfill({ status: 401, contentType: "application/json", headers, body: JSON.stringify({ authenticated: false }) });
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(p === "/signup/status" ? { open: true, left: 219 } : {}) });
      });
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      try { await page.waitForSelector("#signupPlaces:not([hidden])", { timeout: 15000 }); }
      catch { failures.push(`${label}: no line above Sign Up`); await context.close(); continue; }
      const seen = await page.evaluate(() => { const p = document.getElementById("signupPlaces").getBoundingClientRect(), b = document.getElementById("signupBtn").getBoundingClientRect(); return { text: document.getElementById("signupPlaces").textContent.trim(), above: p.bottom <= b.top + 1, inside: p.left >= 0 && p.right <= innerWidth + 0.5, sideways: document.documentElement.scrollWidth - innerWidth }; });
      if (seen.text !== line) failures.push(`${label}: the line reads "${seen.text}"`);
      if (/\d/.test(seen.text)) failures.push(`${label}: a number in print`);
      if (!seen.above || !seen.inside) failures.push(`${label}: the line isn't right above Sign Up, inside the screen: ${JSON.stringify(seen)}`);
      if (seen.sideways > 0) failures.push(`${label}: sideways scroll ${seen.sideways}px`);
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("Founding card: ok (first in Mix at 320-1280px, English and Italian; 44px Build and close; a centre tap on the icon closes it once; the bell opens the EPK builder; the landing line above Sign Up).");
})().catch(error => { console.error(error); process.exitCode = 1; });
