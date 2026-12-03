"use strict";
// Owner 2026-12-01: "it still not pulling up any mixcloud mixes", "and spotify as well", "should find all these to select". Under Music links in the builder at 320/360/390/430/1280px,
// English and Italian, this fails unless: the builder asks DanzStak (never Mixcloud itself) once by itself, with the
// act's name and links; each mix shows by its own name, coded names decoded ("She&#39;s" reads "She's"); nothing starts
// chosen (owner 2026-12-03: "when I only select five it adds all these songs"); a centre tap chooses; a seventh is refused;
// Add puts only the chosen in Music links as "Name | page" and adds their covers as Record jackets named after the record
// ("it doesn't add their covers"); the preview's Listen tile plays in Mixcloud's own player on a tap.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = rgb[0]; row[2 + x * 3] = rgb[1] * (1 - 0.4 * x / w); row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const kit = { artistName: "Eroticon", hometown: "San Francisco", look: "techno", releases: ["Latch-On — 2021"], musicLinks: [{ label: "Bandcamp", url: "https://eroticon.bandcamp.com/" }] };
const releases = [
  { site: "Spotify", kind: "release", title: "Latch-On", url: "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy", picture: "https://thumbnailer.mixcloud.com/s/2.jpg", year: "2021", format: "" },
  { site: "Deezer", kind: "release", title: "Latch-On", url: "https://www.deezer.com/album/111", picture: "", year: "2021", format: "ep" }
];
const mixes = [
  { title: "Live at Panorama Bar", url: "https://www.mixcloud.com/eroticon/live-at-panorama-bar/", picture: "https://thumbnailer.mixcloud.com/s/1.jpg", created: "2019-05-01T00:00:00Z", seconds: 3600 },
  { title: "Warehouse 1996", url: "https://www.mixcloud.com/eroticon/warehouse-1996/", picture: "", created: "", seconds: 0 },
  { title: "She&#39;s A Goddess", url: "https://www.mixcloud.com/eroticon/shes-a-goddess/", picture: "", created: "", seconds: 0 },
  ...[4, 5, 6, 7].map(n => ({ title: `Night ${n}`, url: `https://www.mixcloud.com/eroticon/night-${n}/`, picture: "", created: "", seconds: 0 }))
];
const tint = { "thumbnailer.mixcloud.com": [200, 90, 60] };
async function open(browser, width, language) {
  const context = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, locale: language });
  const page = await context.newPage(), state = { errors: [], finds: [], pictures: [], uploads: [], outside: [], frames: [] };
  page.on("request", request => { if (request.url().startsWith("https://api.danzstak.com/epk/covers/picture")) state.pictures.push(new URL(request.url()).searchParams.get("u")); });
  page.on("pageerror", error => state.errors.push(error.message));
  page.on("request", request => { const host = new URL(request.url()).hostname; if (/(^|\.)(mixcloud\.com|api\.mixcloud\.com)$/.test(host) && !/^(thumbnailer|player-widget)\.mixcloud\.com$/.test(host)) state.outside.push(request.url()); });
  await page.route(/https:\/\/thumbnailer\.mixcloud\.com\/.*/, route => route.fulfill({ status: 200, contentType: "image/png", body: png(120, 120, [200, 90, 60]) }));
  await page.route(/https:\/\/player-widget\.mixcloud\.com\/.*/, route => { state.frames.push(route.request().url()); return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>player</title>" }); });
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
    if (p === "/epk/mixes" && method === "POST") { state.finds.push(body); return json({ accounts: [{ url: "https://www.mixcloud.com/eroticon/", username: "eroticon", name: "Eroticon" }], mixes, releases, note: "" }); }
    if (p === "/epk/covers" && method === "POST") return json({ covers: [] });
    if (p === "/epk/covers/picture") { const u = url.searchParams.get("u"); return route.fulfill({ status: 200, contentType: "image/png", headers, body: png(240, 240, tint[new URL(u).hostname]) }); }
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
    for (const [language, words] of [["en-US", { find: "Find my music", add: "Add to Music links", done: "Added 2 songs and 2 covers. Save to keep them.", limit: "Up to 6 songs" }], ["it-IT", { find: "Trova la mia musica", add: "Aggiungi ai link musicali", done: "Aggiunti 2 brani e 2 copertine. Salva per tenerli.", limit: "Fino a 6 brani" }]]) {
      for (const width of language === "en-US" ? [320, 360, 390, 430, 1280] : [390]) {
        const tag = `${language} ${width}px`, { page, context, state } = await open(browser, width, language.slice(0, 2));
        await page.locator(".epk-mixes-row").first().waitFor({ state: "attached", timeout: 15000 });
        assert.equal(state.finds.length, 1, `${tag}: looked up once, by itself`);
        assert.equal(state.finds[0].name, "Eroticon", `${tag}: by the act's name`);
        assert.ok(state.finds[0].links.includes("https://eroticon.bandcamp.com/"), `${tag}: with the act's links`);
        assert.equal((await page.textContent(".epk-mixes-find")).trim(), words.find, `${tag}: button in the member's language`);
        await page.locator(".epk-mixes-row").first().scrollIntoViewIfNeeded();
        const rows = await page.$$eval(".epk-mixes-row", nodes => nodes.map(node => [node.querySelector("strong").textContent, node.getAttribute("aria-pressed"), Math.round(node.getBoundingClientRect().height)]));
        assert.deepEqual(rows.map(row => row.slice(0, 2)), [["Live at Panorama Bar", "false"], ["Warehouse 1996", "false"], ["She's A Goddess", "false"], ["Night 4", "false"], ["Night 5", "false"], ["Night 6", "false"], ["Night 7", "false"], ["Latch-On", "false"], ["Latch-On", "false"]], `${tag}: each by its own decoded name, nothing chosen`);
        assert.equal(await page.isDisabled(".epk-mixes-add"), true, `${tag}: Add waits for a choice`);
        assert.deepEqual(await page.$$eval(".epk-mixes-group h4", nodes => nodes.map(node => node.textContent)), ["Mixcloud", "Spotify", "Deezer"], `${tag}: grouped by site`);
        assert.ok(await page.$$eval(".epk-mixes-row", nodes => nodes.every(node => getComputedStyle(node).textTransform !== "uppercase")), `${tag}: the builder skin turns the rows into capital labels`);
        assert.ok(rows.every(row => row[2] >= 44), `${tag}: rows 44px or taller`);
        if (process.env.DANZSTAK_CAPTURE_DIR && width === 390) await page.locator(".epk-mixes").screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `epk-mixes-list-${language}.png`) });
        if (width === 390) {
          // Six is the limit: the seventh tap is refused with a note, and leaving one out makes room.
          for (const index of [1, 2, 3, 4, 5, 6]) await centreTap(page, ".epk-mixes-row", index);
          await centreTap(page, ".epk-mixes-row", 0);
          assert.equal(await page.getAttribute(".epk-mixes-row >> nth=0", "aria-pressed"), "false", `${tag}: a seventh song is refused`);
          assert.ok((await page.textContent(".epk-mixes-note")).startsWith(words.limit), `${tag}: the limit is said: ${await page.textContent(".epk-mixes-note")}`);
          for (const index of [1, 2, 3, 4, 5, 6]) await centreTap(page, ".epk-mixes-row", index);
        }
        await centreTap(page, ".epk-mixes-row", 0);
        await centreTap(page, ".epk-mixes-row", 7);
        assert.match(await page.textContent(".epk-mixes-add"), new RegExp(`${words.add} \\(2\\)`));
        await centreTap(page, ".epk-mixes-add");
        await page.waitForFunction(text => document.querySelector(".epk-mixes-status")?.textContent === text, words.done, { timeout: 8000 });
        const lines = (await page.inputValue("#musicLinks")).split("\n");
        assert.deepEqual(lines, ["Bandcamp | https://eroticon.bandcamp.com/", "Live at Panorama Bar | https://www.mixcloud.com/eroticon/live-at-panorama-bar/", "Latch-On | https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy"], `${tag}: Music links ${JSON.stringify(lines)}`);
        assert.deepEqual(state.pictures.sort(), ["https://thumbnailer.mixcloud.com/s/1.jpg", "https://thumbnailer.mixcloud.com/s/2.jpg"], `${tag}: the chosen records' covers, fetched through DanzStak`);
        const added = await page.evaluate(() => window.danzstakEpkBuilder.media().map(item => [item.role || item.kind, item.name]));
        assert.deepEqual(added, [["artwork", "Live at Panorama Bar"], ["artwork", "Latch-On"]], `${tag}: covers filed as Record jackets named after their record ${JSON.stringify(added)}`);
        assert.deepEqual(state.outside, [], `${tag}: the browser never calls Mixcloud's API ${JSON.stringify(state.outside)}`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${tag}: sideways scroll`);
        if (width >= 760) {
          // The preview's Listen tile plays in Mixcloud's own player.
          const tile = page.locator('#epkPreview .epk-media-card[data-provider="mixcloud"] .epk-player-load').first();
          await tile.waitFor({ timeout: 8000 });
          await tile.scrollIntoViewIfNeeded(); await tile.click();
          const src = await page.locator('#epkPreview .epk-media-card[data-provider="mixcloud"] iframe').first().getAttribute("src", { timeout: 5000 });
          assert.ok(src.startsWith("https://player-widget.mixcloud.com/widget/iframe/") && src.includes(encodeURIComponent("/eroticon/live-at-panorama-bar/")), `${tag}: Mixcloud's own player: ${src}`);
        }
        if (process.env.DANZSTAK_CAPTURE_DIR) await page.screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `epk-mixes-${language}-${width}.png`) });
        assert.deepEqual(state.errors, [], `${tag}: page errors`);
        await context.close();
      }
    }
  } finally { await browser.close(); }
  console.log("EPK mixes: looked up once by itself through DanzStak with the act's name and links, each mix by its own decoded name, nothing chosen until tapped, six at most, Add puts only the chosen in Music links with their covers as Record jackets, the Listen tile plays in Mixcloud's own player (320-1280px, en + it).");
})().catch(error => { console.error(error); process.exit(1); });
