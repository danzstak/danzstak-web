"use strict";
// Your dashboard (spec 60, MEMBER-DASH part a) at 320/360/390/430 (touch) and 1280, Day and Night, English and Italian:
// - your presence: 9 counted numbers and 2 that say "Not counted yet" as "--"; ▲/▼ only against counted days before;
// - the 7 · 30 · 90 days pills ask the server for that period (centre tap) and show which is on;
// - Manage: six 44px rows, each opening the screen that already holds that setting; a centre tap on one goes there;
// - signed out: sent to sign-in and back to the dashboard;
// - the profile shows Dashboard first in your own action row and never on someone else's;
// - no sideways scroll, no page errors, no email or other person in the page.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".webp": "image/webp" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const output = path.resolve("docs/screenshots/dashboard");
const ME = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
const LABELS = {
  en: { title: "Your dashboard", presence: "Your presence", campaigns: "Your campaigns", manage: "Manage how you use DanzStak", notCounted: "Not counted yet", posts: "Posts", days7: "7 days", newsletters: "Newsletters", signal: "Signal send · DanzStak launch", booking: "Booking pitches", bookingLine: "18 clubs pitched · 11 opened · 4 replied · 1 booked", credits: "Booking email credits: 6", check: /^Wave 1: first check Dec 27 · second check Dec 31$/, press: `Press release · ${"DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands"}`, pressLine: "Dec 12 · 622 outlets · 0 Yes · 0 published", pressCheck: /^Wave 2, 3: first check Dec 15 · second check Dec 19$/, none: "No campaigns yet. Send your first pitch →" },
  it: { title: "La tua dashboard", presence: "La tua presenza", campaigns: "Le tue campagne", manage: "Gestisci come usi DanzStak", notCounted: "Non ancora contato", posts: "Post", days7: "7 giorni", newsletters: "Newsletter", signal: "Invio Signal · DanzStak launch", booking: "Proposte di booking", bookingLine: "18 locali contattati · 11 aperte · 4 risposte · 1 date", credits: "Crediti email di booking: 6", check: /^Ondata 1: primo controllo 27 dic · secondo controllo 31 dic$/, press: "Comunicato stampa · DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands", pressLine: "12 dic · 622 testate · 0 sì · 0 pubblicati", pressCheck: /^Ondata 2, 3: primo controllo 15 dic · secondo controllo 19 dic$/, none: "Ancora nessuna campagna. Manda la tua prima proposta →" }
};
// The launch went out two ways (owner 12 Dec: "danzstak did run a press release"): wave 1 held as the Signal send, waves
// 2-4 FOR IMMEDIATE RELEASE as a press release. Waves checked on the same days share a line; a wave whose checks have
// passed says nothing more. The page's clock is fixed at 12 Dec so the dates stay "to come".
const PRESS_TITLE = "DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands";
const CAMPAIGNS = { signal: [{ id: "2026-12-24", title: "DanzStak launch", distributedOn: "2026-12-11", releaseDate: "2026-12-24", sent: 729, yes: 4, published: 0, bounced: 18,
  waves: [{ wave: 1, sent: 108, format: "held", firstCheck: "2026-12-27", secondCheck: "2026-12-31" }, { wave: 2, sent: 288, format: "immediate", firstCheck: "2026-12-15", secondCheck: "2026-12-19" }, { wave: 3, sent: 333, format: "immediate", firstCheck: "2026-12-15", secondCheck: "2026-12-19" }, { wave: 4, sent: 1, format: "immediate", firstCheck: "2026-12-01", secondCheck: "2026-12-05" }],
  campaigns: [
    { kind: "signal", title: "DanzStak launch", sent: 108, yes: 4, published: 0, bounced: 4, firstSentAt: "2026-12-11T23:00:00Z", waves: [{ wave: 1, sent: 108, format: "held", firstCheck: "2026-12-27", secondCheck: "2026-12-31" }] },
    { kind: "press", title: PRESS_TITLE, sent: 622, yes: 0, published: 0, bounced: 14, firstSentAt: "2026-12-12T15:00:00Z", waves: [{ wave: 2, sent: 288, format: "immediate", firstCheck: "2026-12-15", secondCheck: "2026-12-19" }, { wave: 3, sent: 333, format: "immediate", firstCheck: "2026-12-15", secondCheck: "2026-12-19" }, { wave: 4, sent: 1, format: "immediate", firstCheck: "2026-12-01", secondCheck: "2026-12-05" }] }
  ] }] };
const DASH = days => ({
  days, from: "2026-11-13", to: "2026-12-12", countingSince: "2026-10-01",
  presence: { posts: { value: 12, prev: 10 }, photos: { value: 6, prev: 6 }, videos: { value: 2, prev: null }, reactions: { value: 612, prev: 630 }, comments: { value: 40, prev: 0 }, postViews: { value: 1204, prev: 1000 }, followers: { value: 38, prev: 36 } },
  totals: { followers: 120, following: 45 }, notCounted: ["profileViews", "linkTaps"]
});

async function serve(page) {
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
}
async function centreTap(page, locator, label, touch) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const height = await locator.evaluate(node => node.offsetHeight);
  assert.ok(box && height >= 44, `${label}: 44px target (${height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `${label}: nothing covers its centre`);
  if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const lang of ["en", "it"]) for (const scheme of ["light", "dark"]) for (const width of [320, 360, 390, 430, 1280]) {
      const touch = width < 900, who = `${lang} ${scheme} ${width}px`, L = LABELS[lang];
      const context = await browser.newContext({ viewport: { width, height: 844 }, locale: lang === "it" ? "it-IT" : "en-US", colorScheme: scheme, hasTouch: touch, isMobile: touch, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage(), errors = [], asked = [];
      await page.clock.setFixedTime(new Date("2026-12-12T20:00:00Z"));
      page.on("pageerror", error => errors.push(error.message));
      await serve(page);
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
        if (url.pathname === "/me/dashboard") { const days = Number(url.searchParams.get("days")); asked.push(days); return reply(DASH(days)); }
        if (url.pathname === "/profiles") return reply({ profile: { memberId: ME, name: "Ana Rossi", handle: "anarossi", isOwner: true, cloudProfile: true } });
        if (url.pathname === "/me/campaigns") return reply(CAMPAIGNS);
        if (url.pathname === "/booking-pipeline") return reply({ venues: [], stats: { sent: 18, delivered: 17, bounced: 1, opened: 11, replied: 4, booked: 1 } });
        if (url.pathname === "/tour-manager/credits") return reply({ bookingEmailCredits: 6 });
        return reply({});
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator(".dash__stat").first().waitFor({ timeout: 15000 });
      const seen = await page.evaluate(() => ({
        title: document.querySelector("#dashTitle").textContent,
        name: document.querySelector(".dash__name")?.textContent,
        sections: [...document.querySelectorAll(".dash__title")].map(node => node.textContent),
        stats: [...document.querySelectorAll(".dash__stat")].map(node => [node.querySelector(".dash__stat-label").textContent, node.querySelector(".dash__stat-value").textContent, node.querySelector(".dash__stat-note")?.textContent || "", node.querySelector(".dash__change")?.textContent || ""]),
        rows: [...document.querySelectorAll(".dash__row:not(.dash__campaign)")].map(node => [node.getAttribute("href"), Math.round(node.getBoundingClientRect().height)]),
        overflow: document.documentElement.scrollWidth - innerWidth,
        email: /@/.test(document.body.textContent)
      }));
      assert.equal(seen.title, L.title, `${who}: title`);
      assert.equal(seen.name, "Ana Rossi", `${who}: your name`);
      assert.deepEqual(seen.sections, [L.presence, L.campaigns, L.manage], `${who}: sections`);
      // Your campaigns: the Signal send with the checks still to come (a wave whose checks have passed says nothing more),
      // then booking pitches with the credits left.
      const rows = await page.evaluate(() => [...document.querySelectorAll(".dash__campaign")].map(node => [node.dataset.campaign, node.getAttribute("href"), [...node.querySelectorAll(".dash__row-label, .dash__row-sub")].map(line => line.textContent)]));
      assert.deepEqual(rows.map(row => row[0]), ["signal", "press", "booking"], `${who}: campaign rows`);
      assert.equal(rows[0][2][0], L.signal);
      assert.equal(rows[0][2].length, 3, `${who}: the Signal row says the release and only the checks still to come (${rows[0][2]})`);
      assert.match(rows[0][2][2], L.check, `${who}: first and second check dates`);
      assert.deepEqual(rows[1][2].slice(0, 2), [L.press, L.pressLine], `${who}: the press release is its own card`);
      assert.equal(rows[1][2].length, 3, `${who}: waves checked on the same days share one line; a passed wave says nothing (${rows[1][2]})`);
      assert.match(rows[1][2][2], L.pressCheck, `${who}: press release check dates`);
      assert.deepEqual(rows[2][2], [L.booking, L.bookingLine, L.credits], `${who}: booking pitches`);
      assert.equal(seen.stats.length, 11, `${who}: 9 counted numbers and 2 not counted`);
      assert.equal(seen.stats[0][0], L.posts);
      assert.equal(seen.stats[0][3], "▲ 20%", `${who}: posts up 20% on the days before`);
      assert.equal(seen.stats[2][3], "", `${who}: no arrow when the days before weren't counted`);
      assert.equal(seen.stats[4][3], "", `${who}: no arrow against 0`);
      assert.equal(seen.stats[3][3], "▼ 3%", `${who}: reactions down 3%`);
      for (const stat of seen.stats.slice(-2)) { assert.equal(stat[1], "--", `${who}: not counted shows --`); assert.equal(stat[2], L.notCounted, `${who}: and says why`); }
      assert.deepEqual(seen.rows.map(row => row[0]), ["profile.html?edit=privacy", "messages.html", "feed.html#settings", "newsletters.html", "profile.html?edit=1", "feed.html#settings"], `${who}: Manage opens the screens that hold each setting`);
      for (const [href, height] of seen.rows) assert.ok(height >= 44, `${who}: ${href} row is 44px (${height})`);
      assert.ok(seen.overflow <= 0, `${who}: no sideways scroll (${seen.overflow}px)`);
      assert.equal(seen.email, false, `${who}: no email in the page`);
      assert.deepEqual(asked, [30], `${who}: 30 days to start`);
      // Period pills: a centre tap on 7 days asks for 7 and shows it on.
      await centreTap(page, page.locator('.dash__period[data-days="7"]'), `${who} 7 days`, touch);
      await page.waitForFunction(() => document.querySelector('.dash__period[data-days="7"]')?.getAttribute("aria-pressed") === "true");
      assert.deepEqual(asked, [30, 7], `${who}: the 7-day pill asks for 7 days`);
      assert.equal(await page.locator('.dash__period[data-days="7"]').textContent(), L.days7);
      if (width === 360 || width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `dashboard-${lang}-${scheme}-${width}.png`), fullPage: true });
      // A campaign row opens its results.
      if (width === 390) {
        await centreTap(page, page.locator('.dash__campaign[data-campaign="booking"]'), `${who} booking row`, touch);
        await page.waitForURL(/booking-selections\.html$/, { timeout: 10000 });
        await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
        await page.locator(".dash__row").first().waitFor({ timeout: 15000 });
      }
      // A Manage row goes where it says.
      await centreTap(page, page.locator('.dash__row[href="newsletters.html"]'), `${who} Newsletters row`, touch);
      await page.waitForURL(/newsletters\.html$/, { timeout: 10000 });
      assert.deepEqual(errors, [], `${who}: no page errors`);
      await context.close();
    }

    // No campaigns: one line that says what to do next.
    {
      const context = await browser.newContext({ viewport: { width: 360, height: 844 }, serviceWorkers: "block" });
      const page = await context.newPage();
      await serve(page);
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        const body = url.pathname === "/me/dashboard" ? DASH(30) : url.pathname === "/me/campaigns" ? { signal: [] } : url.pathname === "/booking-pipeline" ? { stats: { sent: 0 } } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator(".dash__stat").first().waitFor({ timeout: 15000 });
      assert.equal(await page.locator(".dash__campaign").count(), 0, "no campaign rows");
      const next = page.locator('#dashCampaigns ~ .dash__next');
      assert.equal(await next.textContent(), LABELS.en.none);
      assert.equal(await next.getAttribute("href"), "booking.html");
      await context.close();
    }

    // Signed out: sent to sign-in, coming back to the dashboard.
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
      const page = await context.newPage();
      await serve(page);
      let login = "";
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url());
        if (url.pathname === "/auth/login") { login = url.search; return route.fulfill({ status: 200, contentType: "text/html", body: "<p>sign in</p>" }); }
        return route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: '{"error":"Authentication required."}' });
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.waitForURL(/auth\/login/, { timeout: 10000 });
      assert.equal(login, "?next=%2Fdashboard.html", "signed out goes to sign-in and back to the dashboard");
      await context.close();
    }

    // The profile: Dashboard first in your own row, never on someone else's.
    for (const own of [true, false]) for (const width of [320, 390, 1280]) {
      const touch = width < 900, who = `${own ? "own" : "someone else's"} profile ${width}px`;
      const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: touch, isMobile: touch, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage();
      await serve(page);
      const profile = { memberId: own ? ME : OTHER, name: own ? "Ana Rossi" : "Bo Visitor", handle: own ? "anarossi" : "bo", isOwner: own, cloudProfile: true };
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url());
        const body = { "/auth/session": { authenticated: true, user: { sub: ME } }, "/profiles": { profile }, "/secure-posts": { posts: [] } }[url.pathname] || {};
        return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/profile.html${own ? "" : `?member=${OTHER}`}`, { waitUntil: "domcontentloaded" });
      await page.locator(".profile-actions").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(600);
      const row = await page.evaluate(() => {
        const link = document.querySelector(".profile-actions .profile-dashboard");
        const shown = [...document.querySelectorAll(".profile-actions > a, .profile-actions > button")].filter(node => !node.hidden && node.getBoundingClientRect().width);
        return { exists: Boolean(link), visible: Boolean(link && !link.hidden && link.getBoundingClientRect().width), first: shown[0] === link, href: link?.getAttribute("href"), name: link?.getAttribute("aria-label") || link?.textContent.trim() };
      });
      assert.ok(row.exists, `${who}: the button exists in the row`);
      if (own) {
        assert.ok(row.visible && row.first, `${who}: Dashboard shows first in your own row (${JSON.stringify(row)})`);
        assert.equal(row.href, "dashboard.html");
        assert.match(row.name || "", /Dashboard/);
        await centreTap(page, page.locator(".profile-actions .profile-dashboard"), `${who} Dashboard`, touch);
        await page.waitForURL(/dashboard\.html$/, { timeout: 10000 });
      } else assert.equal(row.visible, false, `${who}: never on someone else's profile`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Your dashboard: ok (320/360/390/430/1280, Day/Night, en+it: presence with --, period pills, Manage rows open their screens; signed out to sign-in; Dashboard first on your own profile only).");
})().catch(error => { console.error(error); process.exitCode = 1; });
