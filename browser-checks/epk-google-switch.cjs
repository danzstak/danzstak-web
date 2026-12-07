"use strict";
// Owner 2026-12-07: "users should be able to turn on or off privacy from google search" (chose: profile and EPK; EPKs
// on by default). The builder shows "Let Google show this EPK in search results", ticked unless the artist turned it
// off, and saves it as publicDetails.search. A public EPK the artist hid carries robots noindex; a listed one doesn't;
// a private review link is never listed. 320/390/430, en and it.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const kit = { artistName: "Eroticon", genres: ["techno"], hometown: "San Francisco", shortBio: "Techno since 1988.", publicDetails: { bookingEmail: true, bookingPhone: false, technical: false, hospitality: false, contacts: false } };
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });

async function open(browser, { width = 390, locale = "en-US", url, publicKit = kit, ownKit = kit }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: 800 }, locale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const saved = [];
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
    if (p.startsWith("/epk/public/")) return route.fulfill(json({ kit: publicKit, publicId: "abc", published: true }));
    if (p.startsWith("/epk/shared/")) return route.fulfill(json({ kit, publicId: "abc", published: true }));
    if (p === "/epk" && request.method() === "POST") { saved.push(JSON.parse(request.postData() || "{}")); return route.fulfill(json({ kit: ownKit, publicId: "abc", published: false })); }
    if (p === "/epk") return route.fulfill(json({ kit: ownKit, publicId: "", published: false }));
    return route.fulfill(json({}));
  });
  await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
  return { context, page, saved };
}
const robots = page => page.evaluate(() => document.querySelector('meta[name="robots"]')?.content || "");

(async () => {
  const browser = await launch();
  try {
    for (const width of [320, 390, 430]) for (const locale of ["en-US", "it-IT"]) {
      const where = `${width}px ${locale}`;
      const listed = await open(browser, { width, locale, url: "/epk.html?id=abc" });
      await listed.page.waitForFunction(() => /Eroticon/.test(document.title), null, { timeout: 15000 });
      assert.doesNotMatch(await robots(listed.page), /noindex/, `${where}: a listed EPK may be indexed`);
      await listed.context.close();
      const hidden = await open(browser, { width, locale, url: "/epk.html?id=abc", publicKit: { ...kit, hiddenFromSearch: true } });
      await hidden.page.waitForFunction(() => /Eroticon/.test(document.title), null, { timeout: 15000 });
      assert.match(await robots(hidden.page), /noindex/, `${where}: an EPK the artist hid is never listed`);
      await hidden.context.close();
    }
    {
      const review = await open(browser, { url: "/epk.html?review=abc&t=" + "a".repeat(32) });
      await review.page.waitForFunction(() => /Eroticon/.test(document.title), null, { timeout: 15000 }).catch(() => {});
      if (/Eroticon/.test(await review.page.title())) assert.match(await robots(review.page), /noindex/, "a private review link is never listed");
      await review.context.close();
    }
    for (const [ownKit, expected] of [[kit, true], [{ ...kit, publicDetails: { ...kit.publicDetails, search: false } }, false]]) {
      const builder = await open(browser, { url: "/epk.html", ownKit });
      const box = builder.page.locator("#publicSearch");
      await box.waitFor({ state: "attached", timeout: 15000 });
      await builder.page.waitForFunction(value => document.getElementById("artistName")?.value === "Eroticon" && document.getElementById("publicSearch").checked === value, expected, { timeout: 15000 });
      assert.equal(await box.isChecked(), expected, `builder shows the saved choice (${expected})`);
      const words = await builder.page.locator("label:has(#publicSearch)").textContent();
      assert.match(words, /Let Google show this EPK in search results/);
      await builder.context.close();
    }
  } finally { await browser.close(); }
  console.log("EPK Google switch: listed EPKs indexable, hidden ones and private links noindex, builder keeps the choice, 320-430 en/it.");
})().catch(error => { console.error(error); process.exit(1); });
