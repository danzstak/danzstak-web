"use strict";
// Royalty services (spec 98 step 1): from the questions to the services that fit, one service, "I've joined", and every service by
// country with search. English and French, 390 and 1360px; the list loads only when Services opens. Nothing real is sent.
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_LOCAL_URL || process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, ""), WORDS = JSON.parse(fs.readFileSync(`${__dirname}/../assets/royalties.js`, "utf8").match(/WORDS = (\{.*\});/)[1]);
(async () => {
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  const run = async ([width, lang]) => {
    const t = (text, values = {}) => { if (lang !== "en") assert.ok(WORDS[lang][text], `${lang}: ${text}`); return (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all); };
    const context = await browser.newContext({ viewport: { width, height: 860 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 }), page = await context.newPage(), errors = [], loaded = [];
    let kept = { answers: { wrote: "yes", role: "both", us: "yes", pro: "none", admin: "no", way: "self" }, me: { first: "", last: "", stage: "", label: "", publisher: "", ipi: "", publisherIpi: "" }, songs: [], revision: "r0" };
    page.on("pageerror", error => errors.push(error.message)); page.on("request", request => { if (/royalty-services\.js/.test(request.url())) loaded.push(request.url()); }); page.setDefaultTimeout(15000);
    await context.addInitScript(code => localStorage.setItem("danzstak_language", code), lang);
    await page.route(url => !url.href.startsWith(base), route => { const request = route.request(), url = new URL(request.url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST, OPTIONS" };
      if (url.host !== "api.danzstak.com") return route.abort(); if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (url.pathname !== "/set-lists") return route.fulfill({ status: 404, headers, json: {} });
      const body = request.method() === "POST" ? request.postDataJSON() : null; if (!body) return route.fulfill({ status: 200, headers, json: { lists: [], gigs: [], songs: [], royalties: kept, releaseAlerts: false } });
      kept = { ...body.sheet, revision: `r${Date.now()}` }; return route.fulfill({ status: 200, headers, json: { royalties: kept } }); });
    const main = page.locator("#royMain"), fits = async what => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${lang}: ${what} fits`);
    await page.goto(`${base}/royalties.html`); await page.locator("#roy-part-pick, [data-pick^='part-']").first().waitFor();
    assert.equal(loaded.length, 0, "the list waits until Services opens");
    // An older sheet that said "in the US": US is already chosen; then the two new questions.
    assert.equal(await page.locator("#roy-country-pick").inputValue(), "US"); await page.locator('[data-pick="part-act"]').click(); await page.locator("#roy-recorded-pick").selectOption("US");
    await page.locator('[data-go="services"]').click(); await main.getByText(t("For the songs"), { exact: true }).waitFor(); assert.equal(loaded.length, 1);
    const ids = await page.locator("[data-service]").evaluateAll(rows => rows.map(row => row.dataset.service));
    for (const id of ["ascap", "bmi", "mlc", "soundexchange", "alltrack"]) assert.ok(ids.includes(id), id); assert.ok(ids.indexOf("ascap") < ids.indexOf("bmi"));
    for (const words of ["For the recordings", "Not for you now", "Your distributor", "Streams and downloads. Ask if it also claims your music on YouTube."]) await main.getByText(t(words), { exact: true }).first().waitFor();
    assert.match(await main.locator(".roy-sigmund").innerText(), /Sigmund/); assert.doesNotMatch(await main.innerText(), /\b(null|undefined)\b/); await fits("services");
    if (process.env.SHOTS && width === 390 && lang === "en") await page.screenshot({ path: process.env.SHOTS, fullPage: false });
    // One service: what it pays, the part that's yours, its link in a new tab, and "I've joined".
    await page.locator('[data-service="mlc"]').click(); await main.getByText(t("Only you do this part"), { exact: true }).waitFor(); await main.getByText(t("Details in English")).waitFor(); assert.doesNotMatch(await main.innerText(), /\b(null|undefined)\b/); if (process.env.SHOTS && width === 390 && lang === "en") await page.screenshot({ path: process.env.SHOTS.replace(".png", "-one.png") });
    const link = main.getByRole("link", { name: t("Open its sign-up page") }); assert.match(await link.getAttribute("href"), /^https:\/\//); assert.equal(await link.getAttribute("target"), "_blank"); await fits("one service");
    await main.getByRole("button", { name: t("I've joined") }).click(); await main.getByRole("button", { name: t("I haven't joined it") }).waitFor(); await page.waitForTimeout(300); assert.deepEqual(kept.answers.joined, ["mlc"]);
    // Kenya's society: check first, no link.
    await page.locator("#royBack").click(); await main.getByRole("button", { name: t("Every service, by country") }).click(); await page.locator("#roy-every-country").selectOption("KE");
    await page.locator('[data-service="mcsk"]').click(); assert.equal(await main.getByRole("link", { name: t("Open its sign-up page") }).count(), 0); await main.getByText(t("Check this one first. There's no link to it here until a person has looked.")).waitFor();
    await page.locator("#royBack").click(); await main.getByRole("searchbox").fill("gema"); await page.locator("#roy-every-country").selectOption("any"); await page.locator("#roy-every-country").selectOption("DE"); await page.locator('[data-service="gema"]').waitFor(); await fits("every service");
    assert.deepEqual(errors, [], errors.join("\n")); await context.close();
  };
  try { for (const setting of [[390, "en"], [1360, "en"], [390, "fr"], [1360, "fr"]]) await run(setting); console.log("PASS royalty services in the browser: fits, one service, joined, every service by country; 390 and 1360px, English and French"); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
