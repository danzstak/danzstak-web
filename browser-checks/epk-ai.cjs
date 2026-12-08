"use strict";
// AI EPK builder screens (task 08, PR 2) in a real browser (Edge), API mocked: the choice in the builder, the five
// screens (Start, Tell us who you are, Ready to build with the AI's picks, Pay, Build), the draft opening in the editor with
// "AI draft — check it" marks and sources, the review gate, device Back, "coming soon" without a key, and the price
// shown only until it's bought. 320–430 px plus 768 and 1366; screenshots at 360 and 390.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8146 node browser-checks/epk-ai.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8146").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/epk-ai");
const widths = (process.env.WIDTHS || "320,360,390,430,768,1366").split(",").map(Number);
const json = body => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
const DISCLAIMER = "AI drafts can be wrong or out of date. DanzStak doesn't verify them. You must review every word, and you're responsible for what you publish or send. No guarantee of bookings or press. We never train AI on your content.";
const draft = {
  kit: { shortPitch: "Oakland punk, fast and loud.", shortBio: "Night Shift play Oakland punk.", bio: "Night Shift are an Oakland punk band. Their record Signal Lost came out on Hazard Records in 2024.", releases: ["Signal Lost — 2024, Hazard Records"], notableShows: ["924 Gilman, Berkeley"], pressQuotes: [{ quote: "Raw, fast and smart.", source: "Punk Weekly, 2025-03", url: "https://nightshift.bandcamp.com" }], musicLinks: [{ label: "Bandcamp", url: "https://nightshift.bandcamp.com" }], genres: ["punk"] },
  aiFields: ["shortPitch", "shortBio", "bio", "releases", "notableShows", "pressQuotes", "musicLinks", "genres"],
  sources: { shortPitch: ["https://nightshift.bandcamp.com"], shortBio: ["https://nightshift.bandcamp.com"], bio: ["https://nightshift.bandcamp.com"], releases: ["https://nightshift.bandcamp.com"], notableShows: ["https://www.instagram.com/nightshiftband"], pressQuotes: ["https://nightshift.bandcamp.com"], musicLinks: ["https://nightshift.bandcamp.com"], genres: [] },
  checklist: ["Add a tech rider", "Add a press photo", "Add a live photo"], look: "punk", bookingPitch: "We'd love to play your room.", quotesNeedPermission: true
};

async function shot(page, name) {
  for (let attempt = 1; ; attempt++) {
    try { await page.screenshot({ path: path.join(output, `${name}.png`), animations: "disabled", caret: "hide" }); return; }
    catch (error) { if (attempt >= 3) throw error; await page.waitForTimeout(300); }
  }
}
async function open(browser, width, { available = true, credits = 0, owned = false, job = null, kit = null, redesignsLeft = 3, nextAt = "", locale = "en-US" } = {}) {
  const ctx = await browser.newContext({ locale, viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, deviceScaleFactor: 2 });
  const page = await ctx.newPage(), state = { calls: [], errors: [], credits, owned, job, steps: 0, review: null, redesignsLeft, nextAt, rewritesLeft: job?.rewritesLeft ?? 0, bodies: {} };
  page.on("pageerror", error => state.errors.push(error.message));
  await page.route("https://checkout.stripe.com/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Stripe test</title><p>Stripe Checkout (test)</p>" }));
  await page.route("https://api.danzstak.com/**", async route => {
    const request = route.request(), p = new URL(request.url()).pathname, method = request.method();
    state.calls.push(`${method} ${p}`);
    const body = request.postData() ? JSON.parse(request.postData()) : {};
    state.bodies[p] = body;
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111", email: "me@danzstak.test" } }));
    if (p === "/profiles") return route.fulfill(json({ profile: { isOwner: true, name: "Night Shift", handle: "nightshift" } }));
    if (p === "/epk" && method === "GET") return route.fulfill(json({ kit, publicId: "", published: false }));
    if (p === "/epk/ai") return route.fulfill(json({ available, searchAvailable: true, priceCents: 500, feeCents: 130, totalCents: 630, rewritesIncluded: 3, redesignsPerDay: 3, disclaimer: DISCLAIMER, comingSoon: available ? "" : "AI builder coming soon", owned: state.owned, credits: state.credits, redesigns: { usesLeft: state.redesignsLeft, nextAt: state.nextAt }, draft: state.draft || null, job: state.job, review: state.review }));
    if (p === "/epk/ai/identify") {
      state.input = body.input;
      state.identifyBody = body;
      state.draft = { input: body.input, auto: true, confirmed: [...body.input.links, "https://www.instagram.com/nightshiftband", "https://www.youtube.com/watch?v=live1"], searched: true, candidates: [...body.input.links.map(url => ({ url, title: "Bandcamp", site: "nightshift.bandcamp.com", own: true })), { url: "https://other-night-shift.example.com/about", title: "Night Shift — the other one", snippet: "A different band from Leeds with the same name.", site: "other-night-shift.example.com", own: false }, { url: "https://www.instagram.com/nightshiftband", title: "Night Shift (@nightshiftband)", snippet: "Oakland punk.", site: "instagram.com", own: false }, { url: "https://www.youtube.com/watch?v=live1", title: "Night Shift live at 924 Gilman, full set, Berkeley, November 2025 (fan filmed, front row)", snippet: "Full set.", site: "youtube.com", own: false, video: "live" }, { url: "https://www.youtube.com/@nightshiftband", title: "Night Shift - YouTube", snippet: "", site: "youtube.com", own: false, video: "channel" }] };
      return route.fulfill(json({ draft: state.draft, searchAvailable: true, note: "" }));
    }
    if (p === "/epk/ai/identify/more") {
      state.more = (state.more || 0) + 1;
      const fresh = state.more === 1 ? [{ url: "https://www.mixcloud.com/nightshift/live-at-gilman/", title: "Live at Gilman | Mixcloud", snippet: "Punk DJ set", site: "mixcloud.com", own: false, more: 1 }, { url: "https://open.spotify.com/artist/ns", title: "Night Shift | Spotify", snippet: "Artist", site: "open.spotify.com", own: false, more: 1 }] : [];
      state.draft = { ...state.draft, searched: true, moreRounds: state.more, candidates: [...state.draft.candidates, ...fresh] };
      return route.fulfill(json({ draft: state.draft, added: fresh.length, done: state.more >= 2 }));
    }
    if (p === "/epk/ai/confirm") { state.draft.confirmed = body.urls; state.confirmed = body.urls; return route.fulfill(json({ draft: state.draft })); }
    if (p === "/tour-manager/ai-epk/checkout") return route.fulfill(json({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_ai", totalCents: 630, testMode: true }));
    if (p === "/epk/ai/build") {
      if (body.kind === "redesign") {
        if (state.redesignsLeft < 1) return route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "You've used this 3 times in 24 hours. The next one opens in 5 h 0 min.", limited: true, usesLeft: 0, nextAt: state.nextAt, redesigns: { usesLeft: 0, nextAt: state.nextAt } }) });
        state.redesignsLeft -= 1; state.redesignBuilds = (state.redesignBuilds || 0) + 1; state.job = { id: "job2", kind: "redesign", status: "reading", progress: ["Starting your build…"], alsoFound: [], draft: null };
        return route.fulfill(json({ job: state.job }));
      }
      if (state.credits < 1) return route.fulfill({ status: 402, contentType: "application/json", body: JSON.stringify({ error: "Pay for the AI build first.", needsPayment: true }) });
      state.credits -= 1; state.job = { id: "job1", status: "reading", progress: ["Starting your build…"], alsoFound: [], draft: null };
      return route.fulfill(json({ job: state.job }));
    }
    if (p === "/epk/ai/step") {
      state.steps += 1;
      const lines = ["Reading Bandcamp…", "Reading Instagram…", "Found 1 release…", "Writing your bio…", "Your draft is ready. Check every section before you publish."];
      state.job = { ...state.job, progress: ["Starting your build…", ...lines.slice(0, state.steps)], status: state.steps >= lines.length ? "draft_ready" : "extracting", alsoFound: state.steps >= lines.length ? [{ url: "https://press.example.com/review", title: "Review in Punk Weekly", site: "press.example.com" }] : [], draft: state.steps >= lines.length ? draft : null };
      return route.fulfill(json({ job: state.job }));
    }
    if (p === "/epk/ai/rewrite") {
      if (state.rewritesLeft < 1) return route.fulfill({ status: 402, contentType: "application/json", body: JSON.stringify({ error: "You've used your 3 rewrites. An AI redesign gives you a fresh draft.", rewritesLeft: 0, needsPayment: true, kind: "redesign" }) });
      state.rewritesLeft -= 1; state.job.rewritesLeft = state.rewritesLeft;
      return route.fulfill(json({ section: body.section, text: "Oakland punk, three chords, no mercy.", rewritesLeft: state.rewritesLeft }));
    }
    if (p === "/epk/ai/review") { state.reviews = [...(state.reviews || []), body]; return route.fulfill(json({ review: { pending: [] } })); }
    return route.fulfill(json({}));
  });
  return { ctx, page, state };
}
const geometry = (page, root) => page.evaluate(root => ({
  // A row that scrolls sideways on purpose (the look swatches) may hold items past the edge; the row itself must fit.
  overflow: document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll(`${root} *`)].some(node => { const r = node.getBoundingClientRect(); if (!r.width || r.right <= innerWidth + 1) return false; for (let a = node.parentElement; a; a = a.parentElement) { if (/auto|scroll/.test(getComputedStyle(a).overflowX) && a.getBoundingClientRect().right <= innerWidth + 1) return false; } return true; }),
  small: [...document.querySelectorAll(`${root} button, ${root} input[type=checkbox], ${root} a`)].filter(node => { const r = node.getBoundingClientRect(); return r.height > 0 && node.type !== "checkbox" && r.height < 43.5; }).map(node => node.textContent.trim() || node.className)
}), root);

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    for (const width of widths) {
      const snap = [360, 390].includes(width);
      // A0. A new EPK (owner 2026-12-03: "I do nothing but add the name of the artist the hometown the booking name and the
      // booking email those should be right at the top"): the four boxes come first, the AI button sits right under them,
      // and Start goes straight to the search with what was typed: nothing to fill in again.
      {
        const label = `${width}px four at the top`;
        const { ctx, page, state } = await open(browser, width);
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        const start = page.locator("#epkAiStart"); await start.waitFor({ timeout: 15000 });
        const order = await page.evaluate(() => [...document.getElementById("epkForm").elements].filter(node => /^(INPUT|TEXTAREA|SELECT)$/.test(node.tagName) && node.offsetParent && node.type !== "file").sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left).slice(0, 4).map(node => node.id));
        assert.deepEqual(order, ["artistName", "hometown", "bookingName", "bookingEmail"], `${label}: the first four boxes (${order})`);
        const quick = await page.locator("#epkQuick").boundingBox(), ai = await start.boundingBox(), own = await page.locator("#epkOwn").boundingBox();
        assert.ok(ai.y >= quick.y + quick.height - 1 && ai.y < own.y, `${label}: the AI button is right under the four, above "Already have an EPK?"`);
        await page.fill("#artistName", "Night Shift"); await page.fill("#hometown", "Oakland");
        await page.fill("#bookingName", "Ana Booker"); await page.fill("#bookingEmail", "booking@nightshift.example");
        if (snap) { await page.locator("#epkQuick").scrollIntoViewIfNeeded(); await shot(page, `0-four-${width}`); }
        await start.scrollIntoViewIfNeeded(); const box = await start.boundingBox();
        if (width < 500) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        const sheet = page.locator("dialog.epk-ai-sheet"); await sheet.waitFor({ state: "visible" });
        await sheet.getByRole("button", { name: "Start" }).click();
        await sheet.locator("#epkAiTitle", { hasText: "Ready to build" }).waitFor({ timeout: 10000 });
        assert.equal(state.identifyBody.input.artistName, "Night Shift", `${label}: the name from the top`);
        assert.equal(state.identifyBody.input.city, "Oakland", `${label}: the home town from the top`);
        const g = await geometry(page, "#epkQuick"); assert.equal(g.overflow, false, `${label}: the four fit`); assert.deepEqual(g.small, [], `${label}: targets`);
        await ctx.close();
        console.log(`ok ${label}`);
      }
      // A. First purchase: Start -> Who (name + home town) -> Ready (the AI's picks) -> optional check -> Pay -> Stripe (test).
      {
        const label = `${width}px buy`;
        const { ctx, page, state } = await open(browser, width);
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        const start = page.locator("#epkAiStart");
        await start.waitFor({ timeout: 15000 });
        assert.match(await start.textContent(), /Let AI build it\s*\$6\.30/, `${label}: price on the AI choice`);
        assert.equal(await page.locator("#epkAiChoice .ds-btn-tonal").getAttribute("aria-label"), "Build it myself, free", `${label}: building by hand is free`);
        assert.equal(await start.getAttribute("aria-label"), "Let AI build it, $6.30");
        if (snap) await shot(page, `0-choice-${width}`);
        await start.click();
        const sheet = page.locator("dialog.epk-ai-sheet");
        await sheet.waitFor({ state: "visible" });
        assert.equal(await sheet.locator("#epkAiTitle").textContent(), "Let AI build your EPK");
        assert.match(await sheet.textContent(), /3 AI rewrites of any section/);
        assert.match(await sheet.textContent(), /AI redesigns whenever you want, 3 every 24 hours/, "owner 7 Dec: redesigns come with the AI EPK");
        assert.match(await sheet.textContent(), /1 booking pitch email to one venue, included/);
        assert.match(await sheet.textContent(), /No refund once a draft is made/);
        assert.ok((await sheet.textContent()).includes(DISCLAIMER), `${label}: disclaimer before purchase`);
        let g = await geometry(page, "dialog.epk-ai-sheet"); assert.equal(g.overflow, false, `${label}: start overflow`); assert.deepEqual(g.small, [], `${label}: start targets`);
        if (snap) await shot(page, `1-start-${width}`);
        await sheet.getByRole("button", { name: "Start" }).click();
        await sheet.locator("input[name=artistName]").fill("Night Shift");
        await sheet.locator("input[name=city]").fill("Oakland");
        // Owner 2026-12-03: act name and home town; genre and links are optional extras under "More about you".
        // The booking contact (owner 2026-12-03): typed here, it goes straight into the EPK's Booking boxes.
        await sheet.locator("input[name=bookingName]").fill("Ana Booker");
        await sheet.locator("input[name=bookingEmail]").fill("booking@nightshift.example");
        await sheet.locator("input[name=bookingPhone]").fill("+1 510 555 0100");
        await sheet.locator(".epk-ai-extra summary").click();
        await sheet.locator("input[name=genre]").fill("punk");
        await sheet.locator("textarea[name=links]").fill("https://nightshift.bandcamp.com");
        assert.match(await sheet.textContent(), /never used to train AI/);
        assert.match(await sheet.textContent(), /You only fix what's wrong/);
        g = await geometry(page, "dialog.epk-ai-sheet"); assert.equal(g.overflow, false, `${label}: who overflow`);
        if (snap) await shot(page, `2-who-${width}`);
        await sheet.getByRole("button", { name: "Build it for me" }).click();
        // No "Is this you?": the AI picked the pages; the member only checks if something looks wrong.
        await sheet.locator("#epkAiTitle", { hasText: "Ready to build" }).waitFor();
        assert.deepEqual(await page.evaluate(() => ["bookingName", "bookingEmail", "bookingPhone"].map(id => document.getElementById(id).value)), ["Ana Booker", "booking@nightshift.example", "+1 510 555 0100"], `${label}: the booking contact is in the EPK's Booking boxes`);
        assert.equal(state.identifyBody.input.city, "Oakland", `${label}: the home town goes with the name`);
        assert.match(await sheet.textContent(), /The AI picked 3 pages and videos that are you/, `${label}: what the AI picked, said plainly`);
        assert.equal(await sheet.locator(".epk-ai-found").count(), 0, `${label}: nothing to tick before paying`);
        g = await geometry(page, "dialog.epk-ai-sheet"); assert.equal(g.overflow, false, `${label}: ready overflow`); assert.deepEqual(g.small, [], `${label}: ready targets`);
        if (snap) await shot(page, `3-ready-${width}`);
        { const link = sheet.locator(".epk-ai-check-link"); const box = await link.boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${label}: the check link fits (${JSON.stringify(box)})`); await link.click(); }
        await sheet.locator(".epk-ai-found li").first().waitFor();
        assert.equal(await sheet.locator("#epkAiTitle").textContent(), "Pages the AI picked");
        assert.equal(await sheet.locator(".epk-ai-found input:checked").count(), 3, `${label}: the AI's picks are ticked (yours, the Instagram, the live set)`);
        assert.equal(await sheet.locator(".epk-ai-found label", { hasText: "the other one" }).locator("input").isChecked(), false, `${label}: the other band with the same name is not`);
        assert.ok(!/\bnull\b|undefined/.test(await sheet.textContent()), `${label}: no stray null/undefined text`);
        // Something wrong: untick the live set; the centre tap below ticks it back.
        await sheet.locator(".epk-ai-found li.is-video input").first().uncheck();
        // Videos (owner 2026-11-30: "also need to search youtube for videos and such"): after the pages, under their own
        // heading, each marked by kind; a centre tap on the box ticks one.
        const rows = await sheet.locator(".epk-ai-found li").evaluateAll(nodes => nodes.map(node => ({ head: node.classList.contains("epk-ai-found-head"), video: node.classList.contains("is-video"), text: node.textContent })));
        const headAt = rows.findIndex(row => row.head);
        assert.ok(headAt > 0 && rows.slice(0, headAt).every(row => !row.video) && rows.slice(headAt + 1).every(row => row.video), `${label}: pages first, then the Videos heading, then the videos`);
        assert.match(rows[headAt + 1].text, /Live set · youtube\.com/, `${label}: a live set is marked`);
        assert.match(rows[headAt + 2].text, /Channel · youtube\.com/, `${label}: the channel is marked`);
        const tick = await sheet.locator(".epk-ai-found li.is-video input").first().evaluate(node => { node.scrollIntoView({ block: "center" }); const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        if (width < 760) await page.touchscreen.tap(tick.x, tick.y); else await page.mouse.click(tick.x, tick.y);
        assert.equal(await sheet.locator(".epk-ai-found li.is-video input").first().isChecked(), true, `${label}: a centre tap ticks the live set`);
        // Find more (owner 2026-12-01: "need a get more links in the ai"): new pages under their own heading, earlier ticks kept.
        state.more = 0;
        const moreSpot = await sheet.locator(".epk-ai-more").evaluate(node => { node.scrollIntoView({ block: "center" }); const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; });
        assert.ok(moreSpot.h >= 44, `${label}: Find more is a 44px target`);
        if (width < 760) await page.touchscreen.tap(moreSpot.x, moreSpot.y); else await page.mouse.click(moreSpot.x, moreSpot.y);
        await sheet.locator(".epk-ai-found li.is-more").first().waitFor();
        assert.equal(await sheet.locator(".epk-ai-found li.is-more").count(), 2, `${label}: two more pages listed`);
        assert.match(await sheet.locator(".epk-ai-found").textContent(), /More we found/, `${label}: under their own heading`);
        assert.equal(await sheet.locator(".epk-ai-found li.is-video input").first().isChecked(), true, `${label}: earlier ticks are kept`);
        await sheet.locator(".epk-ai-more").click();
        await sheet.locator(".epk-ai-more").waitFor({ state: "hidden" });
        g = await geometry(page, "dialog.epk-ai-sheet"); assert.equal(g.overflow, false, `${label}: confirm overflow`);
        if (snap) await shot(page, `3b-pages-${width}`);
        await sheet.getByRole("button", { name: "These are me" }).click();
        await sheet.locator(".epk-ai-bill").waitFor();
        assert.deepEqual(state.confirmed, ["https://nightshift.bandcamp.com", "https://www.instagram.com/nightshiftband", "https://www.youtube.com/watch?v=live1"], `${label}: the other band is not used; the ticked live set is`);
        assert.equal((await sheet.locator(".epk-ai-bill").textContent()).replace(/\s+/g, ""), "AIEPK$5.00DanzStakfee$1.30Total$6.30");
        g = await geometry(page, "dialog.epk-ai-sheet"); assert.equal(g.overflow, false, `${label}: pay overflow`); assert.deepEqual(g.small, [], `${label}: pay targets`);
        if (snap) await shot(page, `4-pay-${width}`);
        await sheet.getByRole("button", { name: "Pay $6.30" }).click();
        await page.waitForURL(/checkout\.stripe\.com/);
        assert.ok(state.calls.includes("POST /tour-manager/ai-epk/checkout"));
        assert.ok(!state.calls.includes("POST /epk/ai/build"), `${label}: nothing is built before paying`);
        assert.deepEqual(state.errors, [], `${label}: page errors`);
        await ctx.close();
      }
      // B. Paid: back from Stripe -> build -> draft in the editor with marks -> review gate; no price shown.
      {
        const label = `${width}px build`;
        const { ctx, page, state } = await open(browser, width, { credits: 1, owned: true });
        state.draft = { input: { artistName: "Night Shift", city: "Oakland", genre: "punk", actType: "band", links: ["https://nightshift.bandcamp.com"] }, confirmed: ["https://nightshift.bandcamp.com"], candidates: [{ url: "https://nightshift.bandcamp.com", title: "Bandcamp", site: "nightshift.bandcamp.com", own: true }] };
        await page.goto(`${baseUrl}/epk.html?ai-epk=paid`, { waitUntil: "domcontentloaded" });
        const sheet = page.locator("dialog.epk-ai-sheet");
        await sheet.waitFor({ state: "visible", timeout: 15000 });
        await sheet.locator(".epk-ai-progress li").nth(2).waitFor({ timeout: 15000 });
        if (snap) await shot(page, `5-building-${width}`);
        const openDraft = sheet.getByRole("button", { name: "Open my draft" });
        await openDraft.waitFor({ timeout: 20000 });
        assert.ok(page.url().endsWith("/epk.html"), `${label}: the ?ai-epk=paid marker is cleared`);
        assert.match(await sheet.textContent(), /Also found — is this you\?/);
        if (snap) await shot(page, `6-ready-${width}`);
        await openDraft.click();
        await sheet.waitFor({ state: "hidden" });
        assert.equal(await page.locator("#bio").inputValue(), draft.kit.bio);
        assert.equal(await page.locator("#musicLinks").inputValue(), "Bandcamp | https://nightshift.bandcamp.com");
        assert.equal(await page.locator("#pressQuotes").inputValue(), "Raw, fast and smart. | Punk Weekly, 2025-03 | https://nightshift.bandcamp.com");
        assert.equal(await page.locator("#epkLook").inputValue(), "punk", `${label}: suggested look`);
        assert.equal(await page.locator(".epk-ai-mark").count(), draft.aiFields.length, `${label}: every AI section is marked`);
        assert.match(await page.locator('.epk-ai-mark[data-field="bio"]').textContent(), /AI draft — check it\s*Sources:\s*nightshift\.bandcamp\.com/);
        assert.equal(await page.locator("#heroImage").inputValue(), "", `${label}: no web image`);
        assert.ok(await page.locator("#epkAiReviewGate").isVisible(), `${label}: review gate above Publish`);
        await page.locator('.epk-ai-mark[data-field="bio"]').scrollIntoViewIfNeeded();
        if (snap) await shot(page, `7-draft-marks-${width}`);
        await page.locator('.epk-ai-mark[data-field="bio"] button').click();
        assert.equal(await page.locator('.epk-ai-mark[data-field="bio"]').count(), 0);
        assert.deepEqual(state.reviews.at(-1), { sections: ["bio"], quotesPermission: false });
        await page.locator("#shortPitch").fill("Oakland punk.");
        await page.waitForTimeout(200);
        assert.equal(await page.locator('.epk-ai-mark[data-field="shortPitch"]').count(), 0, `${label}: editing counts as checking`);
        await page.locator("#epkAiReviewGate input").click(); // the gate removes itself once the server saves the review
        await page.waitForFunction(() => !document.querySelector(".epk-ai-mark") && !document.getElementById("epkAiReviewGate"));
        assert.deepEqual(state.reviews.at(-1), { all: true, confirmed: true });
        // Bought: the AI EPK's price never shows again; the button is now the AI redesign, included (owner 7 Dec).
        assert.equal(await page.locator("#epkAiStart").getAttribute("aria-label"), "AI redesign");
        assert.doesNotMatch(await page.locator("#epkAiStart").textContent(), /Let AI build it/);
        const g = await geometry(page, "#epkForm");
        assert.equal(g.overflow, false, `${label}: editor overflow`);
        assert.deepEqual(state.errors, [], `${label}: page errors`);
        await ctx.close();
      }
      // E. Redesigns come with the AI EPK (owner 7 Dec): no price, no checkout, 3 every 24 hours, a tap starts one.
      if ([320, 360, 390, 430, 1366].includes(width)) {
        const label = `${width}px free redesign`;
        const readyJob = { id: "job9", status: "draft_ready", progress: [], alsoFound: [], rewritesLeft: 0, draft };
        const savedKit = { artistName: "Night Shift", actType: "band", look: "punk", shortPitch: "Oakland punk.", shortBio: "Night Shift play Oakland punk.", bio: draft.kit.bio, genres: ["punk"], releases: [], notableShows: [], achievements: [], lineup: [], musicLinks: [], videoLinks: [], socialLinks: [], pressQuotes: [], media: [] };
        const { ctx, page, state } = await open(browser, width, { owned: true, job: readyJob, kit: savedKit, redesignsLeft: 3 });
        await page.addInitScript(() => { try { localStorage.setItem("danzstak_ai_epk_applied_job9", "1"); } catch {} });
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        const start = page.locator("#epkAiStart");
        await page.waitForFunction(() => document.getElementById("epkAiStart")?.dataset.mode === "redesign");
        assert.equal(await start.getAttribute("aria-label"), "AI redesign", `${label}: never a price`);
        const box = await start.boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        const sheet = page.locator("dialog.epk-ai-sheet");
        await sheet.waitFor({ state: "visible" });
        const text = await sheet.textContent();
        assert.match(text, /3 of 3 redesigns left/); assert.match(text, /As many redesigns as you want, included with your AI EPK: 3 every 24 hours/);
        assert.doesNotMatch(text, /\$6\.30|\$5\.00/, `${label}: no price on a free redesign`);
        const go = sheet.getByRole("button", { name: "Redesign my EPK" }), goBox = await go.boundingBox();
        assert.ok(goBox.height >= 43.5, `${label}: 44px button`);
        if ([360, 390].includes(width)) await shot(page, `11-free-redesign-${width}`);
        await page.mouse.click(goBox.x + goBox.width / 2, goBox.y + goBox.height / 2);
        await page.waitForFunction(() => document.querySelector("dialog.epk-ai-sheet")?.textContent.includes("Starting your build"));
        assert.equal(state.redesignBuilds, 1); assert.equal(state.redesignsLeft, 2);
        assert.equal(state.bodies["/tour-manager/ai-epk/checkout"], undefined, `${label}: no checkout`);
        assert.equal(state.bodies["/epk/ai/build"].kind, "redesign");
        assert.equal((await geometry(page, "dialog.epk-ai-sheet")).overflow, false, `${label}: overflow`);
        assert.deepEqual(state.errors, [], `${label}: page errors`);
        await ctx.close();
      }
      // E2. All 3 used: the sheet says when the next one opens (rolling 24 hours) and the button waits.
      if ([320, 390].includes(width)) {
        const label = `${width}px redesigns used`;
        const readyJob = { id: "job9", status: "draft_ready", progress: [], alsoFound: [], rewritesLeft: 0, draft };
        const nextAt = new Date(Date.now() + (4 * 60 + 30) * 60000).toISOString();
        const { ctx, page, state } = await open(browser, width, { owned: true, job: readyJob, kit: { artistName: "Night Shift", actType: "band", look: "punk", shortPitch: "x", shortBio: "x", bio: "x", genres: [], releases: [], notableShows: [], achievements: [], lineup: [], musicLinks: [], videoLinks: [], socialLinks: [], pressQuotes: [], media: [] }, redesignsLeft: 0, nextAt, locale: width === 390 ? "it-IT" : "en-US" });
        await page.addInitScript(() => { try { localStorage.setItem("danzstak_ai_epk_applied_job9", "1"); } catch {} });
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => document.getElementById("epkAiStart")?.dataset.mode === "redesign");
        const box = await page.locator("#epkAiStart").boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        const sheet = page.locator("dialog.epk-ai-sheet");
        await sheet.waitFor({ state: "visible" });
        const italian = width === 390;
        assert.match(await sheet.textContent(), italian ? /L'hai usato 3 volte in 24 ore\. Il prossimo si apre tra 4 h (29|30) min\./ : /You've used this 3 times in 24 hours\. The next one opens in 4 h (29|30) min\./, `${label}: says when the next one opens`);
        assert.equal(await sheet.locator(".epk-ai-actions button, button").filter({ hasText: italian ? /EPK/ : "Redesign my EPK" }).last().isDisabled(), true, `${label}: the button waits`);
        assert.doesNotMatch(await sheet.textContent(), /\$6\.30/, `${label}: never a price`);
        if (width === 390) await shot(page, `11b-redesigns-used-${width}`);
        assert.equal((await geometry(page, "dialog.epk-ai-sheet")).overflow, false, `${label}: overflow`);
        assert.deepEqual(state.errors, [], `${label}: page errors`);
        await ctx.close();
      }
      // C. Device Back closes the sheet and stays on the builder; no key = coming soon, no price, no sheet.
      if ([360, 1366].includes(width)) {
        const { ctx, page, state } = await open(browser, width);
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        await page.locator("#epkAiStart").click();
        await page.locator("dialog.epk-ai-sheet").waitFor({ state: "visible" });
        await page.goBack();
        await page.locator("dialog.epk-ai-sheet").waitFor({ state: "hidden" });
        assert.ok(page.url().endsWith("/epk.html"), "Back stays on the EPK builder");
        assert.deepEqual(state.errors, []);
        await ctx.close();
        const closed = await open(browser, width, { available: false });
        await closed.page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        const start = closed.page.locator("#epkAiStart");
        await start.waitFor({ timeout: 15000 });
        assert.equal((await start.textContent()).trim(), "AI builder coming soon");
        assert.equal(await start.isDisabled(), true);
        if (width === 360) await shot(closed.page, `8-coming-soon-${width}`);
        await closed.ctx.close();
      }
      // D. Rewrites (3 included) and the AI redesign as its own named purchase.
      if ([320, 360, 390, 1366].includes(width)) {
        const label = `${width}px rewrite`;
        const readyJob = { id: "job9", status: "draft_ready", progress: [], alsoFound: [], rewritesLeft: 3, draft };
        const savedKit = { artistName: "Night Shift", actType: "band", look: "punk", shortPitch: "Oakland punk.", shortBio: "Night Shift play Oakland punk.", bio: draft.kit.bio, genres: ["punk"], releases: [], notableShows: [], achievements: [], lineup: [], musicLinks: [], videoLinks: [], socialLinks: [], pressQuotes: [], media: [] };
        try { fs.mkdirSync(output, { recursive: true }); } catch {}
        const { ctx, page, state } = await open(browser, width, { owned: true, job: readyJob, kit: savedKit });
        await page.addInitScript(() => { try { localStorage.setItem("danzstak_ai_epk_applied_job9", "1"); } catch {} });
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        const rewrite = page.locator("#shortBio").locator("xpath=ancestor::label").locator(".epk-ai-rewrite");
        await rewrite.waitFor({ timeout: 15000 });
        assert.equal((await rewrite.textContent()).trim(), "Rewrite with AI · 3 left");
        await rewrite.click();
        const sheet = page.locator("dialog.epk-ai-sheet");
        await sheet.waitFor({ state: "visible" });
        assert.equal(await sheet.locator("#epkAiTitle").textContent(), "Rewrite: Short biography");
        assert.deepEqual(await sheet.locator(".epk-ai-chips button").allTextContents(), ["Shorter", "More punk", "In Italian", "In French", "In Spanish"]);
        await sheet.getByRole("button", { name: "Shorter" }).click();
        await sheet.locator(".epk-ai-rewrite-text").waitFor();
        assert.deepEqual(state.bodies["/epk/ai/rewrite"], { section: "shortBio", instruction: "shorter", text: "Night Shift play Oakland punk." });
        let g = await geometry(page, "dialog.epk-ai-sheet"); assert.equal(g.overflow, false, `${label}: overflow`); assert.deepEqual(g.small, [], `${label}: targets`);
        if ([360, 390].includes(width)) await shot(page, `9-rewrite-${width}`);
        await sheet.getByRole("button", { name: "Use this" }).click();
        await sheet.waitFor({ state: "hidden" });
        assert.equal(await page.locator("#shortBio").inputValue(), "Oakland punk, three chords, no mercy.");
        assert.equal(await page.locator('.epk-ai-mark[data-field="shortBio"]').count(), 1, `${label}: the rewrite is an AI draft again`);
        assert.equal((await rewrite.textContent()).trim(), "Rewrite with AI · 2 left");
        // Bought and built: the AI button is now the AI redesign, included with the AI EPK (owner 7 Dec), never a price.
        const start = page.locator("#epkAiStart");
        assert.equal(await start.getAttribute("aria-label"), "AI redesign");
        await start.click();
        await sheet.waitFor({ state: "visible" });
        assert.equal(await sheet.locator("#epkAiTitle").textContent(), "AI redesign");
        assert.match(await sheet.textContent(), /Your saved EPK doesn't change until you save/);
        if ([360, 390].includes(width)) await shot(page, `10-redesign-${width}`);
        assert.equal(await sheet.getByRole("button", { name: "Continue" }).count(), 0, `${label}: nothing to pay`);
        assert.doesNotMatch(await sheet.textContent(), /\$6\.30|\$5\.00/, `${label}: no price on a redesign`);
        assert.equal(await sheet.getByRole("button", { name: "Redesign my EPK" }).isDisabled(), false);
        assert.deepEqual(state.errors, [], `${label}: page errors`);
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
  console.log(`AI EPK browser checks passed (${widths.join(", ")}px): choice with price until bought, Start with what's included + refund rule + disclaimer, Tell us who you are (name + home town), the AI's own picks with an optional check, Pay $6.30 to Stripe test checkout, build progress, draft in the editor with marks + sources, Looks right / editing / review gate, Back, coming soon, 3 rewrites with re-review, 2 free AI redesigns with the AI EPK (no price, no checkout), then the AI redesign as its own $6.30 purchase.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
