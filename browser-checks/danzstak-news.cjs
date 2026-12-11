"use strict";
// DanzStak News sign-up (owner 9 Dec 2026: "danzstak should be putting out a newsletter every 7-10 days"; opted-in only).
// Mix at 320/360/390/430/1280px in English and Italian: a signed-in member not on the list sees one card in Mix that never moves the posts on screen;
// a centre tap on Yes joins DanzStak's list (POST /fans/join, member "danzstak") and the card says so; the next visit asks
// nothing; Not now hides it and it isn't asked again; a member already on the list never sees it; signed out, nothing.
// Edit profile has a DanzStak news switch: on, off. 44px targets, nothing sideways, no page errors.
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { chromium } = require("playwright");
// The check serves the site's own files itself, so it needs no page server.
const baseUrl = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const root = path.join(__dirname, "..");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111";
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const output = path.join(__dirname, "..", "docs", "screenshots", "danzstak-news");

async function open(browser, width, locale, state) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, locale, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, timezoneId: state.tz || "Europe/London" });
  await context.addInitScript(language => { try { localStorage.setItem("danzstak_language", language); } catch {} }, locale.slice(0, 2));
  const page = await context.newPage(), errors = [], calls = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${baseUrl}/**`, route => {
    const local = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!local.startsWith(root) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname;
    if (p.startsWith("/fans/")) {
      calls.push({ method: request.method(), path: p, query: url.search, body: request.postData() ? JSON.parse(request.postData()) : null });
      if (state.signedOut) return route.fulfill(json({ error: "Sign in first." }, 401));
      if (p === "/fans/join") { if (state.off) return route.fulfill(json({ joined: false, off: true, act: "DanzStak" })); state.joined = true; return route.fulfill(json({ joined: true, act: "DanzStak" })); }
      if (p === "/fans/me" && request.method() === "POST") { state.joined = false; return route.fulfill(json({ joined: false, act: "DanzStak" })); }
      if (p === "/fans/me") return route.fulfill(json({ joined: state.joined, off: Boolean(state.off), act: "DanzStak" }));
      return route.fulfill(json({}));
    }
    const body = p === "/auth/session" ? (state.signedOut ? { authenticated: false } : { authenticated: true, user: { sub: me, email: "a@example.test" } })
      : p === "/profiles" ? { profile: { memberId: me, name: "Night Shift", handle: "nightshift", isOwner: true, cloudProfile: true } }
      : p === "/secure-posts" ? { posts: [] } : p === "/stories" ? { stories: [], reels: [] } : p === "/settings/posts" ? { hiddenPostIds: [] } : {};
    return route.fulfill(json(body));
  });
  return { context, page, errors, calls };
}
async function tapCentre(page, locator, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, `${what}: 44px (got ${box && box.height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const hit = document.elementFromPoint(px, py); return hit === node || node.contains(hit); }, [x, y]), `${what}: its centre reaches it`);
  await page.mouse.click(x, y);
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const locale of ["en-GB", "it-IT"]) {
      const where = `${width}px ${locale}`, italian = locale.startsWith("it");
      // NEWS-ALL: outside Europe a member who was never on the list is added (auto) and told once how to stop.
      {
        const state = { joined: false, tz: "America/Los_Angeles" };
        const { context, page, errors, calls } = await open(browser, width, locale, state);
        await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        const note = page.locator(".ds-news-card--note");
        await note.waitFor({ timeout: 15000 });
        const join = calls.find(call => call.path === "/fans/join");
        assert.equal(join?.body?.auto, true, `${where}: an automatic join, never over a member who stopped`);
        assert.equal(await note.locator(".ds-news-card__title").textContent(), italian ? "Ricevi le notizie di DanzStak" : "You get DanzStak news", `${where}: told in the member's language`);
        assert.match(await note.textContent(), italian ? /Modifica profilo/ : /Edit profile → DanzStak news/, `${where}: says how to stop`);
        assert.equal(await page.locator(".ds-news-card__yes").count(), 0, `${where}: no question outside Europe`);
        assert.equal(await sideways(page), false, `${where}: nothing sideways (note)`);
        if (width === 390) await page.screenshot({ path: path.join(output, `mix-auto-390-${locale.slice(0, 2)}.png`) });
        await tapCentre(page, note.locator(".ds-news-card__no"), `${where}: OK`);
        assert.equal(await note.count(), 0, `${where}: OK closes it`);
        await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForTimeout(800);
        assert.equal(await page.locator(".ds-news-card").count(), 0, `${where}: told once`);
        assert.deepEqual(errors, [], `${where}: no page errors (auto)`);
        await context.close();
      }
      // A member who stopped stays off: no join, nothing shown, in or out of Europe.
      for (const tz of ["America/New_York", "Europe/Rome"]) {
        const state = { joined: false, off: true, tz };
        const { context, page, calls } = await open(browser, width, locale, state);
        await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => document.getElementById("feed")); await page.waitForTimeout(1200);
        assert.equal(calls.filter(call => call.path === "/fans/join").length, 0, `${where} ${tz}: never added back`);
        assert.equal(await page.locator(".ds-news-card").count(), 0, `${where} ${tz}: nothing asked`);
        await context.close();
      }
      // Yes: joins, then the next visit asks nothing.
      {
        const state = { joined: false };
        const { context, page, errors, calls } = await open(browser, width, locale, state);
        await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        const card = page.locator(".ds-news-card");
        await card.waitFor({ timeout: 15000 });
        assert.equal(await card.locator(".ds-news-card__title").textContent(), italian ? "Vuoi le notizie di DanzStak?" : "Get DanzStak news?", `${where}: asks in the member's language`);
        // Never moving what is on screen: above Mix when no post has drawn, else after the posts in view.
        assert.ok(await card.evaluate(node => { const feed = document.getElementById("feed"), next = node.nextElementSibling; return next === feed && !feed.querySelector(".post") || node.previousElementSibling === feed || (next?.classList.contains("post") && next.getBoundingClientRect().top >= node.getBoundingClientRect().bottom - 1); }), `${where}: the card sits in Mix without moving the posts on screen`);
        assert.equal(await sideways(page), false, `${where}: nothing sideways`);
        if (width === 390) await page.screenshot({ path: path.join(output, `mix-card-390-${locale.slice(0, 2)}.png`) });
        await tapCentre(page, card.locator(".ds-news-card__yes"), `${where}: Yes`);
        await page.waitForFunction(() => document.querySelector(".ds-news-card__line")?.textContent);
        const join = calls.find(call => call.path === "/fans/join");
        assert.deepEqual({ member: join?.body?.member, method: join?.method }, { member: "danzstak", method: "POST" }, `${where}: joins DanzStak's list`);
        assert.equal(await card.locator(".ds-news-card__title").textContent(), italian ? "Sei nella lista di DanzStak." : "You're on DanzStak's list.", `${where}: says so`);
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1500);
        assert.equal(await page.locator(".ds-news-card").count(), 0, `${where}: not asked again`);
        assert.deepEqual(errors, [], `${where}: no page errors`);
        await context.close();
      }
      // Not now: hidden and not asked again. Already on the list or signed out: never shown.
      {
        const state = { joined: false };
        const { context, page, calls } = await open(browser, width, locale, state);
        await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        await page.locator(".ds-news-card").waitFor({ timeout: 15000 });
        await tapCentre(page, page.locator(".ds-news-card__no"), `${where}: Not now`);
        assert.equal(await page.locator(".ds-news-card").count(), 0, `${where}: Not now hides it`);
        assert.equal(calls.some(call => call.path === "/fans/join"), false, `${where}: Not now joins nothing`);
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1500);
        assert.equal(await page.locator(".ds-news-card").count(), 0, `${where}: Not now is remembered`);
        await context.close();
      }
      if (width === 390) for (const state of [{ joined: true }, { signedOut: true }]) {
        const { context, page } = await open(browser, width, locale, state);
        await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(2000);
        assert.equal(await page.locator(".ds-news-card").count(), 0, `${where}: no card when ${state.joined ? "already on the list" : "signed out"}`);
        await context.close();
      }
    }
    // The switch (Edit profile renders [data-danzstak-news]): on, then off.
    for (const locale of ["en-GB", "it-IT"]) {
      const italian = locale.startsWith("it"), state = { joined: false };
      const { context, page, errors, calls } = await open(browser, 390, locale, state);
      await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
      await page.evaluate(() => { const box = document.createElement("div"); box.setAttribute("data-danzstak-news", ""); document.body.prepend(box); });
      const button = page.locator(".ds-news-switch__button");
      await page.waitForFunction(() => document.querySelector(".ds-news-switch__button")?.getAttribute("aria-pressed") === "false");
      assert.equal(await button.textContent(), italian ? "Ricevi le notizie di DanzStak" : "Get DanzStak news");
      await tapCentre(page, button, `${locale}: switch on`);
      await page.waitForFunction(() => document.querySelector(".ds-news-switch__button")?.getAttribute("aria-pressed") === "true");
      await tapCentre(page, button, `${locale}: switch off`);
      await page.waitForFunction(() => document.querySelector(".ds-news-switch__button")?.getAttribute("aria-pressed") === "false");
      assert.ok(calls.some(call => call.path === "/fans/me" && call.method === "POST" && call.body?.member === "danzstak"), `${locale}: off leaves DanzStak's list`);
      assert.deepEqual(errors, [], `${locale}: no page errors`);
      await context.close();
    }
    console.log("DanzStak News sign-up passed at 320-1280px in English and Italian: one card in Mix that never moves the posts on screen, Yes joins DanzStak's list and isn't asked again, Not now is remembered, no card when on the list or signed out; the Edit profile switch turns it on and off.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
