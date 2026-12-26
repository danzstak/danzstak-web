"use strict";
// Owner 2026-11-30, after opening danzstak.com/p/<id>: "link take me here to a big image". The link opened Mix at a
// different post: the page scrolled to the linked post in its place, then the photos above it loaded and pushed it far
// down; and on a computer the post was as wide as the window. Now the linked post is shown first, stays put while the
// page loads, and keeps a post-sized column. Six photo posts whose pictures arrive late, the fifth one linked:
// - 3 seconds after opening, the linked post is the first post, starts just under the bar and is on screen;
// - on a computer its column is no wider than 700px; on a phone it is the screen's width, no sideways scroll;
// - the browser makes its own jump to #post-… while a slow page is still loading: with the page's own correction off,
//   that jump alone must also leave the post under the bar, not behind it;
// - the member can still scroll away at once (nothing drags them back).
// Run: node scripts/static-server.cjs 8132, then DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/post-link-landing.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const me = "11111111-1111-4111-8111-111111111111";
const ids = [1, 2, 3, 4, 5, 6].map(n => `52${n}da8a3-6a3f-4b1e-9d2c-0a1b2c3d4e5f`), LINK = ids[4];
const photo = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="#567"/></svg>';

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const [width, height, phone, jumpOnly] of [[320, 700, true], [320, 700, true, true], [1280, 900, false, true], [390, 844, true], [430, 932, true], [1280, 900, false], [1920, 950, false]]) {
      const label = `${width}px${jumpOnly ? " (the browser's own jump)" : ""}`;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
      const page = await context.newPage(), errors = [];
      if (jumpOnly) await page.addInitScript(() => { window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const path = new URL(route.request().url()).pathname;
        const posts = ids.map((id, i) => ({ postId: id, content: "Post " + (i + 1), createdAt: new Date(Date.now() - i * 36e5).toISOString(), audience: "public", authorName: "Eroticon", authorMemberId: me, isOwner: true, mediaType: "image", mediaUrl: `${base}/__late-photo-${i}.svg`, reactions: {}, comments: [] }));
        const body = path === "/auth/session" ? { authenticated: true, user: { sub: me, email: "a@example.test" } } : path === "/secure-posts" ? { posts } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
      });
      await page.route("**/__late-photo-*.svg", async route => { await new Promise(resolve => setTimeout(resolve, 900)); return route.fulfill({ status: 200, contentType: "image/svg+xml", body: photo }); });
      try {
        await page.goto(`${base}/feed.html#post-${LINK}`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector(`#post-${LINK}`, { timeout: 20000 });
        await page.waitForTimeout(3200);
        const seen = await page.evaluate(id => {
          const post = document.getElementById("post-" + id), r = post.getBoundingClientRect(), bar = document.querySelector(".ds-app-bar, header")?.getBoundingClientRect();
          return { first: document.querySelector(".post[id^='post-']")?.id === "post-" + id, top: r.top, barBottom: bar ? bar.bottom : 0, width: r.width, vh: innerHeight, vw: innerWidth, atTop: document.elementFromPoint(innerWidth / 2, Math.min(innerHeight - 1, r.top + 60))?.closest(".post")?.id, overflow: document.documentElement.scrollWidth > innerWidth };
        }, LINK);
        assert.ok(seen.first, "the linked post is shown first");
        assert.ok(seen.top >= seen.barBottom - 1 && seen.top < seen.vh * 0.4, `it starts just under the bar after the photos loaded (top ${Math.round(seen.top)}, bar ${Math.round(seen.barBottom)})`);
        assert.equal(seen.atTop, "post-" + LINK, "what the member is looking at is the linked post");
        if (phone) assert.ok(!seen.overflow && seen.width <= seen.vw + 0.5, "no sideways scroll on a phone");
        else assert.ok(seen.width <= 700, `a post-sized column on a computer (${Math.round(seen.width)}px)`);
        // Nothing drags the member back once they scroll.
        await page.mouse.wheel(0, 900);
        await page.waitForTimeout(700);
        assert.ok(await page.evaluate(() => scrollY) > 300, "the member can scroll away");
        assert.deepEqual(errors, [], "no page errors");
        console.log(`PASS ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); console.error(`FAIL ${label}: ${error.message.split("\n")[0]}`); }
      finally { await context.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("post link landing: ok");
})();
