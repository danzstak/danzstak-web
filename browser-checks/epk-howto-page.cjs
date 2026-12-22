"use strict";
// How to make an EPK, how-to-make-an-epk.html (owner approved 20 Dec 2026). At 320/360/390/430 (touch) and 1280:
// nothing sideways, the logo loads, both green "Build your EPK free" buttons are 44px, inside the screen, their centre
// reaches them and they open the EPK Builder; no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

(async () => {
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) {
      const touch = width < 900;
      const context = await browser.newContext({ viewport: { width, height: touch ? 760 : 900 }, hasTouch: touch, isMobile: touch });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.origin !== base) return route.abort();
        const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
        if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
      });
      await page.goto(`${base}/how-to-make-an-epk.html`, { waitUntil: "networkidle" });
      const where = `${width}px`;
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${where}: nothing sideways`);
      assert.equal(await page.locator("h1").textContent(), "How to make an EPK", `${where}: title`);
      assert.equal(await page.evaluate(() => !!document.querySelector("img.howto-logo")?.naturalWidth), true, `${where}: logo loads`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(11, 11, 12)", `${where}: the page's stylesheet loads`);
      const go = page.locator(".howto-go");
      assert.equal(await go.count(), 2);
      for (const index of [0, 1]) {
        const button = go.nth(index);
        await button.scrollIntoViewIfNeeded();
        const box = await button.boundingBox();
        assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${where}: button ${index + 1} is 44px and inside the screen`);
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        assert.ok(await page.evaluate(([px, py, i]) => document.elementFromPoint(px, py)?.closest(".howto-go") === document.querySelectorAll(".howto-go")[i], [x, y, index]), `${where}: centre reaches button ${index + 1}`);
        assert.equal(await button.getAttribute("href"), "/epk.html");
      }
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log("EPK how-to page in the browser: 320-1280 nothing sideways, logo, two 44px buttons to the EPK Builder.");
})().catch(error => { console.error(error); process.exit(1); });
