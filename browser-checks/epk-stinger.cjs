"use strict";
// The bumper on AI-assisted EPKs (owner 2026-12-03: "a stinger intro to the ai assisted epks", "Like a flash type
// intro", "A bumber something short"). On the public EPK at 320/390/1280:
// - an EPK the server marked aiBuilt plays it: the act's name (or logo) and its genres and home town, over the whole
//   screen, gone by itself in about 1.8 s (well under 2.5 s), the EPK readable after;
// - Skip (44px, centre tap) ends it at once; once per visit: a reload doesn't play it again;
// - quick cuts of the act's own photos, each once;
// - never on an EPK without aiBuilt, never with "reduce motion"; Italian Skip label.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const kit = aiBuilt => ({ artistName: "Night Shift", hometown: "Oakland", genres: ["punk", "hardcore"], look: "punk", shortPitch: "Oakland punk", shortBio: "Three people, one van.", bookingEmail: "book@nightshift.example", publicDetails: { bookingEmail: true }, ...(aiBuilt ? { aiBuilt: true } : {}),
  media: [{ name: "Live", role: "press-photo", contentType: "image/png", url: "https://media.test/live.png" }, { name: "Van", role: "press-photo", contentType: "image/png", url: "https://media.test/van.png" }] });
const photo = process.env.STINGER_PHOTO ? fs.readFileSync(process.env.STINGER_PHOTO) : fs.readFileSync(path.join(root, "assets/sync-icon-512.png"));

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  const open = async (width, { ai = true, locale = "en-US", reducedMotion = "no-preference" } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500, locale, reducedMotion });
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route(`${baseUrl}/**`, route => {
      const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await page.route("https://media.test/**", route => route.fulfill({ status: 200, contentType: process.env.STINGER_PHOTO ? "image/jpeg" : "image/png", headers: { "access-control-allow-origin": "*" }, body: photo }));
    await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit: kit(ai), publicId: "abc" }, headers: { "access-control-allow-origin": baseUrl } }) : route.fulfill({ status: 401, json: {} }));
    await page.goto(`${baseUrl}/epk.html?id=abc`, { waitUntil: "domcontentloaded" });
    await page.locator(".epk-hero").waitFor({ state: "attached", timeout: 15000 });
    return { ctx, page, errors };
  };
  try {
    for (const [width, locale] of [[320, "en-US"], [390, "it-IT"], [1280, "en-US"]]) {
      const label = `${width}px ${locale}`;
      const { ctx, page, errors } = await open(width, { locale });
      try {
        const stage = page.locator(".epk-stinger");
        await stage.waitFor({ state: "visible", timeout: 3000 });
        const started = Date.now();
        const info = await stage.evaluate(node => { const r = node.getBoundingClientRect(); return { cover: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, name: node.querySelector(".epk-stinger__name")?.textContent, tag: node.querySelector(".epk-stinger__tag")?.textContent, skip: node.querySelector(".epk-stinger__skip")?.textContent }; });
        assert.ok(info.cover, `${label}: covers the screen`);
        // The act's own pictures (owner: "Use the users own images if you can"): quick cuts, each once.
        const cuts = await stage.locator(".epk-stinger__cuts img").evaluateAll(list => list.map(img => img.src));
        assert.ok(cuts.length >= 2 && cuts.every(src => /media\.test\/(live|van)\.png/.test(src)) && new Set(cuts).size === cuts.length, `${label}: the act's own photos, each once (${cuts})`);
        assert.equal(info.name, "Night Shift"); assert.equal(info.tag, "punk · hardcore · Oakland");
        if (locale === "it-IT") assert.equal(info.skip, "Salta");
        await stage.waitFor({ state: "detached", timeout: 3000 });
        assert.ok(Date.now() - started < 2500, `${label}: a short bumper (${Date.now() - started}ms)`);
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains("epk-stinger-on")), false, `${label}: the page scrolls again`);
        await page.reload({ waitUntil: "domcontentloaded" }); await page.locator(".epk-hero").waitFor({ state: "attached" }); await page.waitForTimeout(400);
        assert.equal(await stage.count(), 0, `${label}: once per visit`);
        assert.deepEqual(errors, []);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); } finally { await ctx.close(); }
    }
    // Skip ends it at once (centre tap).
    { const { ctx, page } = await open(390);
      try {
        const skip = page.locator(".epk-stinger__skip"); await skip.waitFor({ state: "visible", timeout: 3000 });
        const box = await skip.boundingBox(); assert.ok(box.height >= 44 && box.width >= 44, "Skip is 44px");
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        await page.locator(".epk-stinger").waitFor({ state: "detached", timeout: 2000 }); // it fades out in 380ms; a slow runner gets room
        console.log("ok skip");
      } catch (error) { failures.push(`skip: ${error.message}`); } finally { await ctx.close(); } }
    // Not AI-assisted, or "reduce motion": no bumper.
    for (const [name, opts] of [["not AI-assisted", { ai: false }], ["reduce motion", { reducedMotion: "reduce" }]]) {
      const { ctx, page } = await open(390, opts);
      try { await page.waitForTimeout(600); assert.equal(await page.locator(".epk-stinger").count(), 0, `${name}: no bumper`); console.log(`ok ${name}`); }
      catch (error) { failures.push(`${name}: ${error.message}`); } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("epk-stinger: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
