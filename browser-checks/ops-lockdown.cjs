"use strict";
// Admin → Watch: the owner's lockdown switch (owner 27 Dec 2026). With the API answered by fixtures, at 320 (touch)
// and 1280, English and Italian, checks that:
// - the card sits above the dashboard on Watch, and only for the owner (a member's 404 keeps it hidden);
// - the button for the level that's on is off; every button is a 44px target and the row stays inside the screen;
// - one tap only arms ("Tap again to confirm") and sends nothing; the second tap sends the level, a reason and confirm;
// - a stale sign-in shows "Sign in again"; once saved the card says what is closed and gets its red edge;
// - Lock now: the code and two taps, no reason, no fresh sign-in; Open everything asks for a reason and a fresh sign-in;
// - the saved link (ops.html#lockdown) opens on the switch; the card hides on other tabs.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ops-lockdown");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch(), failures = [];
  try {
    for (const [width, height, touch] of [[320, 720, true], [1280, 900, false]]) for (const lang of ["en", "it"]) for (const who of ["owner", "member"]) {
      const label = `${width}px ${lang} ${who}`;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, locale: lang, serviceWorkers: "block" });
      await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
      const page = await context.newPage(), errors = [], posts = [];
      let hasCode = false;
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => {
        const request = route.request(), url = new URL(request.url());
        if (url.hostname === "api.danzstak.com") {
          const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
          const reply = (status, body) => route.fulfill({ status, headers: cors, body: JSON.stringify(body) });
          if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST" } });
          if (url.pathname === "/ops/lockdown") {
            if (who !== "owner") return reply(404, { error: "Not found." });
            if (request.method() === "GET") return reply(200, { level: 0, at: "", by: "", hasCode });
            const body = JSON.parse(request.postData() || "{}"); posts.push(body);
            if (body.action === "code") { hasCode = true; return reply(200, { done: "code" }); }
            if (body.code !== "night-owl-77") return reply(403, { error: "That's not the lockdown code." });
            // The first change meets a stale sign-in; the next ones go through.
            if (posts.filter(post => post.action === "set").length === 1) return reply(403, { error: "Sign in again to do this.", reauthenticationRequired: true });
            if (body.action === "lock") return reply(200, { done: "lock", level: 3, at: "2026-12-27T08:30:00.000Z", devices: 12, more: false });
            return reply(200, { done: "set", level: body.level, at: "2026-12-27T08:30:00.000Z" });
          }
          if (url.pathname === "/ops/summary") return reply(who === "owner" ? 503 : 403, { error: "x" });
          return reply(404, { error: "Not found." });
        }
        if (url.origin !== base) return route.abort();
        const local = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
        if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
      });
      try {
        await page.goto(`${base}/ops.html${who === "owner" ? "#lockdown" : ""}`, { waitUntil: "domcontentloaded" });
        if (who === "member") {
          await page.waitForTimeout(1500);
          assert.equal(await page.$eval("#opsLockdown", box => box.hidden), true, `${label}: hidden for a member`);
          assert.equal(await page.$eval("#opsLockButtons", row => row.children.length), 0, `${label}: no buttons built`);
          continue;
        }
        await page.waitForSelector("#opsLockdown:not([hidden]) #opsLockSave");
        await page.waitForFunction(() => document.activeElement?.id === "opsLockNew");
        assert.ok(await page.$eval("#opsLockdown", box => box.getBoundingClientRect().top < window.innerHeight), `${label}: the saved link opens on the switch`);
        const it = lang === "it";
        // No code yet (owner 27 Dec 2026, "i should have a code for lockdown"): only the form to choose one.
        assert.deepEqual(await page.evaluate(() => [document.getElementById("opsLockButtons").hidden, document.getElementById("opsLockCodeRow").hidden, document.getElementById("opsLockSetup").open, document.getElementById("opsLockOldRow").hidden]), [true, true, true, true], `${label}: choose a code first`);
        assert.equal(await page.$eval("#opsLockSetupTitle", title => title.textContent), it ? "Scegli il tuo codice di blocco" : "Choose your lockdown code");
        assert.deepEqual(await page.$$eval("#opsLockdown input", inputs => inputs.map(input => input.type)), ["password", "password", "password", "password"], `${label}: codes are never shown`);
        await page.fill("#opsLockNew", "night-owl-77"); await page.fill("#opsLockAgain", "night-owl-78"); await page.click("#opsLockSave");
        assert.equal(await page.$eval("#opsLockStatus", line => line.textContent), it ? "I due codici non corrispondono." : "The two codes don't match.");
        assert.equal(posts.length, 0, `${label}: a mismatch sends nothing`);
        await page.fill("#opsLockAgain", "night-owl-77"); await page.click("#opsLockSave");
        await page.waitForFunction(() => !document.getElementById("opsLockButtons").hidden);
        assert.equal(posts[0].action, "code"); assert.equal(posts[0].newCode, "night-owl-77"); assert.equal(posts[0].confirm, true);
        assert.deepEqual(await page.evaluate(() => [document.getElementById("opsLockNew").value, document.getElementById("opsLockAgain").value, document.getElementById("opsLockSetup").open]), ["", "", false], `${label}: the fields clear and the form folds`);
        assert.equal(await page.$eval("#opsLockStatus", line => line.textContent), it ? "Codice salvato." : "Code saved.");
        posts.length = 0;
        assert.equal(await page.$eval("#opsLockdown", box => box.nextElementSibling?.id), "opsWatchTop", `${label}: first on Watch, above the security check and the dashboard`);
        assert.equal(await page.$eval("#opsLockTitle", title => title.textContent), it ? "Blocco" : "Lockdown");
        assert.equal(await page.$eval("#opsLockNow", line => line.textContent), it ? "Aperto: tutto funziona." : "Open: everything works.");
        const buttons = await page.$$eval("#opsLockButtons .ops-lockdown__btn", rows => rows.map(button => { const box = button.getBoundingClientRect(); return { key: button.dataset.lock, off: button.disabled, height: box.height, right: box.right }; }));
        // Lock now (owner 27 Dec 2026, "it would have to be fast if an intruder came in"): one big button, and Open everything.
        assert.deepEqual(buttons.map(button => [button.key, button.off]), [["lock", false], ["0", true]], `${label}: Lock now, and Open everything off while open`);
        assert.ok(buttons[0].height >= 56, `${label}: Lock now is the big one`);
        assert.ok(buttons.every(button => button.height >= 44 && button.right <= width), `${label}: 44px buttons inside the screen`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${label}: nothing overflows sideways`);
        assert.equal(await page.$eval("#opsLockReasonRow", row => row.hidden), true, `${label}: no reason to pick to lock`);
        const lock = page.locator('[data-lock="lock"]');
        await lock.click(); await lock.click();
        assert.equal(await page.$eval("#opsLockStatus", line => line.textContent), it ? "Prima scrivi il tuo codice di blocco." : "Type your lockdown code first.", `${label}: no code, nothing sent`);
        assert.equal(posts.length, 0);
        await page.fill("#opsLockCode", "wrong-code");
        await lock.click(); await lock.click();
        await page.waitForFunction(() => /code|codice/.test(document.getElementById("opsLockStatus").textContent) && !/Prima|first/.test(document.getElementById("opsLockStatus").textContent));
        assert.equal(await page.$eval("#opsLockStatus", line => line.textContent), it ? "Non è il codice di blocco." : "That's not the lockdown code.");
        posts.length = 0;
        await page.fill("#opsLockCode", "night-owl-77");
        await lock.click();
        assert.equal(await lock.textContent(), it ? "Tocca di nuovo per confermare" : "Tap again to confirm", `${label}: one tap only arms`);
        await page.waitForTimeout(300);
        assert.equal(posts.length, 0, `${label}: one tap sends nothing`);
        await lock.click();
        await page.waitForFunction(() => document.getElementById("opsLockdown").classList.contains("ops-lockdown--on"));
        assert.equal(posts[0].action, "lock"); assert.equal(posts[0].code, "night-owl-77"); assert.equal(posts[0].confirm, true);
        assert.equal(await page.$eval("#opsLockStatus", line => line.textContent), it ? "Bloccato. Disconnessi 12 dispositivi." : "Locked. Signed out 12 devices.", `${label}: one tap locks and signs out`);
        assert.match(await page.$eval("#opsLockNow", line => line.textContent), it ? / Dal / : / Since /);
        assert.notEqual(await page.$eval("#opsLockdown", box => getComputedStyle(box).borderTopColor), "rgb(228, 231, 236)", `${label}: a red edge while on`);
        assert.deepEqual(await page.$$eval("#opsLockButtons .ops-lockdown__btn", rows => rows.map(button => button.disabled)), [false, false], `${label}: Lock now can be tapped again to finish; Open everything is on`);
        assert.equal(await page.$eval("#opsLockReasonRow", row => row.hidden), false, `${label}: opening again asks why`);
        assert.equal(await page.$eval("#opsLockCode", input => input.value), "", `${label}: the code clears after each change`);
        if (lang === "en") await (await page.$("#opsLockdown")).screenshot({ path: path.join(output, `on-${width}.png`) });
        // Opening again is careful: a reason and a fresh sign-in as well as the code.
        assert.deepEqual(await page.$$eval("#opsLockReason option", options => options.map(option => option.value)), ["attack", "abuse", "bug", "drill", "other"]);
        await page.selectOption("#opsLockReason", "drill");
        await page.fill("#opsLockCode", "night-owl-77");
        const open = page.locator('[data-lock="0"]');
        await open.click(); await open.click();
        await page.waitForSelector("#opsLockStatus .ops-reauth");
        assert.match(await page.$eval("#opsLockStatus .ops-reauth", link => link.href), /\/auth\/reauth\?next=ops$/, `${label}: opening needs a fresh sign-in`);
        assert.deepEqual({ ...posts.at(-1), requestId: "" }, { action: "set", level: 0, code: "night-owl-77", reason: "drill", requestId: "", confirm: true });
        assert.equal(await page.$eval("#opsLockCode", input => input.value), "night-owl-77", `${label}: a stale sign-in keeps the typed code`);
        await open.click(); await open.click();
        await page.waitForFunction(() => !document.getElementById("opsLockdown").classList.contains("ops-lockdown--on"));
        assert.equal(await page.$eval("#opsLockNow", line => line.textContent), it ? "Aperto: tutto funziona." : "Open: everything works.");
        await page.$eval("#opsTabMembers", tab => tab.click());
        assert.equal(await page.$eval("#opsLockdown", box => box.hidden), true, `${label}: hidden on other tabs`);
        await page.$eval("#opsTabWatch", tab => tab.click());
        assert.equal(await page.$eval("#opsLockdown", box => box.hidden), false, `${label}: back on Watch`);
        assert.deepEqual(errors, [], `${label}: no page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); }
      finally { await context.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("PASS browser-checks/ops-lockdown.cjs");
})();
