"use strict";
// The search guides (owner approved the page map 25 Dec 2026) in the browser. At 320/360/390/430 (touch) and 1280:
// nothing sideways, the logo and every picture load, the page's stylesheet loads, every green button and related link is at
// least 44px, inside the screen and reached by a tap at its centre, a table never hides a column, and there are no page errors.
// Support, signed out: the page stays put instead of sending the visitor to the homepage.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const GUIDES = ["epk-builder", "how-to-make-an-epk", "music-business-network", "dj-gigs", "how-to-get-booked", "find-venues-for-bands", "plan-a-band-tour", "sell-band-merch"];
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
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
      for (const name of GUIDES) {
        await page.goto(`${base}/${name}.html`, { waitUntil: "networkidle" });
        const where = `${name} ${width}px`;
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${where}: nothing sideways`);
        // White paper in Day (owner 1 Jan 2027); Night and the other looks are read in guide-pages-look.cjs.
        assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(255, 255, 255)", `${where}: the page's stylesheet loads`);
        for (const image of await page.locator("main img").all()) { await image.scrollIntoViewIfNeeded(); await image.evaluate(node => node.decode()); }
        const tables = await page.$$eval(".howto-table", boxes => boxes.map(box => box.scrollWidth - box.clientWidth));
        assert.ok(tables.every(extra => extra <= 1), `${where}: tables fit (${tables})`);
        const targets = page.locator(".howto-go, .howto-rel a"); assert.ok(await targets.count() >= 4, `${where}: a button and three related links`);
        for (const target of await targets.all()) {
          await target.scrollIntoViewIfNeeded();
          const box = await target.boundingBox();
          assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${where}: ${await target.textContent()} is ${box.height}px and inside the screen`);
          assert.ok(await target.evaluate((node, [x, y]) => node.contains(document.elementFromPoint(x, y)), [box.x + box.width / 2, box.y + box.height / 2]), `${where}: the centre reaches ${await target.textContent()}`);
        }
        if (process.env.DANZSTAK_SCREENSHOTS && [390, 1280].includes(width)) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: path.join(process.env.DANZSTAK_SCREENSHOTS, `${name}-${width}.png`), fullPage: true }); }
      }
      await page.route("https://api.danzstak.com/**", route => route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, body: "{}" }));
      await page.goto(`${base}/support.html`, { waitUntil: "networkidle" }); await page.waitForTimeout(800);
      assert.equal(new URL(page.url()).pathname, "/support.html", `${width}px: Support stays open signed out`);
      assert.ok(await page.getByText("No account, or can't sign in?").isVisible(), `${width}px: Support says how to write without an account`);
      const where = `${width}px`;
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log("Search guides in the browser: 8 pages, 320-1280 nothing sideways, pictures load, 44px targets; Support stays open signed out.");
})().catch(error => { console.error(error); process.exit(1); });
