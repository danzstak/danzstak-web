"use strict";
// Gig calendar in Music HQ (OWN-SHOWS; owner 21 Dec 2026: "make the calendar so that when band s get a gig they can see
// it on the calendar they should be able to put thier own dates on there as well", "this should go in the hq").
// 320-430px phones plus a wide screen: a confirmed DanzStak gig and an offer show by themselves, Add a show saves the
// band's own date (centre taps on every control), it shows as booked outside DanzStak, edit and delete work, no overflow.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const baseUrl = String(process.argv[2] || process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8016").replace(/\/$/, "");
const widths = [320, 360, 375, 390, 414, 430, 1024];
const year = new Date().getFullYear() + 1, day = n => `${year}-05-${String(n).padStart(2, "0")}`;

function workspace(ownShows) {
  return {
    venues: [
      { venueKey: "venue_confirmed_1", name: "Confirmed Club", address: "Tacoma, WA", booking: { status: "Confirmed", showDate: day(10), performanceFee: 300, feeCurrency: "USD" } },
      { venueKey: "venue_offer_1", name: "Offer Room", address: "Portland, OR", booking: { status: "Date proposed", showDate: day(12) } },
      { venueKey: "venue_pitch_1", name: "Pitched Only", booking: { status: "Email sent", showDate: day(14) } }
    ],
    ownShows, artist: { name: "Test Artist" }, tour: { currency: "USD" }, estimate: {}, revision: `rev-${ownShows.length}`
  };
}
function fixture(pathname, state) {
  if (pathname === "/auth/session") return { authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "artist@danzstak.invalid" } };
  if (pathname === "/profiles") return { profile: { memberId: "11111111-1111-4111-8111-111111111111", name: "Test Artist", username: "testartist" } };
  if (pathname === "/epk") return { kit: { artistName: "Test Artist" }, published: true };
  if (pathname === "/tour-manager/outreach") return { messages: [], replies: [] };
  if (pathname === "/booking-pipeline") return workspace(state.ownShows);
  if (pathname === "/tour-manager/credits") return { bookingEmailCredits: 3, activity: [] };
  if (pathname === "/friends") return { friends: [], incoming: [], outgoing: [] };
  if (pathname === "/notifications" || pathname === "/engagement-notifications") return { notifications: [] };
  if (pathname === "/stories") return { stories: [], reels: [] };
  return {};
}
async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `${label} is not touch sized: ${JSON.stringify(box)}`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const hit = await page.evaluate(([px, py]) => { const el = document.elementFromPoint(px, py); return el ? (el.closest("button, a, input, select, textarea")?.outerHTML || el.outerHTML).slice(0, 120) : ""; }, [x, y]);
  assert.ok(hit === (await locator.evaluate(el => el.outerHTML.slice(0, 120))), `${label}: the centre of the control is covered by ${hit}`);
  await page.mouse.click(x, y);
}

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" });
      const page = await context.newPage(), errors = [], state = { ownShows: [] }, posts = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), url = new URL(request.url());
        if (url.pathname === "/booking-pipeline" && request.method() === "POST") {
          const body = JSON.parse(request.postData() || "{}"); posts.push(body);
          if (body.action === "own_show" && body.op === "add") state.ownShows = [...state.ownShows, { ...body.show, id: "own_aaaaaaaaaaaa", source: "outside" }];
          if (body.action === "own_show" && body.op === "update") state.ownShows = state.ownShows.map(show => show.id === body.id ? { ...body.show, id: body.id, source: "outside" } : show);
          if (body.action === "own_show" && body.op === "delete") state.ownShows = state.ownShows.filter(show => show.id !== body.id);
          return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ownShows: state.ownShows, revision: `rev-${posts.length}` }) });
        }
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fixture(url.pathname, state)) });
      });
      await page.goto(`${baseUrl}/feed.html?view=hq`, { waitUntil: "load" });
      const rows = page.locator(".gig-calendar-row");
      await rows.first().waitFor({ state: "visible", timeout: 15000 });
      // A confirmed gig and an offer show by themselves; a pitch with no offer does not.
      assert.deepEqual(await rows.locator(".gig-calendar-venue").allTextContents(), ["Confirmed Club", "Offer Room"], `${width}px calendar rows`);
      assert.deepEqual(await rows.locator(".gig-calendar-state").allTextContents(), ["Confirmed", "Offer"], `${width}px states`);
      assert.equal(await page.locator(".artist-hq-tile").first().locator(".artist-hq-metric").textContent(), "1", `${width}px Next gigs`);
      // Add a show: the band's own date, a clash with the confirmed gig on purpose.
      await centreTap(page, page.locator(".gig-calendar-add"), `${width}px Add a show`);
      const form = page.locator(".gig-calendar-form");
      await form.waitFor({ state: "visible" });
      await form.locator('input[name="date"]').fill(day(10));
      await centreTap(page, form.locator('input[name="venue"]'), `${width}px venue field`);
      await page.keyboard.type("Back Bar");
      await form.locator('select[name="state"]').selectOption("Hold");
      await form.locator('input[name="ticketUrl"]').fill("https://tickets.example/backbar");
      await centreTap(page, form.locator(".gig-calendar-save"), `${width}px Save show`);
      await page.locator(".gig-calendar-row .gig-calendar-outside").waitFor({ state: "visible" });
      assert.equal(posts.at(-1).action, "own_show"); assert.equal(posts.at(-1).op, "add"); assert.equal(posts.at(-1).revision, "rev-0", `${width}px sends the loaded revision`);
      assert.deepEqual({ date: posts.at(-1).show.date, venue: posts.at(-1).show.venue, state: posts.at(-1).show.state }, { date: day(10), venue: "Back Bar", state: "Hold" });
      const own = page.locator(".gig-calendar-row", { has: page.locator(".gig-calendar-outside") });
      assert.match(await own.textContent(), /Back Bar.*Hold.*Booked outside DanzStak.*Two shows on this date/, `${width}px own show row`);
      // Edit, then delete.
      await centreTap(page, own.locator(".gig-calendar-edit"), `${width}px Edit`);
      await form.locator('select[name="state"]').selectOption("Confirmed");
      await centreTap(page, form.locator(".gig-calendar-save"), `${width}px Save show (edit)`);
      await page.waitForFunction(() => [...document.querySelectorAll(".gig-calendar-row")].some(row => row.textContent.includes("Back Bar") && row.classList.contains("is-confirmed")));
      assert.equal(posts.at(-1).op, "update"); assert.equal(posts.at(-1).id, "own_aaaaaaaaaaaa");
      assert.equal(await page.locator(".artist-hq-tile").first().locator(".artist-hq-metric").textContent(), "2", `${width}px Next gigs counts the band's own confirmed show`);
      const layout = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth, ics: document.querySelector(".gig-calendar-ics")?.getAttribute("download") || "" }));
      assert.ok(layout.scrollWidth <= width && layout.bodyWidth <= width, `${width}px calendar overflow: ${JSON.stringify(layout)}`);
      assert.equal(layout.ics, "danzstak-gigs.ics", `${width}px Add to calendar file`);
      await centreTap(page, page.locator(".gig-calendar-row", { has: page.locator(".gig-calendar-outside") }).locator(".gig-calendar-delete"), `${width}px Delete`);
      const confirm = page.getByRole("button", { name: "Delete", exact: true }).last();
      if (await page.locator(".ds-confirm, [role=alertdialog], dialog[open]").count()) await confirm.click();
      await page.waitForFunction(() => !document.querySelector(".gig-calendar-outside"));
      assert.equal(posts.at(-1).op, "delete");
      // "I don't see a calendar" (owner 21 Dec): the calendar tab opens Events, whose first line opens this calendar.
      await page.goto(`${baseUrl}/feed.html?view=events`, { waitUntil: "load" });
      const myCalendar = page.locator(".events-my-calendar");
      await myCalendar.waitFor({ state: "visible", timeout: 15000 });
      await centreTap(page, myCalendar, `${width}px My calendar`);
      await page.locator("#hq-calendar .gig-calendar-row").first().waitFor({ state: "visible", timeout: 15000 });
      const calendarTop = await page.locator("#hq-calendar").evaluate(element => element.getBoundingClientRect().top);
      assert.ok(calendarTop >= -2 && calendarTop < 844, `${width}px My calendar did not open on the calendar (top ${calendarTop})`);
      // "when i add it as confirmed it should make a date on the calendar" (owner 31 Dec): SYNC's link opens on that very gig, below ten others, and it isn't called booked outside.
      state.ownShows = [...Array.from({ length: 10 }, (_, n) => ({ id: `own_00000000000${n}`, date: day(14 + n), venue: `Room ${n}`, state: "Confirmed", source: "outside" })), { id: "own_bbbbbbbbbbbb", date: day(28), venue: "Mail Club", state: "Confirmed", source: "danzstak" }];
      await page.goto(`${baseUrl}/feed.html?view=hq&gig=${day(28)}#hq-calendar`, { waitUntil: "load" });
      const asked = page.locator("#hq-gig"); await asked.waitFor({ state: "visible", timeout: 15000 }); await page.waitForTimeout(400);
      assert.match(await asked.textContent(), /Mail Club/); assert.doesNotMatch(await asked.textContent(), /outside/); assert.equal(await page.locator(".gig-calendar-outside").count(), 10);
      const seen = await asked.boundingBox(); assert.ok(seen.y >= 0 && seen.y + seen.height <= 844, `${width}px the gig is on the screen: ${JSON.stringify(seen)}`);
      assert.equal(errors.length, 0, `${width}px browser errors: ${errors.join(" | ")}`);
      await context.close();
    }
    console.log(`Gig calendar browser checks passed at ${widths.length} widths.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
