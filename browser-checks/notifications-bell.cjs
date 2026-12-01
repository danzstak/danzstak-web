"use strict";
// Owner 2026-12-01, his phone: the bell stuck on 1 with nothing under "New", only "Dachshund Records accepted your friend
// request" under Earlier. Opening Notifications in Mix counted an accepted request on the bell while the background count
// left it out. Mix at 360/390px and 1280px, the Notifications page open: with only an accepted request and read reactions
// the bell shows no number; with a friend request waiting it shows 1 (opening Notifications marks the unread comment
// read, so only the request still waiting on the member counts).
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111";
const scenes = {
  quiet: { social: [{ type: "friend_accepted", email: "dachshund@example.test", createdAt: "2026-11-27T10:00:00Z" }], engagement: [{ id: "c", type: "comment", unread: false, createdAt: "2026-11-25T10:00:00Z" }], want: "" },
  waiting: { social: [{ type: "friend_request", email: "new@example.test", createdAt: "2026-12-01T09:00:00Z" }, { type: "friend_accepted", email: "dachshund@example.test", createdAt: "2026-11-27T10:00:00Z" }], engagement: [{ id: "c", type: "comment", unread: true, createdAt: "2026-12-01T08:00:00Z" }, { id: "d", type: "like", unread: false }], want: "1" }
};
(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const [name, scene] of Object.entries(scenes)) for (const width of [360, 390, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" });
      await context.addInitScript(() => { try { localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {} }); // the SYNC device reminder is its own rule
      const page = await context.newPage(), label = `${name} ${width}px`;
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        const body = p === "/auth/session" ? { authenticated: true, user: { sub: me, email: "me@example.test" } }
          : p === "/profiles" ? { profile: { memberId: me, name: "Eroticon", handle: "eroticon", isOwner: true, cloudProfile: true } }
          : p === "/notifications" ? { notifications: scene.social } : p === "/engagement-notifications" ? { notifications: scene.engagement }
          : p === "/secure-posts" ? { posts: [] } : p === "/stories" ? { stories: [], reels: [] } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/feed.html#notifications`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => /accepted your friend request/i.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(800);
      const badges = await page.evaluate(() => [...document.querySelectorAll(".nav-count")].filter(node => node.closest("[data-feature='Notifications'], .notification-control, a, button")).map(node => node.hidden || getComputedStyle(node).display === "none" ? "" : node.textContent.trim()));
      const shown = [...new Set(badges.filter(Boolean))];
      if (scene.want) { if (!(shown.length === 1 && shown[0] === scene.want)) failures.push(`${label}: the bell shows ${JSON.stringify(shown)}, expected ${scene.want}`); }
      else if (shown.length) failures.push(`${label}: nothing new, yet the bell shows ${JSON.stringify(shown)}`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("Notifications bell: ok (360/390/1280px, Notifications open: an accepted friend request and read reactions light nothing; a waiting request shows 1 once the comment is read).");
})().catch(error => { console.error(error); process.exitCode = 1; });
