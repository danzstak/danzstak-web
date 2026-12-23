"use strict";
// Owner 2026-12-23: "group all the venue unlocks so that the user can put 10 clubs", "The fee is per order". On the booking
// list a venue's Unlock button opens a sheet with that venue ticked; Choose all adds the rest; 10 clubs are $8.95 with the
// fee once, and one order with ten venue keys is sent. 320-430px touch and 1280, English and Italian.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/booking-unlock-group");
const key = i => i.toString(16).padStart(20, "b");
const venues = Array.from({ length: 10 }, (_, i) => ({ venueKey: key(i), name: i === 3 ? "The Very Long Name Of A Basement Club That Goes On" : `Club ${i + 1}`, address: `${100 + i} Tour Ave, Tacoma, WA`, categories: ["punk"], websites: ["https://example.com"], emails: ["booking@example.com"], phones: [], booking: { status: "Not contacted" } }));
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch(), failures = [];
  for (const [width, locale] of [[320, "it-IT"], [360, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
    const label = `${width}px ${locale}`, touch = width < 760, italian = locale === "it-IT";
    const context = await browser.newContext({ viewport: { width, height: 800 }, locale, isMobile: touch, hasTouch: touch, serviceWorkers: "block" });
    const page = await context.newPage(), errors = [], orders = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route(`${base}/**`, route => {
      const file = path.join(process.cwd(), decodeURIComponent(new URL(route.request().url()).pathname));
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await page.route("https://checkout.stripe.com/**", route => route.fulfill({ contentType: "text/html", body: "<p>Stripe</p>" }));
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS" };
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), p = new URL(request.url()).pathname, reply = body => route.fulfill({ contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (p === "/auth/session") return reply({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } });
      if (p === "/booking-pipeline") return reply(request.method() === "GET" ? { venues, artist: { name: "Road Test" }, tour: { currency: "USD" }, revision: "r1", estimate: {} } : { revision: "r2", estimate: {} });
      if (p === "/tour-manager/contact-unlocks") return reply({ venueKeys: [] });
      if (p === "/tour-manager/contact-unlock/checkout") { orders.push(JSON.parse(request.postData())); return reply({ checkoutUrl: "https://checkout.stripe.com/c/pay/x" }); }
      if (p === "/tour-manager/credits") return reply({ bookingEmailCredits: 0, activity: [] });
      if (p === "/tour-manager/outreach") return reply({ messages: [], replies: [] });
      return reply({});
    });
    const tap = async locator => { await locator.scrollIntoViewIfNeeded(); const b = await locator.boundingBox(); if (touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
    try {
      await page.goto(`${base}/booking-selections.html`, { waitUntil: "domcontentloaded" });
      const unlock = page.locator(".venue-card .unlock-contact").nth(2);
      await unlock.waitFor({ timeout: 15000 });
      assert.ok(await page.locator("#unlockVenueContacts").isVisible(), `${label}: Unlock contacts is above the list`);
      await tap(unlock);
      const sheet = page.locator(".ds-sheet.is-open .unlock-sheet"), pay = sheet.locator(".unlock-sheet__pay");
      await sheet.waitFor({ timeout: 5000 });
      await page.waitForTimeout(350);
      assert.deepEqual(await sheet.locator("input:checked").evaluateAll(list => list.map(n => n.value)), [key(2)], `${label}: the tapped club is ticked`);
      assert.match(await pay.textContent(), /\$1\.80/, `${label}: one club is $1.80`);
      await tap(sheet.locator(".unlock-sheet__all"));
      assert.equal(await sheet.locator("input:checked").count(), 10, `${label}: Choose all`);
      assert.equal((await pay.textContent()).trim(), italian ? "Sblocca per $8.95" : "Unlock for $8.95", `${label}: ten clubs, one fee`);
      assert.match(await sheet.locator(".unlock-sheet__sum").textContent(), /10 .*\$0\.90/, `${label}: what each costs`);
      const fit = await page.evaluate(() => { const panel = document.querySelector(".ds-sheet.is-open .ds-sheet__panel"), r = panel.getBoundingClientRect(), b = panel.querySelector(".unlock-sheet__pay").getBoundingClientRect(); return { wide: panel.scrollWidth > panel.clientWidth + 1 || r.right > innerWidth + 1, pay: b.bottom <= innerHeight && b.height >= 44, rows: [...panel.querySelectorAll(".unlock-sheet__row")].every(n => n.getBoundingClientRect().height >= 44) }; });
      assert.deepEqual(fit, { wide: false, pay: true, rows: true }, `${label}: the sheet fits and the button is on screen`);
      await page.screenshot({ path: path.join(output, `${width}-${locale}.png`) });
      await tap(pay);
      const terms = page.locator("dialog.ds-terms-dialog");
      await terms.waitFor();
      assert.match(await terms.textContent(), /\$7\.50[\s\S]*\$1\.45[\s\S]*\$8\.95/, `${label}: the pop-up shows the same total`);
      await terms.locator("input[type=checkbox]").check();
      await terms.locator(".ds-terms-ok").click();
      await page.waitForURL(/checkout\.stripe\.com/);
      assert.equal(orders.length, 1, `${label}: one order`);
      assert.deepEqual([...orders[0].venueKeys].sort(), venues.map(v => v.venueKey).sort(), `${label}: all ten clubs in it`);
      assert.deepEqual(errors, [], `${label}: page errors`);
      console.log(`ok ${label}`);
    } catch (error) { failures.push(`${label}: ${error.message}`); }
    await context.close();
  }
  await browser.close();
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("booking-unlock-group: all checks passed");
})();
