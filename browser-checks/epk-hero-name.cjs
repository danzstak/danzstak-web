"use strict";
// Owner 2026-11-30, his own EPK: the name "in white on the epk so you cant see it", and a screenshot of the builder with
// the name split inside the word ("Erotico / n"). Checks on the public EPK page, every look, at 320/390/1280px:
// - over a white photo the name is written dark (contrast with the photo at least 3:1); over a black photo it is light;
// - a one-word name is always on one line, also when its column is narrow (the builder's preview column);
// - a very long word shrinks to the smallest size before it may break.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
// The page's own files are answered from disk, so the check needs no local server (the CI job it runs in has none).
const baseUrl = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }; const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).fill(Buffer.from(rgb))]); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk("IEND", Buffer.alloc(0))]); };
const photos = { white: png(64, 64, [250, 250, 250]), black: png(64, 64, [8, 8, 8]) };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const luminance = rgb => { const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const rgbOf = text => text.match(/[\d.]+/g).slice(0, 3).map(Number);

(async () => {
  const browser = await launch(), failures = [];
  const open = async (width, kit) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route(`${baseUrl}/**`, route => {
      const file = path.join(process.cwd(), decodeURIComponent(new URL(route.request().url()).pathname));
      if (!file.startsWith(process.cwd()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await page.route("https://media.test/**", route => route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: photos[new URL(route.request().url()).pathname.slice(1).replace(".png", "")] }));
    await page.route("https://api.danzstak.com/epk/public/**", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kit: { hometown: "San Francisco", genres: ["Techno"], shortBio: "Bio.", media: [], ...kit } }) }));
    await page.goto(`${baseUrl}/epk.html?id=visual-${kit.look}`, { waitUntil: "networkidle" });
    await page.locator(".epk-hero h1").waitFor({ state: "visible" });
    await page.waitForTimeout(700);
    return { page, context, errors };
  };
  const nameState = page => page.evaluate(() => {
    const hero = document.querySelector(".epk-hero"), name = hero.querySelector("h1"), range = document.createRange(); range.selectNodeContents(name);
    // What is really behind the name: the photo, or (once the picture shows whole above the name, 2026-12-01) the look's ground.
    const box = hero.getBoundingClientRect(), nameBox = range.getBoundingClientRect(), ratio = parseFloat(hero.style.getPropertyValue("--epk-hero-ratio")) || 0;
    const pictureBottom = hero.classList.contains("is-sized") && ratio ? Math.min(box.width, innerHeight * 0.8 * ratio) / ratio : box.height;
    const grounds = [hero, document.getElementById("epkPreview"), document.body].map(node => getComputedStyle(node).backgroundColor).filter(color => !/rgba\(0, 0, 0, 0\)|transparent/.test(color));
    const onPicture = nameBox.top + nameBox.height / 2 - box.top < pictureBottom;
    // A look may paint the name with its gradient through the letters (New Year's gold: background-clip:text, colour
    // transparent). Then the letters are the gradient's colours, and every one of them has to read.
    const style = getComputedStyle(name), clipped = /text/.test(style.backgroundClip || style.webkitBackgroundClip || "");
    const stops = clipped ? style.backgroundImage.match(/rgba?\([^)]*\)/g) || [] : [];
    return { onPicture, ground: grounds[0] || "rgb(11, 11, 12)", color: stops.length ? stops.join(" / ") : style.color, paint: stops.length ? stops : [style.color], tone: hero.dataset.nameTone || "", lines: new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size, size: parseFloat(getComputedStyle(name).fontSize), overflow: name.scrollWidth > name.clientWidth + 1, pageOverflow: document.documentElement.scrollWidth > innerWidth };
  });
  try {
    for (const look of ["techno", "punk", "metal", "house", "holiday", "newyear"]) for (const width of look === "newyear" ? [390] : [320, 390, 1280]) { // New Year all year round: "holiday" follows the calendar
      for (const [photo, backdrop] of [["white", [250, 250, 250]], ["black", [8, 8, 8]]]) {
        const label = `${look} ${width}px ${photo} photo`;
        const { page, context, errors } = await open(width, { artistName: "Eroticon", look, heroImage: `https://media.test/${photo}.png` });
        try {
          const state = await nameState(page);
          // The name sits high in the hero, where the fade has barely begun: it must read against the photo itself.
          if (!state.onPicture) assert.ok(Math.min(...state.paint.map(color => contrast(rgbOf(color), rgbOf(state.ground)))) >= 3, `${label}: the name (${state.color}) under the picture does not read on the ground (${state.ground})`);
          else if (photo === "white") assert.ok(Math.min(...state.paint.map(color => contrast(rgbOf(color), backdrop))) >= 3, `${label}: the name (${state.color}) does not read on the photo`);
          else assert.ok(Math.min(...state.paint.map(color => luminance(rgbOf(color)))) > 0.3, `${label}: the name (${state.color}) should be light on a dark photo`);
          assert.equal(state.lines, 1, `${label}: a one-word name is on one line`);
          assert.equal(state.overflow, false, `${label}: the name fits its box`); assert.equal(state.pageOverflow, false, `${label}: no sideways scroll`);
          assert.deepEqual(errors, [], `${label}: page errors`);
        } catch (error) { failures.push(error.message); }
        await context.close();
      }
    }
    // The builder's preview column is narrow on a wide screen: the name shrinks to stay whole.
    {
      const { page, context } = await open(1280, { artistName: "Eroticon", look: "techno" });
      try {
        const before = await nameState(page);
        await page.evaluate(() => { document.querySelector("#epkPreview").style.width = "420px"; });
        await page.waitForTimeout(500);
        const after = await nameState(page);
        assert.equal(after.lines, 1, "narrow column: the name is still on one line"); assert.equal(after.overflow, false, "narrow column: the name fits");
        assert.ok(after.size < before.size, `narrow column: the name got smaller (${before.size} -> ${after.size})`);
      } catch (error) { failures.push(error.message); }
      await context.close();
    }
    // A word too long for any size goes down to the smallest size first.
    {
      const { page, context } = await open(320, { artistName: "Supercalifragilisticexpialidocious", look: "techno" });
      try { const state = await nameState(page); assert.ok(state.size <= 28.5, `a very long word is at the smallest size before it breaks (${state.size}px)`); assert.equal(state.pageOverflow, false, "a very long word never widens the page"); }
      catch (error) { failures.push(error.message); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("EPK hero name: readable over white and black photos in 5 looks at 320/390/1280px; a name never splits inside a word until the smallest size.");
})().catch(error => { console.error(error); process.exit(1); });
