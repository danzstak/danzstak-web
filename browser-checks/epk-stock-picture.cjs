"use strict";
// No site's stock picture on an EPK (owner 2026-12-06, his About showing SoundCloud's grey cloud: "Needs the preview from
// SoundCloud for the placeholder", "all pages are gonna need the previews"). A public EPK whose About picture and one
// press photo are a stock graphic (one flat colour plus white, like SoundCloud's cloud):
// - with a SoundCloud link: the About picture becomes the act's own SoundCloud picture (GET /epk/preview), with
//   "Picture from SoundCloud" under it (44px, links to the act's page; Italian "Foto da SoundCloud"), at 320/390/430/1280;
// - without one: another press photo takes its place; with none, the words stand alone, full width;
// - the stock press photo leaves the Press photos grid; a real photo stays; nothing wider than the screen;
// - Listen tiles with no jacket show their own SoundCloud, Bandcamp or Mixcloud picture; no "<UNKNOWN>" on a show.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const PHOTO = `${baseUrl}/assets/shop/eroticon/cap.jpg`, SC_PICTURE = "https://i1.sndcdn.com/avatars-000123-abc-t500x500.jpg", SC_TRACK = "https://i1.sndcdn.com/artworks-000999-dog-t500x500.jpg", BC_PICTURE = "https://f4.bcbits.com/img/a123_10.jpg", MC_PICTURE = "https://thumbnailer.mixcloud.com/unsafe/600x600/extaudio/a.jpg";
const kit = ({ soundcloud, otherPhoto }) => ({
  artistName: "Night Shift", hometown: "Oakland", actType: "band", genres: ["techno"], look: "techno", shortPitch: "Oakland techno", shortBio: "Three people, one van, 400 shows since 2014.",
  musicLinks: [{ label: "Night Drive", url: "https://nightshift.bandcamp.com/track/night-drive" }, ...(soundcloud ? [{ label: "Dog of Hades", url: "https://soundcloud.com/nightshift/dog-of-hades" }] : []), { label: "Noonsesh 14", url: "https://www.mixcloud.com/nightshift/noonsesh-14/" }],
  upcomingShows: [{ date: "2099-01-23", event: "Night Shift live", venue: "<UNKNOWN>", city: "<UNKNOWN>" }, { date: "2099-02-01", event: "", venue: "<UNKNOWN>", city: "N/A" }],
  socialLinks: [{ label: "Instagram", url: "https://instagram.com/nightshift" }, ...(soundcloud ? [{ label: "SoundCloud", url: "https://soundcloud.com/nightshift" }] : [])],
  media: [
    { role: "biography", url: `${baseUrl}/stock-cloud.png`, contentType: "image/png", name: "SoundCloud" },
    { role: "press-photo", url: `${baseUrl}/stock-cloud-2.png`, contentType: "image/png", name: "Stock" },
    ...(otherPhoto ? [{ role: "press-photo", url: PHOTO, contentType: "image/jpeg", name: "Live" }] : [])
  ],
  bookingName: "Ana", bookingEmail: "book@nightshift.example", publicDetails: { bookingEmail: true }
});

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  // A stock picture like SoundCloud's: a flat grey-blue ground with a white cloud and wordmark.
  const maker = await browser.newPage();
  const stock = Buffer.from((await maker.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 500; const x = c.getContext("2d"); x.fillStyle = "#b8c0d8"; x.fillRect(0, 0, 500, 500); x.fillStyle = "#fff"; x.beginPath(); x.arc(260, 200, 70, 0, 7); x.arc(340, 230, 45, 0, 7); x.fill(); x.fillRect(120, 200, 260, 75); x.font = "bold 44px sans-serif"; x.fillText("SOUNDCLOUD", 110, 330); return c.toDataURL("image/png"); })).split(",")[1], "base64");
  await maker.close();
  const cases = [
    ...[[320, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]].map(([width, locale]) => ({ width, locale, soundcloud: true, otherPhoto: true, expect: "soundcloud" })),
    { width: 390, locale: "en-US", soundcloud: false, otherPhoto: true, expect: "press-photo" },
    { width: 390, locale: "en-US", soundcloud: false, otherPhoto: false, expect: "words" },
    { width: 390, locale: "en-US", soundcloud: true, otherPhoto: false, scDown: true, expect: "words" },
    { width: 390, locale: "en-US", soundcloud: true, otherPhoto: true, scDown: true, expect: "press-photo", ownArt: true }
  ];
  for (const test of cases) {
    const label = `${test.expect} ${test.width}px ${test.locale}${test.scDown ? " (SoundCloud has no picture)" : ""}`;
    const ctx = await browser.newContext({ viewport: { width: test.width, height: 900 }, serviceWorkers: "block", hasTouch: test.width < 500, isMobile: test.width < 500, locale: test.locale });
    const page = await ctx.newPage(), errors = [], asked = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => { try { sessionStorage.setItem("danzstak-epk-stinger-abc", "1"); } catch { /* no storage */ } });
    await page.route(`${baseUrl}/**`, route => {
      const pathname = decodeURIComponent(new URL(route.request().url()).pathname);
      if (/^\/stock-cloud(-2)?\.png$/.test(pathname)) return route.fulfill({ status: 200, contentType: "image/png", body: stock });
      const file = path.join(root, pathname);
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await page.route(/^https:\/\/(f4\.bcbits\.com|thumbnailer\.mixcloud\.com)\//, route => route.fulfill({ status: 200, contentType: "image/jpeg", body: fs.readFileSync(path.join(root, "assets/shop/eroticon/latch-on.jpg")) }));
    await page.route("https://i1.sndcdn.com/**", route => route.fulfill({ status: 200, contentType: "image/jpeg", body: fs.readFileSync(path.join(root, "assets/shop/eroticon/latch-on.jpg")) }));
    await page.route("https://api.danzstak.com/**", route => {
      const url = route.request().url(), headers = { "access-control-allow-origin": baseUrl };
      if (url.includes("/epk/public/")) return route.fulfill({ json: { kit: kit(test), publicId: "abc" }, headers });
      if (url.includes("/epk/preview")) { const u = new URL(url).searchParams.get("u"); asked.push(u); return route.fulfill({ json: { picture: test.scDown ? null : /mixcloud/.test(u) ? MC_PICTURE : /dog-of-hades/.test(u) ? SC_TRACK : SC_PICTURE }, headers }); }
      if (url.includes("/epk/player")) return route.fulfill({ json: { player: null, picture: test.scDown ? null : BC_PICTURE }, headers });
      return route.fulfill({ status: 401, json: {} });
    });
    try {
      await page.goto(`${baseUrl}/epk.html?id=abc`, { waitUntil: "domcontentloaded" });
      await page.locator(".epk-preview section[data-epk-section='about']").waitFor({ state: "visible", timeout: 15000 });
      if (test.expect === "words") await page.waitForFunction(() => !document.querySelector(".epk-about .epk-bio-photo"), null, { timeout: 8000 });
      else await page.waitForFunction(() => document.querySelector(".epk-bio-photo")?.dataset.stockReplaced, null, { timeout: 8000 });
      const state = await page.evaluate(() => {
        const photo = document.querySelector(".epk-about .epk-bio-photo"), credit = document.querySelector(".epk-picture-credit"), box = credit?.getBoundingClientRect();
        const grid = [...document.querySelectorAll(".epk-photos figure img")].map(image => image.getAttribute("src"));
        const wrap = document.querySelector(".epk-about"), words = wrap?.querySelector("p")?.getBoundingClientRect();
        return { src: photo?.getAttribute("src") || "", replaced: photo?.dataset.stockReplaced || "", credit: credit ? { text: credit.textContent.trim(), href: credit.href, height: box.height, visible: box.width > 0 } : null, grid, wordsWidth: words ? Math.round(words.width) : 0, wrapWidth: wrap ? Math.round(wrap.getBoundingClientRect().width) : 0, overflow: document.documentElement.scrollWidth - innerWidth, photoLoaded: photo ? photo.complete && photo.naturalWidth > 0 : null };
      });
      assert.ok(state.overflow <= 1, `${label}: nothing wider than the screen (${state.overflow}px)`);
      assert.ok(!state.grid.some(src => /stock-cloud/.test(src)), `${label}: the stock press photo left the grid (${state.grid})`);
      if (test.expect === "soundcloud") {
        assert.equal(state.src, SC_PICTURE, `${label}: the About picture is the act's own SoundCloud picture`);
        assert.ok(asked.includes("https://soundcloud.com/nightshift"), `${label}: asked for the act's SoundCloud page`);
        assert.ok(state.credit?.visible, `${label}: says where the picture came from`);
        assert.equal(state.credit.text, test.locale === "it-IT" ? "Foto da SoundCloud" : "Picture from SoundCloud", `${label}: in the member's language`);
        assert.equal(state.credit.href, "https://soundcloud.com/nightshift", `${label}: the credit opens the act's SoundCloud`);
        assert.ok(state.credit.height >= 44, `${label}: the credit is 44px (${state.credit.height})`);
        await page.waitForFunction(() => { const p = document.querySelector(".epk-bio-photo"); return p.complete && p.naturalWidth > 0; }, null, { timeout: 5000 });
        assert.ok(state.grid.includes(PHOTO), `${label}: the real press photo stays`);
        // Listen tiles with no jacket get their own art from SoundCloud, Bandcamp and Mixcloud (owner: "images missing").
        await page.waitForFunction(() => document.querySelectorAll('section[data-epk-section="listen"] .epk-media-jacket').length >= 3, null, { timeout: 8000 });
        const tiles = await page.evaluate(() => [...document.querySelectorAll('section[data-epk-section="listen"] .epk-media-card')].map(card => { const art = card.querySelector(".epk-media-jacket"), box = art?.getBoundingClientRect(); return [card.querySelector("h3")?.textContent, art?.getAttribute("src") || "", box ? Math.round(box.width) : 0, card.getBoundingClientRect().width]; }));
        for (const [name, src] of [["Night Drive", BC_PICTURE], ["Dog of Hades", SC_TRACK], ["Noonsesh 14", MC_PICTURE]]) { const tile = tiles.find(row => row[0] === name); assert.equal(tile?.[1], src, `${label}: ${name} shows its own picture (${JSON.stringify(tiles)})`); assert.ok(tile[2] >= tile[3] - 4, `${label}: ${name}'s picture fills its tile`); }
      } else if (test.expect === "press-photo") {
        assert.equal(state.src, PHOTO, `${label}: another press photo takes the stock picture's place`);
        assert.equal(state.credit, null, `${label}: no SoundCloud credit`);
        if (test.ownArt) {
          // The sites have only stock pictures (owner: "still not all images"): a bare tile takes the act's own photo, once.
          await page.waitForFunction(() => document.querySelector('section[data-epk-section="listen"] .epk-media-jacket'), null, { timeout: 8000 });
          const srcs = await page.evaluate(() => [...document.querySelectorAll('section[data-epk-section="listen"] .epk-media-jacket')].map(image => image.getAttribute("src")));
          assert.deepEqual(srcs, [PHOTO], `${label}: one bare tile wears the act's own press photo, no picture twice (${srcs})`);
        }
      } else {
        assert.equal(state.src, "", `${label}: no picture rather than a stock one`);
        assert.ok(state.wordsWidth >= state.wrapWidth - 2, `${label}: the words take the full width (${state.wordsWidth}/${state.wrapWidth})`);
      }
      // No stand-in ("<UNKNOWN>", "N/A") is printed on a show; a show with nothing left but its date is left out.
      const showText = await page.evaluate(() => document.querySelector('section[data-epk-section="upcoming-shows"]')?.innerText || "");
      assert.doesNotMatch(showText, /unknown|N\/A/i, `${label}: no stand-in on a show`);
      assert.equal(await page.locator(".epk-date").count(), 1, `${label}: the show with only a date is left out`);
      assert.deepEqual(errors, [], `${label}: no page errors`);
      if ([390, 1280].includes(test.width) && test.expect === "soundcloud") await page.locator(".epk-preview section[data-epk-section='about']").screenshot({ path: path.join(process.env.TMPDIR || "/tmp", `epk-stock-picture-${test.width}.png`) });
      console.log(`ok ${label}`);
    } catch (error) { failures.push(error.message); console.error(`FAIL ${label}: ${error.message}`); }
    await ctx.close();
  }
  await browser.close();
  if (failures.length) { console.error(`epk-stock-picture: ${failures.length} failure(s)`); process.exit(1); }
  console.log("epk-stock-picture: all checks passed");
})();
