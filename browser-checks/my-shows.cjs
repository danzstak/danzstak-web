"use strict";
// My shows: stubs by year, printing one ticket alone, and the year's collage drawn on the device.
// Run with a local server: DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/my-shows.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const id = n => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;
(async () => {
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  const show = (n, title, startsAt, extra = {}) => ({ orderId: id(n), eventId: id(n + 50), title, venueName: ["The Fillmore", "Great American Music Hall", "Bottom of the Hill"][n % 3], startsAt, timezone: "America/Los_Angeles", flyer: n % 2 ? `${base}/assets/danzstak-share-card.jpg` : "", tickets: [{ code: "AB2C-9XYZ", name: "Mary Jones", tier: "GA", in: n % 2 === 0 }], ...extra });
  const shows = [show(1, "New Year at the Hall", new Date(Date.now() + 9 * 864e5).toISOString()), ...["Ghost Rider", "The Gills Reunion with a very long title that has to fit", "Night Shift", "Brass Riot", "Low Tide", "Paper Lanterns", "Eroticon"].map((name, i) => show(i + 2, name, `2025-0${i + 2}-15T04:00:00Z`)), show(20, "Midnight show", "2025-01-01T07:30:00Z")];
  try {
    for (const [width, lang, make, there] of [[320, "en", "Make my 2025 collage", "You were there"], [360, "it", "Crea il mio collage 2025", "C'eri anche tu"], [390, "en", "Make my 2025 collage", "You were there"], [430, "es", "Crear mi collage de 2025", "Estuviste allí"], [1280, "fr", "Créer mon collage 2025", "Tu y étais"]]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" }), page = await context.newPage(), errors = []; page.on("pageerror", error => errors.push(error.message));
      await context.addInitScript(code => { localStorage.setItem("danzstak_language", code); window.printed = 0; window.print = () => { window.printed++; }; }, lang);
      await page.route("https://api.danzstak.com/**", route => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify({ shows }) }));
      await page.goto(`${base}/shows.html`, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: make }).waitFor({ state: "visible" });
      const heads = await page.locator(".shows-year h2").evaluateAll(nodes => nodes.map(node => node.firstChild.textContent));
      assert.deepEqual(heads.slice(1), ["2025", "2024"], "the venue's own date decides the year"); assert.ok(await page.getByText(there).count() > 0);
      const small = await page.locator(".shows button, .shows a").evaluateAll(nodes => nodes.filter(node => node.getBoundingClientRect().height < 44).length); assert.equal(small, 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `nothing is cut at ${width}px`);
      if (width === 390) await page.screenshot({ path: "docs/screenshots/my-shows-390.png" });
      await page.locator(".shows-year").nth(1).locator(".show-stub + .shows-actions button").first().click();
      await page.waitForFunction(() => window.printed === 1); await page.emulateMedia({ media: "print" });
      const seen = await page.locator(".show-stub").evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).visibility === "visible").length); assert.equal(seen, 1, "only that ticket prints");
      if (width === 1280) await page.screenshot({ path: "docs/screenshots/my-shows-print.png" });
      await page.emulateMedia({ media: null });
      await page.getByRole("button", { name: make }).click();
      const image = page.locator(".shows-collage img").first(); await image.waitFor({ state: "visible" });
      assert.deepEqual(await image.evaluate(async node => { await node.decode(); return [node.naturalWidth, node.naturalHeight]; }), [1080, 1350]);
      const save = page.locator(".shows-collage a[download]"); assert.equal(await save.getAttribute("download"), "danzstak-2025.png");
      if (width === 390) { const bytes = await image.evaluate(async node => [...new Uint8Array(await (await fetch(node.src).catch(() => null))?.arrayBuffer?.() || [])]).catch(() => []); if (bytes.length) fs.writeFileSync("docs/screenshots/my-shows-collage.png", Buffer.from(bytes)); else { const [d] = await Promise.all([page.waitForEvent("download"), save.click()]); await d.saveAs("docs/screenshots/my-shows-collage.png"); } }
      assert.deepEqual(errors, []); await context.close();
    }
    console.log("PASS My shows: years, one ticket prints alone, and the collage of the year");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
