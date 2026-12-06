"use strict";
// Owner 2026-12-06, two phone screenshots of the booking list: "Need to make this page more inviting less mechanical and
// easy to operate". The page said "Publish your EPK before adding it to a booking inquiry." although the act's second EPK
// (eroticon-epk1) was published: it read only the original EPK. It also led with grey zeros, Print / CSV / Clear and
// "Reload account workspace" before a single club was on the list.
// Now: the act card comes first and names the act from the published EPK (any of them), with one green Choose venues;
// an empty list says what to do once; the overview, filters and list tools wait for the first club. 320-430px, en + it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/booking-list-friendly");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const venue = { venueKey: "club-1", name: "The Test Club", address: "1 Main St, Oakland", websites: ["https://example.com"], emails: [], phones: [], sources: [], booking: { status: "Not contacted" } };

function api(page, seen, venues) {
  return page.route("https://api.danzstak.com/**", route => {
    const url = new URL(route.request().url()), method = route.request().method();
    seen.push(`${method} ${url.pathname}${url.search}`);
    let body = {};
    if (url.pathname === "/auth/session") body = { authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } };
    else if (url.pathname === "/tour-manager/credits") body = { bookingEmailCredits: 1, purchasedCredits: 0, sentEmails: 0, reservedCredits: 0, activity: [] };
    else if (url.pathname === "/tour-manager/refunds") body = { purchases: [] };
    else if (url.pathname === "/tour-manager/outreach") body = { messages: [], replies: [] };
    else if (url.pathname === "/tour-manager/contact-unlocks") body = { venueKeys: [] };
    else if (url.pathname === "/epk/outreach-share") body = { shares: [] };
    else if (url.pathname === "/booking-pipeline") body = method === "GET"
      ? { venues, artist: {}, tour: { currency: "USD", people: 1, contingencyPercent: 10 }, revision: "r1",
        epk: { ready: true, published: true, done: 6, total: 6, missing: [] },
        epks: [{ epkId: "a1b2c3d4e5", label: "", artistName: "Eroticon", publishedAt: "2026-12-05T10:00:00Z", ready: true }] }
      : { revision: "r2", venues };
    else if (url.pathname === "/epk") body = url.searchParams.get("epk") === "a1b2c3d4e5"
      ? { published: true, publicId: "eroticon-epk1", kit: { artistName: "Eroticon", genres: ["Techno"], hometown: "San Francisco", shortPitch: "Peace & Happiness - Love & Friendliness" } }
      : { published: false, kit: {} };
    return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
  });
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const lang of ["en-US", "it-IT"]) for (const width of [320, 360, 390, 430]) for (const filled of [false, true]) {
      const italian = lang === "it-IT", label = `${lang} ${width}px ${filled ? "one club" : "empty"}`;
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, locale: lang, serviceWorkers: "block" });
      await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
      const page = await context.newPage(), errors = [], seen = [];
      page.on("pageerror", error => errors.push(error.message));
      await api(page, seen, filled ? [venue] : []);
      await page.goto(`${origin}/booking-selections.html`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => /Eroticon/.test(document.getElementById("pitchingAs")?.textContent || ""), null, { timeout: 10000 });
      await page.waitForTimeout(400);
      const state = await page.evaluate(() => {
        const shown = el => Boolean(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
        const go = document.getElementById("chooseVenuesNext"), box = go.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        const order = [".artist-workspace", ".credit-panel"].map(s => document.querySelector(s).getBoundingClientRect().top);
        return {
          text: document.body.innerText,
          status: document.getElementById("bookingAccountStatus").textContent,
          dashboard: shown(document.querySelector(".tour-manager-dashboard")),
          tools: shown(document.getElementById("printVenueSheet")),
          empty: shown(document.querySelector(".selected-venue-grid .empty")),
          goHeight: box.height, goHit: go.contains(hit), goBg: getComputedStyle(go).backgroundColor,
          actFirst: order[0] < order[1],
          save: shown(document.getElementById("saveBookingAccount")),
          summary: document.getElementById("bookingCreditSummary").textContent,
          overflow: document.documentElement.scrollWidth > innerWidth
        };
      });
      assert.ok(seen.includes("GET /epk?epk=a1b2c3d4e5"), `${label}: reads the published EPK, not only the original (${seen.join(", ")})`);
      assert.doesNotMatch(state.text + state.status, /Publish your EPK|Pubblica il tuo EPK/, `${label}: never says "Publish your EPK" when an EPK is published`);
      assert.equal(state.actFirst, true, `${label}: the act card comes before the credits`);
      assert.equal(state.goBg, "rgb(21, 128, 61)", `${label}: Choose venues is the one green go button`);
      assert.ok(state.goHeight >= 44 && state.goHit, `${label}: Choose venues is 44px and its centre taps it`);
      assert.equal(state.save, false, `${label}: no Save button while nothing is unsaved`);
      assert.doesNotMatch(state.summary, /\b0\b/, `${label}: the credits line shows no zeros ("${state.summary}")`);
      assert.equal(state.dashboard, filled, `${label}: the overview shows only once a club is on the list`);
      assert.equal(state.tools, filled, `${label}: Print / CSV / Clear show only once a club is on the list`);
      assert.equal(state.empty, !filled, `${label}: an empty list says what to do`);
      if (!filled) assert.match(state.text, italian ? /La tua lista di booking è vuota/ : /Your booking list is empty/, `${label}: empty heading in the member's language`);
      if (italian) assert.match(state.text, /Scegli i locali/, `${label}: Choose venues in Italian`);
      assert.equal(state.overflow, false, `${label}: no sideways scroll`);
      assert.deepEqual(errors, [], `${label}: ${errors.join(" | ")}`);
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(output, `${lang}-${width}-${filled ? "one-club" : "empty"}.png`) });
      await context.close();
    }
    // "Use this EPK for booking" from the builder names its EPK; it wins over the published original and is sent.
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
      const page = await context.newPage(), seen = [];
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), method = route.request().method();
        seen.push(`${method} ${url.pathname}${url.search}`);
        let body = {};
        if (url.pathname === "/auth/session") body = { authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } };
        else if (url.pathname === "/booking-pipeline") body = method === "GET" ? { venues: [], artist: {}, tour: {}, revision: "r1", epk: { ready: true, published: true },
          epks: [{ epkId: "main", artistName: "Old Act", ready: true }, { epkId: "a1b2c3d4e5", artistName: "Eroticon", label: "epk1", ready: true }] } : { revision: "r2" };
        else if (url.pathname === "/epk") body = url.searchParams.get("epk") === "a1b2c3d4e5" ? { published: true, publicId: "eroticon-epk1", kit: { artistName: "Eroticon" } } : { published: true, publicId: "old-act", kit: { artistName: "Old Act" } };
        return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
      });
      await page.goto(`${origin}/booking-selections.html?from=epk&epk=a1b2c3d4e5`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => /Eroticon/.test(document.getElementById("pitchingAs")?.textContent || ""), null, { timeout: 10000 });
      assert.ok(seen.includes("GET /epk?epk=a1b2c3d4e5"), "the EPK picked in the builder is read");
      assert.match(await page.locator("#pitchingAs a").first().getAttribute("href"), /id=eroticon-epk1$/, "View EPK opens the picked EPK");
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstakBookingEpk")), "a1b2c3d4e5", "the pick is kept for later visits");
      assert.equal(new URL(page.url()).searchParams.has("epk"), false, "the address is tidied after the hand-off");
      await context.close();
    }
    console.log("Booking list checks passed: reads any published EPK, act first, one green Choose venues, tools wait for the first club, 320-430px en + it.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
