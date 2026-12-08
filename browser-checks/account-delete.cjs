"use strict";
// ACCT part 1 (owner 2026-11-30): Delete my account. At 320/360/390/430px with touch, plus Italian:
// - the sheet (Settings → Delete my account): five plain lines, the button stays off until DELETE is typed, a centre
//   tap sends { confirm: "DELETE" }; a member who signed in long ago is told to sign in again (a real link, no dead
//   end); on success the phone lands on the landing page with the erase day;
// - the landing page right after asking: the day is shown, no Keep button (there is no pass);
// - the landing page after logging in during the 7 days: Keep my account is there, the pass leaves the address bar at
//   once, a centre tap sends it and the page says the account is kept; an expired pass says to log in again;
// - nothing runs off the screen, targets are 44px, no page errors.
// Run: node scripts/static-server.cjs 8132, then DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/account-delete.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/account-delete");
const PASS = "ab".repeat(32);

async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, `${label} is a 44px target (${box?.height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `nothing covers the centre of ${label}`);
  await page.touchscreen.tap(x, y);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  const runs = [[320, "en"], [360, "en"], [390, "en"], [430, "en"], [360, "it"], [390, "it"]];
  try {
    for (const [width, lang] of runs) {
      const label = `${width}px ${lang}`, italian = lang === "it";
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, locale: italian ? "it-IT" : "en-US", serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage(), errors = [], posts = [];
      page.on("pageerror", error => errors.push(error.message));
      const state = { signedIn: true, reauth: true, keep: 200 };
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), url = new URL(request.url()), p = url.pathname;
        const reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET,POST", "access-control-allow-headers": "content-type" } });
        if (p === "/auth/session") return state.signedIn ? reply({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "a@example.test" } }) : reply({ authenticated: false }, 401);
        if (p === "/signup/status") return reply({ open: true });
        if (p === "/secure-posts") return reply({ posts: [] });
        if (p === "/account/deletion" && request.method() === "POST") {
          posts.push(request.postDataJSON());
          if (state.reauth) return reply({ error: "Sign in again before deleting your account.", reauthenticationRequired: true, reauthenticationUrl: "https://api.danzstak.com/auth/reauth" }, 403);
          state.signedIn = false;
          return reply({ pending: true, requestedAt: "2026-12-01T10:00:00.000Z", eraseAfter: "2026-12-08T10:00:00.000Z" });
        }
        if (p === "/account/deletion/keep") { posts.push(request.postDataJSON()); return state.keep === 200 ? reply({ kept: true }) : state.keep === 409 ? reply({ error: "Erasing has already started." }, 409) : reply({ error: "That link has expired. Log in again to keep your account." }, 410); }
        return reply({});
      });
      try {
        // ---- the sheet.
        await page.goto(`${base}/feed.html`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => typeof window.danzstakDeleteAccount === "function" && window.danzstakSheet && window.danzstakTranslate, null, { timeout: 20000 });
        const openSheet = async () => { await page.evaluate(() => window.danzstakDeleteAccount(document.body)); await page.locator(".ds-sheet.is-open .account-delete").waitFor({ timeout: 5000 }); await page.waitForTimeout(300); };
        await openSheet();
        const sheet = page.locator(".ds-sheet.is-open .account-delete"), button = sheet.locator("button[type=submit]"), input = sheet.locator("input");
        assert.equal(await sheet.locator("li").count(), 5);
        const lines = await sheet.locator("li").allInnerTexts();
        if (italian) assert.match(lines[0], /bloccato ora e cancellato tra 7 giorni/); else assert.equal(lines[0], "Your account is locked now and erased in 7 days.");
        assert.equal((await button.innerText()).trim(), italian ? "Elimina il mio account" : "Delete my account");
        assert.ok(await button.isDisabled(), "the button is off until DELETE is typed");
        await input.fill("delet"); assert.ok(await button.isDisabled());
        await input.fill("delete"); assert.ok(await button.isEnabled(), "DELETE in any case turns it on");
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "the sheet does not overflow sideways");
        const fits = await sheet.evaluate(node => { const r = node.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; });
        assert.ok(fits, "the sheet is inside the screen");
        await page.screenshot({ path: path.join(output, `sheet-${lang}-${width}.png`) });
        // Signed in long ago: asked to sign in again, with a real link.
        await centreTap(page, button, "Delete my account");
        const again = sheet.locator("a.ds-btn");
        await again.waitFor({ timeout: 5000 });
        assert.equal(await again.getAttribute("href"), "https://api.danzstak.com/auth/reauth");
        assert.equal((await again.innerText()).trim(), italian ? "Accedi di nuovo" : "Sign in again");
        assert.deepEqual(posts, [{ confirm: "DELETE" }]);
        // Signed in just now: it goes through and the phone lands on the landing page with the day.
        state.reauth = false;
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => typeof window.danzstakDeleteAccount === "function" && window.danzstakSheet, null, { timeout: 20000 });
        await openSheet();
        await page.locator(".ds-sheet.is-open .account-delete input").fill("DELETE");
        await centreTap(page, page.locator(".ds-sheet.is-open .account-delete button[type=submit]"), "Delete my account");
        await page.waitForURL("**/?account=requested&on=2026-12-08", { timeout: 10000 });

        // ---- the landing page right after asking.
        const panel = page.locator("#accountLeaving");
        await panel.waitFor({ state: "visible", timeout: 10000 });
        const note = (await page.locator("#accountLeavingNote").innerText()).trim();
        assert.match(note, italian ? /8 dicembre 2026/ : /December 8, 2026/, `the erase day is written out (${note})`);
        assert.ok(await page.locator("#accountKeep").isHidden(), "no Keep button without a pass");
        await page.screenshot({ path: path.join(output, `requested-${lang}-${width}.png`) });

        // ---- logging in during the 7 days: keep it.
        await page.goto(`${base}/?account=leaving&on=2026-12-08#keep=${PASS}`, { waitUntil: "domcontentloaded" });
        const keep = page.locator("#accountKeep");
        await keep.waitFor({ state: "visible", timeout: 10000 });
        assert.ok(!page.url().includes(PASS), "the pass has left the address bar");
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "the landing page does not overflow sideways");
        await page.waitForTimeout(250);
        assert.ok(await keep.evaluate(node => { const r = node.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "Keep my account is on screen without scrolling");
        await page.screenshot({ path: path.join(output, `leaving-${lang}-${width}.png`) });
        await centreTap(page, keep, "Keep my account");
        await page.waitForFunction(() => document.getElementById("accountKeep").hidden, null, { timeout: 5000 });
        assert.equal((await page.locator("#accountLeavingTitle").innerText()).trim(), italian ? "Il tuo account resta" : "Your account is kept");
        assert.deepEqual(posts.at(-1), { pass: PASS });

        // ---- an expired pass.
        state.keep = 410;
        await page.goto(`${base}/?account=leaving&on=2026-12-08#keep=${PASS}`, { waitUntil: "domcontentloaded" });
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.goto(`${base}/?account=leaving&on=2026-12-08&x=1#keep=${PASS}`, { waitUntil: "domcontentloaded" });
        await keep.waitFor({ state: "visible", timeout: 10000 });
        await centreTap(page, keep, "Keep my account");
        await page.waitForFunction(() => document.getElementById("accountLeavingStatus").textContent.length > 10, null, { timeout: 5000 });
        assert.match((await page.locator("#accountLeavingStatus").innerText()).trim(), italian ? /Accedi di nuovo/ : /Log in again to keep your account/);

        // ---- erasing already started: said plainly, no Keep button left.
        state.keep = 409;
        await page.goto(`${base}/?account=leaving&on=2026-12-08&x=2#keep=${PASS}`, { waitUntil: "domcontentloaded" });
        await keep.waitFor({ state: "visible", timeout: 10000 });
        await centreTap(page, keep, "Keep my account");
        await page.waitForFunction(() => document.getElementById("accountKeep").hidden, null, { timeout: 5000 });
        assert.match((await page.locator("#accountLeavingStatus").innerText()).trim(), italian ? /già iniziata/ : /already started/);

        // ---- Edit profile → Your data opens the same sheet.
        await page.goto(`${base}/profile.html`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => typeof window.danzstakDeleteAccount === "function", null, { timeout: 20000 });
        assert.match(await page.content(), /data-profile-delete/, "the profile editor has Delete my account");

        assert.deepEqual(errors, [], "no page errors");
        console.log(`PASS ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); console.error(`FAIL ${label}: ${error.message.split("\n")[0]}`); }
      finally { await context.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("account delete: ok");
})();
