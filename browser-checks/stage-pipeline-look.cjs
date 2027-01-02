"use strict";
// The Stage → Pipeline on the shared look (owner 21 Dec 2026: "you can do better with this page. It looks different
// than the rest of the site"). 320-430px phones: kit canvas and hairline sections, one booking-email count, a labelled Refresh, no
// stray EPK line when the EPK is published, centre taps on Refresh and Buy credits, no overflow.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const baseUrl = String(process.argv[2] || process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const widths = [320, 360, 375, 390, 414, 430];
const venue = (key, name, booking, extra = {}) => ({ categories:["live music"], websites:["https://example.com/room"], venueKey:key, name, address:`${name} St, Sacramento, CA`, booking:{ feeCurrency:"USD", ...booking }, ...extra });
const workspace = { venues:[venue("aaaaaaaaaaaaaaaaaaaa", "Found Room", { status:"Not contacted" }), venue("bbbbbbbbbbbbbbbbbbbb", "Pitched Hall", { status:"Email sent", pipeline:{ stage:"pitched", pitchedAt:"2026-12-01T10:00:00.000Z" } }, { emails:["booking@example.com"] })],
  artist:{ name:"Look Test", genre:"Rock", hometown:"Sacramento, CA", epk:"https://danzstak.com/epk.html?id=look-test" }, tour:{ currency:"USD", people:3 }, revision:"rev-1", estimate:{}, epk:{ ready:true, published:true, done:6, total:6, missing:[] }, stats:{ sent:6, delivered:6, bounced:0, opened:3, replied:1, booked:0, replyRate:17, bookedRate:0 }, ownShows:[] };
async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `${label} is not touch sized: ${JSON.stringify(box)}`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((element, [px, py]) => element.contains(document.elementFromPoint(px, py)), [x, y]), `${label}: its centre is covered`);
  await page.mouse.click(x, y);
}
(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless:true } : { channel:process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless:true });
  try {
    for (const width of widths) {
      const context = await browser.newContext({ viewport:{ width, height:844 }, serviceWorkers:"block" });
      const page = await context.newPage(), errors = [], gets = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()); let body = {};
        if (route.request().method() === "GET") gets.push(url.pathname + url.search);
        if (url.pathname === "/auth/session") body = { authenticated:true, user:{ sub:"11111111-1111-4111-8111-111111111111" } };
        else if (url.pathname === "/booking-pipeline") body = workspace;
        else if (url.pathname === "/tour-manager/credits") body = { bookingEmailCredits:8, purchasedCredits:6, sentEmails:6, reservedCredits:0, activity:[] };
        else if (url.pathname === "/tour-manager/outreach") body = { messages:[], replies:[] };
        else if (url.pathname === "/epk") body = { kit:{ artistName:"Look Test", genres:["Rock"], hometown:"Sacramento, CA" }, published:true, publicId:"look-test" };
        else if (url.pathname === "/tour-manager/contact-unlocks") body = { venueKeys:[] };
        route.fulfill({ status:200, contentType:"application/json", body:JSON.stringify(body) });
      });
      await page.goto(`${baseUrl}/booking-selections.html`, { waitUntil:"load" });
      await page.locator(".venue-card").first().waitFor({ state:"visible", timeout:15000 });
      await page.waitForFunction(() => document.getElementById("bookingCreditBalance")?.textContent === "8");
      const state = await page.evaluate(() => {
        const style = element => getComputedStyle(element);
        const panel = document.querySelector(".credit-panel");
        return {
          scrollWidth:document.documentElement.scrollWidth, bodyWidth:document.body.scrollWidth,
          canvas:style(document.body).backgroundColor, motif:style(document.body).backgroundImage.includes("url("),
          font:style(document.querySelector("main h1")).fontFamily, h1:style(document.querySelector("main h1")).fontSize,
          card:{ left:style(panel).borderLeftWidth, top:style(panel).borderTopWidth, radius:style(panel).borderRadius },
          countsShown:[...panel.querySelectorAll("#bookingCreditBalance, .buy-credits__count")].filter(element => element.getClientRects().length).length,
          refresh:document.getElementById("loadBookingAccount").textContent.trim(),
          status:document.getElementById("bookingAccountStatus").textContent
        };
      });
      assert.ok(state.scrollWidth <= width && state.bodyWidth <= width, `${width}px overflow: ${JSON.stringify(state)}`);
      assert.equal(state.canvas, "rgb(244, 244, 242)", `${width}px kit canvas`);
      assert.equal(state.motif, false, `${width}px no motif behind the page`);
      assert.match(state.font, /^Archivo/, `${width}px kit type`); assert.ok(parseFloat(state.h1) >= 34, `${width}px the poster headline of the venue map's backstage panel (owner 31 Dec: "The site needs fluidity"): ${state.h1}`);
      assert.deepEqual(state.card, { left:"0px", top:"1px", radius:"0px" }, `${width}px sections keep 15-D's hairlines, no boxes`);
      assert.equal(state.countsShown, 1, `${width}px one booking-email count`);
      assert.equal(state.refresh, "Refresh", `${width}px Refresh keeps its word`);
      assert.doesNotMatch(state.status, /Publish your EPK|Finding your published EPK/, `${width}px stray EPK line with a published EPK`);
      // Refresh still reloads the workspace; Buy credits still opens the sheet.
      const before = gets.filter(item => item === "/booking-pipeline").length;
      await centreTap(page, page.locator("#loadBookingAccount"), `${width}px Refresh`);
      await page.waitForTimeout(300);
      assert.ok(gets.filter(item => item === "/booking-pipeline").length > before, `${width}px Refresh did not reload the workspace`);
      await centreTap(page, page.locator(".credit-panel .buy-credits__button"), `${width}px Buy credits`);
      await page.getByRole("dialog").waitFor({ state:"visible", timeout:5000 });
      assert.equal(errors.length, 0, `${width}px browser errors: ${errors.join(" | ")}`);
      await context.close();
    }
    // Owner 2 Jan 2027, "Fix the Pipeline jump": with slow answers nothing above the list moves as the page opens, the page's own routine lines stay
    // out of sight in the member's language too, and the list isn't called empty while it is still on its way. A save that fails still shows.
    await Promise.all([["en", true], ["it", true], ["en", false]].map(async ([language, saves]) => {
      const label = `${language}, ${saves ? "saving works" : "saving fails"}`, context = await browser.newContext({ viewport:{ width:390, height:844 }, serviceWorkers:"block" }), page = await context.newPage();
      await context.addInitScript(value => {
        localStorage.setItem("danzstak_language", value);
        const seen = window.__opening = { tops:[], lines:[], empty:0, saidEmpty:"" };
        const look = () => {
          const panel = document.querySelector(".credit-panel"), status = document.getElementById("bookingAccountStatus"), empty = document.querySelector("#selectedVenueCards .empty strong");
          if (panel?.getClientRects().length && document.body.hasAttribute("data-pipeline-loading")) seen.started = true;
          if (seen.started) seen.tops.push(Math.round(panel.getBoundingClientRect().top + scrollY));
          if (status && status.getBoundingClientRect().height > 2 && seen.lines.at(-1) !== status.textContent.trim()) seen.lines.push(status.textContent.trim());
          if (empty?.checkVisibility({ visibilityProperty:true })) { seen.empty++; seen.saidEmpty = empty.textContent; }
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }, language);
      let posts = 0;
      await page.route("https://api.danzstak.com/**", async route => {
        const url = new URL(route.request().url()), post = route.request().method() === "POST" && url.pathname === "/booking-pipeline"; let body = {}, status = 200;
        await new Promise(done => setTimeout(done, { "/epk":500, "/tour-manager/credits":700 }[url.pathname] ?? 250));
        if (url.pathname === "/auth/session") body = { authenticated:true, user:{ sub:"11111111-1111-4111-8111-111111111111" } };
        else if (post) { posts++; if (!saves) status = 503; body = saves ? { revision:"rev-2", estimate:{} } : { message:"Could not save just now. Try again." }; }
        else if (url.pathname === "/booking-pipeline") body = { ...workspace, artist:{}, epks:[{ epkId:"aaaaaaaaaa", artistName:"Look Test", label:"EPK1", ready:true }] };
        else if (url.pathname === "/tour-manager/credits") body = { bookingEmailCredits:8, purchasedCredits:6, sentEmails:6, reservedCredits:0, activity:[] };
        else if (url.pathname === "/tour-manager/outreach") body = { messages:[], replies:[] };
        else if (url.pathname === "/epk") body = { kit:{ artistName:"Look Test", genres:["Rock"], hometown:"Sacramento, CA" }, published:true, publicId:"look-test" };
        else if (url.pathname === "/tour-manager/contact-unlocks") body = { venueKeys:[] };
        await route.fulfill({ status, contentType:"application/json", headers:{ "access-control-allow-origin":baseUrl, "access-control-allow-credentials":"true" }, body:JSON.stringify(body) }).catch(() => {});
      });
      // The second visit is the one measured: the "Pitching as" line keeps the room it had last time (its height goes by act, town and language).
      for (const visit of ["first", "second"]) {
        posts = 0;
        await page.goto(`${baseUrl}/booking-selections.html`, { waitUntil:"load" });
        await page.locator(".venue-card").first().waitFor({ state:"visible", timeout:15000 });
        for (let tries = 0; !posts && tries < 100; tries++) await page.waitForTimeout(100);
        assert.ok(posts, `${label}: the page never saved the act details on the ${visit} visit, so this proves nothing`);
        await page.waitForTimeout(900);
      }
      const seen = await page.evaluate(() => window.__opening);
      assert.ok(seen.tops.length > 20, `${label}: too few looks at the page while it opened (${seen.tops.length})`);
      assert.equal(seen.empty, 0, `${label}: the page said "${seen.saidEmpty}" before the list had come`);
      if (saves) {
        assert.deepEqual(seen.lines, [], `${label}: routine lines showed while the page opened`);
        // The headline's own typeface may move it a few pixels as it arrives; a line coming or going moves it 18 or more.
        assert.ok(Math.max(...seen.tops) - Math.min(...seen.tops) <= 10, `${label}: booking emails moved while the page opened: ${[...new Set(seen.tops)].join(", ")}`);
      } else assert.ok(seen.lines.length === 1 && /still available/.test(seen.lines[0]), `${label}: a save that fails must show, and only that: ${JSON.stringify(seen.lines)}`);
      await context.close();
    }));
    console.log(`Stage Pipeline look browser checks passed at ${widths.length} widths.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
