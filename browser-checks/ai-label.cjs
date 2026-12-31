"use strict";
// Pages with words the AI wrote and a person approved (docs/tasks/105-ai-label.md): nothing is shown, and a machine finds the mark in the head. An EPK, a shop and one of its items, a product.
const assert = require("node:assert/strict"), { chromium } = require("playwright"), base = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017";
(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: "msedge" });
  const look = async (width, lang, ai) => {
    const context = await browser.newContext({ viewport: { width, height: 844 }, locale: lang, serviceWorkers: "block" }), page = await context.newPage(), item = { id: "p1", title: "Tour shirt", description: "Black, soft, printed in Oakland.", imageUrl: "", priceCents: 2500, shippingCents: 500, inventory: 5, available: true, status: "published", shopName: "Rust Choir", memberId: "m1", aiWritten: ai };
    await context.route(url => !url.href.startsWith(base), route => { const at = new URL(route.request().url()).pathname, reply = body => route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) }); if (at.startsWith("/epk/public/")) return reply({ kit: { artistName: "Rust Choir", shortBio: "Loud since 2019.", bio: "Four people and a van.", genres: ["Punk"], aiWritten: ai, aiBuilt: true }, publicId: "rust" }); if (at.startsWith("/marketplace/bazaar/")) return reply({ product: item }); if (/shop/.test(at)) return reply({ shop: { name: "Rust Choir", description: "Shirts and records.", status: "published", memberId: "m1", aiWritten: ai, products: [item] } }); return route.fulfill({ status: 401, headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: "{}" }); });
    for (const [url, ready] of [["/epk.html?id=rust", "#epkPreview"], ["/product.html?id=11111111-1111-4111-8111-111111111111", "#productDescription"], ["/shop.html?member=member-0001", "#shopAbout"]]) {
      await page.goto(base + url, { waitUntil: "domcontentloaded" }); await page.locator(ready).filter({ hasText: /\S/ }).first().waitFor({ timeout: 8000 }).catch(() => { throw new Error(`${url}: nothing to read`); }); await page.waitForTimeout(300); assert.equal(await page.locator('meta[name="digital-source-type"]').count(), ai ? 1 : 0, `${url} ${ai}`); assert.doesNotMatch(await page.locator("body").innerText(), /Written with AI|Scritto con l'IA|Écrit avec l'IA|Escrito con IA/, url);
    }
    await context.close();
  };
  await Promise.all([look(320, "fr", true), look(390, "en", true), look(360, "it", true), look(430, "es", true), look(1280, "en", false)]); await browser.close(); console.log("PASS nothing is written under approved words on the EPK, the shop and the product; a machine finds the mark");
})().catch(error => { console.error(error); process.exit(1); });
