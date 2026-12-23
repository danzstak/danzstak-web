"use strict";
// Stripe may add VAT or sales tax to DanzStak's own products by the buyer's country. On 22 Dec 2026 a $3.65 booking email
// was offered at $4.34 (19% German VAT): the buyer must still get exactly what they bought, and a refund must still work.
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");

(async () => {
  const billing = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  const { buyerFees } = await import("./infrastructure/auth-api/fees.mjs");
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {}
  class PutItemCommand extends Command {}
  class QueryCommand extends Command {}
  class TransactWriteItemsCommand extends Command {}
  class UpdateItemCommand extends Command {}
  const commands = { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand };
  const userId = "user_12345678", now = 1793700000000, id = "cs_test_taxed", venueKey = "b".repeat(20);
  const PRODUCTS = {
    credits: { metadata: { product: "tour_manager_booking_email", quantity: "1", priceId: billing.TEST_TOUR_MANAGER_EMAIL_PRICE_ID }, price: "price_inline", productId: billing.TEST_TOUR_MANAGER_PRODUCT_ID, cents: billing.TOUR_MANAGER_EMAIL_UNIT_CENTS, item: { quantity: { N: "1" }, priceId: { S: billing.TEST_TOUR_MANAGER_EMAIL_PRICE_ID } } },
    contact: { metadata: { product: "booking_contact_unlock", venueKey, priceId: billing.TEST_BOOKING_CONTACT_PRICE_ID }, price: billing.TEST_BOOKING_CONTACT_PRICE_ID, productId: billing.TEST_BOOKING_CONTACT_PRODUCT_ID, cents: billing.BOOKING_CONTACT_UNIT_CENTS, item: { product: { S: "booking_contact_unlock" }, venueKey: { S: venueKey }, priceId: { S: billing.TEST_BOOKING_CONTACT_PRICE_ID } } },
    ai: { metadata: { product: "danzstak_ai_epk", kind: "profile" }, price: "price_inline", productId: "prod_ai", cents: 500, item: { product: { S: "danzstak_ai_epk" }, kind: { S: "profile" }, amountCents: { N: "630" } } }
  };

  async function run(name, { vat = 0.19, change = s => s, type = "checkout.session.completed", refundAmount } = {}) {
    const p = PRODUCTS[name], fee = buyerFees(p.cents), tax = c => Math.round(c * vat - 0.01);
    const line = (description, price, cents) => ({ description, quantity: 1, price, amount_subtotal: cents, amount_discount: 0, amount_tax: tax(cents), amount_total: cents + tax(cents) });
    const lines = [line("Product", { id: p.price, product: p.productId, currency: "usd", unit_amount: p.cents }, p.cents), line("DanzStak fee", { id: "price_fee", currency: "usd", unit_amount: fee }, fee)];
    const taxes = tax(p.cents) + tax(fee), session = change({ id, mode: "payment", status: "complete", payment_status: "paid", livemode: false, currency: "usd", client_reference_id: userId, metadata: { ...p.metadata, userId }, amount_subtotal: p.cents + fee, amount_total: p.cents + fee + taxes, total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: taxes }, line_items: { data: lines } });
    const writes = [], checkout = { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#CHECKOUT#${id}` }, sessionId: { S: id }, status: { S: type === "charge.refunded" ? "paid" : "pending" }, environment: { S: "test" }, ...p.item };
    const db = { async send(command) {
      if (command instanceof GetItemCommand) return command.input.Key.tourId.S === checkout.tourId.S ? { Item: checkout } : {};
      if (command instanceof QueryCommand) return { Items: [] };
      writes.push(...(command.input.TransactItems || [command.input])); return {};
    } };
    const fetcher = async url => ({ ok: true, json: async () => url.includes("payment_intent=") ? { data: [session] } : session });
    const env = { STRIPE_SECRET_KEY: "sk_test_example", STRIPE_TOUR_MANAGER_WEBHOOK_SECRET: "whsec_example" };
    const service = billing.createTourManagerBilling({ db, commands, authenticate: async () => userId, corsHeaders: () => ({}), tableName: "Tours", env, fetcher, clock: () => now });
    const total = refundAmount ?? session.amount_total, object = type === "charge.refunded" ? { id: "ch_taxed", payment_intent: "pi_taxed", currency: "usd", amount: total, amount_refunded: total } : { id };
    const payload = JSON.stringify({ id: "evt_taxed", type, livemode: false, data: { object } }), at = Math.floor(now / 1000);
    const signature = `t=${at},v1=${createHmac("sha256", env.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET).update(`${at}.${payload}`).digest("hex")}`;
    const result = await service({ requestContext: { http: { method: "POST" } }, rawPath: "/tour-manager/stripe/webhook", headers: { "stripe-signature": signature }, body: payload });
    return { status: result.statusCode, body: JSON.parse(result.body), writes, session };
  }

  const taxed = await run("credits");
  assert.equal(taxed.session.amount_total, 434, "the real checkout: $3.65 plus 19% VAT");
  assert.equal(taxed.status, 200); assert.equal(taxed.body.creditsIssued, 1, "a buyer who pays VAT gets the booking email");
  const paidRow = taxed.writes.find(w => w.Update?.ExpressionAttributeValues?.[":amount"]);
  assert.equal(paidRow.Update.ExpressionAttributeValues[":amount"].N, "434", "the purchase shows what the card paid");
  assert.equal((await run("contact")).body.contactUnlocked, true, "contact unlock with VAT");
  assert.equal((await run("ai")).body.aiEpkBuildGranted, true, "AI product with VAT");
  assert.equal((await run("credits", { vat: 0 })).body.creditsIssued, 1, "no tax still works");
  // Tax already inside the price: nothing was added on top.
  const inside = await run("credits", { vat: 0, change: s => ({ ...s, total_details: { ...s.total_details, amount_tax: 58 } }) });
  assert.equal(inside.body.creditsIssued, 1, "a price that already holds the tax");

  // Refund of a taxed purchase: the charge is the taxed total.
  const refund = await run("credits", { type: "charge.refunded" });
  assert.equal(refund.status, 200); assert.equal(refund.body.refunded, true, "a taxed purchase can be refunded");
  assert.equal((await run("credits", { type: "charge.refunded", refundAmount: 365 })).status, 409, "a charge that isn't the taxed total is refused");

  // Figures that don't add up are refused and nothing is written.
  for (const [label, change] of Object.entries({
    "more than price and tax": s => ({ ...s, amount_total: s.amount_total + 1 }),
    "less than price and tax": s => ({ ...s, amount_total: s.amount_total - 1 }),
    "tax without line tax": s => ({ ...s, line_items: { data: s.line_items.data.map(l => ({ ...l, amount_tax: 0 })) } }),
    "a cheaper product line": s => ({ ...s, line_items: { data: s.line_items.data.map((l, i) => i ? l : { ...l, price: { ...l.price, unit_amount: 100 }, amount_subtotal: 100, amount_total: 100 + l.amount_tax }) } }),
    "tax used to hide a lower price": s => ({ ...s, amount_total: 365, amount_subtotal: 296, total_details: { ...s.total_details, amount_tax: 69 } }),
    "negative tax": s => ({ ...s, total_details: { ...s.total_details, amount_tax: -69 } })
  })) { const bad = await run("credits", { change }); assert.equal(bad.status, 409, label); assert.equal(bad.writes.length, 0, `${label}: nothing written`); }
  console.log("stripe tax: ok");
})().catch(error => { console.error(error); process.exit(1); });
