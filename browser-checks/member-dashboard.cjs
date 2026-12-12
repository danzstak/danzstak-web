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
  en: { title: "Your dashboard", presence: "Your presence", manage: "Manage how you use DanzStak", notCounted: "Not counted yet", posts: "Posts", days7: "7 days", newsletters: "Newsletters" },
  it: { title: "La tua dashboard", presence: "La tua presenza", manage: "Gestisci come usi DanzStak", notCounted: "Non ancora contato", posts: "Post", days7: "7 giorni", newsletters: "Newsletter" }
};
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
      page.on("pageerror", error => errors.push(error.message));
      await serve(page);
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
        if (url.pathname === "/me/dashboard") { const days = Number(url.searchParams.get("days")); asked.push(days); return reply(DASH(days)); }
        if (url.pathname === "/profiles") return reply({ profile: { memberId: ME, name: "Ana Rossi", handle: "anarossi", isOwner: true, cloudProfile: true } });
        return reply({});
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator(".dash__stat").first().waitFor({ timeout: 15000 });
      const seen = await page.evaluate(() => ({
        title: document.querySelector("#dashTitle").textContent,
        name: document.querySelector(".dash__name")?.textContent,
        sections: [...document.querySelectorAll(".dash__title")].map(node => node.textContent),
        stats: [...document.querySelectorAll(".dash__stat")].map(node => [node.querySelector(".dash__stat-label").textContent, node.querySelector(".dash__stat-value").textContent, node.querySelector(".dash__stat-note")?.textContent || "", node.querySelector(".dash__change")?.textContent || ""]),
        rows: [...document.querySelectorAll(".dash__row")].map(node => [node.getAttribute("href"), Math.round(node.getBoundingClientRect().height)]),
        overflow: document.documentElement.scrollWidth - innerWidth,
        email: /@/.test(document.body.textContent)
      }));
      assert.equal(seen.title, L.title, `${who}: title`);
      assert.equal(seen.name, "Ana Rossi", `${who}: your name`);
      assert.deepEqual(seen.sections, [L.presence, L.manage], `${who}: sections`);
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
      // A Manage row goes where it says.
      await centreTap(page, page.locator('.dash__row[href="newsletters.html"]'), `${who} Newsletters row`, touch);
      await page.waitForURL(/newsletters\.html$/, { timeout: 10000 });
      assert.deepEqual(errors, [], `${who}: no page errors`);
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
