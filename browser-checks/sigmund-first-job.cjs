"use strict";
// Open the box (assets/sigmund-first-job.js; owner 27 Dec 2026: "Build the first job"). Real browser: a new member goes name, look, then his first job with
// nothing else over it; their act and town reach the EPK builder and the free build starts; someone who stopped gets the one next thing and lands on that box.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/sigmund-first-job.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, ""), shots = path.join(__dirname, "..", "docs", "screenshots", "sigmund-first-job");
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const BOX = ".ds-onboard--first", STORE = ".ds-onboard--store";
async function open(browser, { width, language = "en", next = { job: "start", free: true }, named = true, credits = 1, page: where = "/feed.html", kit = null }) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width < 900, serviceWorkers: "block" }), said = [], errors = [], profile = { isOwner: true, cloudProfile: true, name: named ? "Night Shift" : "DanzStak member", handle: named ? "nightshift" : "" };
  await context.addInitScript(code => { localStorage.setItem("danzstak_language", code); }, language);
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), url = new URL(request.url()), post = request.method() === "POST";
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT" } });
    if (url.pathname === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "me@danzstak.test" } }));
    if (url.pathname === "/profiles") { if (post) Object.assign(profile, request.postDataJSON()); return route.fulfill(json({ profile })); }
    if (url.pathname === "/sigmund/first") { said.push(request.postDataJSON().answer); return route.fulfill(json({ ok: true })); }
    if (url.pathname === "/sigmund" && url.searchParams.has("first")) { said.push("asked"); return route.fulfill(json(next)); }
    if (url.pathname === "/sigmund" && url.searchParams.has("store")) { said.push("store"); return route.fulfill(json({ offer: true })); }
    if (url.pathname === "/epk/ai/identify") { said.push(request.postDataJSON().input); return route.fulfill(json({ draft: { input: request.postDataJSON().input, candidates: [], confirmed: [], searched: true } })); }
    if (url.pathname === "/epk/ai/build") { said.push("build"); return route.fulfill(json({ job: { id: "j1", kind: "build", status: "researching", progress: ["Searching"] } })); }
    if (url.pathname === "/epk/ai/step") return route.fulfill(json({ job: { id: "j1", kind: "build", status: "researching", progress: ["Searching"] } }));
    if (url.pathname === "/epk/ai") return route.fulfill(json({ available: true, credits, owned: credits > 0, totalCents: 630, priceCents: 500, feeCents: 130, rewritesIncluded: 3, disclaimer: "AI drafts can be wrong.", redesigns: { usesLeft: 3 }, draft: null, job: null, review: null }));
    if (url.pathname === "/epk") return route.fulfill(kit ? json({ kit, published: false }) : json({ error: "Not found" }, 404));
    return route.fulfill(json({}));
  });
  await page.goto(`${base}${where}`, { waitUntil: "domcontentloaded" }); return { context, page, said, errors };
}
const until = async (test, what) => { for (let n = 0; n < 150; n += 1) { if (await test()) return; await new Promise(next => setTimeout(next, 100)); } assert.fail(what); };
(async () => {
  fs.mkdirSync(shots, { recursive: true }); const browser = await chromium.launch({ headless: true, ...(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge" }) });
  const fits = async (page, name) => { const box = page.locator(BOX); await box.waitFor({ timeout: 20000 }); await box.locator("img").evaluate(img => img.decode().catch(() => {}));
    const fit = await box.evaluate(node => ({ out: node.getBoundingClientRect().left < 0 || node.getBoundingClientRect().right > innerWidth || node.scrollWidth > node.clientWidth, small: [...node.querySelectorAll("button,input,select")].filter(one => one.getBoundingClientRect().height < 44).length, logo: node.querySelector("img").naturalWidth > 0 }));
    assert.deepEqual(fit, { out: false, small: 0, logo: true }, name); await box.screenshot({ path: path.join(shots, `${name}.png`) }); return box; };
  const sizes = [[320, "fr"], [360, "it"], [390, "en"], [430, "es"], [1280, "en"]];
  try {
    // Every window at every width: the start, who doesn't play, the one next thing.
    await Promise.all(sizes.map(async ([width, language]) => {
      const { context, page, said, errors } = await open(browser, { width, language }), box = await fits(page, `start-${width}-${language}`);
      assert.equal(await box.locator("[name=act]").inputValue(), "Night Shift", "their name is there already"); await box.locator(".ds-go").click(); assert.equal(await box.count(), 1, "no town, no start");
      await box.locator(".ds-first-other").click(); await fits(page, `other-${width}-${language}`); await box.locator("button").nth(1).click(); await box.waitFor({ state: "detached" }); await until(() => said.includes("other"), "kept with the account");
      await page.waitForTimeout(1200); assert.equal(await page.locator("dialog[open]").count(), 0, "one ask a visit"); assert.ok(!said.includes("store")); assert.deepEqual(errors, []); await context.close();
      const stopped = await open(browser, { width, language, next: { job: "finish", epk: "main", missing: "contact" } }), again = await fits(stopped.page, `next-${width}-${language}`); await stopped.page.keyboard.press("Escape"); await again.waitFor({ state: "detached" }); await until(() => stopped.said.includes("no"), "Not now is kept"); await stopped.context.close();
    }));
    // A new member: name, look, the job (nothing over it), then the builder with their act and town, and the free build.
    const fresh = await open(browser, { width: 390, named: false }), { page } = fresh;
    await page.locator(".ds-onboard [name=name]").fill("Night Shift"); await page.locator(".ds-onboard .ds-go").click();
    const look = page.locator("[data-look-done]"); await look.waitFor({ timeout: 20000 }); await look.click();
    const box = page.locator(BOX); await box.waitFor({ timeout: 20000 }); assert.equal(await page.locator("dialog[open]").count(), 1, "one window"); await box.locator("[name=town]").fill("Tucson"); await box.locator("[name=kind]").selectOption("dj"); await box.locator(".ds-go").click();
    await page.waitForURL(/\/epk\.html/, { timeout: 20000 }); await until(() => fresh.said.includes("build"), `the free build starts: ${JSON.stringify(fresh.said)}`);
    const input = fresh.said.find(item => item?.artistName); assert.deepEqual([input.artistName, input.city, input.actType], ["Night Shift", "Tucson", "dj"]); assert.deepEqual([await page.locator("#artistName").inputValue(), await page.locator("#hometown").inputValue()], ["Night Shift", "Tucson"]); assert.equal(await page.evaluate(() => sessionStorage.getItem("danzstak_sigmund_first")), null, "used once");
    assert.equal(await page.locator(".ds-onboard").count(), 0, "nothing over the job"); await page.screenshot({ path: path.join(shots, "building-390-en.png") });
    await page.goto(`${base}/feed.html`, { waitUntil: "domcontentloaded" }); await page.locator("#dsDeviceTitle").waitFor({ timeout: 20000 }); assert.deepEqual(fresh.errors, []); await fresh.context.close(); // SYNC's step isn't lost
    // Not now at sign-up: SYNC's step follows at once.
    const no = await open(browser, { width: 390, named: false }); await no.page.locator(".ds-onboard [name=name]").fill("Night Shift"); await no.page.locator(".ds-onboard .ds-go").click(); await no.page.locator("[data-look-done]").click(); await no.page.locator(BOX).getByRole("button", { name: "Not now" }).click(); await no.page.locator("#dsDeviceTitle").waitFor({ timeout: 20000 }); await no.context.close();
    // Without the gift: never called free, and nothing is built or charged by itself.
    const paid = await open(browser, { width: 390, next: { job: "start", free: false }, credits: 0 }), sheet = paid.page.locator(BOX); await sheet.waitFor({ timeout: 20000 }); assert.doesNotMatch(await sheet.innerText(), /free/i); await sheet.locator("[name=town]").fill("Tucson"); await sheet.locator(".ds-go").click(); await paid.page.waitForURL(/\/epk\.html/); await paid.page.locator(".epk-ai-total").waitFor({ timeout: 20000 }); await paid.page.waitForTimeout(800); assert.ok(!paid.said.includes("build") && !paid.said.some(item => item?.artistName)); await paid.context.close();
    // The one next thing opens at its box, for every thing that can be missing.
    const kit = { artistName: "Night Shift", shortBio: "Three chords.", media: [], musicLinks: [], videoLinks: [], socialLinks: [] };
    await Promise.all([["photo", "epkDropZone"], ["bio", "shortBio"], ["music", "musicLinks"], ["live", "videoLinks"], ["contact", "bookingEmail"], ["publish", "publishEpk"], ["name", "artistName"]].map(async ([missing, id]) => {
      const one = await open(browser, { width: 390, page: `/epk.html?next=${missing}`, kit }), where = () => one.page.evaluate(want => { const node = document.getElementById(want); return JSON.stringify({ box: node?.getBoundingClientRect(), ring: document.querySelector(".ds-first-here")?.outerHTML.slice(0, 80), loaded: Boolean(window.danzstakEpkBuilderLoaded), state: document.readyState, scroll: scrollY, guided: document.body.className, url: location.href, open: document.querySelector("dialog[open]")?.className }); }, id);
      await one.page.waitForFunction(() => window.danzstakEpkBuilderLoaded, null, { timeout: 45000 }).catch(async () => assert.fail(`${missing}: the builder never loaded ${await where()}`));
      await until(() => one.page.evaluate(want => { const node = document.getElementById(want), rect = node?.getBoundingClientRect(); return Boolean(rect?.height && document.querySelector(".ds-first-here") && rect.top >= 0 && rect.top < innerHeight); }, id), `${missing} in view`).catch(async error => assert.fail(`${error.message}: ${await where()}`));
      // Pushed away by something late, it comes back; once they touch the page the scroll is theirs.
      const top = () => one.page.evaluate(want => document.getElementById(want).getBoundingClientRect().top, id), far = () => one.page.evaluate(want => { const up = document.getElementById(want).getBoundingClientRect().top + scrollY > 2500; window.scrollTo({ top: up ? 0 : document.documentElement.scrollHeight, behavior: "instant" }); }, id);
      await far(); await until(async () => { const at = await top(); return at >= 0 && at < 800; }, `${missing} comes back`); await one.page.evaluate(() => window.dispatchEvent(new Event("wheel"))); await far(); await one.page.waitForTimeout(700); const rest = await top(); // what loads late may move the page a little: pulled back means the box is on the screen again
      assert.ok(rest < 0 || rest >= 800, `${missing}: their scroll is left alone (${Math.round(rest)})`);
      assert.ok(!one.page.url().includes("next=")); if (missing === "contact") await one.page.screenshot({ path: path.join(shots, "contact-390-en.png") }); assert.deepEqual(one.errors, []); await one.context.close();
    }));
    // Nothing to do: Sigmund for Chrome may have its turn.
    const done = await open(browser, { width: 1280, next: { job: "" } }); await done.page.locator(STORE).waitFor({ timeout: 20000 }); assert.equal(await done.page.locator(BOX).count(), 0); await done.context.close();
    console.log("PASS Open the box: name, look, one first job, the free build with their act and town, and the one next thing at its box");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
