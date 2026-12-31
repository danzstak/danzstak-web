"use strict";
// Sigmund makes the fixes he suggested (owner 23 Dec 2026: "It should know what epk to fix or at least open the building
// epks and do the fixes it suggests."). API mocked, the checks and the plan from the real server module. A roast, then "Make
// these fixes": the same EPK opens, his words go in the boxes, one Undo each, a question for what he doesn't know, nothing
// saved. Typed with no roast: he asks which EPK, and its name typed picks it. A failure changes nothing.
// 320/360/390/430 and 1280 px, English and Italian, every tap on the centre. Run as browser-checks/sigmund-builds.cjs is.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/sigmund-fixes-epk");
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const me = "11111111-1111-4111-8111-111111111111", SECOND = "abcdef0123";
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS" }, body: JSON.stringify(body) });
const SAY = { en: { fix: "Make these fixes", ask: "Fix my EPK", which: /Which one should I fix/, done: /The fixes are in/, failed: /Nothing was changed/, left: /2 of 3 AI redesigns left/, paid: /paid AI EPK/, price: /\$6\.30/ }, it: { fix: "Fai tu queste correzioni", ask: "Sistema il mio EPK", which: /Quale devo sistemare/, done: /Le correzioni ci sono/, failed: /Non è cambiato niente/, left: /2 su 3/, paid: /EPK IA pagato/, price: /6,30/ } };
const KIT = { artistName: "Night Shift", hometown: "Oakland, CA", shortPitch: "Punk from Oakland", shortBio: "Night Shift have played for ten years by 2018.", bio: "Night Shift are an Oakland punk band. Night Shift play fast.", releases: ["Night Bus — 2019", "Signal Lost — 2024"], socialLinks: [{ label: "Instagram", url: "https://www.instragram.com/nightshift" }] };
const ANSWER = { changes: [{ field: "shortBio", text: "Night Shift are an Oakland punk band, and they play fast.", why: "Took out the old count" }, { field: "releases", text: "Signal Lost — 2024\nNight Bus — 2019", why: "Newest first" }, { field: "bio", text: "They played Berghain in 2022.", why: "made up" }], needs: ["When is your next show?"] };

async function tap(locator, label = "") {
  await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `${label}: at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.equal(await locator.evaluate((el, [px, py]) => { const hit = document.elementFromPoint(px, py); return el.contains(hit) ? "" : hit?.className || hit?.tagName || "off screen"; }, [x, y]), "", `${label}: nothing covers the centre`);
  await locator.page().mouse.click(x, y);
}
(async () => {
  const F = await import("../infrastructure/auth-api/sigmund-epk-fix.mjs"); fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  async function open(width, lang, { history = [], fails = false, owned = true } = {}) {
    const ctx = await browser.newContext({ locale: lang === "it" ? "it-IT" : "en-US", viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, deviceScaleFactor: 2, reducedMotion: "reduce" });
    await ctx.addInitScript(([id, code]) => { localStorage.setItem("danzstakLanguage", code); localStorage.setItem("danzstak_language", code); window.danzstakTestMember = id; }, [me, lang]);
    const page = await ctx.newPage(); page.setDefaultTimeout(9000); const state = { errors: [], saves: [], fixes: [], asked: [] };
    page.on("pageerror", error => state.errors.push(error.message));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
      if (method === "OPTIONS") return route.fulfill({ ...json({}), status: 204, body: "" });
      const body = request.postData() ? JSON.parse(request.postData()) : {};
      if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
      if (p === "/profiles" && method === "GET") return route.fulfill(json({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "", location: "", work: "", website: "" } }));
      if (p === "/sigmund" && url.searchParams.get("epks")) return route.fulfill(json({ fixes: { owned, usesLeft: 3, nextAt: "", totalCents: 630 }, epks: [{ id: "main", label: "", artistName: "Night Shift", link: "night-shift", published: true, updatedAt: "2026-12-20T00:00:00Z" }, { id: SECOND, label: "", artistName: "Night Shift", link: "night-shift-epk2", published: false, updatedAt: "2026-12-21T00:00:00Z" }] }));
      if (p === "/sigmund") return route.fulfill(json({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30, memory: true, notes: [], history }));
      if (p === "/sigmund/chat" && typeof body.fix === "string") {
        state.fixes.push(body); if (!owned) return route.fulfill(json({ error: "x", needsPayment: true, totalCents: 630 }, 402)); if (fails) return route.fulfill(json({ error: "x" }, 502));
        const got = F.checkFixes(ANSWER, F.cleanKit(body.kit), body.question || "");
        return route.fulfill(json({ plan: F.fixPlan(got.changes), changes: got.changes.map(({ field, why }) => ({ field, why })), needs: got.needs, redesignsLeft: 2, asksLeftToday: 29 }));
      }
      if (p === "/sigmund/chat") { state.asked.push(body); return route.fulfill(json({ answer: "x", sources: [], cards: [], asksLeftToday: 29 })); }
      if (p.startsWith("/epk") && method === "GET" && !p.startsWith("/epk/ai") && !p.startsWith("/epks")) return route.fulfill(json({ kit: KIT, publicId: "", published: false }));
      if (method !== "GET" && p.startsWith("/epk") && !["/epk/covers", "/epk/mixes"].includes(p)) /* those two only look up pictures */ state.saves.push(`${method} ${p}`);
      return route.fulfill(json({}));
    });
    return { ctx, page, state };
  }
  const says = (page, words, label) => page.waitForFunction(source => new RegExp(source).test(document.querySelector(".sigmund-work-now")?.textContent || ""), words.source, { timeout: 20000 }).catch(async () => { throw new Error(`${label}: he said "${await page.locator(".sigmund-work-now").textContent().catch(() => "nothing")}", not ${words}`); });
  const panel = async (page, label) => { await tap(page.locator(".sigmund-button"), `${label} Sigmund`); await page.locator(".sigmund-panel[open]").waitFor(); };
  const type = async (page, words, label) => { await page.locator(".sigmund-panel textarea").first().fill(words); await tap(page.locator(".sigmund-send"), `${label} Send`); };
  const box = (page, id) => page.locator(`#${id}`).inputValue();
  const roast = [{ role: "member", text: "Roast my EPK" }, { role: "sigmund", text: "Newest first, please.", epk: { id: SECOND, name: "Night Shift", canFix: true } }];

  for (const lang of langs) for (const width of widths) {
    const w = SAY[lang], label = `${width}px ${lang}`, snap = [360, 1280].includes(width);
    { // The roast's own button.
      const { ctx, page, state } = await open(width, lang, { history: roast });
      await page.goto(`${baseUrl}/profile.html`, { waitUntil: "domcontentloaded" }); await panel(page, label);
      const button = page.locator(".sigmund-fix-now"); assert.equal((await button.textContent()).trim(), w.fix); assert.match(await page.locator(".sigmund-fix-cost").textContent(), /1/);
      if (snap) await page.screenshot({ path: path.join(output, `1-button-${lang}-${width}.png`), animations: "disabled" });
      await tap(button, `${label} fix`); await page.waitForURL(new RegExp(`epk\\.html\\?epk=${SECOND}`), { timeout: 15000, waitUntil: "domcontentloaded" });
      await says(page, w.done, label);
      assert.equal(state.fixes.length, 1); assert.equal(state.fixes[0].fix, SECOND, `${label}: the one he roasted`); assert.match(state.fixes[0].kit.bio, /Oakland punk band/, `${label}: the boxes' own words`);
      assert.equal(await box(page, "shortBio"), "Night Shift are an Oakland punk band, and they play fast."); assert.equal(await box(page, "releases"), "Signal Lost — 2024\nNight Bus — 2019");
      assert.equal(await box(page, "bio"), KIT.bio, `${label}: the made-up show never reaches the page`); assert.match(await box(page, "socialLinks"), /instagram\.com\/nightshift/);
      assert.equal(await page.locator(".sigmund-fix-list li").count(), 3); assert.equal(await page.locator(".sigmund-fix-needs li").count(), 1);
      assert.match(await page.locator(".sigmund-fix").textContent(), w.left);
      if (snap) await page.screenshot({ path: path.join(output, `2-fixed-${lang}-${width}.png`), animations: "disabled" });
      await tap(page.locator(".sigmund-fix-list li").first().locator("button"), `${label} undo one`); assert.equal(await box(page, "shortBio"), KIT.shortBio); assert.match(await box(page, "releases"), /^Signal Lost/);
      await tap(page.locator(".sigmund-work-undo"), `${label} undo all`); await page.waitForFunction(() => document.getElementById("releases").value.startsWith("Night Bus"), null, { timeout: 5000 }); assert.equal(await box(page, "releases"), "Night Bus — 2019\nSignal Lost — 2024"); assert.match(await box(page, "socialLinks"), /instragram/);
      assert.deepEqual(state.saves, [], `${label}: he saved nothing`); assert.deepEqual(state.errors, [], `${label}: page errors`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${label}: no sideways scroll`); await ctx.close();
    }
    { // Typed with no roast: which one, then its name.
      const { ctx, page, state } = await open(width, lang);
      await page.goto(`${baseUrl}/profile.html`, { waitUntil: "domcontentloaded" }); await panel(page, label); await type(page, w.ask, label);
      await page.locator(".sigmund-roast-pick .sigmund-saved-open").first().waitFor(); assert.equal(await page.locator(".sigmund-roast-pick .sigmund-saved-open").count(), 2); assert.match(await page.locator(".sigmund-panel").textContent(), w.which);
      if (snap) await page.screenshot({ path: path.join(output, `3-which-${lang}-${width}.png`), animations: "disabled" });
      await type(page, "Epk2", label); await page.waitForURL(new RegExp(`epk\\.html\\?epk=${SECOND}`), { timeout: 15000, waitUntil: "domcontentloaded" }); await says(page, w.done, label);
      assert.equal(state.fixes[0].question, w.ask, `${label}: what he was asked goes along`); assert.equal(state.asked.length, 0, `${label}: no to-do list instead`); assert.deepEqual(state.errors, []); await ctx.close();
    }
    { // He can't: the boxes stay as they were.
      const { ctx, page, state } = await open(width, lang, { fails: true });
      await page.goto(`${baseUrl}/epk.html?epk=main&sigmund=fix`, { waitUntil: "domcontentloaded" }); await says(page, w.failed, label);
      assert.equal(await box(page, "shortBio"), KIT.shortBio); await tap(page.locator(".sigmund-fix-go"), `${label} again`); for (let n = 0; n < 50 && state.fixes.length < 2; n++) await page.waitForTimeout(100); assert.equal(state.fixes.length, 2); assert.deepEqual(state.errors, []); await ctx.close();
    }
    { // No paid AI EPK: the roast is there, the fixing isn't, and asking says what it comes with.
      const { ctx, page, state } = await open(width, lang, { owned: false, history: [roast[0], { ...roast[1], epk: { id: SECOND, name: "Night Shift" } }] });
      await page.goto(`${baseUrl}/profile.html`, { waitUntil: "domcontentloaded" }); await panel(page, label); await page.locator(".sigmund-panel").getByText("Newest first").first().waitFor({ state: "attached" }); assert.match(await page.locator(".sigmund-panel").textContent(), /Newest first/); assert.equal(await page.locator(".sigmund-fix-now").count(), 0);
      await type(page, w.ask, label); const see = page.locator(".sigmund-roast-pick .sigmund-join"); await see.waitFor(); assert.match(await page.locator(".sigmund-panel").textContent(), w.paid); assert.equal(await see.getAttribute("href"), "/epk.html?sigmund=drive"); assert.equal(state.fixes.length, 0);
      if (snap) await page.screenshot({ path: path.join(output, `4-paid-${lang}-${width}.png`), animations: "disabled" });
      await page.goto(`${baseUrl}/epk.html?epk=main&sigmund=fix`, { waitUntil: "domcontentloaded" }); await says(page, w.price, label); assert.equal(await box(page, "shortBio"), KIT.shortBio); assert.deepEqual(state.errors, []); await ctx.close();
    }
    console.log(`${label} ok`);
  }
  await browser.close(); console.log("Sigmund makes the fixes: the EPK he roasted or the one named, an Undo for each, nothing saved, at every width in English and Italian.");
})().catch(error => { console.error(error); process.exit(1); });
