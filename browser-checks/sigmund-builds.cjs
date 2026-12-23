"use strict";
// Sigmund builds the AI products (SIGMUND-BUILDS, spec 66) in a real browser, API mocked. Part 1, the driver: on the real EPK
// builder, Edit profile and My shop, a plan fills the empty boxes while the member watches, their own words stay behind
// "Use mine", nothing outside [data-sigmund-zone] moves, nothing is saved, Stop halts mid-build, Undo all puts every box
// back, reduced motion fills at once. 320/360/390/430 and 1280 px, English and Italian, every tap on the centre.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8188 node browser-checks/sigmund-builds.cjs (WIDTHS=360 LANGS=it to narrow it)
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/sigmund-builds");
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const me = "11111111-1111-4111-8111-111111111111";
const json = body => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
const SAY = { en: { stop: "Stop", undo: "Undo all", use: "Use mine", done: /Nothing is saved until you save it/, stopped: /still here and not saved/, undone: /back as it was/ }, it: { stop: "Ferma", undo: "Annulla tutto", use: "Usa la mia", done: /Niente è salvato finché non salvi tu/, stopped: /è ancora qui e non è salvato/, undone: /com'era prima/ } };

// Tap the centre of what the member sees (owner rule), at least 44px, with nothing over it.
async function tap(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `tap target at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((el, [px, py]) => el.contains(document.elementFromPoint(px, py)), [x, y]), "nothing covers the centre");
  await locator.page().mouse.click(x, y);
}
async function shot(page, name) {
  for (let attempt = 1; ; attempt++) {
    try { await page.screenshot({ path: path.join(output, `${name}.png`), animations: "disabled", caret: "hide" }); return; }
    catch (error) { if (attempt >= 3) throw error; await page.waitForTimeout(300); }
  }
}
async function open(browser, width, lang, { reduced = false, kit = null } = {}) {
  const ctx = await browser.newContext({ locale: lang === "it" ? "it-IT" : "en-US", viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, deviceScaleFactor: 2, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await ctx.newPage(), state = { errors: [], writes: [] };
  page.on("pageerror", error => state.errors.push(error.message));
  await page.route("https://www.rampify.dev/**", route => route.abort());
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname, method = request.method();
    if (/^\/(epk|profiles|marketplace)/.test(p) && method !== "GET" && p !== "/epk/mixes") state.writes.push(`${method} ${p}`);
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
    if (p === "/profiles") return route.fulfill(json({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "We play fast.", location: "", work: "", website: "" } }));
    if (p === "/epk" && method === "GET") return route.fulfill(json({ kit, publicId: "", published: false }));
    if (p === "/marketplace/shop") return route.fulfill(json({ shop: { memberId: me, name: "Hazard Records", description: "", status: "draft", products: [] } }));
    return route.fulfill(json({}));
  });
  return { ctx, page, state };
}
// /epk/mixes only looks a mix up; it saves nothing.
const ready = page => page.waitForFunction(() => window.danzstakSigmundDriver);
const start = (page, plan, options = {}) => page.evaluate(([plan, options]) => { window.built = null; void window.danzstakSigmundDriver.run(plan, options).then(result => { window.built = result; }); }, [plan, options]);
const finished = async page => { await page.waitForFunction(() => window.built, null, { timeout: 30000 }); return page.evaluate(() => window.built); };
const line = page => page.locator(".sigmund-work-now").textContent();
const layout = page => page.evaluate(() => { const box = node => { const r = node.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; }; return { overflow: document.documentElement.scrollWidth > innerWidth, panel: box(document.querySelector(".sigmund-work")), stop: box(document.querySelector(".sigmund-work-stop")), undo: box(document.querySelector(".sigmund-work-undo")), width: innerWidth, height: innerHeight }; });

// The member's own button is in the open while he works: on screen, clear of the panel, its centre free.
async function reachable(page, selector, label) {
  const look = () => page.evaluate(selector => {
    const node = [...document.querySelectorAll(selector)].find(item => item.getClientRects().length); if (!node) return "missing";
    node.scrollIntoView({ block: "center", behavior: "instant" });
    const r = node.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return node.contains(hit) ? "" : `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}: ${hit ? hit.id || hit.className || hit.tagName : "off screen"}`;
  }, selector);
  let found = await look(); if (found) { await page.waitForTimeout(400); found = await look(); }
  assert.equal(found, "", `${label}: ${selector}`);
}

const EPK = [{ do: "scrollTo", section: "story" }, { do: "fill", field: "shortBio", text: "Night Shift play Oakland punk." }, { do: "fill", field: "bio", text: "Night Shift are an Oakland punk band." }, { do: "addRow", list: "releases", row: "Signal Lost — LP — 2024" }, { do: "addRow", list: "releases", row: "Night Bus — EP — 2025" }, { do: "pickLook", name: "punk" }, { do: "fill", field: "saveDraft", text: "x" }];

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
  const browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  const job = async (width, lang) => {
    const w = SAY[lang], label = `${width}px ${lang}`, snap = lang === "it" ? width === 360 : [360, 1280].includes(width);
    // A. The EPK builder: he fills it, the member's own biography stays, Use mine puts his in, Undo all takes everything back.
    {
      const { ctx, page, state } = await open(browser, width, lang, { kit: { artistName: "Night Shift", bio: "My own words." } });
      await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" }); await ready(page);
      await page.waitForFunction(() => document.getElementById("bio")?.value === "My own words.");
      await page.evaluate(() => { if (document.querySelector(".epk-guided")) document.getElementById("showAllFields").click(); });
      await start(page, EPK);
      await page.waitForFunction(() => document.getElementById("shortBio").value.length > 3);
      const seen = await layout(page);
      assert.equal(seen.overflow, false, `${label}: no sideways scroll`);
      for (const part of [seen.stop, seen.undo]) assert.ok(part.top >= 0 && part.bottom <= seen.height + 1 && part.right <= seen.width + 1, `${label}: Stop and Undo all on screen`);
      if (width < 760) assert.ok(seen.panel.top >= seen.height * 0.5, `${label}: the page stays in view above him (${Math.round(seen.panel.top)})`); else assert.ok(seen.panel.left >= seen.width - 361, `${label}: beside the page`);
      const target = await page.locator("#shortBio").boundingBox();
      assert.ok(target.y >= 0 && target.y < (width < 760 ? seen.panel.top : seen.height), `${label}: the box he is filling is in view (${Math.round(target.y)})`);
      if (snap) await shot(page, `1-epk-working-${lang}-${width}`);
      const result = await finished(page);
      assert.deepEqual({ ...result }, { ok: true, stopped: false, undone: false, refused: 1, filled: 4, offered: 1 }, label);
      assert.deepEqual(await page.evaluate(() => ["shortBio", "bio", "releases", "epkLook"].map(id => document.getElementById(id).value)), ["Night Shift play Oakland punk.", "My own words.", "Signal Lost — LP — 2024\nNight Bus — EP — 2025", "punk"]);
      assert.match(await line(page), w.done);
      if (snap) await shot(page, `2-epk-done-${lang}-${width}`);
      await reachable(page, "#saveDraft", label); await reachable(page, "#publishEpk", label);
      const use = page.locator(".sigmund-work-use"); assert.equal(await use.textContent(), w.use); await tap(use);
      assert.equal(await page.locator("#bio").inputValue(), "Night Shift are an Oakland punk band.");
      const undo = page.locator(".sigmund-work-undo"); assert.equal(await undo.textContent(), w.undo); await tap(undo);
      await page.waitForFunction(() => document.getElementById("shortBio").value === "");
      assert.deepEqual(await page.evaluate(() => ["shortBio", "bio", "releases", "epkLook"].map(id => document.getElementById(id).value)), ["", "My own words.", "", "techno"], `${label}: every box back`);
      assert.match(await line(page), w.undone);
      assert.deepEqual(state.writes, [], `${label}: nothing saved`);
      assert.deepEqual(state.errors, [], `${label}: page errors`);
      // Device Back closes him and stays on the builder.
      await page.goBack(); await page.locator(".sigmund-work").waitFor({ state: "detached" }); assert.match(page.url(), /epk\.html/);
      await ctx.close();
    }
    // B. Edit profile: Stop mid-build; what he finished stays, nothing half typed, nothing saved.
    {
      const { ctx, page, state } = await open(browser, width, lang);
      await page.goto(`${baseUrl}/profile.html`, { waitUntil: "domcontentloaded" }); await ready(page);
      const edit = page.locator('button[data-icon="edit"]').first(); await edit.waitFor({ timeout: 15000 }); await edit.click();
      await page.locator(".edit-profile-panel").waitFor({ state: "visible" });
      const story = "A line long enough to be typed out letter by letter, so the member can stop him in the middle of it.";
      await start(page, [{ do: "fill", field: "location", text: "Oakland" }, { do: "fill", field: "story", text: story }, { do: "fill", field: "work", text: "Band" }]);
      await page.waitForFunction(() => document.querySelector(".edit-profile-panel").elements.story.value.length > 0);
      if (snap) await shot(page, `3-profile-working-${lang}-${width}`);
      const stop = page.locator(".sigmund-work-stop"); assert.equal(await stop.textContent(), w.stop); await tap(stop);
      const result = await finished(page); assert.equal(result.stopped, true, label);
      const held = await page.evaluate(() => { const form = document.querySelector(".edit-profile-panel").elements; return [form.location.value, form.story.value, form.work.value]; });
      assert.equal(held[0], "Oakland"); assert.ok(["", story].includes(held[1]), `${label}: never half a line`); assert.equal(held[2], "");
      await reachable(page, ".edit-actions button[type=submit]", label); await reachable(page, ".edit-screen-save", label);
      assert.match(await line(page), w.stopped); assert.deepEqual(state.writes, [], `${label}: nothing saved`); assert.deepEqual(state.errors, [], `${label}: page errors`);
      await ctx.close();
    }
    // C. My shop, reduced motion: the boxes fill at once, on the full-screen listing form too, and Save is still the seller's.
    {
      const { ctx, page, state } = await open(browser, width, lang, { reduced: true });
      await page.goto(`${baseUrl}/store.html?manage=1`, { waitUntil: "domcontentloaded" }); await ready(page);
      await page.waitForFunction(() => document.getElementById("shopName")?.value === "Hazard Records");
      await tap(page.locator("#addProduct")); await page.locator("#productScreen:not([hidden])").waitFor();
      const began = Date.now();
      await start(page, [{ do: "fill", field: "productTitle", text: "Signal Lost LP" }, { do: "fill", field: "productDescription", text: "Orange vinyl." }, { do: "fill", field: "productPrice", text: "20.00" }, { do: "fill", field: "productStatus", text: "published" }, { do: "waitForMember", button: "saveProduct" }]);
      await page.waitForFunction(() => document.getElementById("productPrice").value === "20.00");
      assert.ok(Date.now() - began < 1500, `${label}: reduced motion fills at once`);
      assert.equal(await page.locator("#productStatus").inputValue(), "draft", `${label}: never published by him`);
      await reachable(page, "#saveProduct", label);
      if (snap) await shot(page, `4-shop-item-${lang}-${width}`);
      assert.deepEqual(state.writes, []);
      await page.locator(".sigmund-work-close").click(); await page.locator(".sigmund-work").waitFor({ state: "detached" });
      assert.equal(await page.locator("#productTitle").inputValue(), "Signal Lost LP", `${label}: closing keeps the draft`);
      assert.deepEqual(state.errors, [], `${label}: page errors`);
      await ctx.close();
    }
  };
  try {
    const jobs = widths.flatMap(width => langs.map(lang => [width, lang]));
    await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await job(...jobs.shift()); }));
  } finally { await browser.close(); }
  console.log(`Sigmund builds, browser checks passed (${widths.join(", ")}px; ${langs.join(", ")}): the driver on the EPK builder, Edit profile and My shop, Use mine, Stop mid-build, Undo all, Back, reduced motion, nothing saved.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
