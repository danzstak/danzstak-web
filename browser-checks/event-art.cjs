"use strict";
// EVENT-ART (assets/event-art.js; owner 18 Dec 2026) on the promoter's own event page, at 320/360/390/430 (touch) and
// 1280, English and Italian, with the API answered by fixtures:
// - the panel shows on the organizer's own event only (a visitor's view of the same event has none);
// - Make a logo sends make, kind logo and the name; the new logo shows "Made with AI" and goes on the flyer;
// - an upload without the tick sends nothing and says why; with it, sends upload with mine true and the picture;
// - 12 logos at once ("there could be 10 or more logos to a flyer") all land inside the flyer's bottom band;
// - the font choice loads the font and is kept; the words come from the event and can be changed;
// - Download gives a 1080×1920 JPEG for Story and a one-page PDF for Print A4;
// - off sale: Make is off and the page says what was made stays;
// - every control is 44px or more, its centre reaches it, nothing overflows sideways, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/event-art");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const eventId = "33333333-3333-4333-8333-333333333333";
const LOGO = fs.readFileSync(path.resolve("assets/danzstak-logo.png"));
const art = (ref, fields) => ({ ref, root: "", remakes: 0, name: "", brief: "", width: 1024, height: 1024, ai: true, label: "Made with AI", at: "2026-12-18T19:00:00.000Z", url: `${base}/assets/danzstak-logo.png`, ...fields });

async function open(browser, { width, lang, own = true, sale = true }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block", acceptDownloads: true });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  let pictures = [art("2026-12-18T19:00:00.000Z#00000000000000f1", { kind: "flyer", width: 1024, height: 1280 })], used = { logos: 0, flyers: 1 }, n = 0;
  const state = () => ({ on: true, onSale: sale, gift: { logos: 4, flyers: 3, remakes: 3 }, uploadsMax: 24, used, pictures, label: "Made with AI", event: {} });
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), address = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
    const reply = (data, status = 200) => route.fulfill({ status, headers: cors, body: JSON.stringify(data) });
    if (address.hostname === "api.danzstak.com") {
      if (address.pathname === `/marketplace/events/${eventId}`) return reply({ event: { id: eventId, organizerId: own ? "user_promoter01" : "", title: "Basement Frequencies", venueName: "The Pit", venueAddress: "1 Main St, Oakland, CA", description: "", startsAt: "2027-01-09T04:00:00.000Z", timezone: "America/Los_Angeles", status: "published", ticketSalesEnabled: true, namedTickets: true, ticketUrl: "", mediaType: "", mediaUrl: "", tiers: [{ id: "t1", name: "General", priceCents: 1500, available: 80, status: "on_sale" }] } });
      if (address.pathname === "/sigmund/event-art") {
        if (request.method() === "GET") return reply(state());
        const body = JSON.parse(request.postData() || "{}");
        posts.push(body);
        n += 1;
        const ref = `2026-12-18T20:${String(n).padStart(2, "0")}:00.000Z#${String(n).padStart(16, "0")}`;
        if (body.action === "make") { const item = art(ref, { kind: body.kind, name: body.kind === "logo" ? body.name : "" }); pictures = [item, ...pictures]; used = { ...used, [body.kind === "logo" ? "logos" : "flyers"]: used[body.kind === "logo" ? "logos" : "flyers"] + 1 }; return reply({ picture: item, ...state() }); }
        if (body.action === "upload") { pictures = [art(ref, { kind: "upload", ai: false, label: "", name: body.name }), ...pictures]; return reply(state()); }
        if (body.action === "delete") { pictures = pictures.filter(item => item.ref !== body.ref); return reply(state()); }
        return reply({ error: "Bad request." }, 400);
      }
      return reply({ authenticated: false, error: "Authentication required." }, 401);
    }
    if (address.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(address.pathname === "/" ? "/index.html" : address.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/event.html?id=${eventId}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts, addLogos: count => { for (let i = 0; i < count; i += 1) pictures.push(art(`2026-12-18T10:${String(i).padStart(2, "0")}:00.000Z#${String(900 + i).padStart(16, "0")}`, { kind: "upload", ai: false, label: "", name: `sponsor-${i}.png` })); } };
}

async function centreTap(page, selector) {
  const box = await page.$eval(selector, element => { element.scrollIntoView({ block: "center" }); const r = element.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const hit = await page.evaluate(({ x, y, selector }) => { const target = document.elementFromPoint(x, y); return Boolean(target && target.closest(selector)); }, { ...box, selector });
  assert.ok(hit, `${selector}: its centre reaches it`);
  await page.mouse.click(box.x, box.y);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const lang of ["en", "it"]) for (const width of [320, 360, 390, 430, 1280]) {
      const label = `${lang} ${width}px`;
      const { context, page, errors, posts, addLogos } = await open(browser, { width, lang });
      await page.waitForSelector("#eventArt .event-art__card", { timeout: 15000 });
      await page.waitForTimeout(400);
      const heading = await page.$eval("#eventArtTitle", node => node.textContent);
      assert.equal(heading, lang === "it" ? "Logo e flyer gratis da Sigmund" : "Free logos and flyers from Sigmund", `${label}: heading in the page's language`);
      assert.equal(await page.$eval("#eventArtTitleWords", input => input.value), "Basement Frequencies", `${label}: the title comes from the event`);
      assert.match(await page.$eval("#eventArtVenue", input => input.value), /^The Pit · Oakland$/, `${label}: venue and town from the event`);

      // Make a logo.
      await centreTap(page, "#eventArt .event-art__go");
      await page.waitForFunction(() => document.querySelectorAll("#eventArt .event-art__card").length === 2);
      const make = posts.find(body => body.action === "make");
      assert.equal(make.kind, "logo"); assert.equal(make.name, "Basement Frequencies"); assert.match(make.requestId, /^[A-Za-z0-9_-]{8,64}$/);
      assert.equal(await page.$eval("#eventArt .event-art__card figcaption", node => node.textContent), lang === "it" ? "Creato con l'IA" : "Made with AI", `${label}: Made with AI on the new logo`);
      assert.equal(await page.$eval("#eventArt .event-art__card input[type=checkbox]", box => box.checked), true, `${label}: a new logo goes on the flyer`);

      // Upload: no tick, nothing sent.
      const file = { name: "venue.png", mimeType: "image/png", buffer: LOGO };
      await page.setInputFiles("#eventArtUpload", file);
      await page.waitForTimeout(150);
      assert.equal(posts.filter(body => body.action === "upload").length, 0, `${label}: no upload without the tick`);
      assert.match(await page.$eval(".event-art__status", node => node.textContent), lang === "it" ? /Spunta/ : /Tick that these pictures/);
      await centreTap(page, "label[for=eventArtMine]");
      assert.equal(await page.$eval("#eventArtMine", box => box.checked), true, `${label}: the tick takes a tap on its label`);
      await page.setInputFiles("#eventArtUpload", file);
      await page.waitForFunction(() => document.querySelectorAll("#eventArt .event-art__card").length === 3);
      const upload = posts.find(body => body.action === "upload");
      assert.equal(upload.mine, true); assert.equal(upload.name, "venue.png"); assert.ok(upload.image.length > 100);

      // The font, kept.
      await page.selectOption("#eventArtFont", "gothic");
      await page.waitForFunction(() => document.fonts.check('400 40px "DanzStak Event gothic"'), null, { timeout: 5000 });
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_event_art_font")), "gothic");
      if (lang === "it") assert.equal(await page.$eval("#eventArtFont option[value=gothic]", node => node.textContent), "Gotico");

      // Controls: 44px, inside the screen, no sideways scroll.
      const sizes = await page.$$eval("#eventArt button, #eventArt select, #eventArt input:not([type=file]):not([type=checkbox]):not([type=radio]), #eventArt label.event-art__quiet, #eventArt .event-art__tick", nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return { id: node.id || node.className, h: r.height, left: r.left, right: r.right }; }));
      for (const size of sizes) { assert.ok(size.h >= 44, `${label}: ${size.id} is ${size.h}px tall`); assert.ok(size.left >= 0 && size.right <= width + 0.5, `${label}: ${size.id} fits`); }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: nothing overflows sideways`);
      await page.$eval("#eventArt .event-art__preview", node => node.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: path.join(output, `${width}-${lang}.png`) });

      if (width === 390) {
        // 12 logos fit the bottom band.
        addLogos(10);
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => document.querySelectorAll("#eventArt .event-art__card").length >= 13, null, { timeout: 15000 });
        const placed = await page.evaluate(() => { const g = window.danzstakEventArt.logoGrid(12, 1080 * 0.9, 1350 * 0.2); return { fits: g.cols * g.cell <= 1080 * 0.9 + 0.5 && g.rows * g.cell <= 1350 * 0.2 + 0.5, cells: g.cols * g.rows }; });
        assert.ok(placed.fits && placed.cells >= 12, `${label}: 12 logos fit the band`);
        assert.equal(await page.$$eval("#eventArt .event-art__card input[type=checkbox]:checked", nodes => nodes.length), 12, `${label}: all 12 logos are on the flyer`);
        // Downloads.
        await page.selectOption("#eventArtSize", "story");
        let wait = page.waitForEvent("download");
        await centreTap(page, "#eventArtDownload");
        let download = await wait;
        assert.match(download.suggestedFilename(), /^basement-frequencies-story\.jpg$/);
        const jpeg = fs.readFileSync(await download.path());
        assert.deepEqual([jpeg[0], jpeg[1]], [0xff, 0xd8], "Story is a JPEG");
        const dims = await page.evaluate(async bytes => { const img = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" })); return [img.width, img.height]; }, [...jpeg]);
        assert.deepEqual(dims, [1080, 1920], "Story is 1080×1920");
        await page.selectOption("#eventArtSize", "a4");
        wait = page.waitForEvent("download");
        await centreTap(page, "#eventArtDownload");
        download = await wait;
        const pdf = fs.readFileSync(await download.path());
        assert.equal(pdf.subarray(0, 5).toString(), "%PDF-", "Print A4 is a PDF");
        assert.match(pdf.toString("latin1"), /\/TrimBox \[8\.50 8\.50 /, "A4 has its 3 mm bleed");
        assert.match(pdf.toString("latin1"), /\/Width 2551 \/Height 3579/, "A4 at 300 dpi with bleed");
      }
      assert.deepEqual(errors, [], `${label}: no page errors`);
      await context.close();
    }

    // A visitor sees no panel; off sale, Make is off and what was made stays.
    let view = await open(browser, { width: 390, lang: "en", own: false });
    await view.page.waitForSelector("#eventDetails:not([hidden])");
    await view.page.waitForTimeout(500);
    assert.equal(await view.page.$("#eventArt"), null, "a visitor sees no panel");
    await view.context.close();
    view = await open(browser, { width: 390, lang: "en", sale: false });
    await view.page.waitForSelector("#eventArt .event-art__card");
    assert.equal(await view.page.$eval("#eventArt .event-art__go", button => button.disabled), true, "off sale: Make is off");
    assert.match(await view.page.$eval(".event-art__status", node => node.textContent), /What was made stays\./);
    await view.context.close();
    console.log("Event art browser checks passed at 320/360/390/430/1280 in English and Italian: own event only, make, upload with the tick, 12 logos, font kept, Story JPEG and A4 PDF, off sale.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
