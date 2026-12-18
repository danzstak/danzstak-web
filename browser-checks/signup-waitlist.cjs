"use strict";
// Doors open for 250 accounts (owner 2026-11-29). On the landing page, signed out, at 320/360/390/430px with touch:
// - places left: Sign Up and the agreement box show, no waitlist;
// - every place taken (the server says so, or a sign-in came back with ?signup=full): "Testing is full" with an email
//   field replaces Sign Up, Log In stays for members, nothing overflows sideways;
// - a wrong address is refused on the page; a centre tap on Join the waitlist sends the address once and says so;
// - an Italian visitor reads it in Italian.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/signup-waitlist");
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
      for (const scene of ["open", "full", "returned-full", "italian", "let-in"]) {
        const name = `${scene} ${width}px`;
        const view = await open(browser, { width, height, lang: scene === "italian" ? "it-IT" : "en-US", placesOpen: scene === "open" || scene === "returned-full", query: scene === "returned-full" ? "?signup=full&src=Shop" : scene === "open" ? "?src=tiktok" : scene === "let-in" ? `?pass=${"c".repeat(48)}` : "" });
        const { page } = view;
        try {
          if (scene === "let-in") {
            // The owner let this person in from the waitlist: their link's pass keeps Sign Up open on a full house
            // and goes along to the sign-up.
            await page.waitForTimeout(800);
            assert.ok(await page.locator("#waitlist").isHidden(), "no waitlist for someone let in");
            assert.ok(await page.locator("#signupBtn").isVisible(), "Sign Up shows");
            const target = new URL(await page.locator("#signupBtn").getAttribute("data-signup-url"));
            assert.equal(target.searchParams.get("pass"), "c".repeat(48), "Sign Up carries the pass");
            assert.equal(target.origin + target.pathname, "https://api.danzstak.com/auth/signup");
          } else if (scene === "open") {
            await page.waitForTimeout(600);
            assert.ok(await page.locator("#waitlist").isHidden(), "no waitlist while places are left");
            assert.ok(await page.locator("#signupBtn").isVisible() && await page.locator("#legalConsent").isVisible(), "Sign Up and the agreement show");
            // That places are still open (no count: owner 2026-12-15, "no numbers in print"), right above Sign Up (owner 2026-12-03: "do what it takes to get users").
            await page.waitForSelector("#signupPlaces:not([hidden])", { timeout: 8000 });
            // FOUNDING-GIFT (owner 2026-12-17): while places are open the line offers the founding member gift; no count, no price.
            assert.equal((await page.locator("#signupPlaces").textContent()).trim(), "Founding members get a free AI EPK and AI profile. Sign up free.");
            const [p, b] = [await page.locator("#signupPlaces").boundingBox(), await page.locator("#signupBtn").boundingBox()];
            assert.ok(p.y + p.height <= b.y + 1, "the count sits above Sign Up");
            // GROWTH part 3: the visit's ?src= goes along with Sign Up, so the server counts the new account under it.
            if (width === 390) {
              await page.locator("#legalAgreement").check();
              await page.locator("#signupBtn").click();
              await page.waitForFunction(() => location.pathname === "/auth/signup" || document.body.textContent.trim() === "signup", null, { timeout: 8000 }).catch(() => {});
              await page.waitForTimeout(300);
              assert.equal(view.signups.length, 1, "Sign Up went to the server once");
              assert.equal(new URL(view.signups[0]).searchParams.get("src"), "tiktok", "Sign Up carries src=tiktok");
            }
          } else {
            await page.waitForSelector("#waitlist:not([hidden])", { timeout: 8000 });
            assert.ok(await page.locator("#signupBtn").isHidden() && await page.locator("#legalConsent").isHidden(), "Sign Up gives way to the waitlist");
            assert.ok(await page.locator("#loginBtn").isVisible(), "members can still log in");
            const title = (await page.locator("#waitlistTitle").textContent()).trim();
            if (scene === "italian") {
              await page.waitForFunction(() => document.getElementById("waitlistTitle").textContent.trim() !== "Testing is full", null, { timeout: 8000 });
              const text = await page.locator("#waitlist").innerText();
              assert.ok(await page.locator("#signupPlaces").isHidden(), "no places count when full");
              for (const english of ["Testing is full", "Join the waitlist", "Already a member", "Every place"]) assert.ok(!text.includes(english), `no English "${english}" for an Italian visitor`);
            } else assert.equal(title, "Testing is full");
            // A wrong address stays on the page.
            await page.locator("#waitlistEmail").fill("not-an-address");
            const join = page.locator("#waitlistJoin");
            await join.scrollIntoViewIfNeeded();
            let box = await join.boundingBox();
            assert.ok(box.height >= 44, "the button is at least 44px tall");
            await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
            await page.waitForFunction(() => document.getElementById("waitlistStatus").textContent.trim().length > 0, null, { timeout: 3000 });
            assert.equal(view.joined.length, 0, "a wrong address is not sent");
            // A real one is sent once.
            await page.locator("#waitlistEmail").fill("Ana@Example.com");
            await join.scrollIntoViewIfNeeded();
            box = await join.boundingBox();
            const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [box.x + box.width / 2, box.y + box.height / 2]);
            assert.equal(hit, "waitlistJoin", "the centre of the button reaches it");
            await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
            await page.waitForFunction(() => document.getElementById("waitlistEmail").disabled, null, { timeout: 5000 });
            assert.equal(view.joined.length, 1); assert.equal(view.joined[0].email, "Ana@Example.com");
            assert.equal(view.joined[0].source, scene === "returned-full" ? "shop" : undefined, "the waitlist join carries the visit's source, and none without one");
            if (scene === "full") assert.match(await page.locator("#waitlistStatus").textContent(), /on the list/);
            if (width === 360) await page.locator("#waitlist").screenshot({ path: path.join(output, `${scene}-${width}.png`) });
          }
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "nothing overflows sideways");
          assert.deepEqual(view.errors, [], "no page errors");
          console.log(`PASS ${name}`);
        } catch (error) { failures.push(`${name}: ${error.message}`); console.error(`FAIL ${name}: ${error.message}`); }
        await view.context.close();
      }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("signup waitlist: ok");
})();
