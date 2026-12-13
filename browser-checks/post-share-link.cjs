"use strict";
// Owner 2026-11-29: a post shared to Facebook showed an empty grey "danzstak.com" box ("Shares are bad need to fix these
// as well the preview"). The link was feed.html#post-<id>; a crawler never sees what follows "#". Checks, at
// 320/360/390/430px with touch:
// - a centre tap on a Public post's Share opens the share box, and the link it shows is <site>/p/<postId>;
// - "Facebook" (and every other network button) carries that same link, never a "#post-" address;
// - opening <site>/p/<postId> where the preview page isn't served (the landing page answers) lands on the post in Mix.
// Owner 13 Dec 2026 ("I have shared this a couple of times and the share count doesn't go up"): the Share button shows
// the server's share count, and tapping Facebook records the share and shows the server's new count.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/post-share-link");
const me = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222";
const POST = "523da8a3-6a25-44e4-9891-6b799eb3b48e";
const posts = [{ postId: POST, userId: other, authorMemberId: other, authorName: "Eroticon", content: "New vinyl in the shop today", createdAt: new Date(Date.now() - 36e5).toISOString(), audience: "public", isOwner: false, viewCount: 3, shareCount: 2 }];
function fixture(p) {
  if (p === "/auth/session") return { authenticated: true, user: { sub: me, email: "me@danzstak.invalid" } };
  if (p === "/profiles" || p === "/profile") return { profile: { memberId: me, name: "Night Shift", username: "nightshift", handle: "nightshift", isOwner: true, cloudProfile: true } };
  if (p === "/secure-posts") return { posts };
  if (p === "/engagement") return { reactionCounts: {}, comments: [] };
  if (p === "/settings/posts") return { hiddenPostIds: [] };
  if (p === "/stories") return { stories: [], reels: [], dailyTakeCount: 0 };
  return {};
}
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  try {
    for (const [width, height] of [[320, 700], [360, 800], [390, 844], [430, 932]]) {
      const name = `${width}px`;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: "en-US", serviceWorkers: "block" });
      const page = await context.newPage(), errors = [], shares = [];
      await context.route("https://www.facebook.com/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Facebook</title>" }));
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${base}/**`, route => {
        const url = new URL(route.request().url());
        // Like Amplify without the /p/ rewrite: an unknown address is answered with the landing page.
        const pathname = /^\/p\//.test(url.pathname) ? "/index.html" : url.pathname === "/" ? "/index.html" : url.pathname;
        const file = path.join(process.cwd(), decodeURIComponent(pathname));
        if (!file.startsWith(process.cwd()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request();
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
        if (request.method() === "POST" && new URL(request.url()).pathname === "/post-views") {
          const body = JSON.parse(request.postData() || "{}");
          if (body.share) { shares.push(body); return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ shareCount: 3, recorded: true }) }); }
        }
        return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(fixture(new URL(request.url()).pathname)) });
      });
      try {
        await page.goto(`${base}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector(`#post-${POST} .shareBtn`, { timeout: 20000 });
        await page.waitForTimeout(600);
        const share = page.locator(`#post-${POST} .shareBtn`).first();
        assert.equal((await share.locator(".reaction-count").textContent()).trim(), "2", "the Share button shows the server's share count");
        await share.scrollIntoViewIfNeeded();
        const box = await share.boundingBox();
        assert.ok(box && box.width > 0, "the Share button is drawn");
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForSelector(".ds-sheet.is-open .post-share input[aria-label='Post link']", { timeout: 5000 });
        await page.waitForTimeout(350);
        const found = await page.evaluate(() => {
          const dialog = document.querySelector(".ds-sheet.is-open .post-share");
          const tiles = [...dialog.querySelectorAll(".post-share__app")].map(node => { const r = node.getBoundingClientRect(), b = node.querySelector(".post-share__badge").getBoundingClientRect(); return { h: r.height, badge: Math.round(b.width), round: getComputedStyle(node.querySelector(".post-share__badge")).borderRadius, name: node.querySelector(".post-share__app-name").textContent }; });
          const panel = document.querySelector(".ds-sheet.is-open .ds-sheet__panel").getBoundingClientRect(), go = dialog.querySelector(".post-share__go").getBoundingClientRect(), copy = dialog.querySelector(".post-share__copy").getBoundingClientRect();
          return { link: dialog.querySelector("input[aria-label='Post link']").dataset.href, shown: dialog.querySelector("input[aria-label='Post link']").value, sfs: (() => { const a = dialog.querySelector(".post-share__app"), img = a.querySelector("img"), b = a.querySelector(".post-share__badge"); return { name: a.querySelector(".post-share__app-name").textContent, isSfs: a.classList.contains("post-share__app--sfs"), href: a.href, logo: Boolean(img && img.complete && img.naturalWidth > 0), logoW: img ? Math.round(img.getBoundingClientRect().width) : 0, ground: getComputedStyle(b).backgroundColor }; })(),
            networks: [...dialog.querySelectorAll("a.post-share-social:not(.post-share__app--sfs)")].filter(a => !a.href.startsWith("mailto:")).map(a => [a.textContent, decodeURIComponent(a.href)]),
            tiles, selects: dialog.querySelectorAll("select").length, panel: { l: panel.left, r: panel.right, b: panel.bottom }, go: { h: go.height, w: go.width, bg: getComputedStyle(dialog.querySelector(".post-share__go")).backgroundColor }, copy: { w: copy.width, h: copy.height },
            pills: [...dialog.querySelectorAll(".post-share__pills:not([hidden]) .ds-pill")].map(p => p.textContent.trim()), overflow: document.documentElement.scrollWidth > innerWidth, vw: innerWidth, vh: innerHeight };
        });
        // 5a8 (owner 2026-11-30: "this needs to look more pro"): one sheet, round network buttons, pills, no selects.
        assert.equal(found.selects, 0, "no browser dropdowns in the Share sheet");
        assert.ok(found.tiles.length >= 9 && found.tiles.every(tile => tile.badge === 52 && tile.round === "50%" && tile.h >= 44 && tile.name), `round 52px network buttons with their names (${JSON.stringify(found.tiles[0])})`);
        assert.ok(found.panel.l >= 0 && found.panel.r <= found.vw + 0.5 && found.panel.b <= found.vh + 0.5 && !found.overflow, "the sheet is inside the screen");
        assert.ok(found.go.h >= 44 && found.go.w > found.vw * 0.7 && found.go.bg === "rgb(21, 128, 61)", `one full-width green Share button (${JSON.stringify(found.go)})`);
        assert.ok(found.copy.w >= 44 && found.copy.h >= 44, "the copy button is a 44px target");
        assert.deepEqual(found.pills.slice(0, 1), ["Your Mix"]); assert.ok(["Friends", "Public", "Just me"].every(word => found.pills.includes(word)), `who-can-see pills (${found.pills})`);
        assert.ok(!/^https?:/.test(found.shown) && found.shown.endsWith(`/p/${POST}`), `the link is shown without https:// (${found.shown})`);
        // SFScoop first, with the SFS token logo on its dark ground (owner 2026-11-30: "add SFScoop to the shares … use the sfs token logo").
        assert.ok(found.sfs.isSfs && found.sfs.name === "SFScoop", `SFScoop is the first network button (${JSON.stringify(found.sfs)})`);
        assert.ok(found.sfs.logo && found.sfs.logoW >= 36 && found.sfs.logoW <= 52, `the SFS token logo is drawn inside the badge (${JSON.stringify(found.sfs)})`);
        assert.equal(found.sfs.ground, "rgb(31, 35, 41)"); assert.match(found.sfs.href, /^https:\/\/app\.sfscoop\.com\//);
        const want = `${base}/p/${POST}`;
        assert.equal(found.link, want, "the share box shows the short link");
        assert.ok(found.networks.length >= 8, "the network buttons are there");
        for (const [network, href] of found.networks) {
          assert.ok(href.includes(want), `${network} carries the short link (${href})`);
          assert.ok(!/#post-|feed\.html/.test(href), `${network} has no fragment link`);
        }
        await page.screenshot({ path: path.join(output, `share-box-${width}.png`) });

        // Sharing to Facebook is counted: the share is recorded for this post and the button shows the server's new count.
        const [facebook] = await Promise.all([context.waitForEvent("page"), page.locator(".ds-sheet.is-open a.post-share-social", { hasText: "Facebook" }).first().click()]);
        await facebook.close();
        await page.waitForFunction(id => document.querySelector(`#post-${id} .shareBtn .reaction-count`)?.textContent.trim() === "3", POST, { timeout: 5000 })
          .catch(() => { throw new Error(`the share count did not go up after sharing to Facebook (shares sent: ${JSON.stringify(shares)})`); });
        assert.deepEqual(shares, [{ postId: POST, share: "facebook" }], "one Facebook share recorded for this post");

        // The short link itself, answered by the landing page: the visitor still reaches the post.
        await page.goto(want, { waitUntil: "domcontentloaded" });
        await page.waitForURL(`${base}/feed.html#post-${POST}`, { timeout: 10000 });
        await page.waitForSelector(`#post-${POST}`, { timeout: 20000 });
        assert.deepEqual(errors.filter(message => !/ResizeObserver/.test(message)), [], "no page errors");
        console.log(`PASS ${name}`);
      } catch (error) { failures.push(`${name}: ${error.message}`); console.error(`FAIL ${name}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("post share link: ok");
})();
