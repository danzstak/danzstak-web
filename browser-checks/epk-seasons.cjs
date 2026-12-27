"use strict";
// Owner 2026-12-01: "theme looks for up coming holidays", "they should change with the seasons", "i want to be able to
// select the looks and see them". In the EPK builder at 320/360/390/430/1280px this check fails when:
// - a holiday or season look is missing from the picker or the swatch row under it;
// - a centre tap on a swatch doesn't pick that look, doesn't show the preview (opening it on a phone) in that season's
//   own ground colour and heading mark, or leaves two swatches pressed;
// - Seasonal doesn't follow the calendar (the clock is set to 31 October: Halloween);
// - a holiday look picked by name outside its own dates (Christmas, Valentine's on 31 October) doesn't show the default
//   look, Techno, with the member's pick still pressed (the closet, owner 14 Dec: "goes back to default");
// - a swatch is under 44px, the row pushes the page sideways, or anything is left untranslated in Italian.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const S = require("../assets/epk-seasons.js");
const baseUrl = "https://review.danzstak.test", root = process.cwd(), shots = path.resolve("docs/screenshots/epk-seasons");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const kit = { artistName: "Eroticon", hometown: "", genres: ["Techno"], look: "techno", actType: "electronic", shortPitch: "House, techno and breaks.", shortBio: "Eroticon plays house, techno and breaks.", bookingName: "Booking", bookingEmail: "booking@example.com", media: [], releases: ["Latch-On — 12-inch — 2024"] };
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const browser = await launch(), failures = [];
  try {
    for (const [width, lang] of [[320, "en"], [360, "en"], [390, "en"], [430, "it"], [1280, "en"]]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", locale: lang === "it" ? "it-IT" : "en-US" });
      const page = await context.newPage(), label = `${width}px ${lang}`, fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); }, errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.clock.setFixedTime(new Date(2026, 9, 31, 12));
      if (lang === "it") await page.addInitScript(() => { try { localStorage.setItem("danzstak_language", "it"); } catch {} });
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route("https://api.danzstak.com/**", route => { const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }; const body = p === "/auth/session" || p === "/auth/refresh" ? { authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", name: "Eroticon" } } : p === "/epk" ? { kit, publicId: "", published: false } : {}; return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) }); });
      await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
      const strip = page.locator("#epkLookSwatches");
      await strip.locator(".epk-look-swatch").first().waitFor({ state: "attached", timeout: 15000 });
      const options = await page.locator("#epkLook option").evaluateAll(nodes => nodes.map(n => n.value));
      for (const id of S.IDS) fail(options.includes(id), `${id} missing from the picker`);
      const chips = await strip.locator(".epk-look-swatch").evaluateAll(nodes => nodes.map(n => ({ look: n.dataset.look, h: n.getBoundingClientRect().height, name: n.textContent.trim() })));
      fail(chips.length === options.length && chips.every(c => c.h >= 43.5), `a swatch is missing or under 44px: ${JSON.stringify(chips)}`);
      if (lang === "it") fail(chips.some(c => c.name === "Natale") && chips.some(c => c.name === "Stagionale") && !chips.some(c => ["Christmas", "Seasonal", "Summer"].includes(c.name)), `Italian swatch names: ${chips.map(c => c.name).join(", ")}`);
      for (const id of ["christmas", "valentine", "halloween", "summer", "holiday"]) {
        if (width < 760 && await page.locator("body.epk-preview-open").count()) await page.locator("#toggleMobilePreview").click(); // back to the form
        const chip = strip.locator(`.epk-look-swatch[data-look="${id}"]`);
        await chip.scrollIntoViewIfNeeded();
        const box = await chip.boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(250);
        if (S.inCloset(id, new Date(2026, 9, 31, 12))) {
          const shown = await page.evaluate(() => { const p = document.getElementById("epkPreview"), r = p.getBoundingClientRect(); return { value: document.getElementById("epkLook").value, look: p.dataset.look, ground: getComputedStyle(p).backgroundColor, visible: r.width > 0 && r.top < innerHeight && r.bottom > 0, pressed: [...document.querySelectorAll(".epk-look-swatch[aria-pressed=true]")].map(n => n.dataset.look), overflow: document.documentElement.scrollWidth > innerWidth + 1 }; });
          fail(shown.value === id && shown.look === "techno", `${id}: out of its dates, wanted Techno: ${JSON.stringify(shown)}`);
          fail(shown.visible && !shown.overflow && shown.pressed.length === 1 && shown.pressed[0] === id, `${id}: preview, pick or width wrong: ${JSON.stringify(shown)}`);
          continue;
        }
        const season = id === "holiday" ? S.byId("halloween") : S.byId(id);
        const state = await page.evaluate(() => { const p = document.getElementById("epkPreview"), r = p.getBoundingClientRect(), mark = p.querySelector(".epk-body h2") ? getComputedStyle(p.querySelector(".epk-body h2"), "::before").content : ""; return { value: document.getElementById("epkLook").value, look: p.dataset.look, season: p.dataset.season, ground: getComputedStyle(p).backgroundColor, visible: r.height > 0 && r.top < innerHeight && r.bottom > 0, mark, pressed: [...document.querySelectorAll(".epk-look-swatch[aria-pressed=true]")].map(n => n.dataset.look), overflow: document.documentElement.scrollWidth > innerWidth }; });
        fail(state.value === id && state.look === "holiday" && state.season === season.id, `${id}: picked ${JSON.stringify(state)}`);
        fail(state.ground === rgb(season.ground), `${id}: ground ${state.ground}, wanted ${season.ground}`);
        fail(state.mark === `"${season.mark}"`, `${id}: heading mark ${state.mark}`);
        fail(state.visible, `${id}: the preview isn't on screen after the tap`);
        fail(state.pressed.length === 1 && state.pressed[0] === id, `${id}: pressed swatches ${state.pressed}`);
        fail(!state.overflow, `${id}: the page scrolls sideways`);
        if ([360, 1280].includes(width)) await page.screenshot({ path: path.join(shots, `${id}-${width}.png`) });
      }
      fail(!errors.length, `page errors: ${errors.join(" | ")}`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("EPK season looks browser checks passed (320, 360, 390, 430 it, 1280px): every holiday and season in the picker and the swatch row, a centre tap picks it and shows it in its own colours and mark, Seasonal follows the calendar, 44px swatches, no sideways scroll, Italian names.");
})().catch(error => { console.error(error); process.exitCode = 1; });
