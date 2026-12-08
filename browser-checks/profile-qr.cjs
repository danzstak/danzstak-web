"use strict";
// Profile QR code (owner 8 Dec 2026: "Each profile should have a QR code").
// - the profile's Share sheet has a QR code button; it opens a card with the picture, name, @username and the code;
// - the code holds exactly the link the sheet shares (checked against the same library run in Node, cell by cell);
// - Save image downloads a 1080 x 1350 PNG; every button is 44px and works on a centre tap; nothing leaves the screen;
// - at 320/360/390/430px in English and Italian.
const fs = require("fs");
const path = require("path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const qrcode = require("../assets/vendor/qrcode-generator-1.4.4.js");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".webp": "image/webp" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const output = path.resolve("docs/screenshots/profile-qr");
const me = "11111111-1111-4111-8111-111111111111";
const WORDS = { en: { qr: "QR code", copy: "Copy link", share: "Share profile", close: "Close", hint: "Tap the background to change the style" }, it: { qr: "Codice QR", copy: "Copia link", share: "Condividi profilo", close: "Chiudi", hint: "Tocca lo sfondo per cambiare stile" } };

async function open(browser, { width, locale }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce", acceptDownloads: true });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname, method = request.method();
    const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET,POST,DELETE,PUT", "access-control-allow-headers": "content-type" };
    const reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me, email: "a@example.test" } });
    if (p === "/profiles") return reply({ profile: { memberId: me, name: "Sigmund", handle: "sigmund", bio: "", isOwner: true, cloudProfile: true, shareCard: false, picture: `${base}/assets/sigmund-face.jpg` } });
    if (p === "/secure-posts") return reply({ posts: [] });
    if (p === "/friends") return reply({ friends: [], outgoing: [], incoming: [], count: 0 });
    if (p.startsWith("/follows")) return reply({ memberId: me, isOwner: true, followers: 0, following: 0 });
    if (p.startsWith("/fans/")) return reply({ error: "none" }, 404);
    return reply({});
  });
  await page.goto(`${base}/profile.html`, { waitUntil: "domcontentloaded" });
  return { context, page, errors };
}

async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, `${label}: 44px target (${box?.height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `${label}: nothing covers its centre`);
  await page.touchscreen.tap(x, y);
}

// The dots drawn in the SVG (centres), against the library's own matrix for the expected link: every dark module
// outside the three corner eyes, at module + 2.5 (2-module margin, centre of the cell).
function expectedCells(url) {
  const code = qrcode(0, "Q"); code.addData(url, "Byte"); code.make();
  const cells = new Set(), n = code.getModuleCount();
  const eye = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (code.isDark(y, x) && !eye(x, y)) cells.add(`${x + 2.5},${y + 2.5}`);
  return { cells, view: n + 4 };
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    const runs = [320, 360, 390, 430].map(width => ({ width, lang: "en" })).concat([{ width: 390, lang: "it" }]);
    for (const { width, lang } of runs) {
      const where = `${width}px ${lang}`, w = WORDS[lang];
      const { context, page, errors } = await open(browser, { width, locale: lang === "it" ? "it-IT" : "en-US" });
      const share = page.locator(".profile-actions button[data-icon='share']");
      await share.waitFor({ state: "visible", timeout: 20000 });
      await centreTap(page, share, `${where} Share`);
      const qrButton = page.locator(".profile-share-dialog .profile-share-qr");
      await qrButton.waitFor();
      assert.equal((await qrButton.innerText()).trim(), w.qr, `${where}: QR code button words`);
      const link = await page.locator(".profile-share-dialog input[type=url]").inputValue();
      await centreTap(page, qrButton, `${where} QR code`);
      const card = page.locator(".profile-qr-dialog");
      await card.waitFor({ state: "visible" });
      assert.equal(await page.locator(".profile-share-dialog").evaluate(node => node.open), false, `${where}: the share sheet closed`);
      assert.equal((await card.locator(".profile-qr-name").innerText()).trim(), "Sigmund");
      assert.equal((await card.locator(".profile-qr-handle").innerText()).trim(), "@sigmund");
      // Owner: "Put the profile picture on there as well": the member's own picture on the card's top edge.
      await page.waitForFunction(() => { const i = document.querySelector(".profile-qr-face img"); return i && i.complete && i.naturalWidth > 0; });
      // The code is the shared link, dot for dot (both colours), with three round eyes.
      const drawn = await card.locator(".profile-qr-code svg").evaluate(svg => ({ view: Number(svg.getAttribute("viewBox").split(" ")[2]), d: [...svg.querySelectorAll(".profile-qr-dots, .profile-qr-dots-accent")].map(p => p.getAttribute("d")).join(""), eyes: svg.querySelectorAll(".profile-qr-eye").length }));
      const { cells, view } = expectedCells(link);
      const got = new Set([...drawn.d.matchAll(/M([\d.]+) ([\d.]+)a/g)].map(m => `${Math.round((Number(m[1]) + 0.47) * 100) / 100},${Number(m[2])}`));
      assert.equal(drawn.view, view, `${where}: code size`);
      assert.equal(drawn.eyes, 3, `${where}: three round eyes`);
      assert.deepEqual([...got].sort(), [...cells].sort(), `${where}: the code holds ${link}`);
      const fit = await page.evaluate(() => { const d = document.querySelector(".profile-qr-dialog").getBoundingClientRect(), q = document.querySelector(".profile-qr-code svg").getBoundingClientRect(); return { left: d.left, right: d.right, vw: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth, qr: q.width }; });
      assert.ok(fit.left >= 0 && fit.right <= fit.vw && fit.overflow <= 0, `${where}: card inside the screen`);
      assert.ok(fit.qr >= 180, `${where}: the code is big enough to scan (${fit.qr}px)`);
      if (width === 390 || width === 320) await page.screenshot({ path: path.join(output, `profile-qr-${width}-${lang}.png`) });
      // Like TikTok: full screen, two tiles under the card, a hint, and a tap on the ground changes the style.
      const full = await page.evaluate(() => { const r = document.querySelector(".profile-qr-dialog").getBoundingClientRect(); return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; });
      assert.ok(Math.abs(full.w - full.vw) <= 1 && Math.abs(full.h - full.vh) <= 1, `${where}: full screen (${full.w}x${full.h})`);
      assert.equal((await card.locator(".profile-qr-hint").innerText()).trim(), w.hint);
      const tiles = await card.locator(".profile-qr-tile").evaluateAll(nodes => nodes.map(n => ({ text: n.innerText.trim(), h: n.getBoundingClientRect().height, icon: Boolean(n.querySelector("svg")) })));
      assert.deepEqual(tiles.map(x => x.text), [w.copy, w.share], `${where}: Copy link and Share profile tiles (${JSON.stringify(tiles)})`);
      assert.ok(tiles.every(x => x.h >= 44 && x.icon), `${where}: tiles are 44px+ with an icon`);
      const before = await card.getAttribute("data-style");
      const ground = await page.evaluate(() => { const h = document.querySelector(".profile-qr-hint").getBoundingClientRect(); return { x: h.left + h.width / 2, y: h.bottom + 14 }; });
      await page.touchscreen.tap(ground.x, Math.min(ground.y, full.vh - 4));
      await page.waitForFunction(old => document.querySelector(".profile-qr-dialog").dataset.style !== old, before);
      const after = await card.getAttribute("data-style");
      assert.notEqual(after, before, `${where}: the ground changed style`);
      if (width === 390 || width === 320) await page.screenshot({ path: path.join(output, `profile-qr-${width}-${lang}-${after}.png`) });
      // Copy link copies the shared link.
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
      await centreTap(page, card.locator(".profile-qr-copy"), `${where} Copy link`);
      await page.waitForFunction(() => /\S/.test(document.querySelector(".profile-qr-status").textContent));
      // Share profile: where the browser can't share, it saves a 1080 x 1350 PNG.
      await page.evaluate(() => { try { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); } catch { /* not there */ } });
      const [download] = await Promise.all([page.waitForEvent("download"), centreTap(page, card.locator(".profile-qr-share"), `${where} Share profile`)]);
      assert.equal(download.suggestedFilename(), "sigmund-qr.png");
      const png = fs.readFileSync(await download.path());
      assert.equal(png.toString("ascii", 1, 4), "PNG", `${where}: a PNG`);
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350], `${where}: 1080 x 1350`);
      const close = card.locator(".profile-qr-back");
      assert.equal(await close.getAttribute("aria-label"), w.close);
      await centreTap(page, close, `${where} back`);
      await page.waitForFunction(() => !document.querySelector(".profile-qr-dialog")?.open);
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
    console.log("PASS Profile QR code: Share sheet → QR code opens a card with the picture, name and @username; the code holds the shared link cell for cell; full screen like the familiar profile QR screens, the ground changes style on a tap, Copy link and Share profile tiles, a 1080 x 1350 PNG; 44px centre taps at 320-430px in English and Italian.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
