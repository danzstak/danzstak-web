"use strict";
// A new member is told about Sigmund in the Chrome Web Store (assets/sigmund-store.js; owner 27 Dec 2026: "Yes, tell new members"). Real browser, on the
// Mix: the window fits every width and language, its buttons are 44px, the store opens in a new tab, the answer goes to the account, and it is never shown
// twice, never over another window. Run: DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/sigmund-store.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, ""), shots = path.join(__dirname, "..", "docs", "screenshots", "sigmund-store");
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const DESK = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
async function open(browser, { width, language = "en", offer = true, over = false }) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, userAgent: width < 900 ? PHONE : DESK, hasTouch: width < 900, serviceWorkers: "block" }), said = [], errors = [];
  await context.addInitScript(([code, block]) => { localStorage.setItem("danzstak_language", code); if (block) document.addEventListener("DOMContentLoaded", () => { const box = document.createElement("dialog"); box.id = "other"; document.body.append(box); box.showModal(); }); }, [language, over]);
  // The store's page is never opened here: the button is asked which address it wants (Edge on the runner closed itself on a made-up store page, 27 Dec).
  await context.addInitScript(() => { window.__opened = []; window.open = (...args) => { window.__opened.push(args); return null; }; });
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message)); page.on("crash", () => console.error(`page crashed: ${width} ${language}`));
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST" } });
    if (url.pathname === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "me@danzstak.test" } }));
    if (url.pathname === "/profiles") return route.fulfill(json({ profile: { isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift" } }));
    if (url.pathname === "/sigmund/store") { said.push(request.postDataJSON()); return route.fulfill(json({ ok: true })); }
    if (url.pathname === "/sigmund" && url.searchParams.has("store")) { said.push(url.searchParams.get("store")); return route.fulfill(json({ offer })); }
    return route.fulfill(json({}));
  });
  await page.goto(`${base}/feed.html`, { waitUntil: "domcontentloaded" }); return { context, page, said, errors };
}
// The answer reaches the account a moment after the tap: wait for it, up to 10 seconds, then compare.
const until = async (said, expected) => { for (let n = 0; n < 100 && said.length < expected.length; n += 1) await new Promise(next => setTimeout(next, 100)); assert.deepEqual(said, expected); };
const BOX = ".ds-onboard--store";
(async () => {
  fs.mkdirSync(shots, { recursive: true }); const browser = await chromium.launch({ headless: true, ...(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge" }) });
  let ended = false; browser.on("disconnected", () => { if (!ended) console.error("the browser closed by itself"); });
  try {
    await Promise.all([[320, "fr"], [360, "it"], [390, "en"], [430, "es"], [1280, "en"], [1280, "fr"], [1280, "it"], [1280, "es"]].map(async ([width, language]) => {
      const { context, page, said, errors } = await open(browser, { width, language }), box = page.locator(BOX); await box.waitFor({ timeout: 20000 });
      // The window can be up before its logo has loaded: wait for that, up to 10 seconds. A logo that never comes still fails below.
      await box.locator("img").evaluate(img => img.complete || new Promise(done => { img.onload = img.onerror = done; setTimeout(done, 10000); }));
      const fit = await box.evaluate(node => ({ out: node.getBoundingClientRect().left < 0 || node.getBoundingClientRect().right > innerWidth || node.scrollWidth > node.clientWidth, small: [...node.querySelectorAll("button")].filter(one => one.getBoundingClientRect().height < 44).length, logo: node.querySelector("img").complete && node.querySelector("img").naturalWidth > 0, buttons: node.querySelectorAll("button").length }));
      assert.deepEqual(fit, { out: false, small: 0, logo: true, buttons: width < 900 ? 1 : 2 }, `${width} ${language}`); await box.screenshot({ path: path.join(shots, `${width}-${language}.png`) });
      if (width < 900) { await box.locator("button").tap(); await box.waitFor({ state: "detached" }); await until(said, ["phone", { answer: "phone" }]); }
      else if (language === "en") { await box.locator(".ds-go").click(); assert.deepEqual(await page.evaluate(() => window.__opened), [["https://chromewebstore.google.com/detail/sigmund-by-danzstak/ceoclppblknajicldpimkajbgdodogon", "_blank", "noopener"]]); await until(said, ["computer", { answer: "added" }]); await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForTimeout(2500); assert.equal(await box.count(), 0, "once"); assert.equal(said.length, 2); }
      else { await page.keyboard.press("Escape"); await box.waitFor({ state: "detached" }); await until(said, ["computer", { answer: "no" }]); }
      assert.deepEqual(errors, []); await context.close();
    }));
    const quiet = await open(browser, { width: 1280, offer: false }); await quiet.page.waitForTimeout(3000); assert.equal(await quiet.page.locator(BOX).count(), 0); assert.deepEqual(quiet.said, ["computer"]); await quiet.context.close();
    const under = await open(browser, { width: 1280, over: true }); await under.page.waitForTimeout(3000); assert.equal(await under.page.locator(BOX).count(), 0, "not over another window"); await under.page.evaluate(() => document.getElementById("other").close()); await under.page.locator(BOX).waitFor({ timeout: 5000 }); await under.context.close();
    console.log("PASS A new member is told about Sigmund for Chrome once: five widths, four languages, the account remembers");
  } finally { ended = true; await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
