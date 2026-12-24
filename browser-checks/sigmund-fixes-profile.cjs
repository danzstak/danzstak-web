"use strict";
// "Can you fix my bio" (first "fix my profile", which now opens the free check, profile-check.cjs; owner 23 Dec 2026, his phone: "Same with profiles"). API mocked, the checks and the plan from the real
// server module. Typed on another page: Edit profile opens, his words go in the boxes, one Undo each, a question for what he
// doesn't know, nothing saved. Without the AI profile he says what it comes with; a failure changes nothing.
// 320/360/390/430 and 1280 px, English and Italian, every tap on the centre. Run as browser-checks/sigmund-fixes-epk.cjs is.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/sigmund-fixes-profile");
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const me = "11111111-1111-4111-8111-111111111111";
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS" }, body: JSON.stringify(body) });
const SAY = { en: { ask: "Can you fix my bio", done: /The fixes are in/, failed: /Nothing was changed/, left: /2 of 3 AI profile drafts left/, paid: /members with the AI profile/, price: /\$6\.30/ }, it: { ask: "Puoi sistemare la mia bio?", done: /Le correzioni ci sono/, failed: /Non è cambiato niente/, left: /2 su 3/, paid: /ha il profilo IA/, price: /6,30/ } };
const MINE = { name: "Night Shift", handle: "nightshift", bio: "punk band punk", story: "We started in Oakland in 2018.", location: "", work: "", website: "nightshift.example" };
const ANSWER = { changes: [{ field: "bio", text: "Fast punk band from Oakland.", why: "Says it once, and where" }, { field: "location", text: "Oakland", why: "It was empty" }, { field: "story", text: "We played Berghain in 2022.", why: "made up" }], needs: ["When is your next show?"] };

async function tap(locator, label = "") {
  await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `${label}: at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.equal(await locator.evaluate((el, [px, py]) => { const hit = document.elementFromPoint(px, py); return el.contains(hit) ? "" : hit?.className || hit?.tagName || "off screen"; }, [x, y]), "", `${label}: nothing covers the centre`);
  await locator.page().mouse.click(x, y);
}
(async () => {
  const F = await import("../infrastructure/auth-api/sigmund-profile-fix.mjs"); fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  async function open(width, lang, { fails = false, owned = true } = {}) {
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
      if (p === "/profiles" && method === "GET") return route.fulfill(json({ profile: { memberId: me, isOwner: true, cloudProfile: true, ...MINE } }));
      if (p.startsWith("/profiles")) state.saves.push(`${method} ${p}`);
      if (p === "/profile/ai") return route.fulfill(json({ available: true, owned, sigmundBuilds: true, priceCents: 500, feeCents: 130, totalCents: 630, draftsLeftToday: 3, disclaimer: "x", roles: [] }));
      if (p === "/sigmund" && url.searchParams.get("profile")) return route.fulfill(json({ fixes: { owned, usesLeft: 3, nextAt: "", totalCents: 630 } }));
      if (p === "/sigmund") return route.fulfill(json({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30, memory: true, notes: [], history: [] }));
      if (p === "/sigmund/chat" && body.fix === "profile") {
        state.fixes.push(body); if (!owned) return route.fulfill(json({ error: "x", needsPayment: true, totalCents: 630 }, 402)); if (fails) return route.fulfill(json({ error: "x" }, 502));
        const got = F.checkProfileFixes(ANSWER, F.cleanProfile(body.profile), "", body.question || "");
        return route.fulfill(json({ plan: F.profileFixPlan(got.changes), changes: got.changes.map(({ field, why }) => ({ field, why })), needs: got.needs, redesignsLeft: 2, asksLeftToday: 29 }));
      }
      if (p === "/sigmund/chat") { state.asked.push(body); return route.fulfill(json({ answer: "x", sources: [], cards: [], asksLeftToday: 29 })); }
      return route.fulfill(json({}));
    });
    return { ctx, page, state };
  }
  const says = (page, words, label) => page.waitForFunction(source => new RegExp(source).test(document.querySelector(".sigmund-work-now")?.textContent || ""), words.source, { timeout: 20000 }).catch(async () => { throw new Error(`${label}: he said "${await page.locator(".sigmund-work-now").textContent({ timeout: 500 }).catch(() => "nothing")}", not ${words}`); });
  const typed = async (page, words, label) => { await tap(page.locator(".sigmund-button"), `${label} Sigmund`); await page.locator(".sigmund-panel[open]").waitFor(); await page.locator(".sigmund-panel textarea").first().fill(words); await tap(page.locator(".sigmund-send"), `${label} Send`); };
  const box = (page, name) => page.locator(`[data-sigmund-zone=details] [name=${name}]`).inputValue();

  for (const lang of langs) for (const width of widths) {
    const w = SAY[lang], label = `${width}px ${lang}`, snap = [360, 1280].includes(width);
    for (const from of ["epk.html", "profile.html"]) { // typed on another page, and on the profile itself
      const { ctx, page, state } = await open(width, lang);
      await page.goto(`${baseUrl}/${from}`, { waitUntil: "domcontentloaded" }); await typed(page, w.ask, `${label} ${from}`); await says(page, w.done, `${label} ${from}`);
      assert.match(page.url(), /profile\.html/); assert.equal(state.fixes.length, 1); assert.equal(state.fixes[0].question, w.ask); assert.equal(state.fixes[0].profile.story, MINE.story, `${label}: the boxes' own words`); assert.equal(state.asked.length, 0, `${label}: no how-to instead`);
      assert.equal(await box(page, "bio"), "Fast punk band from Oakland."); assert.equal(await box(page, "location"), "Oakland"); assert.equal(await box(page, "story"), MINE.story, `${label}: the made-up show never reaches the page`);
      assert.equal(await page.locator(".sigmund-fix-list li").count(), 2); assert.equal(await page.locator(".sigmund-fix-needs li").count(), 1); assert.match(await page.locator(".sigmund-fix").textContent(), w.left);
      if (snap && from === "epk.html") await page.screenshot({ path: path.join(output, `1-fixed-${lang}-${width}.png`), animations: "disabled" });
      await tap(page.locator(".sigmund-fix-list li").first().locator("button"), `${label} undo one`); assert.equal(await box(page, "bio"), MINE.bio); assert.equal(await box(page, "location"), "Oakland");
      await tap(page.locator(".sigmund-work-undo"), `${label} undo all`); await page.waitForFunction(() => !document.querySelector("[data-sigmund-zone=details] [name=location]").value, null, { timeout: 5000 });
      assert.deepEqual(state.saves, [], `${label}: he saved nothing`); assert.deepEqual(state.errors, [], `${label}: page errors`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${label}: no sideways scroll`); await ctx.close();
    }
    { // He can't: the boxes stay as they were.
      const { ctx, page, state } = await open(width, lang, { fails: true });
      await page.goto(`${baseUrl}/profile.html?sigmund=fix`, { waitUntil: "domcontentloaded" }); await says(page, w.failed, label); assert.equal(await box(page, "bio"), MINE.bio); assert.deepEqual(state.errors, []); await ctx.close();
    }
    { // No AI profile: he says what it comes with, and nothing is asked of the AI.
      const { ctx, page, state } = await open(width, lang, { owned: false });
      await page.goto(`${baseUrl}/profile.html`, { waitUntil: "domcontentloaded" }); await typed(page, w.ask, label); const see = page.locator(".sigmund-roast-pick .sigmund-join"); await see.waitFor(); assert.match(await page.locator(".sigmund-panel").textContent(), w.paid); assert.equal(await see.getAttribute("href"), "/profile.html?sigmund=drive"); assert.equal(state.fixes.length, 0);
      if (snap) await page.screenshot({ path: path.join(output, `2-paid-${lang}-${width}.png`), animations: "disabled" });
      await page.goto(`${baseUrl}/profile.html?sigmund=fix`, { waitUntil: "domcontentloaded" }); await says(page, w.price, label); assert.equal(await box(page, "bio"), MINE.bio); assert.deepEqual(state.errors, []); await ctx.close();
    }
    console.log(`${label} ok`);
  }
  await browser.close(); console.log("Sigmund fixes the profile: typed anywhere, in Edit profile, an Undo for each, nothing saved, at every width in English and Italian.");
})().catch(error => { console.error(error); process.exit(1); });
