"use strict";
// Owner 2026-12-22 ("email, sync, notifications"): SYNC's Orders chat and the bell's order rows, answered by fixtures.
// At 320/360/390/430 (touch) and 1280, English and Italian: the Orders row shows with its count, a centre tap opens the
// chat, "It arrived" (48px) posts once and goes away, the message box is hidden and comes back, nothing scrolls sideways;
// a member with no orders sees no row; the bell row opens Your orders.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111", ORDER = "22222222-2222-4222-8222-222222222222", EVENT = "33333333-3333-4333-8333-333333333333";
const ago = hours => new Date(Date.now() - hours * 3600e3).toISOString();

async function open(browser, { width, locale, file, orders }) {
  const touch = width < 900, context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {} }, locale.slice(0, 2));
  const page = await context.newPage(), errors = [], posts = [];
  let status = "shipped";
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" };
    if (request.method() === "POST" && p.endsWith("/received")) { posts.push(p); status = "received"; }
    const body = p === "/auth/session" ? { authenticated: true, user: { sub: me, email: "me@example.test" } }
      : p === "/profiles" ? { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true, cloudProfile: true } }
      : p === "/marketplace/purchases" ? { orders: orders ? [{ id: ORDER, status, title: "TEST", shopName: "Second shop", quantity: 1, carrier: "", tracking: "", paidAt: ago(3), shippedAt: ago(1), receivedAt: status === "received" ? ago(0) : "" }] : [] }
      : p === "/marketplace/sales" ? { orders: [] }
      : p === "/engagement-notifications" ? { notifications: orders ? [
        { type: "shop_shipped", title: "TEST", quantity: 1, orderId: ORDER, name: "DanzStak", createdAt: ago(1), unread: true },
        { type: "ticket_bought", title: "TEST night", quantity: 1, orderId: ORDER, ticketEventId: EVENT, name: "DanzStak", createdAt: ago(5), unread: true },
        { type: "purchase", product: "dsNumber", quantity: 1, name: "DanzStak", createdAt: ago(6), unread: true }] : [] }
      : p === "/conversations" ? { conversations: [] } : p === "/friends" ? { friends: [] } : p === "/calls/directory" ? { users: [] }
      : p === "/notifications" ? { notifications: [] } : p === "/secure-posts" ? { posts: [] } : p === "/stories" ? { stories: [], reels: [] } : {};
    return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts, touch };
}
async function centreTap(s, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox(); assert.ok(box && box.height >= 44, "at least 44px tall");
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => node.contains(document.elementFromPoint(px, py)), [x, y]), "the centre of the target reaches it");
  if (s.touch) await s.page.touchscreen.tap(x, y); else await s.page.mouse.click(x, y);
}

(async () => {
  const browser = await launch();
  try {
    for (const [width, locale] of [[320, "en-US"], [360, "it-IT"], [390, "en-US"], [430, "en-US"], [1280, "en-US"]]) {
      const it = locale === "it-IT", label = `${width}px ${locale}`;
      let s = await open(browser, { width, locale, file: "messages.html", orders: true });
      const row = s.page.locator("#syncOrders");
      await row.waitFor({ state: "visible", timeout: 20000 });
      assert.match(await row.innerText(), it ? /Ordini/ : /Orders/, label);
      assert.equal(await row.locator(".conversation-unread").innerText(), "4", `${label}: four new messages`);
      if (width === 390) await s.page.screenshot({ path: "docs/screenshots/sync-orders-list-390.png" });
      await centreTap(s, row);
      const go = s.page.locator(".order-message__go");
      await go.waitFor({ state: "visible" });
      assert.equal(await s.page.locator(".order-message").count(), 4, label);
      assert.equal((await go.innerText()).trim(), it ? "È arrivato" : "It arrived");
      assert.equal(await s.page.locator("#messageForm").isVisible(), false, `${label}: nobody writes to Orders`);
      assert.equal(await s.page.locator(".order-message__link").first().getAttribute("href"), `event.html?id=${EVENT}&order=${ORDER}`);
      if (it) assert.doesNotMatch(await s.page.locator("#messageList").innerText(), /You |Your |See |Tap /, "no English left");
      if (width === 390 || width === 1280) await s.page.screenshot({ path: `docs/screenshots/sync-orders-chat-${width}.png` });
      await centreTap(s, go);
      await go.waitFor({ state: "detached" });
      assert.deepEqual(s.posts, [`/marketplace/purchases/${ORDER}/received`], `${label}: told once`);
      assert.ok(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: no sideways scroll`);
      await s.page.evaluate(() => closeConversation());
      assert.deepEqual(await s.page.evaluate(() => [document.body.classList.contains("is-orders-thread"), document.getElementById("messageForm").hidden]), [false, false], `${label}: the message box comes back for the next chat`);
      assert.deepEqual(s.errors, [], label);
      await s.context.close();
    }
    let s = await open(browser, { width: 390, locale: "en-US", file: "messages.html", orders: false });
    await s.page.waitForSelector(".sync-empty-start", { timeout: 20000 });
    assert.equal(await s.page.locator("#syncOrders").count(), 0, "no orders, no row");
    await s.context.close();
    s = await open(browser, { width: 390, locale: "en-US", file: "feed.html#notifications", orders: true });
    const notice = s.page.locator('.notification-row[data-kind="shop_shipped"]');
    await notice.waitFor({ state: "visible", timeout: 20000 });
    assert.equal((await notice.locator(".ds-row__text").innerText()).trim(), "TEST is on its way. Tap when it arrives.");
    assert.match(await notice.locator(".ds-row__target").getAttribute("href"), /orders\.html$/);
    assert.equal((await s.page.locator('.notification-row[data-kind="purchase"] .ds-row__text').innerText()).trim(), "Payment received: DS number");
    await s.page.screenshot({ path: "docs/screenshots/notifications-orders-390.png" });
    assert.deepEqual(s.errors, []);
    await s.context.close();
    console.log("PASS SYNC's Orders chat and the bell's order rows");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
