"use strict";
// What a booker reads first (owner 2026-12-02, two EPK templates and an article on what an EPK needs: "make the epks
// simulate these types of EPK, even with ai"): the three big numbers under the name, For fans of, What you're booking with
// its formats, top cities, upcoming dates (past ones gone, soonest first) with Tickets and a calendar file, and Book <act>
// with the team. Public page and builder, 320/360/390/430/1280, centre taps, no sideways scroll; the builder's fields
// round-trip. Serves the repository's own files; nothing reaches the web.
// Run: node browser-checks/epk-booker.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number);
const year = new Date().getFullYear();
const kit = {
  artistName: "Cold Harbour Test", hometown: "Leeds", genres: ["alt-rock"], look: "techno", actType: "band",
  shortPitch: "Loud rooms, big choruses.", shortBio: "A four-piece from Leeds.", bio: "A four-piece from Leeds with two guitars.",
  stats: [{ value: "650+", label: "Average headline draw" }, { value: "14", label: "Sold-out shows in 12 months" }, { value: "1.2M", label: "Streams on the debut album" }],
  fansOf: ["Wolf Alice", "Fontaines D.C."], topCities: ["Leeds", "Glasgow", "Berlin"],
  liveFacts: [{ label: "Set length", text: "60–90 minutes" }, { label: "Rooms", text: "200–1,200 capacity" }],
  formats: [{ name: "Full band", detail: "4-piece · 45–75 min" }, { name: "Acoustic duo", detail: "30–45 min" }],
  upcomingShows: [{ date: `${year + 1}-06-19`, event: "Static Fest", venue: "Main Stage", city: "Bristol", time: "", tickets: "" }, { date: `${year + 1}-03-05`, event: "EU tour", venue: "Noorderzaal", city: "Amsterdam", time: "8:00 PM", tickets: "https://tickets.example.com/a" }, { date: `${year - 1}-01-02`, event: "Old show", venue: "Gone Hall", city: "Nowhere", time: "", tickets: "" }],
  openDates: "Open dates: March across the EU.", replyTime: "48 hours", availableFor: ["Spring tour", "Summer festivals"],
  teamContacts: [{ role: "Agent", name: "Tom Reyes, Northline", email: "tom@example.com" }],
  musicLinks: [{ label: "Bandcamp", url: "https://coldharbourtest.bandcamp.com" }], media: [], publicDetails: { bookingEmail: true, contacts: true }, bookingName: "Tom", bookingEmail: "tom@example.com"
};
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });

async function open(browser, width, url) {
  const ctx = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${baseUrl}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
    if (p.startsWith("/epk/public/")) return route.fulfill(json({ kit, publicId: "abc", published: true }));
    if (p === "/epk") return route.fulfill(json({ kit, publicId: "", published: false }));
    return route.fulfill(json({}));
  });
  await page.goto(`${baseUrl}${url}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".epk-preview .epk-numbers", { timeout: 15000, state: "attached" });
  await page.waitForTimeout(300);
  return { ctx, page, errors };
}
async function centreTap44(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox(); assert.ok(box, label);
  assert.ok(box.height >= 44 && box.width >= 44, `${label}: ${box.width}×${box.height}`);
  const hit = await page.evaluate(([x, y]) => { const node = document.elementFromPoint(x, y); return node?.closest("a")?.className || ""; }, [box.x + box.width / 2, box.y + box.height / 2]);
  assert.ok(hit, `${label}: the centre lands on the link`);
}

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const width of widths) {
      const run = await open(browser, width, "/epk.html?id=abc");
      const { page } = run;
      const order = await page.$$eval(".epk-preview .epk-body > *", nodes => nodes.map(node => node.dataset.epkSection || node.className));
      assert.equal(order[0], "epk-numbers", `${width}: the numbers come first (${order.join(",")})`);
      assert.deepEqual(await page.$$eval(".epk-numbers dd", nodes => nodes.map(node => node.textContent)), ["650+", "14", "1.2M"]);
      assert.equal(await page.locator(".epk-preview .epk-stats").count(), 0, `${width}: the counted strip gives way`);
      // A booker's order (owner 2026-12-03: "make them so bands can get booked on gigs"): the pitch, a Book button, the
      // music, the dates, what you're booking, then About; the booking contact last.
      const about = order.indexOf("about"), booking = order.indexOf("what-youre-booking"), dates = order.indexOf("upcoming-shows"), book = order.indexOf("booking"), listen = order.indexOf("listen"), button = order.indexOf("epk-cta epk-lean-book");
      assert.ok(button === order.indexOf("lead") + 1, `${width}: Book right under the pitch (${order.join(",")})`);
      assert.ok(button < listen && listen < dates && dates < booking && booking === about - 1, `${width}: music, dates, What you're booking, then About (${order.join(",")})`);
      assert.equal(book, order.length - 1, `${width}: the booking contact last (${order.join(",")})`);
      assert.match(await page.locator('[data-epk-section="about"] .epk-fans').innerText(), /Wolf Alice · Fontaines D\.C\./);
      assert.equal(await page.locator(".epk-format").count(), 2);
      assert.match(await page.locator(".epk-cities").innerText(), /Leeds · Glasgow · Berlin/);
      const venues = await page.$$eval(".epk-date-venue", nodes => nodes.map(node => node.textContent));
      assert.deepEqual(venues, ["Noorderzaal", "Main Stage"], `${width}: soonest first, past date gone`);
      await centreTap44(page, page.locator(".epk-date-tickets").first(), `${width} tickets`);
      await centreTap44(page, page.locator(".epk-date-calendar").first(), `${width} calendar`);
      assert.match(await page.locator(".epk-date-calendar").first().getAttribute("href"), /^data:text\/calendar/);
      assert.match(decodeURIComponent(await page.locator(".epk-date-calendar").first().getAttribute("href")), new RegExp(`DTSTART;VALUE=DATE:${year + 1}0305`));
      assert.match(await page.locator('[data-epk-section="booking"] h2').innerText(), /Book Cold Harbour Test/i);
      assert.equal(await page.locator('[data-epk-section="booking"]').count(), 1, `${width}: one booking section`);
      await centreTap44(page, page.locator(".epk-team-email").first(), `${width} team email`);
      // The band reaches the kit's edges on a phone, and nothing scrolls sideways.
      const band = await page.locator(".epk-numbers").boundingBox(), kitBox = await page.locator(".epk-preview").boundingBox();
      if (width < 700) assert.ok(Math.abs(band.x - kitBox.x) <= 1 && Math.abs(band.width - kitBox.width) <= 2, `${width}: band edge to edge (${band.x},${band.width} vs ${kitBox.x},${kitBox.width})`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, `${width}: overflow ${overflow}`);
      if (width === 390) await page.screenshot({ path: "docs/screenshots/epk-booker-390.png", fullPage: true });
      assert.deepEqual(run.errors, []); await run.ctx.close();
    }
    // The artist's own EPK (a PDF and a link elsewhere) shows right after the numbers, 44px buttons.
    for (const width of [320, 390]) {
      kit.ownEpkUrl = "https://coldharbour.example.com/epk"; kit.media = [{ id: "p", key: "k", role: "epk-pdf", name: "EPK.pdf", public: true, contentType: "application/pdf", url: "https://media.example.com/epk.pdf", downloadUrl: "https://media.example.com/epk.pdf?download" }];
      const own = await open(browser, width, "/epk.html?id=abc");
      const order = await own.page.$$eval(".epk-preview .epk-body > *", nodes => nodes.map(node => node.dataset.epkSection || node.className));
      assert.equal(order[1], "full-press-kit", `${width}: own press kit right after the numbers (${order.join(",")})`);
      await centreTap44(own.page, own.page.locator(".epk-own-kit__open"), `${width} open own EPK`);
      assert.equal(await own.page.locator(".epk-own-kit__open").getAttribute("href"), "https://media.example.com/epk.pdf");
      assert.match(await own.page.locator(".epk-own-kit").innerText(), /coldharbour\.example\.com/);
      assert.equal(await own.page.locator('.epk-downloads a[href*="epk.pdf"]').count(), 0, `${width}: not listed twice`);
      const overflow = await own.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(overflow <= 0, `${width}: overflow ${overflow}`);
      assert.deepEqual(own.errors, []); await own.ctx.close();
    }
    delete kit.ownEpkUrl; kit.media = [];
    // The builder: the saved fields come back into the form and go out the same.
    const run = await open(browser, 390, "/epk.html");
    const back = await run.page.evaluate(() => window.danzstakEpkBooker.fromForm());
    for (const field of ["stats", "fansOf", "topCities", "liveFacts", "formats", "openDates", "replyTime", "availableFor", "teamContacts"]) assert.deepEqual(back[field], kit[field], `builder round trip: ${field}`);
    assert.deepEqual(back.upcomingShows.map(show => show.date), kit.upcomingShows.map(show => show.date), "builder round trip: dates");
    assert.equal(await run.page.evaluate(() => window.danzstakEpkBooker.isoDate("5 Mar 2027")), "2027-03-05");
    assert.equal(await run.page.evaluate(() => window.danzstakEpkBooker.isoDate("5 March")), "", "no year, no guess");
    assert.equal(await run.page.locator("#publicContacts").isChecked(), true);
    await run.ctx.close();
    console.log("EPK booker sections: numbers band first and edge to edge, For fans of, What you're booking with formats, top cities, upcoming dates soonest first (past gone) with Tickets and a calendar file, Book <act> with the team; centre taps on 44px targets at 320-1280; the builder's fields round-trip.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
