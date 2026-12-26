"use strict";
// Flyers from Sigmund, 320 to 1280px, four languages: asked for in his panel, three finished ones, one picked, changed, downloaded as a
// picture and as a print PDF, and handed to Create event. Also: nothing known yet, signed out, three a day.
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright"), base = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8080", { WORDS } = require("../assets/flyer.js");
const day = add => { const at = new Date(Date.now() + add * 86400000); return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`; };
const CDN = "https://dk7kawr758jtd.cloudfront.net", photo = fs.readFileSync("assets/danzstak-share-fb-v2.jpg"), logo = fs.readFileSync("assets/danzstak-d-icon.png");
const own = [{ id: "own_aaaaaaaaaaaa", date: day(0), venue: "The Pit", town: "Oakland", address: "1 Main St, Oakland", doors: "20:00", fee: 777, currency: "USD", contact: "Secret Booker", state: "Confirmed" }, { id: "own_bbbbbbbbbbbb", date: day(9), venue: "Elbo Room", town: "Oakland", state: "Confirmed" }];
(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge" });
  async function run([width, lang, scheme = "light"]) {
    const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key]), context = await browser.newContext({ viewport: { width, height: 800 }, locale: lang, colorScheme: scheme, hasTouch: width < 900, serviceWorkers: "block", acceptDownloads: true }), page = await context.newPage(), errors = []; let member = false, known = true, paid = false;
    page.on("pageerror", error => errors.push(error.message));
    await page.route(url => !url.href.startsWith(base), route => {
      const url = new URL(route.request().url()), headers = { "access-control-allow-origin": url.origin === CDN ? "*" : base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, reply = (json, status = 200) => route.fulfill({ status, headers, json });
      if (url.origin === CDN) return route.fulfill({ headers, contentType: url.pathname.endsWith("png") ? "image/png" : "image/jpeg", body: url.pathname.endsWith("png") ? logo : photo }); if (url.host !== "api.danzstak.com") return route.abort();
      if (!member) return reply({ error: "Authentication required." }, 401); if (url.pathname === "/auth/session") return reply({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } });
      if (url.pathname === "/sigmund") return reply({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30, ...(paid ? { flyers: true } : {}) }); if (url.pathname === "/sigmund/chat") return reply({ answer: "Here are the words.", asksLeftToday: 29 }); if (url.pathname === "/epk") return reply(known ? { kit: { artistName: "Night Shift", heroImage: `${CDN}/hero.jpg`, logoImage: `${CDN}/logo.png` } } : { kit: {} }); if (url.pathname === "/booking-pipeline") return reply(known ? { venues: [], ownShows: own } : {}); return reply({});
    });
    const main = page.locator("#flMain"), button = text => main.getByRole("button", { name: t(text), exact: true }), tap = async target => { await target.evaluate(node => node.scrollIntoView({ block: "center" })); const box = await target.boundingBox(); assert.ok(box.height >= 43.5 && box.width >= 43.5, `${width}: 44px`); await page.mouse.click(box.x + box.width / 2, box.y + Math.min(box.height / 2, 200)); };
    const shot = name => process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/fl-${name}-${width}-${lang}.png`, fullPage: true }) : null, fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: ${where} fits`);
    const colours = canvas => canvas.evaluate(node => { const { data } = node.getContext("2d").getImageData(0, 0, node.width, node.height), seen = new Set(); for (let at = 0; at < data.length; at += 4 * 997) seen.add(`${data[at] >> 4},${data[at + 1] >> 4},${data[at + 2] >> 4}`); return seen.size; });
    const words = asked => page.evaluate(text => sessionStorage.setItem("danzstak_flyer_words", text), asked);
    await page.goto(`${base}/flyer.html`); await main.getByRole("link", { name: t("Join DanzStak free") }).waitFor(); await fits("signed out");

    // Not in the paid Sigmund: the page says so, and he answers with the words instead of opening it.
    const askHim = async () => { await page.goto(`${base}/booking.html`); await page.locator(".sigmund-button").click(); const box = page.locator(".sigmund-panel textarea"); await box.waitFor(); await page.waitForFunction(() => !document.querySelector(".sigmund-panel textarea").disabled); await page.waitForTimeout(400); await box.fill({ en: "make me a flyer for tonight", it: "fammi un volantino per stasera", fr: "fais-moi un flyer pour ce soir", es: "hazme un flyer para esta noche" }[lang]); await page.locator(".sigmund-send").click(); };
    member = true; await page.reload(); await main.getByText(t("Flyers are part of the paid Sigmund, which isn't on sale yet. Ask Sigmund for your flyer's words: he writes them for you now.")).waitFor(); assert.equal(await main.locator("canvas, input").count(), 0); await fits("closed"); await shot("closed"); await askHim(); await page.locator(".sigmund-panel").getByText("Here are the words.").waitFor(); assert.match(page.url(), /booking\.html/); paid = true; await page.goto(`${base}/flyer.html`); await page.locator("#fl-act, .fl-pick").first().waitFor();

    // Nothing known: he asks for what is missing, and three plain ones come from type and colour alone.
    member = true; known = false; await page.reload(); await page.locator("#fl-act").waitFor(); await tap(button("Show my three flyers")); await main.locator("[role=alert]").getByText(t("Add the act, the date and the venue first.")).waitFor(); await fits("form");
    await page.locator("#fl-act").fill("Les Éléphants Électriques"); await page.locator("#fl-date").fill(day(3)); await page.locator("#fl-venue").fill("Café Zoë"); await tap(button("Show my three flyers")); assert.equal(await main.locator(".fl-pick canvas").count(), 3); await shot("plain"); await fits("plain three");

    // Tonight's gig: the show, the act, the photo and the logo are already in.
    known = true; await words("can you draw a flyer for tponights gig"); await page.reload(); await main.locator(".fl-pick").first().waitFor(); const names = await main.locator(".fl-pick").evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-label")));
    for (const name of names) { assert.match(name, /Night Shift.*The Pit.*1 Main St/); assert.doesNotMatch(name, /777|Secret/, "no fee, no contact"); } assert.equal(new Set(await main.locator(".fl-pick canvas").evaluateAll(nodes => nodes.map(node => node.toDataURL().slice(-4000)))).size, 3, "three different flyers");
    for (const canvas of await main.locator(".fl-pick canvas").all()) assert.ok(await colours(canvas) > 8, "drawn"); assert.match(await main.locator(".num-small").textContent(), new RegExp(t("age limit"))); await shot("three"); await fits("three");
    await page.locator("#flShow").selectOption({ index: 1 }); assert.match(await main.locator(".fl-pick").first().getAttribute("aria-label"), /Elbo Room/); await page.locator("#flShow").selectOption({ index: 0 });

    // One picked: words, size, colour, photo; then it is saved.
    await tap(main.locator(".fl-pick").nth(width % 3)); const big = main.locator(".fl-big"); await big.waitFor(); await page.locator("#fl-price").fill("$10"); await page.waitForFunction(() => document.querySelector(".fl-big").getAttribute("aria-label").includes("$10")); await fits("finish");
    const before = await big.evaluate(node => node.toDataURL()); await tap(button("Yellow")); await page.waitForTimeout(100); assert.notEqual(await big.evaluate(node => node.toDataURL()), before, "the colour changes"); await tap(button("Story")); await page.waitForTimeout(100); assert.deepEqual(await big.evaluate(node => [node.width, node.height]), [1080, 1920]); await shot("finish");
    const save = async () => { const [file] = await Promise.all([page.waitForEvent("download"), tap(button("Download"))]); return [file.suggestedFilename(), fs.readFileSync(await file.path())]; }; let [name, bytes] = await save(); assert.equal(name, `night-shift-${day(0)}-story.jpg`); assert.equal(bytes.readUInt16BE(0), 0xffd8); if (process.env.SHOTS) fs.writeFileSync(`${process.env.SHOTS}/made-${width}.jpg`, bytes);
    await tap(button("Print A4")); await main.getByText(t("Print sizes come as a PDF with 3 mm of bleed for the print shop.")).waitFor(); [name, bytes] = await save(); assert.match(name, /-a4\.pdf$/); assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    await tap(button("Change the photo")); await page.locator("#flSay").getByText(t("Tick the box first: the pictures must be yours to use.")).waitFor(); await page.locator("#flMine").check(); await page.locator("#fl-file-photo").setInputFiles({ name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("no") }); await page.locator("#flSay").getByText(t("Use a JPEG, PNG or WebP picture under 15 MB.")).waitFor(); await page.locator("#fl-file-photo").setInputFiles("assets/danzstak-d-icon.png"); await tap(button("No photo")); assert.ok(!await page.locator("#flMove").isVisible());

    // Three different ones a day; the fourth waits, the first can still be changed.
    for (const venue of ["Two", "Three", "Four"]) { await page.locator("#fl-venue").fill(venue); if (venue === "Four") { await tap(button("Download")); await page.locator("#flSay").getByText(t("You've made 3 flyers in 24 hours. You can still change those three; a new show opens up tomorrow.")).waitFor(); } else await save(); } await page.locator("#fl-venue").fill("The Pit"); await save();

    // For the event: Create event opens with the flyer and its facts.
    await tap(button("Use it for my event")); await page.waitForURL(/feed\.html/); await page.locator(".ev-creator .ds-media-pick__media img").waitFor({ timeout: 20000 }); assert.equal(await page.locator(".ev-creator .ev-title").inputValue(), "Night Shift"); assert.ok(await page.locator(".ev-creator input").evaluateAll(nodes => nodes.some(node => node.value === "The Pit")), "the venue is in"); assert.equal(await page.evaluate(() => sessionStorage.getItem("danzstak_flyer_event")), null, "once");

    // Asked for in Sigmund's panel.
    await askHim(); await page.waitForURL(/flyer\.html/); await main.locator(".fl-pick").first().waitFor(); assert.match(await main.locator(".fl-pick").first().getAttribute("aria-label"), /The Pit/);
    assert.deepEqual(errors, [], `${width}`); await context.close();
  }
  const all = [[320, "fr"], [360, "it", "dark"], [390, "en"], [430, "es"], [1280, "en", "dark"]].filter(([width]) => !process.env.WIDTHS || process.env.WIDTHS.split(",").includes(String(width))); for (let at = 0; at < all.length; at += 3) await Promise.all(all.slice(at, at + 3).map(run)); await browser.close();
  console.log("PASS flyers: asked for, three to choose from, changed, saved as picture and PDF, used for an event, 320 to 1280px, four languages");
})().catch(error => { console.error(error); process.exit(1); });
