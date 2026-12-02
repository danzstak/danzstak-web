"use strict";
// Profile first (owner 2026-12-02: "The first time after sign up users should land on their profile page and have them build
// their profiles after that every login should go to the mix but only if their profiles are more than 75% done"). Signing
// in (the landing page with a live session) with a profile 3 of 8 done lands on the profile, where a card says 38% done,
// lists what's missing and opens Edit profile (44px, centre tap); with 6 of 8 it lands in Mix; a page the member was
// sent back to still wins. 320/390px. Serves the repository's own files; nothing reaches the web.
// Run: node browser-checks/profile-first.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const me = "11111111-1111-4111-8111-111111111111";
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const half = { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "Oakland punk." }; // 3 of 8
const most = { ...half, picture: "https://media.example.com/p.jpg", cover: "https://media.example.com/c.jpg", location: "Oakland" }; // 6 of 8

async function open(browser, width, profile) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block", isMobile: true, hasTouch: true });
  await context.route(`${baseUrl}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname === "/" ? "/index.html" : new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await context.route("https://media.example.com/**", route => route.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>' }));
  await context.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" } });
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
    if (p === "/profiles") return route.fulfill(json({ profile }));
    if (p === "/secure-posts" || p === "/posts") return route.fulfill(json({ posts: [] }));
    return route.fulfill(json({}));
  });
  return context;
}

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const width of [320, 390]) {
      // 3 of 8: the profile, with the card.
      let context = await open(browser, width, half), page = await context.newPage();
      const errors = []; page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/profile\.html/, { timeout: 15000 });
      const card = page.locator(".profile-progress");
      await card.waitFor({ timeout: 15000 });
      assert.match(await card.locator("h2").innerText(), /38% done/, `${width}: 38%`);
      assert.deepEqual(await card.locator(".profile-progress__missing li").allInnerTexts(), ["Profile photo", "Cover photo", "Home town", "+2"], `${width}: three missing parts, then +2 (the card stays short under the tabs)`);
      assert.equal(await page.locator(".profile-progress__bar").getAttribute("aria-valuenow"), "38");
      assert.doesNotMatch(page.url(), /finish=1/, `${width}: the address is tidied`);
      const go = card.locator(".profile-progress__go"); await go.scrollIntoViewIfNeeded();
      const box = await go.boundingBox(); assert.ok(box.height >= 44, `${width}: Finish my profile is 44px`);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.locator(".edit-profile-panel").waitFor({ state: "visible", timeout: 5000 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: no sideways scroll`);
      assert.deepEqual(errors, []);
      await context.close();
      // 6 of 8: Mix.
      context = await open(browser, width, most); page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/feed\.html/, { timeout: 15000 });
      await context.close();
      // A page the member was sent back to (signed-out link) still wins.
      context = await open(browser, width, half); page = await context.newPage();
      await page.addInitScript(() => { try { sessionStorage.setItem("danzstak_return_to", "/booking.html"); } catch {} });
      await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/booking\.html/, { timeout: 15000 });
      await context.close();
      console.log(`${width}px: under 75% → profile with the card; 75%+ → Mix; a return page wins`);
    }
    console.log("Profile first: signing in lands on the profile under 75% (38% card, what's missing, Finish my profile opens Edit profile), in Mix from 75%; a return page still wins; 320/390px.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
