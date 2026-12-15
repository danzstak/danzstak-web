"use strict";
// STRIPE-LIVE (owner 14 Dec 2026: "3 days before doors i want the stripe to go to live and test with a real crdit card";
// docs/tasks/61-stripe-live.md step 1.5). Every product works on a live key once the owner's switches are on, and nothing
// takes real money before:
//   1. live key + TOUR_MANAGER_LIVE_PAYMENTS=true: every DanzStak product's checkout opens on its live price (or the live
//      inline price) and its webhook grants it exactly once;
//   2. live key without the switch: no checkout opens and nothing is granted;
//   3. a test event never grants on a live key, and a live event never on a test key;
//   4. the marketplace refuses a live key without MARKETPLACE_PAYOUTS_LIVE=approved, and a seller verified only in testing
//      can't take real money;
//   5. the "Test Mode" words show only when the server says test mode.
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");

// ---- a small Tours table that checks the conditions billing writes ---------------------------------------------------
function toursTable() {
  const rows = new Map(), id = key => `${key.userId.S}|${key.tourId.S}`;
  const failed = () => Object.assign(new Error("Conditional request failed"), { name: "TransactionCanceledException" });
  function holds(item, input) {
    const c = input.ConditionExpression || "", v = input.ExpressionAttributeValues || {};
    if (/attribute_not_exists\((?:userId|tourId)\)/.test(c) && !/ OR /.test(c) && item) return false;
    if (/attribute_exists\((?:userId|tourId)\)/.test(c) && !/ OR /.test(c) && !item) return false;
    if (c.includes("#status <> :paid") && item?.status?.S === v[":paid"]?.S) return false;
    if (c.includes("sessionId = :sessionId") && item?.sessionId?.S !== v[":sessionId"]?.S) return false;
    return true;
  }
  function applied(item, input) {
    const next = structuredClone(item || { ...input.Key }), names = input.ExpressionAttributeNames || {}, values = input.ExpressionAttributeValues || {};
    const parts = String(input.UpdateExpression || "").split(/\b(?=SET |ADD |REMOVE )/);
    for (const part of parts) {
      if (part.startsWith("ADD ")) for (const raw of part.slice(4).split(",")) {
        const [name, ref] = raw.trim().split(/\s+/); const field = names[name] || name;
        next[field] = { N: String(Number(next[field]?.N || 0) + Number(values[ref]?.N || 0)) };
      }
      if (part.startsWith("SET ")) for (const raw of part.slice(4).split(/,(?![^()]*\))/)) {
        const [left, right] = raw.split("=").map(text => text.trim()); const field = names[left] || left;
        const plain = right?.match(/^(:\w+)$/), ifMissing = right?.match(/^if_not_exists\(\w+, (:\w+)\)$/);
        if (plain) next[field] = structuredClone(values[plain[1]]);
        else if (ifMissing && !next[field]) next[field] = structuredClone(values[ifMissing[1]]);
      }
    }
    return next;
  }
  function write(action, target) {
    if (action.Put) { const key = id(action.Put.Item); if (!holds(target.get(key), action.Put)) throw failed(); target.set(key, structuredClone(action.Put.Item)); return; }
    if (action.Update) { const key = id(action.Update.Key); if (!holds(target.get(key), action.Update)) throw failed(); target.set(key, applied(target.get(key), action.Update)); return; }
    if (action.Delete) { target.delete(id(action.Delete.Key)); return; }
    if (action.ConditionCheck) { if (!holds(target.get(id(action.ConditionCheck.Key)), action.ConditionCheck)) throw failed(); return; }
    throw new Error("Unexpected transaction action");
  }
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {}
  class PutItemCommand extends Command {}
  class UpdateItemCommand extends Command {}
  class QueryCommand extends Command {}
  class TransactWriteItemsCommand extends Command {}
  const db = { async send(command) {
    if (command instanceof GetItemCommand) return { Item: structuredClone(rows.get(id(command.input.Key))) };
    if (command instanceof PutItemCommand) { write({ Put: command.input }, rows); return {}; }
    if (command instanceof UpdateItemCommand) { write({ Update: command.input }, rows); return {}; }
    if (command instanceof QueryCommand) return { Items: [] };
    if (command instanceof TransactWriteItemsCommand) {
      const staged = new Map([...rows].map(([key, value]) => [key, structuredClone(value)]));
      for (const action of command.input.TransactItems) write(action, staged);
      rows.clear(); for (const [key, value] of staged) rows.set(key, value);
      return {};
    }
    throw new Error(`Unexpected command ${command.constructor.name}`);
  } };
  return { db, rows, commands: { GetItemCommand, PutItemCommand, UpdateItemCommand, QueryCommand, TransactWriteItemsCommand } };
}

(async () => {
  const billingModule = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  const { buyerFees } = await import("./infrastructure/auth-api/fees.mjs");
  const { AI_EPK_TOTAL_CENTS } = await import("./infrastructure/auth-api/ai-epk.mjs");
  const {
    createTourManagerBilling, TOUR_MANAGER_PRODUCT_ID, TOUR_MANAGER_EMAIL_UNIT_CENTS, BOOKING_CONTACT_PRICE_ID, BOOKING_CONTACT_PRODUCT_ID,
    BOOKING_CONTACT_UNIT_CENTS, LIVE_SYNC_NETWORK_NUMBER_PRICE_ID, TEST_SYNC_NETWORK_NUMBER_PRICE_ID, SYNC_NETWORK_NUMBER_UNIT_CENTS
  } = billingModule;

  const userId = "member_12345678", venueKey = "b".repeat(20), account = "acct_DanzStakMain1234", now = Date.parse("2026-12-21T18:00:00.000Z");
  const livePrices = new Map([[BOOKING_CONTACT_PRICE_ID, { product: BOOKING_CONTACT_PRODUCT_ID, unit: BOOKING_CONTACT_UNIT_CENTS }], [LIVE_SYNC_NETWORK_NUMBER_PRICE_ID, { product: "prod_LiveDsNumber1", unit: SYNC_NETWORK_NUMBER_UNIT_CENTS }]]);

  // A fake Stripe that turns each Checkout form into the session Stripe would keep, in the key's own mode.
  function fakeStripe(mode) {
    const sessions = new Map(), forms = [];
    let number = 0;
    const fetcher = async (url, options = {}) => {
      if (url.endsWith("/account")) return { ok: true, json: async () => ({ id: account }) };
      if (url.endsWith("/checkout/sessions") && options.method === "POST") {
        const form = new URLSearchParams(options.body); forms.push(form);
        const id = `cs_${mode}_s${++number}`, data = [];
        for (let index = 0; form.has(`line_items[${index}][quantity]`); index += 1) {
          const quantity = Number(form.get(`line_items[${index}][quantity]`)), priceId = form.get(`line_items[${index}][price]`);
          const known = priceId ? livePrices.get(priceId) || { product: "prod_test", unit: Number(form.get(`line_items[${index}][price_data][unit_amount]`)) } : null;
          const unit = known ? known.unit : Number(form.get(`line_items[${index}][price_data][unit_amount]`));
          const description = form.get(`line_items[${index}][price_data][product_data][name]`) || "Item";
          data.push({ quantity, description, amount_total: unit * quantity, price: { id: priceId || `price_inline_${index}`, product: known ? known.product : form.get(`line_items[${index}][price_data][product]`) || "prod_inline", currency: "usd", unit_amount: unit } });
        }
        const metadata = {}; for (const [key, value] of form) { const m = key.match(/^metadata\[(\w+)\]$/); if (m) metadata[m[1]] = value; }
        sessions.set(id, { id, mode: "payment", status: "complete", payment_status: "paid", livemode: mode === "live", client_reference_id: form.get("client_reference_id"), currency: "usd", amount_total: data.reduce((sum, line) => sum + line.amount_total, 0), metadata, line_items: { data } });
        return { ok: true, json: async () => ({ id, url: `https://checkout.stripe.com/c/pay/${id}` }) };
      }
      const found = [...sessions.keys()].find(id => url.includes(`/checkout/sessions/${id}`));
      if (found) return { ok: true, json: async () => sessions.get(found) };
      throw new Error(`Unexpected Stripe request ${url}`);
    };
    return { fetcher, sessions, forms };
  }

  const corsHeaders = origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {};
  const request = (method, path, body = "", headers = { origin: "https://danzstak.com" }) => ({ requestContext: { http: { method } }, rawPath: path, headers, body: typeof body === "string" ? body : JSON.stringify(body) });
  const secrets = { STRIPE_TOUR_MANAGER_WEBHOOK_SECRET: "whsec_live_tour", STRIPE_SYNC_NETWORK_WEBHOOK_SECRET: "whsec_live_sync" };
  function setUp(env, mode) {
    const table = toursTable(), stripe = fakeStripe(mode);
    table.rows.set(`${userId}|booking-workspace-v1`, { userId: { S: userId }, tourId: { S: "booking-workspace-v1" }, plan: { S: JSON.stringify({ venues: [{ venueKey, name: "Test Club", emails: ["booking@club.example"], phones: [] }] }) } });
    const aliases = ["DS-234-5678", "DS-345-6789"];
    const service = createTourManagerBilling({ db: table.db, commands: table.commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", env, fetcher: stripe.fetcher, clock: () => now, aliasGenerator: () => aliases.shift(), aiEpkReady: async () => ({ ok: true }) });
    const deliver = (eventId, sessionId, livemode, path = "/tour-manager/stripe/webhook") => {
      const payload = JSON.stringify({ id: eventId, type: "checkout.session.completed", livemode, data: { object: { id: sessionId } } }), at = Math.floor(now / 1000);
      const secret = path === "/sync-network-number/stripe/webhook" ? env.STRIPE_SYNC_NETWORK_WEBHOOK_SECRET : env.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET;
      return service(request("POST", path, payload, { "stripe-signature": `t=${at},v1=${createHmac("sha256", secret).update(`${at}.${payload}`).digest("hex")}` }));
    };
    return { ...table, ...stripe, service, deliver };
  }
  const body = result => JSON.parse(result.body || "{}");

  // ---- 1. live key + the owner's switch: every product sells on live and is granted once -------------------------------
  const liveEnv = { STRIPE_SECRET_KEY: "sk_live_example", TOUR_MANAGER_LIVE_PAYMENTS: "true", STRIPE_EXPECTED_ACCOUNT_ID: account, ...secrets };
  const live = setUp(liveEnv, "live");
  const sold = [];
  async function sell(label, path, payload, check, grantedField, webhookPath) {
    const opened = await live.service(request("POST", path, payload));
    assert.equal(opened.statusCode, 200, `${label}: checkout opens on a live key`);
    assert.equal(body(opened).testMode, false, `${label}: the answer says live, so the site hides the Test Mode words`);
    const sessionId = body(opened).checkoutUrl.split("/").pop();
    assert.match(sessionId, /^cs_live_/, `${label}: a live session`);
    check(live.forms.at(-1));
    const pending = live.rows.get(`${userId}|TOUR_MANAGER#CHECKOUT#${sessionId}`) || [...live.rows.values()].find(item => item.sessionId?.S === sessionId && item.status);
    assert.equal(pending?.environment?.S, "live", `${label}: the pending checkout is stored as live`);
    const first = await live.deliver(`evt_${label.replace(/\W/g, "")}1`, sessionId, true, webhookPath);
    assert.equal(first.statusCode, 200, `${label}: the live webhook is accepted`);
    assert.equal(body(first)[grantedField] === 0 ? false : Boolean(body(first)[grantedField]), true, `${label}: granted`);
    const again = await live.deliver(`evt_${label.replace(/\W/g, "")}1`, sessionId, true, webhookPath);
    assert.equal(body(again).duplicate, true, `${label}: Stripe's retry of the same event grants nothing more`);
    sold.push(label);
  }
  await sell("booking email", "/tour-manager/checkout", { quantity: 1 }, form => {
    assert.equal(form.get("line_items[0][price_data][product]"), TOUR_MANAGER_PRODUCT_ID, "the live booking-email product");
    assert.equal(form.get("line_items[0][price_data][unit_amount]"), String(TOUR_MANAGER_EMAIL_UNIT_CENTS));
  }, "creditsIssued");
  assert.equal(Number(live.rows.get(`${userId}|TOUR_MANAGER#BOOKING_EMAIL_CREDITS`)?.purchasedCredits?.N), 1, "one booking email bought, one credit, even after the retry");
  await sell("contact unlock", "/tour-manager/contact-unlock/checkout", { venueKey }, form => {
    assert.equal(form.get("line_items[0][price]"), BOOKING_CONTACT_PRICE_ID, "the live contact-unlock price");
  }, "contactUnlocked");
  for (const kind of ["build", "redesign", "profile", "shop", "news"]) {
    await sell(`AI ${kind}`, "/tour-manager/ai-epk/checkout", { kind }, form => {
      assert.equal(form.get("metadata[kind]"), kind);
      assert.equal(Number(form.get("line_items[0][price_data][unit_amount]")) + Number(form.get("line_items[1][price_data][unit_amount]")), AI_EPK_TOTAL_CENTS, "$6.30 all-in");
    }, "aiEpkBuildGranted");
  }
  await sell("DS number", "/sync-network-number/checkout", {}, form => {
    assert.equal(form.get("line_items[0][price]"), LIVE_SYNC_NETWORK_NUMBER_PRICE_ID, "the live DS number price made on 15 Nov");
    assert.notEqual(form.get("line_items[0][price]"), TEST_SYNC_NETWORK_NUMBER_PRICE_ID);
  }, "syncNetworkNumberAssigned", "/sync-network-number/stripe/webhook");
  assert.equal(live.rows.get(`${userId}|SYNC#NETWORK_ALIAS_ENTITLEMENT`)?.priceId?.S, LIVE_SYNC_NETWORK_NUMBER_PRICE_ID, "the DS number records the live price");
  const entitlement = body(await live.service(request("GET", "/sync-network-number/entitlement")));
  assert.equal(entitlement.testMode, false, "the DS number card hears it is live");
  assert.equal(entitlement.checkoutAvailable, true, "on live, the DS number sells when live payments are on");
  assert.equal(entitlement.priceId, LIVE_SYNC_NETWORK_NUMBER_PRICE_ID);
  assert.equal(sold.length, 8, "booking email, contact unlock, five AI kinds and the DS number");

  // A live key whose sessions came back as test ones is refused before anything is stored.
  const mixed = setUp(liveEnv, "test");
  const mixedResult = await mixed.service(request("POST", "/tour-manager/ai-epk/checkout", { kind: "build" })).catch(error => ({ statusCode: 500, error }));
  assert.notEqual(mixedResult.statusCode, 200, "a cs_test_ session on a live key is refused");
  assert.equal([...mixed.rows.values()].some(item => item.product?.S === "danzstak_ai_epk"), false, "nothing pending is stored for it");

  // ---- 2. live key without the switch: nothing opens, nothing is granted ------------------------------------------------
  const off = setUp({ ...liveEnv, TOUR_MANAGER_LIVE_PAYMENTS: "false" }, "live");
  for (const [path, payload] of [["/tour-manager/checkout", { quantity: 1 }], ["/tour-manager/contact-unlock/checkout", { venueKey }], ["/tour-manager/ai-epk/checkout", { kind: "build" }], ["/sync-network-number/checkout", {}]]) {
    assert.equal((await off.service(request("POST", path, payload))).statusCode, 503, `${path}: closed on a live key until the owner's switch is on`);
  }
  assert.equal(off.forms.length, 0, "no Checkout session was even asked for");
  assert.equal((await off.deliver("evt_off1", "cs_live_s1", true)).statusCode, 503, "the webhook grants nothing while live payments are off");
  assert.equal(body(await off.service(request("GET", "/sync-network-number/entitlement"))).checkoutAvailable, false);

  // ---- 3. a test event never grants on a live key, and a live event never on a test key ---------------------------------
  const stray = await live.deliver("evt_stray1", "cs_live_s1", false);
  assert.equal(stray.statusCode, 400, "a test-mode event is refused on a live key");
  const testEnv = { STRIPE_SECRET_KEY: "sk_test_example", STRIPE_EXPECTED_ACCOUNT_ID: account, SYNC_NETWORK_NUMBER_TEST_CHECKOUT_ENABLED: "true", ...secrets };
  const testing = setUp(testEnv, "test");
  const testCheckout = await testing.service(request("POST", "/tour-manager/ai-epk/checkout", { kind: "build" }));
  assert.equal(testCheckout.statusCode, 200);
  assert.equal(body(testCheckout).testMode, true, "on a test key the answer says test, so the site shows the Test Mode words");
  const testSession = body(testCheckout).checkoutUrl.split("/").pop();
  assert.match(testSession, /^cs_test_/);
  assert.equal((await testing.deliver("evt_wrongmode1", testSession, true)).statusCode, 400, "a live-mode event is refused on a test key");
  assert.equal(body(await testing.deliver("evt_rightmode1", testSession, false)).aiEpkBuildGranted, true, "the same test checkout is granted by its own test event");
  // A live session that found its way to a test key still doesn't verify: the pending record says test.
  const strayLive = body(await testing.service(request("POST", "/tour-manager/ai-epk/checkout", { kind: "news" }))).checkoutUrl.split("/").pop();
  testing.sessions.get(strayLive).livemode = true;
  const strayLiveResult = await testing.deliver("evt_rightmode2", strayLive, false);
  assert.notEqual(strayLiveResult.statusCode, 200, "a session Stripe marks live is not granted on a test key");
  assert.equal(testing.rows.get(`${userId}|TOUR_MANAGER#CHECKOUT#${strayLive}`)?.status?.S, "pending", "it stays pending");
  const testDs = await testing.service(request("POST", "/sync-network-number/checkout", {}));
  assert.equal(testDs.statusCode, 200, "test mode keeps its own DS number switch");
  assert.equal(testing.forms.at(-1).get("line_items[0][price]"), TEST_SYNC_NETWORK_NUMBER_PRICE_ID, "test key, test price");
  assert.equal(body(testDs).testMode, true);
  const testOff = setUp({ ...testEnv, SYNC_NETWORK_NUMBER_TEST_CHECKOUT_ENABLED: "false" }, "test");
  assert.equal((await testOff.service(request("POST", "/sync-network-number/checkout", {}))).statusCode, 503, "in test mode the DS number still needs its test switch");

  // ---- 4. the marketplace: live needs MARKETPLACE_PAYOUTS_LIVE=approved and a seller verified on live ---------------------
  const { table, commands } = require("./tools/test-support/dynamo-fake.cjs");
  const payoutsModule = await import("./infrastructure/auth-api/payouts.mjs");
  const shop = await import("./infrastructure/auth-api/shop-orders.mjs");
  const tickets = await import("./infrastructure/auth-api/ticket-orders.mjs");
  const S = v => ({ S: String(v) }), N = v => ({ N: String(v) });
  assert.equal(payoutsModule.stripeKeyEnvironment("sk_live_x"), "live");
  assert.equal(payoutsModule.stripeKeyEnvironment("rk_live_x"), "live");
  assert.equal(payoutsModule.stripeKeyEnvironment("sk_test_x"), "test");
  assert.equal(payoutsModule.sellerPayoutKey("seller-12345", "test").sk.S, "PAYOUTS", "existing test sellers keep their record");
  assert.equal(payoutsModule.sellerPayoutKey("seller-12345", "live").sk.S, "PAYOUTS#LIVE");
  const testSeller = { status: S("active"), accountId: S("acct_test12345678") };
  assert.equal(payoutsModule.sellerReady(testSeller, "test"), true, "an old record without environment counts as test");
  assert.equal(payoutsModule.sellerReady(testSeller, "live"), false, "a seller verified in testing isn't verified for real money");
  assert.equal(payoutsModule.sellerReady({ ...testSeller, environment: S("live") }, "live"), true);

  const market = table(), seller = "seller-12345", buyer = "buyer-123456", product = "22222222-2222-4222-8222-222222222222";
  market.put({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`), entityType: S("product"), ownerId: S(seller), productId: S(product), title: S("Test 7-inch"), priceCents: N(100), shippingCents: N(0), inventory: N(5), status: S("published"), revision: N(1) });
  market.put({ pk: S("BAZAAR"), sk: S(`PRODUCT#${product}`), ownerId: S(seller), productId: S(product), shopName: S("Test Shop"), title: S("Test 7-inch"), priceCents: N(100), shippingCents: N(0), inventory: N(5), status: S("published") });
  market.put({ pk: S(`SELLER#${seller}`), sk: S("PAYOUTS"), ...testSeller });
  let stripeCalls = 0, shopForm = null;
  const shopFetch = async (url, options = {}) => { stripeCalls += 1; shopForm = new URLSearchParams(options.body || ""); return { ok: true, json: async () => ({ id: "cs_live_shop1", url: "https://checkout.stripe.com/c/pay/cs_live_shop1" }) }; };
  const shopFor = env => shop.createShopOrders({ db: market, commands, authenticate: async () => buyer, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "T", getStripeKey: async () => "sk_live_abc", emailForUser: async id => `${id}@example.test`, signMedia: key => key, notifySeller: async () => {}, fetchImpl: shopFetch, clock: () => now, env });
  const buy = env => shopFor(env)({ requestContext: { http: { method: "POST" } }, rawPath: `/marketplace/bazaar/${product}/checkout`, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ quantity: 1 }) });
  let r = await buy({});
  assert.equal(r.statusCode, 503, "Bazaar: a live key is refused until MARKETPLACE_PAYOUTS_LIVE=approved");
  r = await buy({ MARKETPLACE_PAYOUTS_LIVE: "approved" });
  assert.equal(r.statusCode, 409, "Bazaar: a seller verified only in testing can't take real money");
  assert.match(body(r).error, /payout verification/);
  assert.equal(stripeCalls, 0, "no Stripe call for either");
  market.put({ pk: S(`SELLER#${seller}`), sk: S("PAYOUTS#LIVE"), status: S("active"), accountId: S("acct_live12345678"), environment: S("live") });
  r = await buy({ MARKETPLACE_PAYOUTS_LIVE: "approved" });
  assert.equal(r.statusCode, 200, "Bazaar: a seller verified on live sells on live");
  const order = market.get(shop.orderKey(body(r).orderId));
  assert.equal(order.environment.S, "live", "the order remembers it was paid in live mode");
  assert.equal(shopForm.get("managed_payments[enabled]"), "false", "live Bazaar checkout turns Managed Payments off (it doesn't work with Connect; replaces #1195)");
  // The signed marketplace webhook: a test-mode payment never pays a live order.
  const hookSecret = "whsec_live_market";
  const hooks = tickets.createTicketOrders({ db: market, commands, authenticate: async () => "", corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_live_abc", getWebhookSecret: async () => hookSecret, emailForUser: async () => "", sendTicketEmail: async () => {}, renderQr: async () => Buffer.alloc(0), otherStripeEvents: payload => shopFor({ MARKETPLACE_PAYOUTS_LIVE: "approved" }).stripeEvent(payload), clock: () => now, env: { MARKETPLACE_PAYOUTS_LIVE: "approved" } });
  const signedHook = payload => { const raw = JSON.stringify(payload), at = Math.floor(now / 1000); return { requestContext: { http: { method: "POST" } }, rawPath: "/marketplace/stripe/webhook", headers: { "stripe-signature": `t=${at},v1=${createHmac("sha256", hookSecret).update(`${at}.${raw}`).digest("hex")}` }, body: raw }; };
  const paidSession = livemode => ({ type: "checkout.session.completed", data: { object: { livemode, metadata: { danzstak_order: body(r).orderId, danzstak_kind: "shop_order" }, payment_status: "paid", currency: "usd", amount_total: 100 + buyerFees(100), payment_intent: "pi_live_1", collected_information: { shipping_details: { name: "Test Buyer", address: { line1: "1 Main St", city: "San Francisco", postal_code: "94103", country: "US" } } } } } });
  await hooks(signedHook(paidSession(false)));
  assert.equal(market.get(shop.orderKey(body(r).orderId)).status.S, "pending", "a test-mode payment never pays a live order");
  await hooks(signedHook(paidSession(true)));
  assert.equal(market.get(shop.orderKey(body(r).orderId)).status.S, "paid", "the live payment pays it");

  // Tickets: the same two rules.
  const eventId = "33333333-3333-4333-8333-333333333333", tierId = "44444444-4444-4444-8444-444444444444", promoter = "promoter-1234";
  market.put({ pk: S(`EVENT#${eventId}`), sk: S("META"), status: S("published"), ticketSalesEnabled: { BOOL: true }, organizerId: S(promoter), startsAt: S("2027-01-10T20:00:00.000Z"), title: S("Test night"), namedTickets: { BOOL: false } });
  market.put({ pk: S(`EVENT#${eventId}`), sk: S(`TIER#${tierId}`), status: S("on_sale"), capacity: N(10), sold: N(0), reserved: N(0), priceCents: N(100), name: S("Entry") });
  market.put({ pk: S(`SELLER#${promoter}`), sk: S("PAYOUTS"), ...testSeller });
  const ticketsFor = env => tickets.createTicketOrders({ db: market, commands, authenticate: async () => buyer, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "T", getStripeKey: async () => "sk_live_abc", getWebhookSecret: async () => hookSecret, emailForUser: async id => `${id}@example.test`, sendTicketEmail: async () => {}, renderQr: async () => Buffer.alloc(0), fetchImpl: shopFetch, clock: () => now, env });
  const buyTicket = env => ticketsFor(env)({ requestContext: { http: { method: "POST" } }, rawPath: `/marketplace/events/${eventId}/checkout`, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ tierId, quantity: 1 }) });
  const callsBefore = stripeCalls;
  r = await buyTicket({});
  assert.equal(r.statusCode, 503, "Tickets: a live key is refused until MARKETPLACE_PAYOUTS_LIVE=approved");
  r = await buyTicket({ MARKETPLACE_PAYOUTS_LIVE: "approved" });
  assert.equal(r.statusCode, 409, "Tickets: a promoter verified only in testing can't sell for real money");
  assert.equal(stripeCalls, callsBefore);

  // "Get paid" on live makes a separate live account and leaves the test one alone.
  const payoutCalls = [];
  const payoutFetch = async (url, init) => { payoutCalls.push(url); if (url.endsWith("/v2/core/accounts")) return { ok: true, json: async () => ({ id: "acct_LIVESELLER123" }) }; if (url.includes("/v2/core/account_links")) return { ok: true, json: async () => ({ url: "https://connect.stripe.com/setup/e/acct_LIVESELLER123/x" }) }; if (url.includes("/v2/core/accounts/")) return { ok: true, json: async () => ({ id: "acct_LIVESELLER123", configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { status: "restricted" } } } } } }) }; throw new Error(url); };
  const payoutsFor = env => payoutsModule.createPayouts({ db: market, commands, authenticate: async () => promoter, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "T", getStripeKey: async () => "sk_live_abc", emailForUser: async () => "promoter@example.test", fetchImpl: payoutFetch, env });
  const payoutEvent = (method, path, data) => ({ requestContext: { http: { method } }, rawPath: path, headers: { origin: "https://danzstak.com" }, body: data ? JSON.stringify(data) : "" });
  r = await payoutsFor({})(payoutEvent("POST", "/marketplace/payouts/onboarding", { country: "US" }));
  assert.equal(r.statusCode, 503, "Get paid: a live key is refused until approved");
  r = await payoutsFor({ MARKETPLACE_PAYOUTS_LIVE: "approved" })(payoutEvent("GET", "/marketplace/payouts"));
  assert.equal(body(r).payouts.status, "none", "on live, a seller verified only in testing starts again");
  assert.equal(body(r).payouts.testing, false, "and is told payouts are real");
  r = await payoutsFor({ MARKETPLACE_PAYOUTS_LIVE: "approved" })(payoutEvent("POST", "/marketplace/payouts/onboarding", { country: "US" }));
  assert.equal(r.statusCode, 200);
  const liveRecord = market.get({ pk: S(`SELLER#${promoter}`), sk: S("PAYOUTS#LIVE") });
  assert.equal(liveRecord.accountId.S, "acct_LIVESELLER123");
  assert.equal(liveRecord.environment.S, "live");
  assert.equal(market.get({ pk: S(`SELLER#${promoter}`), sk: S("PAYOUTS") }).accountId.S, "acct_test12345678", "the test account is left as it was");

  // ---- 5. the Test Mode words follow the server ----------------------------------------------------------------------
  const { createMarketplace } = await import("./infrastructure/auth-api/marketplace.mjs");
  const items = table();
  items.put({ pk: S("BAZAAR"), sk: S(`PRODUCT#${product}`), ownerId: S(seller), productId: S(product), shopName: S("Test Shop"), title: S("Test 7-inch"), priceCents: N(100), shippingCents: N(0), inventory: N(5), status: S("published") });
  const marketFor = env => createMarketplace({ db: items, commands, authenticate: async () => "", corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "T", env });
  const itemPage = env => marketFor(env)({ requestContext: { http: { method: "GET" } }, rawPath: `/marketplace/bazaar/${product}`, headers: { origin: "https://danzstak.com" }, queryStringParameters: {} });
  assert.equal(body(await itemPage({})).testMode, true, "the Bazaar item says test while the marketplace isn't approved");
  assert.equal(body(await itemPage({ MARKETPLACE_PAYOUTS_LIVE: "approved" })).testMode, false, "and live once it is");

  const product_js = fs.readFileSync("assets/product.js", "utf8"), shop_js = fs.readFileSync("assets/shop-orders.js", "utf8");
  assert.ok(product_js.includes("testMode: data.testMode === true"), "the item page keeps the server's test flag");
  assert.ok(/if \(product\?\.testMode === true\) note\.append\(el\("span", "", t\("Test mode: no real money is taken yet\. Pay with card 4242/.test(shop_js), "the 4242 note shows only in test mode");
  assert.ok(!fs.readFileSync("product.html", "utf8").includes("Test mode: no real money"), "the item page carries no test wording of its own");
  for (const page of ["messages.html", "sync/index.html"]) {
    const html = fs.readFileSync(page, "utf8");
    const section = html.slice(html.indexOf('<section class="sync-network-number"'), html.indexOf("</section>", html.indexOf('<section class="sync-network-number"')));
    const words = section.match(/<[^>]*>[^<]*Test Mode[^<]*/g) || [];
    assert.ok(words.length >= 3, `${page}: the DS number card still has its Test Mode words for test mode`);
    for (const tag of words) assert.match(tag, /\bhidden\b/, `${page}: "${tag.trim()}" starts hidden`);
  }

  // The DS number card, run with a tiny page: live answer hides the words, test answer shows them.
  async function dsCard(answer) {
    const nodes = {};
    const make = (id, cls = "") => ({ id, className: cls, hidden: cls.includes("test"), textContent: "", dataset: {}, disabled: false, listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; }, scrollIntoView() {}, focus() {} });
    const tags = [make("", "sync-network-number-test-tag"), make("", "sync-network-number-test-tag"), make("", "sync-network-number-test-note")];
    const section = { querySelectorAll: () => tags };
    nodes.syncNetworkNumberStatus = { ...make("syncNetworkNumberStatus"), closest: () => section };
    nodes.buySyncNetworkNumber = make("buySyncNetworkNumber");
    const docListeners = {};
    const context = { document: { getElementById: id => nodes[id] || null, addEventListener: (type, fn) => { docListeners[type] = fn; } }, location: { search: "", assign() {} }, URLSearchParams, AbortController, setTimeout, clearTimeout, window: {}, fetch: async () => ({ ok: true, json: async () => answer }) };
    vm.runInNewContext(fs.readFileSync("assets/sync-network-number.js", "utf8"), context);
    docListeners.DOMContentLoaded();
    await new Promise(resolve => setTimeout(resolve, 10));
    return tags.map(tag => tag.hidden);
  }
  assert.deepEqual(await dsCard({ entitled: false, checkoutAvailable: true, testMode: false }), [true, true, true], "live: the DS number card shows no Test Mode words");
  assert.deepEqual(await dsCard({ entitled: false, checkoutAvailable: true, testMode: true }), [false, false, false], "test: the Test Mode words show");

  console.log(`STRIPE-LIVE checks passed: on a live key with the owner's switch, ${sold.length} products (booking email, contact unlock, 5 AI products, DS number) open live checkouts and are granted once; without the switch nothing opens; test and live events never cross; the Bazaar, tickets and Get paid need MARKETPLACE_PAYOUTS_LIVE=approved and a seller verified on live; the Test Mode words follow the server.`);
})().catch(error => { console.error(error); process.exit(1); });
