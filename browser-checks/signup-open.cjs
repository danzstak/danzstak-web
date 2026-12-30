"use strict";
// Sign-up is always open (owner 26 Dec 2026: "remove the 250 limit"; 29 Dec: "there should be no wait-list"). On the
// landing page, signed out, at 320/360/390/430px with touch:
// - Sign Up and the agreement box show, with the founding gift line above Sign Up, and the visit's ?src= goes along;
// - even if the server ever said "full", or a sign-in came back with ?signup=full, Sign Up still shows and no waitlist
//   box or email field appears; Log In stays; nothing overflows sideways;
// - an Italian visitor sees Sign Up the same way.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/signup-open");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

async function open(browser, { width, height, lang = "en-US", placesOpen, query = "" }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: lang, serviceWorkers: "block" });
  await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
  const page = await context.newPage(), errors = [], joined = [], signups = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const url = new URL(route.request().url());
    const file = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(process.cwd()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS" };
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), pathname = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (pathname === "/auth/session") return route.fulfill({ status: 401, contentType: "application/json", headers: cors, body: JSON.stringify({ authenticated: false }) });
    if (pathname === "/signup/status") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(placesOpen ? { open: true, left: 219 } : { open: false, left: 0 }) });
    if (pathname === "/auth/legal-acceptance") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: "{}" });
    if (pathname === "/auth/signup") { signups.push(request.url()); return route.fulfill({ status: 200, contentType: "text/html", body: "<p>signup</p>" }); }
    if (pathname === "/waitlist") { joined.push(request.postDataJSON()); return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ joined: true }) }); }
    return route.fulfill({ status: 404, contentType: "application/json", headers: cors, body: "{}" });
  });
  await page.goto(`${base}/${query}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !document.getElementById("loginBtn").hidden, null, { timeout: 15000 });
  return { context, page, errors, joined, signups };
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  try {
    for (const [width, height] of [[320, 700], [360, 800], [390, 844], [430, 932]]) {
      for (const scene of ["open", "full", "returned-full", "italian"]) {
        const name = `${scene} ${width}px`;
        const view = await open(browser, { width, height, lang: scene === "italian" ? "it-IT" : "en-US", placesOpen: scene !== "full", query: scene === "returned-full" ? "?signup=full&src=Shop" : scene === "open" ? "?src=tiktok" : "" });
        const { page } = view;
        try {
          await page.waitForTimeout(600);
          assert.equal(await page.locator("#waitlist, #waitlistEmail").count(), 0, "no waitlist box on the page");
          assert.ok(await page.locator("#signupBtn").isVisible() && await page.locator("#legalConsent").isVisible(), "Sign Up and the agreement show");
          assert.ok(await page.locator("#loginBtn").isVisible(), "members can log in");
          assert.ok(!/Testing is full|waitlist|lista d'attesa/i.test(await page.locator("body").innerText()), "no waitlist words");
          if (scene !== "full") {
            // That places are open (no count: owner 2026-12-15, "no numbers in print"), right above Sign Up.
            await page.waitForSelector("#signupPlaces:not([hidden])", { timeout: 8000 });
            // FOUNDING-GIFT (owner 2026-12-17): the line offers the founding member gift; no count, no price.
            if (scene !== "italian") assert.equal((await page.locator("#signupPlaces").textContent()).trim(), "Founding members get a free AI EPK and AI profile. Sign up free.");
            const [p, b] = [await page.locator("#signupPlaces").boundingBox(), await page.locator("#signupBtn").boundingBox()];
            assert.ok(p.y + p.height <= b.y + 1, "the gift line sits above Sign Up");
          }
          // GROWTH part 3: the visit's ?src= goes along with Sign Up, so the server counts the new account under it.
          if (width === 390 && (scene === "open" || scene === "returned-full")) {
            await page.locator("#legalAgreement").check();
            await page.locator("#signupBtn").click();
            await page.waitForFunction(() => location.pathname === "/auth/signup" || document.body.textContent.trim() === "signup", null, { timeout: 8000 }).catch(() => {});
            await page.waitForTimeout(300);
            assert.equal(view.signups.length, 1, "Sign Up went to the server once");
            assert.equal(new URL(view.signups[0]).searchParams.get("src"), scene === "open" ? "tiktok" : "shop", "Sign Up carries the visit's src");
          } else if (width === 360) await page.screenshot({ path: path.join(output, `${scene}-${width}.png`) });
          assert.equal(view.joined.length, 0, "nothing is ever sent to the waitlist");
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "nothing overflows sideways");
          assert.deepEqual(view.errors, [], "no page errors");
          console.log(`PASS ${name}`);
        } catch (error) { failures.push(`${name}: ${error.message}`); console.error(`FAIL ${name}: ${error.message}`); }
        await view.context.close();
      }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("signup open: ok");
})();
