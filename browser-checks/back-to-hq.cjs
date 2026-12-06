"use strict";
// Owner 2026-12-03, on the EPK builder: "When I am on this page and hit the back button on the phone it takes me out of the
// app it needs to take me back". At 360/390px this fails unless: the EPK builder, Booking and My shop opened with no DanzStak
// page before them (the app reopened there, or Stripe sent the artist back) go Back to their tab (Music HQ, Bazaar) inside
// DanzStak; opened from Mix, Back still returns to Mix; a shared public EPK (?id=) keeps the browser's own Back.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

async function open(browser, width, { installed = false, realFeed = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
  // The installed app (display-mode: standalone), where the phone's Back used to close DanzStak.
  if (installed) await context.addInitScript(() => { const real = window.matchMedia.bind(window); window.matchMedia = query => /display-mode:\s*standalone/.test(query) ? { matches: true, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : real(query); });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${baseUrl}/**`, route => {
    const url = new URL(route.request().url()), name = url.pathname.split("/").pop();
    // Stand-ins that say where Back landed (the real pages need the whole API).
    if (name === "feed.html" && !realFeed) return route.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><title>Mix</title><p id="landed">${url.search}</p><a id="go" href="epk.html">EPK</a>` });
    if (name === "bazaar.html") return route.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><title>Bazaar</title><p id="landed">bazaar</p>` });
    if (url.hostname === "outside.test") return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Outside</title><p id='landed'>outside</p>" });
    const file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://outside.test/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Outside</title><p id='landed'>outside</p><a id='go' href='#'>go</a>" }));
  await page.route("https://api.danzstak.com/**", route => {
    const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...headers, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session" || p === "/auth/refresh") return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }) });
    if (p === "/epk/public/shared") return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify({ kit: { artistName: "Night Shift" } }) });
    return route.fulfill({ status: 200, contentType: "application/json", headers, body: "{}" });
  });
  return { context, page, errors };
}
const landed = page => page.waitForSelector("#landed", { timeout: 10000 }).then(node => node.textContent());

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: "msedge" });
  try {
    for (const width of [360, 390]) {
      // Opened cold (the app reopened there, or back from Stripe): Back goes to the page's tab, inside DanzStak.
      for (const [start, expected] of [["epk.html", "?view=hq"], ["epk.html?epk=main&ai-epk=paid", "?view=hq"], ["booking.html", "?view=hq"], ["store.html?manage=1", "bazaar"]]) {
        const { context, page, errors } = await open(browser, width);
        await page.goto(`${baseUrl}/${start}`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => history.state?.dsBackTop === true, null, { timeout: 10000 });
        await page.waitForTimeout(300);
        await page.goBack();
        assert.equal(await landed(page), expected, `${width}px ${start}: Back left DanzStak`);
        assert.deepEqual(errors, [], `${width}px ${start}: page errors`);
        await context.close();
      }
      // Opened from Mix: Back returns to Mix as it always did, once.
      {
        const { context, page } = await open(browser, width);
        await page.goto(`${baseUrl}/feed.html?view=feed`); await page.click("#go");
        await page.waitForURL(/epk\.html/); await page.waitForTimeout(500);
        assert.notEqual(await page.evaluate(() => history.state?.dsBackTop), true, `${width}px: guarded though opened from Mix`);
        await page.goBack();
        assert.equal(await landed(page), "?view=feed", `${width}px: Back from Mix's EPK`);
        await context.close();
      }
      // A shared public EPK opened from outside keeps the browser's own Back.
      {
        const { context, page } = await open(browser, width);
        await page.goto("https://outside.test/"); await page.goto(`${baseUrl}/epk.html?id=shared`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(800);
        await page.goBack();
        assert.equal(await landed(page), "outside", `${width}px: a public EPK's Back was taken over`);
        await context.close();
      }
      // Installed app (owner 2026-12-06: "the back button should act as the back on a computer"): any page opened on its own
      // goes Back to its tab, never out of DanzStak.
      for (const [start, expected] of [["profile.html", "?view=feed&menu=1"], ["product.html?id=x", "bazaar"]]) {
        const { context, page } = await open(browser, width, { installed: true });
        await page.goto(`${baseUrl}/${start}`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => history.length >= 3, null, { timeout: 10000 }); // the step under it (profile rewrites the state to #posts)
        await page.waitForTimeout(500);
        await page.goBack();
        assert.equal(await landed(page), expected, `${width}px installed ${start}: Back left DanzStak`);
        await context.close();
      }
      // Installed app on Mix: the first Back stays and says so; the second one leaves.
      {
        const { context, page } = await open(browser, width, { installed: true, realFeed: true });
        await page.goto("https://outside.test/"); await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => history.state?.dsBackTop === true, null, { timeout: 10000 });
        await page.goBack(); await page.waitForTimeout(400);
        assert.match(page.url(), /feed\.html/, `${width}px installed Mix: the first Back left DanzStak`);
        assert.match(await page.evaluate(() => document.body.innerText), /Press back again to leave DanzStak/, `${width}px installed Mix: no word that the next Back leaves`);
        await page.goBack();
        assert.equal(await landed(page), "outside", `${width}px installed Mix: the second Back stayed`);
        await context.close();
      }
      // In a browser tab Mix keeps the browser's Back (a visitor from another site goes back there at once).
      {
        const { context, page } = await open(browser, width, { realFeed: true });
        await page.goto("https://outside.test/"); await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(800);
        await page.goBack();
        assert.equal(await landed(page), "outside", `${width}px browser tab Mix: Back was taken over`);
        await context.close();
      }
    }
  } finally { await browser.close(); }
  console.log("Back to HQ: the EPK builder, Booking and My shop opened cold go Back to their tab inside DanzStak; from Mix Back is unchanged; a public EPK keeps the browser's Back; in the installed app every page goes Back inside DanzStak and Mix asks for a second Back to leave (360/390px).");
})().catch(error => { console.error(error); process.exit(1); });
