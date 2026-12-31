"use strict";
// The Tour Manager's calendar (owner 31 Dec 2026: "The calendar needs to be editable and it looks funky. You can do better"):
// the month shows the clubs' nights and the band's own shows; a tap changes a night, takes one off, deletes or adds a show;
// a save the server refuses is put back; nothing is sent to a club; no overflow, touch-sized at every width.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const baseUrl = String(process.argv[2] || process.env.DANZSTAK_LOCAL_URL || process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8016").replace(/\/$/, "");
const year = new Date().getFullYear() + 1, day = n => `${year}-03-${String(n).padStart(2, "0")}`;
const club = (key, name, status, date, extra = {}) => ({ name, venueKey: key, address: "Torino, Italy", emails: ["club@danzstak.invalid"], booking: { status, showDate: date, feeCurrency: "EUR", ...extra } });

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const [width, language] of [[320, "it"], [360, "fr"], [390, "en"], [430, "es"], [1280, "en"]]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" });
      await context.addInitScript(code => localStorage.setItem("danzstak_language", code), language);
      const page = await context.newPage(), errors = [], posts = [], paths = []; let refuse = false, revision = 0;
      let venues = [club("k1", "Confirmed Club", "Confirmed", day(15), { confirmationEvidence: "They wrote yes." }), club("k2", "Milk", "Not contacted", day(18)), club("k3", "Offer Room", "Date proposed", day(26))], ownShows = [{ id: "own_aaaaaaaaaaaa", date: day(15), venue: "Back Bar", state: "Confirmed", source: "outside" }];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), { pathname } = new URL(request.url()), answer = (body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
        if (request.method() === "POST") paths.push(pathname);
        if (pathname === "/auth/session") return answer({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "artist@danzstak.invalid" } });
        if (pathname === "/tour-manager/credits") return answer({ bookingEmailCredits: 3, activity: [] });
        if (pathname !== "/booking-pipeline") return answer({});
        if (request.method() === "GET") return answer({ venues, ownShows, artist: { name: "Test Artist" }, tour: { currency: "EUR" }, estimate: {}, revision: "rev-0", epks: [], epk: { ready: true, published: true } });
        const body = JSON.parse(request.postData() || "{}"); posts.push(body);
        if (refuse) return answer({ error: "Another device saved changes." }, 409);
        assert.equal(body.revision, `rev-${revision}`, `${width}px sends the newest revision`); revision += 1;
        if (body.action === "own_show") { if (body.op === "delete") ownShows = ownShows.filter(show => show.id !== body.id); if (body.op === "add") ownShows = [...ownShows, { ...body.show, id: "own_bbbbbbbbbbbb", source: "outside" }]; return answer({ ownShows, revision: `rev-${revision}` }); }
        venues = body.venues; return answer({ revision: `rev-${revision}`, estimate: {}, statuses: {} });
      });
      await page.goto(`${baseUrl}/booking-selections.html`, { waitUntil: "load" });
      const rows = page.locator(".tour-cal-row"), sheet = page.locator(".tour-cal-sheet.is-open"), row = name => rows.filter({ hasText: name });
      await row("Milk").waitFor({ timeout: 20000 });
      assert.deepEqual(await rows.locator("strong").allTextContents(), ["Back Bar", "Confirmed Club", "Milk", "Offer Room"], `${width}px opens on the month of the next show`);
      assert.equal(await page.locator(".tour-cal-day").count(), 31); assert.equal(await page.locator(".tour-cal-row em").count(), 2, `${width}px two shows on one date`);
      const small = await page.evaluate(() => [...document.querySelectorAll(".tour-cal button")].map(button => button.getBoundingClientRect()).filter(box => box.height < 44 || box.width < 36).length);
      assert.equal(small, 0, `${width}px touch size`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px overflow`);
      if (language !== "en") assert.doesNotMatch(await page.locator(".tour-cal").innerText(), /Not contacted|Add a show|Booked outside|Two shows/, `${width}px ${language}`);
      // Move a club's night; a refused save is put back.
      const move = async to => { await row("Milk").click(); await sheet.waitFor(); await sheet.locator('input[type="date"]').fill(to); const box = await sheet.locator(".gig-calendar-save").boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${width}px Save`); await sheet.locator(".gig-calendar-save").click(); };
      refuse = true; await move(day(23)); await page.locator(`.tour-cal-row[data-day="${day(18)}"]`).waitFor({ state: "attached" }); await page.waitForFunction(() => !document.querySelector(".tour-cal-sheet .gig-calendar-save")?.disabled);
      assert.equal(await page.locator(`.tour-cal-row[data-day="${day(23)}"]`).count(), 0, `${width}px a refused save isn't shown`); refuse = false;
      await sheet.locator(".ds-sheet__close").click(); await page.locator(".tour-cal-sheet").waitFor({ state: "detached" });
      await move(day(23)); await page.locator(".tour-cal-sheet").waitFor({ state: "detached" }); await page.locator(`.tour-cal-row[data-day="${day(23)}"]`).waitFor(); assert.equal(venues.find(venue => venue.venueKey === "k2").booking.showDate, day(23));
      // Take a confirmed gig off: asked first, then declined and gone. Delete the band's own show.
      for (const name of ["Confirmed Club", "Back Bar"]) { await row(name).click(); await sheet.locator(".tour-cal-off").click(); const ask = page.locator("dialog[open]"); await ask.waitFor(); await ask.locator("button").last().click(); await page.locator(".tour-cal-sheet").waitFor({ state: "detached" }); await row(name).waitFor({ state: "detached" }); }
      assert.equal(venues.find(venue => venue.venueKey === "k1").booking.status, "Declined"); assert.equal(ownShows.length, 0);
      // A tap on an empty night adds a show on it.
      await page.locator(".tour-cal-day").nth(9).click(); await sheet.waitFor(); assert.equal(await sheet.locator('input[name="date"]').inputValue(), day(10)); await sheet.locator('input[name="venue"]').fill("New Bar"); await sheet.locator(".gig-calendar-save").click(); await row("New Bar").waitFor();
      await page.locator('[data-go="next"]').click(); await page.locator(".tour-cal .tour-cal-note").waitFor(); assert.equal(await page.locator(".tour-cal-day").count(), 30); assert.equal(await page.evaluate(() => document.activeElement?.dataset.go), "next");
      assert.ok(paths.every(path => !/outreach|send|reply/.test(path)), `${width}px a calendar change wrote to a club: ${paths}`);
      assert.deepEqual(errors, [], `${width}px`); await context.close();
    }
    console.log("Tour calendar browser checks passed at 320, 360, 390, 430 and 1280px.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
