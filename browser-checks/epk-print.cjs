"use strict";
// Owner 2026-11-30, his EPK printed to PDF: "This also needs to be better"; "You can put the links side by side"; "On the
// pdf would most likely be a paper version no need for search". Real browser, a public EPK shaped like his (a home town,
// a press photo, a logo, the same site linked twice, Discogs, a repeated genre). Fails when:
//   - printed: DanzStak's own bar (search, bell, chat) is on the paper; the hero loses its photo (a home-town look used to
//     strip it); the links are not two across with the address a reader can type;
//   - anywhere: a link the artist named only after its site shows that name twice ("Bandcamp", "Bandcamp") instead of
//     its own title; Discogs is called "External media"; the same address is listed twice; a genre is listed twice;
//   - on a phone (320/360/390/430px): plain links are not small tiles two across, or a tap on a tile's centre misses its link.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), zlib = require("node:zlib");
const { chromium } = require("playwright");
const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
function png(w, h, [r, g, b]) {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([len, body, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}
const kit = { artistName: "Eroticon", hometown: "San Francisco", genres: ["Electronic", "electronic", "House", "Techno"], look: "techno", actType: "electronic",
  shortPitch: "House, techno and breaks from San Francisco.", shortBio: "Two albums on Sleeping Dragon Records.", bio: "SpermBot came out in 2019 and Latch-On in 2021.",
  releases: ["Latch-On — 2021, Sleeping Dragon Records"],
  musicLinks: [{ label: "Bandcamp", url: "https://eroticon.bandcamp.com/" }, { label: "Bandcamp", url: "https://eroticon.bandcamp.com/album/latch-on" }, { label: "Discogs", url: "https://www.discogs.com/artist/123-Eroticon" }, { label: "SoundCloud", url: "https://soundcloud.com/eroticon" }, { label: "Bandcamp", url: "https://eroticon.bandcamp.com" }, { label: "Latch-On", url: "https://music.apple.com/us/album/latch-on/1?i=111" }, { label: "SpermBot", url: "https://music.apple.com/us/album/latch-on/1?i=222" }],
  bookingName: "Booking", bookingEmail: "booking@example.com",
  media: [{ name: "Press", role: "press-photo", contentType: "image/png", url: "https://media.test/photo.png" }, { name: "Logo", role: "logo", contentType: "image/png", url: "https://media.test/logo.png" }] };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

async function open(browser, width) {
  const mobile = width < 700, context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block" });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
  await page.route("https://media.test/**", route => route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: /logo/.test(route.request().url()) ? png(120, 120, [240, 240, 240]) : png(600, 400, [200, 60, 140]) }));
  await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit } }) : route.fulfill({ status: 401, json: {} }));
  await page.goto(`${base}/epk.html?id=eroticon-epk2`, { waitUntil: "networkidle" });
  await page.locator(".epk-embeds .epk-media-card").first().waitFor();
  return { context, page, errors };
}
const links = page => page.$$eval("[data-epk-section='listen'] .epk-media-card", cards => cards.map(card => { const r = card.getBoundingClientRect(); return { provider: card.querySelector(".epk-provider").textContent, title: card.querySelector("h3").textContent, address: card.querySelector(".epk-media-address")?.textContent || "", top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) }; }));

(async () => {
  const browser = await launch();
  try {
    // What every reader sees: own titles, real site names, no repeats.
    const { context, page, errors } = await open(browser, 1280);
    const list = await links(page);
    assert.deepEqual(list.map(item => [item.provider, item.title]), [["Bandcamp", "Bandcamp"], ["Bandcamp", "Latch On"], ["Discogs", "Eroticon"], ["SoundCloud", "SoundCloud"], ["Apple Music", "Latch-On"], ["Apple Music", "SpermBot"]], "own titles, real site names, the repeated address once; two tracks whose addresses differ only after ? are both kept");
    const genres = (await page.textContent(".epk-hero-meta")).toLowerCase().match(/electronic/g) || [];
    assert.equal(genres.length, 1, "a genre listed twice");

    // Printed.
    await page.evaluate(() => { document.body.dataset.epkPrint = "full"; dispatchEvent(new Event("beforeprint")); });
    await page.emulateMedia({ media: "print" });
    assert.equal(await page.evaluate(() => document.querySelector("details.epk-more")?.open), true, "the full biography is folded on paper");
    const printed = await page.evaluate(() => ({ bar: getComputedStyle(document.querySelector("body > header")).display, hero: getComputedStyle(document.querySelector(".epk-hero")).backgroundImage, hometown: document.querySelector(".epk-preview").dataset.hometown || "" }));
    assert.equal(printed.bar, "none", "DanzStak's own bar is on the paper");
    assert.ok(printed.hometown, "the fixture has a home-town look");
    assert.match(printed.hero, /media\.test\/photo\.png/, "the hero lost its photo in print");
    const paper = await links(page);
    assert.equal(paper[0].top, paper[1].top, "printed links are not two across");
    assert.ok(paper.every(item => item.address && !/^https?:/.test(item.address)), "every printed link shows its short address");
    assert.equal(paper[1].address, "eroticon.bandcamp.com/album/latch-on");
    const pdf = await page.pdf({ format: "Letter" });
    assert.ok(pdf.length > 10000, "the PDF prints");
    assert.deepEqual(errors, []);
    await context.close();

    // Phone: two tiles across; a tap on a tile's centre lands on its link.
    for (const width of [320, 360, 390, 430]) {
      const phone = await open(browser, width), tiles = await links(phone.page);
      assert.equal(tiles[0].top, tiles[1].top, `${width}px: links are not side by side (${JSON.stringify(tiles)})`);
      assert.ok(tiles.every(item => item.height >= 56 && item.height <= 110), `${width}px: tiles are not small (${tiles.map(item => item.height)})`);
      assert.equal(await phone.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}px: the page scrolls sideways`);
      const hit = await phone.page.evaluate(() => { const card = document.querySelectorAll("[data-epk-section='listen'] .epk-media-card")[1]; card.scrollIntoView({ block: "center" }); const r = card.getBoundingClientRect(), node = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return node?.closest("a")?.href || ""; });
      assert.equal(hit, "https://eroticon.bandcamp.com/album/latch-on", `${width}px: a tap on the tile's centre misses its link`);
      // Owner 2026-12-01: "get the play button in the center of the circle". The triangle is drawn, so read its pixels:
      // the middle of the accent-coloured pixels must sit within 2px of the circle's centre (optical nudge right allowed).
      const button = phone.page.locator("[data-epk-section='listen'] .epk-media-card.is-link .epk-player-load").first();
      await button.scrollIntoViewIfNeeded();
      const shot = await button.screenshot();
      const centre = await phone.page.evaluate(async data => {
        const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }), ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0); const { data: px } = ctx.getImageData(0, 0, img.width, img.height);
        let sx = 0, sy = 0, n = 0;
        for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) { const i = (y * img.width + x) * 4; if (px[i] > 150 && px[i] - px[i + 1] > 60 && px[i] - px[i + 2] > 60) { sx += x; sy += y; n++; } }
        return { dx: sx / n - img.width / 2, dy: sy / n - img.height / 2, n, size: img.width };
      }, shot.toString("base64"));
      assert.ok(centre.n > 20, `${width}px: the play triangle is drawn (${centre.n} pixels)`);
      assert.ok(Math.abs(centre.dy) <= 2 && centre.dx >= -2 && centre.dx <= 4, `${width}px: the play triangle is off centre (${centre.dx.toFixed(1)}, ${centre.dy.toFixed(1)})`);
      if (process.env.DANZSTAK_CAPTURE_DIR) await phone.page.locator(".epk-embeds").first().screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `epk-links-${width}.png`) });
      assert.deepEqual(phone.errors, []);
      await phone.context.close();
    }
  } finally { await browser.close(); }
  console.log("EPK print: no DanzStak bar on paper, the hero keeps its photo, links two across with their addresses; own titles, real site names, no repeated link or genre; phone links are tiles two across and a centre tap opens each (320-430px).");
})().catch(error => { console.error(error); process.exit(1); });
