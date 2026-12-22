"use strict";
// The Signal as a downloadable zine (owner 16 Dec 2026: "Make the signal a downloadable PDF do each month a user can
// download the zine"). At 320/390 (touch) and 1280, English and Italian:
// - "Download this issue (PDF)" shows under the issue line, 44px, in the reader's language, and a centre tap opens the
//   print sheet (window.print) with the page titled after the issue, so "Save as PDF" names the file;
// - the zine holds a cover (masthead, issue and month, the cover story first), the contents, every story in full with
//   its byline, Around the scene, and no prices or ads;
// - printed, only the zine shows; a plain print of the page without the button stays the page;
// - signal.html?pdf=<n> asks for that issue, and the back-issue shelf links each issue's PDF.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const output = path.resolve("docs/screenshots/signal-pdf");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

const story = (id, extra) => ({ id, url: `https://danzstak.com/signal/${id}`, genres: [], language: "en", byline: "", kind: "news", picture: `https://api.danzstak.com/share/signal/${id}/photo?v=1`, ...extra });
const cover = story("0mxgs0szb-31f097f6", { byline: "signal", act: "The Signal", headline: "This is The Signal", deck: "Independent music news, from the people who make it." });
const second = story("0mxgry8dz-e964574b", { act: "Eroticon", kind: "release", headline: "Eroticon announces Seven Judges" });
const bodies = { [cover.id]: "The Signal starts today.\n\nIt is free, every month.", [second.id]: "Seven Judges is out in February.\n\nVinyl only." };
const issue = n => ({ issue: { number: n, month: n === 1 ? "2026-12" : "2026-11", open: n === 1 }, cover, contents: [second, cover], stories: [second, cover],
  scene: [{ outlet: "Mixmag", headline: "France grants electronic music heritage status", link: "https://mixmag.net/read/france", at: "2026-12-09T08:00:00Z" }] });

async function open(browser, width, locale, query = "") {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 760 : 900 }, locale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [], asked = [];
  page.on("pageerror", error => errors.push(error.message));
  const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
  await page.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname === "api.danzstak.com") {
      asked.push(url.pathname);
      const one = url.pathname.match(/^\/signal\/issue\/(current|\d+)$/);
      if (one) return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(issue(one[1] === "current" ? 1 : Number(one[1]))) });
      const full = url.pathname.match(/^\/signal\/story\/([^/]+)$/);
      if (full) { const s = [cover, second].find(item => item.id === full[1]); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ story: { ...s, body: bodies[s.id] } }) }); }
      if (url.pathname === "/signal/issues") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ issues: [{ number: 1, month: "2026-12", open: true, url: "https://danzstak.com/signal/issue/1" }, { number: 2, month: "2026-11", open: false, url: "https://danzstak.com/signal/issue/2" }] }) });
      if (url.pathname.startsWith("/share/signal/")) return route.fulfill({ status: 200, contentType: "image/png", body: fs.readFileSync("assets/signal/the-signal-mark.png") });
      if (url.pathname === "/signal/stories") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ stories: [], newsletters: [] }) });
      return route.fulfill({ status: 404, headers: cors, body: "{}" });
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.addInitScript(() => { window.__printed = []; window.print = () => window.__printed.push(document.title); });
  await page.goto(`${base}/signal.html${query}`, { waitUntil: "networkidle" });
  return { context, page, errors, asked };
}

async function centreTap(page, selector) {
  const box = await page.locator(selector).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if ((await page.viewportSize()).width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 390, 1280]) {
      for (const locale of ["en-US", "it-IT"]) {
        const italian = locale.startsWith("it"), where = `${width}px ${locale}`;
        const { context, page, errors, asked } = await open(browser, width, locale);
        const button = page.locator("#sgPdf");
        await button.waitFor({ state: "visible" });
        // Under Contact at the foot of the page, never at the top (owner 17 Dec).
        assert.ok(await page.evaluate(() => !!document.querySelector("#contact #sgPdf") && !document.querySelector("body > #sgPdfRow")), `${where}: the button sits in Contact, not at the top`);
        assert.equal(await page.evaluate(() => document.querySelector("#contact a[href^='mailto:']").getAttribute("href")), "mailto:press@danzstak.com", `${where}: Contact gives press@ (owner 17 Dec)`);
        assert.equal((await button.textContent()).trim(), italian ? "Scarica questo numero (PDF)" : "Download this issue (PDF)", `${where}: the button in the reader's language`);
        const box = await button.boundingBox();
        assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1, `${where}: 44px and on screen`);
        await button.scrollIntoViewIfNeeded();
        await centreTap(page, "#sgPdf");
        await page.waitForFunction(() => window.__printed.length === 1);
        assert.match((await page.evaluate(() => window.__printed[0])), italian ? /^The Signal - Numero 01 - dicembre 2026$/ : /^The Signal - Issue 01 - December 2026$/, `${where}: the PDF is named after the issue`);
        // Every story in full, cover first, with Around the scene and no prices.
        const zine = await page.evaluate(() => {
          const node = document.getElementById("sgZine");
          return { stories: [...node.querySelectorAll(".sg-zine__story .sg-zine__h")].map(h => h.textContent), paragraphs: node.querySelectorAll(".sg-zine__story .sg-zine__p").length, cover: node.querySelector(".sg-zine__coverh")?.textContent, toc: node.querySelectorAll(".sg-zine__contents li").length, scene: node.querySelectorAll(".sg-zine__scene li").length, text: node.textContent };
        });
        assert.deepEqual(zine.stories, [cover.headline, second.headline], `${where}: cover story first, then the rest`);
        assert.equal(zine.cover, cover.headline);
        assert.equal(zine.paragraphs, 4, `${where}: every story in full`);
        assert.equal(zine.toc, 2); assert.equal(zine.scene, 1);
        assert.doesNotMatch(zine.text, /[$€£]\s?\d|\d+(?:[.,]\d+)?\s?%/, `${where}: no prices in the zine`);
        assert.ok(asked.includes(`/signal/story/${cover.id}`) && asked.includes(`/signal/story/${second.id}`), `${where}: each story read in full`);
        // Printed, only the zine shows.
        await page.emulateMedia({ media: "print" });
        assert.equal(await page.evaluate(() => [...document.body.children].filter(node => node.id !== "sgZine" && getComputedStyle(node).display !== "none").length), 0, `${where}: printed, only the zine`);
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.getElementById("sgZine")).display), "none");
        await page.screenshot({ path: path.join(output, `zine-${width}-${italian ? "it" : "en"}.png`), fullPage: false });
        await page.emulateMedia({ media: "screen" });
        await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
        assert.equal(await page.evaluate(() => document.body.classList.contains("sg-zine-on")), false, `${where}: after printing, the page is back`);
        assert.deepEqual(errors, [], `${where}: no page errors`);
        await context.close();
      }
    }
    // A back issue: ?pdf=2 asks for Issue 2, and the shelf links each back issue's PDF.
    const { context, page, asked } = await open(browser, 390, "en-US", "?pdf=2");
    assert.equal((await page.locator("#sgPdf").textContent()).trim(), "Download Issue 2 (PDF)");
    await centreTap(page, "#sgPdf");
    await page.waitForFunction(() => window.__printed.length === 1);
    assert.ok(asked.includes("/signal/issue/2"), "the back issue is the one asked for");
    await page.locator('.sg-iss__pdf[href="/signal.html?pdf=2"]').waitFor({ state: "attached", timeout: 10000 });
    const link = await page.locator(".sg-iss__pdf").boundingBox();
    assert.ok(link.height >= 44 && link.width >= 44, "the PDF link is 44px");
    await context.close();
    console.log("PASS The Signal as a PDF zine: button, every story in full, named after the issue, back issues, no prices");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
