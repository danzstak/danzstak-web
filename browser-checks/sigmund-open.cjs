"use strict";
// Sigmund's public page, as a visitor on a phone and a computer, in four languages: he is for members (owner 1 Jan 2027), so the page
// has a way to join and a way to log in and no box to ask in. Buttons 44px with centre taps, nothing sideways, words at 4.5:1.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const HEAD = { en: /knows the biz/i, it: /conosce il giro/i, fr: /connaît le métier/i, es: /conoce el negocio/i };
(async () => {
  const browser = await launch();
  const one = async (width, lang) => {
    const touch = width < 900, context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, isMobile: touch, hasTouch: touch, locale: lang, serviceWorkers: "block" }), page = await context.newPage(), errors = [], asked = [], went = [], at = `${width} ${lang}`;
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://api.danzstak.com/**", route => { asked.push(route.request().url()); return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>log in</p>" }); });
    const open = async () => { await page.goto(`${base}/sigmund.html`, { waitUntil: "load" }); };
    const tap = async selector => { const target = page.locator(selector).first(); await target.scrollIntoViewIfNeeded(); const box = await target.boundingBox(); assert.ok(box && box.height >= 44, `${at}: ${selector} is 44px`); const x = box.x + box.width / 2, y = box.y + box.height / 2; if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
    await open();
    assert.match(await page.locator("h1").innerText(), HEAD[lang]);
    assert.equal(await page.locator("form, textarea, input").count(), 0, `${at}: nothing to ask in without an account`);
    assert.equal(asked.length, 0, `${at}: the page asks the server nothing`);
    const look = await page.evaluate(() => {
      const rgb = value => value.match(/[\d.]+/g).map(Number), light = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }, bad = [];
      const walk = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) { const node = walk.currentNode.parentElement; if (!walk.currentNode.textContent.trim() || !node.getClientRects().length) continue; let back = node; while (back && rgb(getComputedStyle(back).backgroundColor)[3] === 0) back = back.parentElement; const a = light(rgb(getComputedStyle(node).color)), b = light(rgb(getComputedStyle(back || document.body).backgroundColor)); if ((Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 4.5) bad.push(walk.currentNode.textContent.trim().slice(0, 40)); }
      return { bad, wide: document.documentElement.scrollWidth - innerWidth };
    });
    assert.deepEqual(look, { bad: [], wide: 0 }, at);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${width}-${lang}.png`, fullPage: true });
    await Promise.all([page.waitForURL(/\/\?src=sigmund$/), tap('a[data-so="join"]')]);
    await open(); await Promise.all([page.waitForURL(/auth\/login\?next=%2Ffeed\.html$/), tap('a[data-so="login"]')]);
    assert.deepEqual(errors, [], at); await context.close();
  };
  try { await Promise.all([[320, "en"], [360, "it"], [390, "fr"], [430, "es"], [1280, "en"]].map(([width, lang]) => one(width, lang))); console.log("Sigmund's public page: join or log in, no asking without an account, four languages."); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
