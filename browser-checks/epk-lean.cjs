"use strict";
// A lean EPK made to get booked (owner 2026-12-03: "Don't make the epks so bulky and make them so bands can get booked on
// gigs"). A full EPK at 320/390/430/1280, English and Italian:
// - well under its old length (7,287px at 390 before), the three numbers on one row;
// - a Book button (44px+, mailto with a subject) right under the pitch; once it scrolls away a Book bar stays at the
//   bottom, and goes when the booking contact is on screen;
// - music, live video and shows before About; long lists show their best few with "Show all N" (centre tap opens all);
// - the venue's tech and riders in one closed "Tech and riders" section; paper prints everything open.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const N = (make, n) => Array.from({ length: n }, (_, i) => make(i));
const kit = {
  artistName: "Night Shift", hometown: "Oakland", actType: "band", genres: ["punk", "hardcore"], shortPitch: "Oakland punk: loud, fast and always on time", shortBio: "Three people, one van, 400 shows since 2014.", bio: "Long bio. ".repeat(80),
  lineup: ["Ana - guitar", "Bo - bass", "Cy - drums"], releases: N(i => `Record ${i}, LP, ${2010 + i}, Label`, 12), notableShows: N(i => `Club ${i}, City - ${2015 + i}`, 15), achievements: N(i => `Highlight ${i}`, 6),
  musicLinks: [
    { label: "Night Drive", url: "https://nightshift.bandcamp.com/track/night-drive" },
    { label: "Latch On", url: "https://nightshift.bandcamp.com/track/latch-on" }, // same site
    { label: "Night Drive (Radio Edit)", url: "https://soundcloud.com/nightshift/night-drive-radio-edit" }, // same song
    { label: "Latch On", url: "https://soundcloud.com/nightshift/latch-on" },
    { label: "Ghost Signal", url: "https://open.spotify.com/track/1" },
    { label: "Night Shift - Night Drive (Original Mix)", url: "https://www.beatport.com/track/night-drive/1" }, // same song
    { label: "Live at Kilowatt", url: "https://www.mixcloud.com/nightshift/live-at-kilowatt/" },
    { label: "Ultraviolet", url: "https://www.deezer.com/track/2" },
    { label: "Static Bloom", url: "https://tidal.com/browse/track/3" },
    { label: "Afterglow", url: "https://music.apple.com/us/album/afterglow/4" } // a 7th
  ], videoLinks: [
    { label: "Live 0", url: "https://www.youtube.com/watch?v=abc0" },
    { label: "Live 0 again", url: "https://youtu.be/abc0" }, // the same video
    { label: "Live 1", url: "https://www.youtube.com/watch?v=abc1" }, // same site
    { label: "Live at Panorama", url: "https://vimeo.com/123" },
    { label: "Live 2", url: "https://www.youtube.com/watch?v=abc2" }
  ], socialLinks: [{ label: "Instagram", url: "https://instagram.com/x" }],
  pressQuotes: N(i => ({ quote: `Quote number ${i} is very good.`, source: `Mag ${i}` }), 6), stageRequirements: "Backline: full kit.", techRequirements: "3 vocal mics. ".repeat(20), hospitalityRequirements: "Water. ".repeat(20),
  bookingName: "Ana", bookingEmail: "book@nightshift.example", bookingPhone: "+1 510 555 0100", website: "https://nightshift.example",
  stats: [{ value: "400+", label: "shows" }, { value: "12", label: "countries" }, { value: "2.5M", label: "streams" }], fansOf: ["Bikini Kill", "Fugazi"],
  upcomingShows: [{ date: "2027-03-05", event: "", venue: "Bimbo's 365", city: "SF", time: "", tickets: "" }],
  publicDetails: { bookingEmail: true, bookingPhone: true, technical: true, hospitality: true }
};

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const [width, locale] of [[320, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
      const label = `${width}px ${locale}`;
      const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500, locale });
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${baseUrl}/**`, route => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      // The video sites answer here as they would for real videos (no live network in a check): YouTube's and Vimeo's pictures
      // and Vimeo's title lookup. Without this a runner that can't reach Vimeo drops the Vimeo video as removed.
      const still = fs.readFileSync(path.join(root, "assets/danzstak-how-it-works-card.jpg"));
      await page.route(/^https:\/\/(i\.ytimg\.com|i\.vimeocdn\.com)\//, route => route.fulfill({ status: 200, contentType: "image/jpeg", body: still }));
      await page.route("https://vimeo.com/api/oembed.json**", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ title: "Live at Panorama", thumbnail_url: "https://i.vimeocdn.com/video/123-d_640" }) }));
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit, publicId: "abc" }, headers: { "access-control-allow-origin": baseUrl } }) : route.fulfill({ status: 401, json: {} }));
      try {
        await page.goto(`${baseUrl}/epk.html?id=abc`, { waitUntil: "domcontentloaded" });
        const book = page.locator(".epk-lean-book");
        await book.waitFor({ state: "visible", timeout: 15000 });
        assert.ok(await page.locator("#epkQuick").isHidden(), `${label}: visitors never see the builder's four boxes`);
        const height = await page.evaluate(() => Math.round(document.querySelector(".epk-preview").getBoundingClientRect().height));
        if (width < 500) assert.ok(height < 5400, `${label}: the EPK is ${height}px tall (7,287 before; the short "More music" lines under Listen add about 100px)`);
        const tops = await page.$$eval(".epk-numbers > div", cells => cells.map(cell => Math.round(cell.getBoundingClientRect().top)));
        assert.ok(tops.length === 3 && new Set(tops).size === 1, `${label}: the numbers on one row (${tops})`);
        const order = await page.$$eval(".epk-preview .epk-body > *", nodes => nodes.map(node => node.dataset.epkSection || node.className));
        assert.equal(order.indexOf("epk-cta epk-lean-book"), order.indexOf("lead") + 1, `${label}: Book right under the pitch`);
        assert.ok(order.indexOf("listen") < order.indexOf("about") && order.indexOf("watch") < order.indexOf("about") && order.indexOf("notable-shows") < order.indexOf("about"), `${label}: music, video and shows before About (${order})`);
        assert.equal(order.at(-1), "booking", `${label}: the contact last`);
        const box = await book.boundingBox(); assert.ok(box.height >= 44, `${label}: Book is ${box.height}px`);
        const href = await book.getAttribute("href");
        assert.match(href, /^mailto:book@nightshift\.example\?subject=/); assert.match(await book.innerText(), locale === "it-IT" ? /Prenota Night Shift/ : /Book Night Shift/);
        // Short lists.
        // Owner 2026-12-03: "No more than 6 links to tracks and they should all be from different platforms and different songs".
        const tracks = await page.locator('[data-epk-section="listen"] .epk-media-card').evaluateAll(cards => cards.map(card => ({ site: card.dataset.provider, song: card.querySelector("h3")?.textContent.trim() })));
        assert.deepEqual(tracks.map(track => track.song), ["Night Drive", "Latch On", "Ghost Signal", "Live at Kilowatt", "Ultraviolet", "Static Bloom"], `${label}: six tracks, one per site and song (${JSON.stringify(tracks)})`);
        assert.equal(new Set(tracks.map(track => track.site)).size, 6, `${label}: six different sites`);
        assert.equal(await page.locator('[data-epk-section="listen"] .epk-lean-more').count(), 0, `${label}: no Show all on Listen`);
        // Two videos, never the same one twice, each on a different site (owner: "two for video", "No duplicates").
        const videos = await page.locator('[data-epk-section="watch"] .epk-media-card').evaluateAll(cards => cards.map(card => card.querySelector("h3")?.textContent.trim()));
        assert.deepEqual(videos, ["Live 0", "Live at Panorama"], `${label}: two videos, one per site (${videos})`);
        assert.equal(await page.locator('[data-epk-section="watch"] .epk-lean-more').count(), 0, `${label}: no Show all on Watch`);
        assert.equal(await page.locator('[data-epk-section="notable-shows"] li:visible').count(), 6, `${label}: six shows first`);
        const more = page.locator('[data-epk-section="notable-shows"] .epk-lean-more');
        assert.match(await more.innerText(), locale === "it-IT" ? /Mostra tutti \(15\)/ : /Show all 15/);
        await more.scrollIntoViewIfNeeded(); const moreBox = await more.boundingBox(); assert.ok(moreBox.height >= 44, `${label}: Show all is 44px`);
        if (width < 500) await page.touchscreen.tap(moreBox.x + moreBox.width / 2, moreBox.y + moreBox.height / 2); else await page.mouse.click(moreBox.x + moreBox.width / 2, moreBox.y + moreBox.height / 2);
        assert.equal(await page.locator('[data-epk-section="notable-shows"] li:visible').count(), 15, `${label}: Show all opens all`);
        // Tech and riders folded.
        const fold = page.locator("details.epk-venue");
        assert.equal(await fold.evaluate(node => node.open), false, `${label}: tech and riders closed`);
        assert.equal(await page.locator('details.epk-venue [data-epk-section="technical"]').count(), 1);
        assert.equal(await page.locator('details.epk-venue [data-epk-section="hospitality"]').count(), 1);
        if (locale === "it-IT") assert.match(await fold.locator("summary").innerText(), /Tecnica e rider/);
        // The Book bar: shown once Book has scrolled away, gone at the booking contact.
        const bar = page.locator(".epk-lean-bar");
        await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
        assert.equal(await bar.isVisible(), false, `${label}: no bar while Book is on screen`);
        await page.evaluate(() => scrollTo(0, document.querySelector(".epk-lean-book").getBoundingClientRect().bottom + scrollY + 120)); // Book just gone
        // On a computer the booking card stays pinned beside the page, so it is always on screen and no bar is needed.
        const contactShown = await page.evaluate(() => { const r = document.querySelector('[data-epk-section="booking"]').getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
        if (width > 500) assert.ok(contactShown, `${label}: the booking card stays on screen`);
        else {
          await bar.waitFor({ state: "visible", timeout: 3000 });
          const barLink = await bar.locator(".epk-cta").boundingBox(); assert.ok(barLink.height >= 44 && barLink.y + barLink.height <= 844.5, `${label}: the bar is on screen`);
          assert.equal(await bar.locator(".epk-cta").getAttribute("href"), href);
        }
        await page.evaluate(() => document.querySelector('[data-epk-section="booking"]').scrollIntoView({ block: "center" }));
        await bar.waitFor({ state: "hidden", timeout: 3000 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: no sideways scroll`);
        // Paper: everything open.
        await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
        assert.equal(await page.locator("[data-lean-hidden]").count(), 0, `${label}: paper shows every item`);
        assert.equal(await fold.evaluate(node => node.open), true, `${label}: paper opens tech and riders`);
        await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
        assert.equal(await fold.evaluate(node => node.open), false, `${label}: folds back after printing`);
        assert.deepEqual(errors, [], `${label}: page errors`);
        console.log(`ok ${label} (${height}px)`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); }
      await ctx.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("epk-lean: all checks passed");
})();
