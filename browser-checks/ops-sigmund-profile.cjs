"use strict";
// Admin → Sigmund → Sigmund's profile (SIGMUND-OWN-PROFILE; infrastructure/auth-api/sigmund-profile.mjs). At
// 320/360/390/430 (touch) and 1280, English and Italian, fixtures only: closed on load; nobody holds the username; one tap
// says which account is his and sends that one id; his last and next post; Pause and Start; Remove takes two taps; hidden
// for anyone who isn't an owner; 44px, nothing off the screen, no page errors.
// Edge can measure a 44px button as 43.99995: compare to the hundredth of a pixel.
const hundredth = value => Math.round(value * 100) / 100;
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ops-sigmund-profile");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ID = "11111111-1111-4111-8111-111111111111", POST = "22222222-2222-4222-8222-222222222222";

async function open(browser, { width, lang, start, status = 200 }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  let state = start;
  const connected = { connected: true, on: true, accountId: ID, asked: 12, last: { postId: POST, at: "2026-12-26T20:00:00Z", url: `https://danzstak.com/feed.html#post-${POST}` }, next: { at: "2026-12-28T19:00:00Z", text: "Looking for a gig? I found an open call:\n• Riverside Fest open stage, Leeds, UK (apply by February 10)\n\nSee them all: https://danzstak.com/booking.html?tab=calls" } };
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" };
    const reply = (data, code = 200) => route.fulfill({ status: code, headers: cors, body: JSON.stringify(data) });
    if (url.hostname === "api.danzstak.com") {
      if (request.method() === "OPTIONS") return reply({});
      if (url.pathname === "/ops/me") return reply({ owner: true });
      if (url.pathname === "/ops/sigmund" && request.method() === "POST") {
        const body = JSON.parse(request.postData() || "{}"); posts.push(body);
        if (body.action === "own-profile-connect") state = connected;
        if (body.action === "own-profile-off") state = { ...state, on: false };
        if (body.action === "own-profile-on") state = { ...state, on: true };
        if (body.action === "own-profile-remove") state = { ...state, last: { ...state.last, postId: "" } };
        return reply(state);
      }
      if (url.pathname === "/ops/sigmund") return url.searchParams.get("view") === "own-profile" ? reply(state, status) : reply({ enabled: false, switchedAt: "", connectors: [], tasks: [], today: { searches: 0, usd: 0 }, caps: { brave: 400, usd: 15 } });
      return reply({ authenticated: false, error: "Authentication required." }, 401);
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/ops.html#sigmund`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts };
}
async function centreTap(page, locator, touch) {
  const handle = await locator.elementHandle();
  // The kit shrinks a button to .97 while a finger is on it, and a touch holds it about 150 ms: measure it once it is back at rest.
  await handle.evaluate(async node => { const pressed = () => node.getAnimations().length > 0 || !["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(getComputedStyle(node).transform); for (let tries = 0; tries < 60 && pressed(); tries += 1) await new Promise(done => setTimeout(done, 50)); });
  const at = await handle.evaluate(node => { node.scrollIntoView({ block: "center" }); const r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, ok: Boolean(hit && (hit === node || node.contains(hit))) }; });
  assert.ok(at.ok, "its centre reaches it"); assert.ok(hundredth(at.w) >= 44 && hundredth(at.h) >= 44, `44px: ${at.w}x${at.h}`);
  if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
}
const settle = async (page, test) => { for (let tries = 0; tries < 60; tries += 1) { if (await test()) return true; await page.waitForTimeout(50); } return false; };

async function one(browser, width, lang) {
  const label = `${width}px ${lang}`, touch = width < 900, say = (en, italian) => lang === "it" ? italian : en;
  const wide = async (page, where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: ${where} stays on the screen`);
  const none = await open(browser, { width, lang, start: { connected: false, candidate: null } });
  await none.page.waitForSelector("#opsSigOwn:not([hidden])"); assert.equal(await none.page.textContent("#opsSigOwnSummary"), say("No account yet", "Ancora nessun account"));
  assert.equal(await none.page.locator("#opsSigOwnBox button").count(), 0); await none.context.close();

  const { context, page, errors, posts } = await open(browser, { width, lang, start: { connected: false, candidate: { id: ID, email: "a.very.long.address.for.the.act+sigmund@example.test", joined: "2026-12-24T20:00:00Z" } } });
  await page.waitForSelector("#opsSigOwn:not([hidden])");
  assert.equal(await page.textContent("#opsSigOwnTitle"), say("Sigmund's profile", "Il profilo di Sigmund")); assert.equal(await page.isVisible("#opsSigOwnBody"), false, `${label}: closed on load`);
  await centreTap(page, page.locator("#opsSigOwnToggle"), touch); assert.equal(await page.isVisible("#opsSigOwnBody"), true);
  const box = page.locator("#opsSigOwnBox"), tapOn = name => centreTap(page, box.getByRole("button", { name, exact: true }), touch), shows = async text => assert.ok(await settle(page, async () => (await box.textContent()).includes(text)), `${label}: ${text}`);
  await shows("example.test"); await wide(page, "the question"); assert.equal(posts.length, 0);
  if ([320, 390, 1280].includes(width)) await page.locator("#opsSigOwn").screenshot({ path: path.join(output, `ask-${width}-${lang}.png`) });
  await tapOn(say("Yes, this is Sigmund", "Sì, è Sigmund")); await shows(say("Friend requests sent: 12", "Richieste di amicizia inviate: 12")); await shows("Riverside Fest"); await wide(page, "his posts");
  assert.equal(await box.locator("a").first().getAttribute("href"), `/profile.html?member=${ID}`);
  for (const node of await box.locator("a, button").all()) assert.ok(hundredth((await node.boundingBox()).height) >= 44, `${label}: 44px`);
  if ([320, 390, 1280].includes(width)) await page.locator("#opsSigOwn").screenshot({ path: path.join(output, `on-${width}-${lang}.png`) });
  await tapOn(say("Remove post", "Rimuovi il post")); await page.waitForTimeout(80); assert.equal(posts.length, 1, `${label}: one tap removes nothing`); await wide(page, "the second-tap words");
  await tapOn(say("Tap again to remove it", "Tocca di nuovo per rimuoverlo")); assert.ok(await settle(page, async () => await box.locator("a").count() === 1));
  await tapOn(say("Pause", "Pausa")); await shows(say("Paused", "In pausa")); await tapOn(say("Start", "Avvia")); assert.ok(await settle(page, async () => (await page.textContent("#opsSigOwnSummary")) === say("On", "Attivo")));
  assert.deepEqual(posts, [{ action: "own-profile-connect", accountId: ID }, { action: "own-profile-remove", postId: POST }, { action: "own-profile-off" }, { action: "own-profile-on" }]);
  assert.deepEqual(errors, [], label); await context.close();

  const other = await open(browser, { width, lang, start: {}, status: 403 }); await other.page.waitForTimeout(300);
  assert.equal(await other.page.isVisible("#opsSigOwn"), false, `${label}: hidden for anyone else`); await other.context.close();
  console.log(`ok ${label}`);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try { for (const width of [320, 360, 390, 430, 1280]) await Promise.all(["en", "it"].map(lang => one(browser, width, lang))); }
  finally { await browser.close(); }
  console.log("Sigmund's profile in Admin: ok (320/360/390/430/1280, English and Italian)");
})().catch(error => { console.error(error); process.exit(1); });
