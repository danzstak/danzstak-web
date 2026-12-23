"use strict";
// Sigmund does what he's asked, however it's said (owner 23 Dec 2026: "make sigmund more ai like"). From Mix, in the member's own
// words: he goes and does it, or says he can't yet and offers the right screen; a question still gets an answer. API mocked.
// 320/360/390/430 and 1280 px, English and Italian, every tap on the centre.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8188").replace(/\/$/, "");
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE" }, body: JSON.stringify(body) });
const me = "11111111-1111-4111-8111-111111111111", open = { en: "Open it", it: "Apri" };
const ASKS = { "yo fix my page up it looks sad": { do: "clean_profile", from: "" }, "make me a new epk with my fb stuff": { do: "make_epk", from: "facebook" }, "put my friday show in events": { do: "event", from: "" }, "what is a rider": { do: "none", from: "" } };
async function tap(locator, label) {
  await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `${label}: at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const at = [box.x + box.width / 2, box.y + box.height / 2];
  assert.equal(await locator.evaluate((el, [x, y]) => { const hit = document.elementFromPoint(x, y); return el.contains(hit) ? "" : hit?.className || hit?.tagName || "off screen"; }, at), "", `${label}: nothing covers the centre`);
  await locator.page().mouse.click(...at);
}
(async () => {
  const { cleanTask } = await import("../infrastructure/auth-api/sigmund-do.mjs");
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  for (const lang of langs) for (const width of widths) {
    const label = `${width}px ${lang}`, errors = [];
    const ctx = await browser.newContext({ locale: lang === "it" ? "it-IT" : "en-US", viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, reducedMotion: "reduce" }), page = await ctx.newPage();
    page.on("pageerror", error => errors.push(error.message)); await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), p = new URL(request.url()).pathname, body = (request.postData() || "").startsWith("{") ? JSON.parse(request.postData()) : {};
      if (request.method() === "OPTIONS") return route.fulfill({ ...json({}), status: 204, body: "" });
      if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
      if (p === "/profiles") return route.fulfill(json({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift" } }));
      if (p === "/secure-posts") return route.fulfill(json({ posts: [] }));
      if (["/epk/ai", "/profile/ai", "/shop/ai"].includes(p)) return route.fulfill(json({ available: true, owned: true, sigmundBuilds: true, draftsLeftToday: 3, totalCents: 630, redesigns: { usesLeft: 3 } }));
      if (p === "/sigmund") return route.fulfill(json({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30 }));
      if (p === "/sigmund/chat" && body.question) { assert.equal(body.tasks, true, "the page says it can act"); return route.fulfill(json({ ...(cleanTask(ASKS[body.question], lang) || { answer: "What a venue agrees to give you.", confidence: "likely" }), sources: [], asksLeftToday: 30 })); }
      return route.fulfill(json({}));
    });
    const ask = async words => { await page.goto(`${baseUrl}/feed.html`, { waitUntil: "domcontentloaded" }); await tap(page.locator(".sigmund-button"), "Sigmund"); await page.locator(".sigmund-panel[open]").waitFor(); await page.locator(".sigmund-panel textarea:enabled").first().fill(words); await tap(page.locator(".sigmund-panel form button[type=submit]"), "Send"); };
    const [clean, epk, event, question] = Object.keys(ASKS);
    await ask(clean); await page.waitForURL(/\/profile\.html/); await page.locator(".sigmund-cleanup").waitFor({ timeout: 20000 });
    await ask(epk); await page.waitForURL(/\/epk\.html/); await page.locator(".sigmund-sort .ds-btn-primary").first().waitFor({ timeout: 20000 });
    await ask(event); const link = page.locator("a.sigmund-drive-button"); await link.waitFor(); assert.equal(await link.textContent(), open[lang]);
    assert.equal(await page.evaluate(() => document.querySelector(".sigmund-panel").scrollWidth > document.querySelector(".sigmund-panel").clientWidth + 1), false, `${label}: no sideways scroll`);
    await tap(link, `${label} open`); await page.waitForURL(/view=events/);
    await ask(question); await page.getByText("What a venue agrees to give you.").waitFor(); assert.equal(await page.locator("a.sigmund-drive-button").count(), 0, `${label}: a question is answered`);
    assert.deepEqual(errors, [], `${label}: page errors`); await ctx.close(); console.log(`ok ${label}`);
  }
  await browser.close(); console.log("Sigmund does what he's asked: browser checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
