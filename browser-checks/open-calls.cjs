"use strict";
// The Stage's Open calls tab (owner 24 Dec 2026): opens by a centre tap and by ?tab=calls, soonest date first with the member's own
// town on top, the fee in red, where and when it was checked, Apply to the organiser's page, filters, empty and failed states, and
// the clubs side untouched. In en, it, fr and es.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const origin = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, ""), output = path.resolve("docs/screenshots/open-calls");
const WIDTHS = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), LANGS = (process.env.LANGS || "en,it,fr,es").split(",");
const TAB = { en: "Open calls", it: "Bandi aperti", fr: "Appels ouverts", es: "Convocatorias" }, PAY = { en: /You have to pay/, it: /Bisogna pagare/, fr: /Il faut payer/, es: /Hay que pagar/ };
const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const row = (id, over) => ({ id, title: `Call ${id}`, organiser: "Harbour Arts", kind: "festival", town: "Leith", country: "Scotland", genres: ["punk"], applyBy: "", when: "", fee: "", feeWords: "", pays: "", page: `https://org-${id}.example/apply`, apply: `https://org-${id}.example/form`, site: `org-${id}.example`, seenAt: new Date().toISOString(), foundAt: new Date().toISOString(), ...over });
const CALLS = [
  row("a", { title: "Harbour Fest band applications with a deliberately long name that has to wrap", applyBy: inDays(2), fee: "yes", feeWords: "£10 entry fee per band", pays: "£150 per act", when: "12 June 2027" }),
  row("b", { title: "Battle of the Bands", kind: "contest", town: "Bari", country: "Italy", applyBy: inDays(20), genres: ["metal", "rock"], fee: "no" }),
  row("c", { title: "Tuesday open mic", kind: "open_mic", town: "Wichita", country: "United States", genres: [] }),
  row("d", { title: "<img src=x onerror=alert(1)>", apply: "javascript:alert(1)", page: "https://org-d.example/", town: "Lyon", country: "France" }),
  ...Array.from({ length: 22 }, (_, i) => row(`n${i}`, { town: "Osaka", country: "Japan", kind: "support" }))
];
(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true }), failures = [];
  const open = async (width, lang, reply, address = "/booking.html") => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, serviceWorkers: "block", locale: { en: "en-US", it: "it-IT", fr: "fr-FR", es: "es-ES" }[lang], hasTouch: width < 500, isMobile: width < 500 }), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message)); page.on("dialog", dialog => { errors.push("a dialog opened"); void dialog.dismiss(); });
    await page.route(url => !url.href.startsWith(origin) && !url.href.startsWith("https://api.danzstak.com/"), route => route.abort());
    await page.route("https://api.danzstak.com/**", route => { const url = new URL(route.request().url()); return url.pathname === "/sigmund" && url.searchParams.get("calls") ? route.fulfill(reply()) : url.pathname === "/booking-pipeline" ? route.fulfill({ json: { artist: { name: "The Stacks", hometown: "Wichita, KS" } } }) : route.fulfill({ json: {} }); });
    await page.goto(origin + address, { waitUntil: "domcontentloaded" }); await page.locator(".stage-tabs").waitFor();
    const tap = async target => { await target.scrollIntoViewIfNeeded(); const b = await target.boundingBox(); assert.ok(b && b.height >= 44, `a tap target is ${b?.height}px high`); await (width < 500 ? page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) : page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)); };
    return { context, page, errors, tap };
  };
  try {
    for (const lang of LANGS) for (const width of WIDTHS) {
      const label = `${width}px ${lang}`; let context;
      try {
        const at = await open(width, lang, () => ({ json: { at: "", calls: CALLS } })); context = at.context; const { page, errors, tap } = at;
        await page.waitForFunction(text => document.getElementById("openCallsTab").textContent === text, TAB[lang]);
        assert.ok(await page.locator(".booking-start").isVisible() && !await page.locator("#openCalls").isVisible(), `${label}: the clubs side opens first`);
        await page.waitForFunction(() => document.getElementById("startCity").value === "Wichita, KS");
        await tap(page.locator("#openCallsTab")); await page.locator(".open-call").first().waitFor();
        assert.ok(!await page.locator(".booking-start").isVisible(), `${label}: one side at a time`); assert.match(page.url(), /tab=calls/);
        const titles = await page.locator(".open-call h3").allTextContents(); assert.equal(titles.length, 20); assert.deepEqual(titles.slice(0, 3), ["Tuesday open mic", CALLS[0].title, "Battle of the Bands"], `${label}: own town first, then the soonest date`);
        const first = page.locator(".open-call", { hasText: "Harbour Fest" }); assert.match(await first.locator(".open-call__pay").textContent(), PAY[lang]); assert.match(await first.locator(".open-call__pay").textContent(), /£10 entry fee per band/); assert.match(await first.locator(".open-call__from").textContent(), /org-a\.example/);
        const link = first.locator(".open-call__apply"); assert.equal(await link.getAttribute("href"), "https://org-a.example/form"); assert.equal(await link.getAttribute("rel"), "noopener noreferrer"); assert.equal(await link.getAttribute("target"), "_blank");
        const sly = page.locator(".open-call", { hasText: "onerror" }); assert.equal(await sly.locator("img").count(), 0); assert.equal(await sly.locator(".open-call__apply").getAttribute("href"), "https://org-d.example/", `${label}: only https links`);
        const small = await page.evaluate(() => [...document.querySelectorAll(".stage-tabs button,#openCalls :is(button,a,input)")].filter(n => n.offsetParent && (n.getBoundingClientRect().height < 44 || n.getBoundingClientRect().width < 44)).map(n => n.textContent)); assert.deepEqual(small, [], `${label}: small tap targets`);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(wide <= 1, `${label}: scrolls sideways by ${wide}px`);
        if (width === 360 || width === 1280 || lang === "en") { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: path.join(output, `calls-${lang}-${width}.png`) }); }
        await tap(page.locator(".open-calls__more")); assert.equal(await page.locator(".open-call").count(), 26);
        await page.fill("#openCalls input", "bari"); assert.equal(await page.locator(".open-call").count(), 1); await page.fill("#openCalls input", "zzz"); assert.equal(await page.locator(".open-call").count(), 0); await page.fill("#openCalls input", "");
        await tap(page.locator(".open-calls__pill").nth(1)); assert.deepEqual(await page.locator(".open-call h3").allTextContents(), ["Battle of the Bands"], `${label}: Free to apply`);
        await tap(page.locator(".stage-tabs button").first()); assert.ok(await page.locator(".booking-start").isVisible() && !await page.locator("#openCalls").isVisible()); assert.doesNotMatch(page.url(), /tab=calls/);
        assert.deepEqual(errors, [], `${label}: page errors`); console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); } finally { await context?.close(); }
    }
    // Opened by its link: nothing found yet, then a failure that Try again mends.
    for (const [name, replies] of [["empty", [{ json: { at: "", calls: [] } }]], ["old-server", [{ json: { history: [] } }]], ["failed", [{ status: 503, json: { error: "x" } }, { json: { at: "", calls: CALLS.slice(0, 2) } }]]]) {
      let context; try {
        let n = 0; const at = await open(360, "en", () => replies[Math.min(n++, replies.length - 1)], "/booking.html?tab=calls"); context = at.context; const { page, tap, errors } = at;
        await page.waitForFunction(text => document.querySelector(".open-calls__status").textContent.includes(text), name !== "failed" ? "No open calls yet" : "didn't load"); if (name !== "old-server") await page.screenshot({ path: path.join(output, `${name}-360.png`) });
        if (name === "failed") { await tap(page.locator(".open-calls__more")); await page.locator(".open-call").first().waitFor(); }
        assert.deepEqual(errors, []); console.log(`ok ${name}`);
      } catch (error) { failures.push(`${name}: ${error.message}`); } finally { await context?.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("open-calls: the tab opens, sorts, filters, flags fees and links to the organiser.");
})();
