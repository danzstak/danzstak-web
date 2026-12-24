"use strict";
// Admin → Reports, the automatic safety check (MEDIA-SAFETY; assets/ops-safety.js). At 320/360/390/430 (touch) and 1280,
// English and Italian, fixtures only, harmless grey pictures: nothing opens until Show it; Put it back is one tap; Take it
// down and Pause take two; a possible minor has no picture, no Put back and no Take down; 44px, nothing off the screen.
const hundredth = value => Math.round(value * 100) / 100; // Edge can measure a 44px button as 43.99995
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "https://review.danzstak.test", bucket = "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ops-safety");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const member = { id: "22222222-2222-4222-8222-222222222222", name: "Night Shift", handle: "night" }, at = "2026-12-24T20:00:00.000Z", id = n => String(n).repeat(40);
const row = (n, more) => ({ id: id(n), kind: "picture", status: "waiting", place: "sync", label: "Explicit Nudity", sure: 96, minor: false, hidden: true, video: false, at, text: "", postId: "", view: "", member, ...more });
const ROWS = [
  row(1, { place: "profile", minor: true }), row(2, { view: `${bucket}/quarantine/a.jpg?signed=1` }),
  row(3, { kind: "words", place: "post", label: "drugs", sure: 0, hidden: false, text: "Weed for sale, hit me up", postId: "33333333-3333-4333-8333-333333333333" }),
  row(4, { kind: "words", place: "item", label: "drugs", sure: 0, hidden: false, text: "Edibles, discreet shipping" }), row(5, { status: "back" })
];

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const lang of ["en", "it"]) {
      const it = lang === "it", touch = width < 900;
      const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: it ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
      await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
      const page = await context.newPage(), errors = [], sent = [], opened = [];
      page.on("pageerror", error => errors.push(error.message));
      await context.route("**/*", async route => {
        const request = route.request(), url = new URL(request.url());
        const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" };
        const reply = (data, code = 200) => route.fulfill({ status: code, headers: cors, body: JSON.stringify(data) });
        if (url.origin === bucket) { opened.push(url.pathname); return route.fulfill({ status: 200, contentType: "image/jpeg", body: fs.readFileSync("infrastructure/safety/hidden.jpg") }); }
        if (url.hostname === "api.danzstak.com") {
          if (request.method() === "OPTIONS") return reply({});
          if (url.pathname === "/ops/me") return reply({ owner: true });
          if (url.pathname === "/ops/reports") return reply({ reports: [], open: 4, safety: ROWS.filter(one => !sent.some(body => body.safetyId === one.id && one.id !== id(1))) });
          if (url.pathname === "/ops/report") { const body = JSON.parse(request.postData() || "{}"); sent.push(body); return reply({ done: body.action }); }
          return reply({ error: "Authentication required." }, 401);
        }
        if (url.origin !== base) return route.abort();
        const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
        if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
      });
      await page.goto(`${base}/ops.html#reports`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".ops-safety", { timeout: 10000 });
      const label = `${width}px ${lang}`, rows = page.locator(".ops-safety"), tap = async node => { await node.scrollIntoViewIfNeeded(); await (touch ? node.tap() : node.click()); };
      assert.equal(await rows.count(), 5, label);
      assert.equal(opened.length, 0, `${label}: no picture is fetched until he asks`);
      // A possible minor: no picture, no Put back, no Take down.
      const locked = rows.nth(0);
      assert.match(await locked.innerText(), it ? /meno di 18 anni/ : /under 18/);
      assert.equal(await locked.locator("img, video").count(), 0);
      assert.ok(!(it ? /Mostra|Rimettilo|Rimuovi/ : /Show it|Put it back|Take it down/).test(await locked.innerText()), `${label}: locked`);
      assert.equal(await rows.nth(4).locator("button").count(), 0, "a decided one has no buttons");
      for (const node of await page.locator(".ops-safety .ops-report__actions > *").all()) { const box = await node.boundingBox(); assert.ok(hundredth(box.height) >= 44 && box.x >= 0 && box.x + box.width <= width + 0.5, `${label}: 44px and on the screen`); }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${label}: nothing overflows`);
      await page.evaluate(() => document.querySelector(".ops-safety").scrollIntoView({ block: "start" }));
      if ([320, 390, 1280].includes(width)) await page.screenshot({ path: path.join(output, `list-${width}-${lang}.png`) });
      // Show it, then hide it.
      const photo = rows.nth(1), buttons = photo.locator("button");
      await tap(buttons.nth(0));
      await page.waitForFunction(() => document.querySelector(".ops-safety__view img")?.naturalWidth > 0, null, { timeout: 5000 });
      assert.equal(opened.length, 1);
      await tap(buttons.nth(0));
      assert.equal(await page.locator(".ops-safety__view img").count(), 0);
      // Take down and pause: two taps.
      await tap(buttons.nth(3)); assert.equal(sent.length, 0, "the first tap only asks");
      await tap(buttons.nth(3)); await page.waitForFunction(() => document.querySelectorAll(".ops-safety").length === 4, null, { timeout: 5000 });
      assert.deepEqual([sent[0].safetyId, sent[0].action], [id(2), "pause"]);
      // Words: It's fine is one tap.
      await tap(rows.nth(1).locator("button").nth(0)); await page.waitForFunction(() => document.querySelectorAll(".ops-safety").length === 3, null, { timeout: 5000 });
      assert.deepEqual([sent[1].safetyId, sent[1].action], [id(3), "ok"]);
      assert.deepEqual(errors, [], label);
      await context.close();
      console.log(`ok ${label}`);
    }
  } finally { await browser.close(); }
  console.log("Safety check in Admin: ok (320/360/390/430/1280, English and Italian)");
})().catch(error => { console.error(error); process.exit(1); });
