// $5 of DanzStak credit from a card (card-credit.mjs; owner 2026-12-10: "$5 store credit", "Anyone on the list",
// "no refunds on the $5"): claim once per card and once per account, hold at checkout through a one-time Stripe coupon,
// a $0 checkout still unlocks only from Stripe's signed webhook, an abandoned checkout gives the hold back, and a
// purchase paid with credit is never refunded as credit or cash.
const assert = require("node:assert/strict");
const { createHash, createHmac } = require("node:crypto");
const fs = require("node:fs");

const clone = value => value === undefined ? undefined : structuredClone(value);
const keyOf = key => `${key.userId.S}|${key.tourId.S}`;
const table = new Map();
const name = (field, names = {}) => field.startsWith("#") ? names[field] : field;
const num = value => Number(value?.N);
function term(item, raw, names, values) {
  const text = raw.trim();
  const fn = /^(attribute_exists|attribute_not_exists)\(([#\w]+)\)$/.exec(text);
  if (fn) { const present = item?.[name(fn[2], names)] !== undefined; return fn[1] === "attribute_exists" ? present : !present; }
  const cmp = /^([#\w]+)\s*(>=|<=|<>|=|>|<)\s*(:\w+)$/.exec(text);
  if (!cmp) throw new Error(`Unsupported condition ${text}`);
  const left = item?.[name(cmp[1], names)], right = values[cmp[3]];
  if (left === undefined) return cmp[2] === "<>";
  const a = left.N !== undefined ? Number(left.N) : left.S, b = right.N !== undefined ? Number(right.N) : right.S;
  return { ">=": a >= b, "<=": a <= b, "<>": a !== b, "=": a === b, ">": a > b, "<": a < b }[cmp[2]];
}
const trimParens = text => { let t = text.trim(); if (t.startsWith("(")) t = t.slice(1); const open = (t.match(/\(/g) || []).length, close = (t.match(/\)/g) || []).length; return close > open ? t.slice(0, -1) : t; };
const condition = (item, expression, names, values) => !expression || expression.split(/\s+AND\s+/).every(part => part.split(/\s+OR\s+/).some(one => term(item, trimParens(one), names, values)));
function update(item, expression, names = {}, values = {}) {
  for (const [, verb, body] of expression.matchAll(/\b(SET|ADD|REMOVE)\s+(.*?)(?=\s+\b(?:SET|ADD|REMOVE)\b|$)/g)) {
    for (const raw of body.split(",").map(part => part.trim()).filter(Boolean)) {
      if (verb === "REMOVE") { delete item[name(raw, names)]; continue; }
      if (verb === "ADD") { const [field, value] = raw.split(/\s+/), key = name(field, names); item[key] = { N: String(Number(item[key]?.N || 0) + num(values[value])) }; continue; }
      const [field, expr] = raw.split(/\s*=\s*/); item[name(field, names)] = clone(values[expr]);
    }
  }
}
const failed = kind => Object.assign(new Error(kind), { name: kind });
function step(operation) {
  const [kind, input] = Object.entries(operation)[0], key = keyOf(input.Key || input.Item), current = table.get(key);
  return { ok: condition(current, input.ConditionExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues || {}), apply() {
    if (kind === "Put") table.set(key, clone(input.Item));
    else { const next = clone(current) || clone(input.Key); update(next, input.UpdateExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues); table.set(key, next); }
  } };
}
class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class PutItemCommand extends Command {}
class QueryCommand extends Command {}
class TransactWriteItemsCommand extends Command {}
class UpdateItemCommand extends Command {}
const commands = { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand };
const db = { async send(command) {
  const input = command.input;
  if (command instanceof GetItemCommand) return { Item: clone(table.get(keyOf(input.Key))) };
  if (command instanceof PutItemCommand || command instanceof UpdateItemCommand) {
    const one = step(command instanceof PutItemCommand ? { Put: input } : { Update: input });
    if (!one.ok) throw failed("ConditionalCheckFailedException");
    one.apply(); return {};
  }
  if (command instanceof TransactWriteItemsCommand) {
    const steps = input.TransactItems.map(step);
    if (steps.some(one => !one.ok)) throw Object.assign(failed("TransactionCanceledException"), { CancellationReasons: steps.map(one => ({ Code: one.ok ? "None" : "ConditionalCheckFailed" })) });
    steps.forEach(one => one.apply()); return {};
  }
  if (command instanceof QueryCommand) {
    const values = input.ExpressionAttributeValues, owner = values[":u"]?.S || values[":userId"]?.S, prefix = values[":p"]?.S || values[":prefix"]?.S || "";
    return { Items: [...table.values()].filter(item => item.userId.S === owner && item.tourId.S.startsWith(prefix)).filter(item => condition(item, input.FilterExpression, input.ExpressionAttributeNames, values)).map(clone) };
  }
  throw new Error(`Unexpected ${command.constructor.name}`);
} };

(async () => {
  const { createCardCredit, CARD_CREDIT_CENTS, CARD_CREDIT_ENDS } = await import("./infrastructure/auth-api/card-credit.mjs");
  const { createTourManagerBilling, TEST_BOOKING_CONTACT_PRICE_ID, TEST_BOOKING_CONTACT_PRODUCT_ID, BOOKING_CONTACT_UNIT_CENTS } = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  const { buyerFees } = await import("./infrastructure/auth-api/fees.mjs");
  assert.equal(CARD_CREDIT_CENTS, 500);
  assert.equal(CARD_CREDIT_ENDS, "2027-02-01T08:00:00.000Z");

  let now = Date.parse("2026-12-13T19:00:00Z");
  const hash = value => createHash("sha256").update(value).digest("hex");
  const credit = createCardCredit({ db, commands, tableName: "Tours", hash, clock: () => now });
  const tokenA = "a".repeat(32), tokenB = "b".repeat(32), userA = "user_aaaaaaaa", userB = "user_bbbbbbbb", userC = "user_cccccccc";
  for (const token of [tokenA, tokenB]) table.set(`mail-contact|${token}`, { userId: { S: "mail-contact" }, tourId: { S: token } });

  // Claiming: a real card, once per card, once per account.
  assert.deepEqual(await credit.claim(userA, "f".repeat(32)), { error: "unknown" }, "a token the mailer never registered holds nothing");
  assert.deepEqual(await credit.claim(userA, "not-a-token"), { error: "unknown" });
  assert.equal((await credit.claim(userA, tokenA)).claimed, true);
  assert.equal((await credit.balance(userA)).cents, 500);
  assert.equal((await credit.claim(userA, tokenA)).again, true, "tapping the same card twice doesn't add twice");
  assert.equal((await credit.balance(userA)).cents, 500);
  assert.deepEqual(await credit.claim(userB, tokenA), { error: "used" }, "a forwarded card is claimed once");
  assert.deepEqual(await credit.claim(userA, tokenB), { error: "already" }, "an account can't stack cards");
  assert.equal((await credit.balance(userA)).cents, 500);
  assert.equal((await credit.claim(userB, tokenB)).claimed, true);
  assert.ok(![...table.keys()].some(key => key.includes(tokenA) && key.startsWith("card-claim")), "the claims list keeps only a hash of the card");
  assert.deepEqual(await credit.totals(), { claims: 2, claimedCents: 1000, spentCents: 0, purchases: 0, endsAt: CARD_CREDIT_ENDS });

  // Holding: never more than the balance or the price.
  assert.equal(await credit.hold(userC, 300), 0, "no credit, nothing held");
  assert.equal(await credit.hold(userB, 180), 180);
  assert.equal((await credit.balance(userB)).cents, 320);
  await credit.unhold(userB, 180);
  assert.equal((await credit.balance(userB)).cents, 500);

  // Checkout through the billing: a $1.80 contact unlock that the credit pays in full.
  const venueKey = "a".repeat(20), total = BOOKING_CONTACT_UNIT_CENTS + buyerFees(BOOKING_CONTACT_UNIT_CENTS);
  assert.equal(total, 180);
  table.set(`${userA}|booking-workspace-v1`, { userId: { S: userA }, tourId: { S: "booking-workspace-v1" }, plan: { S: JSON.stringify({ venues: [{ venueKey, name: "Test Club", emails: ["booking@example.com"] }] }) } });
  const env = { STRIPE_SECRET_KEY: "sk_test_example", STRIPE_TOUR_MANAGER_WEBHOOK_SECRET: "whsec_example" };
  let sessionForm, sessionHeaders, couponForm, sessionFails = false, sessionNo = 0, shape = {};
  const session = () => ({ id: `cs_test_credit${sessionNo}`, mode: "payment", livemode: false, client_reference_id: userA, currency: "usd", status: "complete", metadata: { product: "booking_contact_unlock", userId: userA, priceId: TEST_BOOKING_CONTACT_PRICE_ID, venueKey }, payment_status: "no_payment_required", amount_total: 0, total_details: { amount_discount: 180 }, discounts: [{ coupon: "coupon_card1" }], line_items: { data: [
    { price: { id: TEST_BOOKING_CONTACT_PRICE_ID, product: TEST_BOOKING_CONTACT_PRODUCT_ID, currency: "usd", unit_amount: 75 }, quantity: 1, amount_total: 0, amount_discount: 75 },
    { description: "DanzStak fee", price: { currency: "usd", unit_amount: 105 }, quantity: 1, amount_total: 0, amount_discount: 105 }
  ] }, ...shape });
  const fetcher = async (url, options = {}) => {
    const reply = data => ({ ok: true, json: async () => data });
    if (url.endsWith("/coupons")) { couponForm = new URLSearchParams(options.body); return reply({ id: "coupon_card1" }); }
    if (url.endsWith("/checkout/sessions")) {
      if (sessionFails) return { ok: false, status: 500, json: async () => ({ error: { type: "api_error" } }) };
      sessionNo += 1; sessionForm = new URLSearchParams(options.body); sessionHeaders = options.headers;
      return reply({ id: `cs_test_credit${sessionNo}`, url: `https://checkout.stripe.com/c/pay/credit${sessionNo}` });
    }
    if (url.includes("/checkout/sessions/cs_test_credit")) return reply(session());
    throw new Error(`Unexpected Stripe request: ${url}`);
  };
  const service = createTourManagerBilling({ db, commands, authenticate: async () => userA, corsHeaders: origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {}, tableName: "Tours", env, fetcher, clock: () => now, cardCredit: credit });
  const event = (method, path, body = "", headers = { origin: "https://danzstak.com" }) => ({ requestContext: { http: { method } }, rawPath: path, headers, body });
  const webhook = async type => {
    const payload = JSON.stringify({ id: `evt_${type.replace(/\W/g, "")}${sessionNo}${Math.round(now / 1000)}`, type, livemode: false, data: { object: { id: `cs_test_credit${sessionNo}` } } }), t = Math.floor(now / 1000);
    return service(event("POST", "/tour-manager/stripe/webhook", payload, { "stripe-signature": `t=${t},v1=${createHmac("sha256", env.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET).update(`${t}.${payload}`).digest("hex")}` }));
  };

  // Stripe can't take the checkout: the hold goes straight back.
  sessionFails = true;
  assert.equal((await service(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKey })))).statusCode, 503);
  assert.equal((await credit.balance(userA)).cents, 500, "a checkout Stripe refused holds nothing");
  sessionFails = false;

  const start = await service(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKey })));
  assert.equal(start.statusCode, 200);
  assert.equal(JSON.parse(start.body).creditCents, 180);
  assert.equal(JSON.parse(start.body).payCents, 0);
  assert.equal(couponForm.get("amount_off"), "180");
  assert.equal(couponForm.get("max_redemptions"), "1");
  assert.equal(couponForm.get("duration"), "once");
  assert.equal(sessionForm.get("discounts[0][coupon]"), "coupon_card1");
  assert.equal(Number(sessionForm.get("expires_at")), Math.floor(now / 1000) + 1800);
  assert.equal(sessionHeaders["stripe-version"], "2024-06-20", "a $0 checkout needs a no-cost-order API version");
  assert.equal(sessionForm.has("allow_promotion_codes"), false);
  assert.equal((await credit.balance(userA)).cents, 320);

  // A discount DanzStak didn't make never unlocks anything.
  shape = { total_details: { amount_discount: 179 } };
  assert.equal((await webhook("checkout.session.completed")).statusCode, 409);
  shape = { discounts: [{ coupon: "someone_elses" }] };
  assert.equal((await webhook("checkout.session.completed")).statusCode, 409);
  shape = {};

  const paid = await webhook("checkout.session.completed");
  assert.equal(paid.statusCode, 200, paid.body);
  assert.equal(JSON.parse(paid.body).contactUnlocked, true, "a $0 checkout paid with credit unlocks from Stripe's webhook");
  const done = table.get(`${userA}|TOUR_MANAGER#CHECKOUT#cs_test_credit1`);
  assert.ok(done.creditSpentAt?.S);
  assert.equal((await credit.balance(userA)).cents, 320);
  assert.equal(num(table.get(`${userA}|PROMO#CREDIT`).spentCents), 180);
  assert.equal(num(table.get(`${userA}|PROMO#CREDIT`).heldCents), 0);
  assert.equal((await credit.totals()).spentCents, 180);

  // No refunds on the $5 (owner 2026-12-10): an expired event after payment gives nothing back.
  assert.equal(await credit.releaseFor(userA, { userId: { S: userA }, tourId: { S: "TOUR_MANAGER#CHECKOUT#cs_test_credit1" } }), false);
  assert.equal((await credit.balance(userA)).cents, 320);

  // An abandoned checkout: Stripe's "expired" gives the hold back once.
  table.set(`${userA}|TOUR_MANAGER#CONTACT_UNLOCK#${venueKey}`, undefined); table.delete(`${userA}|TOUR_MANAGER#CONTACT_UNLOCK#${venueKey}`);
  const second = await service(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKey })));
  assert.equal(JSON.parse(second.body).creditCents, 180);
  assert.equal((await credit.balance(userA)).cents, 140);
  shape = { status: "expired", payment_status: "unpaid" };
  assert.equal((await webhook("checkout.session.expired")).statusCode, 200);
  assert.equal((await credit.balance(userA)).cents, 320);
  now += 1000;
  assert.equal((await webhook("checkout.session.expired")).statusCode, 200);
  assert.equal((await credit.balance(userA)).cents, 320, "the hold comes back once");
  shape = {};

  // Stripe's "expired" never arrives: the hold comes back 40 minutes later when the balance is read.
  const third = await service(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKey })));
  assert.equal(JSON.parse(third.body).creditCents, 180);
  assert.equal((await credit.balance(userA)).cents, 140);
  now += 20 * 60 * 1000;
  assert.equal((await credit.balance(userA)).cents, 140, "a checkout still open keeps its hold");
  now += 25 * 60 * 1000;
  assert.equal((await credit.balance(userA)).cents, 320);

  // Not for sellers' money: the ticket and Bazaar checkouts never hold card credit.
  for (const file of ["ticket-orders.mjs", "marketplace.mjs"]) {
    const source = fs.readFileSync(`infrastructure/auth-api/${file}`, "utf8");
    assert.ok(!/cardCredit|card-credit/.test(source), `${file} must not spend card credit`);
  }
  const billing = fs.readFileSync("infrastructure/auth-api/tour-manager-billing.mjs", "utf8");
  assert.ok(/This was paid with DanzStak credit, which can't be refunded\./.test(billing), "a credit-only purchase is never refunded");
  assert.ok(!/cardCredit\.(?:unhold|releaseFor)[^\n]*refund/i.test(billing), "a refund never gives credit back");
  const syncCheckout = billing.slice(billing.indexOf("async function syncNetworkCheckout"), billing.indexOf("async function aiEpkCheckout"));
  assert.ok(!syncCheckout.includes("applyCardCredit"), "the DS number is not paid with card credit");

  // After 31 Jan 2027 nothing can be claimed or spent.
  now = Date.parse(CARD_CREDIT_ENDS);
  assert.equal((await credit.balance(userA)).cents, 0);
  assert.equal(await credit.hold(userA, 180), 0);
  table.set(`mail-contact|${"c".repeat(32)}`, { userId: { S: "mail-contact" }, tourId: { S: "c".repeat(32) } });
  assert.deepEqual(await credit.claim(userC, "c".repeat(32)), { error: "ended" });

  // The route is deployed and smoke-checked.
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"GET /card-credit", "POST /card-credit/claim"'));
  assert.ok(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8").includes('["Card credit", "/card-credit"]'));
  console.log("Card credit checks passed: claim once per card and per account, hold and coupon at checkout, a $0 checkout unlocks from the signed webhook, forged discounts refused, abandoned checkouts give the hold back once, no refunds on the credit, sellers' checkouts untouched, ends 31 Jan 2027.");
})().catch(error => { console.error(error); process.exit(1); });
