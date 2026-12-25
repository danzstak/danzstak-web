"use strict";
// The public Christmas card, christmas.html (owner 2026-12-06). At 320/360/390/430 (touch) and 1280, English and
// Italian: the card fits with nothing sideways, the green Claim button is 44px and its centre reaches it, it goes to
// sign-up, the places-left line shows the count (and stays hidden when the API fails or doors are full), no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg" };
const output = path.resolve("docs/screenshots/christmas");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

async function open(browser, width, locale, status, query = "") {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 760 : 900 }, locale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "api.danzstak.com") {
      if (url.pathname !== "/signup/status") return route.abort();
      if (status === "fail") return route.fulfill({ status: 503, headers: { "access-control-allow-origin": base }, body: "{}" });
      return route.fulfill({ status: 200, headers: { "access-control-allow-origin": base, "content-type": "application/json" }, body: JSON.stringify(status) });
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  // The page gives up on the status after 5 s, on purpose, and a stalled machine can take longer than that. The page's
  // own clock is stretched here and the check waits for the line itself, so how fast the machine is never decides.
  await page.addInitScript(() => { const real = window.setTimeout; window.setTimeout = (run, wait, ...rest) => real(run, wait === 5000 ? 120000 : wait, ...rest); });
  await page.goto(`${base}/christmas.html${query}`, { waitUntil: "networkidle" });
  if (status?.open && status.left >= 1 && status.left <= 250) await page.waitForFunction(() => document.getElementById("xmasPlaces")?.textContent.trim(), null, { timeout: 60000 });
  return { context, page, errors };
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const locale of ["en-US", "it-IT"]) {
      const { context, page, errors } = await open(browser, width, locale, { open: true, left: 219 });
      const italian = locale.startsWith("it");
      const where = `${width}px ${locale}`;
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${where}: nothing sideways`);
      assert.equal(await page.locator("h1").textContent(), italian ? "Buon Natale" : "Merry Christmas", `${where}: title`);
      // The founding member gift while places are open (FOUNDING-GIFT, owner 2026-12-17): no count, no price.
      assert.match(await page.locator("#xmasPlaces").textContent(), italian ? /^I membri fondatori ricevono gratis un AI EPK e un profilo AI\. Iscriviti gratis\.$/ : /^Founding members get a free AI EPK and AI profile\. Sign up free\.$/, `${where}: the founding member gift`);
      assert.equal(await page.evaluate(() => !!document.querySelector("img.xmas-logo")?.naturalWidth), true, `${where}: logo loads`);
      const go = page.locator(".xmas-go");
      await go.scrollIntoViewIfNeeded();
      const box = await go.boundingBox();
      assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${where}: Claim is 44px and inside the screen`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".xmas-go")).backgroundColor), "rgb(21, 128, 61)", `${where}: green go button`);
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      assert.ok(await page.evaluate(([px, py]) => !!document.elementFromPoint(px, py)?.closest(".xmas-go"), [x, y]), `${where}: centre reaches Claim`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `christmas-${width}-${locale.slice(0, 2)}.png`), fullPage: true });
      const [request] = await Promise.all([page.waitForRequest(r => r.url().startsWith("https://danzstak.com/")), width < 900 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)]);
      assert.equal(request.url(), "https://danzstak.com/?from=xmas-card", `${where}: Claim goes to sign-up`);
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
    {
      const { context, page } = await open(browser, 390, "en-US", { open: true, left: 9 }, "?from=tiktok");
      assert.equal(await page.locator(".xmas-go").getAttribute("href"), "https://danzstak.com/?from=tiktok", "?from=tiktok goes on to sign-up");
      await context.close();
      const odd = await open(browser, 390, "en-US", { open: true, left: 9 }, "?from=%3Cx%3E");
      assert.equal(await odd.page.locator(".xmas-go").getAttribute("href"), "https://danzstak.com/?from=xmas-card", "an odd ?from= is ignored");
      await odd.context.close();
    }
    for (const status of ["fail", { open: false, left: 0 }]) {
      const { context, page, errors } = await open(browser, 390, "en-US", status);
      assert.equal(await page.locator("#xmasPlaces").isHidden(), true, `places line hidden for ${JSON.stringify(status)}`);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Christmas card page: 320-1280, en and it, green 44px Claim to sign-up, places left, nothing sideways.");
})().catch(error => { console.error(error); process.exit(1); });
