const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");

(async () => {
  const { buyerFees } = await import("./infrastructure/auth-api/fees.mjs");
  const { createTourManagerBilling, TEST_BOOKING_CONTACT_PRICE_ID: BOOKING_CONTACT_PRICE_ID, TEST_BOOKING_CONTACT_PRODUCT_ID: BOOKING_CONTACT_PRODUCT_ID, BOOKING_CONTACT_UNIT_CENTS } = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {}
  class PutItemCommand extends Command {}
  class QueryCommand extends Command {}
  class TransactWriteItemsCommand extends Command {}
  class UpdateItemCommand extends Command {}
  const commands = { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand };
  const records = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  const userId = "user_12345678", venueKey = "a".repeat(20);
  records.set(`${userId}|booking-workspace-v1`, { userId: { S: userId }, tourId: { S: "booking-workspace-v1" }, plan: { S: JSON.stringify({ venues: [{ venueKey, name: "Test Club", emails: ["booking@example.com"], phones: ["+1 555 555 0100"] }] }) } });
  const db = { async send(command) {
    if (command instanceof GetItemCommand) return { Item: records.get(keyOf(command.input.Key)) };
    if (command instanceof PutItemCommand) {
      const key = keyOf(command.input.Item);
      if (command.input.ConditionExpression && records.has(key)) throw Object.assign(new Error("exists"), { name: "ConditionalCheckFailedException" });
      records.set(key, structuredClone(command.input.Item)); return {};
    }
    if (command instanceof QueryCommand) {
      const prefix = command.input.ExpressionAttributeValues[":prefix"]?.S || command.input.ExpressionAttributeValues[":ledger"]?.S || "";
      return { Items: [...records.values()].filter(item => item.userId?.S === userId && item.tourId?.S.startsWith(prefix)) };
    }
    if (command instanceof TransactWriteItemsCommand) {
      const items = command.input.TransactItems;
      const first = items[0].Put, firstKey = keyOf(first.Item);
      if (records.has(firstKey)) throw Object.assign(new Error("duplicate"), { name: "TransactionCanceledException" });
      const checkoutUpdate = items[1].Update, checkout = records.get(keyOf(checkoutUpdate.Key));
      if (!checkout || checkout.status?.S === "paid") throw Object.assign(new Error("checkout state"), { name: "TransactionCanceledException" });
      records.set(firstKey, structuredClone(first.Item));
      checkout.status = { S: "paid" };
      for (const item of items.slice(2)) {
        if (item.Put && !item.Put.ExpressionAttributeValues && records.has(keyOf(item.Put.Item))) throw Object.assign(new Error("exists"), { name: "TransactionCanceledException" });
        if (item.Put?.ExpressionAttributeValues && records.get(keyOf(item.Put.Item))?.status?.S === "active") throw Object.assign(new Error("already active"), { name: "TransactionCanceledException" });
        if (item.Put) records.set(keyOf(item.Put.Item), structuredClone(item.Put.Item));
        if (item.Update) records.get(keyOf(item.Update.Key)).status = { S: "refunded" };
      }
      return {};
    }
    throw new Error(`Unexpected command ${command.constructor.name}`);
  }};
  const now = 1793700000000, env = { STRIPE_SECRET_KEY: "sk_test_example", STRIPE_TOUR_MANAGER_WEBHOOK_SECRET: "whsec_example" };
  let createdForm, amount = BOOKING_CONTACT_UNIT_CENTS;
  const stripeSession = () => ({ id: "cs_test_contact123", mode: "payment", payment_status: "paid", status: "complete", livemode: false, client_reference_id: userId, currency: "usd", amount_total: amount + buyerFees(amount), metadata: { product: "booking_contact_unlock", userId, priceId: BOOKING_CONTACT_PRICE_ID, venueKey }, line_items: { data: [{ quantity: 1, price: { id: BOOKING_CONTACT_PRICE_ID, product: BOOKING_CONTACT_PRODUCT_ID, currency: "usd", unit_amount: amount } }, { description: "DanzStak fee", quantity: 1, amount_total: buyerFees(amount), price: { id: "price_inline_fee", currency: "usd", unit_amount: buyerFees(amount) } }] } });
  const fetcher = async (url, options = {}) => {
    if (url.endsWith("/checkout/sessions")) { createdForm = new URLSearchParams(options.body); return { ok: true, json: async () => ({ id: "cs_test_contact123", url: "https://checkout.stripe.com/c/pay/contact123" }) }; }
    if (url.includes("/checkout/sessions/cs_test_contact123")) return { ok: true, json: async () => stripeSession() };
    throw new Error(`Unexpected Stripe request: ${url}`);
  };
  const corsHeaders = origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {};
  const service = createTourManagerBilling({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", env, fetcher, clock: () => now });
  const event = (method, path, body = "", headers = { origin: "https://danzstak.com" }) => ({ requestContext: { http: { method } }, rawPath: path, headers, body });

  const checkout = await service(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKey })));
  assert.equal(checkout.statusCode, 200);
  assert.equal(createdForm.get("line_items[0][price]"), BOOKING_CONTACT_PRICE_ID);
  assert.equal(createdForm.get("line_items[0][quantity]"), "1");
  assert.equal(createdForm.get("metadata[venueKey]"), venueKey);
  assert.match(createdForm.get("success_url"), /contact=success/);
  assert.equal((await service(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKey }), { origin: "https://evil.example" }))).statusCode, 403);

  const stripeEvent = { id: "evt_contact123", type: "checkout.session.completed", livemode: false, data: { object: { id: "cs_test_contact123" } } };
  const payload = JSON.stringify(stripeEvent), timestamp = Math.floor(now / 1000), signature = body => `t=${timestamp},v1=${createHmac("sha256", env.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest("hex")}`;
  amount = 74;
  assert.equal((await service(event("POST", "/tour-manager/stripe/webhook", payload, { "stripe-signature": signature(payload) }))).statusCode, 409, "tampered price must not grant access");
  amount = BOOKING_CONTACT_UNIT_CENTS;
  const paid = await service(event("POST", "/tour-manager/stripe/webhook", payload, { "stripe-signature": signature(payload) }));
  assert.equal(paid.statusCode, 200);
  assert.equal(JSON.parse(paid.body).contactUnlocked, true);
  assert.equal(records.get(`${userId}|TOUR_MANAGER#CONTACT_UNLOCK#${venueKey}`).status.S, "active");
  const duplicate = await service(event("POST", "/tour-manager/stripe/webhook", payload, { "stripe-signature": signature(payload) }));
  assert.equal(JSON.parse(duplicate.body).duplicate, true);
  const unlocks = await service(event("GET", "/tour-manager/contact-unlocks"));
  assert.deepEqual(JSON.parse(unlocks.body).venueKeys, [venueKey]);
  const repeat = await service(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKey })));
  assert.equal(JSON.parse(repeat.body).unlocked, true, "an active entitlement must not start another charge");

  // Owner 2026-12-23: several venues in one order, the fee once ("The fee is per order"): 10 clubs are $8.95.
  const { MAX_CONTACTS_PER_CHECKOUT } = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  const keys = Array.from({ length: 22 }, (_, i) => i.toString(16).padStart(20, "b")), ten = keys.slice(0, 10);
  records.set(`${userId}|booking-workspace-v1`, { userId: { S: userId }, tourId: { S: "booking-workspace-v1" }, plan: { S: JSON.stringify({ venues: [venueKey, ...keys].map(key => ({ venueKey: key, name: `Club ${key.slice(-2)}`, emails: ["booking@example.com"] })) }) } });
  let quantity = 10, metaKeys = ten;
  const groupSession = () => { const subtotal = quantity * BOOKING_CONTACT_UNIT_CENTS, fee = buyerFees(subtotal); return { ...stripeSession(), id: "cs_test_group1", amount_total: subtotal + fee, metadata: { ...stripeSession().metadata, venueKey: metaKeys[0], venueKeys: metaKeys.join(",") }, line_items: { data: [{ quantity, price: { id: BOOKING_CONTACT_PRICE_ID, product: BOOKING_CONTACT_PRODUCT_ID, currency: "usd", unit_amount: BOOKING_CONTACT_UNIT_CENTS } }, { description: "DanzStak fee", quantity: 1, amount_total: fee, price: { id: "price_inline_fee", currency: "usd", unit_amount: fee } }] } }; };
  const told = [];
  const groups = createTourManagerBilling({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", env, clock: () => now, notifyPurchase: async notice => { told.push(notice); }, fetcher: async (url, options = {}) => {
    if (url.endsWith("/checkout/sessions")) { createdForm = new URLSearchParams(options.body); return { ok: true, json: async () => ({ id: "cs_test_group1", url: "https://checkout.stripe.com/c/pay/group1" }) }; }
    return { ok: true, json: async () => groupSession() };
  } });
  const buy = venueKeys => groups(event("POST", "/tour-manager/contact-unlock/checkout", JSON.stringify({ venueKeys })));
  assert.equal(MAX_CONTACTS_PER_CHECKOUT, 20);
  assert.equal((await buy(keys.slice(0, 21))).statusCode, 400, "at most 20 in one order");
  assert.equal((await buy([])).statusCode, 400);
  assert.equal((await buy([...ten.slice(0, 2), "not-a-key"])).statusCode, 400);
  assert.equal((await buy([ten[0], "c".repeat(20)])).statusCode, 409, "a club that isn't saved is never charged");
  const group = JSON.parse((await buy([venueKey, ...ten, ten[0]])).body);
  assert.deepEqual([group.quantity, group.feeCents, group.totalCents], [10, 145, 895], "10 clubs: $7.50 + one fee; the one already open and the repeat are not charged");
  assert.equal(createdForm.get("line_items[0][quantity]"), "10");
  assert.equal(createdForm.get("line_items[1][quantity]"), "1", "one fee line for the order");
  assert.equal(createdForm.get("line_items[1][price_data][unit_amount]"), "145");
  assert.ok(createdForm.get("metadata[venueKeys]").length <= 500 && keys.slice(0, 20).join(",").length <= 500, "Stripe keeps at most 500 characters");
  const send = (id, type = "checkout.session.completed", object = { id: "cs_test_group1" }) => { const body = JSON.stringify({ id, type, livemode: false, data: { object } }); return groups(event("POST", "/tour-manager/stripe/webhook", body, { "stripe-signature": signature(body) })); };
  const status = key => records.get(`${userId}|TOUR_MANAGER#CONTACT_UNLOCK#${key}`)?.status?.S;
  quantity = 1; assert.equal((await send("evt_groupshort")).statusCode, 409, "ten clubs for the price of one open nothing");
  quantity = 10; metaKeys = [...ten.slice(0, 9), keys[15]]; assert.equal((await send("evt_groupswap")).statusCode, 409, "a club that wasn't in the order opens nothing");
  assert.equal(status(ten[0]), undefined);
  metaKeys = ten;
  // One of them was unlocked by another order while this one was being paid, and one had been refunded before.
  records.set(`${userId}|TOUR_MANAGER#CONTACT_UNLOCK#${ten[3]}`, { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#CONTACT_UNLOCK#${ten[3]}` }, venueKey: { S: ten[3] }, status: { S: "active" }, paymentReference: { S: "cs_test_other" } });
  records.set(`${userId}|TOUR_MANAGER#CONTACT_UNLOCK#${ten[4]}`, { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#CONTACT_UNLOCK#${ten[4]}` }, venueKey: { S: ten[4] }, status: { S: "refunded" }, paymentReference: { S: "cs_test_older" } });
  assert.equal(JSON.parse((await send("evt_grouppaid")).body).contactUnlocked, true);
  assert.ok(ten.every(key => status(key) === "active"), "every club in the order opens");
  assert.equal(status(keys[10]), undefined, "no other club does");
  assert.deepEqual(told.map(notice => [notice.product, notice.quantity]), [["bookingContact", 10]]);
  assert.equal(JSON.parse((await send("evt_grouppaid")).body).duplicate, true);
  assert.equal(JSON.parse((await buy(ten)).body).unlocked, true, "nothing left to charge");
  // The page's own numbers are the server's.
  const sheet = require("node:fs").readFileSync("assets/booking-unlock-contacts.js", "utf8");
  assert.match(sheet, new RegExp(`UNIT_CENTS = ${BOOKING_CONTACT_UNIT_CENTS}, MAX = ${MAX_CONTACTS_PER_CHECKOUT};`));
  console.log("Booking contact unlock checks passed: saved-contact validation, fixed $0.75 Price, signed webhook verification, tamper rejection, venue entitlement, duplicate protection, and repeat-purchase prevention.");
})().catch(error => { console.error(error); process.exit(1); });
