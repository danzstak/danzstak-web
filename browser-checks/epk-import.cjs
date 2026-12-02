"use strict";
// Fill the builder from the artist's own EPK PDF (owner 2026-12-02): after the PDF is under "Already have an EPK?", one
// button (44px, centre tap) reads it and fills only the empty boxes; the artist's own words stay; booker boxes too.
// 320/360/390/430, English and Italian. Serves the repository's own files; nothing reaches the web.
// Run: node browser-checks/epk-import.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const widths = (process.env.WIDTHS || "320,360,390,430").split(",").map(Number);
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const kit = { artistName: "Cold Harbour", shortPitch: "My own pitch.", media: [{ id: "p", key: "epk/aaaaaaaaaaaaaaaaaaaaaaaa/11111111-1111-4111-8111-111111111111.pdf", role: "epk-pdf", name: "EPK.pdf", public: true, contentType: "application/pdf", url: "https://media.example.com/epk.pdf" }] };
const imported = { kit: { artistName: "Cold Harbour", shortPitch: "Their pitch from the PDF.", shortBio: "A four-piece from Leeds.", bio: "Formed in Leeds in 2021.", stats: [{ value: "650+", label: "Average headline draw" }], releases: ["Salt in the Wires, LP, 2026"], musicLinks: [{ label: "Bandcamp", url: "https://coldharbour.bandcamp.com" }], availableFor: ["Spring tour"] } };

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const width of widths) for (const locale of width === 390 ? ["en-US", "it-IT"] : ["en-US"]) {
      const ctx = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block", hasTouch: true, isMobile: true, locale });
      const page = await ctx.newPage(), errors = [], bodies = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${baseUrl}/**`, route => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), p = new URL(request.url()).pathname;
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST" } });
        if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
        if (p === "/epk") return route.fulfill(json({ kit, publicId: "", published: false }));
        if (p === "/epk/import") { bodies.push(JSON.parse(request.postData() || "{}")); return route.fulfill(json(imported)); }
        return route.fulfill(json({}));
      });
      await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true, null, { timeout: 15000 });
      const button = page.locator("#epkImportPdf");
      await button.waitFor({ state: "visible", timeout: 5000 });
      if (locale === "it-IT") assert.match(await button.innerText(), /Compila il mio EPK dal PDF/);
      await button.scrollIntoViewIfNeeded();
      const box = await button.boundingBox(); assert.ok(box.height >= 44, `${width}: ${box.height}px`);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction(() => document.getElementById("shortBio").value !== "", null, { timeout: 5000 });
      assert.deepEqual(bodies[0], { mediaKey: kit.media[0].key }, "the uploaded PDF's own key");
      const values = await page.evaluate(() => Object.fromEntries(["shortPitch", "shortBio", "bio", "bookerStats", "releases", "musicLinks", "availableFor"].map(id => [id, document.getElementById(id).value])));
      assert.equal(values.shortPitch, "My own pitch.", `${width}: the artist's own words stay`);
      assert.equal(values.shortBio, "A four-piece from Leeds."); assert.equal(values.bookerStats, "650+ | Average headline draw");
      assert.equal(values.musicLinks, "Bandcamp | https://coldharbour.bandcamp.com"); assert.equal(values.availableFor, "Spring tour");
      assert.match(await page.locator(".epk-import-status").innerText(), locale === "it-IT" ? /Ho compilato \d+ sezioni/ : /Filled \d+ sections from your PDF/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(overflow <= 0, `${width}: overflow ${overflow}`);
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`${width}px ${locale}: filled from the PDF`);
    }
    console.log("EPK import: Fill my EPK from my PDF (44px, centre tap) sends the uploaded PDF's key and fills only the empty boxes, booker boxes too; the artist's own words stay; Italian; 320-430.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
