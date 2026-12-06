"use strict";
// Redeem a code (F24). Opens redeem.html at 320/360/390/430 (touch) and 1280, Day and Night, English and Italian, with
// the API answered by fixtures, and checks:
// - a ?code= link fills the field (shaped XXXX-XXXX-XXXX-XXXX) and leaves the address bar;
// - a short code is refused on the page; a refused code shows the server's line; a good one shows what it gave and
//   one green button to it (the AI EPK → the EPK builder);
// - a signed-out visitor meets Log In (back to this page) and Join, and the code stays for after signing in;
// - a ?gift= link on the landing page opens Redeem a code with the code;
// - 44px targets, centre taps, nothing overflows sideways, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/redeem");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const GOOD = "AB12-CD34-EF56-GH78", USED = "ZZ12-CD34-EF56-GH78";

async function centreTap(page, selector) {
  const target = page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box && box.height >= 44, `${selector} is at least 44px tall`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await page.evaluate(([px, py, sel]) => Boolean(document.elementFromPoint(px, py)?.closest(sel)), [x, y, selector]), `the centre of ${selector} reaches it`);
  if (page.viewportSize().width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

async function open(browser, { width, height, lang, scheme, signedIn = true, file = "redeem.html?code=ab12cd34ef56gh78" }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, locale: lang, colorScheme: scheme, serviceWorkers: "block" });
  await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
  const page = await context.newPage(), errors = [], sent = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "api.danzstak.com") {
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
      if (url.pathname === "/auth/session") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(signedIn ? { authenticated: true } : { authenticated: false }) });
      if (url.pathname === "/gift/redeem") {
        const body = JSON.parse(route.request().postData() || "{}"); sent.push(body.code);
        if (!signedIn) return route.fulfill({ status: 401, headers: cors, body: '{"error":"Sign in to use a code."}' });
        if (body.code === USED.replace(/-/g, "")) return route.fulfill({ status: 400, headers: cors, body: '{"error":"That code was already used."}' });
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ redeemed: "aiEpk", product: "aiEpk", quantity: 1 }) });
      }
      return route.fulfill({ status: 200, headers: cors, body: "{}" });
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, sent };
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  try {
    for (const lang of ["en-US", "it-IT"]) for (const scheme of ["light", "dark"]) for (const [width, height] of [[320, 700], [360, 800], [390, 844], [430, 932], [1280, 900]]) {
      const italian = lang === "it-IT", name = `${lang} ${scheme} ${width}px`;
      const { context, page, errors, sent } = await open(browser, { width, height, lang, scheme });
      try {
        assert.equal(await page.locator("#redeemCode").inputValue(), GOOD, "the link's code fills the field, shaped");
        assert.ok(!page.url().includes("code="), "the code leaves the address bar");
        assert.equal(await page.locator("#redeemTitle").textContent(), italian ? "Usa un codice regalo" : "Redeem a code");
        // A short code stays on the page.
        await page.locator("#redeemCode").fill("AB12");
        await centreTap(page, "#redeemSend");
        assert.equal(sent.length, 0, "a short code is not sent");
        assert.match(await page.locator("#redeemStatus").textContent(), italian ? /16 lettere/ : /16 letters/);
        // A used code shows the server's line, in the member's language.
        await page.locator("#redeemCode").fill(USED);
        await centreTap(page, "#redeemSend");
        await page.waitForFunction(() => /used|usato/.test(document.getElementById("redeemStatus").textContent));
        // A good one: what it gave and one green button to it.
        await page.locator("#redeemCode").fill(GOOD.toLowerCase());
        if (width < 900 && scheme === "dark") await page.screenshot({ path: path.join(output, `form-${italian ? "it" : "en"}-${width}.png`) });
        await centreTap(page, "#redeemSend");
        await page.waitForSelector("#redeemDone:not([hidden])", { timeout: 5000 });
        assert.equal(sent.at(-1), GOOD.replace(/-/g, ""));
        assert.match(await page.locator("#redeemDoneText").textContent(), italian ? /EPK con AI è pronto/ : /AI EPK is ready/);
        assert.equal(await page.locator("#redeemOpen").getAttribute("href"), "epk.html");
        assert.ok(await page.locator("#redeemForm").isHidden());
        assert.equal(await page.evaluate(() => sessionStorage.getItem("danzstak_gift_code")), null, "a used code isn't kept");
        // The page clips sideways, so measure each box: nothing may reach past the screen's edge.
        const layout = await page.evaluate(() => { const view = document.documentElement.clientWidth; return [...document.querySelectorAll("#redeemMain, #redeemMain *")].filter(node => node.offsetParent).map(node => node.getBoundingClientRect().right).filter(right => right > view + 0.5).length; });
        assert.equal(layout, 0, "nothing reaches past the screen's edge");
        if (width < 900 && scheme === "dark") await page.screenshot({ path: path.join(output, `done-${italian ? "it" : "en"}-${width}.png`) });
        assert.deepEqual(errors, [], "no page errors");
      } catch (error) { failures.push(`${name}: ${error.message}`); }
      await context.close();
    }

    // Signed out: Log In comes back here, and the code waits.
    for (const width of [360, 1280]) {
      const { context, page, errors } = await open(browser, { width, height: 800, lang: "en-US", scheme: "light", signedIn: false });
      try {
        await page.waitForSelector("#redeemSignedOut:not([hidden])", { timeout: 5000 });
        assert.ok(await page.locator("#redeemForm").isHidden());
        assert.equal(await page.locator("#redeemSignIn").getAttribute("href"), "https://api.danzstak.com/auth/login?next=%2Fredeem.html");
        assert.equal(await page.evaluate(() => sessionStorage.getItem("danzstak_gift_code")), "AB12CD34EF56GH78", "the code waits in this tab");
        for (const id of ["#redeemSignIn", "#redeemJoin"]) { const box = await page.locator(id).boundingBox(); assert.ok(box.height >= 44 && box.x + box.width <= width + 0.5, `${id} is 44px and inside the screen`); }
        if (width < 900) await page.screenshot({ path: path.join(output, `signed-out-${width}.png`) });
        assert.deepEqual(errors, []);
      } catch (error) { failures.push(`signed out ${width}px: ${error.message}`); }
      await context.close();
    }

    // A ?gift= link on the landing page opens Redeem a code.
    {
      const { context, page } = await open(browser, { width: 390, height: 844, lang: "en-US", scheme: "light", signedIn: false, file: `?gift=${GOOD}` });
      try {
        await page.waitForURL(/redeem\.html/, { timeout: 8000 });
        await page.waitForSelector("#redeemCode", { state: "attached" });
        assert.equal(await page.locator("#redeemCode").inputValue(), GOOD);
      } catch (error) { failures.push(`gift link: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("PASS browser-checks/redeem-code.cjs");
})();
