"use strict";
// Bandcamp's own player from the code the artist pastes (owner 2026-12-25, asked whether to stop reading Bandcamp's pages and
// add a paste box: "yes paste"). Real browser, the EPK builder at 320/360/390/430/1280px, English, Italian, French, Spanish:
//   - a wrong code says so and changes nothing; the right one goes into Music links, on the line already there, once;
//   - the record then has a play button in the preview, and a centre tap opens Bandcamp's own player with that number;
//   - nothing is asked of Bandcamp before that tap, hidden markup in the code does nothing, nothing scrolls sideways.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = rgb[0]; row[2 + x * 3] = rgb[1] * (1 - 0.4 * x / w); row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const kit = { artistName: "Eroticon", hometown: "San Francisco", look: "techno", releases: ["Latch-On — 2021, Sleeping Dragon Records", "SpermBot — 2019, Sleeping Dragon Records"],
  musicLinks: [{ label: "Bandcamp", url: "https://eroticon.bandcamp.com/album/latch-on" }, { label: "SpermBot", url: "https://open.spotify.com/album/abc" }, { label: "Eroticon 6", url: "https://tidal.com/browse/album/123" }] };

async function open(browser, width, language) {
  const context = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, locale: language });
  const page = await context.newPage(), state = { errors: [], finds: [], pictures: [], uploads: [], outside: [] };
  page.on("pageerror", error => state.errors.push(error.message));
  page.on("request", request => { const url = request.url(); if (/(^|\.)(bandcamp\.com|deezer\.com|dzcdn\.net|spotify\.com|tidal\.com|bcbits\.com|scdn\.co)$/.test(new URL(url).hostname)) state.outside.push(url); });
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
    if (p === "/stories" && method === "POST") {
      if (body.action === "discard") return json({});
      const id = `0000000${state.uploads.length}-1111-4111-8111-111111111111`.slice(-36);
      state.uploads.push({ contentType: body.contentType, purpose: body.purpose });
      return json({ uploadUrl: `${BUCKET}/epk/owner/${id}.png`, mediaKey: `epk/owner/${id}.png` });
    }
    return json({});
  });
  await page.route(/https:\/\/([a-z0-9-]+\.)?bandcamp\.com\//, route => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>player</title>" }));
  await page.addInitScript(lang => { try { localStorage.setItem("danzstak_language", lang); } catch {} }, language);
  await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
  return { page, context, state };
}
async function centreTap(page, selector, index = 0) {
  // A button still easing back from the last press (scale .97, 80 ms) is measured once it is at rest.
  const spot = await page.evaluate(async ([sel, i]) => { const node = document.querySelectorAll(sel)[i]; node.scrollIntoView({ block: "center" }); await Promise.allSettled(node.getAnimations().map(move => move.finished)); const r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, h: r.height, hit: node.contains(document.elementFromPoint(x, y)) }; }, [selector, index]);
  assert.ok(spot.hit && spot.h >= 44, `${selector}[${index}] is covered or under 44px (${JSON.stringify(spot)})`);
  const touch = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (touch) await page.touchscreen.tap(spot.x, spot.y); else await page.mouse.click(spot.x, spot.y);
}

const CODE = `<iframe style="border: 0; width: 350px; height: 470px;" src="https://bandcamp.com/EmbeddedPlayer/album=1234567/size=large/bgcol=ffffff/linkcol=0687f5/tracklist=false/transparent=true/" seamless><a href="https://eroticon.bandcamp.com/album/latch-on">Latch On by Eroticon</a></iframe><img src=x onerror="window.pwned=1">`;
(async () => {
  const browser = await launch();
  try {
    for (const [language, button, wrong] of [["en-US", "Add player", /That isn't Bandcamp's player code/], ["it-IT", "Aggiungi lettore", /Questo non è il codice/], ["fr-FR", "Ajouter le lecteur", /Ce n'est pas le code/], ["es-ES", "Añadir reproductor", /Ese no es el código/]]) await Promise.all((language === "en-US" ? [320, 360, 390, 430, 1280] : [320]).map(async width => {
      const tag = `${language} ${width}px`, { page, context, state } = await open(browser, width, language.slice(0, 2));
      await page.waitForFunction(() => document.querySelector("#musicLinks")?.value.includes("latch-on") && document.querySelector(".epk-bandcamp-add"), null, { timeout: 15000 });
      const list = () => page.evaluate(() => document.querySelector("#musicLinks").value), before = await list();
      assert.equal(await page.locator(".epk-bandcamp-add").textContent(), button, tag);
      await page.locator("#bandcampCode").fill("https://eroticon.bandcamp.com/album/latch-on");
      await centreTap(page, ".epk-bandcamp-add"); assert.match(await page.locator(".epk-bandcamp-status").textContent(), wrong, tag); assert.equal(await list(), before, `${tag}: a wrong code changes nothing`);
      await page.locator("#bandcampCode").fill(CODE); await centreTap(page, ".epk-bandcamp-add");
      const lines = (await list()).split("\n");
      assert.equal(lines[0], "Latch On | https://eroticon.bandcamp.com/album/latch-on#bandcamp=album-1234567", tag); assert.equal(lines.length, 3, `${tag}: on its own line, once`);
      assert.equal(await page.locator("#bandcampCode").inputValue(), ""); assert.equal(await page.evaluate(() => window.pwned), undefined);
      const box = await page.evaluate(() => { const r = document.querySelector(".epk-bandcamp").getBoundingClientRect(); return { left: r.left, right: r.right, wide: innerWidth, over: document.documentElement.scrollWidth - innerWidth }; });
      assert.ok(box.over <= 0 && box.left >= 0 && box.right <= box.wide, `${tag}: ${JSON.stringify(box)}`);
      if (process.env.SHOTS) await page.locator(".epk-bandcamp").screenshot({ path: path.join(process.env.SHOTS, `epk-bandcamp-${width}-${language}.png`) });
      assert.deepEqual(state.outside, [], `${tag}: nothing asked of the music sites`);
      const toggle = page.locator("#toggleMobilePreview"); if (await toggle.isVisible().catch(() => false)) { await toggle.click(); await page.waitForTimeout(300); }
      const play = '#epkPreview .epk-rows[data-kind="release"] .epk-release-play[data-title="Latch-On"]';
      await page.locator(play).waitFor({ timeout: 5000 }); await page.waitForTimeout(400);
      // The wide builder keeps the preview in its own scrolling column: bring the button to the middle of that too.
      if (width >= 760) await page.locator(play).click(); else await centreTap(page, play);
      await page.locator("#epkPreview iframe.epk-release-player").waitFor({ timeout: 5000 });
      assert.match(await page.locator("#epkPreview iframe.epk-release-player").getAttribute("src"), /^https:\/\/bandcamp\.com\/EmbeddedPlayer\/album=1234567\//, tag);
      assert.deepEqual(state.errors, [], tag); await context.close();
    }));
  } finally { await browser.close(); }
  console.log("EPK Bandcamp player: ok (the pasted code puts the record's player in Music links and on its release, nothing asked of Bandcamp before a tap, 320-1280px, en/it/fr/es).");
})().catch(error => { console.error(error); process.exit(1); });
