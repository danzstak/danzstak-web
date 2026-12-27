"use strict";
// SYNC extras (owner 2026-12-26): the bell beside the ⋮ with the right count, Sigmund pinned first in Chats and opening his
// panel, and the bottom tab bar sliding away while the list scrolls down (and back on the way up).
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const baseUrl = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8021";
const shot = String(process.env.DANZSTAK_SCREENSHOT || "");
const uuid = index => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
const json = (route, body) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: "msedge", headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const people = Array.from({ length: 16 }, (_, i) => ({ contactEmail: `p${i}@example.test`, memberId: uuid(i + 1), name: `Person ${i + 1}`, preview: `Message ${i + 1}`, updatedAt: `2026-11-${String(20 - i).padStart(2, "0")}T18:00:00.000Z`, unread: 0 }));
  await page.route("https://api.danzstak.com/**", route => {
    const endpoint = new URL(route.request().url()).pathname;
    if (endpoint === "/auth/session") return json(route, { authenticated: true, user: { sub: uuid(99), email: "owner@example.test" } });
    if (endpoint === "/conversations") return json(route, { conversations: people });
    if (endpoint === "/notifications") return json(route, { notifications: [{ type: "friend_request" }, { type: "message" }, { type: "friend_accepted" }] });
    if (endpoint === "/engagement-notifications") return json(route, { notifications: [{ type: "reaction", unread: true }, { type: "reaction", unread: false }] });
    if (endpoint === "/calls/inbox") return json(route, { events: [] });
    if (endpoint === "/calls/devices") return json(route, { devices: [] });
    return json(route, {});
  });
  try {
    await page.goto(`${baseUrl}/messages.html`, { waitUntil: "domcontentloaded" });
    await page.locator(".sync-bell").waitFor({ timeout: 8000 });
    await page.waitForFunction(() => document.querySelector(".sync-bell-count")?.textContent === "3", null, { timeout: 8000 });
    const bell = await page.locator(".sync-bell").evaluate(node => ({ href: node.getAttribute("href"), label: node.getAttribute("aria-label"), visible: node.getBoundingClientRect().width > 0, nextIsMore: node.nextElementSibling?.id === "syncSettings" }));
    assert.equal(bell.href, "feed.html#notifications");
    assert.equal(bell.label, "Notifications, 3", "2 social (not the accepted friend request) + 1 unread engagement");
    assert.ok(bell.visible, "the bell shows on a phone");
    assert.ok(bell.nextIsMore, "the bell sits just before the ⋮");
    await page.waitForFunction(() => document.querySelectorAll("#conversationUsers .conversation-user").length > 5);
    await page.waitForFunction(() => document.querySelector("#conversationUsers")?.firstElementChild?.matches(".sync-sigmund-row"));
    if (shot) await page.screenshot({ path: shot });
    // Redraws keep him on top; other tabs and a search leave him out.
    await page.locator('[data-chat-filter="calls"]').click();
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".sync-sigmund-row").count(), 0, "not in Calls");
    await page.locator('[data-chat-filter="chats"]').click();
    await page.waitForFunction(() => document.querySelector("#conversationUsers")?.firstElementChild?.matches(".sync-sigmund-row"));
    await page.locator(".sync-sigmund-row").click();
    await page.waitForFunction(() => document.querySelector("dialog.sigmund-panel, dialog[class*=sigmund]")?.open, null, { timeout: 5000 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[class*=sigmund]")?.open);
    // The bottom bar slides away going down, comes back going up.
    const nav = page.locator(".ds-mobile-nav");
    if (await nav.count()) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(100);
      const lastRow = () => page.evaluate(() => [...document.querySelectorAll("#conversationUsers .conversation-user")].at(-1).getBoundingClientRect().bottom);
      assert.ok(await lastRow() > 844, "the list runs past the screen");
      // Headless Chromium can't fake a finger swipe, so the wheel stands in (it failed the same way as a swipe before the fix).
      await page.mouse.move(200, 600);
      const swipe = async distance => { await page.mouse.wheel(0, -distance); await page.waitForTimeout(150); };
      await swipe(-400); // the list scrolls down
      await page.waitForFunction(() => document.body.classList.contains("sync-bars-away"), null, { timeout: 3000 });
      // Every chat is reachable: scroll to the end and the last one sits above the bottom of the screen.
      for (let i = 0; i < 6; i += 1) await swipe(-600);
      await page.waitForTimeout(300);
      assert.ok(await lastRow() <= 844, "the last chat can be scrolled into view");
      await swipe(250);
      await page.waitForFunction(() => !document.body.classList.contains("sync-bars-away"), null, { timeout: 3000 });
    } else console.log("(no bottom bar on this page width)");
    assert.deepEqual(errors, []);
    console.log("SYNC bell, Sigmund and auto-hide checks passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
