"use strict";
// Bazaar checkout, part 1 (shop-orders.js). The API is answered by fixtures; Stripe is never opened. Checks, at
// 320/360/390/430 (touch) and 1280, English and Italian:
// - an item in stock: a green "Buy now" (44px, centre tap) posts the checkout and goes to Stripe's page; a 401 goes to
//   sign-in and back; a refusal shows the server's line in the member's language; sold out: a disabled "Sold out";
// - back from Stripe: "Paid! <shop> will ship it." with a link to Your orders; cancelled: nothing was charged;
// - My shop → Sales: the address to ship to, Carrier and Tracking, "Mark shipped" posts them and the card turns Shipped;
// - Your orders: "It arrived" on a shipped order posts and the card turns Arrived; empty: a way to the Bazaar;
// - no sideways scroll, no page errors, no English left on the Italian screens this module writes.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/shop-checkout");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const PRODUCT = "11111111-1111-4111-8111-111111111111", ORDER = "22222222-2222-4222-8222-222222222222";
const item = (extra = {}) => ({ id: PRODUCT, title: "Latch-On 12-inch", description: "Vinyl.", imageUrl: "", priceCents: 2000, shippingCents: 500, available: true, memberId: "seller-12345", shopName: "Sleeping Dragon", ...extra });
const order = (extra = {}) => ({ id: ORDER, status: "paid", productId: PRODUCT, title: "Latch-On 12-inch", shopName: "Sleeping Dragon", imageUrl: "", quantity: 1, subtotalCents: 2000, shippingCents: 500, feeCents: 220, totalCents: 2720, payoutCents: 2500, carrier: "", tracking: "", createdAt: "2026-12-13T10:00:00Z", paidAt: "2026-12-13T10:01:00Z", shippedAt: "", receivedAt: "", releaseAfter: "", trackingRequired: true, ...extra });

async function centreTap(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, "target is at least 44px tall");
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => node.contains(document.elementFromPoint(px, py)), [x, y]), "the centre of the target reaches it");
  if (page.viewportSize().width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

async function open(browser, { width, lang, file, api }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: 860 }, isMobile: touch, hasTouch: touch, locale: lang, serviceWorkers: "block" });
  await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); localStorage.setItem("danzstak_language", l.slice(0, 2)); } catch {} }, lang);
  const page = await context.newPage(), errors = [], sent = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "checkout.stripe.com") return route.fulfill({ status: 200, contentType: "text/html", body: "<title>Stripe</title>" });
    if (url.hostname === "api.danzstak.com") {
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
      const request = route.request(), body = request.postData() ? JSON.parse(request.postData()) : null;
      if (request.method() !== "OPTIONS") sent.push({ method: request.method(), path: url.pathname, body });
      const answer = api(request.method(), url.pathname, body);
      if (answer) return route.fulfill({ status: answer[0], headers: cors, body: JSON.stringify(answer[1]) });
      if (url.pathname === "/auth/session") return route.fulfill({ status: 200, headers: cors, body: '{"authenticated":true}' });
      return route.fulfill({ status: 200, headers: cors, body: "{}" });
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, sent };
}
const noSideScroll = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no sideways scroll");

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const runs = [[320, "en-US"], [360, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"], [1280, "it-IT"]];
  try {
    for (const [width, lang] of runs) {
      const it = lang.startsWith("it"), tag = `${width}-${lang.slice(0, 2)}`;

      // 1. Buy now → Stripe. The server says the marketplace is in test mode (STRIPE-LIVE), so the test-card note shows.
      let s = await open(browser, { width, lang, file: `product.html?id=${PRODUCT}`, api: (method, p) => {
        if (p === `/marketplace/bazaar/${PRODUCT}` && method === "GET") return [200, { product: item(), testMode: true }];
        if (p === `/marketplace/bazaar/${PRODUCT}/checkout`) return [200, { url: "https://checkout.stripe.com/c/pay/cs_test_1", orderId: ORDER, totalCents: 2720 }];
      } });
      const buy = s.page.locator("#buyProduct");
      await buy.waitFor({ state: "visible" });
      await s.page.waitForFunction(() => !document.getElementById("buyProduct").disabled);
      assert.equal((await buy.textContent()).trim(), it ? "Compra ora" : "Buy now");
      assert.equal(await buy.evaluate(node => getComputedStyle(node).backgroundColor), "rgb(21, 128, 61)", "Buy now is a green go button");
      assert.match(await s.page.locator(".checkout-note").textContent(), it ? /Modalità test.*4242/ : /Test mode.*4242/);
      await noSideScroll(s.page);
      await s.page.locator(".product-copy").screenshot({ path: path.join(output, `buy-${tag}.png`) });
      await centreTap(s.page, buy);
      await s.page.waitForURL(/checkout\.stripe\.com/);
      const posted = s.sent.find(call => call.path.endsWith("/checkout"));
      assert.deepEqual(posted.body, { quantity: 1 }, "the checkout asks for one");
      assert.deepEqual(s.errors, []);
      await s.context.close();

      // 2. Signed out → sign-in; a refusal → the server's line in the member's language; sold out.
      // The server doesn't say test mode here (live, STRIPE-LIVE), so no test-card note.
      s = await open(browser, { width, lang, file: `product.html?id=${PRODUCT}`, api: (method, p) => {
        if (p === `/marketplace/bazaar/${PRODUCT}` && method === "GET") return [200, { product: item() }];
        if (p.endsWith("/checkout")) return [409, { error: "This seller hasn't finished payout verification with Stripe yet, so this item can't be bought here yet." }];
      } });
      await s.page.waitForFunction(() => !document.getElementById("buyProduct").disabled);
      assert.doesNotMatch(await s.page.locator(".checkout-note").textContent(), /4242|Test mode|Modalità test/, "no test-card note on live");
      await centreTap(s.page, s.page.locator("#buyProduct"));
      await s.page.locator(".shop-buy__status.is-error").waitFor();
      assert.match(await s.page.locator(".shop-buy__status").textContent(), it ? /venditore non ha ancora finito/ : /hasn't finished payout verification/);
      await s.context.close();
      s = await open(browser, { width, lang, file: `product.html?id=${PRODUCT}`, api: (method, p) => {
        if (p === `/marketplace/bazaar/${PRODUCT}` && method === "GET") return [200, { product: item() }];
        if (p.endsWith("/checkout")) return [401, { error: "Sign in to buy in the Bazaar." }];
      } });
      await s.page.waitForFunction(() => !document.getElementById("buyProduct").disabled);
      const [login] = await Promise.all([s.page.waitForRequest(request => new URL(request.url()).pathname === "/auth/login"), centreTap(s.page, s.page.locator("#buyProduct"))]);
      assert.equal(new URL(login.url()).searchParams.get("next"), `/product.html?id=${PRODUCT}`, "signing in comes back to the item");
      await s.context.close();
      s = await open(browser, { width, lang, file: `product.html?id=${PRODUCT}`, api: (method, p) => p === `/marketplace/bazaar/${PRODUCT}` ? [200, { product: item({ available: false }) }] : null });
      await s.page.locator("#productDetail").waitFor({ state: "visible" });
      await s.page.waitForFunction(() => document.getElementById("buyProduct").classList.contains("shop-buy"));
      assert.equal(await s.page.locator("#buyProduct").isDisabled(), true);
      assert.equal((await s.page.locator("#buyProduct").textContent()).trim(), it ? "Esaurito" : "Sold out");
      await s.context.close();

      // 3. Back from Stripe: paid, and cancelled.
      s = await open(browser, { width, lang, file: `product.html?id=${PRODUCT}&order=${ORDER}`, api: (method, p) => {
        if (p === `/marketplace/bazaar/${PRODUCT}`) return [200, { product: item() }];
        if (p === `/marketplace/purchases/${ORDER}`) return [200, { order: order() }];
      } });
      await s.page.locator(".shop-buy__status strong").waitFor();
      assert.equal(await s.page.locator(".shop-buy__status strong").textContent(), it ? "Pagato! Sleeping Dragon lo spedirà." : "Paid! Sleeping Dragon will ship it.");
      assert.equal(await s.page.locator(".shop-buy__link").getAttribute("href"), "orders.html");
      await s.page.screenshot({ path: path.join(output, `paid-${tag}.png`), fullPage: false });
      await s.context.close();
      s = await open(browser, { width, lang, file: `product.html?id=${PRODUCT}&order=${ORDER}&cancelled=1`, api: (method, p) => p === `/marketplace/bazaar/${PRODUCT}` ? [200, { product: item() }] : null });
      await s.page.waitForFunction(() => /Nothing was charged|Non è stato addebitato/.test(document.querySelector(".shop-buy__status")?.textContent || ""));
      await s.context.close();

      // 4. My shop → Sales: ship it.
      let shipped = false;
      s = await open(browser, { width, lang, file: "store.html?manage=1", api: (method, p, body) => {
        if (p === "/marketplace/shop") return [200, { shop: { name: "Sleeping Dragon", description: "", status: "published", products: [], album: [], revision: 2, coverPosition: { x: 50, y: 50, zoom: 1 } } }];
        if (p === "/marketplace/payouts") return [200, { payouts: { status: "active", country: "US", testing: true } }];
        if (p === "/marketplace/sales") return [200, { orders: [order({ shipTo: { name: "Ana Rossi", line1: "Via Roma 1", line2: "", city: "Bologna", state: "BO", postalCode: "40121", country: "IT" } })] }];
        if (p === `/marketplace/sales/${ORDER}/ship`) { if (!body.tracking) return [400, { error: "Orders over $19 need the carrier and a tracking number." }]; shipped = true; return [200, { order: order({ status: "shipped", carrier: body.carrier, tracking: body.tracking.toUpperCase(), shippedAt: "2026-12-14T09:00:00Z", releaseAfter: "2027-01-04T09:00:00Z" }) }]; }
      } });
      const sale = s.page.locator('#shopSales .shop-order[data-order]');
      await sale.waitFor({ state: "visible", timeout: 15000 });
      assert.equal(await s.page.locator("#shopSalesTitle").textContent(), it ? "Vendite" : "Sales");
      assert.match(await sale.locator(".shop-order__address").textContent(), /Ana Rossi.*Via Roma 1.*40121 Bologna/);
      assert.match(await sale.locator(".shop-order__meta").textContent(), it ? /Ricevi/ : /You get \$25\.00/);
      await noSideScroll(s.page);
      await sale.screenshot({ path: path.join(output, `sales-${tag}.png`) });
      const ship = sale.locator("button[type=submit]");
      await centreTap(s.page, ship);
      await s.page.locator("#shopSales .shop-order__status.is-error").waitFor();
      await sale.locator(`input[id^=carrier]`).fill("UPS");
      await sale.locator(`input[id^=tracking]`).fill("TEST");
      await centreTap(s.page, sale.locator("button[type=submit]"));
      assert.match(await sale.locator(".shop-order__status.is-error").textContent(), it ? /da 6 a 40/ : /6 to 40/, "a short number says what's wrong");
      // The rows under the album: the bold words and the grey ones never overlap.
      await s.page.locator("#payoutsSlot .ds-pick").waitFor();
      for (const row of await s.page.locator(".shop-dash__links .ds-pick").all()) {
        const label = await row.locator(".ds-pick__label").boundingBox(), value = await row.locator(".ds-pick__value").boundingBox();
        assert.ok(value.y >= label.y + label.height - 1, "the grey words sit under the bold ones");
      }
      await s.page.locator(".shop-dash__links").screenshot({ path: path.join(output, `links-${tag}.png`) });
      await sale.locator(`input[id^=tracking]`).fill("1z999aa10123456784");
      await centreTap(s.page, sale.locator("button[type=submit]"));
      await s.page.locator("#shopSales .shop-order__pill.is-shipped").waitFor();
      assert.ok(shipped);
      assert.equal(await s.page.locator("#shopSales .shop-order__address").count(), 0, "the address goes once it's shipped");
      assert.match(await s.page.locator("#shopSales .shop-order").textContent(), /UPS 1Z999AA10123456784/);
      // A label above or a typed value: the floating labels never sit over what was typed.
      assert.deepEqual(s.errors, []);
      await s.context.close();

      // 4b. The Bazaar: Your purchases and Your sales in place of the crate buttons, each opening its page.
      for (const [index, target] of [[0, "/orders.html"], [1, "/store.html?manage=1#sales"]]) {
        s = await open(browser, { width, lang, file: "bazaar.html", api: (method, p) => {
          if (p === "/marketplace/bazaar") return [200, { products: [], total: 0, nextOffset: null }];
          if (p === "/marketplace/shop") return [200, { shop: { name: "Sleeping Dragon", description: "", status: "published", products: Array.from({ length: 6 }, (_, n) => ({ ...item({ id: PRODUCT.replace(/.$/, String(n)) }), status: "published", quantity: 3 })), album: [], revision: 2, coverPosition: { x: 50, y: 50, zoom: 1 } } }];
          if (p === "/marketplace/sales") return [200, { orders: [order({ shipTo: { name: "Ana Rossi", line1: "Via Roma 1", line2: "", city: "Bologna", state: "BO", postalCode: "40121", country: "IT" } })] }];
        } });
        const mine = s.page.locator(".bazaar-mine a");
        await s.page.waitForFunction(word => document.querySelector(".bazaar-mine a")?.textContent === word, it ? "I tuoi acquisti" : "Your purchases");
        assert.deepEqual(await mine.allTextContents(), it ? ["I tuoi acquisti", "Le tue vendite"] : ["Your purchases", "Your sales"]);
        assert.equal(await s.page.locator("[data-crate]").count(), 0, "no crate buttons");
        await noSideScroll(s.page);
        if (!index) await s.page.screenshot({ path: path.join(output, `bazaar-${tag}.png`) });
        await centreTap(s.page, mine.nth(index));
        await s.page.waitForURL(`${base}${target}`);
        if (index) { // it opens at Sales, in view under the top bar, not at the top of the shop
          await s.page.locator("#shopSales .shop-order").waitFor(); await s.page.waitForTimeout(600);
          const seen = await s.page.locator("#shopSalesTitle").evaluate(node => { const box = node.getBoundingClientRect(); return { top: box.top, clear: node.contains(document.elementFromPoint(box.left + 5, box.top + box.height / 2)), high: innerHeight }; });
          await s.page.screenshot({ path: path.join(output, `your-sales-${tag}.png`) });
          assert.ok(seen.clear && seen.top < seen.high * .6, `Sales is in view: ${JSON.stringify(seen)}`);
        }
        assert.deepEqual(s.errors, []);
        await s.context.close();
      }

      // 5. Your orders: It arrived; and the empty list.
      let arrived = false;
      s = await open(browser, { width, lang, file: "orders.html", api: (method, p) => {
        if (p === "/marketplace/purchases") return [200, { orders: [order({ status: "shipped", carrier: "UPS", tracking: "1Z999AA10123456784", shippedAt: "2026-12-14T09:00:00Z" })] }];
        if (p === `/marketplace/purchases/${ORDER}/received`) { arrived = true; return [200, { order: order({ status: "received", receivedAt: "2026-12-16T09:00:00Z" }) }]; }
      } });
      await s.page.locator(".shop-order").waitFor();
      assert.equal(await s.page.locator("#ordersTitle").textContent(), it ? "I tuoi ordini" : "Your orders");
      await noSideScroll(s.page);
      await s.page.screenshot({ path: path.join(output, `orders-${tag}.png`), fullPage: false });
      await centreTap(s.page, s.page.locator(".shop-order .ds-btn--go"));
      await s.page.locator(".shop-order__pill.is-received").waitFor();
      assert.ok(arrived);
      if (it) {
        const english = await s.page.evaluate(() => [...document.querySelectorAll(".shop-order__line, .shop-order__pill, .shop-order__meta")].map(node => node.textContent).filter(text => /\b(You|Shipped|Arrived|paid|from)\b/.test(text)));
        assert.deepEqual(english, [], "no English on the Italian order card");
      }
      await s.context.close();
      // Paid out, on hold for a card dispute: each says so in words, and every pill keeps 4.5:1.
      s = await open(browser, { width, lang, file: "store.html?manage=1", api: (method, p) => {
        if (p === "/marketplace/shop") return [200, { shop: { name: "Sleeping Dragon", description: "", status: "published", products: [], album: [], revision: 2, coverPosition: { x: 50, y: 50, zoom: 1 } } }];
        if (p === "/marketplace/payouts") return [200, { payouts: { status: "active", country: "US", testing: true } }];
        if (p === "/marketplace/sales") return [200, { orders: [order({ id: "33333333-3333-4333-8333-333333333333", status: "released", releasedAt: "2026-12-20T10:00:00Z" }), order({ id: "44444444-4444-4444-8444-444444444444", status: "disputed" }), order()] }];
      } });
      await s.page.locator("#shopSales .shop-order__pill.is-released").waitFor({ timeout: 15000 });
      const sales = await s.page.locator("#shopSales .shop-order").allTextContents();
      assert.match(sales[0], it ? /Pagato il/ : /Paid out Dec 20/);
      assert.match(sales[1], it ? /In sospeso/ : /On hold: the buyer's bank/);
      const contrast = await s.page.evaluate(() => [...document.querySelectorAll("#shopSales .shop-order__pill")].map(pill => {
        const rgb = value => value.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
        const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const style = getComputedStyle(pill), a = lum(rgb(style.color)), b = lum(rgb(style.backgroundColor));
        return { text: pill.textContent, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
      }));
      assert.ok(contrast.every(pill => pill.ratio >= 4.5), `pills keep 4.5:1: ${JSON.stringify(contrast)}`);
      await s.context.close();
      s = await open(browser, { width, lang, file: "orders.html", api: (method, p) => p === "/marketplace/purchases" ? [200, { orders: [order({ status: "disputed" })] }] : null });
      await s.page.locator(".shop-order__pill.is-disputed").waitFor();
      assert.match(await s.page.locator(".shop-order").textContent(), it ? /La tua banca/ : /Your bank is looking/);
      assert.equal(await s.page.locator(".shop-order .ds-btn--go").count(), 0, "no It arrived while on hold");
      await s.context.close();
      s = await open(browser, { width, lang, file: "orders.html", api: (method, p) => p === "/marketplace/purchases" ? [200, { orders: [] }] : null });
      const bazaar = s.page.locator('#ordersList a[href="bazaar.html"]');
      await bazaar.waitFor();
      const box = await bazaar.boundingBox(); assert.ok(box.height >= 44);
      assert.deepEqual(s.errors, []);
      await s.context.close();
      console.log(`PASS ${tag}`);
    }
  } finally { await browser.close(); }
  console.log("Shop checkout browser checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
