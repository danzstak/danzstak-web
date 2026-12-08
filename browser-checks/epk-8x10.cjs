"use strict";
// Every EPK has an 8x10 (owner 2026-12-03: "They were called 8x10 bio picture", "If users don't have their bio pictures
// make one for them", "Every epk should have one", "Find the users best fotos and make one", "With the artists name and
// contact"). On the public EPK at 320/390/430/1280:
// - made from the EPK: the featured photo (not the first press photo) in black and white, a black band with the logo and
//   the members' names, the act and year and "Booking: name · email · phone" under it; a 5:4 sheet inside the screen;
// - Download 8x10 (44px, centre tap) gives a 3000 x 2400 JPEG that says 300 dpi; a photo too small for a sharp print is
//   flagged in the builder (owner 2026-12-08: "8x10 need to be pretty high def");
// - an EPK with no pictures still gets one (the act's name on the photo); an act that filed its own Bio picture shows it;
// - a contact the artist didn't make public is not printed; Italian labels;
// - no photo: a frame grabbed from the act's own video, else its YouTube still picture.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
function png(w, h, [r, g, b]) {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([len, body, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}
const base = { artistName: "Night Shift", hometown: "Oakland", genres: ["punk"], shortPitch: "Oakland punk", shortBio: "Three people, one van.", lineup: ["Ana Rossi - guitar", "Bo (bass)", "Cy, drums"],
  bookingName: "Ana Rossi", bookingEmail: "book@nightshift.example", bookingPhone: "+1 510 555 0100", publicDetails: { bookingEmail: true, bookingPhone: true } };
const made = { ...base, media: [
  { name: "Press 1", role: "press-photo", contentType: "image/png", url: "https://media.test/first.png" },
  { name: "Best", role: "press-photo", contentType: "image/png", url: "https://media.test/best.png", featured: true },
  { name: "Logo", role: "logo", contentType: "image/png", url: "https://media.test/logo.png" }] };
const bare = { ...base, media: [] };
const solo = { ...base, artistName: "Eroticon", lineup: [], logoImage: "https://media.test/linked-logo.png", bookingName: "St. Clair Artist Mgt.", bookingEmail: "djeroticon@example.com", media: [{ name: "Best", role: "press-photo", contentType: "image/png", url: "https://media.test/best.png", featured: true }] };
const own = { ...base, media: [{ name: "Our 8x10", role: "biography", contentType: "image/png", url: "https://media.test/own.png" }] };

(async () => {
  const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  let browser = await launch();
  const failures = [];
  const open = async (width, locale, kit) => {
    // Edge on the Windows runner has closed itself after several downloads: start it again rather than fail every step after.
    if (!browser.isConnected()) browser = await launch();
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500, locale, acceptDownloads: true });
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route(`${baseUrl}/**`, route => {
      const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await page.route("https://dk7kawr758jtd.cloudfront.net/**", route => route.fulfill({ status: 200, contentType: "video/webm", headers: { "access-control-allow-origin": "*" }, body: fs.readFileSync(path.join(root, "browser-checks/fixtures/full-360x640.webm")) }));
    await page.route("https://media.test/**", route => route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: /logo/.test(route.request().url()) ? png(300, 100, [240, 240, 240]) : png(800, 600, [200, 60, 140]) }));
    await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit, publicId: "abc" }, headers: { "access-control-allow-origin": baseUrl } }) : route.fulfill({ status: 401, json: {} }));
    await page.route("https://i.ytimg.com/**", route => route.fulfill({ status: /maxres/.test(route.request().url()) ? 404 : 200, contentType: "image/png", body: /maxres/.test(route.request().url()) ? png(120, 90, [128, 128, 128]) : png(480, 360, [90, 140, 60]) }));
    await page.goto(`${baseUrl}/epk.html?id=abc`, { waitUntil: "domcontentloaded" });
    await page.locator('[data-epk-section="8x10"]').waitFor({ state: "attached", timeout: 15000 });
    return { ctx, page, errors };
  };
  try {
    for (const [width, locale] of [[320, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
      const label = `${width}px ${locale}`;
      const { ctx, page, errors } = await open(width, locale, made);
      try {
        const section = page.locator('[data-epk-section="8x10"]');
        await section.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => [...document.querySelectorAll(".epk-8x10 img")].every(img => img.complete && img.naturalWidth > 0), null, { timeout: 8000 });
        const info = await section.evaluate(node => {
          const sheet = node.querySelector(".epk-8x10__sheet").getBoundingClientRect(), photo = node.querySelector(".epk-8x10__photo img");
          return { ratio: sheet.width / sheet.height, left: sheet.left, right: sheet.right, src: photo?.src, filter: getComputedStyle(photo).filter, logo: Boolean(node.querySelector(".epk-8x10__band .epk-8x10__logo")),
            names: [...node.querySelectorAll(".epk-8x10__names li")].map(li => li.textContent), foot: node.querySelector(".epk-8x10__foot").textContent, scroll: document.documentElement.scrollWidth > innerWidth,
            after: node.previousElementSibling?.dataset.epkSection };
        });
        assert.ok(Math.abs(info.ratio - 1.25) < 0.02, `${label}: the sheet is 5:4 (${info.ratio})`);
        assert.ok(info.left >= 0 && info.right <= width + 0.5 && !info.scroll, `${label}: the sheet fits the screen`);
        assert.match(info.src, /best\.png/, `${label}: the featured (best) photo, not the first`);
        assert.match(info.filter, /grayscale/, `${label}: black and white`);
        assert.ok(info.logo, `${label}: the logo is on the band`);
        assert.deepEqual(info.names, ["Ana Rossi", "Bo", "Cy"], `${label}: the members' names`);
        assert.match(info.foot, new RegExp(`Night Shift – ${new Date().getFullYear()}`), `${label}: act and year`);
        assert.match(info.foot, /Ana Rossi · book@nightshift\.example/, `${label}: the booking contact (${info.foot})`);
        assert.doesNotMatch(info.foot, /555/, `${label}: never a phone number, even a public one (owner: "No phone numbers")`);
        assert.equal(info.after, "about", `${label}: the 8x10 follows About`);
        // No picture twice (owner: "No duplicates in songs or images or videos"): the top picture, the About picture and
        // Press photos never repeat one another.
        const shown = await page.evaluate(() => [String(getComputedStyle(document.querySelector(".epk-hero")).backgroundImage.match(/url\("?([^")]+)/)?.[1] || ""), ...[...document.querySelectorAll(".epk-bio-photo, .epk-photos img")].map(img => img.src)].filter(Boolean));
        assert.equal(new Set(shown).size, shown.length, `${label}: a picture shows twice (${shown})`);
        const button = section.locator(".epk-8x10__download");
        if (locale === "it-IT") { assert.match(await button.innerText(), /Scarica l'8x10/); assert.match(info.foot, /Booking/); }
        // Bring the button to the middle of the screen before tapping (Windows fonts make the page taller, and at 320px the
        // button sat under the phone's Book bar or off the screen, so the tap landed elsewhere and no download came).
        await button.evaluate(node => node.scrollIntoView({ block: "center" }));
        const box = await button.boundingBox(); assert.ok(box.height >= 44, `${label}: Download is ${box.height}px`);
        assert.ok(await button.evaluate((node, [x, y]) => node.contains(document.elementFromPoint(x, y)), [box.x + box.width / 2, box.y + box.height / 2]), `${label}: something covers the Download button`);
        const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), width < 500 ? page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2) : page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)]);
        assert.match(download.suggestedFilename(), /^Night-Shift-8x10\.jpg$/);
        const bytes = fs.readFileSync(await download.path());
        assert.equal(bytes[0], 0xff, `${label}: a JPEG`);
        const size = await page.evaluate(async b64 => { const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode(); return [img.naturalWidth, img.naturalHeight]; }, bytes.toString("base64"));
        assert.deepEqual(size, [3000, 2400], `${label}: 10 x 8 inches at 300 dpi`);
        // High def (owner 2026-12-08: "8x10 need to be pretty high def"): the file itself says 300 dpi (JFIF density), so a
        // printer sizes it at 10 x 8 inches, not at 72 or 96 dpi.
        assert.equal(String.fromCharCode(...bytes.slice(6, 11)), "JFIF\0", `${label}: a JFIF JPEG`);
        assert.deepEqual([bytes[13], bytes[14] << 8 | bytes[15], bytes[16] << 8 | bytes[17]], [1, 300, 300], `${label}: the file says 300 dpi`);
        if (width === 390) {
          // In the builder, a photo too small for a sharp print says so; a big one doesn't.
          const soft = await page.evaluate(async () => {
            const api = window.danzstakEpk8x10, pv = document.createElement("div"); pv.innerHTML = '<div class="epk-body"></div>';
            document.body.classList.remove("public-mode"); document.body.append(pv);
            api.render({ artistName: "Night Shift", lineup: ["Ana Rossi - vocals", "Bo - drums"] }, pv, { pictures: [{ role: "press-photo", src: "https://media.test/small-photo.png" }] });
            const img = pv.querySelector(".epk-8x10__photo img"); img.loading = "eager"; /* lazy and off-screen here */ await Promise.race([img.decode().catch(() => {}), new Promise(done => setTimeout(done, 5000))]); await new Promise(done => setTimeout(done, 300));
            const note = pv.querySelector(".epk-8x10__soft"); const out = { shown: note && !note.hidden, text: note?.textContent || "", small: api.printDpi({ solo: false }, 800, 600), big: api.printDpi({ solo: false }, 3000, 2000), solo: api.printDpi({ solo: true, logo: null }, 2400, 2440) };
            pv.remove(); document.body.classList.add("public-mode"); return out;
          });
          assert.ok(soft.shown, `${label}: an 800 x 600 photo is flagged as soft in the builder`);
          assert.match(soft.text, /dpi|ppp/, `${label}: the note says how sharp (${soft.text})`);
          assert.ok(soft.small < 200 && soft.big === 300 && soft.solo === 300, `${label}: print sharpness ${JSON.stringify(soft)}`);
        }
        if (width === 390) await section.screenshot({ path: path.join(root, "docs/screenshots/epk-8x10-390.png") });
        assert.deepEqual(errors, [], `${label}: page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); } finally { await ctx.close(); }
    }
    // No pictures at all: still an 8x10, the act's name where the photo goes.
    { const { ctx, page, errors } = await open(390, "en-US", bare);
      try {
        assert.equal(await page.locator(".epk-8x10__photo.is-type").count(), 1, "type print");
        assert.match(await page.locator(".epk-8x10__big").textContent(), /Night Shift/);
        assert.equal(await page.locator(".epk-8x10__band .epk-8x10__name").textContent(), "Night Shift", "no logo: the name on the band");
        const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.locator(".epk-8x10__download").click()]);
        assert.match(download.suggestedFilename(), /8x10\.jpg$/);
        assert.ok(fs.statSync(await download.path()).size > 1000, "no pictures: the 8x10 file was saved"); // let the file finish: closing the tab mid-download closes Edge
        assert.deepEqual(errors, []);
        console.log("ok no pictures");
      } catch (error) { failures.push(`no pictures: ${error.message}`); } finally { await ctx.close(); } }
    // A cover is never the 8x10 (owner 2026-12-03: "The 8x10 should be of band members not an album cover", "There should
    // be a picture of me on here not a drawing"): a featured press photo named after a release, and track artwork, are left
    // out; the photo of the act is used.
    { const { ctx, page, errors } = await open(390, "en-US", { ...base, releases: ["More Machine Than Human, 12-inch EP, 2024"], media: [
        { name: "More Machine Than Human.jpg", role: "press-photo", contentType: "image/png", url: "https://media.test/cover.png", featured: true },
        { name: "Track art", role: "artwork", contentType: "image/png", url: "https://media.test/art.png" },
        { name: "Band live", role: "press-photo", contentType: "image/png", url: "https://media.test/band.png" }] });
      try {
        const img = page.locator(".epk-8x10__photo img"); await img.waitFor({ state: "attached", timeout: 8000 });
        assert.match(await img.getAttribute("src"), /band\.png/, "the band's photo, not the cover");
        assert.deepEqual(errors, []);
        console.log("ok cover left out");
      } catch (error) { failures.push(`cover left out: ${error.message}`); } finally { await ctx.close(); } }
    // No photo, but a video (owner 2026-12-03: "You can also make the 8x10 from a grab from a video", "Grab a frame and make
    // the 8x10"): a frame grabbed from the act's own uploaded video, and it downloads as the 8x10.
    { const { ctx, page, errors } = await open(390, "en-US", { ...bare, media: [{ name: "Live", role: "video", contentType: "video/webm", url: "https://dk7kawr758jtd.cloudfront.net/epk/live.webm" }] });
      try {
        const img = page.locator(".epk-8x10__photo img");
        await img.waitFor({ state: "attached", timeout: 12000 });
        assert.match(await img.getAttribute("src"), /^data:image\/jpeg/, "a frame grabbed from the video");
        assert.equal(await page.locator(".epk-8x10__photo.is-type").count(), 0, "not the type print");
        const button = page.locator(".epk-8x10__download"); await button.scrollIntoViewIfNeeded();
        const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), button.click()]);
        const bytes = fs.readFileSync(await download.path());
        const size = await page.evaluate(async b64 => { const i = new Image(); i.src = `data:image/jpeg;base64,${b64}`; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, bytes.toString("base64"));
        assert.deepEqual(size, [3000, 2400], "the grabbed frame downloads as the 8x10");
        assert.deepEqual(errors, []);
        console.log("ok frame from an uploaded video");
      } catch (error) { failures.push(`video frame: ${error.message}`); } finally { await ctx.close(); } }
    // Where the action is (owner: "You may have to scan the video where the action is"): a video that is flat grey except
    // for 1.0-1.6 s; the grabbed frame comes from inside that burst.
    { const { ctx, page } = await open(390, "en-US", bare);
      try {
        // Byte ranges, as the CDN answers them, so the video can be seeked.
        const clip = fs.readFileSync(path.join(root, "browser-checks/fixtures/action-360x640.webm"));
        await page.route("https://dk7kawr758jtd.cloudfront.net/action.webm", route => {
          const [, a, b] = (route.request().headers().range || "").match(/bytes=(\d+)-(\d*)/) || [];
          if (a === undefined) return route.fulfill({ status: 200, contentType: "video/webm", headers: { "access-control-allow-origin": "*", "accept-ranges": "bytes" }, body: clip });
          const start = Number(a), end = b ? Math.min(Number(b), clip.length - 1) : clip.length - 1;
          return route.fulfill({ status: 206, contentType: "video/webm", headers: { "access-control-allow-origin": "*", "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${clip.length}` }, body: clip.subarray(start, end + 1) });
        });
        const at = await page.evaluate(async () => (await window.danzstakEpk8x10.grabFrame("https://dk7kawr758jtd.cloudfront.net/action.webm"))?.at);
        assert.ok(at >= 1.0 && at <= 1.6, `the frame is where the action is (${at}s)`);
        console.log(`ok where the action is (${at.toFixed(2)}s)`);
      } catch (error) { failures.push(`action: ${error.message}`); } finally { await ctx.close(); } }
    // No photo, only a YouTube link: its still picture (the smaller one when there is no large one).
    { const { ctx, page, errors } = await open(390, "en-US", { ...bare, videoLinks: [{ label: "Live", url: "https://www.youtube.com/watch?v=abcDEF12345" }] });
      try {
        const img = page.locator(".epk-8x10__photo img"); await img.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => /hqdefault/.test(document.querySelector(".epk-8x10__photo img")?.src || ""), null, { timeout: 8000 });
        assert.match(await img.getAttribute("src"), /i\.ytimg\.com\/vi\/abcDEF12345\/hqdefault\.jpg/);
        assert.deepEqual(errors, []);
        console.log("ok still from a YouTube video");
      } catch (error) { failures.push(`youtube still: ${error.message}`); } finally { await ctx.close(); } }
    // A solo act or DJ: the tall print (owner's own old Eroticon 8x10), name in serif capitals, one booking line.
    for (const width of [320, 390, 1280]) { const { ctx, page, errors } = await open(width, "en-US", solo);
      try {
        const info = await page.locator(".epk-8x10__sheet").evaluate(node => { const r = node.getBoundingClientRect(), title = node.querySelector(".epk-8x10__title"); return { ratio: r.width / r.height, right: r.right, solo: node.classList.contains("is-solo"), line: node.querySelector(".epk-8x10__line")?.textContent, band: node.querySelectorAll(".epk-8x10__band").length }; });
        assert.ok(info.solo && Math.abs(info.ratio - 0.8) < 0.02, `${width}px solo: a tall 4:5 print (${info.ratio})`);
        assert.ok(info.right <= width + 0.5, `${width}px solo: inside the screen`);
        assert.equal(info.band, 0, "no members band");
        assert.match(await page.locator(".epk-8x10__caption .epk-8x10__logo").getAttribute("src"), /linked-logo\.png/, `${width}px solo: the logo link from the builder is on the print`);
        assert.match(info.line, /^BOOKING - ST\. CLAIR ARTIST MGT\. · djeroticon@example\.com · EROTICON – \d{4}$/, `${width}px solo: one booking line in capitals, the email as typed (${info.line})`);
        const button = page.locator(".epk-8x10__download"); await button.scrollIntoViewIfNeeded();
        const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), button.click()]);
        const bytes = fs.readFileSync(await download.path());
        const size = await page.evaluate(async b64 => { const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode(); return [img.naturalWidth, img.naturalHeight]; }, bytes.toString("base64"));
        assert.deepEqual(size, [2400, 3000], `${width}px solo: 8 x 10 inches tall at 300 dpi`);
        if (width === 390) await page.locator('[data-epk-section="8x10"]').screenshot({ path: path.join(root, "docs/screenshots/epk-8x10-solo-390.png") });
        assert.deepEqual(errors, []);
        console.log(`ok solo ${width}px`);
      } catch (error) { failures.push(`solo ${width}: ${error.message}`); } finally { await ctx.close(); } }
    // No logo at all: the name in serif capitals, as on the owner's old print.
    { const { ctx, page } = await open(390, "en-US", { ...solo, logoImage: "" });
      try {
        const title = page.locator(".epk-8x10__caption .epk-8x10__title");
        assert.equal(await title.textContent(), "Eroticon");
        assert.match(await title.evaluate(node => getComputedStyle(node).fontFamily), /Georgia|Times|serif/);
        console.log("ok solo without a logo");
      } catch (error) { failures.push(`solo no logo: ${error.message}`); } finally { await ctx.close(); } }
    // In the builder, an email the artist hasn't made public (owner 2026-12-03, his 8x10 with no email: "Should have the
    // email address"): one tap on "Put my booking email on the 8x10" ticks the public box and the email prints.
    for (const width of [320, 390]) { const { ctx, page, errors } = await open(width, "en-US", { ...solo, publicDetails: { bookingEmail: false, bookingPhone: false } });
      try {
        await page.evaluate(kit => {
          document.body.classList.remove("public-mode");
          document.getElementById("publicBookingEmail")?.remove();
          const box = document.createElement("input"); box.type = "checkbox"; box.id = "publicBookingEmail"; document.body.append(box);
          const host = document.createElement("div"); host.innerHTML = '<div class="epk-body"></div>'; document.body.append(host);
          const draw = () => { window.danzstakEpk8x10.render({ ...kit, publicDetails: { bookingEmail: box.checked } }, host, { pictures: [{ src: "https://media.test/best.png", role: "press-photo", featured: true }] }); };
          box.addEventListener("change", draw); draw(); host.id = "builderHost";
        }, { ...solo, publicDetails: { bookingEmail: false } });
        const host = page.locator("#builderHost");
        assert.doesNotMatch(await host.locator(".epk-8x10__line").textContent(), /@/, `${width}px: not public, not printed`);
        const add = host.locator(".epk-8x10__add-email"); await add.scrollIntoViewIfNeeded();
        const box = await add.boundingBox(); assert.ok(box && box.height >= 44, `${width}px: the button is 44px`);
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        assert.match(await host.locator(".epk-8x10__line").textContent(), /djeroticon@example\.com/, `${width}px: the email is on the 8x10 after the tap`);
        assert.equal(await host.locator(".epk-8x10__add-email").count(), 0, `${width}px: the button goes once the email shows`);
        assert.equal(await page.locator('[data-epk-section="8x10"] .epk-8x10__add-email').count(), 0, "never on the public EPK");
        assert.deepEqual(errors, []);
        console.log(`ok add email ${width}px`);
      } catch (error) { failures.push(`add email ${width}: ${error.message}`); } finally { await ctx.close(); } }
    // The act's own 8x10 is shown as it is.
    { const { ctx, page } = await open(390, "en-US", own);
      try {
        assert.match(await page.locator(".epk-8x10__own").getAttribute("src"), /own\.png/);
        assert.equal(await page.locator(".epk-8x10__sheet").count(), 0, "no made print when the act has its own");
        console.log("ok own 8x10");
      } catch (error) { failures.push(`own: ${error.message}`); } finally { await ctx.close(); } }
    // A small copy for the page (owner 2026-12-08: "the 8x10 should load a copy of the orig at a lesser res to load fast",
    // "so its not loading this fat image"): the page loads only the display copies; the original is fetched only when
    // Download draws the print, which is still 3000 x 2400.
    { const kit = { ...base, media: [
        { name: "Band", role: "press-photo", contentType: "image/png", url: "https://media.test/band-full.png", displayUrl: "https://media.test/band-small.png", width: 3000, height: 2400, featured: true },
        { name: "Logo", role: "logo", contentType: "image/png", url: "https://media.test/logo-full.png", displayUrl: "https://media.test/logo-small.png" }] };
      const { ctx, page, errors } = await open(390, "en-US", kit), asked = [];
      page.on("request", request => { if (/media\.test/.test(request.url())) asked.push(request.url().split("/").pop()); });
      try {
        const section = page.locator('[data-epk-section="8x10"]'); await section.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => [...document.querySelectorAll(".epk-8x10 img")].every(img => img.complete && img.naturalWidth > 0), null, { timeout: 8000 });
        const shown = await page.evaluate(() => ({ photo: document.querySelector(".epk-8x10__photo img")?.src, logo: document.querySelector(".epk-8x10__band .epk-8x10__logo")?.src, hero: getComputedStyle(document.querySelector(".epk-hero")).backgroundImage, all: performance.getEntriesByType("resource").map(entry => entry.name).filter(name => /media\.test/.test(name)) }));
        assert.match(shown.photo, /band-small\.png$/, "the sheet shows the small copy");
        assert.match(shown.logo, /logo-small\.png$/, "the logo too");
        assert.match(shown.hero, /band-small\.png/, "the top picture too");
        assert.ok(!shown.all.some(name => /-full\.png/.test(name)), `the originals are not loaded with the page (${shown.all})`);
        const button = section.locator(".epk-8x10__download"); await button.evaluate(node => node.scrollIntoView({ block: "center" }));
        const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), button.click()]);
        const bytes = fs.readFileSync(await download.path());
        const size = await page.evaluate(async b64 => { const i = new Image(); i.src = `data:image/jpeg;base64,${b64}`; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, bytes.toString("base64"));
        assert.deepEqual(size, [3000, 2400], "the print is still full size");
        assert.ok(asked.includes("band-full.png") && asked.includes("logo-full.png"), `Download draws the originals (${asked})`);
        assert.deepEqual(errors, []);
        console.log("ok display copies");
      } catch (error) { failures.push(`display copies: ${error.message}`); } finally { await ctx.close(); } }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("epk-8x10: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
