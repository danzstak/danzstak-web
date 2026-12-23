"use strict";
// Sigmund sorts a Facebook download (SIGMUND-BUILDS part 3, spec 66). A made-up download picked on the profile, read on the
// device, sorted into five groups; one tap moves or leaves out a thing; then Mix, Profile, EPK and shop drafts in turn, each
// saved by the member. API mocked. Also: the EPK's own button opens him, and switched off nothing of his shows.
// 320/360/390/430 and 1280 px, English and Italian, every tap on the centre. Run as browser-checks/sigmund-builds.cjs is.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const fflate = require("../assets/vendor/fflate-0.8.3.js");

const baseUrl = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8188").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/sigmund-builds");
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const me = "11111111-1111-4111-8111-111111111111";
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE" }, body: JSON.stringify(body) });
const face = fs.readFileSync("assets/sigmund-face.jpg"), at = day => Date.parse(`${day}T12:00:00Z`) / 1000, text = value => new Uint8Array(Buffer.from(typeof value === "string" ? value : JSON.stringify(value)));
const SECRET = "Private words to Ana";
const zip = Buffer.from(fflate.zipSync({
  "facebook/profile_information/profile_information.json": text({ profile_v2: { name: { full_name: "Night Shift" }, intro_bio: { text: "Punk trio, loud since 1998" }, current_city: { name: "Oakland, California" } } }),
  "facebook/posts/your_posts_1.json": text([
    { timestamp: at("2024-03-01"), data: [{ post: "Our new single is out" }], attachments: [{ data: [{ media: { uri: "posts/media/gig.jpg", title: "Live at the club" } }] }] },
    { timestamp: at("2024-04-02"), data: [{ post: "My mom is in the hospital" }] },
    { timestamp: at("2024-07-05"), data: [{ post: "Rehearsal tonight" }] }]),
  "facebook/posts/album/0.json": text({ name: "Profile pictures", photos: [{ uri: "posts/media/me.jpg", creation_timestamp: at("2024-01-02") }] }),
  "facebook/facebook_marketplace/items_selling.json": text({ items_selling_v2: [{ title: "Tour shirt", price: "$25.00", description: "Black, large", photos: [{ uri: "marketplace/shirt.jpg" }] }, { title: "Old amp", description: "Loud" }] }),
  "facebook/messages/inbox/ana/message_1.json": text({ messages: [{ content: SECRET }] }),
  "facebook/posts/media/gig.jpg": new Uint8Array(face), "facebook/posts/media/me.jpg": new Uint8Array(face), "facebook/marketplace/shirt.jpg": new Uint8Array(face)
}));
const DOWNLOAD = { name: "facebook-nightshift.zip", mimeType: "application/zip", buffer: zip };
const SAY = {
  en: { where: /Here's where I'd put things/, mine: /Tick that the photos/, profile: /Your profile is filled in/, unsaved: /Save first/, epk: /Your EPK is filled in/, shop: /Things you were selling/, price: /price of at least/, added: /2 drafts are in your shop/, mix: /Your old posts first/ },
  it: { where: /Ecco dove metterei le cose/, mine: /Spunta che foto/, profile: /Il tuo profilo è compilato/, unsaved: /Prima salva/, epk: /Il tuo EPK è compilato/, shop: /Le cose che vendevi/, price: /prezzo di almeno/, added: /2 bozze sono nel tuo negozio/, mix: /Prima i tuoi vecchi post/ }
};
async function tap(locator, label = "") {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `${label}: at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.equal(await locator.evaluate((el, [px, py]) => { const hit = document.elementFromPoint(px, py); return el.contains(hit) ? "" : hit?.className || hit?.tagName || "off screen"; }, [x, y]), "", `${label}: nothing covers the centre`);
  await locator.page().mouse.click(x, y);
}
const shot = async (page, name) => { for (let tries = 1; ; tries++) try { await page.screenshot({ path: path.join(output, `${name}.png`), animations: "disabled", caret: "hide" }); return; } catch (error) { if (tries >= 3) throw error; await page.waitForTimeout(300); } };
const says = (page, words, label) => page.waitForFunction(source => new RegExp(source).test(document.querySelector(".sigmund-work-now")?.textContent || ""), words.source, { timeout: 20000 }).catch(async () => { throw new Error(`${label}: he should say ${words}, says: ${await page.locator(".sigmund-work-now").textContent().catch(() => "no panel")}`); });

// Every picture in his panel really shows.
const drawn = (page, n, label) => page.waitForFunction(want => { const all = [...document.querySelectorAll(".sigmund-sort-pic")]; return all.length === want && all.every(img => img.complete && img.naturalWidth > 0); }, n, { timeout: 8000 }).catch(() => { throw new Error(`${label}: ${n} pictures should show`); });

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  async function open(width, lang, { on = true } = {}) {
    const ctx = await browser.newContext({ locale: lang === "it" ? "it-IT" : "en-US", viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, deviceScaleFactor: 2, reducedMotion: "reduce" });
    const page = await ctx.newPage(), state = { errors: [], posts: [], products: [], sent: "", epk: 0, profiles: [], reads: 0 };
    page.on("pageerror", error => state.errors.push(error.message));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com/**", route => route.fulfill({ ...json({}), headers: { ...json({}).headers, "access-control-allow-origin": "*" } }));
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), p = new URL(request.url()).pathname, method = request.method();
      if (method === "OPTIONS") return route.fulfill({ ...json({}), status: 204, body: "" });
      const raw = request.postData() || ""; state.sent += raw; const body = raw.startsWith("{") ? JSON.parse(raw) : {};
      if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
      if (p === "/profiles") { if (method !== "GET") state.profiles.push(body); return route.fulfill(json({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "", location: "", work: "", website: "", ...body } })); }
      if (["/epk/ai", "/profile/ai", "/shop/ai"].includes(p)) return route.fulfill(json({ available: true, owned: true, credits: 0, listingsLeft: 10, draftsLeftToday: 3, priceCents: 500, feeCents: 130, totalCents: 630, disclaimer: "AI drafts can be wrong.", redesigns: { usesLeft: 3 }, draft: null, job: null, ...(on ? { sigmundBuilds: true } : {}) }));
      if (p === "/epk/facebook") { state.reads += 1; return route.fulfill(json({ kit: { shortBio: "Night Shift play loud Oakland punk.", notableShows: ["Gilman, 2023"] }, picks: { music: [], video: [], files: [] } })); }
      if (p === "/epk" && method === "GET") return route.fulfill(json({ kit: { artistName: "Night Shift" }, publicId: "", published: false }));
      if (p === "/epk") { state.epk += 1; return route.fulfill(json({ publicId: "", published: false })); }
      if (p === "/secure-posts" && method === "POST") { if (body.importCheckOnly) return route.fulfill(json({ exists: false })); state.posts.push(body); return route.fulfill(json({ post: { id: "p1" } })); }
      if (p === "/marketplace/shop") return route.fulfill(json({ shop: { memberId: me, name: "Hazard Records", description: "", status: "draft", products: [] } }));
      if (p === "/marketplace/products") { state.products.push(body); return route.fulfill(json({ product: { id: "x" } }, 201)); }
      if (/stories|media/.test(p) && method === "POST") return route.fulfill(json({ uploadUrl: "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com/x", mediaKey: "users/x/item.jpg", id: "m1" }));
      return route.fulfill(json({}));
    });
    return { ctx, page, state };
  }
  const calm = async (page, state, label) => { assert.deepEqual(state.errors, [], `${label}: page errors`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll(".sigmund-work-body")].some(node => node.scrollWidth > node.clientWidth + 1)), false, `${label}: no sideways scroll`); };

  const job = async (width, lang) => {
    const w = SAY[lang], label = `${width}px ${lang}`, snap = lang === "it" ? width === 360 : [360, 1280].includes(width), { ctx, page, state } = await open(width, lang);
    const count = place => page.locator(`[data-place="${place}"] .sigmund-sort-count`).textContent().then(Number), row = words => page.locator(".sigmund-sort-list li").filter({ hasText: words }), group = place => page.locator(`[data-place="${place}"] > summary`);
    await page.goto(`${baseUrl}/profile.html?sigmund=sort`, { waitUntil: "domcontentloaded" });
    await page.locator(".sigmund-sort-files").waitFor({ state: "attached" }); await page.locator(".sigmund-sort-files").setInputFiles(DOWNLOAD);
    await says(page, w.where, label);
    assert.deepEqual(await Promise.all(["profile", "epk", "shop", "mix", "left"].map(count)), [4, 3, 2, 2, 1], `${label}: where each thing goes`);
    assert.equal(state.sent.includes(SECRET), false, `${label}: messages are never read`);
    await drawn(page, 3, label);
    if (snap) await shot(page, `12-sort-${lang}-${width}`);
    // One tap out, one tap back, one tap to another place.
    await tap(group("mix"), label); await tap(row("Rehearsal tonight").locator('[data-to="left"]'), `${label} leave out`); assert.equal(await count("mix"), 1); assert.equal(await count("left"), 2);
    await tap(row("Punk trio").locator('[data-to="epk"]'), `${label} move`); assert.equal(await count("epk"), 4); await tap(group("epk"), label); await tap(row("Punk trio").locator('[data-to="profile"]'), `${label} move back`);
    const go = page.locator(".sigmund-sort > .ds-btn-primary"); await tap(go, label); assert.match(await page.locator(".sigmund-sort .epk-ai-status").textContent(), w.mine, `${label}: the photos need the tick`);
    await tap(page.locator(".sigmund-sort-mine"), label); await tap(go, `${label} Put it in`);
    // Old posts: Pivot's own import, only the ones he put there, Just me.
    const importer = page.locator("#facebookImportDialog, dialog[open]").filter({ has: page.locator("[data-cert]") }); await importer.locator(".facebook-import-item").first().waitFor();
    assert.deepEqual(await importer.locator(".facebook-import-item input[type=checkbox]").evaluateAll(nodes => nodes.filter(node => node.checked).length), 1, `${label}: one post chosen`);
    assert.equal(await importer.locator("[data-audience]").inputValue(), "private");
    await importer.locator("[data-cert]").check(); await importer.locator("[data-import], [data-run]").first().click();
    await page.waitForFunction(() => /1 post|1 di|Finished|Finito|importat/i.test(document.querySelector(".facebook-import-status")?.textContent || ""));
    for (let i = 0; i < 80 && !state.posts.length; i++) await page.waitForTimeout(100);
    assert.deepEqual(state.posts.map(post => [post.content, post.audience, post.originalCreatedAt.slice(0, 10)]), [["Our new single is out", "private", "2024-03-01"]]);
    await page.waitForFunction(() => { const close = document.querySelector("dialog[open] header button"); return close && !close.disabled; }); await page.locator("dialog[open] header button").first().click();
    // The profile, then Save.
    await says(page, w.profile, label);
    assert.deepEqual(await page.evaluate(() => { const form = document.querySelector(".edit-profile-panel"); return ["name", "bio", "location"].map(name => form.elements[name].value); }), ["Night Shift", "Punk trio, loud since 1998", "Oakland, California"]);
    assert.deepEqual(state.profiles, [], `${label}: he saved nothing`); assert.equal(await page.locator(".sigmund-sort-use button").count(), 1); await drawn(page, 1, label);
    if (snap) await shot(page, `13-sort-profile-${lang}-${width}`);
    await tap(page.locator(".sigmund-sort-next"), label); await says(page, w.unsaved, label);
    const save = page.locator('.edit-profile-panel .edit-actions button[type="submit"]'); await save.scrollIntoViewIfNeeded(); await save.click();
    for (let i = 0; i < 80 && !state.profiles.length; i++) await page.waitForTimeout(100); assert.equal(state.profiles.length, 1); await page.waitForTimeout(300);
    await Promise.all([page.waitForURL("**/epk.html**"), tap(page.locator(".sigmund-sort-next"), `${label} Next`)]);
    // The EPK, on its own page, from what waited on the device.
    await says(page, w.epk, label);
    assert.deepEqual(await page.evaluate(() => ["shortBio", "notableShows"].map(id => document.getElementById(id).value)), ["Night Shift play loud Oakland punk.", "Gilman, 2023"]); assert.equal(state.epk, 0, `${label}: not saved for them`);
    if (snap) await shot(page, `14-sort-epk-${lang}-${width}`);
    await page.locator("#saveDraft").scrollIntoViewIfNeeded(); await page.locator("#saveDraft").click(); for (let i = 0; i < 80 && !state.epk; i++) await page.waitForTimeout(100); await page.waitForTimeout(200);
    await Promise.all([page.waitForURL("**/store.html**"), tap(page.locator(".sigmund-sort-next"), `${label} Next`)]);
    // The shop: a missing price is asked for; drafts only, never published.
    await says(page, w.shop, label); const add = page.locator(".sigmund-sort > .ds-btn-primary"); await tap(add, label); assert.match(await page.locator(".sigmund-sort .epk-ai-status").textContent(), w.price); assert.equal(state.products.length, 0);
    await page.locator(".sigmund-sort-shop li").nth(1).locator("input").fill("40"); if (snap) await shot(page, `15-sort-shop-${lang}-${width}`);
    await tap(add, `${label} Add as drafts`); await says(page, w.added, label);
    assert.deepEqual(state.products.map(item => [item.title, item.priceCents, item.status, item.imageKey || ""]), [["Tour shirt", 2500, "draft", "users/x/item.jpg"], ["Old amp", 4000, "draft", ""]]);
    assert.equal(state.reads, 1, `${label}: read once`); await calm(page, state, label);
    await page.goto(`${baseUrl}/profile.html?sigmund=sort`, { waitUntil: "domcontentloaded" }); await page.locator(".sigmund-sort-files").waitFor({ state: "attached" }); assert.equal(await page.locator(".sigmund-sort > button").count(), 1, `${label}: nothing left on the device`);
    await ctx.close();
    if (width !== 360) return;
    // The EPK's own "Fill from my Facebook download" opens him, with the EPK first; switched off, the old way.
    for (const on of [true, false]) {
      const at = await open(width, lang, { on });
      await at.page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" }); await at.page.waitForFunction(() => window.danzstakEpkBuilderLoaded && document.getElementById("artistName")?.value === "Night Shift");
      await at.page.locator("#epkFacebook input[type=file]").setInputFiles(DOWNLOAD);
      if (on) {
        await says(at.page, w.where, `${label} EPK`); await tap(at.page.locator('[data-place="mix"] > summary'), label);
        for (let left = 2; left; left--) await tap(at.page.locator('[data-place="mix"] [data-to="left"]').first(), label);
        await tap(at.page.locator(".sigmund-sort-mine"), label); await tap(at.page.locator(".sigmund-sort > .ds-btn-primary"), label); await says(at.page, w.epk, `${label} EPK first`);
      } else { await at.page.locator("dialog.epk-fb-sheet, dialog[open]").first().waitFor(); assert.equal(await at.page.locator(".sigmund-work").count(), 0); }
      assert.deepEqual(at.state.errors, []); await at.ctx.close();
    }
  };
  try { const jobs = widths.flatMap(width => langs.map(lang => [width, lang])); await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await job(...jobs.shift()); })); }
  finally { await browser.close(); }
  console.log(`Sigmund sorts, browser checks passed (${widths.join(", ")}px; ${langs.join(", ")}): the list, one-tap moves, the photos tick, old posts just for them, the profile, the EPK and shop drafts in turn, nothing saved for the member, nothing left on the device.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
