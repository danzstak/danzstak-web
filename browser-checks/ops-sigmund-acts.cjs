"use strict";
// Admin → Sigmund → Sigmund Server (docs/tasks/88-sigmund-server-link.md). At 320/360/390/430 (touch) and 1280, English and Italian, fixtures only: closed on load;
// each band and how his laptop is; "this isn't the band" stops him in two taps and only here he is let go again; a refusal says so; hidden for anyone who isn't an
// owner and with an older server; 44px, nothing off the screen, no page errors.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), { chromium } = require("playwright"), hundredth = value => Math.round(value * 100) / 100;
const base = "https://review.danzstak.test", output = path.resolve("docs/screenshots/ops-sigmund-acts"), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ACTS = [{ act: "a1", band: "The Very Long Band Name Collective of Greater Manchester", laptop: "STAGE-LAPTOP", state: "on" }, { act: "a2", band: "Wrecking Hymn", laptop: "", state: "held" }];

async function open(browser, { width, lang, answer = { acts: ACTS }, status = 200 }) {
  const touch = width < 900, context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, hasTouch: touch, isMobile: touch, serviceWorkers: "block" }), errors = [], posts = []; let now = structuredClone(answer), fail = false;
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  await context.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" }, reply = (data, code = 200) => route.fulfill({ status: code, headers, body: JSON.stringify(data) });
    if (url.hostname === "api.danzstak.com") {
      if (request.method() === "OPTIONS") return reply({}); if (url.pathname === "/ops/me") return reply({ owner: true });
      if (url.pathname === "/ops/sigmund" && request.method() === "POST") { if (fail) return reply({ code: "TRY_AGAIN" }, 503); const body = JSON.parse(request.postData()); posts.push(body); now.acts = now.acts.map(act => act.act === body.act ? { ...act, state: body.action === "act-hold" ? "held" : "stopped" } : act); return reply(now); }
      if (url.pathname === "/ops/sigmund") return url.searchParams.get("view") === "machines" ? reply(now, status) : reply({ enabled: false, switchedAt: "", connectors: [], tasks: [], today: { searches: 0, usd: 0 }, caps: { brave: 400, usd: 15 } });
      return reply({ authenticated: false, error: "Authentication required." }, 401);
    }
    if (url.origin !== base) return route.abort(); const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    return local.startsWith(process.cwd()) && fs.existsSync(local) && !fs.statSync(local).isDirectory() ? route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) }) : route.fulfill({ status: 404, body: "" });
  });
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message)); await page.goto(`${base}/ops.html#sigmund`, { waitUntil: "domcontentloaded" }); return { context, page, errors, posts, refuse: on => { fail = on; } };
}
async function one(browser, width, lang) {
  const label = `${width}px ${lang}`, say = (en, it) => lang === "it" ? it : en, { context, page, errors, posts, refuse } = await open(browser, { width, lang }), box = page.locator("#opsSigActsBox"), has = text => box.filter({ hasText: text }).waitFor({ timeout: 6000 }).catch(() => assert.fail(`${label}: shows "${text}"`));
  const tap = async name => { const node = box.getByRole("button", { name, exact: true }).first(); await node.scrollIntoViewIfNeeded(); return width < 900 ? node.tap() : node.click(); }, fits = async () => { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: stays on the screen`); for (const node of await box.locator("button").all()) assert.ok(hundredth((await node.boundingBox()).height) >= 44, `${label}: 44px`); };
  await page.waitForSelector("#opsSigActs:not([hidden])"); assert.equal(await page.isVisible("#opsSigActsBody"), false, `${label}: closed on load`); assert.equal(await page.textContent("#opsSigActsSummary"), say("1 stopped for you to look at", "1 fermi da controllare"));
  await page.locator("#opsSigActsToggle").click(); await has(say("Stopped: this isn't the band", "Fermo: non è la band")); await fits(); await page.locator("#opsSigActs").screenshot({ path: path.join(output, `bands-${width}-${lang}.png`) });
  const hold = say(`Stop all work for ${ACTS[0].band}`, `Ferma tutto il lavoro per ${ACTS[0].band}`), sure = say("Tap again: everything stops now", "Tocca di nuovo: si ferma tutto ora");
  await tap(hold); assert.equal(posts.length, 0, `${label}: one tap stops nothing`); await fits(); refuse(true); await tap(sure); await has(say("That didn't work. Try again.", "Non ha funzionato. Riprova.")); refuse(false); await tap(hold); await tap(sure);
  await page.waitForFunction(() => /^2 /.test(document.getElementById("opsSigActsSummary").textContent)); await tap(say("I've checked, let him start again", "Ho controllato, può ripartire")); assert.equal(posts.length, 1); await tap(say(`Tap again: he works for ${ACTS[0].band} again`, `Tocca di nuovo: torna a lavorare per ${ACTS[0].band}`));
  await page.waitForFunction(() => /^1 /.test(document.getElementById("opsSigActsSummary").textContent)); assert.deepEqual(posts, [{ action: "act-hold", act: "a1" }, { action: "act-lift", act: "a1" }]); assert.deepEqual(errors, [], label); await context.close();
  for (const other of [{ status: 403 }, { answer: { tasks: [] } }]) { const seen = await open(browser, { width, lang, ...other }); await seen.page.waitForTimeout(300); assert.equal(await seen.page.isVisible("#opsSigActs"), false, `${label}: hidden`); await seen.context.close(); }
}
(async () => {
  fs.mkdirSync(output, { recursive: true }); const browser = await launch();
  try { for (const width of [320, 360, 390, 430, 1280]) await Promise.all(["en", "it"].map(lang => one(browser, width, lang))); } finally { await browser.close(); }
  console.log("Sigmund Server in Admin: ok (320/360/390/430/1280, English and Italian)");
})().catch(error => { console.error(error); process.exit(1); });
