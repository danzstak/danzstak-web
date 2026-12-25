"use strict";
// Owner 24 Dec 2026: "When I delete a post from the mix and log back it that post is back in the mix". Logging out clears
// this device's list of removed posts, so after signing in the only record is the server's. Mix must leave the post out
// when the server marks it (whatever the settings request does), and when that request only answers on a later try.
// Mix at 320/360/390/430/1280px: the removed post never shows, not even for a moment, and the others do.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(process.env.DANZSTAK_SITE_ROOT || path.join(__dirname, ".."));
const site = "https://danzstak.com"; // the page skips the server's list on a local address, so the files answer as the site, read from disk
const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
const me = "11111111-1111-4111-8111-111111111111", id = n => `33333333-3333-4333-8333-3333333333${n + 10}`;
const post = (n, extra = {}) => ({ postId: id(n), userId: "22222222-2222-4222-8222-222222222222", isOwner: false, authorName: "Night Shift", content: `Post number ${n}.`, audience: "public", commentPolicy: "everyone", createdAt: new Date(Date.now() - n * 60000).toISOString(), ...extra });

async function mix(browser, width, { marked, settings }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
  await context.addInitScript(gone => {
    try { localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {}
    window.sawRemoved = false;
    new MutationObserver(() => { if (document.querySelector(`#feed .post[data-post-id="${gone}"]`)) window.sawRemoved = true; }).observe(document, { childList: true, subtree: true });
  }, id(2));
  const page = await context.newPage(), errors = []; let asked = 0;
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${site}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    return fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: "" });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const p = new URL(route.request().url()).pathname;
    const reply = (status, body) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": site, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
    if (p === "/settings/posts") { asked += 1; const status = settings[Math.min(asked, settings.length) - 1]; return reply(status, status === 200 ? { hidden: [id(2)], pinned: [], saved: [], muted: [] } : { error: "Try again" }); }
    return reply(200, p === "/auth/session" ? { authenticated: true, user: { sub: me, email: "me@example.test" } }
      : p === "/profiles" ? { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true, cloudProfile: true } }
      : p === "/secure-posts" ? { posts: [post(1), post(2, marked ? { hidden: true } : {}), post(3)] }
      : p === "/stories" ? { stories: [], reels: [] } : p === "/notifications" || p === "/engagement-notifications" ? { notifications: [] } : {});
  });
  await page.goto(`${site}/feed.html`, { waitUntil: "domcontentloaded" });
  await page.locator(`#feed .post[data-post-id="${id(3)}"]`).waitFor({ timeout: 20000 });
  return { context, page, errors };
}

(async () => {
  const browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  try {
    await Promise.all([320, 360, 390, 430, 1280].map(async width => {
      const one = await mix(browser, width, { marked: true, settings: [503] });
      await one.page.waitForTimeout(500);
      assert.equal(await one.page.evaluate(() => window.sawRemoved), false, `${width}px: a removed post showed in Mix`);
      assert.equal(await one.page.locator(`#feed .post[data-post-id="${id(1)}"]`).count(), 1, `${width}px: the other posts stay`);
      assert.deepEqual(one.errors, [], `${width}px: page errors`);
      await one.context.close();
      const later = await mix(browser, width, { marked: false, settings: [503, 200] });
      assert.equal(await later.page.evaluate(() => window.sawRemoved), true, `${width}px: unmarked, it shows until the list arrives`);
      await later.page.locator(`#feed .post[data-post-id="${id(2)}"]`).waitFor({ state: "detached", timeout: 15000 });
      assert.deepEqual(later.errors, [], `${width}px: page errors`);
      await later.context.close();
    }));
    console.log("Mix: a removed post stays out after signing in again (320/360/390/430/1280px).");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
