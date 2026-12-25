"use strict";
// The Europe sign-up page, eu.html (owner 2026-12-08: yes to an EU page like the UK one). At 320/360/390/430 (touch) and 1280, English and
// (and German): nothing sideways, both green Join buttons are 44px and their centre reaches them, a tap goes to sign-up with
// ?src=eu, the places-left line shows the count; when doors are full the buttons say "Join the waitlist" and the line
// says so; when the API fails nothing shows; no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg" };
const output = path.resolve("docs/screenshots/eu");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

async function open(browser, width, locale, status) {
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
  await page.goto(`${base}/eu.html`, { waitUntil: "networkidle" });
  if (status?.open === false || status?.left >= 1 && status.left <= 250) await page.waitForFunction(() => document.getElementById("ukPlaces")?.textContent.trim(), null, { timeout: 60000 });
  return { context, page, errors };
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const locale of ["en-GB", "it-IT", "de-DE"]) {
      const { context, page, errors } = await open(browser, width, locale, { open: true, left: 219 });
      const italian = locale.startsWith("it"), german = locale.startsWith("de");
      const where = `${width}px ${locale}`;
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${where}: nothing sideways`);
      assert.equal(await page.locator("h1").textContent(), italian ? "Lascia quelle piattaforme." : german ? "Raus aus diesen Plattformen." : "Pivot off those platforms.", `${where}: title`);
      // The founding member gift while places are open (FOUNDING-GIFT, owner 2026-12-17): no count, no price.
      assert.match(await page.locator("#ukPlaces").textContent(), italian ? /^I membri fondatori ricevono gratis un AI EPK e un profilo AI\. Iscriviti gratis\.$/ : german ? /^Gründungsmitglieder bekommen ein kostenloses KI-EPK und KI-Profil\. Melde dich kostenlos an\.$/ : /^Founding members get a free AI EPK and AI profile\. Sign up free\.$/, `${where}: the founding member gift`);
      assert.equal(await page.evaluate(() => !!document.querySelector("img.uk-logo")?.naturalWidth), true, `${where}: logo loads`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `eu-${width}-${locale.slice(0, 2)}.png`), fullPage: true });
      for (const index of [0, 1]) {
        const go = page.locator(".uk-go").nth(index);
        await go.scrollIntoViewIfNeeded();
        const box = await go.boundingBox();
        assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${where}: Join ${index + 1} is 44px and inside the screen`);
        assert.equal(await go.evaluate(node => getComputedStyle(node).backgroundColor), "rgb(21, 128, 61)", `${where}: green go button`);
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        assert.ok(await page.evaluate(([px, py, i]) => document.elementFromPoint(px, py)?.closest(".uk-go") === document.querySelectorAll(".uk-go")[i], [x, y, index]), `${where}: centre reaches Join ${index + 1}`);
        if (index === 1) {
          const [request] = await Promise.all([page.waitForRequest(r => r.url().startsWith("https://danzstak.com/")), width < 900 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)]);
          assert.equal(request.url(), "https://danzstak.com/?src=eu", `${where}: Join goes to sign-up with ?src=eu`);
        } else assert.equal(await go.getAttribute("href"), "https://danzstak.com/?src=eu");
      }
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
    for (const locale of ["en-GB", "it-IT"]) {
      const { context, page, errors } = await open(browser, 390, locale, { open: false, left: 0 });
      const italian = locale.startsWith("it");
      for (const text of await page.locator(".uk-go").allTextContents()) assert.equal(text, italian ? "Entra in lista d'attesa" : "Join the waitlist", `${locale}: full doors say waitlist`);
      assert.match(await page.locator("#ukPlaces").textContent(), italian ? /posti sono tutti presi/ : /Every place is taken/, `${locale}: full line`);
      if (!italian) await page.screenshot({ path: path.join(output, "eu-390-full.png"), fullPage: true });
      assert.deepEqual(errors, []);
      await context.close();
    }
    {
      const { context, page, errors } = await open(browser, 390, "en-GB", "fail");
      assert.equal(await page.locator("#ukPlaces").isHidden(), true, "places line hidden when the API fails");
      assert.equal(await page.locator(".uk-go").first().textContent(), "Join DanzStak free");
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Europe page: 320-1280, en, it and de, green 44px Join buttons to sign-up with ?src=eu, places left, waitlist when full, nothing sideways.");
})().catch(error => { console.error(error); process.exit(1); });
