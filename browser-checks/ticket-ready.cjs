"use strict";
// Owner 2026-12-22: "after piurch it should go right to the qr code or ticket", so someone buying in line can walk in. Coming back
// from Stripe, the QR and the code are on the first screen, and the promoter's open door list gets the new buyer by itself.
// Run with a local server: DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/ticket-ready.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const ORDER = "33333333-3333-4333-8333-333333333333", GIG = "11111111-1111-4111-8111-111111111111", TIER = "22222222-2222-4222-8222-222222222222";
(async () => {
  let QR; // the real code where the API's packages are installed, else any PNG
  try { QR = await require("../infrastructure/auth-api/node_modules/qrcode").toBuffer(`DANZSTAK-TICKET:${GIG}:AB2C-9XYZ`, { type: "png", width: 400, margin: 2 }); } catch { QR = require("node:fs").readFileSync("assets/favicon-192.png"); }
  QR = `data:image/png;base64,${QR.toString("base64")}`;
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  async function open({ width, locale = "en-US", organizer = false, paidAfter = 2, ticket = "valid", query = "" }) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, locale, serviceWorkers: "block" }), page = await context.newPage(), state = { asks: 0, door: [], errors: [] };
    page.on("pageerror", error => state.errors.push(error.message));
    await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, locale.slice(0, 2));
    await page.route("https://api.danzstak.com/**", route => {
      const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" };
      const event = { id: GIG, title: "TEST night", description: "A night. ".repeat(60), venueName: "The Hall", venueAddress: "1 Main St", startsAt: new Date(Date.now() + 36e5).toISOString(), endsAt: new Date(Date.now() + 14e6).toISOString(), timezone: "UTC", status: "published", ticketSalesEnabled: true, namedTickets: true, ...(organizer ? { organizerId: "promoter-1" } : {}), tiers: [{ id: TIER, name: "GA", description: "", priceCents: 1000, currency: "usd", available: 9, status: "on_sale" }] };
      const body = p.endsWith("/door") ? { event: {}, tickets: state.door } : p === `/marketplace/orders/${ORDER}` ? { order: { id: ORDER, named: true, tickets: ++state.asks > paidAfter ? [{ code: "AB2C-9XYZ", name: "Mary Jones", tier: "GA", status: ticket, qr: QR }] : [] } } : p.startsWith("/marketplace/events/") ? { event } : p === "/auth/session" ? { authenticated: true } : {};
      return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
    });
    await page.goto(`${base}/event.html?id=${GIG}${query}`, { waitUntil: "domcontentloaded" });
    return { context, page, state };
  }
  try {
    for (const [width, locale, ready] of [[320, "en-US", "You're ready. Show this at the door."], [360, "it-IT", "È tutto pronto. Mostralo all'ingresso."], [390, "en-US", "You're ready. Show this at the door."], [430, "es-ES", "Todo listo. Enséñala en la puerta."], [1280, "fr-FR", "C'est prêt. Montre-le à l'entrée."]]) {
      const { context, page, state } = await open({ width, locale, query: `&order=${ORDER}` });
      await page.locator(".ticket-order.is-ready .ticket-stub img").waitFor({ state: "visible" });
      await page.waitForFunction(text => document.querySelector(".ticket-order p").textContent === text, ready);
      // The email can land in spam (owner's test, 2026-12-22), so the page says where to look, in the buyer's language.
      const spam = { en: "Check your spam folder.", it: "Controlla la cartella spam.", es: "Revisa tu carpeta de spam.", fr: "Vérifie tes spams." }[locale.slice(0, 2)];
      await page.waitForFunction(text => [...document.querySelectorAll(".ticket-order .ticket-note")].some(node => node.textContent.endsWith(text)), spam);
      await page.waitForTimeout(400);
      const seen = await page.evaluate(() => { const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width }; }; const img = document.querySelector(".ticket-stub img"); return { qr: box(".ticket-stub img"), code: box(".ticket-stub strong"), text: document.querySelector(".ticket-stub strong").textContent, name: document.querySelector(".ticket-stub-name").textContent, loaded: img.naturalWidth, page: document.documentElement.scrollWidth, nav: Math.min(innerHeight, ...[...document.querySelectorAll("nav")].map(n => n.getBoundingClientRect()).filter(r => r.height && r.top > innerHeight / 2).map(r => r.top)) }; });
      assert.equal(seen.loaded > 100, true, "the QR draws"); assert.ok(Math.abs((seen.qr.left + seen.qr.right) / 2 - (seen.code.left + seen.code.right) / 2) < 3 && Math.abs((seen.qr.left + seen.qr.right) / 2 - width / 2) < 12, `centred at ${width}px`); assert.ok(seen.qr.width >= 200, `the QR is big enough at ${width}px`);
      assert.ok(seen.qr.top >= 0 && seen.code.bottom <= seen.nav, `QR and code are on the first screen at ${width}px: ${JSON.stringify(seen)}`);
      assert.ok(seen.code.left >= 0 && seen.code.right <= width && seen.page <= width, `nothing is cut at ${width}px`);
      assert.equal(seen.text, "AB2C-9XYZ"); assert.equal(seen.name, "Mary Jones");
      assert.equal(await page.evaluate(() => window.danzstakEvents.readTickets()[0].tickets[0].code), "AB2C-9XYZ", "kept for offline");
      assert.deepEqual(state.errors, []);
      if ([390, 1280].includes(width)) await page.screenshot({ path: `docs/screenshots/ticket-ready-${width}.png` });
      await context.close();
    }
    // The door list starts empty, then a buyer in line pays: they appear without a reload, and a search for them asks at once.
    const { context, page, state } = await open({ width: 390, organizer: true });
    await page.getByText("No tickets sold yet.").waitFor({ state: "visible" });
    state.door = [{ code: "AB2C-9XYZ", name: "Mary Jones", tier: "GA", status: "valid" }];
    await page.locator(".door-row").waitFor({ state: "visible", timeout: 15000 });
    state.door = [...state.door, { code: "CD3E-7QRS", name: "Bo Lee", tier: "GA", status: "valid" }];
    await page.locator(".door-list input").fill("bo l");
    await page.locator(".door-row", { hasText: "Bo Lee" }).waitFor({ state: "visible", timeout: 4000 });
    assert.equal(await page.locator(".door-list input").inputValue(), "bo l", "typing isn't lost"); assert.deepEqual(state.errors, []);
    // A refunded ticket can't be checked in and isn't counted as sold.
    state.door = [state.door[0], { ...state.door[1], status: "refunded" }];
    await page.locator(".door-row.is-refunded button:disabled", { hasText: "Refunded" }).waitFor({ state: "visible", timeout: 15000 });
    await page.getByText("1 tickets · 0 in").waitFor({ state: "visible" });
    await context.close();
    // The buyer's own page says so too: no QR, in their language, and the copy kept on the phone goes.
    for (const [width, locale, words, tag] of [[320, "en-US", "This order was refunded.", "Refunded"], [390, "it-IT", "Questo ordine è stato rimborsato.", "Rimborsato"], [430, "es-ES", "Este pedido se reembolsó.", "Reembolsado"], [360, "fr-FR", "Cette commande a été remboursée.", "Remboursé"]]) {
      const back = await open({ width, locale, query: `&order=${ORDER}`, paidAfter: 0, ticket: "refunded" });
      await back.page.waitForFunction(([words, tag]) => document.querySelector(".ticket-order p")?.textContent === words && document.querySelector(".ticket-stub em")?.textContent === tag, [words, tag]);
      assert.equal(await back.page.locator(".ticket-stub img").count(), 0, "no QR on a refunded ticket");
      assert.equal(await back.page.evaluate(() => window.danzstakEvents.readTickets().length), 0);
      assert.ok(await back.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `nothing is cut at ${width}px`);
      assert.deepEqual(back.state.errors, []); await back.context.close();
    }
    console.log("PASS a paid ticket opens on its QR and code, and the open door list gets new buyers by itself; a refunded ticket shows no QR and can't be checked in");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
