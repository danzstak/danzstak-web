"use strict";
// Owner 2026-12-09, his own EPK opened from its link: "When opening the epk the edits should not be there. When sending to
// a prospective booking agent", "Also the search bar should not be there in the sent EPK". A public (?id=) or pitch
// (?outreach=) EPK shows only the EPK: no top bar (search, bell, SYNC), no "Build it myself / AI redesign", no Copy link
// or QR code; the PDF downloads sit under the EPK. Checked signed in as the owner (the case on his phone), at
// 320/360/390/430/1280. The builder (no id) keeps its bar and the AI buttons.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const kit = { artistName: "Eroticon", genres: ["electronic"], hometown: "San Francisco", shortBio: "Techno since 1988.", shortPitch: "Peace & Happiness - Love & Friendliness", look: "techno", aiBuilt: false };
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });

async function open(browser, width, url) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: 800 }, locale: "en-US", hasTouch: touch, isMobile: touch });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "owner@danzstak.test" } }));
    if (p === "/epk/ai") return route.fulfill(json({ available: true, owned: true, priceCents: 500, feeCents: 130, totalCents: 630, rewritesIncluded: 3 }));
    if (p.startsWith("/epk/public/")) return route.fulfill(json({ kit, publicId: "abc", published: true, publishedAt: "2026-12-01T00:00:00Z" }));
    if (p.startsWith("/epk/outreach/")) return route.fulfill(json({ kit, bookingShare: true, private: true, disclosure: "Private booking EPK.", permissions: { allowPdf: true } }));
    return route.fulfill(json({}));
  });
  await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors };
}

(async () => {
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) {
      for (const url of ["/epk.html?id=abc", "/epk.html?outreach=o1#token=t"]) {
        const where = `${width}px ${url}`;
        const { context, page, errors } = await open(browser, width, url);
        await page.locator("#epkPreview h1, #epkPreview .epk-name").first().waitFor({ timeout: 15000 });
        await page.waitForTimeout(800); // let the AI and the top bar scripts run
        const facts = await page.evaluate(() => {
          const shown = node => Boolean(node) && getComputedStyle(node).display !== "none" && node.getClientRects().length > 0;
          const actions = document.getElementById("publicEpkActions"), preview = document.getElementById("epkPreview");
          return {
            header: shown(document.querySelector("body > header")),
            search: [...document.querySelectorAll("input[type=search], .ds-top-search-button, .top-search-toggle")].some(shown),
            ai: shown(document.getElementById("epkAiChoice")) || shown(document.getElementById("epkAiStart")),
            copy: shown(document.getElementById("copyEpkLink")), qr: shown(document.getElementById("showEpkQr")),
            pdfAfter: Boolean(preview.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING),
            pdf: shown(document.getElementById("printEpk")),
            sideways: document.documentElement.scrollWidth > innerWidth
          };
        });
        assert.equal(facts.header, false, `${where}: no top bar`);
        assert.equal(facts.search, false, `${where}: no search`);
        assert.equal(facts.ai, false, `${where}: no AI buttons`);
        assert.equal(facts.copy, false, `${where}: no Copy link`);
        assert.equal(facts.qr, false, `${where}: no QR code`);
        assert.ok(facts.pdfAfter, `${where}: the PDF downloads sit under the EPK`);
        assert.ok(facts.pdf, `${where}: the full PDF is still offered`);
        assert.equal(facts.sideways, false, `${where}: nothing sideways`);
        assert.deepEqual(errors, [], `${where}: no page errors`);
        await context.close();
      }
    }
    // The builder keeps its top bar and the AI buttons.
    const { context, page } = await open(browser, 390, "/epk.html");
    await page.locator("#epkAiStart").waitFor({ timeout: 15000 });
    assert.ok(await page.locator("body > header").isVisible(), "builder keeps its top bar");
    // Owner 9 Dec: "After opening the epk the phones back button should go to build epk not exit out". Open my EPK and the
    // public and private links open in this window, so Back comes back to the builder (a new window had no page to go back to).
    for (const id of ["epkTopOpen", "publicLink", "privateLink"]) assert.equal(await page.locator(`#${id}`).getAttribute("target"), null, `${id} opens in this window`);
    await page.evaluate(() => { const link = document.getElementById("publicLink"); link.href = new URL("epk.html?id=abc", location.href).href; document.getElementById("publicLinkRow").hidden = false; });
    await page.locator("#epkTopOpen").waitFor({ state: "visible" });
    await page.locator("#epkTopOpen").click();
    await page.waitForURL(/epk\.html\?id=abc/);
    await page.goBack();
    await page.waitForURL(url => !url.search.includes("id="));
    await page.locator("#epkAiStart").waitFor({ timeout: 15000 });
    await context.close();
    console.log("Sent EPK: no top bar, search, AI buttons, Copy link or QR; PDFs under the EPK; 320-1280, public and pitch links. Back from Open my EPK returns to the builder.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
