"use strict";
// Record covers from the artist's own links (owner 2026-12-01, his EPK's Releases with drawn records: "Need to pull
// those album covers"; "Need to check Spotify and tidal all those streaming platforms"). Real browser, the EPK builder
// with two releases and their Bandcamp, Spotify and Tidal links, at 320/360/390/430/1280px, English and Italian:
//   - by itself, once, the builder asks DanzStak for covers from the release links (never the sites themselves);
//   - under Releases the covers show as tiles named after their record, the ones matching a release chosen;
//   - "Add covers" waits for "These covers are mine to use."; then each is uploaded as a Record jacket named after its
//     record, and the preview's sleeves show them; a centre tap on a tile leaves it out; nothing scrolls sideways.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = rgb[0]; row[2 + x * 3] = rgb[1] * (1 - 0.4 * x / w); row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const kit = { artistName: "Eroticon", hometown: "San Francisco", look: "techno", releases: ["Latch-On — 2021, Sleeping Dragon Records", "SpermBot — 2019, Sleeping Dragon Records"],
  musicLinks: [{ label: "Latch On", url: "https://eroticon.bandcamp.com/album/latch-on" }, { label: "SpermBot", url: "https://open.spotify.com/album/abc" }, { label: "Eroticon 6", url: "https://tidal.com/browse/album/123" }] };
const covers = [{ title: "Latch-On", url: "https://f4.bcbits.com/img/a111_10.jpg", pageUrl: kit.musicLinks[0].url }, { title: "SpermBot", url: "https://i.scdn.co/image/ab67", pageUrl: kit.musicLinks[1].url }, { title: "Eroticon 6", url: "https://resources.tidal.com/images/c.jpg", pageUrl: kit.musicLinks[2].url }];
const tint = { "f4.bcbits.com": [240, 200, 60], "i.scdn.co": [60, 200, 120], "resources.tidal.com": [90, 110, 220] };

async function open(browser, width, language) {
  const context = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, locale: language });
  const page = await context.newPage(), state = { errors: [], finds: [], pictures: [], uploads: [], outside: [] };
  page.on("pageerror", error => state.errors.push(error.message));
  page.on("request", request => { const url = request.url(); if (/(^|\.)(bandcamp\.com|spotify\.com|tidal\.com|bcbits\.com|scdn\.co)$/.test(new URL(url).hostname)) state.outside.push(url); });
  await page.route(`${baseUrl}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  const BUCKET = "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com";
  await page.route(`${BUCKET}/**`, route => route.fulfill({ status: 200, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-headers": "*", "access-control-allow-methods": "PUT" }, body: "" }));
  await page.route("https://api.danzstak.com/**", async route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method(), body = request.postData() ? JSON.parse(request.postData()) : {};
    const headers = { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" };
    const json = (data, status = 200) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(data) });
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: { ...headers, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session" || p === "/auth/refresh") return json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", name: "Eroticon", username: "eroticon" } });
    if (p === "/profiles") return json({ profile: { isOwner: true, name: "Eroticon", handle: "eroticon" } });
    if (p === "/epk" && method === "GET") return json({ kit, publicId: "", published: false });
    if (p === "/epk/covers" && method === "POST") { state.finds.push(body.links); return json({ covers }); }
    if (p === "/epk/covers/picture") { const u = url.searchParams.get("u"); state.pictures.push(u); return route.fulfill({ status: 200, contentType: "image/png", headers, body: png(240, 240, tint[new URL(u).hostname]) }); }
    if (p === "/stories" && method === "POST") {
      if (body.action === "discard") return json({});
      const id = `0000000${state.uploads.length}-1111-4111-8111-111111111111`.slice(-36);
      state.uploads.push({ contentType: body.contentType, purpose: body.purpose });
      return json({ uploadUrl: `${BUCKET}/epk/owner/${id}.png`, mediaKey: `epk/owner/${id}.png` });
    }
    return json({});
  });
  await page.addInitScript(lang => { try { localStorage.setItem("danzstak_language", lang); } catch {} }, language);
  await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
  return { page, context, state };
}
async function centreTap(page, selector, index = 0) {
  const spot = await page.evaluate(([sel, i]) => { const node = document.querySelectorAll(sel)[i]; node.scrollIntoView({ block: "center" }); const r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, h: r.height, hit: node.contains(document.elementFromPoint(x, y)) }; }, [selector, index]);
  assert.ok(spot.hit && spot.h >= 44, `${selector}[${index}] is covered or under 44px (${JSON.stringify(spot)})`);
  const touch = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (touch) await page.touchscreen.tap(spot.x, spot.y); else await page.mouse.click(spot.x, spot.y);
}

(async () => {
  const browser = await launch();
  try {
    for (const [language, words] of [["en-US", { mine: "These covers are mine to use.", add: "Add covers", done: "Covers added to your releases. Save to keep them." }], ["it-IT", { mine: "Queste copertine sono mie e posso usarle.", add: "Aggiungi copertine", done: "Copertine aggiunte alle tue uscite. Salva per tenerle." }]]) {
      for (const width of language === "en-US" ? [320, 360, 390, 430, 1280] : [390]) {
        const tag = `${language} ${width}px`, { page, context, state } = await open(browser, width, language.slice(0, 2));
        await page.locator(".epk-covers-tile").first().waitFor({ state: "attached", timeout: 15000 });
        assert.equal(state.finds.length, 1, `${tag}: looked up once, by itself`);
        assert.deepEqual(state.finds[0].slice(0, 3), kit.musicLinks.map(link => link.url), `${tag}: from the release links`);
        // A release with no link of its own is also looked for on the act's Bandcamp (owner 2026-12-01: "Still not pulling all the images").
        const sent = state.finds[0], albumAt = sent.indexOf("https://eroticon.bandcamp.com/album/spermbot"), trackAt = sent.indexOf("https://eroticon.bandcamp.com/track/spermbot");
        assert.ok(albumAt > 2 && trackAt > albumAt, `${tag}: the act's Bandcamp asked for each release, album first: ${JSON.stringify(sent)}`);
        // An EPK with content opens with every field showing, so Releases and its covers are on screen.
        await page.locator(".epk-covers-tile").first().scrollIntoViewIfNeeded();
        await page.waitForFunction(() => [...document.querySelectorAll(".epk-covers-tile")].every(tile => !tile.disabled && tile.querySelector("img").naturalWidth > 0), null, { timeout: 10000 });
        const tiles = await page.$$eval(".epk-covers-tile", nodes => nodes.map(node => ({ name: node.textContent.trim(), chosen: node.getAttribute("aria-pressed") === "true", h: node.getBoundingClientRect().height, img: node.querySelector("img").naturalWidth > 0 })));
        assert.deepEqual(tiles.map(tile => [tile.name, tile.chosen]), [["Latch-On", true], ["SpermBot", true], ["Eroticon 6", false]], `${tag}: tiles named after their record, the releases' covers chosen`);
        assert.ok(tiles.every(tile => tile.img && tile.h >= 44), `${tag}: covers drawn ${JSON.stringify(tiles)}`);
        assert.equal((await page.textContent(".epk-covers-mine span")).trim(), words.mine, `${tag}: rights line in the member's language`);
        assert.equal(await page.locator(".epk-covers-add").isDisabled(), true, `${tag}: nothing is added before the tick`);
        assert.deepEqual(state.outside, [], `${tag}: the browser never loads the music sites ${JSON.stringify(state.outside)}`);
        if (process.env.DANZSTAK_CAPTURE_DIR) await page.locator(".epk-covers").screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `epk-covers-panel-${language}-${width}.png`) });
        // Leave SpermBot out with a centre tap, tick, add.
        await centreTap(page, ".epk-covers-tile", 1);
        await page.locator(".epk-covers-mine input").check();
        assert.match(await page.textContent(".epk-covers-add"), new RegExp(`${words.add} \\(1\\)`));
        await centreTap(page, ".epk-covers-add");
        await page.waitForFunction(text => document.querySelector(".epk-covers-status")?.textContent === text, words.done, { timeout: 15000 });
        assert.equal(state.uploads.length, 1, `${tag}: one cover uploaded`);
        const media = await page.evaluate(() => window.danzstakEpkBuilder.media().map(item => [item.role, item.name, item.public]));
        assert.deepEqual(media, [["artwork", "Latch-On", true]], `${tag}: a Record jacket named after its record`);
        await page.waitForFunction(() => document.querySelector('.epk-rows[data-kind="release"] li .epk-row__sleeve img'), null, { timeout: 8000 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${tag}: sideways scroll`);
        if (process.env.DANZSTAK_CAPTURE_DIR) await page.screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `epk-covers-${language}-${width}.png`) });
        assert.deepEqual(state.errors, [], `${tag}: page errors`);
        await context.close();
      }
    }
  } finally { await browser.close(); }
  console.log("EPK covers: looked up once by itself from the release links, tiles named after their record with the releases' covers chosen, nothing added before the rights tick, a centre tap leaves one out, the chosen cover is uploaded as a Record jacket and shows on its sleeve; the browser never loads the music sites (320-1280px, en + it).");
})().catch(error => { console.error(error); process.exit(1); });
