"use strict";
// Owner 2026-12-09: "When the user saves the video where does it go there should be a saved folder in the videos folder
// in the profile page", "Should be a folder called saved videos". On the owner's own Videos tab the albums grid shows a
// "Saved videos" folder holding the videos of posts they saved (anyone's they can still see), never their photos or
// unsaved videos; a visitor never sees it; Italian reads "Video salvati".
//   node scripts/static-server.cjs 8132 (repo root), then: node browser-checks/profile-saved-videos.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const widths = (process.env.DANZSTAK_WIDTHS || "320,360,390,430,1280").split(",").map(Number);
const output = path.resolve("docs/screenshots/profile-saved-videos");
const ME = "00000000-0000-4000-8000-000000000001", MARA = "00000000-0000-4000-8000-000000000002";
const pic = color => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="${color}"/></svg>`)}`;
const posts = [
  { postId: "p1", userId: ME, isOwner: true, authorId: ME, content: "My set", createdAt: "2026-12-01T10:00:00Z", mediaUrl: "https://dk7kawr758jtd.cloudfront.net/test/p1.mp4", posterUrl: pic("#111"), mediaType: "video", audience: "public" },
  { postId: "m1", userId: MARA, authorId: MARA, content: "Mara live", createdAt: "2026-12-02T10:00:00Z", mediaUrl: "https://dk7kawr758jtd.cloudfront.net/test/m1.mp4", posterUrl: pic("#c0392b"), mediaType: "video", audience: "public" },
  { postId: "m2", userId: MARA, authorId: MARA, content: "Mara rehearsal", createdAt: "2026-12-03T10:00:00Z", mediaUrl: "https://dk7kawr758jtd.cloudfront.net/test/m2.mp4", posterUrl: pic("#1f4e99"), mediaType: "video", audience: "public" },
  { postId: "m3", userId: MARA, authorId: MARA, content: "Mara photo", createdAt: "2026-12-04T10:00:00Z", mediaUrl: pic("#ef6c20"), mediaType: "image", audience: "public" },
  { postId: "m4", userId: MARA, authorId: MARA, content: "Not saved", createdAt: "2026-12-05T10:00:00Z", mediaUrl: "https://dk7kawr758jtd.cloudfront.net/test/m4.mp4", posterUrl: pic("#16794a"), mediaType: "video", audience: "public" }
];

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const width of widths) for (const lang of width === 390 ? ["en", "it"] : ["en"]) {
      const label = `${width}px ${lang}`, fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, serviceWorkers: "block", reducedMotion: "reduce", locale: lang === "it" ? "it-IT" : "en-US" });
      if (lang === "it") await context.addInitScript(() => { try { localStorage.setItem("danzstak-language", "it"); } catch {} });
      const page = await context.newPage(), errors = [];
      // "gone" was saved, then deleted everywhere by its author: /secure-posts no longer has it.
      let savedIds = ["m1", "gone", "m2", "m3"];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://dk7kawr758jtd.cloudfront.net/test/**", route => route.fulfill({ status: 404, body: "" }));
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), visitor = url.searchParams.get("member") === MARA;
        const reply = data => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) });
        if (url.pathname === "/auth/session") return reply({ authenticated: true, user: { sub: ME } });
        if (url.pathname === "/profiles") return reply(visitor ? { memberId: MARA, isOwner: false, name: "Mara Voss", handle: "maravoss" } : { memberId: ME, isOwner: true, name: "Sam Ortiz", handle: "samortiz" });
        if (url.pathname === "/secure-posts") return reply({ posts });
        if (url.pathname === "/settings/posts" && route.request().method() === "POST") { const body = route.request().postDataJSON(); if (body.preference === "saved" && body.enabled === false) savedIds = savedIds.filter(id => id !== body.postId); return reply({ preference: "saved", enabled: body.enabled }); }
        if (url.pathname === "/settings/posts") return reply({ saved: savedIds, hidden: [], pinned: [], muted: [] });
        if (url.pathname === "/albums") return reply({ isOwner: !visitor, albums: [], automatic: { mobile: "Mobile uploads", computer: "Computer uploads" }, renamed: [] });
        return reply({});
      });
      const name = lang === "it" ? "Video salvati" : "Saved videos";
      await page.goto(`${origin}/profile.html#videos`, { waitUntil: "domcontentloaded" });
      const folder = page.locator(".profile-album-tile", { hasText: name });
      await folder.waitFor({ timeout: 15000 }).catch(() => {});
      fail(await folder.count() === 1, `the owner's Videos tab has a "${name}" folder`);
      if (await folder.count()) {
        fail(/2/.test(await folder.locator("small").innerText()), `it counts the 2 saved videos (not the saved photo or the unsaved video): ${await folder.locator("small").innerText()}`);
        await folder.scrollIntoViewIfNeeded();
        const box = await folder.boundingBox();
        fail(box && box.height >= 44, "the folder is at least 44px tall");
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.locator(".profile-album-page h3", { hasText: name }).waitFor({ timeout: 5000 }).catch(() => {});
        fail(await page.locator(".profile-album-page h3", { hasText: name }).count() === 1, "a centre tap opens the folder");
        const tiles = await page.locator(".profile-album-page [role=list] > *").count();
        fail(tiles === 2, `the folder holds the 2 saved videos (${tiles})`);
        fail(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, "no sideways scroll");
        // "Users can delete from their saved folder": Select → pick one → Remove from Saved; it leaves the folder at once.
        const select = page.locator(".profile-album-actions button").first();
        await select.click();
        const pick = page.locator(".profile-album-pick").first(); await pick.evaluate(node => node.scrollIntoView({ block: "center" })); const pickBox = await pick.boundingBox();
        fail(pickBox && pickBox.width >= 80 && pickBox.height >= 80, `the Select tiles fill their cells (${pickBox && Math.round(pickBox.width)}px)`);
        await page.mouse.click(pickBox.x + pickBox.width / 2, pickBox.y + pickBox.height / 2);
        const out = page.locator(".profile-album-bar button.danger");
        const outBox = await out.boundingBox();
        fail(outBox && outBox.height >= 44, "Remove from Saved is at least 44px tall");
        await out.click();
        await page.waitForFunction(() => document.querySelectorAll(".profile-album-page [role=list] > *").length === 1, null, { timeout: 5000 }).catch(() => {});
        fail(await page.locator(".profile-album-page [role=list] > *").count() === 1, "removing one leaves the other saved video, with nothing in its place");
        if (process.env.DANZSTAK_SCREENSHOTS && width === 390) { fs.mkdirSync(output, { recursive: true }); await page.screenshot({ path: path.join(output, `saved-videos-${lang}-390.png`) }); }
        await page.locator(".profile-album-back").click({ timeout: 3000 }).catch(() => {});
      }
      // Menu → Saved lands in the open Saved videos folder.
      await page.goto(`${origin}/profile.html?saved=1#videos`, { waitUntil: "domcontentloaded" });
      await page.locator(".profile-album-page h3", { hasText: name }).waitFor({ timeout: 15000 }).catch(() => {});
      fail(await page.locator(".profile-album-page h3", { hasText: name }).count() === 1, "Menu → Saved opens the Saved videos folder");
      // The Photos tab has Saved photos with the one saved photo.
      const photos = lang === "it" ? "Foto salvate" : "Saved photos";
      await page.goto(`${origin}/profile.html#photos`, { waitUntil: "domcontentloaded" });
      const photoFolder = page.locator(".profile-album-tile", { hasText: photos });
      await photoFolder.waitFor({ timeout: 15000 }).catch(() => {});
      fail(await photoFolder.count() === 1 && /1/.test(await photoFolder.locator("small").innerText().catch(() => "")), `the Photos tab has "${photos}" with the 1 saved photo`);
      // Every saved video deleted everywhere: no folder, no empty space, no words, and Menu → Saved shows no empty folder.
      savedIds = ["gone", "m3"];
      await page.goto(`${origin}/profile.html?saved=1#videos`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);
      fail(await page.locator(".profile-album-tile", { hasText: name }).count() === 0 && await page.locator(".profile-album-page").count() === 0 && await page.locator(".profile-album-empty").count() === 0, "when every saved video is gone the folder vanishes, with no empty page or words");
      // A visitor never sees anyone's saved videos.
      await page.goto(`${origin}/profile.html?member=${MARA}#videos`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1500);
      fail(await page.locator(".profile-album-tile", { hasText: name }).count() === 0, "a visitor sees no saved folder");
      fail(errors.length === 0, `page errors: ${errors.join(" | ")}`);
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("Profile saved videos: ok (320/360/390/430/1280px; the owner's Videos tab has a Saved videos folder with only saved videos; centre tap opens it; Saved photos on the Photos tab; Menu → Saved opens it; Remove from Saved works; deleted posts vanish with no trace; visitors never see it; Italian).");
})();
