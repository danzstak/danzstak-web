"use strict";
// Every EPK photo scaled to its box (owner 2026-12-01: "Make sure the epk editor scales all photos to the container size",
// "And that the images size don't slip when changes themes"). A public EPK with a wide, a panoramic and a tall press photo
// and a square logo, in every look and four seasons, at 360/390/1280px. Fails when a press photo is cropped (its box's
// shape differs from the picture's), a download button covers a photo, a logo doesn't fill its tile's width, or a
// picture's size differs between looks.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const root = process.cwd(), base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const png = (w, h) => { const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([l, b, c]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3, 120); row[0] = 0; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const sizes = { wide: [800, 250], pano: [1200, 200], tall: [250, 800], logo: [450, 450], hero: [1200, 800], bio: [600, 800] };
const kit = look => ({ artistName: "Night Shift", hometown: "", genres: ["Techno"], look, actType: "electronic", shortPitch: "Loud.", shortBio: "Two decks.",
  // Its own top picture and Bio picture, so the three press photos aren't left out as repeats (no picture shows twice).
  heroImage: "https://media.test/hero.png", media: [
  { name: "Bio", role: "biography", public: true, contentType: "image/png", url: "https://media.test/bio.png" },
  { name: "Wide", role: "press-photo", public: true, contentType: "image/png", url: "https://media.test/wide.png" },
  { name: "Pano", role: "press-photo", public: true, contentType: "image/png", url: "https://media.test/pano.png" },
  { name: "Tall", role: "press-photo", public: true, contentType: "image/png", url: "https://media.test/tall.png" },
  { name: "Logo", role: "logo", public: true, contentType: "image/png", url: "https://media.test/logo.png" }] });
(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const width of [360, 390, 1280]) {
      const seen = {};
      for (const look of ["techno", "punk", "metal", "house", "christmas", "valentine", "halloween", "newyear"]) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" }), page = await context.newPage(), label = `${look} ${width}px`;
        await page.route(`${base}/**`, r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: "" }); return r.fulfill({ status: 200, contentType: types[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }); });
        await page.route("https://media.test/**", r => { const [w, h] = sizes[new URL(r.request().url()).pathname.slice(1, -4)]; return r.fulfill({ status: 200, contentType: "image/png", body: png(w, h) }); });
        await page.route("https://api.danzstak.com/**", r => r.request().url().includes("/epk/public/") ? r.fulfill({ json: { kit: kit(look) } }) : r.fulfill({ status: 401, json: {} }));
        await page.goto(`${base}/epk.html?id=fit`, { waitUntil: "networkidle" });
        await page.waitForFunction(() => [...document.querySelectorAll(".epk-photos img, .epk-downloads img")].every(img => img.complete && img.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {});
        const got = await page.evaluate(() => ({
          photos: [...document.querySelectorAll(".epk-photos figure")].map(figure => { const img = figure.querySelector("img"), r = img.getBoundingClientRect(), b = figure.querySelector(".epk-photo-download")?.getBoundingClientRect(); return { box: img.clientWidth / img.clientHeight, picture: img.naturalWidth / img.naturalHeight, fit: getComputedStyle(img).objectFit, w: Math.round(r.width), h: Math.round(r.height), covered: Boolean(b && b.top < r.bottom - 1 && b.bottom > r.top + 1 && b.left < r.right - 1 && b.right > r.left + 1) }; }),
          logos: [...document.querySelectorAll(".epk-downloads a")].filter(a => a.querySelector("img")).map(a => { const img = a.querySelector("img"), r = img.getBoundingClientRect(), s = getComputedStyle(a), inner = a.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth); return { w: Math.round(r.width), inner: Math.round(inner), ratio: r.width / r.height, picture: img.naturalWidth / img.naturalHeight }; }),
          over: document.documentElement.scrollWidth - innerWidth }));
        const fail = (ok, m) => { if (!ok) failures.push(`${label}: ${m}`); };
        fail(got.photos.length === 3, `three press photos, got ${got.photos.length}`);
        for (const p of got.photos) { fail(Math.abs(p.box - p.picture) / p.picture < 0.03, `a press photo is cropped (box ${p.box.toFixed(2)}, picture ${p.picture.toFixed(2)})`); fail(!p.covered, "a download button covers a photo"); }
        fail(got.logos.length >= 1 && got.logos.every(l => Math.abs(l.w - l.inner) <= 2 && Math.abs(l.ratio - l.picture) / l.picture < 0.03), `the logo doesn't fill its tile's width at its own shape: ${JSON.stringify(got.logos)}`);
        fail(got.over <= 0, "sideways scroll");
        seen[look] = JSON.stringify([...got.photos.map(p => [p.w, p.h]), ...got.logos.map(l => l.w)]);
        await context.close();
      }
      const distinct = [...new Set(Object.values(seen))];
      if (distinct.length > 1) failures.push(`${width}px: picture sizes change between looks: ${JSON.stringify(seen)}`);
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("EPK photo fit: press photos at their own shape (never cropped), downloads under them, the logo filling its tile, the same sizes in every look and season (360/390/1280px).");
})().catch(error => { console.error(error); process.exit(1); });
