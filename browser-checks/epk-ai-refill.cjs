"use strict";
// An AI draft opened but never saved (owner 2026-12-02, his builder with an empty pitch and bios: "Ai is not writing these
// parts"). Opening the draft only fills the form; leaving before Save lost the AI's words for good. Now, once the saved EPK
// is in the form, the AI's words go back into the boxes still empty: by themselves on the act the AI wrote for, from one
// button on another act's EPK (never by themselves), and never over words the artist wrote. 320–430 px, centre taps.
// Run: node browser-checks/epk-ai-refill.cjs (serves the repository's own files; no server needed)
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const widths = (process.env.WIDTHS || "320,360,390,430").split(",").map(Number);
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const draft = {
  kit: { shortPitch: "Oakland punk, fast and loud.", shortBio: "Night Shift play Oakland punk.", bio: "Night Shift are an Oakland punk band from the East Bay.", genres: ["punk"], stats: [{ value: "1.2M", label: "Streams on Signal Lost" }], upcomingShows: [{ date: "2099-03-05", event: "Spring tour", venue: "924 Gilman", city: "Berkeley", time: "", tickets: "" }], teamContacts: [{ role: "Label", name: "Hazard Records", email: "" }] },
  aiFields: ["shortPitch", "shortBio", "bio", "genres", "stats", "upcomingShows", "teamContacts"], sources: {}, checklist: [], look: "punk", bookingPitch: "", quotesNeedPermission: false
};
const job = { id: "job1", artistName: "Night Shift", kind: "build", status: "draft_ready", progress: [], alsoFound: [], draft, rewritesLeft: 3, pictures: [] };

async function open(browser, width, kit, withName = true) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { try { localStorage.setItem("danzstak_ai_epk_applied_job1", "1"); } catch {} });
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${baseUrl}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const p = new URL(route.request().url()).pathname;
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
    if (p === "/profiles") return route.fulfill(json({ profile: { isOwner: true, name: "Night Shift", handle: "nightshift" } }));
    if (p === "/epk") return route.fulfill(json({ kit, publicId: "", published: false }));
    if (p === "/epk/ai") return route.fulfill(json({ available: true, searchAvailable: true, priceCents: 500, feeCents: 130, totalCents: 630, rewritesIncluded: 3, redesignsIncluded: 2, disclaimer: "", owned: true, credits: 0, redesignCredits: 2, job: withName ? job : { ...job, artistName: undefined }, review: { jobId: "job1", pending: draft.aiFields } }));
    return route.fulfill(json({}));
  });
  await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  return { ctx, page, errors };
}
const value = (page, id) => page.$eval(`#${id}`, node => node.value);
async function tapCentre(page, selector) {
  const box = await page.locator(selector).boundingBox(); assert.ok(box, selector);
  assert.ok(box.height >= 44, `${selector} is ${box.height}px tall`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: "msedge" });
  try {
    for (const width of widths) {
      // 1. The act the AI wrote for, saved without its bios: they come back by themselves; the artist's own pitch stays.
      let run = await open(browser, width, { artistName: "Night Shift", shortPitch: "My own line.", shortBio: "", bio: "" });
      assert.equal(await value(run.page, "shortBio"), draft.kit.shortBio, `${width}: short bio back`);
      assert.equal(await value(run.page, "bio"), draft.kit.bio, `${width}: bio back`);
      assert.equal(await value(run.page, "shortPitch"), "My own line.", `${width}: the artist's own words kept`);
      assert.equal(await run.page.locator("#epkAiRefill").count(), 0, `${width}: no button when it filled by itself`);
      // The booker sections the AI found land in their own boxes (owner 2026-12-02: "make a detailed epk").
      assert.equal(await value(run.page, "bookerStats"), "1.2M | Streams on Signal Lost", `${width}: numbers`);
      assert.equal(await value(run.page, "upcomingShows"), "2099-03-05 | Spring tour | 924 Gilman | Berkeley", `${width}: dates`);
      assert.equal(await value(run.page, "teamContacts"), "Label | Hazard Records", `${width}: team`);
      assert.equal(await run.page.locator('label:has(#bookerStats) .epk-ai-mark').count(), 1, `${width}: marked as an AI draft to check`);
      assert.deepEqual(run.errors, []); await run.ctx.close();

      // 2. Another act's EPK: nothing by itself; one button puts it in.
      run = await open(browser, width, { artistName: "Gate Rust", shortPitch: "", shortBio: "", bio: "" });
      assert.equal(await value(run.page, "bio"), "", `${width}: another act's EPK isn't filled by itself`);
      await run.page.locator("#epkAiRefill").scrollIntoViewIfNeeded();
      assert.match(await run.page.locator("#epkAiRefill").innerText(), /Night Shift/);
      const overflow = await run.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(overflow <= 0, `${width}: overflow ${overflow}`);
      await tapCentre(run.page, "#epkAiRefill");
      assert.equal(await value(run.page, "shortPitch"), draft.kit.shortPitch, `${width}: the button fills the pitch`);
      assert.equal(await value(run.page, "bio"), draft.kit.bio, `${width}: the button fills the bio`);
      assert.equal(await run.page.locator("#epkAiRefill").count(), 0, `${width}: the button goes once used`);
      assert.deepEqual(run.errors, []); await run.ctx.close();

      // 3. A server from before this change (no act name on the job): the button, never by itself.
      run = await open(browser, width, { artistName: "Night Shift", shortPitch: "", shortBio: "", bio: "" }, false);
      assert.equal(await value(run.page, "bio"), "", `${width}: no name, not by itself`);
      assert.equal(await run.page.locator("#epkAiRefill").count(), 1, `${width}: no name, the button`);
      await run.ctx.close();

      // 4. Everything written: no button.
      run = await open(browser, width, { artistName: "Gate Rust", shortPitch: "A", shortBio: "B", bio: "C" });
      assert.equal(await run.page.locator("#epkAiRefill").count(), 0, `${width}: nothing empty, no button`);
      await run.ctx.close();
      console.log(`${width}px: AI draft back in the empty boxes`);
    }
  } finally { await browser.close(); }
  console.log("EPK AI refill: an opened but unsaved AI draft comes back into the empty boxes (by itself on the same act, from one button on another), never over the artist's own words.");
})().catch(error => { console.error(error); process.exit(1); });
