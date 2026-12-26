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
  row("a", { title: "Harbour Fest band applications with a deliberately long name that has to wrap", applyBy: inDays(2), fee: "yes", feeWords: "£10 entry fee per band", pays: "£150 per act", who: ["Bands based in Scotland", "Everyone in the band is 18 or over"], when: "12 June 2027" }),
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
    await page.route("https://api.danzstak.com/**", route => { const url = new URL(route.request().url()); return url.pathname === "/sigmund" && url.searchParams.get("calls") ? route.fulfill(reply()) : url.pathname === "/booking-pipeline" ? route.fulfill({ json: { artist: { name: "The Stacks", hometown: "Wichita, KS" } } }) : url.pathname === "/epk" ? route.fulfill({ json: { kit: { artistName: "The Stacks", genres: ["Punk"] }, published: true, publicId: "the-stacks" } }) : route.fulfill({ json: {} }); });
    await page.goto(origin + address, { waitUntil: "domcontentloaded" }); await page.locator(".stage-tabs").waitFor();
    const tap = async target => { await target.scrollIntoViewIfNeeded(); const b = await target.boundingBox(); assert.ok(b && b.height >= 44, `a tap target is ${b?.height}px high`); await (width < 500 ? page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) : page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)); };
    return { context, page, errors, tap };
  };
  try {
    for (const lang of LANGS) for (const width of WIDTHS) {
      const label = `${width}px ${lang}`; let context;
      try {
        const at = await open(width, lang, () => ({ json: { at: "", calls: CALLS } })); context = at.context; const { page, errors, tap } = at, posts = []; page.on("request", request => { if (request.method() !== "GET" && /outreach|email|pitch|credit/.test(request.url())) posts.push(request.url()); });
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
        // Pitch for free: the act's own details, in the organiser's language, copied, with the organiser's page opened and nothing sent.
        const italian = page.locator(".open-call", { hasText: "Battle of the Bands" }); await context.route("https://org-b.example/**", route => route.fulfill({ body: "ok" }));
        await page.evaluate(() => { window.copied = ""; Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async text => { window.copied = text; } } }); });
        await tap(italian.locator(".open-call__pitch button")); const words = italian.locator("textarea"); await words.waitFor(); assert.match(await words.inputValue(), /^Ciao Harbour Arts,[\s\S]*The Stacks, Punk, da Wichita, KS[\s\S]*https:\/\/danzstak\.com\/epk\.html\?id=the-stacks/);
        await words.fill("My own words"); if (lang === "en" && width === 360) { await italian.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(output, "pitch-360.png") }); }
        // The new tab opens blank first: what counts is that it then asks for the organiser's page.
        const [organiser] = await Promise.all([context.waitForEvent("page"), context.waitForEvent("request", request => request.url() === "https://org-b.example/form"), tap(italian.locator(".open-call__pitch .open-call__apply"))]); await organiser.close();
        assert.equal(await page.evaluate(() => window.copied), "My own words", `${label}: the member's own words are copied`); assert.ok(posts.length === 0, `${label}: nothing is sent: ${posts}`);
        await tap(page.locator(".open-calls__list > .open-calls__more")); assert.equal(await page.locator(".open-call").count(), 26);
        await page.fill("#openCalls input", "bari"); assert.equal(await page.locator(".open-call").count(), 1); await page.fill("#openCalls input", "zzz"); assert.equal(await page.locator(".open-call").count(), 0); await page.fill("#openCalls input", "");
        await tap(page.locator(".open-calls__pill").nth(1)); assert.deepEqual(await page.locator(".open-call h3").allTextContents(), ["Battle of the Bands"], `${label}: Free to apply`);
        await tap(page.locator(".stage-tabs button").first()); assert.ok(await page.locator(".booking-start").isVisible() && !await page.locator("#openCalls").isVisible()); assert.doesNotMatch(page.url(), /tab=calls/);
        assert.deepEqual(errors, [], `${label}: page errors`); console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); } finally { await context?.close(); }
    }
    // Music HQ (owner 24 Dec: "open calls should go in the hq"): own town first, three calls, See all opens the full tab; and with none.
    for (const lang of LANGS) for (const width of WIDTHS) for (const found of width === 360 ? [CALLS, []] : [CALLS]) {
      const label = `HQ ${width}px ${lang}${found.length ? "" : " none"}`; let context;
      try {
        context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, serviceWorkers: "block", locale: { en: "en-US", it: "it-IT", fr: "fr-FR", es: "es-ES" }[lang], hasTouch: width < 500, isMobile: width < 500 }); const page = await context.newPage(), errors = [];
        page.on("pageerror", error => errors.push(error.message)); await page.route(url => !url.href.startsWith(origin) && !url.href.startsWith("https://api.danzstak.com/"), route => route.abort());
        const answers = { "/auth/session": { authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "artist@danzstak.invalid" } }, "/profiles": { profile: { memberId: "11111111-1111-4111-8111-111111111111", name: "Test Artist", username: "testartist" } }, "/epk": { kit: { artistName: "Test Artist" }, published: true }, "/booking-pipeline": { venues: [], artist: { name: "Test Artist", hometown: "Wichita, KS" } }, "/secure-posts": { posts: [] }, "/friends": { friends: [], incoming: [], outgoing: [] }, "/people": { users: [] }, "/notifications": { notifications: [] }, "/stories": { stories: [], reels: [] }, "/groups": { groups: [] }, "/news": { articles: [] } };
        await page.route("https://api.danzstak.com/**", route => { const url = new URL(route.request().url()); return route.fulfill({ json: url.pathname === "/sigmund" ? { calls: found } : answers[url.pathname] || {} }); });
        await page.goto(`${origin}/feed.html?view=hq`, { waitUntil: "domcontentloaded" }); const block = page.locator("#hqOpenCalls"); await block.locator("h2").waitFor({ timeout: 15000 });
        await page.waitForFunction(text => document.querySelector("#hqOpenCalls h2").textContent === text, TAB[lang]);
        const titles = await block.locator("h3").allTextContents(); assert.deepEqual(titles, found.length ? ["Tuesday open mic", CALLS[0].title, "Battle of the Bands"] : [], label);
        const box = await block.boundingBox(), calendar = await page.locator(".gig-calendar").boundingBox(); assert.ok(box.y + box.height <= calendar.y + 1, `${label}: above the calendar`);
        const tools = await page.locator(".artist-hq-tools a").evaluateAll(links => links.map(link => { const r = link.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.left), Math.round(r.right), Math.round(r.height), link.scrollWidth > link.clientWidth, link.getAttribute("href")]; })); assert.ok(tools.length === 6 && tools[3][5] === "setlists.html" && tools[4][5] === "booking.html?tab=calls" && tools.every(item => item[1] >= 0 && item[2] <= width && item[3] === 44 && !item[4]) && new Set(tools.map(item => item[0])).size === 2, `${label}: shortcuts ${JSON.stringify(tools)}`);
        const small = await block.evaluate(node => [...node.querySelectorAll("a")].filter(link => link.getBoundingClientRect().height < 44).length); assert.equal(small, 0, `${label}: small tap targets`);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(wide <= 1, `${label}: scrolls sideways by ${wide}px`);
        if ((width === 360 || width === 1280) && (lang === "en" || found.length)) { await block.evaluate(node => scrollTo(0, node.getBoundingClientRect().top + scrollY - 420)); await page.waitForTimeout(300); await page.screenshot({ path: path.join(output, `hq-${lang}-${width}${found.length ? "" : "-none"}.png`) }); }
        if (found.length) { const see = block.locator("a.open-calls__more"); await see.scrollIntoViewIfNeeded(); const b = await see.boundingBox(); await Promise.all([page.waitForURL(/booking\.html\?tab=calls/), width < 500 ? page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) : page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)]); await page.locator("#openCalls .open-call").first().waitFor(); }
        assert.deepEqual(errors, [], `${label}: page errors`); console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); } finally { await context?.close(); }
    }
    // Apply with Sigmund (docs/tasks/67, B2): only in a browser with his extension; the date and the fee first, from a list read again.
    const ASKS = { en: "Apply with Sigmund", it: "Iscriviti con Sigmund", fr: "Postuler avec Sigmund", es: "Inscribirme con Sigmund" }, SHUT = { en: "This call has closed.", it: "Questo bando è chiuso.", fr: "Cet appel est clos.", es: "Esta convocatoria ya cerró." };
    for (const lang of LANGS) for (const width of WIDTHS) {
      const label = `Sigmund ${width}px ${lang}`; let context;
      try {
        let calls = CALLS, kit = { artistName: "The $& Stacks", genres: ["Punk"] }; const at = await open(width, lang, () => ({ json: { at: "", calls } }), "/booking.html?tab=calls"); context = at.context; const { page, tap, errors } = at;
        await page.locator(".open-call").first().waitFor(); assert.equal(await page.locator(".open-call__sigmund").count(), 0, `${label}: hidden without the extension`);
        await context.addInitScript(() => { const set = () => { document.documentElement.dataset.sigmundExtension = "3"; }; if (document.documentElement) set(); else new MutationObserver((_, watch) => { if (document.documentElement) { watch.disconnect(); set(); } }).observe(document, { childList: true }); window.handed = []; window.answer = { ok: false, reason: "consent" }; window.addEventListener("message", event => { if (event.data?.type === "danzstak:act") { window.handed.push(event.data); window.postMessage({ type: "danzstak:sigmund-answer", ...window.answer }, location.origin); } }); });
        await page.route("https://api.danzstak.com/epk", route => route.fulfill({ json: { kit, published: true, publicId: "the-stacks" } })); await page.reload(); const box = page.locator(".open-call", { hasText: "Harbour Fest" }).locator(".open-call__sigmund"), button = box.locator("button"), told = box.locator(".open-call__told"); await button.waitFor();
        await page.waitForFunction(text => document.querySelector(".open-call__sigmund button").textContent === text, ASKS[lang]);
        await tap(button); await page.waitForFunction(() => window.handed.length === 1); await told.locator("p").waitFor(); assert.equal(await told.locator("a").count(), 0, `${label}: no form before his yes`);
        await page.evaluate(() => { window.answer = { ok: true, reason: "" }; }); await tap(button); const link = told.locator(".open-call__apply"); await link.waitFor();
        const lines = await told.locator("p").allTextContents(); assert.equal(lines.length, 4); assert.match(lines[0], /\d/); assert.match(lines[1], /“Bands based in Scotland” · “Everyone in the band is 18 or over”/, `${label}: who can apply, before he writes`); assert.match(lines[2], PAY[lang]); assert.match(lines[2], /£10 entry fee per band/); assert.ok(lines[3].includes("The $& Stacks"), label);
        assert.deepEqual([await link.getAttribute("href"), await link.getAttribute("target"), await link.getAttribute("rel")], ["https://org-a.example/form", "_blank", "noopener noreferrer"]);
        const handed = await page.evaluate(() => window.handed.at(-1)); assert.deepEqual([handed.kit.artistName, handed.epkUrl, "photos" in handed], ["The $& Stacks", "https://danzstak.com/epk.html?id=the-stacks", false]);
        const bad = await box.evaluate(node => [document.documentElement.scrollWidth - document.documentElement.clientWidth > 1, [...node.querySelectorAll("a,button")].filter(item => item.getBoundingClientRect().height < 44).length]); assert.deepEqual(bad, [false, 0], label);
        if (width === 360 || width === 1280) { await box.evaluate(node => scrollTo(0, node.closest(".open-call").getBoundingClientRect().top + scrollY - 90)); await page.screenshot({ path: path.join(output, `sigmund-${lang}-${width}.png`) }); }
        // Closed since the page opened, or off the list: said, and nothing more goes to the extension.
        const count = await page.evaluate(() => window.handed.length); calls = [{ ...CALLS[0], applyBy: inDays(-1) }]; await tap(button); await told.getByText(SHUT[lang], { exact: true }).waitFor(); assert.equal(await told.locator(".open-call__apply").count(), 0);
        calls = []; await tap(button); await page.waitForFunction(text => { const line = document.querySelector(".open-call__sigmund .open-call__pay"); return line && line.textContent !== text; }, SHUT[lang]); assert.equal(await told.locator("a").getAttribute("href"), CALLS[0].page);
        calls = CALLS; kit = {}; await tap(button); await told.locator('a[href="epk.html"]').waitFor(); assert.equal(await page.evaluate(() => window.handed.length), count, `${label}: nothing handed over for a closed call`);
        assert.deepEqual(errors, [], `${label}: page errors`); console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); } finally { await context?.close(); }
    }
    // Opened by its link: nothing found yet, then a failure that Try again mends.
    for (const [name, replies] of [["empty", [{ json: { at: "", calls: [] } }]], ["old-server", [{ json: { history: [] } }]], ["failed", [{ status: 503, json: { error: "x" } }, { json: { at: "", calls: CALLS.slice(0, 2) } }]]]) {
      let context; try {
        let n = 0; const at = await open(360, "en", () => replies[Math.min(n++, replies.length - 1)], "/booking.html?tab=calls"); context = at.context; const { page, tap, errors } = at;
        await page.waitForFunction(text => document.querySelector(".open-calls__status").textContent.includes(text), name !== "failed" ? "No open calls yet" : "didn't load"); if (name !== "old-server") await page.screenshot({ path: path.join(output, `${name}-360.png`) });
        if (name === "failed") { await tap(page.locator(".open-calls__list > .open-calls__more")); await page.locator(".open-call").first().waitFor(); }
        assert.deepEqual(errors, []); console.log(`ok ${name}`);
      } catch (error) { failures.push(`${name}: ${error.message}`); } finally { await context?.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("open-calls: the tab opens, sorts, filters, flags fees and links to the organiser.");
})();
