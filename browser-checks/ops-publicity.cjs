"use strict";
// Admin → Sigmund → Publicity and Stop on Admin → Newsletters (SIGNAL-OFFICIAL; infrastructure/auth-api/official-publicity.mjs),
// and Take down on a DanzStak update's own page. At 320/360/390/430 (touch) and 1280, English and Italian, fixtures only:
// - the folder is closed on load and says what waits; a centre tap opens it;
// - the last update and newsletter with date, state, link and the next date allowed; what waits for the owner; a refusal;
// - Take down and Stop take two centre taps: one tap sends nothing; the second sends that one id;
// - Stop sits beside the newsletter going out under Campaign results, and only there;
// - the story page shows Take down to an owner and nothing to anyone else;
// - 44px, nothing off the screen, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const atRest = require("./at-rest.cjs");
const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ops-publicity");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const STORY = "mjx1a2b3c-0000000a", NEWS = "mjx1a2b3d-0000000b", LOADED = "mzl00e800-0000000c";

async function open(browser, { width, lang, owner = true, address = "/ops.html#sigmund", story = null }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  const publicity = {
    update: { last: { id: STORY, title: "What's new on DanzStak: Sigmund reads press kits and tells you what to fix", at: "2026-12-24T20:00:00Z", url: `https://danzstak.com/signal/${STORY}`, state: "published" }, attempt: { state: "refused", title: "A second one", why: "DanzStak's last update is less than 6 days old. The next one can go out Wednesday.", at: "2026-12-25T20:00:00Z" }, nextAt: "2026-12-30T20:00:00Z", waiting: [{ id: LOADED, title: "February's cover story, loaded ahead of the issue", at: "2027-02-01T08:00:00.000Z" }] },
    newsletter: { last: { id: NEWS, title: "New on DanzStak", at: "2026-12-24T21:00:00Z", url: "https://danzstak.com/news.html?a=x&n=y", state: "sending", sent: 40, total: 200, stoppedFor: "", canStop: true }, attempt: { state: "waiting", title: "Next week's DanzStak News", why: "The owner hasn't said yes", at: "2026-12-26T20:00:00Z" }, nextAt: "2026-12-30T21:00:00Z" }
  };
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" };
    const reply = (data, status = 200) => route.fulfill({ status, headers: cors, body: JSON.stringify(data) });
    if (url.hostname === "api.danzstak.com") {
      if (request.method() === "OPTIONS") return reply({});
      if (url.pathname === "/ops/me") return reply({ owner });
      if (url.pathname === "/ops/sigmund" && request.method() === "POST") {
        const body = JSON.parse(request.postData() || "{}"); posts.push(body);
        if (body.action === "publicity-take-down" && body.id === LOADED) publicity.update.waiting = [];
        else if (body.action === "publicity-take-down") publicity.update.last.state = "down";
        if (body.action === "publicity-stop") Object.assign(publicity.newsletter.last, { state: "stopped", stoppedFor: "owner", canStop: false });
        return reply(publicity);
      }
      if (url.pathname === "/ops/sigmund") return url.searchParams.get("view") === "publicity" ? reply(publicity) : reply({ enabled: false, switchedAt: "", connectors: [], tasks: [], today: { searches: 0, usd: 0 }, caps: { brave: 400, usd: 3 } });
      if (url.pathname === "/ops/campaigns") return reply({ campaigns: [], all: null, minGroup: 20, newsletters: [{ id: NEWS, status: "sending", canStop: true, subject: "New on DanzStak", sentAt: "2026-12-24T21:00:00Z", sent: 40, opens: 3, tapped: 1, unsubs: 0 }, { id: "old", status: "sent", canStop: false, subject: "December news", sentAt: "2026-12-10T19:00:00Z", sent: 120, opens: 40, tapped: 9, unsubs: 2 }] });
      return reply({ authenticated: false, error: "Authentication required." }, 401);
    }
    if (story && url.pathname === `/signal/${STORY}`) return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: story });
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}${address}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts };
}
async function centreTap(page, locator, touch) {
  const handle = await locator.elementHandle();
  await atRest(handle);
  const at = await handle.evaluate(node => { node.scrollIntoView({ block: "center" }); const r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, ok: Boolean(hit && (hit === node || node.contains(hit))) }; });
  assert.ok(at.ok, "its centre reaches it"); assert.ok(Math.round(at.w * 100) >= 4400 && Math.round(at.h * 100) >= 4400, `44px: ${at.w}x${at.h}`);
  if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
}
const settle = async (page, test) => { for (let tries = 0; tries < 60; tries += 1) { if (await test()) return true; await page.waitForTimeout(50); } return false; };

async function one(browser, width, lang, page0) {
  const label = `${width}px ${lang}`, touch = width < 900, it = lang === "it", say = (en, italian) => it ? italian : en;
  const wide = async (page, where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: ${where} stays on the screen`);
  const { context, page, errors, posts } = await open(browser, { width, lang });
  await page.waitForSelector("#opsSigPub:not([hidden])");
  assert.equal(await page.textContent("#opsSigPubTitle"), say("Publicity", "Pubblicità")); assert.equal(await page.textContent("#opsSigPubSummary"), say("Waiting for you", "Aspetta te"));
  assert.equal(await page.isVisible("#opsSigPubBody"), false, `${label}: closed on load`);
  await centreTap(page, page.locator("#opsSigPubToggle"), touch); assert.equal(await page.isVisible("#opsSigPubBody"), true, `${label}: a centre tap opens it`);
  const rows = page.locator("#opsSigPubList > li"), update = rows.nth(0), news = rows.nth(1);
  const has = async (row, pieces) => { const text = await row.textContent(); for (const piece of pieces) assert.ok(text.includes(piece), `${label}: "${piece}" in ${text}`); };
  await has(update, [say("The Signal update", "Aggiornamento su The Signal"), say("Refused", "Rifiutato"), say("less than 6 days old", "meno di 6 giorni"), say("Published", "Pubblicato"), "Sigmund reads press kits", say("The next one can go out Wed, Dec 30, 12:00 PM PST.", "Il prossimo può uscire")]);
  await has(news, ["DanzStak News", say("Waiting for you", "Aspetta te"), "Next week's DanzStak News", say("Going out", "In invio"), say("40 of 200 sent", "40 di 200 inviate")]);
  assert.equal(await update.locator("a").getAttribute("href"), `https://danzstak.com/signal/${STORY}`);
  assert.ok(await update.locator("a").evaluate(node => node.getBoundingClientRect().height >= 44)); await wide(page, "Publicity");
  // A story loaded ahead: its headline, when it goes out in San Francisco time, and Take down.
  await has(update, [say("Loaded, not out yet", "Caricati, non ancora usciti"), "February's cover story", say("Goes out Mon, Feb 1, 12:00 AM PST.", "Esce")]);
  if ([320, 390, 1280].includes(width)) await page.locator("#opsSigPub").screenshot({ path: path.join(output, `card-${width}-${lang}.png`) });
  const published = update.locator(":scope > .ops-sig__out-actions").first().locator("button");
  await centreTap(page, published, touch); await centreTap(page, news.locator("button"), touch); await page.waitForTimeout(80);
  assert.equal(posts.length, 0, `${label}: one tap does nothing`); assert.equal(await news.locator("button").textContent(), say("Tap again to stop", "Tocca di nuovo per fermare")); await wide(page, "the second-tap words");
  await centreTap(page, news.locator("button"), touch);
  assert.ok(await settle(page, async () => (await news.textContent()).includes(say("Stopped by you", "Fermata da te")))); assert.equal(await news.locator("button").count(), 0);
  await centreTap(page, published, touch); await centreTap(page, published, touch);
  assert.ok(await settle(page, async () => (await update.textContent()).includes(say("Taken down", "Rimosso")))); assert.equal(await update.locator("a, button").count(), 1, `${label}: only the loaded story's Take down is left`);
  await centreTap(page, update.locator("button"), touch); await centreTap(page, update.locator("button"), touch);
  assert.ok(await settle(page, async () => !(await update.textContent()).includes("February's cover story"))); assert.equal(await update.locator("a, button").count(), 0);
  assert.deepEqual(posts, [{ action: "publicity-stop", id: NEWS }, { action: "publicity-take-down", id: STORY }, { action: "publicity-take-down", id: LOADED }]);
  // Admin → Newsletters (Campaign results): Stop beside the one going out only.
  posts.length = 0;
  await page.evaluate(() => { const host = document.createElement("div"); host.id = "campHost"; document.querySelector("#opsSigmund").prepend(host); host.append(window.danzstakOpsCampaigns.section()); });
  await page.waitForSelector(".ops-camp__stop"); assert.equal(await page.locator(".ops-camp__stop").count(), 1);
  const stop = page.locator(".ops-camp__stop"), line = page.locator(".ops-camp__row").first();
  if ([320, 1280].includes(width)) await page.locator("#campHost").screenshot({ path: path.join(output, `stop-${width}-${lang}.png`) });
  await centreTap(page, stop, touch); assert.equal(posts.length, 0); await wide(page, "Newsletters"); await centreTap(page, stop, touch);
  assert.ok(await settle(page, async () => (await line.textContent()).includes(say("Stopped by you", "Fermata da te")))); assert.deepEqual(posts, [{ action: "publicity-stop", id: NEWS }]);
  assert.deepEqual(errors, [], label); await context.close();
  // The story's own page.
  const html = page0.replace('<html lang="en"', `<html lang="${lang}"`), given = { width, lang, address: `/signal/${STORY}`, story: html };
  const reader = await open(browser, { ...given, owner: false }); await reader.page.waitForTimeout(150);
  assert.equal(await reader.page.isVisible("#sgOfficial"), false, `${label}: a reader sees no Take down`); await reader.context.close();
  const own = await open(browser, given), down = own.page.locator("#sgOfficial button");
  await down.waitFor(); await centreTap(own.page, down, touch); assert.equal(own.posts.length, 0); assert.equal(await down.textContent(), say("Tap again to take it down", "Tocca di nuovo per rimuovere")); await wide(own.page, "the story");
  if (width === 390) await own.page.locator("#sgOfficial").screenshot({ path: path.join(output, `story-${width}-${lang}.png`) });
  await centreTap(own.page, down, touch); assert.ok(await settle(own.page, async () => (await own.page.textContent("#sgOfficial")).includes(say("Taken down", "Rimosso")))); assert.deepEqual(own.posts, [{ action: "publicity-take-down", id: STORY }]);
  assert.deepEqual(own.errors, [], label); await own.context.close();
  console.log(`ok ${label}`);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const S = await import(require("node:url").pathToFileURL(path.resolve("infrastructure/auth-api/signal.mjs")).href), v = value => ({ S: value });
  const page0 = S.articlePage(S.publicStory({ id: v(STORY), official: v("danzstak"), act: v("Sigmund for DanzStak"), headline: v("What's new on DanzStak"), body: v("Sigmund reads press kits.\n\nPaste yours."), city: v("San Francisco"), kind: v("news"), language: v("en"), link: v("https://danzstak.com/sigmund.html"), createdAt: v("2026-12-24T20:00:00Z"), updatedAt: v("2026-12-24T20:00:00Z") })).body.replaceAll("https://danzstak.com/assets/", `${base}/assets/`);
  const browser = await launch();
  try { for (const width of [320, 360, 390, 430, 1280]) await Promise.all(["en", "it"].map(lang => one(browser, width, lang, page0))); }
  finally { await browser.close(); }
  console.log("Publicity and Stop: ok (320/360/390/430/1280, English and Italian)");
})().catch(error => { console.error(error); process.exit(1); });
