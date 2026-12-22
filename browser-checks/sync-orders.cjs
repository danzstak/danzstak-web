"use strict";
// Owner 2026-12-22 ("email, sync, notifications"; "a bucket for the type of purchase"; "folders of gigs with tickets sold for
// that night"; "all the tickets sold and the purchasers"; "text that group of upcoming gigs"; "so its a clean look"), by fixtures.
// At 320/360/390/430 (touch) and 1280, English and Italian: Orders opens on folders only; Items I bought has "It arrived" once;
// Tickets sold lists the gig nights by date; a night shows its purchasers and tickets; Text everyone sends one message with the
// next gig; Back goes up one folder at a time; no orders, no row; the bell rows open the right place.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111", ORDER = "22222222-2222-4222-8222-222222222222", EVENT = "33333333-3333-4333-8333-333333333333";
const GIG = "44444444-4444-4444-8444-444444444444", LATER = "55555555-5555-4555-8555-555555555555", PAST = "66666666-6666-4666-8666-666666666666";
const ago = hours => new Date(Date.now() - hours * 3600e3).toISOString();

async function open(browser, { width, locale, file, orders }) {
  const touch = width < 900, context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {} }, locale.slice(0, 2));
  const page = await context.newPage(), errors = [], posts = [], sent = [];
  let status = "shipped";
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" };
    if (request.method() === "POST" && p.endsWith("/received")) { posts.push(p); status = "received"; }
    if (request.method() === "POST" && p.endsWith("/message")) { sent.push({ path: p, ...request.postDataJSON() }); return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(sent.length === 1 ? { sent: 1, failed: 0, next: 1 } : { sent: 1, failed: 0, next: null }) }); }
    if (p.endsWith("/newsletter")) { const join = Boolean(request.postDataJSON().join); if (join) posts.push(p); return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify({ act: "Pat Promoter", joined: join }) }); }
    const gig = (id, title, days, sold) => ({ id, title, venueName: "The Hall", startsAt: ago(-24 * days), endsAt: ago(-24 * days - 3), timezone: "America/Los_Angeles", status: "published", ticketSalesEnabled: true, tiers: [{ sold }] });
    const body = p === "/auth/session" ? { authenticated: true, user: { sub: me, email: "me@example.test" } }
      : p === "/profiles" ? { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true, cloudProfile: true } }
      : p === "/marketplace/purchases" ? { orders: orders ? [{ id: ORDER, status, title: "TEST", shopName: "Second shop", quantity: 1, carrier: "", tracking: "", paidAt: ago(3), shippedAt: ago(1), receivedAt: status === "received" ? ago(0) : "" }] : [] }
      : p === "/marketplace/sales" ? { orders: [] }
      : p === "/marketplace/events" ? { events: orders ? [gig(LATER, "February night", 40, 0), gig(PAST, "Old night", -30, 5), gig(GIG, "TEST night", 10, 3)] : [] }
      : p === `/marketplace/orders/${ORDER}` ? { order: { id: ORDER, tickets: [{ code: "DDDD-1111", name: "Mary Jones", tier: "GA", status: "valid", qr: QR }] } }
      : p === `/marketplace/events/${GIG}/door` ? { people: 2, tickets: [
        { code: "AAAA-1111", name: "Mary Jones", tier: "GA", status: "checked_in", buyer: 0, buyerName: "Mary Jones" }, { code: "AAAA-2222", name: "Bo Lee", tier: "GA", status: "valid", buyer: 0, buyerName: "Mary Jones" },
        { code: "BBBB-1111", name: "Cy Fox", tier: "VIP", status: "valid", buyer: 1, buyerName: "Cy Fox" }] }
      : p === "/engagement-notifications" ? { notifications: orders ? [
        { type: "shop_shipped", title: "TEST", quantity: 1, orderId: ORDER, name: "DanzStak", createdAt: ago(1), unread: true },
        { type: "ticket_bought", title: "TEST night", quantity: 1, orderId: ORDER, ticketEventId: EVENT, name: "DanzStak", createdAt: ago(5), unread: true },
        { type: "gig_message", title: "Old show", name: "Pat Promoter", memberId: "77777777-7777-4777-8777-777777777777", preview: "We're back in March", ticketEventId: EVENT, orderId: ORDER, gigs: [{ id: LATER, title: "March show", startsAt: ago(-900), timezone: "UTC" }], createdAt: ago(2), unread: true },
        { type: "ticket_sold", title: "TEST night", quantity: 2, orderId: LATER, ticketEventId: GIG, name: "DanzStak", createdAt: ago(4), unread: true },
        { type: "purchase", product: "dsNumber", quantity: 1, name: "DanzStak", createdAt: ago(6), unread: true }] : [] }
      : p === "/conversations" ? { conversations: [] } : p === "/friends" ? { friends: [] } : p === "/calls/directory" ? { users: [] }
      : p === "/notifications" ? { notifications: [] } : p === "/secure-posts" ? { posts: [] } : p === "/stories" ? { stories: [], reels: [] } : {};
    return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts, sent, touch };
}
const QR = `data:image/png;base64,${require("node:fs").readFileSync("assets/favicon-192.png").toString("base64")}`;
const touch = width => width < 900;
async function centreTap(s, locator) {
  await locator.evaluate(node => node.scrollIntoView({ block: "center" }));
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
      assert.equal(await row.locator(".conversation-unread").innerText(), "12", `${label}: 1 item, 2 on tickets, 1 service, 8 tickets sold`);
      if (width === 390) await s.page.screenshot({ path: "docs/screenshots/sync-orders-list-390.png" });
      await centreTap(s, row);
      const page = s.page, title = page.locator("#conversationName"), folder = key => page.locator(`[data-folder="${key}"]`), back = () => centreTap(s, page.locator("#closeConversation"));
      const shot = name => width === 390 || width === 1280 ? page.screenshot({ path: `docs/screenshots/sync-orders-${name}-${width}.png` }) : null;
      const fits = async where => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.getElementById("messageList").scrollWidth <= document.getElementById("messageList").clientWidth + 1), `${label} ${where}: no sideways scroll`);
        if (it) assert.doesNotMatch(await page.locator("#messageList").innerText(), /\b(sold|Items|Tickets|Text|Send|Paid|Stop|gigs?|Open|Add|orders?|Checked)\b/, `${label} ${where}: no English left`);
      };
      await folder("tickets-sold").waitFor({ state: "visible" });
      assert.deepEqual(await page.locator("[data-folder]").evaluateAll(rows => rows.map(node => node.dataset.folder)), ["tickets-sold", "bought", "tickets", "services"], `${label}: one folder per type, none empty`);
      assert.equal(await page.locator("#messageForm").isVisible(), false, `${label}: nobody writes to Orders`);
      await fits("folders"); await shot("folders");

      await centreTap(s, folder("bought"));
      const go = page.locator(".orders-go");
      assert.equal((await go.innerText()).trim(), it ? "È arrivato" : "It arrived");
      await fits("bought"); await shot("bought");
      await centreTap(s, go); await go.waitFor({ state: "detached" });
      assert.deepEqual(s.posts, [`/marketplace/purchases/${ORDER}/received`], `${label}: told once`);
      await back(); await folder("tickets").waitFor({ state: "visible" });
      assert.equal(await folder("bought").locator(".orders-badge").count(), 0, `${label}: an opened folder has nothing new`);

      await centreTap(s, folder("tickets"));
      assert.equal(await page.locator(`.orders-link[href="event.html?id=${EVENT}&order=${ORDER}"]`).count(), 1);
      assert.match(await page.locator("#messageList").innerText(), /Pat Promoter: We're back in March/);
      assert.equal(await page.locator(`.orders-link[href="event.html?id=${LATER}"]`).count(), 1, "the promoter's next gig");
      const join = page.locator(".orders-quiet", { hasText: "newsletter" }); await join.waitFor({ state: "visible" });
      await page.locator(".orders-pass img").waitFor({ state: "visible" });
      assert.match(await page.locator(".orders-pass").innerText(), /DDDD-1111[\s\S]*Mary Jones/, `${label}: the ticket itself is in SYNC`);
      await fits("tickets"); await shot("my-tickets");
      assert.equal(s.posts.length, 1, `${label}: nobody joins a newsletter without a tap`);
      await centreTap(s, join); await join.waitFor({ state: "detached" });
      assert.equal(s.posts[1], `/marketplace/events/${EVENT}/newsletter`); await back();

      await folder("tickets-sold").waitFor({ state: "visible" }); await centreTap(s, folder("tickets-sold"));
      assert.deepEqual(await page.locator("[data-folder]").evaluateAll(rows => rows.map(node => node.dataset.folder)), [GIG, LATER, PAST], `${label}: the next night first, past nights last`);
      await fits("gigs"); await shot("gigs");
      await centreTap(s, folder(GIG)); await page.locator(".orders-buyer").first().waitFor({ state: "visible" });
      assert.equal(await title.innerText(), "TEST night");
      assert.deepEqual(await page.locator(".orders-buyer strong").allInnerTexts(), ["Cy Fox", "Mary Jones"], `${label}: the purchasers`);
      assert.equal(await page.locator(".orders-ticket").count(), 3, `${label}: every ticket`);
      await fits("night"); await shot("night");
      await centreTap(s, page.locator(".orders-text .orders-go"));
      await page.locator(".orders-text textarea").fill("Come to our next night!");
      await centreTap(s, page.locator(".orders-picks label"));
      await fits("text"); await shot("text");
      await centreTap(s, page.locator(".orders-text .orders-go")); await page.locator('.orders-text [role="status"]').waitFor({ state: "visible" });
      assert.match(await page.locator('.orders-text [role="status"]').innerText(), /2$/, `${label}: sent to two`);
      assert.deepEqual(s.sent.map(({ path, text, gigs, after }) => ({ path, text, gigs, after })), [0, 1].map(after => ({ path: `/marketplace/events/${GIG}/message`, text: "Come to our next night!", gigs: [LATER], after })));
      assert.equal(s.sent[0].messageId, s.sent[1].messageId, "one message, sent in parts");
      await back(); await folder(LATER).waitFor({ state: "visible" });
      if (touch(width)) await page.goBack(); else await back();
      await folder("services").waitFor({ state: "visible" });
      assert.equal(await title.innerText(), it ? "Ordini" : "Orders");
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
    const text = s.page.locator('.notification-row[data-kind="gig_message"]');
    assert.equal((await text.locator(".ds-row__text").innerText()).trim(), "Pat Promoter · Old show: We're back in March");
    assert.match(await text.locator(".ds-row__target").getAttribute("href"), /messages\.html\?section=orders$/);
    const sale = s.page.locator('.notification-row[data-kind="ticket_sold"]');
    assert.equal((await sale.locator(".ds-row__text").innerText()).trim(), "Tickets sold for TEST night: 2");
    const gigHref = await sale.locator(".ds-row__target").getAttribute("href");
    assert.ok(gigHref.endsWith(`messages.html?section=orders&gig=${GIG}`), gigHref);
    await s.page.screenshot({ path: "docs/screenshots/notifications-orders-390.png" });
    assert.deepEqual(s.errors, []);
    await s.context.close();
    // The promoter's notice opens that night's folder in SYNC; a gig that isn't theirs opens the folders.
    for (const [id, title] of [[GIG, "TEST night"], [EVENT, "Orders"], ["", "Orders"]]) {
      s = await open(browser, { width: 390, locale: "en-US", file: `messages.html?section=orders${id && `&gig=${id}`}`, orders: true });
      await s.page.waitForFunction(text => document.body.classList.contains("is-orders-thread") && document.getElementById("conversationName").innerText.trim() === text, title, { timeout: 20000 });
      if (id === GIG) await s.page.getByText("Cy Fox").first().waitFor({ state: "visible" });
      assert.deepEqual(s.errors, []);
      await s.context.close();
    }
    // The event page: the buyer's newsletter option names the promoter, is never ticked for them, and goes with the order only when ticked.
    for (const [width, locale] of [[320, "en-US"], [390, "it-IT"]]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: true, isMobile: true, serviceWorkers: "block" }), page = await context.newPage(), bodies = [];
      await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, locale.slice(0, 2));
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" };
        if (p.endsWith("/checkout") && route.request().method() === "POST") { bodies.push(route.request().postDataJSON()); return route.fulfill({ status: 409, contentType: "application/json", headers, body: JSON.stringify({ error: "Stopped by the check." }) }); }
        const event = { id: GIG, title: "TEST night", description: "", venueName: "The Hall", venueAddress: "", startsAt: ago(-240), endsAt: ago(-243), timezone: "UTC", status: "published", ticketSalesEnabled: true, namedTickets: false, tiers: [{ id: LATER, name: "GA", description: "", priceCents: 100, currency: "usd", available: 9, status: "on_sale" }] };
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(p.endsWith("/newsletter") ? { act: "Pat Promoter", joined: false } : p.startsWith("/marketplace/events/") ? { event } : p === "/auth/session" ? { authenticated: true } : {}) });
      });
      await page.goto(`${base}/event.html?id=${GIG}`, { waitUntil: "domcontentloaded" });
      const option = page.locator(".ticket-news"), buy = page.locator(".ticket-buy-button"); await option.waitFor({ state: "visible" });
      assert.equal(await option.locator("input").isChecked(), false, "never ticked for the buyer");
      await page.waitForFunction(text => document.querySelector(".ticket-news").innerText.trim() === text, locale === "it-IT" ? "Ricevi le newsletter di Pat Promoter" : "Get newsletters from Pat Promoter");
      await buy.click(); await page.waitForFunction(() => !document.querySelector(".ticket-buy-button").disabled);
      await centreTap({ page, touch: true }, option); if (width === 320) await page.screenshot({ path: "docs/screenshots/ticket-newsletter-option-320.png" });
      await buy.click(); await page.waitForFunction(() => !document.querySelector(".ticket-buy-button").disabled);
      assert.deepEqual(bodies.map(body => body.newsletter), [undefined, true]);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await context.close();
    }
    console.log("PASS SYNC's Orders folders, gig nights, Text everyone and the bell's order rows");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
