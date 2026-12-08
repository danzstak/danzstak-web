"use strict";
// Preview and the public link at the top of the EPK builder (owner 2026-12-08: "needs to have the epk preview button at
// the top so users dont have to scroll down to find the link", "i should be able to selet epk and view the preview right
// awau not scroll through the page to find it"). On a phone the Preview button sat under the first four boxes and the
// public link at the end of the form, about 8,900px down. Checks at 320–430 (en, it) and 1280: the row is on the first
// screen; a centre tap on Preview opens the preview and lands on it; Open my EPK and Copy link show only once published;
// a public EPK (?id=) never shows them. Run: node browser-checks/epk-top-actions.cjs (serves the repository's own files).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const H = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
const json = body => ({ status: 200, contentType: "application/json", headers: H, body: JSON.stringify(body) });
const kit = { artistName: "Night Shift", hometown: "Oakland", shortPitch: "Oakland punk, fast and loud.", genres: ["punk"], bookingEmail: "book@example.test" };
const shots = path.join("docs", "screenshots", "epk-top-actions");
fs.mkdirSync(shots, { recursive: true });

async function open(browser, { width, published = true, lang = "en", query = "" }) {
  const mobile = width <= 700;
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: mobile, isMobile: mobile, locale: lang === "it" ? "it-IT" : "en-US" });
  await ctx.addInitScript(language => { try { localStorage.setItem("danzstak_language", language); } catch {} }, lang);
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const p = new URL(route.request().url()).pathname;
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...H, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
    if (p === "/profiles") return route.fulfill(json({ profile: { isOwner: true, name: "Night Shift", handle: "nightshift" } }));
    if (p === "/epk") return route.fulfill(json({ kit, publicId: published ? "abc123" : "", published }));
    if (p.startsWith("/epk/public/")) return route.fulfill(json({ kit, publicId: "abc123", published: true }));
    return route.fulfill(json({}));
  });
  await page.goto(`${base}/epk.html${query}`);
  await page.waitForTimeout(1500);
  return { ctx, page, errors };
}
const centreTap = async (page, selector) => {
  const box = await page.locator(selector).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const hit = await page.evaluate(([px, py, sel]) => { const el = document.elementFromPoint(px, py); return !!el && !!el.closest(sel); }, [x, y, selector]);
  assert.ok(hit, `${selector}: the centre of the button is the button`);
  await page.mouse.click(x, y);
};

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: "msedge" });
  try {
    for (const width of [320, 360, 390, 430]) for (const lang of ["en", "it"]) {
      const where = `${width}px ${lang}`;
      const { ctx, page, errors } = await open(browser, { width, lang });
      for (const id of ["epkTopPreview", "epkTopOpen", "epkTopCopy"]) {
        const box = await page.locator(`#${id}`).boundingBox();
        assert.ok(box, `${where}: #${id} shows`);
        assert.ok(box.y + box.height <= 720, `${where}: #${id} is on the first screen (bottom ${Math.round(box.y + box.height)})`);
        assert.ok(box.height >= 44 && box.width >= 44, `${where}: #${id} is 44px`);
        assert.ok(box.x >= 0 && box.x + box.width <= width, `${where}: #${id} fits the screen`);
      }
      assert.equal(await page.locator("#epkTopOpen").getAttribute("href"), await page.locator("#publicLink").getAttribute("href"), `${where}: Open my EPK goes to the public link`);
      if (lang === "it") {
        assert.equal((await page.locator("#epkTopPreview").textContent()).trim(), "Anteprima EPK", `${where}: Preview in Italian`);
        assert.equal((await page.locator("#epkTopOpen").textContent()).trim(), "Apri il mio EPK", `${where}: Open my EPK in Italian`);
      }
      if (width === 390) await page.screenshot({ path: path.join(shots, `top-${width}-${lang}.png`) });
      await centreTap(page, "#epkTopPreview");
      await page.waitForTimeout(900);
      assert.ok(await page.evaluate(() => document.body.classList.contains("epk-preview-open")), `${where}: Preview opens the preview`);
      const top = await page.locator("#epkPreview").evaluate(el => el.getBoundingClientRect().top);
      assert.ok(top >= -2 && top < 400, `${where}: the preview is on screen right away (top ${Math.round(top)})`);
      if (width === 390 && lang === "en") await page.screenshot({ path: path.join(shots, `preview-open-${width}.png`) });
      await page.evaluate(() => window.scrollTo(0, 0));
      await centreTap(page, "#epkTopPreview");
      await page.waitForTimeout(400);
      assert.ok(!(await page.evaluate(() => document.body.classList.contains("epk-preview-open"))), `${where}: a second tap goes back to editing`);
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await ctx.close();
    }
    {
      const { ctx, page } = await open(browser, { width: 390, published: false });
      assert.ok(await page.locator("#epkTopPreview").isVisible(), "unpublished: Preview shows");
      assert.ok(!(await page.locator("#epkTopOpen").isVisible()) && !(await page.locator("#epkTopCopy").isVisible()), "unpublished: no Open my EPK or Copy link");
      await ctx.close();
    }
    {
      const { ctx, page } = await open(browser, { width: 1280 });
      assert.ok(!(await page.locator("#epkTopPreview").isVisible()), "1280: the preview is already beside the form, so no Preview button");
      assert.ok(await page.locator("#epkTopOpen").isVisible(), "1280: Open my EPK shows");
      await ctx.close();
    }
    {
      const { ctx, page } = await open(browser, { width: 390, query: "?id=abc123" });
      assert.equal(await page.locator("#epkTopActions").count(), 0, "a public EPK never shows the owner's buttons");
      await ctx.close();
    }
    console.log("PASS EPK top actions: Preview, Open my EPK and Copy link on the first screen at 320-430 (en, it); Preview lands on the preview; not on a public EPK.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
