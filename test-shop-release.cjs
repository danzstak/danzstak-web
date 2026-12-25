"use strict";
// Bazaar payouts, part 2a (shop-release.mjs + disputes in shop-orders.mjs). Orders go through the real checkout,
// webhook, ship and "It arrived" routes on the in-memory table, then the hourly job runs against a Stripe stand-in.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const { table, commands } = require("./tools/test-support/dynamo-fake.cjs");

(async () => {
  const shop = await import("./infrastructure/auth-api/shop-orders.mjs");
  const release = await import("./infrastructure/auth-api/shop-release.mjs");
  const tickets = await import("./infrastructure/auth-api/ticket-orders.mjs");
  const S = v => ({ S: String(v) }), N = v => ({ N: String(v) });
  const db = table();
  const seller = "seller-12345", buyer = "buyer-123456", product = "11111111-1111-4111-8111-111111111111";
  db.put({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`), ownerId: S(seller), productId: S(product), title: S("Latch-On 12-inch"), priceCents: N(2000), shippingCents: N(500), inventory: N(20), status: S("published"), revision: N(1) });
  db.put({ pk: S("BAZAAR"), sk: S(`PRODUCT#${product}`), ownerId: S(seller), productId: S(product), shopName: S("Sleeping Dragon"), priceCents: N(2000), shippingCents: N(500), inventory: N(20), status: S("published") });
  db.put({ pk: S(`SELLER#${seller}`), sk: S("PAYOUTS"), accountId: S("acct_test12345678"), status: S("active") });

  let clockMs = Date.parse("2026-12-13T10:00:00Z");
  const clock = () => clockMs;
  const stripeCalls = [];
  const pausedSellers = new Set();
  let transfers = 0;
  const charges = {};
  const fetchImpl = async (url, options) => {
    stripeCalls.push({ url, options });
    if (url.includes("/v1/checkout/sessions")) return { ok: true, json: async () => ({ id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" }) };
    if (url.includes("/v1/payment_intents/")) return { ok: true, json: async () => { const pi = url.split("/").pop().split("?")[0]; return { id: pi, status: "succeeded", latest_charge: { id: "ch_test12345678", disputed: false, refunded: false, amount_refunded: 0, ...(charges[pi] || {}) } }; } };
    if (url.includes("/v1/transfers")) { transfers += 1; return { ok: true, json: async () => ({ id: `tr_test${String(transfers).padStart(8, "0")}` }) }; }
    throw new Error("unexpected Stripe call " + url);
  };
  const orders = shop.createShopOrders({ db, commands, authenticate: async e => e.user || "", corsHeaders: o => ({ "access-control-allow-origin": o }), tableName: "T", getStripeKey: async () => "sk_test_abc", emailForUser: async id => `${id}@example.test`, fetchImpl, clock, env: {} });
  const secret = "whsec_release";
  const hooks = tickets.createTicketOrders({ db, commands, authenticate: async () => "", corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_test_abc", getWebhookSecret: async () => secret, emailForUser: async () => "", sendTicketEmail: async () => {}, renderQr: async () => Buffer.alloc(0), otherStripeEvents: p => orders.stripeEvent(p), clock, env: {} });
  const signed = payload => { const raw = JSON.stringify(payload), ts = Math.floor(clockMs / 1000); return { requestContext: { http: { method: "POST" } }, rawPath: "/marketplace/stripe/webhook", headers: { "stripe-signature": `t=${ts},v1=${crypto.createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex")}` }, body: raw }; };
  const call = (method, rawPath, user, body) => orders({ requestContext: { http: { method } }, rawPath, headers: { origin: "https://danzstak.com" }, user, body: body === undefined ? undefined : JSON.stringify(body) });
  let piCount = 0;
  async function paidAndShipped() {
    const { orderId } = JSON.parse((await call("POST", `/marketplace/bazaar/${product}/checkout`, buyer, { quantity: 1 })).body);
    const pi = `pi_test${String(++piCount).padStart(8, "0")}`;
    await hooks(signed({ type: "checkout.session.completed", data: { object: { metadata: { danzstak_order: orderId, danzstak_kind: "shop_order" }, payment_status: "paid", currency: "usd", amount_total: 2720, payment_intent: pi, collected_information: { shipping_details: { name: "Ana", address: { line1: "Via Roma 1", city: "Bologna", country: "IT" } } } } } }));
    const r = await call("POST", `/marketplace/sales/${orderId}/ship`, seller, { carrier: "UPS", tracking: "1Z999AA10123456784" });
    assert.equal(r.statusCode, 200, r.body);
    return { orderId, pi };
  }
  const status = id => db.get(shop.orderKey(id)).status.S;
  // The buyer says it arrived, then the 7-day minimum after payment passes.
  const arrived = async id => { await call("POST", `/marketplace/purchases/${id}/received`, buyer, {}); clockMs += 7 * 86400000; };
  const queued = () => [...db.rows.values()].filter(row => row.pk.S === "SHOP_RELEASE").map(row => row.orderId.S);
  const job = (env = {}, key = "sk_test_abc") => release.createShopRelease({ db, commands, tableName: "T", getStripeKey: async () => key, paused: async id => pausedSellers.has(id), fetchImpl, clock, env, refund: payload => orders.stripeEvent(payload) }).releaseDue({ deadline: Date.now() + 60000 });

  // A shipped order waits 21 days; the job pays nobody before then.
  const a = await paidAndShipped();
  assert.deepEqual(queued(), [a.orderId], "shipping queues the order for its release date");
  let counts = await job();
  assert.equal(counts.released, 0, "nothing is due on the day it ships");
  assert.equal(transfers, 0);

  // The buyer says it arrived: paid out once 7 days have passed since payment (the buyer's word can't cut the
  // fraud hold shorter than that), to the seller's own account, from the order's own charge.
  await call("POST", `/marketplace/purchases/${a.orderId}/received`, buyer, {});
  assert.deepEqual(queued(), [a.orderId], "It arrived moves the order's row, never adds a second");
  counts = await job();
  assert.equal(counts.released, 0, "the same day as payment: still held, even though the buyer said it arrived");
  clockMs += 6 * 86400000;
  assert.equal((await job()).released, 0, "day 6: still held");
  clockMs += 86400000;
  counts = await job();
  assert.equal(counts.released, 1, "day 7: paid out");
  assert.equal(status(a.orderId), "released");
  const transfer = stripeCalls.filter(c => c.url.endsWith("/v1/transfers")).at(-1);
  const sent = new URLSearchParams(transfer.options.body);
  assert.equal(sent.get("amount"), "2500", "the seller gets their full price plus shipping; the fee stays with DanzStak");
  assert.equal(sent.get("destination"), "acct_test12345678");
  assert.equal(sent.get("source_transaction"), "ch_test12345678", "paid from the order's own charge");
  assert.equal(sent.get("transfer_group"), `ORDER_${a.orderId}`);
  assert.equal(transfer.options.headers["Idempotency-Key"], `shop-release-${a.orderId}`, "Stripe never pays one order twice");
  assert.deepEqual(queued(), [], "a released order leaves the queue");
  counts = await job();
  assert.equal(transfers, 1, "a second run pays nothing more");

  // No word from the buyer: released 21 days after shipping.
  const b = await paidAndShipped();
  clockMs += 20 * 86400000;
  assert.equal((await job()).released, 0, "day 20: still held");
  clockMs += 2 * 86400000;
  assert.equal((await job()).released, 1, "day 22: paid out");
  assert.equal(status(b.orderId), "released");

  // A seller Stripe no longer reports as verified: the order waits and is tried again.
  const c = await paidAndShipped();
  await arrived(c.orderId);
  db.put({ pk: S(`SELLER#${seller}`), sk: S("PAYOUTS"), accountId: S("acct_test12345678"), status: S("action_required") });
  counts = await job();
  assert.equal(counts.waiting, 1);
  assert.equal(status(c.orderId), "received");
  assert.deepEqual(queued(), [c.orderId], "it stays in the queue");
  db.put({ pk: S(`SELLER#${seller}`), sk: S("PAYOUTS"), accountId: S("acct_test12345678"), status: S("active") });
  assert.equal((await job()).released, 1, "paid once the seller is verified again");

  // Live keys are refused until the owner approves.
  const d = await paidAndShipped();
  await arrived(d.orderId);
  const before = transfers;
  await job({}, "sk_live_abc");
  assert.equal(transfers, before, "a live key moves no money");
  assert.equal(status(d.orderId), "received");
  assert.equal((await job()).released, 1);

  // A dispute freezes the order: out of the queue, never paid. Won: back in the queue. Lost: closed for good.
  const dispute = (type, pi, extra = {}) => hooks(signed({ type, data: { object: { id: "dp_test12345678", payment_intent: pi, ...extra } } }));
  const e = await paidAndShipped();
  await dispute("charge.dispute.created", e.pi);
  assert.equal(status(e.orderId), "disputed");
  assert.deepEqual(queued(), [], "a disputed order leaves the queue");
  clockMs += 30 * 86400000;
  assert.equal((await job()).released, 0, "never paid while disputed");
  // Even a stale queue row for it (written before the dispute) pays nothing and is cleared.
  const stale = db.get(shop.orderKey(e.orderId)).releaseAfter.S;
  db.put({ ...shop.releaseKey(stale, e.orderId), orderId: S(e.orderId) });
  assert.equal((await job()).released, 0, "a stale row never pays a disputed order");
  assert.deepEqual(queued(), [], "and it is cleared");
  // A row whose date no longer matches the order (It arrived moved it) is cleared, never paid twice.
  db.put({ ...shop.releaseKey("2026-01-01T00:00:00.000Z", a.orderId), orderId: S(a.orderId) });
  const paid = transfers;
  await job();
  assert.equal(transfers, paid, "an old row for a paid order pays nothing");
  assert.equal((await call("POST", `/marketplace/purchases/${e.orderId}/received`, buyer, {})).statusCode, 409, "It arrived can't unfreeze it");
  await dispute("charge.dispute.closed", e.pi, { status: "won" });
  assert.equal(status(e.orderId), "shipped", "a won dispute puts it back where it was");
  assert.deepEqual(queued(), [e.orderId]);
  assert.equal((await job()).released, 1, "and it is paid (its date has passed)");
  const f = await paidAndShipped();
  await dispute("charge.dispute.created", f.pi);
  await dispute("charge.dispute.closed", f.pi, { status: "lost" });
  assert.equal(status(f.orderId), "dispute_lost");
  assert.deepEqual(queued(), []);
  await dispute("charge.dispute.created", "pi_unknown12345678");
  assert.equal(status(f.orderId), "dispute_lost", "a dispute on another payment touches nothing");
  // A dispute after payout is recorded for the owner (the bank takes it from DanzStak's balance).
  await dispute("charge.dispute.created", a.pi);
  assert.equal(status(a.orderId), "disputed");
  assert.equal(db.get(shop.orderKey(a.orderId)).statusBeforeDispute.S, "released");

  // A full refund closes the order: out of the queue, the seller is never paid, and nothing goes back on the shelf once shipped.
  const refunded = (pi, extra = {}) => hooks(signed({ type: "charge.refunded", data: { object: { id: "ch_test12345678", payment_intent: pi, refunded: true, livemode: false, ...extra } } }));
  const shelf = () => Number(db.get({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`) }).inventory.N), bazaar = () => Number(db.get({ pk: S("BAZAAR"), sk: S(`PRODUCT#${product}`) }).inventory.N);
  const g = await paidAndShipped();
  let stock = shelf();
  await refunded(g.pi, { refunded: false, amount_refunded: 100 });
  assert.equal(status(g.orderId), "shipped", "part of the money back leaves the order open");
  await refunded(g.pi, { livemode: true });
  assert.equal(status(g.orderId), "shipped", "a live refund never touches a test order");
  await refunded(g.pi);
  assert.equal(status(g.orderId), "refunded");
  assert.deepEqual(queued(), [], "a refunded order leaves the queue");
  assert.equal(shelf(), stock, "a shipped item isn't back on the shelf");
  assert.equal((await call("POST", `/marketplace/purchases/${g.orderId}/received`, buyer, {})).statusCode, 409, "It arrived can't pay the seller after a refund");
  assert.equal((await refunded(g.pi)).statusCode, 200, "the same event twice changes nothing");
  // Not shipped yet: the item goes back on sale, once, and can't be shipped any more.
  const h = JSON.parse((await call("POST", `/marketplace/bazaar/${product}/checkout`, buyer, { quantity: 1 })).body), hPi = "pi_test77777777";
  await hooks(signed({ type: "checkout.session.completed", data: { object: { metadata: { danzstak_order: h.orderId, danzstak_kind: "shop_order" }, payment_status: "paid", currency: "usd", amount_total: 2720, payment_intent: hPi } } }));
  assert.equal(status(h.orderId), "paid");
  stock = shelf(); const listed = bazaar();
  await refunded(hPi); await refunded(hPi);
  assert.deepEqual([status(h.orderId), shelf(), bazaar()], ["refunded", stock + 1, listed + 1]);
  assert.match((await call("POST", `/marketplace/sales/${h.orderId}/ship`, seller, { carrier: "UPS", tracking: "1Z999AA10123456784" })).body, /refunded/);
  // A paused seller (spec 49 part 2) is not paid while the pause lasts; the order waits in the queue.
  const j = await paidAndShipped();
  await arrived(j.orderId);
  pausedSellers.add(seller);
  const paidBefore = transfers;
  assert.equal((await job()).waiting, 1, "a paused seller's order waits");
  assert.equal(transfers, paidBefore, "and moves no money");
  assert.ok(queued().includes(j.orderId));
  pausedSellers.delete(seller);
  assert.equal((await job()).released, 1, "paid once the pause is lifted");
  // The event never arrived: the payout job sees the charge, pays nothing and closes the order. Part back or a dispute: not paid.
  for (const [charge, count, after, left] of [[{ refunded: true, amount_refunded: 2720 }, "refunded", "refunded", 0], [{ amount_refunded: 100 }, "refunded", "received", 0], [{ disputed: true }, "waiting", "received", 1]]) {
    const o = await paidAndShipped(); charges[o.pi] = charge;
    await arrived(o.orderId);
    const sent = transfers, result = await job();
    assert.equal(result[count], 1); assert.equal(transfers, sent, "no transfer for money given back or disputed");
    assert.equal(status(o.orderId), after); assert.equal(queued().length, left);
  }

  // Wiring: the hourly schedule runs it, between the eraser and press pickup.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /refund: payload => shopOrders\.stripeEvent\(payload\)/);
  assert.match(index, /payouts = await shopRelease\.releaseDue\(\{ deadline: start \+ 18000 \}\)/);
  assert.match(index, /createShopRelease\(\{[^\n]*paused: async userId => Boolean\(await accountRestriction\(userId\)\)/, "the live job reads the seller's pause");
  assert.ok(index.indexOf("accountEraser.eraseDue") < index.indexOf("shopRelease.releaseDue") && index.indexOf("shopRelease.releaseDue") < index.indexOf("pressPickup().run"));
  console.log("Shop payout checks passed: held until It arrived or 21 days after shipping, full price + shipping to the verified seller from the order's charge, once, Test Mode only; disputes freeze the order, a won one releases, a lost one closes.");
})().catch(error => { console.error(error); process.exit(1); });
