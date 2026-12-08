"use strict";
// Owner 2026-12-08: "the 8x10 should load a copy of the orig at a lesser res to load fast", "so its not loading this fat
// image". A big photo dropped in Press files is uploaded twice: the original (kept for Download and the 8x10 print) and a
// small JPEG copy for the page (1200 px on its longest side). The saved EPK names the copy (displayKey) and the original's
// size in pixels. A small, light picture gets no copy. Never a signed link in what is saved. Checked at 390px.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
function png(w, h, noise = true) {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([len, body, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  // Noise, so the file is as heavy as a real photo.
  const rows = []; let seed = 7; for (let y = 0; y < h; y++) { const row = Buffer.alloc(1 + w * 3); for (let i = 1; i < row.length; i++) { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; row[i] = noise ? (seed >>> 29) * 30 : 120; } rows.push(row); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
const BUCKET = "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com";
(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", hasTouch: true, isMobile: true, locale: "en-US" });
    const page = await context.newPage(), errors = [], tickets = [], puts = [], saves = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route(`${baseUrl}/**`, route => {
      const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await page.route(`${BUCKET}/**`, route => { const r = route.request(); if (r.method() === "PUT") puts.push({ key: new URL(r.url()).pathname.slice(1), type: r.headers()["content-type"], body: r.postDataBuffer() }); return route.fulfill({ status: 200, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-headers": "*", "access-control-allow-methods": "PUT" }, body: "" }); });
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), p = new URL(request.url()).pathname, method = request.method(), body = request.postData() ? JSON.parse(request.postData()) : {};
      const json = (data, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(data) });
      if (method === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
      if (p === "/auth/session" || p === "/auth/refresh") return json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", name: "Night Shift", username: "nightshift" } });
      if (p === "/epk" && method === "GET") return json({ kit: { artistName: "Night Shift", hometown: "Oakland", look: "punk" }, publicId: "", published: false });
      if (p === "/epk" && (method === "PUT" || method === "POST")) { saves.push(body); return json({ kit: body.kit, publicId: "" }); }
      if (p === "/stories" && method === "POST") {
        if (body.action === "discard") return json({});
        const id = `${String(tickets.length).padStart(8, "0")}-1111-4111-8111-111111111111`, ext = body.contentType === "image/jpeg" ? "jpg" : "png";
        tickets.push(body.contentType);
        return json({ uploadUrl: `${BUCKET}/epk/owner/${id}.${ext}`, mediaKey: `epk/owner/${id}.${ext}` });
      }
      return json({});
    });
    await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
    await page.locator("#epkMediaInput").waitFor({ state: "attached", timeout: 15000 });
    await page.waitForFunction(() => document.querySelector("#artistName")?.value === "Night Shift", null, { timeout: 15000 }).catch(() => {});
    const big = png(3000, 2000), small = png(600, 400, false); // light, like a small logo
    assert.ok(big.length > 1024 * 1024 && big.length < 10 * 1024 * 1024, `the big photo is a heavy file under 10 MB (${big.length})`);
    await page.locator("#epkMediaInput").setInputFiles([{ name: "band.png", mimeType: "image/png", buffer: big }, { name: "small.png", mimeType: "image/png", buffer: small }]);
    await page.waitForFunction(() => /small\.png uploaded/.test(document.querySelector("#epkUploadStatus")?.textContent || ""), null, { timeout: 30000 });
    assert.equal(await page.locator("#epkMediaInput").getAttribute("data-no-scale"), "", "Press files keep the original");
    assert.equal(puts[0].body.length, big.length, "the original is uploaded as it is, not shrunk to 720p");
    assert.deepEqual(tickets, ["image/png", "image/jpeg", "image/png"], "the big photo is uploaded with a small JPEG copy; the small one alone");
    const copy = puts.find(put => put.type === "image/jpeg");
    const copySize = await page.evaluate(async b64 => { const i = new Image(); i.src = `data:image/jpeg;base64,${b64}`; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, copy.body.toString("base64"));
    assert.deepEqual(copySize, [1200, 800], "the copy is 1200 px on its longest side");
    assert.ok(copy.body.length < big.length / 4, `the copy is much lighter (${copy.body.length} of ${big.length} bytes)`);
    const media = await page.evaluate(() => window.danzstakEpkBuilder?.media?.() || []);
    const band = media.find(item => item.name === "band.png"), little = media.find(item => item.name === "small.png");
    assert.ok(band && /\.png$/.test(band.key) && /\.jpg$/.test(band.displayKey || ""), `the photo names its copy (${JSON.stringify(band)})`);
    assert.deepEqual([band.width, band.height], [3000, 2000], "the original's size is kept");
    assert.ok(little && !little.displayKey && little.width === 600, "a small photo gets no copy");
    assert.deepEqual(errors, []);
    console.log("epk-display-upload: big photo uploaded with a 1200 px copy, small photo alone, at 390px");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
