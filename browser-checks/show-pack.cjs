"use strict";
// The show pack, 320 to 1280px, four languages: the show is already in, the contract and the sheet as they print, posts copied, the flyers
// open on the same show and what was typed is still there on the way back. Also: signed out, and not in the paid Sigmund.
const assert = require("node:assert/strict"), { chromium } = require("playwright"), base = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8080", { WORDS } = require("../assets/show-pack.js"), { DOCS, BLANK } = require("../assets/show-docs.js");
const day = add => { const at = new Date(Date.now() + add * 86400000); return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`; };
const own = [{ id: "own_aaaaaaaaaaaa", date: day(3), venue: "Maybe Hall", state: "Offer" }, { id: "own_bbbbbbbbbbbb", date: day(9), venue: "The Pit", town: "Oakland", address: "1 Main St, Oakland", doors: "20:00", fee: 777, currency: "USD", contact: "Ana", notes: "secret note", state: "Confirmed" }];
(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge" });
  async function run([width, lang, scheme = "light"]) {
    const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key]), context = await browser.newContext({ viewport: { width, height: 800 }, locale: lang, colorScheme: scheme, serviceWorkers: "block" }), page = await context.newPage(), errors = []; let member = false, paid = false;
    page.on("pageerror", error => errors.push(error.message)); await page.addInitScript(() => { window.print = () => { window.printed = document.title; }; Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied = text; } } }); });
    await page.route(url => !url.href.startsWith(base), route => {
      const url = new URL(route.request().url()), reply = (json, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(json) });
      if (url.host !== "api.danzstak.com") return route.abort(); assert.equal(route.request().method(), "GET", "nothing is sent"); if (!member) return reply({ error: "Authentication required." }, 401);
      if (url.pathname === "/sigmund") return reply({ enabled: true, ...(paid ? { flyers: true } : {}) }); if (url.pathname === "/epk") return reply({ kit: { artistName: "Night Shift" } }); if (url.pathname === "/booking-pipeline") return reply({ venues: [], ownShows: own }); return reply({});
    });
    const main = page.locator("#spMain"), button = text => main.getByRole("button", { name: t(text), exact: true }), paper = main.locator(".sp-paper"), fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where} ${width}`);
    const tap = async target => { const box = await target.boundingBox(); assert.ok(box.height >= 44, `44px: ${await target.textContent()}`); await target.click(); };
    await page.goto(`${base}/show-pack.html`); await main.getByRole("link", { name: t("Join DanzStak free") }).waitFor(); await fits("signed out");
    member = true; await page.reload(); await main.getByText(t("The show pack is part of the paid Sigmund, which isn't on sale yet.")).waitFor(); assert.equal(await main.locator("input").count(), 0);

    // The next confirmed show is in, not the earlier offer.
    paid = true; await page.reload(); await paper.waitFor(); const words = DOCS[lang]; assert.equal(await page.locator("#sp-venue").inputValue(), "The Pit"); let text = await paper.textContent();
    for (const part of [words.contract, "Night Shift", "1 Main St, Oakland", "777"]) assert.ok(text.includes(part), part); assert.ok(text.includes(BLANK)); assert.doesNotMatch(text, /secret note/); await fits("contract");
    await tap(button("See the papers")); assert.ok(await main.locator(".sp-papers h2").evaluate(node => { const { top } = node.getBoundingClientRect(); return top >= 0 && top < innerHeight; }), "jumps to the papers");
    await page.locator("#sp-buyer").fill("Pit Ltd"); await page.locator("#sp-deposit").fill("900"); await main.getByText(t("The amount paid ahead is more than the fee.")).waitFor(); await page.locator("#sp-deposit").fill("100"); assert.ok((await paper.textContent()).includes("Pit Ltd"));
    await tap(button("A share of the door")); assert.equal(await page.locator("#sp-fee").isVisible(), false); await page.locator("#sp-door").fill("70"); assert.doesNotMatch(await paper.textContent(), /777/); await tap(button("A fee"));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sp-contract-${width}-${lang}.png`, fullPage: true });
    await tap(button("Print or save as PDF")); assert.match(await page.evaluate(() => window.printed), new RegExp(`Night Shift ${day(9)}`)); await page.emulateMedia({ media: "print" }); assert.equal(await page.locator("#sp-act").isVisible(), false); assert.equal(await button("Contract").isVisible(), false); assert.ok(await paper.isVisible(), "only the paper prints");
    if (process.env.SHOTS) await page.pdf({ path: `${process.env.SHOTS}/sp-${width}-${lang}.pdf`, format: "A4" }).catch(() => {}); await page.emulateMedia({ media: "screen", colorScheme: scheme });

    // The papers in another language than the page.
    const other = lang === "it" ? "fr" : "it"; await tap(main.getByRole("button", { name: other === "it" ? "Italiano" : "Français", exact: true })); assert.ok((await paper.textContent()).includes(DOCS[other].contract));
    await tap(button("Show-day sheet")); text = await paper.textContent(); assert.ok(text.includes(DOCS[other].sheet) && text.includes("Ana")); assert.doesNotMatch(text, /777|____/); await fits("sheet"); await tap(button("Copy the words")); assert.match(await page.evaluate(() => window.copied), /The Pit/);
    await tap(button("Posts")); await tap(main.getByRole("button", { name: t("Copy post {n}", { n: 3 }), exact: true })); assert.match(await page.evaluate(() => window.copied), /Night Shift, The Pit/); await fits("posts");

    // Another show clears the last one's deal; the flyers open on this show, and coming back keeps what was typed.
    await page.locator("#spShow").selectOption({ index: 0 }); await main.getByText(t("This show isn't confirmed yet.")).waitFor(); assert.equal(await page.locator("#sp-buyer").inputValue(), ""); await page.locator("#spShow").selectOption({ index: 1 }); await page.locator("#sp-buyer").fill("Pit Ltd"); await page.locator("#sp-price").fill("$10");
    await tap(main.locator(".sp-papers").getByRole("button", { name: t("Flyer"), exact: true })); await tap(button("Make the flyers")); await page.waitForURL(/flyer\.html/); await page.locator(".fl-pick").first().waitFor(); assert.match(await page.locator(".fl-pick").first().getAttribute("aria-label"), /Night Shift.*The Pit.*\$10/);
    await page.goto(`${base}/show-pack.html`); await page.locator("#sp-buyer").waitFor(); assert.equal(await page.locator("#sp-buyer").inputValue(), "Pit Ltd");
    await page.locator("#sp-act").fill(""); await main.getByText(t("Add the act, the date and the venue first.")).waitFor(); assert.deepEqual(errors, [], `${width}`); await context.close();
  }
  const all = [[320, "fr"], [360, "it", "dark"], [390, "en"], [430, "es"], [1280, "en", "dark"]].filter(([width]) => !process.env.WIDTHS || process.env.WIDTHS.split(",").includes(String(width))); await Promise.all(all.map(run)); await browser.close();
  console.log("PASS show pack: the show is in, contract and sheet print, papers in another language, posts copied, flyers on the same show, 320 to 1280px");
})().catch(error => { console.error(error); process.exit(1); });
