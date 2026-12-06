"use strict";
// The best press photo (owner 2026-12-03: "Claude should also find a users best picture for the press foto", "For bands
// or DJs the ai should know the best foto", "Logo images and many others will be in the Facebook data"). 320/390/430/1280,
// English and Italian:
// - Press files: "Pick my best press photo" (44px, centre tap) sends small JPEGs with the act and its kind; the AI's pick
//   becomes the featured (top) picture;
// - the Facebook sheet: the AI's best photo gets the badge and starts chosen, a logo is labelled and chosen, a flyer isn't;
//   on Add the logo goes in as a logo and the best photo as the featured press photo.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const fflate = require("../assets/vendor/fflate-0.8.3.js");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const ts = iso => Math.floor(Date.parse(iso) / 1000);
const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAACAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//aAAgBAQAAAAE//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oACAEBAAAAEH//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/EH//2Q==", "base64");
const enc = value => new TextEncoder().encode(JSON.stringify(value));
const zip = Buffer.from(fflate.zipSync({
  "your_activity_across_facebook/posts/your_posts_1.json": enc([
    { timestamp: ts("2026-11-20T20:00:00Z"), data: [{ post: "New logo!" }], attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/logo.jpg" } }] }] },
    { timestamp: ts("2026-11-10T20:00:00Z"), data: [{ post: "Live at the Kilowatt" }], attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/live.jpg" } }] }] },
    { timestamp: ts("2026-11-01T20:00:00Z"), data: [{ post: "Friday flyer" }], attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/flyer.jpg" } }] }] }
  ]),
  "your_activity_across_facebook/posts/media/a/logo.jpg": new Uint8Array(jpeg),
  "your_activity_across_facebook/posts/media/a/live.jpg": new Uint8Array(jpeg),
  "your_activity_across_facebook/posts/media/a/flyer.jpg": new Uint8Array(jpeg)
}));
// Owner 2026-12-06: "the best picture is not me". A person's own profile pictures come first and the AI's pick goes to
// the highest-ranked one that is a photo; the member can still make any photo the press photo (tap it, then the button).
const meZip = Buffer.from(fflate.zipSync({
  "your_activity_across_facebook/posts/your_posts_1.json": enc([
    { timestamp: ts("2026-11-10T20:00:00Z"), data: [{ post: "Live at the Kilowatt" }], attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/live.jpg" } }] }] }
  ]),
  "your_activity_across_facebook/posts/album/0.json": enc({ name: "Profile pictures", photos: [{ uri: "your_activity_across_facebook/posts/media/Profilepictures/me.jpg", creation_timestamp: ts("2025-05-01T00:00:00Z") }] }),
  "your_activity_across_facebook/posts/media/Profilepictures/me.jpg": new Uint8Array(jpeg),
  "your_activity_across_facebook/posts/media/a/live.jpg": new Uint8Array(jpeg)
}));
const media = [1, 2].map(n => ({ id: `p${n}`, key: `epk/aaaaaaaaaaaaaaaaaaaaaaaa/0000000${n}-1111-4111-8111-111111111111.jpg`, name: `photo-${n}.jpg`, role: "press-photo", public: true, featured: false, contentType: "image/jpeg", url: `https://dk7kawr758jtd.cloudfront.net/p${n}.jpg` }));

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const [width, locale] of [[320, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
      const label = `${width}px ${locale}`;
      const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 860 }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500, locale });
      const page = await ctx.newPage(), errors = [], ranks = [];
      page.on("pageerror", error => errors.push(error.message));
      let rankAnswer = { best: 1, ranked: [1, 0], reason: "Sharp, the whole band on stage.", kinds: ["photo", "photo"] };
      await page.route(`${baseUrl}/**`, route => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      await page.route("https://dk7kawr758jtd.cloudfront.net/**", route => route.fulfill({ status: 200, contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" }, body: jpeg }));
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), p = new URL(request.url()).pathname;
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" } });
        if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
        if (p === "/epk") return route.fulfill(json({ kit: { artistName: "Night Shift", actType: "band", media }, publicId: "", published: false }));
        if (p === "/epk/best-photo") { ranks.push(JSON.parse(request.postData() || "{}")); return route.fulfill(json(rankAnswer)); }
        if (p === "/epk/facebook") return route.fulfill(json({ kit: {}, picks: {} }));
        return route.fulfill(json({}));
      });
      try {
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true, null, { timeout: 15000 });
        // Press files.
        const button = page.locator("#epkBestPhoto");
        await button.waitFor({ state: "visible", timeout: 5000 });
        await page.evaluate(() => document.getElementById("epkBestPhoto").scrollIntoView({ block: "center" }));
        if (locale === "it-IT") assert.match(await button.innerText(), /Scegli la mia foto stampa migliore/);
        const box = await button.boundingBox(); assert.ok(box.height >= 44, `${label}: the button is ${box.height}px`);
        if (width < 500) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForFunction(() => window.danzstakEpkBuilder.media().some(item => item.featured), null, { timeout: 10000 });
        assert.equal(ranks.length, 1); assert.equal(ranks[0].photos.length, 2, `${label}: both photos sent`);
        assert.ok(ranks[0].photos.every(photo => /^\/9j\//.test(photo) && photo.length < 270000), `${label}: small JPEGs`);
        assert.deepEqual([ranks[0].act, ranks[0].kind], ["Night Shift", "band"], `${label}: the act and its kind go with them`);
        const featured = await page.evaluate(() => window.danzstakEpkBuilder.media().filter(item => item.featured).map(item => item.name));
        assert.deepEqual(featured, ["photo-2.jpg"], `${label}: the AI's pick is the featured picture`);
        assert.match(await page.locator(".epk-best-photo__note").innerText(), locale === "it-IT" ? /foto stampa migliore/ : /best press photo is now the top picture/);

        // The Facebook sheet.
        rankAnswer = { best: 1, ranked: [1], reason: "Sharp.", kinds: ["logo", "photo", "flyer"] };
        await page.evaluate(() => { window.__pictures = []; window.danzstakEpkBuilder.addPicture = async (file, role, name, options = {}) => { window.__pictures.push({ role, featured: options.featured === true }); return true; }; });
        const pick = page.locator("#epkFacebookPick"); await pick.scrollIntoViewIfNeeded();
        const [chooser] = await Promise.all([page.waitForEvent("filechooser"), pick.click()]);
        await chooser.setFiles({ name: "facebook.zip", mimeType: "application/zip", buffer: zip });
        const dialog = page.locator(".epk-fb-sheet[open]"); await dialog.waitFor({ state: "visible", timeout: 20000 });
        await dialog.locator(".epk-fb-best").waitFor({ state: "visible", timeout: 10000 });
        const tiles = await dialog.locator(".epk-fb-photo").evaluateAll(list => list.map(tile => ({ kind: tile.dataset.kind, pressed: tile.getAttribute("aria-pressed"), best: tile.classList.contains("is-best"), label: tile.querySelector(".epk-fb-kind")?.textContent || "" })));
        assert.deepEqual(tiles.map(tile => [tile.kind, tile.pressed, tile.best]), [["logo", "true", false], ["photo", "true", true], ["flyer", "false", false]], `${label}: ${JSON.stringify(tiles)}`);
        if (locale === "it-IT") assert.equal(tiles[0].label, "Logo"), assert.equal(tiles[2].label, "Flyer");
        assert.ok(await dialog.evaluate(node => document.documentElement.scrollWidth <= innerWidth && node.getBoundingClientRect().right <= innerWidth + 0.5), `${label}: inside the screen`);
        await dialog.locator(".epk-fb-rights input").check();
        await dialog.locator(".epk-fb-add").click();
        await page.waitForFunction(() => !document.querySelector(".epk-fb-sheet"), null, { timeout: 10000 });
        assert.deepEqual(await page.evaluate(() => window.__pictures), [{ role: "logo", featured: false }, { role: "press-photo", featured: true }], `${label}: the logo goes in as a logo, the best photo as the featured press photo`);

        // Profile pictures: offered first, labelled, and the AI's pick moves to the member's own picture.
        rankAnswer = { best: 1, ranked: [1, 0], reason: "Sharp.", kinds: ["photo", "photo"] };
        await page.evaluate(() => { window.__pictures = []; });
        const [chooser2] = await Promise.all([page.waitForEvent("filechooser"), pick.click()]);
        await chooser2.setFiles({ name: "facebook.zip", mimeType: "application/zip", buffer: meZip });
        await dialog.waitFor({ state: "visible", timeout: 20000 });
        await dialog.locator(".epk-fb-best").waitFor({ state: "visible", timeout: 10000 });
        const mine = await dialog.locator(".epk-fb-photo").evaluateAll(list => list.map(tile => ({ best: tile.classList.contains("is-best"), label: tile.querySelector(".epk-fb-kind")?.textContent || "" })));
        assert.deepEqual(mine.map(tile => tile.best), [true, false], `${label}: the profile picture is the press photo: ${JSON.stringify(mine)}`);
        assert.equal(mine[0].label, locale === "it-IT" ? "Immagine del profilo" : "Profile picture", `${label}: labelled`);
        // The member picks the live photo instead: tap it (centre), then the button.
        const live = dialog.locator(".epk-fb-photo").nth(1); await live.evaluate(node => node.scrollIntoView({ block: "center" }));
        const liveBox = await live.boundingBox();
        if (width < 500) await page.touchscreen.tap(liveBox.x + liveBox.width / 2, liveBox.y + liveBox.height / 2); else await page.mouse.click(liveBox.x + liveBox.width / 2, liveBox.y + liveBox.height / 2);
        const make = dialog.locator(".epk-fb-make-best"); await make.evaluate(node => node.scrollIntoView({ block: "center" }));
        const makeBox = await make.boundingBox(); assert.ok(makeBox.height >= 44, `${label}: the button is ${makeBox.height}px`);
        if (locale === "it-IT") assert.match(await make.innerText(), /foto stampa/);
        if (width < 500) await page.touchscreen.tap(makeBox.x + makeBox.width / 2, makeBox.y + makeBox.height / 2); else await page.mouse.click(makeBox.x + makeBox.width / 2, makeBox.y + makeBox.height / 2);
        assert.deepEqual(await dialog.locator(".epk-fb-photo").evaluateAll(list => list.map(tile => [tile.classList.contains("is-best"), tile.getAttribute("aria-pressed")])), [[false, "true"], [true, "true"]], `${label}: the tapped photo is now the press photo`);
        assert.equal(await dialog.locator(".epk-fb-best").count(), 1, `${label}: one badge`);
        await dialog.locator(".epk-fb-rights input").check();
        await dialog.locator(".epk-fb-add").click();
        await page.waitForFunction(() => !document.querySelector(".epk-fb-sheet"), null, { timeout: 10000 });
        assert.deepEqual(await page.evaluate(() => window.__pictures), [{ role: "press-photo", featured: false }, { role: "press-photo", featured: true }], `${label}: the member's choice is the featured photo`);
        assert.deepEqual(errors, [], `${label}: page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); }
      await ctx.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("epk-best-photo: all checks passed");
})();
