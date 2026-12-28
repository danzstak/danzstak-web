"use strict";
// The Server tab (docs/tasks/93-sigmund-screen-link.md; owner 28 Dec 2026: "needs a client side link to control sigmund server", "the pwa", "a client tab that taps the
// server"). An account that runs a Sigmund Server has a seventh tab and a Menu row that open its laptop; everyone else has the six tabs as before.
const assert = require("node:assert/strict"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, ""), channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
(async () => {
  const browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  async function open(width, has, file = "feed.html?view=feed", kept = false) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: width < 700, hasTouch: width < 700, serviceWorkers: "block" }), page = await context.newPage(), errors = []; page.on("pageerror", error => errors.push(error.message));
    if (kept) await context.addInitScript(() => localStorage.setItem("danzstak_has_server", "1"));
    await page.route("https://api.danzstak.com/**", route => { const { pathname } = new URL(route.request().url()); return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(pathname === "/ops/me" ? { owner: false, ...(has ? { server: true } : {}) } : pathname === "/auth/session" ? { authenticated: true, user: { sub: "m1", email: "a@example.test" } } : /^\/profiles?$/.test(pathname) ? { profile: { memberId: "m1", name: "Rust Choir", handle: "rustchoir", username: "rustchoir", isOwner: true, cloudProfile: true } } : {}) }); });
    await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" }); return { context, page, errors };
  }
  const tabs = page => page.evaluate(() => [...document.querySelectorAll("nav.ds-mobile-nav a[data-tab]")].map(link => { const box = link.getBoundingClientRect(); return { id: link.dataset.tab, w: box.width, h: box.height }; }));
  try {
    for (const width of [320, 360, 390, 430]) {
      const { context, page, errors } = await open(width, true); await page.locator('nav.ds-mobile-nav a[data-tab="server"]').waitFor({ timeout: 15000 });
      const seen = await tabs(page); assert.deepEqual(seen.map(tab => tab.id), ["mix", "hq", "events", "bazaar", "sync", "server", "menu"], `${width}`); assert.ok(seen.every(tab => tab.w >= 44 && tab.h >= 44), `${width}: 44px ${JSON.stringify(seen)}`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.equal(await page.locator('nav.ds-mobile-nav a[data-tab="server"]').getAttribute("aria-label"), "Sigmund Server"); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/server-tab-${width}.png` });
      // The Menu tab still opens the menu, and the row is in it; the Server tab goes to the laptop.
      const at = async id => { const box = await page.locator(`nav.ds-mobile-nav a[data-tab="${id}"] svg`).boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); };
      await at("menu"); await page.locator("#menuServerLink").waitFor({ state: "visible" }); assert.ok((await page.locator("#menuServerLink").boundingBox()).height >= 44); await at("menu");
      await at("server"); await page.waitForURL(url => url.pathname.endsWith("/sigmund-server.html") && url.hash === "#screen", { timeout: 8000 }); assert.deepEqual(errors, []); await context.close();
    }
    // Another page has the tab at once, from what this device was told; an account without a server loses it, tab and row.
    const other = await open(390, true, "bazaar.html", true); await other.page.locator('nav.ds-mobile-nav a[data-tab="server"]').waitFor({ timeout: 15000 }); await other.context.close();
    const none = await open(390, false, "feed.html?view=feed", true); await none.page.waitForFunction(() => document.querySelector("nav.ds-mobile-nav[data-app-tabs]") && !document.querySelector('a[data-tab="server"]') && localStorage.getItem("danzstak_has_server") === null, null, { timeout: 15000 });
    assert.equal((await tabs(none.page)).length, 6); assert.equal(await none.page.evaluate(() => getComputedStyle(document.getElementById("menuServerLink")).display), "none", "never drawn for anyone else"); await none.context.close();
    // On a computer the Menu stands at the side: the row is there without a tap.
    const wide = await open(1280, true); await wide.page.locator("#menuServerLink").waitFor({ state: "visible", timeout: 15000 }); await wide.context.close();
    console.log("The Server tab opens the band's own laptop, only for an account that has one: ok");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
