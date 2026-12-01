"use strict";
// Owner 2026-12-01, his own EPK on a phone (his logo as the top picture, blown up and cut off behind the name): "Need to size
// up the images", then "It says San Francisco 3 times needs to be once". This check opens an EPK with a wide picture and a
// tall one at 320/390/430/1280px and fails when:
// - the top picture is cut off (it must show whole: full width at its own shape, at most 80% of the window tall);
// - the name sits on the picture instead of under it (it may overlap only the picture's faded bottom quarter);
// - the home town is written more than once at the top of the page (hero and ticker), when the "Out of" line names it.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { const t = x / w; row[1 + x * 3] = rgb[0] * (0.45 + 0.55 * t); row[2 + x * 3] = rgb[1] * (1 - 0.4 * t); row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const shapes = { wide: [1200, 500], tall: [600, 900] };
const kit = shape => ({ artistName: "Eroticon", hometown: "San Francisco", genres: ["Electronic", "Techno"], look: "techno", actType: "electronic", heroImage: `https://media.test/${shape}.png`,
  shortPitch: "Late-night electronic since 1988.", shortBio: "Eroticon plays house, techno and breaks.", bookingName: "Booking", bookingEmail: "booking@example.com", media: [] });

(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const shape of Object.keys(shapes)) for (const width of [320, 390, 430, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block" });
      const page = await context.newPage(), label = `${shape} ${width}px`, errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route("https://media.test/**", route => { const [w, h] = shapes[new URL(route.request().url()).pathname.slice(1).replace(/\.\w+$/, "")]; return route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: png(w, h, [220, 220, 220]) }); });
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit: kit(shape) } }) : route.fulfill({ status: 401, json: {} }));
      await page.goto(`${baseUrl}/epk.html?id=hero-${shape}`, { waitUntil: "networkidle" });
      await page.locator(".epk-hero.is-sized").waitFor({ timeout: 10000 });
      await page.waitForTimeout(300);
      const state = await page.evaluate(([w, h]) => {
        const hero = document.querySelector(".epk-hero"), box = hero.getBoundingClientRect(), name = hero.querySelector("h1").getBoundingClientRect();
        const drawnWidth = Math.min(box.width, innerHeight * 0.8 * w / h), drawnHeight = drawnWidth * h / w;
        const size = getComputedStyle(hero).backgroundSize, top = [hero, document.querySelector(".epk-ticker")].filter(Boolean).map(node => node.innerText).join(" ");
        return { drawnWidth, drawnHeight, heroHeight: box.height, nameTop: name.top - box.top, size, town: (top.match(/san francisco/gi) || []).length, overflow: document.documentElement.scrollWidth - innerWidth };
      }, shapes[shape]);
      const fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      fail(!errors.length, `page errors ${errors.join(" | ")}`);
      fail(state.heroHeight >= state.drawnHeight - 1, `the picture is cut off: hero ${Math.round(state.heroHeight)}px, picture ${Math.round(state.drawnHeight)}px`);
      fail(/\bauto\b/.test(state.size) && !/cover/.test(state.size), `the picture still covers the hero (${state.size})`);
      fail(state.nameTop >= state.drawnHeight * 0.75, `the name sits on the picture (name at ${Math.round(state.nameTop)}px, picture ${Math.round(state.drawnHeight)}px tall)`);
      fail(state.drawnHeight <= 800 * 0.8 + 1, "the picture is taller than 80% of the window");
      fail(state.town === 1, `the home town is written ${state.town} times at the top`);
      fail(state.overflow <= 0, `the page scrolls sideways by ${state.overflow}px`);
      if (process.env.DANZSTAK_SCREENSHOTS && width === 390) { const out = path.join(root, "docs/screenshots/epk-hero-picture"); fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, `${shape}-390.png`) }); }
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("EPK hero picture checks passed (wide and tall pictures, 320/390/430/1280px): whole picture, name under it, town once.");
})().catch(error => { console.error(error); process.exitCode = 1; });
