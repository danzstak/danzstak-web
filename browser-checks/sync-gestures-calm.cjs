"use strict";
// Owner 2026-12-09: "sync is kinda tweaky with the controls I think it needs to slow down a bit it's very sensitive".
// A finger scrolling SYNC must never set off an action; a deliberate gesture still does:
//   - a long-press menu needs a still finger for 600ms (moving 10px cancels; the phone's own contextmenu never opens it);
//   - swipe-to-reply needs a clear sideways drag and 80px of travel past the first 20px;
//   - the chat-list Pin / Mute / Archive opens only past 72px (or 40% of the actions), and a mostly-down drag never moves a row.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const baseUrl = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017";
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const messageId = "1765230000000#11111111-1111-4111-8111-111111111111";

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: "msedge", headless: true });
  try {
    for (const width of [360, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), endpoint = new URL(request.url()).pathname;
        if (endpoint === "/auth/session") return json(route, { authenticated: true, user: { sub: "00000000-0000-4000-8000-000000000001", email: "me@example.test" } });
        if (endpoint === "/conversations") return json(route, { conversations: [{ contactEmail: "mary@example.test", memberId: "00000000-0000-4000-8000-000000000002", name: "Mary", preview: "Buongiorno", updatedAt: "2025-12-09T00:00:00.000Z", unread: 0, canContact: true }] });
        if (endpoint === "/messages" && request.method() === "GET") return json(route, { messages: [{ messageId, senderEmail: "mary@example.test", recipientEmail: "me@example.test", content: "Buongiorno, see you at load-in", createdAt: "2025-12-08T21:40:00.000Z" }], canContact: true });
        if (endpoint === "/calls/inbox") return json(route, { events: [] });
        if (endpoint === "/calls/devices") return json(route, { devices: [] });
        return json(route, {});
      });
      await page.goto(`${baseUrl}/messages.html`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => typeof currentEmail !== "undefined" && currentEmail === "me@example.test");
      const row = page.locator(".conversation-user").first();
      await row.waitFor();

      // Chat list: a short swipe, and a mostly-down drag, leave the row closed; a full swipe opens it.
      const swipeRow = (path) => row.evaluate((node, path) => {
        const box = node.getBoundingClientRect(), x = box.right - 20, y = box.top + box.height / 2;
        const fire = (type, dx, dy) => node.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: "touch", isPrimary: true, clientX: x + dx, clientY: y + dy }));
        fire("pointerdown", 0, 0); for (const [dx, dy] of path) fire("pointermove", dx, dy); const [lx, ly] = path[path.length - 1]; fire("pointerup", lx, ly);
        return { swiped: node.closest("[data-swiped]")?.dataset.swiped || node.dataset.swiped || "", moved: getComputedStyle(node.closest(".has-swipe-actions") || node).getPropertyValue("--swipe") };
      }, path);
      const host = row.locator("xpath=ancestor-or-self::*[contains(@class,'has-swipe-actions')][1]");
      let result = await swipeRow([[-10, 0], [-25, 0], [-40, 0], [-55, 0]]);
      assert.notEqual(await host.getAttribute("data-swiped"), "true", `${width}px a 55px swipe must not open Pin/Mute/Archive`);
      await swipeRow([[-6, 15], [-14, 35], [-22, 60], [-30, 90]]);
      assert.notEqual(await host.getAttribute("data-swiped"), "true", `${width}px scrolling the list down must not open a row`);
      await swipeRow([[-20, 0], [-60, 2], [-120, 3], [-180, 4], [-220, 4]]);
      assert.equal(await host.getAttribute("data-swiped"), "true", `${width}px a full swipe left still opens the actions`);
      await page.evaluate(() => document.querySelectorAll(".has-swipe-actions").forEach(r => { r.dataset.swiped = "false"; r.style.removeProperty("--swipe"); }));

      await row.click();
      const bubble = page.locator(`.message[data-message-id="${messageId}"]`);
      await bubble.waitFor();
      const press = (path, holdMs) => bubble.evaluate(async (el, { path, holdMs }) => {
        const box = el.getBoundingClientRect(), x = box.left + 40, y = box.top + box.height / 2;
        const fire = (type, dx, dy) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x + dx, clientY: y + dy }));
        fire("pointerdown", 0, 0);
        for (const [dx, dy] of path) { await new Promise(r => setTimeout(r, 20)); fire("pointermove", dx, dy); }
        await new Promise(r => setTimeout(r, holdMs));
        el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y }));
        const opened = Boolean(document.querySelector(".message-reaction-palette"));
        const [lx, ly] = path.length ? path[path.length - 1] : [0, 0]; fire("pointerup", lx, ly);
        document.querySelectorAll(".message-reaction-palette").forEach(p => p.remove());
        const bar = document.getElementById("messageReplyBar"), replying = Boolean(bar && !bar.hidden);
        if (replying) bar.hidden = true;
        return { opened, replying };
      }, { path, holdMs });

      // A scroll that drifts, held past the long-press time, opens nothing (not even through the phone's contextmenu).
      result = await press([[2, -6], [4, -14], [5, -24], [6, -36]], 700);
      assert.deepEqual(result, { opened: false, replying: false }, `${width}px scrolling over a message opens nothing`);
      // A quick tap-and-hold of 400ms is not a long-press yet.
      result = await press([], 400);
      assert.equal(result.opened, false, `${width}px 400ms is too short to open the menu`);
      // A still finger for 650ms opens it.
      result = await press([[1, 1], [2, 1]], 650);
      assert.equal(result.opened, true, `${width}px a still long-press opens the menu`);
      // A small sideways drift while scrolling never starts a reply.
      result = await press([[10, 6], [20, 12], [35, 18], [50, 24]], 0);
      assert.equal(result.replying, false, `${width}px a drifting scroll must not start a reply`);
      // A short sideways drag (60px) does not reply either; a clear swipe of 120px does.
      result = await press([[15, 0], [30, 0], [45, 0], [60, 0]], 0);
      assert.equal(result.replying, false, `${width}px a 60px swipe must not reply`);
      result = await press([[20, 0], [50, 1], [80, 2], [110, 2], [130, 2]], 0);
      assert.equal(result.replying, true, `${width}px a clear swipe right still replies`);

      assert.equal(errors.length, 0, `${width}px browser errors: ${errors.join(" | ")}`);
      await context.close();
    }
    console.log("SYNC gesture checks passed at 360 and 390px: scrolling never opens the message menu, a reply or a row's actions; a still 600ms press, a clear 100px+ swipe and a full row swipe still work.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
