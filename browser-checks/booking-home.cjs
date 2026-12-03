"use strict";
// Gigs near home before tours (owner 2026-12-03: "hometown gigs should go up above tours on the booking agent most people are
// looking to play in their hometown", "it should find gigs within 100 miles of Wichita Kansas", then "150 mi is good that's a
// two hour drive"). The Gigs near home block sits above the tour planner; one centre tap searches clubs within 150 miles of
// the home city; without a home city it asks for one and searches nothing.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132";
const output = path.resolve("docs/screenshots/booking-home");
const venue = { venueKey: "osm-node-1", name: "Kirby's Beer Store", address: "3227 E 17th St N, Wichita, KS", distanceMiles: 2.1, categories: ["live music"], websites: ["https://example.com"], position: [-97.3, 37.7], bookingSuitability: "contact-found", freshness: { level: "unverified", label: "Not on DanzStak yet", hidden: false } };

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const [width, locale] of [[320, "en-US"], [360, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
      const label = `${width}px ${locale}`;
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", locale, hasTouch: width < 500, isMobile: width < 500 });
      const page = await context.newPage(), errors = [], searches = [];
      page.on("pageerror", error => errors.push(error.message));
      // Only this page and the mocked API: the map's own files (and anything else outside) are not needed here.
      await page.route(url => !url.href.startsWith(origin) && !url.href.startsWith("https://api.danzstak.com/"), route => route.abort());
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url());
        if (url.pathname === "/venues/search") { searches.push(JSON.parse(route.request().postData() || "{}")); return route.fulfill({ json: { query: "clubs in Wichita, KS", location: { label: "Wichita, KS", position: [-97.3, 37.7] }, venues: [venue], researchLeads: [], providers: [{ ok: true }], coverage: "provider-complete", radiusMiles: 150 } }); }
        return route.fulfill({ json: {} }); // signed in (signed out, the page goes to the home page)
      });
      try {
        await page.goto(`${origin}/booking.html`, { waitUntil: "domcontentloaded" });
        const home = page.locator(".booking-home"), brief = page.locator(".booking-brief");
        await home.waitFor({ state: "visible" });
        const [homeBox, briefBox] = [await home.boundingBox(), await brief.boundingBox()];
        assert.ok(homeBox.y + homeBox.height <= briefBox.y + 1, `${label}: Gigs near home comes before the tour planner`);
        const find = page.locator("#bookingHomeFind");
        const tap = async () => { await find.scrollIntoViewIfNeeded(); const b = await find.boundingBox(); assert.ok(b.height >= 44, `${label}: the button is ${b.height}px`); if (width < 500) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
        // No home city: ask for it, search nothing.
        await page.fill("#startCity", "");
        await tap();
        await page.waitForFunction(() => document.getElementById("bookingHomeStatus").textContent.trim().length > 0);
        assert.equal(searches.length, 0, `${label}: no search without a home city`);
        assert.equal(await page.evaluate(() => document.activeElement?.id), "startCity", `${label}: the home city box is focused`);
        // With a home city: one tap, clubs within 150 miles.
        await page.fill("#startCity", "Wichita, KS");
        await tap();
        await page.locator("#venueQuickResults article").first().waitFor({ state: "visible", timeout: 10000 });
        assert.equal(searches.length, 1, `${label}: one search`);
        assert.equal(searches[0].radiusMiles, 150, `${label}: within 150 miles`);
        assert.match(searches[0].query, /Wichita, KS/, `${label}: from the home city`);
        if (locale === "it-IT") { await page.waitForFunction(() => /vicino a casa/i.test(document.getElementById("bookingHomeFind").textContent)); assert.match(await home.textContent(), /240 km/); }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(overflow <= 1, `${label}: page scrolls sideways by ${overflow}px`);
        if ([360, 390].includes(width)) { await page.evaluate(() => scrollTo(0, document.querySelector(".booking-start").getBoundingClientRect().top + scrollY - 70)); await page.screenshot({ path: path.join(output, `home-${width}.png`) }); }
        assert.deepEqual(errors, [], `${label}: page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("booking-home: Gigs near home sits above the tour planner, asks for a home city first, and one tap finds clubs within 150 miles.");
})();
