"use strict";
// Owner 12 Dec 2026 ("Match the top of the container to the bottom", "UNISON throughout", "When you go through and you
// find a funky button change it"). On a profile, for its owner and for a visitor, at 320-1280px:
// - every post shows the same space above its first mark and under its last, about 13px, within 1px; so does the composer;
// - Like, Comment and Share are the kit's drawn icons (not 👍 and 💬 emoji), and the owner's pencil is drawn (it was an
//   empty grey box: it asked for an icon name nobody drew);
// - Photo and Event sit beside "What's on your mind?", each a 44px drawn icon with its word, as in Mix's composer, and the
//   prompt keeps one line.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = process.env.DANZSTAK_SITE_ORIGIN || "http://127.0.0.1:8132";
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ownerId = "11111111-1111-4111-8111-111111111111";
const ink = fs.readFileSync(path.join(__dirname, "ink-gaps.js"), "utf8");

function fixtures(isOwner) {
  const profile = { memberId: ownerId, name: "Eroticon", handle: "eroticon", username: "eroticon", bio: "Independent electronic punk from San Francisco.", location: "San Francisco, California", picture: `${origin}/__portrait.svg`, cover: `${origin}/assets/danzstak-share-fb-v2.jpg`, isOwner, cloudProfile: true };
  const post = (postId, content, hours) => ({ postId, userId: ownerId, authorName: profile.name, authorPicture: profile.picture, content, createdAt: new Date(Date.UTC(2026, 10, 10, hours)).toISOString(), audience: "public", isOwner, mediaType: "image", mediaUrl: `${origin}/assets/danzstak-share-fb-v2.jpg`, viewCount: 12 });
  const posts = [post("33333333-3333-4333-8333-333333333333", "First post on the wall.", 18), post("44444444-4444-4444-8444-444444444444", "The second post, a little longer so its words run onto a second line on a phone.", 17)];
  return url => ({
    "/auth/session": { authenticated: true, user: { sub: isOwner ? ownerId : "22222222-2222-4222-8222-222222222222" } },
    "/profiles": { profile }, "/secure-posts": { posts }, "/profile-friends": { friends: [] }, "/profile-video": { video: null }, "/settings/presence": { visible: true }
  })[url.pathname] || {};
}

(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const isOwner of [true, false]) for (const width of [320, 360, 390, 430, 1280]) {
      const who = `${isOwner ? "owner" : "visitor"} ${width}px`;
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.route(`${origin}/__portrait.svg`, route => route.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#1769e0"/></svg>' }));
      const answer = fixtures(isOwner);
      await page.route("https://api.danzstak.com/**", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer(new URL(route.request().url()))) }));
      await page.goto(`${origin}/profile.html#posts`, { waitUntil: "domcontentloaded" });
      await page.locator(".profile-post-card .profile-post-actions").first().waitFor({ timeout: 20000 });
      if (isOwner) await page.locator(".profile-create-shortcut").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(400);
      await page.evaluate(ink);
      const seen = await page.evaluate(() => {
        const rows = [...document.querySelectorAll(".profile-post-card, .profile-wall-composer")].filter(row => row.getBoundingClientRect().height);
        const gaps = rows.map(row => { row.scrollIntoView({ block: "center" }); return { what: row.classList.contains("profile-post-card") ? "post" : "composer", ...window.__ink(row) }; });
        const card = document.querySelector(".profile-post-card");
        const actions = [...card.querySelectorAll(".profile-post-actions button:not([hidden])")].map(button => ({ drawn: Boolean(button.querySelector("svg.ds-icon")), emoji: /[\u{1F44D}\u{1F4AC}]/u.test(getComputedStyle(button, "::before").content + button.textContent) }));
        const more = card.querySelector(".profile-post-more"); more?.click();
        const tools = [...card.querySelectorAll(".profile-post-tools button")].map(button => ({ name: button.getAttribute("aria-label"), drawn: Boolean(button.querySelector("svg")?.getBoundingClientRect().width) }));
        more?.click();
        const shortcuts = [...document.querySelectorAll(".profile-create-shortcut")].map(control => { const r = control.getBoundingClientRect(), i = control.querySelector("svg")?.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), icon: i ? [Math.round(i.width), Math.round(i.height)] : null, word: control.querySelector(".profile-create-word")?.textContent.trim() || "", inRow: Boolean(control.closest(".profile-create-row")) }; });
        const opener = document.querySelector(".profile-create-opener");
        return { gaps, actions, tools, shortcuts, openerOneLine: !opener || opener.scrollHeight <= opener.clientHeight + 1, overflow: document.documentElement.scrollWidth > innerWidth };
      });
      for (const gap of seen.gaps) if (!(Math.abs(gap.top - gap.bottom) <= 1 && gap.top >= 11 && gap.bottom <= 15)) failures.push(`${who}: the ${gap.what} has the same space top and bottom: ${JSON.stringify(gap)}`);
      if (seen.actions.length < 2 || seen.actions.some(action => !action.drawn || action.emoji)) failures.push(`${who}: Like/Comment/Share are drawn icons, no emoji: ${JSON.stringify(seen.actions)}`);
      if (isOwner) {
        if (seen.tools.length !== 2 || seen.tools.some(tool => !tool.drawn)) failures.push(`${who}: the pencil and the bin are drawn: ${JSON.stringify(seen.tools)}`);
        if (seen.shortcuts.length !== 2 || seen.shortcuts.some(item => item.h < 44 || item.w < 44 || !item.icon || item.icon[0] !== item.icon[1] || item.icon[0] < 20 || !item.word || !item.inRow)) failures.push(`${who}: Photo and Event are 44px drawn icons with their word beside the field: ${JSON.stringify(seen.shortcuts)}`);
        if (!seen.openerOneLine) failures.push(`${who}: "What's on your mind?" keeps one line`);
      }
      if (seen.overflow) failures.push(`${who}: the page scrolls sideways`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, []);
  console.log("Profile unison: ok (owner and visitor, 320/360/390/430/1280px: posts and composer the same space top and bottom; drawn Like/Comment/Share, pencil and bin; Photo and Event beside the field).");
})().catch(error => { console.error(error); process.exitCode = 1; });
