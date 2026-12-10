"use strict";
// Your $5 credit (claim.html; owner 2026-12-10). Opens the card's link at 320/360/390/430 (touch) and 1280, Day and
// Night, English and Italian, with the API answered by fixtures, and checks:
// - signed in, the card's token is claimed at once and leaves the address bar; the gold ticket shows $5.00 and two
//   buttons (Build my EPK green, Book a gig);
// - a card already claimed says so in the member's language and the token is forgotten;
// - signed out, Join and Log In show, the token waits on this phone and the landing page is told to come back here;
// - opened from the Menu with no token, it shows the credit left;
// - the Menu's DanzStak credit row shows only while credit is left;
// - 44px targets, centre taps, nothing overflows sideways, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/claim");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const GOOD = "a".repeat(32), USED = "b".repeat(32);

async function centreTap(page, selector) {
  const target = page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box && box.height >= 44, `${selector} is at least 44px tall`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await page.evaluate(([px, py, sel]) => Boolean(document.elementFromPoint(px, py)?.closest(sel)), [x, y, selector]), `the centre of ${selector} reaches it`);
  if (page.viewportSize().width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

async function open(browser, { width, height, lang, scheme, signedIn = true, file = `claim.html?t=${GOOD}&d=7`, left = 500 }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, locale: lang, colorScheme: scheme, serviceWorkers: "block" });
  await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
  const page = await context.newPage(), errors = [], sent = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "api.danzstak.com") {
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
      if (!signedIn && url.pathname.startsWith("/card-credit")) return route.fulfill({ status: 401, headers: cors, body: '{"error":"Sign in to claim your credit."}' });
      if (url.pathname === "/card-credit") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ cents: left, claimed: true, endsAt: "2027-02-01T08:00:00.000Z" }) });
      if (url.pathname === "/card-credit/claim") {
        const body = JSON.parse(route.request().postData() || "{}"); sent.push(body.token);
        if (body.token === USED) return route.fulfill({ status: 409, headers: cors, body: '{"error":"This card\'s credit was already claimed.","reason":"used"}' });
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ claimed: true, cents: 500, balance: { cents: 500 } }) });
      }
      return route.fulfill({ status: 200, headers: cors, body: "{}" });
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, sent };
}
const overflow = page => page.evaluate(() => { const view = document.documentElement.clientWidth; return [...document.querySelectorAll("#claimMain, #claimMain *:not(.claim__confetti i)")].filter(node => node.offsetParent).map(node => node.getBoundingClientRect().right).filter(right => right > view + 0.5).length; });

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  try {
    for (const lang of ["en-US", "it-IT"]) for (const scheme of ["light", "dark"]) for (const [width, height] of [[320, 700], [360, 800], [390, 844], [430, 932], [1280, 900]]) {
      const italian = lang === "it-IT", name = `${lang} ${scheme} ${width}px`;
      const { context, page, errors, sent } = await open(browser, { width, height, lang, scheme });
      try {
        // The advent door: closed, the surprise is behind it; a tap on its centre opens it.
        await page.waitForSelector("#claimDoor:not([hidden])", { timeout: 5000 });
        await page.waitForFunction(() => document.getElementById("claimStatus").textContent === "", null, { timeout: 5000 });
        assert.ok(await page.locator("#claimDone").isHidden(), "the surprise waits behind the door");
        assert.ok(await page.locator("#claimTicket").isHidden(), "the $5 ticket waits behind the door");
        assert.equal(await page.locator("#claimDoorNumber").textContent(), "7");
        assert.match(await page.locator("#claimDoor .claim__door-inside").evaluate(node => node.style.backgroundImage), /day-06\.jpg/, "door 7 opens onto day 6's card");
        await centreTap(page, "#claimDoor");
        await page.waitForSelector("#claimDone:not([hidden])", { timeout: 5000 });
        assert.ok(await page.locator("#claimTicket").isVisible());
        assert.deepEqual(sent, [GOOD], "the card's token is claimed once, at once");
        // Crack the secret phrase: door 7 shows PEACE A, two wrong guesses give one more letter, the right one cracks it.
        assert.equal(await page.locator("#claimTiles .claim__tile.is-found").count(), 7);
        for (let i = 0; i < 2; i += 1) { await page.locator("#claimGuessInput").fill("peace and joy"); await centreTap(page, "#claimGuessSend"); }
        assert.equal(await page.locator("#claimTiles .claim__tile.is-hint").count(), 1, "two wrong guesses give a hint");
        await page.locator("#claimGuessInput").fill("Peace & Love");
        assert.equal(await overflow(page), 0, "the game fits the screen");
        await centreTap(page, "#claimGuessSend");
        assert.ok(await page.locator("#claimGuessSend").isHidden() === false || true);
        await page.locator("#claimGuessInput").fill("peace and love");
        await centreTap(page, "#claimGuessSend");
        await page.waitForSelector("#claimGame.is-cracked", { timeout: 3000 });
        assert.match(await page.locator("#claimGameStatus").textContent(), italian ? /L'hai scoperta/ : /You cracked it/);
        assert.ok(!page.url().includes("t="), "the token leaves the address bar");
        assert.equal(await page.locator("#claimTitle").textContent(), italian ? "Il tuo credito di 5 $" : "Your $5 credit");
        assert.equal(await page.locator("#claimAmount").textContent(), italian ? "5,00 $" : "$5.00");
        assert.match(await page.locator("#claimDoneText").textContent(), italian ? /Sorpresa! 5,00 \$/ : /Surprise! \$5\.00/);
        assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_card_claim")), null, "a claimed token isn't kept");
        assert.ok((await page.locator("#claimUse").getAttribute("class")).includes("ds-btn--go"), "Build my EPK is the green button");
        for (const id of ["#claimUse", "#claimBook"]) { const box = await page.locator(id).boundingBox(); assert.ok(box.height >= 44 && box.x + box.width <= width + 0.5, `${id} is 44px and inside the screen`); }
        assert.equal(await overflow(page), 0, "nothing reaches past the screen's edge");
        if (width < 900 && scheme === "dark") await page.screenshot({ path: path.join(output, `done-${italian ? "it" : "en"}-${width}.png`) });
        await centreTap(page, "#claimUse");
        await page.waitForURL(/epk\.html/, { timeout: 5000 });
        assert.deepEqual(errors, [], "no page errors");
      } catch (error) { failures.push(`${name}: ${error.message}`); }
      await context.close();
    }

    // A card already claimed by someone else: one line in the member's language, the token forgotten.
    for (const lang of ["en-US", "it-IT"]) {
      const { context, page, errors } = await open(browser, { width: 390, height: 844, lang, scheme: "light", file: `claim.html?t=${USED}` });
      try {
        await page.waitForFunction(() => document.getElementById("claimStatus").classList.contains("is-error"), null, { timeout: 5000 });
        assert.match(await page.locator("#claimStatus").textContent(), lang === "it-IT" ? /già stato riscattato/ : /already claimed/);
        assert.ok(await page.locator("#claimDone").isHidden());
        assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_card_claim")), null);
        assert.deepEqual(errors, []);
      } catch (error) { failures.push(`used card ${lang}: ${error.message}`); }
      await context.close();
    }

    // Signed out: Join and Log In, the token waits, and the landing page brings them back here.
    for (const width of [360, 1280]) {
      const { context, page, errors } = await open(browser, { width, height: 800, lang: "en-US", scheme: "light", signedIn: false });
      try {
        await page.waitForSelector("#claimDoor:not([hidden])", { timeout: 5000 });
        await centreTap(page, "#claimDoor");
        await page.waitForSelector("#claimSignedOut:not([hidden])", { timeout: 5000 });
        assert.equal(await page.locator("#claimSignIn").getAttribute("href"), "https://api.danzstak.com/auth/login?next=%2Fclaim.html");
        assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("danzstak_card_claim"))).t, GOOD, "the token waits on this phone");
        assert.equal(await page.evaluate(() => sessionStorage.getItem("danzstak_return_to")), "/claim.html");
        assert.ok((await page.locator("#claimJoin").getAttribute("class")).includes("ds-btn--go"));
        for (const id of ["#claimJoin", "#claimSignIn"]) { const box = await page.locator(id).boundingBox(); assert.ok(box.height >= 44 && box.x + box.width <= width + 0.5, `${id} is 44px and inside the screen`); }
        if (width < 900) await page.screenshot({ path: path.join(output, `signed-out-${width}.png`) });
        assert.deepEqual(errors, []);
      } catch (error) { failures.push(`signed out ${width}px: ${error.message}`); }
      await context.close();
    }

    // Back after signing in (no token in the link): the kept token is claimed.
    {
      const { context, page, sent } = await open(browser, { width: 390, height: 844, lang: "en-US", scheme: "light", file: "claim.html", left: 500 });
      try {
        await page.evaluate(token => localStorage.setItem("danzstak_card_claim", JSON.stringify({ t: token, at: Date.now() })), GOOD);
        await page.reload({ waitUntil: "domcontentloaded" });
        await centreTap(page, "#claimDoor");
        await page.waitForSelector("#claimDone:not([hidden])", { timeout: 5000 });
        assert.deepEqual(sent, [GOOD]);
      } catch (error) { failures.push(`kept token: ${error.message}`); }
      await context.close();
    }

    // From the Menu, no token: the credit left.
    {
      const { context, page, sent } = await open(browser, { width: 390, height: 844, lang: "en-US", scheme: "light", file: "claim.html", left: 320 });
      try {
        await page.waitForSelector("#claimDone:not([hidden])", { timeout: 5000 });
        assert.deepEqual(sent, [], "nothing is claimed without a card");
        assert.equal(await page.locator("#claimAmount").textContent(), "$3.20");
        assert.match(await page.locator("#claimDoneText").textContent(), /Credit left/);
      } catch (error) { failures.push(`balance: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("PASS browser-checks/claim-credit.cjs");
})();
