"use strict";
// Owner 2026-11-30: "should be a buy credits the top of booking agent and the dashboard". Checks, at 320/360/390/430px
// with touch, in English and Italian, on the Booking Agent (booking.html) and the booking dashboard
// (booking-selections.html):
// - a Buy credits bar sits at the top with the number of booking emails ready to send and a green 44px button;
// - a centre tap opens the sheet: 1 / 5 / 10 / 20, the all-in price on the Pay button ($3.65 for one, $27.50 for ten);
// - Pay shows the purchase pop-up with the same total, and only then asks the server for that many credits;
// - nothing overflows the screen.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/booking-buy-credits");
const me = "11111111-1111-4111-8111-111111111111";
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch(), failures = [];
  try {
    for (const [file, host] of [["booking.html", ".booking-lead"], ["booking-selections.html", ".credit-panel"]]) for (const [width, height, locale] of [[320, 700, "en-US"], [360, 800, "it-IT"], [390, 844, "en-US"], [430, 932, "it-IT"]]) {
      const label = `${file} ${width}px ${locale}`, italian = locale === "it-IT";
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale, serviceWorkers: "block" });
      const page = await context.newPage(), errors = [], checkouts = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${base}/**`, route => {
        const filePath = path.join(process.cwd(), decodeURIComponent(new URL(route.request().url()).pathname));
        if (!filePath.startsWith(process.cwd()) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(filePath)] || "application/octet-stream", body: fs.readFileSync(filePath) });
      });
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), p = new URL(request.url()).pathname;
        const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
        if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me, email: "me@danzstak.invalid" } });
        if (p === "/profiles" || p === "/profile") return reply({ profile: { memberId: me, name: "Night Shift", username: "nightshift", handle: "nightshift", isOwner: true, cloudProfile: true } });
        if (p === "/tour-manager/credits") return reply({ bookingEmailCredits: 3, purchasedCredits: 3, sentEmails: 0, reservedCredits: 0, activity: [] });
        if (p === "/tour-manager/checkout" && request.method() === "POST") { checkouts.push(request.postDataJSON()); return reply({ checkoutUrl: "https://checkout.stripe.com/c/pay/test", quantity: checkouts.at(-1).quantity }); }
        return reply({});
      });
      await page.route("https://checkout.stripe.com/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<title>stripe</title>" }));
      try {
        await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
        const bar = page.locator(`${host} > .buy-credits`);
        await bar.waitFor({ state: "visible", timeout: 20000 });
        await page.waitForFunction(() => document.querySelector(".buy-credits__count")?.textContent === "3", null, { timeout: 10000 });
        await bar.scrollIntoViewIfNeeded();
        const seen = await page.evaluate(sel => {
          const bar = document.querySelector(sel), button = bar.querySelector(".buy-credits__button"), b = button.getBoundingClientRect(), r = bar.getBoundingClientRect();
          return { count: bar.querySelector(".buy-credits__count").textContent, label: bar.querySelector(".buy-credits__balance").getAttribute("aria-label"), words: button.textContent.trim(), bh: b.height, bw: b.width, bg: getComputedStyle(button).backgroundColor, left: r.left, right: r.right, vw: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth, oneLine: b.height < 60 };
        }, `${host} > .buy-credits`);
        assert.equal(seen.count, "3", `${label}: the balance shows`);
        assert.equal(seen.words, italian ? "Compra crediti" : "Buy credits", `${label}: the button's words`);
        assert.match(seen.label, italian ? /^3 email di booking pronte da inviare$/ : /^3 booking emails ready to send$/, `${label}: the balance has its name`);
        assert.ok(seen.bh >= 44 && seen.oneLine && seen.bg === "rgb(21, 128, 61)", `${label}: a green 44px button on one line (${JSON.stringify(seen)})`);
        assert.ok(seen.left >= 0 && seen.right <= seen.vw + 0.5 && !seen.overflow, `${label}: the bar is inside the screen (${JSON.stringify(seen)})`);

        const box = await bar.locator(".buy-credits__button").boundingBox();
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForSelector(".ds-sheet.is-open .buy-credits-sheet", { timeout: 5000 });
        await page.waitForTimeout(300);
        const pay = page.locator(".ds-sheet.is-open .buy-credits-sheet__pay");
        assert.equal((await pay.textContent()).trim(), italian ? "Paga $3.65" : "Pay $3.65", `${label}: one credit is $3.65 all-in`);
        const ten = await page.locator('.ds-sheet.is-open .buy-credits-sheet .ds-pill[data-count="10"]').boundingBox();
        await page.touchscreen.tap(ten.x + ten.width / 2, ten.y + ten.height / 2);
        assert.equal((await pay.textContent()).trim(), italian ? "Paga $27.50" : "Pay $27.50", `${label}: ten credits are $27.50 all-in`);
        const fit = await page.evaluate(() => { const panel = document.querySelector(".ds-sheet.is-open .ds-sheet__panel").getBoundingClientRect(), pills = [...document.querySelectorAll(".ds-sheet.is-open .buy-credits-sheet .ds-pill")].map(p => p.getBoundingClientRect().height); return { l: panel.left, r: panel.right, b: panel.bottom, vw: innerWidth, vh: innerHeight, pills, pressed: document.querySelector('.buy-credits-sheet .ds-pill[aria-pressed="true"]').dataset.count }; });
        assert.ok(fit.l >= 0 && fit.r <= fit.vw + 0.5 && fit.b <= fit.vh + 0.5 && fit.pills.every(h => h >= 44) && fit.pressed === "10", `${label}: the sheet fits and its choices are 44px (${JSON.stringify(fit)})`);
        await page.screenshot({ path: path.join(output, `${file.replace(".html", "")}-${width}.png`) });

        const payBox = await pay.boundingBox();
        await page.touchscreen.tap(payBox.x + payBox.width / 2, payBox.y + payBox.height / 2);
        // The purchase pop-up comes first, with the same total; nothing is asked of the server before it is accepted.
        const terms = page.locator("dialog.purchase-terms[open], dialog[open].purchase-terms-dialog, dialog[open]").last();
        await terms.waitFor({ state: "visible", timeout: 5000 });
        assert.ok((await terms.textContent()).includes("$27.50"), `${label}: the purchase pop-up shows the same total`);
        assert.equal(checkouts.length, 0, `${label}: no checkout before the pop-up is accepted`);
        const tick = terms.locator('input[type="checkbox"]'); if (await tick.count()) await tick.first().check();
        await terms.locator("button").filter({ hasNotText: /cancel|annulla|close|chiudi/i }).last().click();
        await page.waitForURL(/checkout\.stripe\.com/, { timeout: 10000 });
        assert.deepEqual(checkouts, [{ quantity: 10 }], `${label}: the server is asked for ten credits, once`);
        assert.deepEqual(errors, [], `${label}: no page errors`);
        console.log(`PASS ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); console.error(`FAIL ${label}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("booking buy credits: ok");
})().catch(error => { console.error(error); process.exit(1); });
