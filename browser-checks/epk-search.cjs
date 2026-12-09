"use strict";
// EPK search on the EPK page (owner 2026-11-30: "should say search EPK not people"). Real browser at 320/360/390/430px,
// English and Italian: the top box says "Search EPKs"; a tap on its centre opens the search; typing a genre lists the
// published EPKs as rows (picture or initial, act, genres and town) that open the EPK; nothing scrolls sideways.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const results = [{ publicId: "eroticon-epk2", name: "Eroticon", genres: ["Electronic", "House", "Techno"], hometown: "San Francisco", pitch: "", verified: true, url: "https://danzstak.com/e/eroticon-epk2", picture: "" },
  { publicId: "sleeping-dragon", name: "Sleeping Dragon Records", genres: ["Techno"], hometown: "Berlin", pitch: "", verified: false, url: "https://danzstak.com/e/sleeping-dragon", picture: "" }];
(async () => {
  const browser = await launch();
  try {
    for (const [lang, label, placeholder] of [["en", "Search EPKs", "Act, genre or town"], ["it", "Cerca EPK", "Artista, genere o città"]]) for (const width of [320, 360, 390, 430]) {
      const tag = `${lang} ${width}px`;
      const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: "block", locale: lang === "it" ? "it-IT" : "en-US" });
      const page = await context.newPage(), errors = [], asked = [];
      page.on("pageerror", error => errors.push(error.message));
      if (lang === "it") await page.addInitScript(() => { try { localStorage.setItem("danzstak_language", "it"); } catch {} });
      await page.route(`${base}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url());
        if (url.pathname === "/epk/search") { asked.push(url.searchParams.get("q")); return route.fulfill({ json: { results }, headers: { "access-control-allow-origin": "*" } }); }
        if (url.pathname.startsWith("/epk/public/")) return route.fulfill({ json: { kit: { artistName: "Eroticon", genres: ["Techno"], hometown: "San Francisco", shortBio: "Techno." } } });
        return route.fulfill({ status: 401, json: { error: "Authentication required" } });
      });
      await page.goto(`${base}/epk.html`, { waitUntil: "networkidle" });
      const button = page.locator(".ds-top-search-button");
      await button.waitFor();
      await page.waitForFunction(text => document.querySelector(".ds-top-search-placeholder")?.textContent === text, label, { timeout: 8000 }).catch(() => {});
      assert.equal((await page.textContent(".ds-top-search-placeholder")).trim(), label, `${tag}: the box says what it searches`);
      const box = await button.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      const input = page.locator("dialog.ds-top-search[open] input");
      await input.waitFor();
      assert.equal(await input.getAttribute("placeholder"), placeholder, `${tag}: the field says what to type`);
      await input.fill("tech");
      await page.locator(".ds-epk-result").first().waitFor({ timeout: 5000 });
      assert.deepEqual(asked.at(-1), "tech");
      const rows = await page.$$eval(".ds-epk-result", nodes => nodes.map(node => ({ href: node.getAttribute("href"), text: node.textContent, height: node.getBoundingClientRect().height })));
      assert.deepEqual(rows.map(row => row.href), ["/e/eroticon-epk2", "/e/sleeping-dragon"], `${tag}: rows open the EPK`);
      assert.match(rows[0].text, /Eroticon\s*✓.*Electronic · House · Techno · San Francisco/, `${tag}: act, tick, genres and town`);
      assert.ok(rows.every(row => row.height >= 56), `${tag}: rows are full-size targets`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${tag}: sideways scroll`);
      if (process.env.DANZSTAK_CAPTURE_DIR) await page.screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `epk-search-${lang}-${width}.png`) });
      assert.deepEqual(errors, [], `${tag}: page errors`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("EPK search in the EPK builder's bar (a sent EPK has no bar, owner 9 Dec): 'Search EPKs' (and Italian), centre tap opens it, typing lists published EPKs as rows that open each EPK (320-430px).");
})().catch(error => { console.error(error); process.exit(1); });
