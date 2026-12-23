"use strict";
// The main Stripe account sends every payment to all its webhooks, so the booking and DS number addresses also hear about
// Bazaar and ticket payments. Those belong to /marketplace/stripe/webhook: here they are answered 200 "ignored" with
// nothing written. A real mismatch on one of DanzStak's own products is still refused with 409.
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");

(async () => {
  const billing = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {}
  class PutItemCommand extends Command {}
  class QueryCommand extends Command {}
  class TransactWriteItemsCommand extends Command {}
  class UpdateItemCommand extends Command {}
  const commands = { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand };
  const now = 1793700000000, order = "9d0a31a2-8d27-467b-ad6a-709662bfdfc1", gig = "7547197a-42a5-4ca2-b73a-a65c688e861a";
  const PATHS = { "/tour-manager/stripe/webhook": "whsec_booking", "/sync-network-number/stripe/webhook": "whsec_dsnumber" };
  // What the ticket and shop checkouts really save (ticket-orders.mjs, shop-orders.mjs).
  const TICKET = { session: { danzstak_order: order, danzstak_kind: "event_tickets" }, charge: { danzstak_order: order, danzstak_event: gig } };
  const SHOP = { session: { danzstak_order: order, danzstak_kind: "shop_order" }, charge: { danzstak_order: order, danzstak_kind: "shop_order" } };

  async function send({ path, type, session, charge = {}, live = false, eventLive = live, sessions, secret = PATHS[path], object: extra = {} }) {
    const mode = live ? "live" : "test", writes = [];
    const db = { async send(command) {
      if (command instanceof GetItemCommand) return {};
      if (command instanceof QueryCommand) return { Items: [] };
      writes.push(command); return {};
    } };
    const stored = { id: `cs_${mode}_order`, mode: "payment", status: "complete", payment_status: "paid", livemode: live, currency: "usd", amount_total: 206, client_reference_id: order, metadata: session, line_items: { data: [{ quantity: 1, price: { unit_amount: 100, currency: "usd" } }] } };
    const fetcher = async url => {
      if (url.includes("/checkout/sessions?payment_intent=")) return { ok: true, json: async () => ({ data: sessions || [stored] }) };
      if (url.includes(`/checkout/sessions/${stored.id}`)) return { ok: true, json: async () => stored };
      throw new Error(`Unexpected Stripe request: ${url}`);
    };
    const env = { STRIPE_SECRET_KEY: live ? "sk_live_example" : "sk_test_example", ...(live ? { TOUR_MANAGER_LIVE_PAYMENTS: "true" } : {}), STRIPE_TOUR_MANAGER_WEBHOOK_SECRET: PATHS["/tour-manager/stripe/webhook"], STRIPE_SYNC_NETWORK_WEBHOOK_SECRET: PATHS["/sync-network-number/stripe/webhook"] };
    const service = billing.createTourManagerBilling({ db, commands, authenticate: async () => "user_12345678", corsHeaders: () => ({}), tableName: "Tours", env, fetcher, clock: () => now });
    const object = type === "charge.refunded"
      ? { id: "ch_order", payment_intent: "pi_order", currency: "usd", amount: 206, amount_refunded: 206, refunded: true, metadata: charge, ...extra }
      : { id: stored.id, metadata: session, ...extra };
    const payload = JSON.stringify({ id: "evt_order", type, livemode: eventLive, data: { object } }), at = Math.floor(now / 1000);
    const signature = `t=${at},v1=${createHmac("sha256", secret).update(`${at}.${payload}`).digest("hex")}`;
    const result = await service({ requestContext: { http: { method: "POST" } }, rawPath: path, headers: { "stripe-signature": signature }, body: payload });
    return { status: result.statusCode, body: JSON.parse(result.body), writes: writes.length };
  }
  const ignored = (result, label) => assert.deepEqual(result, { status: 200, body: { received: true, ignored: true }, writes: 0 }, label);
  const refused = (result, status, label) => { assert.equal(result.status, status, label); assert.equal(result.writes, 0, `${label}: nothing written`); };

  for (const path of Object.keys(PATHS)) {
    for (const live of [false, true]) for (const [name, kind] of Object.entries({ ticket: TICKET, shop: SHOP })) {
      const label = `${path} ${live ? "live" : "test"} ${name}`;
      for (const type of ["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired"]) ignored(await send({ path, type, live, session: kind.session }), `${label} ${type}`);
      ignored(await send({ path, type: "charge.refunded", live, ...kind }), `${label} refund`);
      ignored(await send({ path, type: "charge.refunded", live, session: kind.session }), `${label} refund known by its checkout only`);
      ignored(await send({ path, type: "charge.refunded", live, charge: kind.charge, sessions: [] }), `${label} refund known by its charge only`);
      // The signature and the test/live check still come first.
      refused(await send({ path, type: "charge.refunded", live, ...kind, secret: "whsec_wrong" }), 400, `${label} wrong signature`);
      refused(await send({ path, type: "checkout.session.completed", live, eventLive: !live, session: kind.session }), 400, `${label} wrong mode`);
    }
    // Real mismatches stay refused.
    const own = { product: "tour_manager_booking_email", userId: "user_12345678", quantity: "1" };
    for (const [label, metadata] of Object.entries({
      "a booking email checkout that doesn't match": own,
      "a DS number checkout that doesn't match": { product: "danzstak_sync_network_number", userId: "user_12345678" },
      "an own product that also carries shop marks": { ...own, ...SHOP.session },
      "an unknown payment": {},
      "an unknown kind": { danzstak_order: order, danzstak_kind: "something_else" },
      "a kind without an order": { danzstak_kind: "shop_order" }
    })) {
      refused(await send({ path, type: "checkout.session.completed", session: metadata }), 409, `${path} ${label}`);
      refused(await send({ path, type: "charge.refunded", session: metadata }), 409, `${path} refund of ${label}`);
    }
    refused(await send({ path, type: "charge.refunded", session: own, charge: TICKET.charge }), 409, `${path} the checkout decides, not the charge`);
    refused(await send({ path, type: "charge.refunded", sessions: [] }), 409, `${path} refund of nothing known`);
  }
  console.log("stripe marketplace events: ok");
})().catch(error => { console.error(error); process.exit(1); });
