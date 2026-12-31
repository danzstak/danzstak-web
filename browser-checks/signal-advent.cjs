"use strict";
// The Christmas card on The Signal (owner 2026-12-10: "put the Christmas card in the signal that changes daily at
// midnight to the right day on the card", "Start that on the 13th and put the current Christmas card in the signal
// until then", "Should make a Christmas themed header", "With the logo"). Checks, with the clock set:
// - 10 Dec: DanzStak's Christmas card, linking to the card page; Christmas header on;
// - 13 Dec just after midnight: door 1 (day-12 picture, the twelfth day); 24 Dec in Italian: door 12 (day-01);
// - a page left open on 13 Dec at 23:59 turns to door 2 by itself after midnight;
// - 31 Dec (owner 31 Dec: "take the christmas stuff out and make it happy new years"): no Christmas card, header or
//   sleigh; the New Year header and "Happy New Year" (Italian: "Buon anno");
// - 7 Jan: no card and the plain header;
// - 320/390/1280px: no sideways scroll, the card picture loads. node browser-checks/signal-advent.cjs
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

async function open(browser, width, locale, when) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, locale });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.clock.install({ time: new Date(when) });
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
    const file = path.resolve("." + decodeURIComponent(url.pathname));
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.goto(`${base}/signal.html`);
  await page.clock.runFor(500);
  return { page, context, errors };
}

const state = page => page.evaluate(() => {
  const box = document.getElementById("signalAdvent"), img = document.getElementById("signalAdventImage");
  const logo = document.querySelector(".signal-logo__img").getBoundingClientRect();
  return { shown: !box.hidden, newYear: document.documentElement.classList.contains("signal-newyear"), cardShown: getComputedStyle(document.getElementById("signalAdventLink")).display !== "none", xmas: document.documentElement.classList.contains("signal-xmas"), door: box.dataset.door, src: img.getAttribute("src"), href: document.getElementById("signalAdventLink").getAttribute("href"),
    title: document.getElementById("signalAdventTitle").textContent, text: document.getElementById("signalAdventText").textContent, logo: logo.width > 100 && logo.top < 200,
    waves: document.querySelectorAll(".signal-waves path").length === 2 && getComputedStyle(document.querySelector(".signal-waves__in")).animationName === "signal-wave",
    sleigh: Boolean(document.querySelector(".signal-logo a .signal-sleigh svg")),
    lights: getComputedStyle(document.querySelector(".signal-masthead"), "::after").backgroundImage.includes("svg"), overflow: document.documentElement.scrollWidth > innerWidth };
});
const loaded = page => page.waitForFunction(() => { const img = document.getElementById("signalAdventImage"); return img.complete && img.naturalWidth > 0; }, null, { timeout: 8000 });

(async () => {
  const browser = await launch();
  try {
    for (const width of [320, 390, 1280]) {
      let { page, context, errors } = await open(browser, width, "en-US", "2026-12-10T12:00:00");
      let s = await state(page); await loaded(page);
      assert.ok(s.shown && s.xmas && s.logo && s.lights && s.sleigh && s.waves && !s.overflow, `${width} 10 Dec: card, Christmas header with the logo, Santa's sleigh and the moving waves, no overflow`);
      assert.equal(s.src, "/assets/danzstak-christmas-card.jpg"); assert.equal(s.href, "/christmas.html"); assert.equal(s.title, "Merry Christmas from DanzStak");
      assert.deepEqual(errors, []); await context.close();

      ({ page, context, errors } = await open(browser, width, "en-US", "2026-12-13T00:00:05"));
      s = await state(page); await loaded(page);
      assert.equal(s.door, "1"); assert.equal(s.src, "/assets/cards/12-days/day-12.jpg");
      assert.match(s.text, /twelfth day of Christmas.*twelve drummers drumming/);
      assert.ok(!s.overflow, `${width} 13 Dec: no overflow`); await context.close();
    }

    let { page, context } = await open(browser, 390, "it-IT", "2026-12-24T09:00:00");
    let s = await state(page);
    assert.equal(s.door, "12"); assert.equal(s.src, "/assets/cards/12-days/day-01.jpg"); assert.equal(s.title, "I dodici giorni di Natale");
    assert.match(s.text, /primo giorno di Natale.*pernice/); await context.close();

    ({ page, context } = await open(browser, 390, "en-US", "2026-12-13T23:59:00"));
    assert.equal((await state(page)).door, "1");
    await page.clock.runFor(2 * 60 * 1000);
    s = await state(page);
    assert.equal(s.door, "2", "a page left open turns to door 2 at midnight"); assert.equal(s.src, "/assets/cards/12-days/day-11.jpg"); await context.close();

    for (const width of [320, 390, 1280]) {
      ({ page, context } = await open(browser, width, "en-US", "2026-12-31T10:00:00"));
      s = await state(page);
      assert.ok(s.shown && s.newYear && !s.xmas && !s.sleigh && !s.lights && !s.cardShown && s.logo && !s.overflow, `${width} 31 Dec: New Year header and greeting, nothing Christmas, no overflow`);
      assert.equal(s.title, "Happy New Year"); assert.match(s.text, /DanzStak/); await context.close();
    }
    ({ page, context } = await open(browser, 390, "it-IT", "2027-01-02T10:00:00"));
    s = await state(page);
    assert.ok(s.newYear && !s.xmas); assert.equal(s.title, "Buon anno"); await context.close();

    ({ page, context } = await open(browser, 390, "en-US", "2027-01-07T09:00:00"));
    s = await state(page);
    assert.ok(!s.shown && !s.xmas && !s.newYear && s.logo && !s.lights && !s.sleigh && s.waves, "7 Jan: no card, plain header without Santa, the logo's waves still move"); await context.close();
    console.log("The Signal Christmas card checks passed at 320/390/1280px: Christmas card until 12 Dec, door N from 12+N Dec at local midnight (also while the page is open), Italian words, Christmas header until Christmas Day, Happy New Year from 26 Dec to 6 Jan.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
