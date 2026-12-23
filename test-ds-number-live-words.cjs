"use strict";
// 22 Dec 2026: with payments live, the DS number card said "Test Mode. No real money is charged" and then took $4.18, and
// the buyer came back to the old review site. The status route never loaded the Stripe key, and no key was read as "test".
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const { createTourManagerBilling } = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {}
  class PutItemCommand extends Command {}
  class QueryCommand extends Command {}
  class TransactWriteItemsCommand extends Command {}
  class UpdateItemCommand extends Command {}
  const commands = { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand }, account = "acct_Example12345";
  const lambda = { SYNC_NETWORK_NUMBER_TEST_CHECKOUT_ENABLED: "true", SYNC_NETWORK_NUMBER_RETURN_BASE_URL: "https://review.danzstak.com", STRIPE_EXPECTED_ACCOUNT_ID: account, TOUR_MANAGER_LIVE_PAYMENTS: "true" };
  const keys = mode => ({ STRIPE_SECRET_KEY: `sk_${mode}_example`, STRIPE_TOUR_MANAGER_WEBHOOK_SECRET: "whsec_a", STRIPE_SYNC_NETWORK_WEBHOOK_SECRET: "whsec_b" });
  function setUp(env) {
    const forms = [];
    const service = createTourManagerBilling({
      db: { async send() { return {}; } }, commands, authenticate: async () => "user_12345678", tableName: "Tours", env, clock: () => 1793700000000,
      corsHeaders: origin => ({ "access-control-allow-origin": origin }),
      fetcher: async (url, options = {}) => {
        if (url.endsWith("/account")) return { ok: true, json: async () => ({ id: account }) };
        forms.push(new URLSearchParams(options.body)); const id = `cs_${env.STRIPE_SECRET_KEY.split("_")[1]}_x1`;
        return { ok: true, json: async () => ({ id, url: `https://checkout.stripe.com/c/pay/${id}` }) };
      }
    });
    const call = async (method, path, body = {}, origin = "https://danzstak.com") => { const r = await service({ requestContext: { http: { method } }, rawPath: path, headers: { origin }, body: JSON.stringify(body) }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
    return { call, forms };
  }
  const STATUS = "/sync-network-number/entitlement", BUY = "/sync-network-number/checkout";

  // The Lambda loads the Stripe key before it answers the status, so the card knows if payments are live.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /if \(method === "GET" && path === "\/sync-network-number\/entitlement"\) await ensureStripeSecrets\(\);/, "the status route loads the Stripe key");

  // No key could be read: the card must never promise that no real money is taken, and it sells nothing.
  const unknown = await setUp({ ...lambda }).call("GET", STATUS);
  assert.equal(unknown.testMode, false, "an unknown key is not test mode");
  assert.equal(unknown.checkoutAvailable, false, "an unknown key sells nothing");

  // Live: no test words, and the buyer comes back to danzstak.com whatever the old test setting says.
  const live = setUp({ ...lambda, ...keys("live") }), status = await live.call("GET", STATUS);
  assert.equal(status.testMode, false); assert.equal(status.checkoutAvailable, true);
  assert.equal((await live.call("POST", BUY)).status, 200);
  assert.equal(live.forms[0].get("success_url"), "https://danzstak.com/messages.html?sync-number=payment-success");
  assert.match(live.forms[0].get("cancel_url"), /^https:\/\/danzstak\.com\//);

  // The old review site still says "Test Mode" and "$3": it can't start a real payment for anything DanzStak sells.
  for (const path of [BUY, "/tour-manager/checkout", "/tour-manager/contact-unlock/checkout", "/tour-manager/ai-epk/checkout"]) {
    const refused = await live.call("POST", path, { quantity: 1, kind: "build", venueKey: "b".repeat(20) }, "https://review.danzstak.com");
    assert.equal(refused.status, 403, `${path}: no real payment from the review site`);
    assert.match(refused.error, /danzstak\.com/);
  }
  assert.equal(live.forms.length, 1, "Stripe was never asked");

  // Test mode is unchanged.
  const test = setUp({ ...lambda, ...keys("test") }), testStatus = await test.call("GET", STATUS);
  assert.equal(testStatus.testMode, true); assert.equal(testStatus.checkoutAvailable, true);
  assert.equal((await test.call("POST", BUY, {}, "https://review.danzstak.com")).status, 200);
  assert.match(test.forms[0].get("success_url"), /^https:\/\/review\.danzstak\.com\//);
  console.log("DS number live words: ok");
})().catch(error => { console.error(error); process.exit(1); });
