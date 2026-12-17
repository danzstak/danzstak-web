"use strict";
// Owner 12 Dec 2026 ("Match the top of the container to the bottom", "UNISON throughout", "When you go through and you
// find a funky button change it"). Tribes, at 320/360/390/430/1280px:
// - every row of the Tribes list, the composer and every post of an open Tribe show the same space above their first
//   mark and under their last (within 1px, 11-15px); the list's art stays inside its row;
// - a Tribe post has Mix's drawn icons (no ♡ or 💬 text) and its counts sit beside them on one line;
// - Photo and Video are 44px drawn icons with their word (no grey boxes), Post is the green go button.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ink = fs.readFileSync(path.join(__dirname, "ink-gaps.js"), "utf8");
const me = "11111111-1111-4111-8111-111111111111", tid = "33333333-3333-4333-8333-333333333333", other = "55555555-5555-4555-8555-555555555555";
const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
const tribe = (id, name) => ({ id, name, category: "Local Scenes", description: "Shows, rides and flyers.", memberCount: 12, isOwner: true, isElder: true, joined: true });
const posts = [1, 2].map(i => ({ postId: `4444444${i}-4444-4444-8444-444444444444`, userId: me, authorName: "Night Shift", content: `Post number ${i} in the Tribe with a few words.`, createdAt: new Date(Date.UTC(2026, 11, 10, i)).toISOString(), audience: "group", groupId: tid, isOwner: true }));

(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const width of [320, 360, 390, 430, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), pathname = new URL(request.url()).pathname;
        const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET,POST", "access-control-allow-headers": "content-type" } });
        if (pathname === "/auth/session") return reply({ authenticated: true, user: { sub: me } });
        if (pathname === "/profiles") return reply({ profile: { memberId: me, name: "Night Shift", handle: "nightshift", cloudProfile: true, isOwner: true } });
        if (pathname === "/groups") return reply({ groups: [tribe(tid, "Bay Area Hardcore"), tribe(other, "Techno Oakland")] });
        if (pathname === "/groups/membership") return reply({ groupIds: [tid, other] });
        if (pathname === "/secure-posts") return reply({ posts });
        return reply({});
      });
      const gaps = async (label, selector) => {
        await page.evaluate(ink);
        const seen = await page.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().height > 20 && e.offsetParent).map(e => { e.scrollIntoView({ block: "center" }); return window.__ink(e); }), selector);
        if (!seen.length) failures.push(`${width}px ${label}: nothing to measure`);
        for (const gap of seen) if (!(Math.abs(gap.top - gap.bottom) <= 1 && gap.top >= 11 && gap.bottom <= 15)) failures.push(`${width}px ${label}: the same space top and bottom ${JSON.stringify(gap)}`);
      };
      await page.goto(`${base}/feed.html?view=groups#groups`, { waitUntil: "domcontentloaded" });
      await page.locator(".group-card").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(400);
      await gaps("Tribes list row", ".groups-workspace .group-card");
      await page.goto(`${base}/feed.html?view=groups&tribe=${tid}#groups`, { waitUntil: "domcontentloaded" });
      await page.locator(".tribe-feed .post .post-actions").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(400);
      await gaps("Tribe composer", ".tribe-composer");
      await gaps("Tribe post", ".tribe-feed > .post");
      const look = await page.evaluate(() => {
        const post = document.querySelector(".tribe-feed > .post");
        const buttons = [...post.querySelectorAll(".post-actions > button")].filter(b => b.offsetParent);
        const row = buttons.map(b => { const icon = b.querySelector("svg"), count = b.querySelector(".reaction-count, [class*=count]"); const i = icon?.getBoundingClientRect(), c = count?.getBoundingClientRect(); return { text: /[♡♥💬]/u.test(b.textContent), drawn: Boolean(i?.width), beside: !c || !c.width || Math.abs((c.top + c.bottom) / 2 - (i.top + i.bottom) / 2) <= 4, h: Math.round(b.getBoundingClientRect().height) }; });
        const shortcuts = [...document.querySelectorAll(".tribe-composer-shortcut")].map(b => { const r = b.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), drawn: Boolean(b.querySelector("svg")?.getBoundingClientRect().width), word: b.textContent.trim(), bg: getComputedStyle(b).backgroundColor }; });
        const go = getComputedStyle(document.querySelector(".tribe-composer-post")).backgroundColor;
        return { row, shortcuts, go, overflow: document.documentElement.scrollWidth > innerWidth + 0.5 };
      });
      if (!look.row.length || look.row.some(b => b.text || !b.drawn || !b.beside || b.h < 44)) failures.push(`${width}px: Tribe post buttons are 44px drawn icons with the count beside them: ${JSON.stringify(look.row)}`);
      if (look.shortcuts.length !== 2 || look.shortcuts.some(s => s.h < 44 || s.w < 44 || !s.drawn || !s.word || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.bg))) failures.push(`${width}px: Photo and Video are 44px drawn icons with their word, no box: ${JSON.stringify(look.shortcuts)}`);
      if (look.go !== "rgb(21, 128, 61)") failures.push(`${width}px: Post is the green go button (${look.go})`);
      if (look.overflow) failures.push(`${width}px: the page scrolls sideways`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, []);
  console.log("Tribes unison: ok (320/360/390/430/1280px: list rows, composer and posts the same space top and bottom; Mix's drawn icons with counts beside them; Photo and Video drawn; green Post).");
})().catch(error => { console.error(error); process.exitCode = 1; });
