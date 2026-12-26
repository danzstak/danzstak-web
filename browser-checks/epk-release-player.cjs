"use strict";
// Owner 2026-12-01: "also pull the song preview as well". A release whose name matches a Listen link gets a round play
// button on its sleeve; a tap opens that site's own player under it (DanzStak never hosts the audio). This check opens a
// public EPK at 320/390/430/1280px and fails when:
// - a release with a matching Bandcamp or Spotify link has no 44px round play button on its sleeve, or one without a link has one;
// - a centre tap doesn't open the site's own player (Bandcamp's from the code the artist pasted, in the link; owner 2026-12-25) under the release;
// - two players play at once, a second tap doesn't stop it, or the page scrolls sideways;
// - anything loads from those sites before a tap.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { const t = x / w; row[1 + x * 3] = rgb[0] * (0.45 + 0.55 * t); row[2 + x * 3] = rgb[1] * (1 - 0.4 * t); row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const kit = { artistName: "Eroticon", hometown: "San Francisco", genres: ["Techno"], look: "techno", actType: "electronic",
  shortBio: "Eroticon plays house, techno and breaks.", bookingName: "Booking", bookingEmail: "booking@example.com", media: [],
  releases: ["Latch-On — 12-inch — 2024", "Eroticon 6 — LP — 1999", "Never Online — vinyl only — 1996"],
  musicLinks: [{ label: "Bandcamp", url: "https://eroticon.bandcamp.com/album/latch-on#bandcamp=album-4242" }, { label: "Eroticon 6", url: "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy" }] };

// The centre of the accent-coloured pixels in a PNG screenshot (the play triangle), to catch a triangle pushed aside.
function accentCentre(buffer) {
  const zlib = require("node:zlib"); let at = 8, width = 0, height = 0, bpp = 4; const parts = [];
  while (at < buffer.length) { const length = buffer.readUInt32BE(at), type = buffer.toString("ascii", at + 4, at + 8), data = buffer.subarray(at + 8, at + 8 + length); if (type === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); bpp = data[9] === 2 ? 3 : 4; } if (type === "IDAT") parts.push(data); at += 12 + length; }
  const raw = zlib.inflateSync(Buffer.concat(parts)), stride = width * bpp, pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) { const filter = raw[y * (stride + 1)]; for (let x = 0; x < stride; x++) { const value = raw[y * (stride + 1) + 1 + x], left = x >= bpp ? pixels[y * stride + x - bpp] : 0, up = y ? pixels[(y - 1) * stride + x] : 0, upLeft = y && x >= bpp ? pixels[(y - 1) * stride + x - bpp] : 0; const p = left + up - upLeft, pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft); pixels[y * stride + x] = (value + [0, left, up, (left + up) >> 1, pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft][filter]) & 255; } }
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = y * stride + x * bpp; if (pixels[i] > 180 && pixels[i + 1] < 140 && pixels[i + 2] < 110) { sx += x; sy += y; n++; } }
  return n ? { x: sx / n / width, y: sy / n / height, n } : null;
}

(async () => {
  void png; const browser = await launch(), failures = [];
  try {
    for (const width of [320, 390, 430, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
      const page = await context.newPage(), label = `${width}px`, errors = [], outside = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route(/https:\/\/(bandcamp\.com|open\.spotify\.com)\/.*/, route => { outside.push(route.request().url()); return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>player</title><body style='background:#111'></body>" }); });
      await page.route("https://api.danzstak.com/**", route => { const url = route.request().url(); if (url.includes("/epk/public/")) return route.fulfill({ json: { kit } }); if (url.includes("/epk/player")) outside.push(url); return route.fulfill({ status: 401, json: {} }); });
      await page.goto(`${baseUrl}/epk.html?id=previews`, { waitUntil: "networkidle" });
      await page.locator('.epk-rows[data-kind="release"] li').first().waitFor();
      const fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      fail(outside.length === 0, `players loaded before a tap: ${outside.join(", ")}`);
      const buttons = await page.evaluate(() => [...document.querySelectorAll('.epk-rows[data-kind="release"] li')].map(li => { const b = li.querySelector(".epk-release-play"), r = b?.getBoundingClientRect(), s = li.querySelector(".epk-row__sleeve")?.getBoundingClientRect(); return { title: li.querySelector("strong").textContent, has: Boolean(b), size: r ? [Math.round(r.width), Math.round(r.height)] : null, onSleeve: Boolean(r && s && r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1), round: b ? getComputedStyle(b).borderRadius : "" }; }));
      fail(buttons[0]?.has && buttons[1]?.has && !buttons[2]?.has, `play buttons: ${JSON.stringify(buttons)}`);
      fail(buttons.slice(0, 2).every(b => b.size && b.size[0] >= 44 && b.size[1] >= 44 && b.onSleeve && b.round === "50%"), `buttons not 44px round on their sleeves: ${JSON.stringify(buttons)}`);
      // Tapped only once the button has kept its place for six frames (opening a player pushes the next record to another row and the page scrolls after it), and what the
      // tap landed on is kept: on 26 Dec 2026 a tap at 1280px was lost on GitHub's runner and the check couldn't say where it went.
      const tapCentre = async index => {
        const spot = await page.locator(".epk-release-play").nth(index).evaluate(async node => {
          node.scrollIntoView({ block: "center", behavior: "instant" });
          let last = "", still = 0, r;
          for (let frame = 0; frame < 180 && still < 6; frame++) { await new Promise(done => requestAnimationFrame(done)); r = node.getBoundingClientRect(); const now = [r.left, r.top, r.width, r.height].join(); still = now === last ? still + 1 : 0; last = now; }
          const x = r.left + r.width / 2, y = r.top + r.height / 2; window.tapLanded = "nothing";
          document.addEventListener("click", event => { window.tapLanded = `${event.target.tagName}.${event.target.className} at ${event.clientX},${event.clientY}`; }, { capture: true, once: true });
          return { x, y, still, open: Boolean(document.elementFromPoint(x, y)?.closest(".epk-release-play") === node) };
        });
        fail(spot.still >= 6, `play button ${index + 1} never stops moving`); fail(spot.open, `something covers play button ${index + 1}`);
        if (width < 760) await page.touchscreen.tap(spot.x, spot.y); else await page.mouse.click(spot.x, spot.y);
        return spot;
      };
      // The triangle sits in the middle of its circle (owner 2026-12-01: "at least get the play button in the center of the circle").
      const shot = await page.locator('.epk-media-card.is-link .epk-player-load').first().evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" })).then(() => page.waitForTimeout(150)).then(() => page.locator('.epk-media-card.is-link .epk-player-load').first().screenshot({ animations: "disabled" })); const centre = accentCentre(shot);
      fail(centre && Math.abs(centre.x - 0.5) < 0.12 && Math.abs(centre.y - 0.5) < 0.12, `the play triangle is off-centre in its circle: ${JSON.stringify(centre)}`);
      await tapCentre(0);
      await page.locator("li.is-playing iframe.epk-release-player").waitFor({ timeout: 5000 });
      let state = await page.evaluate(() => { const frames = [...document.querySelectorAll("iframe.epk-release-player")], li = document.querySelector("li.is-playing"), r = frames[0]?.getBoundingClientRect(); return { frames: frames.map(f => f.src), title: li?.querySelector("strong").textContent, width: r ? Math.round(r.width) : 0, height: r ? Math.round(r.height) : 0, pressed: li?.querySelector(".epk-release-play").getAttribute("aria-pressed"), overflow: document.documentElement.scrollWidth - innerWidth }; });
      fail(state.frames.length === 1 && state.frames[0].startsWith("https://bandcamp.com/EmbeddedPlayer/album=4242/") && state.title === "Latch-On" && state.pressed === "true", `Bandcamp player: ${JSON.stringify(state)}`);
      fail(state.height >= 110 && state.width >= 240, `the player is too small to use (${state.width}x${state.height})`);
      fail(state.overflow <= 0, `the page scrolls sideways by ${state.overflow}px`);
      const second = await tapCentre(1);
      await page.waitForFunction(() => document.querySelector("li.is-playing strong")?.textContent === "Eroticon 6", null, { timeout: 10000 }).catch(async () => { throw new Error(`${label}: a tap at ${Math.round(second.x)},${Math.round(second.y)} on the second record didn't open its player; it landed on ${await page.evaluate(() => `${window.tapLanded}, playing: ${document.querySelector("li.is-playing strong")?.textContent || "none"}`)}`); });
      state = await page.evaluate(() => ({ frames: [...document.querySelectorAll("iframe.epk-release-player")].map(f => f.src) }));
      fail(state.frames.length === 1 && state.frames[0].startsWith("https://open.spotify.com/embed/album/4aawyAB9vmqN3uQ7FjRGTy"), `one player at a time, Spotify's own: ${JSON.stringify(state.frames)}`);
      await tapCentre(1);
      fail(await page.locator("iframe.epk-release-player").count() === 0, "a second tap does not stop the preview");
      // The Listen tiles play too (owner 2026-12-01: "The songs should have their preview"): Bandcamp in its own player.
      const loadSpot = await page.locator('.epk-media-card[data-provider="bandcamp"] .epk-player-load').first().evaluate(async node => { node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; }).catch(() => null);
      fail(Boolean(loadSpot) && loadSpot.h >= 44, `the Bandcamp Listen tile has no 44px play button (${JSON.stringify(loadSpot)})`);
      if (loadSpot) {
        if (width < 760) await page.touchscreen.tap(loadSpot.x, loadSpot.y); else await page.mouse.click(loadSpot.x, loadSpot.y);
        const frame = await page.locator('.epk-media-card[data-provider="bandcamp"] iframe').first().waitFor({ timeout: 5000 }).then(() => page.locator('.epk-media-card[data-provider="bandcamp"] iframe').first().evaluate(node => ({ src: node.src, height: Math.round(node.getBoundingClientRect().height) }))).catch(() => null);
        fail(frame && frame.src.startsWith("https://bandcamp.com/EmbeddedPlayer/album=4242/") && frame.height >= 110 && frame.height <= 130, `the Bandcamp Listen tile does not play in Bandcamp's own player at its own height: ${JSON.stringify(frame)}`);
      }
      fail(!errors.length, `page errors ${errors.join(" | ")}`);
      if (process.env.DANZSTAK_SCREENSHOTS && width === 390) { await tapCentre(0); await page.locator("li.is-playing iframe").waitFor(); const out = path.join(root, "docs/screenshots/epk-release-player"); fs.mkdirSync(out, { recursive: true }); await page.locator('.epk-rows[data-kind="release"]').screenshot({ path: path.join(out, "playing-390.png") }); }
      await context.close();
    }
    // The owner's own EPK (2026-12-01: "Need to pull the previews for these"): the AI EPK writes each release as one line
    // with commas ("Latch-On, 12-inch EP, 14 January 2021, Sleeping Dragon Records SDR010; remixes by …") and Listen has
    // its Bandcamp records. The row's name must be the record's name with the year apart; a record whose player code the
    // artist pasted gets a play button, one without it none, and nothing is looked up on Bandcamp.
    const commaKit = { ...kit, releases: ["Latch-On, 12-inch EP, 14 January 2021, Sleeping Dragon Records SDR010; remixes by DJ Noradrenalin, AXKAN, Oliver Kucera; mastered by Mark Pistel at Room 5, San Francisco", "Camino Diablo, EP, via DistroKid, 20 January 2022, Sleeping Dragon Records CAT012; Satans Angel plus remixes by Maksim, Blixaboy and ReBert", "Never Online, 12-inch, 1996, vinyl only; never released digitally, Bandcamp"], musicLinks: [{ label: "Bandcamp", url: "https://eroticon.bandcamp.com/" }, { label: "Latch-On", url: "https://eroticon.bandcamp.com/album/latch-on#bandcamp=album-4242" }, { label: "Camino Diablo", url: "https://eroticon.bandcamp.com/track/camino-diablo#bandcamp=track-99" }, { label: "Never Online", url: "https://eroticon.bandcamp.com/album/never-online" }] };
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
      const page = await context.newPage(), label = `${width}px commas`, asked = [];
      const fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route(/https:\/\/(bandcamp\.com|[a-z0-9-]+\.bandcamp\.com)\/.*/, route => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>player</title>" }));
      await page.route("https://api.danzstak.com/**", route => { const url = decodeURIComponent(route.request().url()); if (url.includes("/epk/public/")) return route.fulfill({ json: { kit: commaKit } }); if (url.includes("/epk/player")) asked.push(url); return route.fulfill({ status: 401, json: {} }); });
      await page.goto(`${baseUrl}/epk.html?id=commas`, { waitUntil: "networkidle" });
      await page.locator('.epk-rows[data-kind="release"] li').first().waitFor();
      await page.locator('.epk-rows[data-kind="release"] li').nth(2).scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelectorAll(".epk-release-play").length >= 2, null, { timeout: 5000 }).catch(() => {});
      const rows = await page.evaluate(() => [...document.querySelectorAll('.epk-rows[data-kind="release"] li')].map(li => ({ name: li.querySelector("strong").textContent, meta: li.querySelector(".epk-row__meta")?.textContent || "", year: li.querySelector(".epk-row__year")?.textContent || "", play: Boolean(li.querySelector(".epk-release-play")) })));
      fail(JSON.stringify(rows.map(r => r.name)) === JSON.stringify(["Latch-On", "Camino Diablo", "Never Online"]), `the row's name is not the record's name: ${JSON.stringify(rows.map(r => r.name))}`);
      fail(rows[0]?.year === "2021" && rows[1]?.year === "2022" && rows[2]?.year === "1996", `years not set apart: ${JSON.stringify(rows.map(r => r.year))}`);
      fail(/^12-inch EP\s*,?\s*Sleeping Dragon Records SDR010; remixes/.test(rows[0]?.meta || ""), `details lost: ${rows[0]?.meta}`);
      // A store or aggregator is never shown as the label (owner: "My music is not a release of band camp it's sleeping dragon records", "Distrokid is an aggregator").
      fail(rows.every(r => !/bandcamp|distrokid/i.test(r.meta)), `a store or aggregator shown as a label: ${JSON.stringify(rows.map(r => r.meta))}`);
      fail(/Sleeping Dragon Records CAT012/.test(rows[1]?.meta || ""), `the real label is kept: ${rows[1]?.meta}`);
      fail(rows[0]?.play && rows[1]?.play && !rows[2]?.play, `play buttons: ${JSON.stringify(rows.map(r => r.play))}`);
      fail(!asked.length, `asked about Bandcamp: ${asked.join(", ")}`);
      if (rows[1]?.play) {
        const spot = await page.locator(".epk-release-play").nth(1).evaluate(async node => { node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        await page.touchscreen.tap(spot.x, spot.y);
        const src = await page.locator("li.is-playing iframe.epk-release-player").first().evaluate(node => node.src, null, { timeout: 5000 }).catch(() => "");
        fail(src.startsWith("https://bandcamp.com/EmbeddedPlayer/track=99/"), `Camino Diablo does not play Bandcamp's own track player: ${src}`);
      }
      if (process.env.DANZSTAK_SCREENSHOTS && width === 390) { const out = path.join(root, "docs/screenshots/epk-release-player"); fs.mkdirSync(out, { recursive: true }); await page.locator('.epk-rows[data-kind="release"]').screenshot({ path: path.join(out, "commas-390.png") }); }
      await context.close();
    }
    // In the builder too (owner 2026-12-01, his own EPK in the builder: the label "Load Bandcamp player" showed over the
    // tile and the circle sat on the site's mark; "The lettering is not correct"): the builder's pill style for its own
    // buttons must never reach the EPK preview.
    for (const width of [360, 390, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
      const page = await context.newPage(), label = `builder ${width}px`, fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route("https://api.danzstak.com/**", route => { const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }; const body = p === "/auth/session" || p === "/auth/refresh" ? { authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", name: "Eroticon" } } : p === "/epk" ? { kit, publicId: "", published: false } : {}; return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) }); });
      await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
      await page.locator("#epkPreview .epk-media-card.is-link .epk-player-load").first().waitFor({ state: "attached", timeout: 15000 });
      const toggle = page.locator("#toggleMobilePreview"); if (await toggle.isVisible().catch(() => false)) { await toggle.click(); await page.waitForTimeout(300); } // on a phone the preview opens behind its button
      const buttons = await page.evaluate(() => [...document.querySelectorAll("#epkPreview .epk-media-card.is-link .epk-player-load, #epkPreview .epk-release-play")].map(node => { const r = node.getBoundingClientRect(), s = getComputedStyle(node); return { cls: node.className, w: Math.round(r.width), h: Math.round(r.height), font: s.fontSize, radius: s.borderRadius }; }));
      fail(buttons.length >= 3, `the preview's play buttons are missing: ${JSON.stringify(buttons)}`);
      fail(buttons.every(b => b.w === 44 && b.h === 44 && b.radius === "50%"), `a preview play button lost its round 44px shape: ${JSON.stringify(buttons)}`);
      fail(buttons.filter(b => /epk-player-load/.test(b.cls)).every(b => b.font === "0px"), `a Listen tile shows its hidden label: ${JSON.stringify(buttons)}`);
      if (width >= 760) { await context.close(); continue; } // the wide builder keeps its preview in a sticky column that can't be photographed alone: shape and hidden label are checked above
      const snap = () => page.locator("#epkPreview .epk-media-card.is-link .epk-player-load").first().evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" })).then(() => page.waitForTimeout(150)).then(() => page.locator("#epkPreview .epk-media-card.is-link .epk-player-load").first().screenshot({ animations: "disabled", timeout: 10000 }));
      // The builder can redraw its preview while the saved EPK loads, so a photo can catch the button before its triangle is
      // drawn or mid-redraw (CI caught 72 stray accent pixels at the top edge): photograph again (up to 4 times) until a
      // photo shows the triangle in its circle. A triangle that really sits off-centre is off in every photo and still fails.
      const centred = c => c && Math.abs(c.x - 0.5) < 0.12 && Math.abs(c.y - 0.5) < 0.12;
      let centre = null;
      for (let attempt = 0; attempt < 4 && !centred(centre); attempt++) { if (attempt) await page.waitForTimeout(600); const shot = await snap().catch(() => null); centre = (shot && accentCentre(shot)) || centre; }
      fail(centred(centre), `the play triangle is off-centre in the builder: ${JSON.stringify(centre)}`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("EPK song previews: ok (320/390/430/1280px: round play buttons on matching sleeves only, centre tap opens Bandcamp's and Spotify's own players, one at a time, a second tap stops, nothing loads before a tap; the Bandcamp Listen tile plays in its own player).");
})().catch(error => { console.error(error); process.exitCode = 1; });
