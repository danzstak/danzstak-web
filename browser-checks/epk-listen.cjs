"use strict";
// Owner 2026-12-03, his EPK's Listen with Discogs pages among the tracks: "Should have 6 links to tracks here with the
// preview of the track jackets"; "2 videos 6 tracks". A public EPK at 320/390/430/1280px fails this check unless Listen
// shows six playing tiles at most (records before artist pages), a track with a Record jacket of its name shows that
// jacket with its play button still 44px and tappable at its centre, and every other music link (Discogs, the seventh
// track) is a short line under "More music"; no sideways scroll. Then (owner 2026-12-03: "Still it's adding tons of music links
// way to many"): under the tiles only the act's own pages, one per site, at most 4 ("Also on"); extra tracks and release
// pages are not listed; a name written with HTML codes ("It&#39;s") reads as text.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = rgb[0]; row[2 + x * 3] = rgb[1]; row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const sc = name => ({ label: name, url: `https://soundcloud.com/eroticon/${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` });
const kit = { artistName: "Eroticon", hometown: "San Francisco", genres: ["Techno"], look: "techno", actType: "electronic", shortBio: "Eroticon plays techno.", bookingName: "Booking", bookingEmail: "booking@example.com",
  media: [{ id: "j1", key: "epk/o/j1.png", name: "Dog of Hades", role: "artwork", public: true, contentType: "image/png", url: "https://media.danzstak.test/dog.png" }],
  musicLinks: [{ label: "Eroticon – More Machine Than Human", url: "https://www.discogs.com/release/123-Eroticon-More-Machine-Than-Human" }, { label: "Eroticon", url: "https://www.discogs.com/artist/456-Eroticon" }, { label: "SoundCloud", url: "https://soundcloud.com/eroticon" },
    sc("Crossing the River"), sc("Dog of Hades"), sc("Some Guys"), sc("Super Size"), sc("She's A Goddess"), sc("Really It&#39;s Like That"), sc("Seventh Track")] };

(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const width of [320, 390, 430, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
      const page = await context.newPage(), label = `${width}px`, errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route("https://media.danzstak.test/**", route => route.fulfill({ status: 200, contentType: "image/png", body: png(300, 300, [40, 120, 200]) }));
      await page.route(/https:\/\/w\.soundcloud\.com\/.*/, route => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>player</title>" }));
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit } }) : route.fulfill({ json: {} }));
      await page.goto(`${baseUrl}/epk.html?id=listen`, { waitUntil: "networkidle" });
      const section = page.locator('section[data-epk-section="listen"]');
      await section.waitFor({ timeout: 10000 });
      const fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      const tiles = await section.locator(".epk-embeds .epk-media-card h3").allInnerTexts();
      fail(tiles.length === 6, `six tiles, got ${tiles.length}: ${JSON.stringify(tiles)}`);
      fail(!tiles.some(title => /Machine|^Eroticon$/.test(title)), `Discogs pages or the artist page are tiles: ${JSON.stringify(tiles)}`);
      fail(tiles[0] === "Crossing the River", `records first, in the artist's order: ${JSON.stringify(tiles)}`);
      const more = await section.locator(".epk-listen-more a").allInnerTexts();
      fail(JSON.stringify(more.map(t => t.toLowerCase())) === JSON.stringify(["discogs", "soundcloud"]), `Also on: only the act's own pages, by site: ${JSON.stringify(more)}`);
      fail(!(await section.innerText()).includes("&#39;"), "a name shows HTML codes");
      const jacket = await section.locator(".epk-media-card.has-jacket").evaluateAll(cards => cards.map(card => { const img = card.querySelector(".epk-media-jacket"), r = img.getBoundingClientRect(); return { title: card.querySelector("h3").textContent, loaded: img.complete && img.naturalWidth > 0, square: Math.abs(r.width - r.height) < 2, width: r.width }; }));
      fail(jacket.length === 1 && jacket[0].title === "Dog of Hades" && jacket[0].loaded && jacket[0].square, `the jacket on its track: ${JSON.stringify(jacket)}`);
      if (process.env.DANZSTAK_CAPTURE_DIR) await section.screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `epk-listen-${width}.png`) });
      const play = section.locator(".epk-media-card.has-jacket .epk-player-load");
      await play.scrollIntoViewIfNeeded();
      const box = await play.boundingBox();
      fail(box && box.width >= 44 && box.height >= 44, `play button ${JSON.stringify(box)}`);
      const hit = await play.evaluate((node, [x, y]) => node.contains(document.elementFromPoint(x, y)), [box.x + box.width / 2, box.y + box.height / 2]);
      fail(hit, "the play button's centre is covered");
      if (width < 760) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(400);
      fail(await section.locator(".epk-media-card.has-jacket iframe").count() === 1, "a tap on the jacket's play button opens the player");
      fail(!(await section.locator(".epk-media-card.has-jacket .epk-media-jacket").isVisible()), "the jacket gives way to the player");
      fail(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the page scrolls sideways");
      fail(errors.length === 0, `page errors: ${errors.join(" | ")}`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, []);
  console.log("EPK Listen: six playing tiles (records first), a track's jacket on its tile with its play button tappable, only the act's own pages under Also on (320/390/430/1280px).");
})().catch(error => { console.error(error); process.exit(1); });
