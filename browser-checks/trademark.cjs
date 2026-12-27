"use strict";
// The trademark sheet, 320 to 1280px, four languages: empty at first, the name from the chat, the fee, each line copied, kept after a reload, deleted on two taps.
const assert = require("node:assert/strict"), { chromium } = require("playwright"), base = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8080", { WORDS } = require("../assets/trademark.js");
(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge" });
  async function run([width, lang, scheme = "light"]) {
    const t = text => WORDS[lang]?.[text] || text, context = await browser.newContext({ viewport: { width, height: 800 }, locale: lang, colorScheme: scheme, serviceWorkers: "block" }), page = await context.newPage(), errors = []; page.setDefaultTimeout(12000);
    page.on("pageerror", error => errors.push(error.message)); await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied = text; } } })); await page.route(url => !url.href.startsWith(base), route => route.abort());
    const main = page.locator("#tmMain"), button = text => main.getByRole("button", { name: t(text), exact: true }), fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where} ${width}`), shot = async name => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tm-${name}-${width}-${lang}.png`, fullPage: true }); };
    await page.goto(`${base}/trademark.html#name=Night%20Harbor`); await page.locator("#tm-name").waitFor(); assert.equal(await page.locator("#tm-name").inputValue(), "Night Harbor"); assert.equal(new URL(page.url()).hash, "", "the name leaves the address");
    await main.getByText(t("I'm not a lawyer. I can show you what the USPTO says. What to file is your call.")).waitFor(); assert.equal(await main.locator("input:checked, .num-pill[aria-pressed=true]").count(), 0, "nothing picked for them"); assert.ok(await main.locator(".tm-gap").count() >= 4); await fits("new"); await shot("new");
    await page.locator("#tm-owner").fill("Night Harbor LLC"); await page.locator("#tm-41").check(); await page.locator("#tm-41-goods").fill("Entertainment services in the nature of live musical performances"); await button("Yes, in more than one state").click(); await page.locator("#tm-41-first").fill("2024-05-01");
    await page.locator("#tm-25").check(); await button("Not yet").last().click(); assert.match(await main.locator(".tm-sum").textContent(), /2 × .*700/); assert.match(await main.textContent(), /150/);
    await main.locator("button.tm-line").nth(1).click(); assert.equal(await page.evaluate(() => window.copied), "Night Harbor LLC");
    const small = await main.locator("button, a, .tm-pick, input:not([type=checkbox])").evaluateAll(nodes => nodes.filter(node => node.getBoundingClientRect().height < 43.5).map(node => node.textContent || node.id)); assert.deepEqual(small, [], `44px ${width}`); await fits("filled"); await shot("filled");
    await page.reload(); await page.locator("#tm-41-goods").waitFor(); assert.equal(await page.locator("#tm-41-first").inputValue(), "2024-05-01"); assert.equal(await main.getByRole("link", { name: t("Open the USPTO's form") }).getAttribute("href"), "https://trademarkcenter.uspto.gov/");
    await button("Delete this sheet").click(); assert.equal(await page.locator("#tm-name").inputValue(), "Night Harbor", "not on one tap"); await button("Tap again to delete it").click(); assert.equal(await page.locator("#tm-name").inputValue(), ""); assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_trademark_sheet")), null);
    assert.deepEqual(errors, []); await context.close();
  }
  try { await Promise.all([[320, "fr"], [360, "it"], [390, "en"], [430, "es", "dark"], [1280, "en"]].map(run)); console.log("PASS trademark sheet: nothing picked, the fee, copied lines, kept and deleted on this device, 320 to 1280px, four languages"); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
