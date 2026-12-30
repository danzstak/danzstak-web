"use strict";
// Your Control Panel, CP (spec 60, MEMBER-DASH parts a, b, f) at 320/360/390/430 (touch) and 1280, Day and Night, English and Italian:
// - your presence: 9 counted numbers and 2 that say "Not counted yet" as "--"; ▲/▼ only against counted days before;
// - the 7 · 30 · 90 days pills ask the server for that period (centre tap) and show which is on;
// - Manage: six 44px rows, each opening the screen that already holds that setting; a centre tap on one goes there;
// - signed out: sent to sign-in and back to the dashboard;
// - the first order is suggested from your own records (campaigns first when you have any, hidden when you have none);
// - Arrange your CP: move up/down, pin, hide (never Manage), Add to your CP, Reset to suggested, saved on the account
//   (POST /me/dashboard), kept on this phone when the server can't save yet; a saved layout is used as it is;
// - the profile shows CP ("Control Panel") first in your own action row and never on someone else's;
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
  en: { title: "Control Panel", presence: "Your presence", campaigns: "Your campaigns", manage: "Manage how you use DanzStak", notCounted: "Not counted yet", posts: "Posts", days7: "7 days", connect: "Connect Sigmund", newsletters: "Newsletters", signal: "Signal send · DanzStak launch", booking: "Booking pitches", bookingLine: "18 clubs pitched · 11 opened · 4 replied · 1 booked", credits: "Booking email credits: 6", check: /^Wave 1: first check Dec 27 · second check Dec 31$/, press: `Press release · ${"DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands"}`, pressLine: "Dec 12 · 622 outlets · 0 Yes · 0 published", pressCheck: /^Wave 2, 3: first check Dec 15 · second check Dec 19$/, none: "No campaigns yet. Send your first pitch →", add: "Add to your CP" },
  it: { title: "Pannello di controllo", presence: "La tua presenza", campaigns: "Le tue campagne", manage: "Gestisci come usi DanzStak", notCounted: "Non ancora contato", posts: "Post", days7: "7 giorni", connect: "Collega Sigmund", newsletters: "Newsletter", signal: "Invio Signal · DanzStak launch", booking: "Proposte di booking", bookingLine: "18 locali contattati · 11 aperte · 4 risposte · 1 date", credits: "Crediti email di booking: 6", check: /^Ondata 1: primo controllo 27 dic · secondo controllo 31 dic$/, press: "Comunicato stampa · DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands", pressLine: "12 dic · 622 testate · 0 sì · 0 pubblicati", pressCheck: /^Ondata 2, 3: primo controllo 15 dic · secondo controllo 19 dic$/, none: "Ancora nessuna campagna. Manda la tua prima proposta →", add: "Aggiungi al tuo CP" }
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

// The page writes where a layout was saved only once the save request comes back, so wait for those words before
// reading them (a read straight after the request goes out can find the line still empty).
const savedLine = (page, words) => page.waitForFunction(text => document.querySelector("#dashStatus")?.textContent === text, words, { timeout: 5000 }).catch(() => {});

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
        if (url.searchParams.get("connects")) return reply({});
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
        rows: [...document.querySelectorAll('[data-panel="manage"] .dash__row')].map(node => [node.getAttribute("href"), Math.round(node.getBoundingClientRect().height)]),
        overflow: document.documentElement.scrollWidth - innerWidth,
        email: /@/.test(document.body.textContent)
      }));
      assert.equal(seen.title, L.title, `${who}: title`);
      assert.equal(seen.name, "Ana Rossi", `${who}: your name`);
      assert.deepEqual(seen.sections, [L.connect, L.campaigns, L.presence, L.manage, L.add], `${who}: campaigns first for someone who has them; stories, EPKs and newsletters wait under Add to your CP when there are none`);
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
      assert.deepEqual(seen.rows.map(row => row[0]), ["profile.html?edit=privacy", "messages.html", "feed.html#settings", "numbers.html", "newsletters.html", "profile.html?edit=1", "feed.html#settings"], `${who}: Manage opens the screens that hold each setting`);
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

    // Connect Sigmund: what is connected, what he found on the member's own pages, the list to pick from, a place of their own; saved on the account, and said when it isn't.
    for (const lang of ["en", "it", "fr", "es"]) for (const width of lang === "en" ? [320, 360, 390, 430, 1280] : [320]) {
      const touch = width < 900, who = `connect ${lang} ${width}px`, { CONNECTS } = await import("../infrastructure/auth-api/sigmund-connects.mjs");
      const context = await browser.newContext({ viewport: { width, height: 844 }, locale: lang === "en" ? "en-US" : `${lang}-${lang.toUpperCase()}`, colorScheme: width === 360 ? "dark" : "light", hasTouch: touch, isMobile: touch, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage(), posted = [], errors = []; let down = false, mine = ["tunecore"]; page.on("pageerror", error => errors.push(error.message)); await serve(page);
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), post = route.request().method() === "POST" ? JSON.parse(route.request().postData() || "{}") : null, reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
        if (url.pathname === "/me/dashboard" && post) { if (down) return reply({}, 500); posted.push(post); mine = post.connects.map(id => id.replace(/\s+/g, " ")); return reply({ connects: mine }); }
        if (url.pathname === "/me/dashboard") return reply(url.searchParams.get("connects") ? { connects: { list: CONNECTS, mine, found: ["spotify", "bandcamp"] } } : DASH(30));
        if (url.pathname === "/sigmund/chat") return reply({ available: true, owner: true, page: { name: "Eroticon", addInstagram: "ask" } });
        return reply(url.pathname === "/ops/me" ? { server: true } : {});
      });
      // The page shows a pick before its save has gone out, so the saves are waited for, not read at once.
      const kept = async (want, what) => { for (let tries = 0; tries < 100 && JSON.stringify(posted.at(-1)?.connects) !== JSON.stringify(want); tries += 1) await new Promise(done => setTimeout(done, 50)); assert.deepEqual(posted.at(-1), { connects: want }, `${who}: ${what}`); };
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator('#dashSigmund [data-item="laptop"]').waitFor({ timeout: 15000 });
      const items = () => page.evaluate(() => [...document.querySelectorAll("#dashSigmund .dash__row")].map(node => node.dataset.item));
      assert.deepEqual(await items(), ["page", "instagram", "laptop", "browser", "claude", "pick"], who);
      if (lang === "en") assert.match(await page.locator('#dashSigmund [data-item="page"]').textContent(), /Connected: Eroticon/, who);
      assert.match(await page.locator('#dashSigmund [data-item="pick"]').getAttribute("href"), /^feed\.html#ask-sigmund=.*TuneCore/, `${who}: a pick opens him with the question`);
      await centreTap(page, page.locator('[data-found="spotify"]'), `${who} found`, touch); await page.waitForFunction(() => !document.querySelector('[data-found="spotify"]'));
      await kept(["tunecore", "spotify"], "one tap adds what he found");
      await centreTap(page, page.locator("#dashUses"), `${who} open the list`, touch); await page.locator("#dashOwn").waitFor();
      const big = await page.evaluate(() => ({ low: [...document.querySelectorAll("#dashSigmund button, #dashSigmund select, #dashSigmund input, #dashSigmund a")].filter(node => node.offsetHeight < 44).map(node => node.textContent || node.id), over: document.documentElement.scrollWidth - innerWidth, icons: [...document.querySelectorAll("#dashSigmund use")].map(node => (node.getAttribute("href") || "").split("#")[1]) }));
      assert.deepEqual(big.low, [], `${who}: 44px`); assert.ok(big.over <= 0, `${who}: no sideways scroll (${big.over}px)`);
      const sprite = fs.readFileSync("assets/icons.svg", "utf8"); for (const id of big.icons) assert.ok(sprite.includes(`id="${id}"`), `${who}: icon ${id}`);
      if ([390, 1280].includes(width) || lang !== "en") await page.locator("#dashSigmund").screenshot({ path: path.join(output, `connect-${lang}-${width}.png`) });
      await centreTap(page, page.locator("#dashUse-tiktok"), `${who} TikTok`, touch); await page.waitForFunction(() => document.querySelector("#dashUse-tiktok")?.getAttribute("aria-pressed") === "true");
      await page.locator("#dashCountry").selectOption("IT"); assert.equal(await page.locator('[id="dashUse-royalty:siae"]').count(), 1, `${who}: the societies of the country picked`);
      await page.locator("#dashOwn").fill("My Shop"); await page.locator("#dashOwn").press("Enter"); await page.waitForFunction(() => document.querySelectorAll('#dashSigmund [data-item="pick"]').length === 4);
      await kept(["tunecore", "spotify", "tiktok", "own:My Shop"], "a place of their own");
      down = true; await centreTap(page, page.locator("#dashUse-discord"), `${who} save fails`, touch); await page.waitForFunction(() => document.querySelector("#dashStatus").textContent.length > 0 && document.querySelector("#dashUse-discord").getAttribute("aria-pressed") === "false");
      if (lang === "en") { await savedLine(page, "Couldn't save. Try again."); assert.equal(await page.locator("#dashStatus").textContent(), "Couldn't save. Try again.", who); }
      down = false; await centreTap(page, page.locator("#dashSigmund .dash__pick button").first(), `${who} take off`, touch); await page.waitForFunction(() => document.querySelectorAll('#dashSigmund [data-item="pick"]').length === 3);
      await kept(["spotify", "tiktok", "own:My Shop"], "taken off"); assert.deepEqual(errors, [], who);
      await context.close();
    }

    // No campaigns: suggested without them; Your campaigns waits under "Add to your CP"; adding it saves the layout on
    // the account and shows one line that says what to do next.
    for (const width of [320, 390]) {
      const who = `no campaigns ${width}px`;
      const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage(), posted = [];
      await serve(page);
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        if (url.pathname === "/me/dashboard" && route.request().method() === "POST") { posted.push(JSON.parse(route.request().postData())); return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify({ layout: posted.at(-1).layout || null }) }); }
        const body = url.pathname === "/me/dashboard" ? { ...DASH(30), layout: null } : url.pathname === "/me/campaigns" ? { signal: [] } : url.pathname === "/booking-pipeline" ? { stats: { sent: 0 } } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator(".dash__stat").first().waitFor({ timeout: 15000 });
      const titles = () => page.evaluate(() => [...document.querySelectorAll("[data-panel] .dash__title")].map(node => node.textContent));
      assert.deepEqual(await titles(), [LABELS.en.presence, LABELS.en.manage], `${who}: no campaigns panel until you add it`);
      assert.equal(await page.locator(".dash__reset").count(), 0, `${who}: nothing to reset before you arrange`);
      await centreTap(page, page.locator('.dash__add-row[data-add="campaigns"]'), `${who} Add Your campaigns`, true);
      await page.locator('[data-panel="campaigns"]').waitFor();
      assert.deepEqual(await titles(), [LABELS.en.presence, LABELS.en.campaigns, LABELS.en.manage], `${who}: added before Manage`);
      assert.deepEqual(posted.at(-1), { layout: { order: ["presence", "campaigns", "manage"], hidden: ["epks", "stories", "news"], pinned: [], seen: ["presence", "campaigns", "stories", "epks", "news", "manage"] } }, `${who}: saved on the account`);
      const next = page.locator('#dashCampaigns ~ .dash__next');
      assert.equal(await next.textContent(), LABELS.en.none);
      assert.equal(await next.getAttribute("href"), "booking.html");
      await savedLine(page, "Saved to your account.");
      assert.equal(await page.locator("#dashStatus").textContent(), "Saved to your account.");
      await context.close();
    }

    // Your Signal stories, EPKs and newsletters (owner 12 Dec: "there should be 1 published news letter in the control
    // panel", "should have th published epk as well"): each from its own route, used panels first, counts in the title;
    // a member story is labelled by its type, never "Press release"; with no newsletters, a line to write the first.
    for (const lang of ["en", "it"]) for (const width of [320, 390, 1280]) {
      const touch = width < 900, who = `stories/EPKs ${lang} ${width}px`;
      const context = await browser.newContext({ viewport: { width, height: 844 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await serve(page);
      const STORY = { id: "s1", url: "https://danzstak.com/signal/s1", headline: "Eroticon announces Seven Judges, out in February", kind: "release", createdAt: "2026-12-09T18:00:00Z" };
      const EPKS = [{ epkId: "eroticon-tekno", label: "Tekno", artistName: "Eroticon", published: true, publishedAt: "2026-12-05T10:00:00Z", updatedAt: "2026-12-05T10:00:00Z", shareUrl: "https://danzstak.com/e/eroticon-tekno" }, { epkId: "eroticon-epk2", label: "", artistName: "Eroticon", published: false, updatedAt: "2026-12-08T10:00:00Z", shareUrl: "" }];
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        const body = url.pathname === "/me/dashboard" ? { ...DASH(30), layout: null } : url.pathname === "/signal/mine" ? { stories: [STORY] } : url.pathname === "/epk" ? { epks: EPKS } : url.pathname === "/fans/newsletter/history" ? { newsletters: [] } : url.pathname === "/me/campaigns" ? { signal: [] } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator('[data-panel="epks"]').waitFor({ timeout: 15000 });
      const got = await page.evaluate(() => ({
        order: [...document.querySelectorAll("[data-panel]")].map(node => node.dataset.panel),
        stories: document.querySelector("#dashStories").textContent,
        epks: document.querySelector("#dashEpks").textContent,
        story: [...document.querySelectorAll('[data-item="story"]')].map(node => [node.getAttribute("href"), node.textContent]),
        epkRows: [...document.querySelectorAll('[data-item="epk"]')].map(node => [node.dataset.published, [...node.querySelectorAll("a")].map(link => [link.dataset.action, link.getAttribute("href"), Math.round(link.getBoundingClientRect().height)])]),
        adds: [...document.querySelectorAll(".dash__add-row")].map(node => node.dataset.add),
        overflow: document.documentElement.scrollWidth - innerWidth,
        press: /press release|comunicato stampa/i.test(document.body.textContent)
      }));
      assert.deepEqual(got.order, ["epks", "stories", "presence", "manage"], `${who}: used panels first`);
      assert.deepEqual(got.adds.sort(), ["campaigns", "news"], `${who}: unused panels wait under Add to your CP`);
      assert.equal(got.stories, lang === "it" ? "Le tue storie su The Signal (1)" : "Your Signal stories (1)");
      assert.equal(got.epks, lang === "it" ? "I tuoi EPK (2)" : "Your EPKs (2)");
      assert.equal(got.story[0][0], "https://danzstak.com/signal/s1", `${who}: the story opens on The Signal`);
      assert.match(got.story[0][1], lang === "it" ? /Uscita · / : /Release · /, `${who}: labelled by its type`);
      assert.equal(got.press, false, `${who}: never "Press release" on a member story`);
      assert.deepEqual(got.epkRows.map(row => row[0]), ["true", "false"]);
      assert.deepEqual(got.epkRows[0][1].map(link => link.slice(0, 2)), [["open", "https://danzstak.com/e/eroticon-tekno"], ["edit", "epk.html?epk=eroticon-tekno"]], `${who}: published EPK opens and edits`);
      assert.deepEqual(got.epkRows[1][1].map(link => link.slice(0, 2)), [["edit", "epk.html?epk=eroticon-epk2"]], `${who}: a draft has Edit only`);
      for (const row of got.epkRows) for (const link of row[1]) assert.ok(link[2] >= 44, `${who}: ${link[0]} is 44px (${link[2]})`);
      assert.ok(got.overflow <= 0, `${who}: no sideways scroll (${got.overflow}px)`);
      // Newsletters with none sent: added, it says how to write the first.
      await centreTap(page, page.locator('.dash__add-row[data-add="news"]'), `${who} Add newsletters`, touch);
      const next = page.locator("#dashNews ~ .dash__next");
      await next.waitFor();
      assert.equal(await next.textContent(), lang === "it" ? "Ancora nessuna newsletter inviata. Scrivi la prima →" : "No newsletters sent yet. Write your first →");
      assert.equal(await next.getAttribute("href"), "newsletters.html");
      await centreTap(page, page.locator('[data-item="epk"] [data-action="edit"]').first(), `${who} Edit EPK`, touch);
      await page.waitForURL(/epk\.html\?epk=eroticon-tekno$/, { timeout: 10000 });
      if (width === 390) await page.goBack();
      assert.deepEqual(errors, [], `${who}: no page errors`);
      await context.close();
    }
    // A sent newsletter: its counts and whether it is in Mix.
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
      const page = await context.newPage();
      await serve(page);
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        const body = url.pathname === "/me/dashboard" ? { ...DASH(30), layout: null } : url.pathname === "/fans/newsletter/history" ? { newsletters: [{ id: "n1", subject: "Seven Judges", sent: 40, opens: 22, tapped: 9, unsubs: 1, mix: true, createdAt: "2026-12-10T10:00:00Z", finishedAt: "2026-12-10T10:05:00Z" }] } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator('[data-item="news"]').waitFor({ timeout: 15000 });
      assert.equal(await page.locator("#dashNews").textContent(), "Your newsletters (1)");
      assert.match(await page.locator('[data-item="news"]').textContent(), /Seven Judges.*40 sent · 22 opened · 9 taps · 1 unsubscribed · In Mix/);
      assert.equal(await page.locator('[data-item="news"]').getAttribute("href"), "newsletters.html");
      await context.close();
    }

    // Arrange your CP (part f): the member's order, pins and hides; Manage can't be hidden; reset; the server's saved
    // layout is used as it is and never rearranged; when the server can't save, this phone keeps it.
    for (const lang of ["en", "it"]) for (const width of [320, 360, 390, 430, 1280]) {
      const touch = width < 900, who = `arrange ${lang} ${width}px`, L = LABELS[lang];
      const context = await browser.newContext({ viewport: { width, height: 844 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage(), posted = [], errors = [];
      await page.clock.setFixedTime(new Date("2026-12-12T20:00:00Z"));
      page.on("pageerror", error => errors.push(error.message));
      await serve(page);
      let serverSaves = width !== 430;
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        if (url.pathname === "/me/dashboard" && route.request().method() === "POST") {
          posted.push(JSON.parse(route.request().postData()));
          return serverSaves ? route.fulfill({ status: 200, contentType: "application/json", headers, body: "{}" }) : route.fulfill({ status: 404, contentType: "application/json", headers, body: '{"error":"Not found"}' });
        }
        // 430px: a server that doesn't keep layouts yet (no layout field).
        const body = url.pathname === "/me/dashboard" ? (serverSaves ? { ...DASH(30), layout: { order: ["manage", "presence", "campaigns"], hidden: [], pinned: [], seen: ["presence", "campaigns", "manage"] } } : DASH(30)) : url.pathname === "/me/campaigns" ? CAMPAIGNS : url.pathname === "/booking-pipeline" ? { stats: { sent: 18, opened: 11, replied: 4, booked: 1 } } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-panel]").first().waitFor({ timeout: 15000 });
      const order = () => page.evaluate(() => [...document.querySelectorAll("[data-panel]")].map(node => node.dataset.panel));
      const start = serverSaves ? ["manage", "presence", "campaigns"] : ["campaigns", "presence", "manage"];
      assert.deepEqual(await order(), start, `${who}: ${serverSaves ? "the saved order, as it is" : "suggested order"}`);
      await centreTap(page, page.locator(".dash__arrange"), `${who} Arrange`, touch);
      await page.locator(".dash__tool").first().waitFor();
      const tools = await page.evaluate(() => [...document.querySelectorAll("[data-panel]")].map(node => [node.dataset.panel, [...node.querySelectorAll(".dash__tool")].map(button => [button.dataset.tool, button.disabled, Math.round(button.getBoundingClientRect().height)]), Boolean(node.querySelector(".dash__always"))]));
      const manage = tools.find(entry => entry[0] === "manage");
      assert.ok(!manage[1].some(tool => tool[0] === "hide") && manage[2], `${who}: Manage can move but never be hidden`);
      for (const [, list] of tools) for (const [name, , height] of list) assert.ok(height >= 44, `${who}: ${name} is 44px (${height})`);
      assert.equal(tools[0][1].find(tool => tool[0] === "up")[1], true, `${who}: the first panel can't move up`);
      // Move presence up one.
      const before = await order(), at = before.indexOf("presence");
      await centreTap(page, page.locator('[data-panel="presence"] [data-tool="up"]'), `${who} Move presence up`, touch);
      await page.waitForFunction(at => document.querySelectorAll("[data-panel]")[at - 1]?.dataset.panel === "presence", at);
      const moved = [...before]; [moved[at - 1], moved[at]] = [moved[at], moved[at - 1]];
      assert.deepEqual(await order(), moved, `${who}: moved up`);
      assert.deepEqual(posted.at(-1).layout.order, moved, `${who}: the new order is saved`);
      // Pin campaigns: it goes to the top and says so.
      await centreTap(page, page.locator('[data-panel="campaigns"] [data-tool="pin"]'), `${who} Pin campaigns`, touch);
      await page.waitForFunction(() => document.querySelector("[data-panel]")?.dataset.panel === "campaigns");
      assert.deepEqual(posted.at(-1).layout.pinned, ["campaigns"], `${who}: pinned is saved`);
      assert.equal(await page.locator('[data-panel="campaigns"] [data-tool="pin"]').getAttribute("aria-pressed"), "true");
      assert.match(await page.locator('[data-panel="campaigns"] .dash__title').textContent(), new RegExp(lang === "it" ? "Fissato" : "Pinned"));
      // Hide presence: it leaves and waits under Add to your CP.
      await centreTap(page, page.locator('[data-panel="presence"] [data-tool="hide"]'), `${who} Hide presence`, touch);
      await page.locator('.dash__add-row[data-add="presence"]').waitFor();
      assert.deepEqual(await order(), ["campaigns", "manage"], `${who}: hidden`);
      assert.deepEqual(posted.at(-1).layout.hidden.filter(name => ["presence", "campaigns", "manage"].includes(name)), ["presence"], `${who}: presence is saved as hidden`);
      await savedLine(page, serverSaves ? (lang === "it" ? "Salvato nel tuo account." : "Saved to your account.") : (lang === "it" ? "Salvato su questo telefono. Gli altri dispositivi lo avranno dopo il prossimo aggiornamento di DanzStak." : "Saved on this phone. Your other devices get it after DanzStak's next update."));
      assert.equal(await page.locator('#dashStatus').textContent(), serverSaves ? (lang === "it" ? "Salvato nel tuo account." : "Saved to your account.") : (lang === "it" ? "Salvato su questo telefono. Gli altri dispositivi lo avranno dopo il prossimo aggiornamento di DanzStak." : "Saved on this phone. Your other devices get it after DanzStak's next update."), `${who}: says where it was saved`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `cp-arrange-${lang}-${width}.png`), fullPage: true });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, `${who}: no sideways scroll (${overflow}px)`);
      // A reload keeps the member's layout (from the account, or this phone when the server can't keep it yet).
      if (!serverSaves) {
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.locator("[data-panel]").first().waitFor({ timeout: 15000 });
        assert.deepEqual(await order(), ["campaigns", "manage"], `${who}: this phone keeps it until the server can`);
      }
      // Reset to suggested.
      serverSaves = true;
      await centreTap(page, page.locator(".dash__reset"), `${who} Reset`, touch);
      await page.waitForFunction(() => !document.querySelector(".dash__reset"));
      assert.deepEqual(posted.at(-1), { reset: true }, `${who}: reset clears the saved layout`);
      assert.deepEqual(await order(), ["campaigns", "presence", "manage"], `${who}: back to suggested`);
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

    // The profile: CP (Control Panel) first in your own row, never on someone else's.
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
        return { exists: Boolean(link), visible: Boolean(link && !link.hidden && link.getBoundingClientRect().width), first: shown[0] === link, href: link?.getAttribute("href"), name: link?.getAttribute("aria-label") || "", text: link?.textContent.trim() };
      });
      assert.ok(row.exists, `${who}: the button exists in the row`);
      if (own) {
        assert.ok(row.visible && row.first, `${who}: CP shows first in your own row (${JSON.stringify(row)})`);
        assert.equal(row.href, "dashboard.html");
        assert.equal(row.name, "Control Panel", `${who}: named Control Panel`);
        assert.equal(row.text, "CP", `${who}: reads CP`);
        await centreTap(page, page.locator(".profile-actions .profile-dashboard"), `${who} CP`, touch);
        await page.waitForURL(/dashboard\.html$/, { timeout: 10000 });
      } else assert.equal(row.visible, false, `${who}: never on someone else's profile`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Your Control Panel: ok (320/360/390/430/1280, Day/Night, en+it: suggested order from your records, arrange (move, pin, hide, add, reset) saved on the account or this phone, Manage never hidden; presence with --, period pills, Manage rows open their screens; signed out to sign-in; CP first on your own profile only).");
})().catch(error => { console.error(error); process.exitCode = 1; });
