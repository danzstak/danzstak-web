"use strict";
// Sigmund opens on the AI buttons and on "you drive" (SIGMUND-BUILDS part 2, spec 66; owner 23 Dec 2026). API mocked, plans
// from the real server module. Profile: "you drive" typed in Ask Sigmund, the questions in his panel, the page filled, the
// member's Save. The price stops him and the return after payment goes on. AI EPK: build, fill, marks, Undo all. Shop: typed
// on another page, he asks which, then opens there. Newsletter: ?sigmund=drive to Send. Switched off: the old sheet.
// 320/360/390/430 and 1280 px, English and Italian, every tap on the centre. Run as browser-checks/sigmund-builds.cjs is.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/sigmund-builds");
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const me = "11111111-1111-4111-8111-111111111111";
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST" }, body: JSON.stringify(body) });
const PRICE = { available: true, priceCents: 500, feeCents: 130, totalCents: 630, disclaimer: "AI drafts can be wrong or out of date." };
const SAY = {
  en: { drive: "You drive", which: "What should I build?", shop: "Shop", profileDone: /Your profile is written/, shopDone: /Your shop is written/, epkDone: /Your EPK is ready/, newsDone: /Your newsletter is written/, yours: /This part is yours/, ask: /Tell me a little/, askShop: /Tell me what you sell/, askNews: /What's new/, undone: /back as it was/ },
  it: { drive: "Guida tu", which: "Cosa costruisco?", shop: "Negozio", profileDone: /Il tuo profilo è scritto/, shopDone: /Il tuo negozio è scritto/, epkDone: /Il tuo EPK è pronto/, newsDone: /La tua newsletter è scritta/, yours: /Questa parte tocca a te/, ask: /Raccontami qualcosa/, askShop: /Dimmi cosa vendi/, askNews: /Che novità/, undone: /com'era prima/ }
};
const KIT = { shortPitch: "Fast punk from Oakland.", shortBio: "Night Shift play Oakland punk.", bio: "Night Shift are an Oakland punk band.", genres: ["punk"], releases: ["Signal Lost, LP, 2024", "Night Bus, EP, 2025"], musicLinks: [{ label: "Signal Lost", url: "https://nightshift.bandcamp.com/album/signal-lost" }] };

async function tap(locator, label = "") {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `${label}: at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.equal(await locator.evaluate((el, [px, py]) => { const hit = document.elementFromPoint(px, py); return el.contains(hit) ? "" : hit?.className || hit?.tagName || "off screen"; }, [x, y]), "", `${label}: nothing covers the centre`);
  await locator.page().mouse.click(x, y);
}
async function shot(page, name) {
  for (let attempt = 1; ; attempt++) {
    try { await page.screenshot({ path: path.join(output, `${name}.png`), animations: "disabled", caret: "hide" }); return; }
    catch (error) { if (attempt >= 3) throw error; await page.waitForTimeout(300); }
  }
}
// The count goes to the server in the background, a moment after the words show: wait for it, then compare.
const counted = async (state, expected) => { for (let n = 0; n < 50 && state.builds.length < expected.length; n++) await new Promise(done => setTimeout(done, 100)); assert.deepEqual(state.builds, expected); };
const line = page => page.locator(".sigmund-work-now");
const says = (page, words, label) => page.waitForFunction(source => new RegExp(source).test(document.querySelector(".sigmund-work-now")?.textContent || ""), words.source, { timeout: 20000 }).catch(async () => { throw new Error(`${label}: he should say ${words}, he says "${await line(page).textContent({ timeout: 500 }).catch(() => "nothing: no panel")}"`); });

(async () => {
  const plan = await import("../infrastructure/auth-api/sigmund-plan.mjs");
  fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
  const browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  async function open(width, lang, { on = true, owned = true } = {}) {
    const ctx = await browser.newContext({ locale: lang === "it" ? "it-IT" : "en-US", viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, deviceScaleFactor: 2, reducedMotion: "reduce" });
    const page = await ctx.newPage(), state = { errors: [], saves: [], builds: [], asked: 0, owned, job: null };
    const flag = on ? { sigmundBuilds: true } : {}, planned = made => on ? { plan: made } : {};
    page.on("pageerror", error => state.errors.push(error.message));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://checkout.stripe.com/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Stripe</title>" }));
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), p = new URL(request.url()).pathname, method = request.method();
      if (method === "OPTIONS") return route.fulfill({ ...json({}), status: 204, body: "" });
      const body = request.postData() ? JSON.parse(request.postData()) : {};
      if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
      if (p === "/profiles" && method === "GET") return route.fulfill(json({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "", location: "", work: "", website: "" } }));
      if (p === "/sigmund") return route.fulfill(json({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30 }));
      if (p === "/sigmund/chat") { if (body.build) state.builds.push(body.build); else state.asked += 1; return route.fulfill(json({ ok: true })); }
      if (p === "/profile/ai") return route.fulfill(json({ ...PRICE, ...flag, owned: state.owned, draftsLeftToday: 3, nextDraftAt: "" }));
      if (p === "/profile/ai/draft") { const draft = { bio: "Drummer in Night Shift.", location: "Oakland", work: "Drummer", website: "", handles: ["nightshiftdrums"] }; return route.fulfill(json({ draft, draftsLeftToday: 2, nextDraftAt: "", ...planned(plan.profilePlan(draft)) })); }
      if (p === "/shop/ai") return route.fulfill(json({ ...PRICE, ...flag, owned: true, listingsLeft: 10 }));
      if (p === "/shop/ai/setup") { const draft = { name: "Hazard Records", about: "Punk vinyl from Oakland." }; return route.fulfill(json({ draft, ...planned(plan.shopPlan(draft)) })); }
      if (p === "/marketplace/shop" && method === "GET") return route.fulfill(json({ shop: { memberId: me, name: "", description: "", status: "draft", products: [] } }));
      const jobNow = () => state.job && { ...state.job, ...(state.job.draft && on ? { plan: plan.epkPlan(state.job.draft) } : {}) };
      if (p === "/epk/ai") return route.fulfill(json({ ...PRICE, ...flag, searchAvailable: true, owned: true, credits: 1, redesigns: { usesLeft: 3, nextAt: "" }, draft: { input: { artistName: "Night Shift" }, confirmed: ["https://nightshift.bandcamp.com"], candidates: [] }, job: jobNow(), review: null }));
      if (p === "/epk/ai/build") { state.job = { id: "job1", kind: "build", artistName: "Night Shift", status: "reading", progress: ["Reading your pages"], alsoFound: [], pictures: [], rewritesLeft: 3 }; return route.fulfill(json({ job: jobNow() })); }
      if (p === "/epk/ai/step") { state.job = { ...state.job, status: "draft_ready", draft: { kit: KIT, aiFields: Object.keys(KIT), sources: {}, checklist: ["Add a press photo"], look: "punk" } }; return route.fulfill(json({ job: jobNow() })); }
      if (p === "/epk" && method === "GET") return route.fulfill(json({ kit: { artistName: "Night Shift", bio: "My own words." }, publicId: "", published: false }));
      if (p === "/fans/senders") return route.fulfill(json({ artist: true, senders: [], sendsFor: [], freeArtists: 3, maxSenders: 5 }));
      if (p === "/fans/newsletter" && method === "GET") return route.fulfill(json({ fans: 3, last: null, nextAt: "", perDay: 2000, ai: { ...PRICE, ...flag, paid: 0, free: true, open: false, drafts: 0, usesLeft: 3, nextAt: "" } }));
      if (p === "/fans/newsletter/ai") { const draft = { subject: "Signal Lost is out", text: "Our LP is out.\n\nNight Shift" }; return route.fulfill(json({ draft, usesLeft: 2, nextAt: "", ...planned(plan.newsPlan(draft)) })); }
      if (p === "/tour-manager/ai-epk/checkout") return route.fulfill(json({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_abc" }));
      if (method !== "GET" && (/^\/(profiles|marketplace)/.test(p) || p === "/epk" || p === "/fans/newsletter")) state.saves.push(`${method} ${p}`);
      return route.fulfill(json({}));
    });
    return { ctx, page, state };
  }
  const ok = async (page, state, label) => { assert.deepEqual(state.errors, [], `${label}: page errors`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${label}: no sideways scroll`); };
  const type = async (page, words) => { await tap(page.locator(".sigmund-button"), "Sigmund"); await page.locator(".sigmund-panel[open]").waitFor(); const box = page.locator(".sigmund-panel textarea, .sigmund-panel input:not([type=file])").first(); await box.fill(words); await tap(page.locator(".sigmund-panel form button[type=submit]"), "Send"); };

  const job = async (width, lang) => {
    const w = SAY[lang], label = `${width}px ${lang}`, snap = lang === "it" ? width === 360 : [360, 1280].includes(width);
    // 1. "You drive" on the profile.
    {
      const { ctx, page, state } = await open(width, lang);
      await page.goto(`${baseUrl}/profile.html`, { waitUntil: "domcontentloaded" });
      await page.locator('button[data-icon="edit"]').first().waitFor(); await type(page, w.drive);
      await says(page, w.ask, label); assert.equal(await page.locator("dialog[open]").count(), 0, `${label}: his panel, not the old sheet`);
      if (snap) await shot(page, `5-profile-asks-${lang}-${width}`);
      await page.locator('.sigmund-work [name="oneLine"]').fill("I drum in a punk band");
      await tap(page.locator('.sigmund-work button[type="submit"]'), label);
      await says(page, w.profileDone, label);
      assert.deepEqual(await page.evaluate(() => { const form = document.querySelector(".edit-profile-panel"); return ["bio", "location", "work"].map(name => form.elements[name].value); }), ["Drummer in Night Shift.", "Oakland", "Drummer"]);
      await tap(page.locator(".sigmund-work .epk-ai-chips button"), `${label} @username`);
      assert.equal(await page.evaluate(() => document.querySelector(".edit-profile-panel").elements.handle.value), "nightshiftdrums");
      if (snap) await shot(page, `6-profile-done-${lang}-${width}`);
      assert.deepEqual(state.saves, [], `${label}: he saved nothing`); assert.equal(state.asked, 0, `${label}: no question used`); await counted(state, ["started", "finished"]);
      const save = page.locator('.edit-profile-panel .edit-actions button[type="submit"]'); await save.scrollIntoViewIfNeeded();
      assert.ok(await save.evaluate(node => { const r = node.getBoundingClientRect(); return node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), `${label}: Save is the member's to tap`);
      await ok(page, state, label); await ctx.close();
    }
    // 2. Not bought: he stops at the price; back from Stripe he goes on.
    {
      const { ctx, page, state } = await open(width, lang, { owned: false });
      await page.goto(`${baseUrl}/profile.html?sigmund=drive`, { waitUntil: "domcontentloaded" });
      await page.locator(".sigmund-work .epk-ai-total").waitFor(); assert.match(await page.locator(".sigmund-work .epk-ai-total").textContent(), /6[.,]30/);
      assert.equal(await page.evaluate(() => document.querySelector(".edit-profile-panel").elements.name.value), "Night Shift", `${label}: the editor opened with the profile in it`);
      await tap(page.locator(".sigmund-work .epk-ai-actions button"), label); await says(page, w.yours, label);
      if (snap) await shot(page, `7-price-${lang}-${width}`);
      await tap(page.locator(".sigmund-work .epk-ai-actions button"), `${label} Pay`); await page.waitForURL("https://checkout.stripe.com/**");
      state.owned = true; await page.goto(`${baseUrl}/profile.html?ai-profile=paid`, { waitUntil: "domcontentloaded" });
      await says(page, w.ask, `${label} after paying`); await ok(page, state, label); await ctx.close();
    }
    // 3. AI EPK: built, filled in, marked to check; the artist's own biography stays; Undo all takes the marks away too.
    {
      const { ctx, page, state } = await open(width, lang);
      await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => document.getElementById("bio")?.value === "My own words.");
      await tap(page.locator("#epkAiStart"), label); await tap(page.locator(".sigmund-work .epk-ai-actions button"), `${label} Build`);
      await says(page, w.epkDone, label);
      assert.deepEqual(await page.evaluate(() => ["shortBio", "bio", "releases", "epkLook"].map(id => document.getElementById(id).value)), [KIT.shortBio, "My own words.", KIT.releases.join("\n"), "punk"]);
      assert.equal(await page.locator('.epk-ai-mark[data-field="shortBio"]').count(), 1, `${label}: marked to check`); assert.equal(await page.locator('.epk-ai-mark[data-field="bio"]').count(), 0);
      assert.equal(await page.locator(".sigmund-work-use").count(), 1, `${label}: his biography waits with Use mine`);
      if (snap) await shot(page, `8-epk-built-${lang}-${width}`);
      await tap(page.locator(".sigmund-work-undo"), `${label} Undo all`); await says(page, w.undone, label);
      assert.equal(await page.locator("#shortBio").inputValue(), ""); assert.equal(await page.locator(".epk-ai-mark").count(), 0, `${label}: no marks after Undo all`);
      await counted(state, ["started", "finished", "undone"]); assert.deepEqual(state.saves, []); await ok(page, state, label); await ctx.close();
    }
    // 4. Typed where there's nothing to build: he asks which, and opens it on its own page.
    {
      const { ctx, page, state } = await open(width, lang);
      await page.goto(`${baseUrl}/record-stores.html`, { waitUntil: "domcontentloaded" }); await type(page, w.drive);
      await page.locator(".sigmund-drive-pick").waitFor(); assert.ok((await page.locator(".sigmund-panel").textContent()).includes(w.which));
      if (snap) await shot(page, `9-which-${lang}-${width}`);
      await tap(page.getByRole("button", { name: w.shop, exact: true }), label); await page.waitForURL("**/store.html?manage=1**");
      await says(page, w.askShop, label); await page.locator('.sigmund-work [name="about"]').fill("Punk vinyl");
      await tap(page.locator('.sigmund-work button[type="submit"]'), label); await says(page, w.shopDone, label);
      assert.deepEqual(await page.evaluate(() => ["shopName", "shopDescription"].map(id => document.getElementById(id).value)), ["Hazard Records", "Punk vinyl from Oakland."]);
      assert.equal(state.asked, 0); assert.deepEqual(state.saves, []); await ok(page, state, label); await ctx.close();
    }
    // 5. The newsletter; Send stays the writer's.
    {
      const { ctx, page, state } = await open(width, lang);
      await page.goto(`${baseUrl}/newsletters.html?sigmund=drive`, { waitUntil: "domcontentloaded" });
      await says(page, w.askNews, label);
      // Every word in his panel reads at 4.5:1, day and night.
      for (const scheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme: scheme });
        const pale = await page.evaluate(() => { const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; const out = []; for (const node of document.querySelectorAll(".sigmund-work p,.sigmund-work label,.sigmund-work button")) { if (!node.textContent.trim() || node.disabled || !node.getClientRects().length) continue; let up = node; while (up && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(up).backgroundColor)) up = up.parentElement; const a = lum(getComputedStyle(node).color), b = lum(getComputedStyle(up || document.body).backgroundColor), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (ratio < 4.5) out.push(`${node.className} ${ratio.toFixed(1)}`); } return out; });
        assert.deepEqual(pale, [], `${label} ${scheme}: readable`);
      }
      await page.emulateMedia({ colorScheme: "light" }); await page.locator(".sigmund-work textarea").fill("Our LP is out");
      if (snap) await shot(page, `10-newsletter-asks-${lang}-${width}`);
      await tap(page.locator(".sigmund-work .ds-fan-join-go"), label); await says(page, w.newsDone, label);
      assert.deepEqual(await page.evaluate(() => [document.querySelector('[name="newsSubject"]').value, document.querySelector('[name="newsText"]').value]), ["Signal Lost is out", "Our LP is out.\n\nNight Shift"]);
      if (snap) await shot(page, `11-newsletter-done-${lang}-${width}`);
      assert.deepEqual(state.saves, [], `${label}: nothing sent`); await ok(page, state, label); await ctx.close();
    }
    // 6. Switched off in Admin: the old sheet and its "Use this".
    if (width === 360) {
      const { ctx, page, state } = await open(width, lang, { on: false });
      await page.goto(`${baseUrl}/store.html?manage=1`, { waitUntil: "domcontentloaded" }); await page.locator("#shopAiSetup:not([disabled])").waitFor(); await tap(page.locator("#shopAiSetup"), label);
      await page.locator("dialog.shop-ai-sheet[open]").waitFor(); assert.equal(await page.locator(".sigmund-work").count(), 0);
      await page.locator('dialog [name="about"]').fill("Punk vinyl"); await page.locator('dialog button[type="submit"]').click(); await page.locator("dialog .profile-ai-draft").waitFor();
      assert.equal(await page.locator("#shopName").inputValue(), "", `${label}: only Use this fills it`); await ok(page, state, label); await ctx.close();
    }
  };
  try {
    const jobs = widths.flatMap(width => langs.map(lang => [width, lang]));
    await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await job(...jobs.shift()); }));
  } finally { await browser.close(); }
  console.log(`Sigmund drives, browser checks passed (${widths.join(", ")}px; ${langs.join(", ")}): "you drive" on the profile, the shop and the newsletter, the AI EPK, the price and after it, Undo all, and the old sheet when he's switched off.`);
  if (process.exitCode !== 1) require("./sigmund-club-list.cjs"); // the clubs as a list they tap: its own file, in this job because the others are full
})().catch(error => { console.error(error); process.exitCode = 1; });
