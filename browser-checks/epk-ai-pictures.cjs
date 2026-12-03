"use strict";
// Owner 2026-11-30: "ai should find the assets on the web", "need record jackets and press foto and bio pict", "logo",
// "ai should show users a draft ready to be saved". After an AI build, the pictures it found on the artist's pages are
// offered as tiles. This check opens a finished build at 320/360/390/430/1280px (English and Italian) and fails unless:
// - every picture is shown from DanzStak's own picture route (never from the other site), grouped as jackets, photos, logo;
// - nothing can be added before "These pictures are mine to use." is ticked; a centre tap on a tile leaves it out;
// - the chosen pictures go through the normal EPK upload, each filed as what it is (record jacket, press photo, bio
//   picture, logo) and shown on the public EPK; the jacket lands on the release that carries its name;
// - a picture that can't be read is dropped without stopping the rest; "Not now" adds nothing.
// Pages come from disk; the API, the upload and the pictures are answered here.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb, rising = false) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = rgb[0]; row[2 + x * 3] = rgb[1] * (rising ? 0.6 + 0.4 * x / w : 1 - 0.4 * x / w); row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const SOURCE = "https://nightshift.bandcamp.com";
const pictures = [
  { id: 0, kind: "photo", title: "", source: SOURCE },
  { id: 1, kind: "jacket", title: "Low", source: `${SOURCE}/album/low` },
  { id: 2, kind: "jacket", title: "Signal Lost", source: `${SOURCE}/album/signal-lost` },
  { id: 3, kind: "photo", title: "", source: SOURCE },
  { id: 4, kind: "logo", title: "", source: SOURCE },
  { id: 5, kind: "photo", title: "", source: "https://www.instagram.com/nightshiftband" } // this one can't be read
];
const tint = [[200, 80, 60], [60, 160, 220], [240, 200, 60], [150, 90, 200], [240, 240, 240]];
const draft = {
  kit: { shortPitch: "Oakland punk, fast and loud.", shortBio: "Night Shift play Oakland punk.", releases: ["Signal Lost — 2024, Hazard Records", "Low — EP — 2023"] },
  aiFields: ["shortPitch", "shortBio", "releases"], sources: { shortPitch: [SOURCE], shortBio: [SOURCE], releases: [SOURCE] }, checklist: [], look: "punk", bookingPitch: "", quotesNeedPermission: false
};

// Two different photos look different (the light falls the other way on photo 3), so neither is a copy of the other.
const rising = id => id === 3 || id === 6;
async function open(browser, width, language, { list = pictures } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, locale: language });
  const page = await context.newPage(), state = { errors: [], asked: [], uploads: [], outside: [] };
  page.on("pageerror", error => state.errors.push(error.message));
  page.on("request", request => { const url = request.url(); if (/bandcamp\.com|instagram\.com|bcbits\.com/.test(url)) state.outside.push(url); });
  await page.route(`${baseUrl}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  // The upload goes to the media bucket, the only upload address the page's own policy allows.
  const BUCKET = "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com";
  await page.route(`${BUCKET}/**`, route => route.fulfill({ status: 200, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-headers": "*", "access-control-allow-methods": "PUT" }, body: "" }));
  await page.route("https://api.danzstak.com/**", async route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method(), body = request.postData() ? JSON.parse(request.postData()) : {};
    const json = (data, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(data) });
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session" || p === "/auth/refresh") return json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", name: "Night Shift", username: "nightshift" } });
    if (p === "/profiles") return json({ profile: { isOwner: true, name: "Night Shift", handle: "nightshift" } });
    if (p === "/epk" && method === "GET") return json({ kit: { artistName: "Night Shift", hometown: "Oakland", look: "punk" }, publicId: "", published: false });
    if (p === "/epk/ai" && method === "GET") return json({ available: true, searchAvailable: true, priceCents: 500, feeCents: 130, totalCents: 630, rewritesIncluded: 3, disclaimer: "AI drafts can be wrong.", comingSoon: "", owned: true, credits: 0, redesignCredits: 0, draft: null, review: { pending: draft.aiFields }, job: { id: "job-pictures", status: "draft_ready", progress: ["Your draft is ready. Check every section before you publish."], alsoFound: [], draft, pictures: list, rewritesLeft: 3 } });
    // The AI's pick when no photo is used on two sites (epk-best-photo.js): the first photo, with its reason.
    if (p === "/epk/best-photo" && method === "POST") { state.bestPhoto = (state.bestPhoto || 0) + 1; return json({ ranked: [0, 1], kinds: ["photo", "photo"], reason: "the whole band, faces clear" }); }
    const wanted = p.match(/^\/epk\/ai\/picture\/(\d+)$/);
    if (wanted && method === "GET") {
      state.asked.push(Number(wanted[1]));
      if (Number(wanted[1]) === 5) return json({ error: "That picture couldn't be read from its page." }, 502);
      return route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: Number(wanted[1]) === 4 ? png(300, 100, tint[4]) : Number(wanted[1]) === 6 ? png(480, 480, tint[3], true) : png(240, 240, tint[Number(wanted[1])], rising(Number(wanted[1]))) });
    }
    if (p === "/stories" && method === "POST") {
      if (body.action === "discard") return json({});
      const id = `0000000${state.uploads.length}-1111-4111-8111-111111111111`.slice(-36);
      state.uploads.push({ contentType: body.contentType, purpose: body.purpose });
      return json({ uploadUrl: `${BUCKET}/epk/owner/${id}.png`, mediaKey: `epk/owner/${id}.png` });
    }
    if (p.startsWith("/epk/ai/")) return json({});
    return json({});
  });
  await page.addInitScript(lang => { try { localStorage.setItem("danzstak_language", lang); } catch {} }, language);
  await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
  return { page, context, state };
}
const centre = async (page, locator, touch) => { await locator.scrollIntoViewIfNeeded(); await locator.click({ trial: true }); /* visible, still and not covered; the real tap below is by position */ const box = await locator.boundingBox(); const x = box.x + box.width / 2, y = box.y + box.height / 2; if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };

(async () => {
  const browser = await launch();
  try {
    for (const [width, language] of [[320, "en"], [360, "it"], [390, "en"], [430, "en"], [1280, "en"]]) {
      const { page, context, state } = await open(browser, width, language), touch = width < 760, label = `${width}px ${language}`;
      const sheet = page.locator(".epk-ai-sheet");
      await sheet.waitFor({ state: "visible", timeout: 20000 });
      await centre(page, sheet.locator(".epk-ai-actions button:not([hidden])").first(), touch); // Open my draft
      const tiles = sheet.locator(".epk-ai-picture");
      await page.waitForFunction(() => document.querySelectorAll(".epk-ai-picture").length === 5 && [...document.querySelectorAll(".epk-ai-picture")].every(tile => !tile.dataset.loading && tile.querySelector("img").naturalWidth > 0), null, { timeout: 15000 });
      assert.deepEqual([...state.asked].sort(), [0, 1, 2, 3, 4, 5], `${label}: each picture is asked from DanzStak's own route`);
      assert.deepEqual(state.outside, [], `${label}: nothing is loaded from the other sites`);
      // Each tile says what the picture is and where it came from (owner 2026-12-01: "make sure users can see the title name of the picture").
      const named = await sheet.locator(".epk-ai-picture").evaluateAll(nodes => nodes.map(node => { const name = node.querySelector(".epk-ai-picture-name"), site = node.querySelector(".epk-ai-picture-site"); const r = name.getBoundingClientRect(); return { name: name.textContent.trim(), site: site?.textContent.trim() || "", visible: r.height > 8 && r.width > 20 }; }));
      assert.ok(named.every(tile => tile.name && tile.visible && tile.site === "Bandcamp"), `${label}: every tile shows its name and its site: ${JSON.stringify(named)}`);
      assert.ok(named.some(tile => tile.name === "Signal Lost"), `${label}: a cover is named after its record`);
      const groups = await sheet.locator(".epk-ai-picture-group").evaluateAll(nodes => nodes.map(node => [node.dataset.kind, node.querySelectorAll(".epk-ai-picture").length]));
      assert.deepEqual(groups, [["jacket", 2], ["photo", 2], ["logo", 1]], `${label}: grouped as jackets, photos, logo; the unreadable picture is gone`);
      // No photo is on two sites here, so the AI picks the press photo: a badge on it, first in Photos.
      await sheet.locator(".epk-ai-press-badge").waitFor({ timeout: 10000 });
      assert.equal(await sheet.locator('.epk-ai-picture-group[data-kind="photo"] .epk-ai-picture').first().locator(".epk-ai-press-badge").count(), 1, `${label}: the press photo is first, with its badge`);
      assert.match(await sheet.locator(".epk-ai-finding").textContent(), language === "it" ? /./ : /The AI picked your best press photo: the whole band, faces clear/, `${label}: says why`);
      const layout = await page.evaluate(() => { const sheet = document.querySelector(".epk-ai-sheet").getBoundingClientRect(); return { over: document.documentElement.scrollWidth - innerWidth, inside: [...document.querySelectorAll(".epk-ai-picture")].every(tile => { const box = tile.getBoundingClientRect(); return box.left >= sheet.left - 1 && box.right <= sheet.right + 1 && box.width >= 44 && box.height >= 44; }), srcs: [...document.querySelectorAll(".epk-ai-picture img")].every(image => image.src.startsWith("blob:")) }; });
      assert.ok(layout.over <= 0 && layout.inside && layout.srcs, `${label}: tiles fit the sheet, are tappable and show the fetched copy (${JSON.stringify(layout)})`);
      if (language === "it") {
        const words = await sheet.innerText();
        assert.match(words, /Copertine dei dischi/i); assert.match(words, /Posso usare queste immagini/);
        assert.doesNotMatch(words, /Record jackets|These pictures are mine|Add pictures|Not now/i, `${label}: no English left on the screen`);
      }
      const add = sheet.locator(".epk-ai-actions button").last(), mine = sheet.locator("#epkAiPicturesMine");
      assert.equal(await add.isDisabled(), true, `${label}: nothing can be added before the tick`);
      assert.match(await add.textContent(), /\(5\)/);
      // Leave the second photo out with a tap on its centre.
      await centre(page, sheet.locator('.epk-ai-picture-group[data-kind="photo"] .epk-ai-picture').nth(1), touch);
      assert.equal(await sheet.locator('.epk-ai-picture-group[data-kind="photo"] .epk-ai-picture').nth(1).getAttribute("aria-pressed"), "false");
      assert.match(await add.textContent(), /\(4\)/, `${label}: the count follows what is chosen`);
      assert.equal(await add.isDisabled(), true);
      await centre(page, sheet.locator('.epk-ai-picture-group[data-kind="photo"] .epk-ai-picture').nth(1), touch); // and back in
      assert.match(await add.textContent(), /\(5\)/);
      await centre(page, mine, touch);
      assert.equal(await mine.isChecked(), true); assert.equal(await add.isDisabled(), false);
      if (process.env.DANZSTAK_SCREENSHOTS && [360, 390].includes(width)) { const out = path.join(root, "docs/screenshots/epk-ai-pictures"); fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, `pictures-${width}-${language}.png`) }); }
      await centre(page, add, touch);
      await sheet.waitFor({ state: "hidden", timeout: 20000 });
      assert.equal(state.uploads.length, 5, `${label}: five pictures went through the normal EPK upload`);
      assert.ok(state.uploads.every(upload => upload.purpose === "epk" && /^image\/(png|jpeg|webp)$/.test(upload.contentType)));
      const rows = await page.locator("#epkMediaList .epk-media-item").evaluateAll(nodes => nodes.map(node => [node.querySelector("input").value, node.querySelector("select").value, node.querySelector('input[type="checkbox"]').checked]));
      assert.deepEqual(rows.map(row => row[1]).sort(), ["artwork", "artwork", "biography", "logo", "press-photo"], `${label}: each picture is filed as what it is (${JSON.stringify(rows)})`);
      assert.ok(rows.every(row => row[2] === true), `${label}: they are shown on the public EPK, as chosen`);
      assert.deepEqual(rows.filter(row => row[1] === "artwork").map(row => row[0]).sort(), ["Low", "Signal Lost"], `${label}: a jacket keeps its record's name`);
      // In the preview the jacket named "Low" is on "Low", not on the first release.
      const sleeves = await page.locator('#epkPreview .epk-rows[data-kind="release"] li').evaluateAll(nodes => nodes.map(node => [node.querySelector("strong").textContent, Boolean(node.querySelector(".epk-row__sleeve img"))]));
      assert.deepEqual(sleeves, [["Signal Lost", true], ["Low", true]], `${label}: both releases wear a jacket`);
      const lowJacket = await page.evaluate(async () => { const tint = async image => { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1; const c = canvas.getContext("2d"); c.drawImage(image, 0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); }; const rows = [...document.querySelectorAll('#epkPreview .epk-rows[data-kind="release"] li')]; return Promise.all(rows.map(async row => { const image = row.querySelector(".epk-row__sleeve img"); image.loading = "eager"; /* on a phone the preview is behind the Preview button, where a lazy picture waits */ await Promise.race([image.decode().catch(() => {}), new Promise(done => setTimeout(done, 4000))]); return tint(image); })); });
      assert.ok(lowJacket[1][2] > lowJacket[1][0] && lowJacket[0][0] > lowJacket[0][2], `${label}: each release wears its own jacket (Signal Lost yellow, Low blue): ${JSON.stringify(lowJacket)}`);
      assert.ok(await page.locator("#epkPreview .epk-bio-photo").count() === 1 && await page.locator("#epkPreview .epk-hero .epk-logo").count() === 1 && await page.locator("#epkPreview .epk-hero.has-image").count() === 1, `${label}: bio picture, logo and the picture at the top are on the draft`);
      assert.match(await page.locator("#epkStatus").textContent(), language === "it" ? /pronta|bozza/i : /ready with its pictures/, `${label}: the page says the draft is ready to check and save`);
      assert.deepEqual(state.errors, [], `${label}: no page errors`);
      await context.close();
    }
    // The press photo the act already uses (owner 2026-12-03: "Ai should find the press foto I use"): the same picture on
    // Bandcamp and Spotify wins over the AI's pick, the sharper copy goes in once, first, as the picture at the top.
    for (const width of [360, 390, 1280]) {
      const list = [...pictures, { id: 6, kind: "photo", title: "", source: "https://open.spotify.com/artist/nightshift" }];
      const { page, context, state } = await open(browser, width, "en", { list }), touch = width < 760, label = `used on two sites ${width}px`;
      const sheet = page.locator(".epk-ai-sheet");
      await sheet.waitFor({ state: "visible", timeout: 20000 });
      await centre(page, sheet.locator(".epk-ai-actions button:not([hidden])").first(), touch);
      await sheet.locator(".epk-ai-press-badge").waitFor({ timeout: 15000 });
      const photos = await sheet.locator('.epk-ai-picture-group[data-kind="photo"] .epk-ai-picture').evaluateAll(nodes => nodes.map(node => [node.querySelector(".epk-ai-picture-site")?.textContent, node.getAttribute("aria-pressed"), Boolean(node.querySelector(".epk-ai-press-badge")), node.querySelector("img").naturalWidth]));
      assert.deepEqual(photos[0], ["Spotify", "true", true, 480], `${label}: the sharper copy is first, chosen, with the badge (${JSON.stringify(photos)})`);
      assert.equal(photos.filter(photo => photo[3] === 240 && photo[1] === "false").length, 1, `${label}: its smaller copy from Bandcamp is left out`);
      assert.match(await sheet.locator(".epk-ai-finding").textContent(), /Your press photo: the one you use on (Spotify, Bandcamp|Bandcamp, Spotify)\./);
      assert.equal(state.bestPhoto || 0, 0, `${label}: the AI isn't asked when the act's own sites agree`);
      const badge = await sheet.locator(".epk-ai-press-badge").boundingBox(), tile = await sheet.locator(".epk-ai-picture.is-press-photo img").boundingBox();
      assert.ok(badge.x >= tile.x - 1 && badge.x + badge.width <= tile.x + tile.width + 1 && badge.y >= tile.y + tile.height, `${label}: the badge sits under the photo, clear of its tick`);
      if (process.env.DANZSTAK_SCREENSHOTS && [360, 390].includes(width)) { const out = path.join(root, "docs/screenshots/epk-ai-pictures"); fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, `press-photo-${width}.png`) }); }
      await centre(page, sheet.locator("#epkAiPicturesMine"), touch);
      await centre(page, sheet.locator(".epk-ai-actions button").last(), touch);
      await sheet.waitFor({ state: "hidden", timeout: 20000 });
      assert.equal(state.uploads.length, 5, `${label}: five pictures, the copy left out`);
      const featured = await page.evaluate(() => window.danzstakEpkBuilder.media().filter(item => item.featured).map(item => item.role));
      assert.deepEqual(featured, ["press-photo"], `${label}: the press photo is the picture at the top`);
      assert.deepEqual(state.errors, [], `${label}: no page errors`);
      await context.close();
    }
    // "Not now" adds nothing.
    const { page, context, state } = await open(browser, 390, "en");
    await page.locator(".epk-ai-sheet").waitFor({ state: "visible", timeout: 20000 });
    await centre(page, page.locator(".epk-ai-sheet .epk-ai-actions button:not([hidden])").first(), true);
    await page.locator(".epk-ai-picture").first().waitFor({ state: "visible" });
    await centre(page, page.locator(".epk-ai-sheet .epk-ai-actions button").first(), true);
    await page.locator(".epk-ai-sheet").waitFor({ state: "hidden" });
    assert.equal(state.uploads.length, 0, "Not now uploads nothing");
    assert.equal(await page.locator("#epkMediaList .epk-media-item").count(), 0);
    await context.close();
    // A record's cover left out asks whether the release goes too (owner 2026-12-01: "I deselect these and they are still
    // showing up"): "Take them off" removes that release, "Keep them" keeps it; the other covers are added either way.
    for (const [answer, width] of [["off", 360], ["keep", 390]]) {
      const { page, context, state } = await open(browser, width, "en"), label = `leave out ${answer} ${width}px`;
      const sheet = page.locator(".epk-ai-sheet");
      await sheet.waitFor({ state: "visible", timeout: 20000 });
      await centre(page, sheet.locator(".epk-ai-actions button:not([hidden])").first(), true);
      await sheet.locator('.epk-ai-picture[aria-pressed="true"]:not([disabled])').first().waitFor();
      await page.waitForFunction(() => document.querySelectorAll(".epk-ai-picture[disabled]").length === 0);
      await centre(page, sheet.locator('.epk-ai-picture-group[data-kind="jacket"] .epk-ai-picture').first(), true); // "Low"
      await centre(page, sheet.locator("#epkAiPicturesMine"), true);
      await centre(page, sheet.locator(".epk-ai-actions button").last(), true);
      const ask = sheet.locator(".epk-ai-leftout");
      await ask.waitFor({ state: "visible", timeout: 5000 });
      assert.deepEqual(await ask.locator("li").allTextContents(), ["Low"], `${label}: asks about the release whose cover was left out`);
      await centre(page, ask.locator("button").nth(answer === "off" ? 0 : 1), true);
      await sheet.waitFor({ state: "hidden", timeout: 20000 });
      assert.equal(state.uploads.length, 4, `${label}: the other pictures are added`);
      const lines = (await page.locator("#releases").inputValue()).split("\n").filter(Boolean);
      assert.deepEqual(lines, answer === "off" ? ["Signal Lost — 2024, Hazard Records"] : draft.kit.releases, `${label}: releases ${JSON.stringify(lines)}`);
      const shown = await page.locator('#epkPreview .epk-rows[data-kind="release"] li strong').allTextContents();
      assert.deepEqual(shown, answer === "off" ? ["Signal Lost"] : ["Signal Lost", "Low"], `${label}: the preview follows`);
      assert.deepEqual(state.errors, [], `${label}: no page errors`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("AI EPK pictures: ok (320/360/390/430/1280px, en + it: tiles from DanzStak's own route, nothing added before the tick, centre taps, each picture filed as what it is and shown, jackets on their own releases, Not now adds nothing; the press photo the act uses on two sites goes first and on top, else the AI's pick)");
})().catch(error => { console.error(error); process.exit(1); });
