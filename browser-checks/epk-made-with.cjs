"use strict";
// GROWTH part 2 (owner 2026-12-06): one quiet line at the foot of every public EPK, "Made with DanzStak · build your
// EPK free" → /?src=epk, in the visitor's language (en/it/fr/es). It sits after the EPK (never inside it, never in the
// 8x10), once, with a 44px target whose centre reaches it, readable (4.5:1) on the page behind it, and nothing
// overflows sideways. Techno and punk looks, 320/360/390/430 and 1280.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const output = path.resolve("docs/screenshots/epk-made-with");
const kit = { artistName: "Eroticon", genres: ["techno"], hometown: "San Francisco", shortBio: "Techno since 1988.", shortPitch: "Peace & Happiness - Love & Friendliness", publicDetails: { bookingEmail: true, bookingPhone: false, technical: false, hospitality: false, contacts: false }, bookingEmail: "booking@example.test", bookingName: "Shawn" };
const WORDS = { en: "Made with DanzStak · build your EPK free", it: "Fatto con DanzStak · crea il tuo EPK gratis", fr: "Fait avec DanzStak · crée ton EPK gratuitement", es: "Hecho con DanzStak · crea tu EPK gratis" };
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });

async function open(browser, { width, locale, url, look = "techno" }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: 800 }, locale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/auth/session") return route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: "{}" });
    if (p.startsWith("/epk/public/") || p.startsWith("/epk/versions/") || p.startsWith("/epk/version")) return route.fulfill(json({ kit: { ...kit, look }, publicId: "abc", published: true, publishedAt: "2026-12-01T00:00:00Z" }));
    if (p === "/signup/status") return route.fulfill(json({ open: true, left: 100 }));
    return route.fulfill(json({}));
  });
  await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors };
}

const luminance = rgb => { const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    const cases = [];
    for (const width of [320, 360, 390, 430, 1280]) cases.push({ width, locale: "en-US", look: "techno" });
    for (const [locale, width] of [["it-IT", 390], ["fr-FR", 360], ["es-ES", 430]]) cases.push({ width, locale, look: "punk" });
    for (const { width, locale, look } of cases) {
      const where = `${width}px ${locale} ${look}`, language = locale.slice(0, 2);
      const { context, page, errors } = await open(browser, { width, locale, look, url: "/epk.html?id=abc" });
      const line = page.locator(".ds-made-with");
      await line.waitFor({ state: "attached", timeout: 15000 });
      assert.equal(await line.count(), 1, `${where}: one line`);
      const link = line.locator("a");
      assert.equal((await link.textContent()).trim(), WORDS[language], `${where}: words`);
      assert.equal(new URL(await link.getAttribute("href"), base).search, "?src=epk", `${where}: link carries src=epk`);
      const facts = await page.evaluate(() => {
        const line = document.querySelector(".ds-made-with"), link = line.querySelector("a"), preview = document.getElementById("epkPreview");
        const box = link.getBoundingClientRect();
        let bg = null; for (let node = line; node && !bg; node = node.parentElement) { const c = getComputedStyle(node).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) bg = c; }
        if (!bg) bg = getComputedStyle(document.body).backgroundColor;
        const nums = c => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        return { inPreview: preview.contains(line), in8x10: Boolean(line.closest(".epk-8x10")), afterPreview: Boolean(preview.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING), height: box.height, width: box.width, fg: nums(getComputedStyle(link).color), bg: nums(bg || "rgb(255,255,255)"), overflow: document.documentElement.scrollWidth - window.innerWidth };
      });
      assert.equal(facts.inPreview, false, `${where}: never inside the EPK`);
      assert.equal(facts.in8x10, false, `${where}: never in the 8x10`);
      assert.ok(facts.afterPreview, `${where}: after the EPK`);
      assert.ok(facts.height >= 44, `${where}: 44px target (${facts.height})`);
      assert.ok(ratio(facts.fg, facts.bg) >= 4.5, `${where}: readable ${ratio(facts.fg, facts.bg).toFixed(2)}:1 fg ${facts.fg} bg ${facts.bg}`);
      assert.ok(facts.overflow <= 0, `${where}: no sideways scroll (${facts.overflow}px)`);
      await link.scrollIntoViewIfNeeded();
      const hit = await link.evaluate(node => { const r = node.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return node === at || node.contains(at); });
      assert.ok(hit, `${where}: the centre of the line reaches it`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `epk-made-with-${width}-${language}.png`), clip: await line.boundingBox().then(b => ({ x: 0, y: Math.max(0, b.y - 200 + (page.viewportSize().height - 800)), width: page.viewportSize().width, height: 260 })).catch(() => undefined) }).catch(() => {});
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Made with DanzStak: one quiet line after every public EPK, src=epk, en/it/fr/es, 44px, 4.5:1, 320-1280.");
})().catch(error => { console.error(error); process.exit(1); });
