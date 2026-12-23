"use strict";
// Sigmund's open page (owner 2026-12-23: "he knows the biz"), as a visitor on a phone and a computer, English and Italian: paste a
// press kit link and get roasted, ask a question, three goes and then the way in; every button 44px, centre taps, nothing
// sideways, words at 4.5:1, joining only shown once he has helped.
const assert = require("node:assert/strict"), fs = require("node:fs");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ROAST = "Forty words in and I still don't know what you play.\n\nThe bio says \"unique sound\". So does everyone's.\nFix: name the genre and the town in the first line.\n\nWhat works: the live video. Lead with it.\n\nDo this first: put the booking email at the top.";
(async () => {
  const browser = await launch();
  const one = async (width, lang) => {
    const touch = width < 900, context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, isMobile: touch, hasTouch: touch, locale: lang, serviceWorkers: "block" }), page = await context.newPage(), sent = [], errors = [], at = `${width}px ${lang}`;
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://api.danzstak.com/**", route => {
      const headers = { "access-control-allow-origin": new URL(base).origin, "access-control-allow-headers": "content-type", "content-type": "application/json" };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      const body = route.request().postDataJSON(); sent.push(body);
      return route.fulfill({ status: 200, headers, body: JSON.stringify(body.epk ? { answer: ROAST } : { answer: "Take the guarantee.", sources: [{ title: "How do I get booked?", url: "https://danzstak.com/help.html" }] }) });
    });
    const tap = async selector => { const target = page.locator(selector).first(); await target.scrollIntoViewIfNeeded(); const box = await target.boundingBox(); assert.ok(box && box.height >= 44 && box.width >= 44, `${at}: ${selector} is 44px`); const x = box.x + box.width / 2, y = box.y + box.height / 2; assert.ok(await page.evaluate(([px, py, s]) => Boolean(document.elementFromPoint(px, py)?.closest(s)), [x, y, selector]), `${at}: ${selector} takes its tap`); if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
    await page.goto(`${base}/sigmund.html`, { waitUntil: "load" });
    assert.match(await page.locator("h1").innerText(), lang === "it" ? /conosce il giro/i : /knows the biz/i);
    assert.equal(await page.locator("#soJoin").isVisible(), false, `${at}: he helps first`);
    await tap("#soGo"); assert.equal(sent.length, 0, `${at}: nothing typed, nothing sent`);
    await page.locator("#soBox").fill("danzstak.com/e/some-act"); await tap("#soGo");
    await page.locator(".so-share").waitFor();
    assert.deepEqual([sent[0].guest, sent[0].epk, sent[0].language], [true, "https://danzstak.com/e/some-act", lang]);
    assert.match(await page.locator("#soOut").innerText(), /Do this first/); assert.equal(await page.locator("#soJoin").isVisible(), true); assert.match(await page.locator("#soLeft").innerText(), /2/);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${width}-${lang}.png`, fullPage: true });
    await tap("#soTabAsk"); await tap(".so-try button"); await page.locator(".so-src a").waitFor(); assert.ok(sent[1].question.length > 5 && sent[1].epk === undefined);
    await page.locator("#soBox").fill("one more"); await tap("#soGo"); await page.waitForFunction(() => !document.querySelector("#soGo").disabled && document.querySelector(".so-share"));
    await page.locator("#soBox").fill("a fourth"); await tap("#soGo"); assert.equal(sent.length, 3, `${at}: three a day`);
    assert.match(await page.locator("#soOut").innerText(), /DanzStak/);
    const look = await page.evaluate(() => {
      const rgb = value => value.match(/[\d.]+/g).map(Number), light = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }, bad = [];
      const walk = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) { const node = walk.currentNode.parentElement; if (!walk.currentNode.textContent.trim() || !node.getClientRects().length) continue; let back = node; while (back && rgb(getComputedStyle(back).backgroundColor)[3] === 0) back = back.parentElement; const a = light(rgb(getComputedStyle(node).color)), b = light(back ? rgb(getComputedStyle(back).backgroundColor) : [11, 11, 12]), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (ratio < 4.5) bad.push(`${ratio.toFixed(1)} ${walk.currentNode.textContent.trim().slice(0, 30)}`); }
      return { bad, wide: document.documentElement.scrollWidth - innerWidth };
    });
    assert.deepEqual(look, { bad: [], wide: 0 }, at); assert.deepEqual(errors, [], at); await context.close();
  };
  try { await Promise.all([[320, "en"], [360, "it"], [390, "en"], [430, "it"], [1280, "en"]].map(([width, lang]) => one(width, lang))); console.log("Sigmund's open page: roast, ask, three goes, then the way in, at 320-1280px in en and it."); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
