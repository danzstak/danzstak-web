"use strict";
// Bazaar checkout, part 1 (shop-orders.mjs): money math, the held stock, the signed webhook, shipping and "It arrived".
// A small in-memory table stands in for DynamoDB and checks every condition the module writes, so a double payment,
// a stale price or an oversold item fails here the way it would on the server.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class PutItemCommand extends Command {}
class QueryCommand extends Command {}
class UpdateItemCommand extends Command {}
class TransactWriteItemsCommand extends Command {}

function table() {
  const rows = new Map();
  const id = key => Object.entries(key).map(([k, v]) => `${k}=${v.S}`).sort().join("|");
  const keyOf = item => item.userEmail ? { userEmail: item.userEmail, eventId: item.eventId } : { pk: item.pk, sk: item.sk };
  const value = v => v === undefined ? undefined : "N" in v ? Number(v.N) : v.S ?? v;
  function attr(item, name, names) { return item?.[names?.[name] || name]; }
  function check(item, expression, names = {}, values = {}) {
    if (!expression) return true;
    return expression.split(" AND ").every(raw => {
      let clause = raw.trim();
      if (/^\(.*\)$/.test(clause) && !/^\(\w+\)$/.test(clause)) clause = clause.slice(1, -1).trim();
      let m;
      if ((m = clause.match(/^attribute_not_exists\((\w+)\)$/))) return !item || attr(item, m[1], names) === undefined;
      if ((m = clause.match(/^attribute_exists\((\w+)\)$/))) return Boolean(item) && attr(item, m[1], names) !== undefined;
      if ((m = clause.match(/^([#\w]+) (>=|=) (:\w+)$/))) {
        const left = value(attr(item, m[1], names)), right = value(values[m[3]]);
        if (left === undefined) return false;
        return m[2] === ">=" ? left >= right : left === right;
      }
      throw new Error("Condition not understood: " + clause);
    });
  }
  function update(item, expression, names = {}, values = {}) {
    const next = { ...item };
    const [setPart] = expression.split(/\s+REMOVE\s+/);
    for (const raw of setPart.replace(/^SET\s+/, "").split(/,\s*(?![^()]*\))/)) {
      const [left, right] = raw.split(" = ").map(part => part.trim());
      const name = names[left] || left;
      let m;
      if ((m = right.match(/^if_not_exists\((\w+), (:\w+)\) \+ (:\w+)$/))) next[name] = { N: String((next[m[1]] ? Number(next[m[1]].N) : Number(values[m[2]].N)) + Number(values[m[3]].N)) };
      else if ((m = right.match(/^(\w+) ([+-]) (:\w+)$/))) next[name] = { N: String(Number(next[m[1]].N) + (m[2] === "+" ? 1 : -1) * Number(values[m[3]].N)) };
      else if (right.startsWith(":")) next[name] = values[right];
      else throw new Error("Update not understood: " + raw);
    }
    return next;
  }
  const db = {
    rows,
    put(item) { rows.set(id(keyOf(item)), item); },
    get(key) { return rows.get(id(key)); },
    async send(command) {
      const input = command.input;
      if (command instanceof GetItemCommand) return { Item: rows.get(id(input.Key)) };
      if (command instanceof PutItemCommand) {
        if (!check(rows.get(id(keyOf(input.Item))), input.ConditionExpression)) throw Object.assign(new Error("cond"), { name: "ConditionalCheckFailedException" });
        rows.set(id(keyOf(input.Item)), input.Item); return {};
      }
      if (command instanceof UpdateItemCommand) {
        const current = rows.get(id(input.Key));
        if (!check(current, input.ConditionExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues)) throw Object.assign(new Error("cond"), { name: "ConditionalCheckFailedException" });
        rows.set(id(input.Key), update(current || { ...input.Key }, input.UpdateExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues)); return {};
      }
      if (command instanceof QueryCommand) {
        const pk = input.ExpressionAttributeValues[":pk"].S, prefix = input.ExpressionAttributeValues[":p"].S;
        const items = [...rows.values()].filter(row => row.pk?.S === pk && row.sk?.S.startsWith(prefix)).sort((a, b) => a.sk.S.localeCompare(b.sk.S));
        if (input.ScanIndexForward === false) items.reverse();
        return { Items: items.slice(0, input.Limit || items.length) };
      }
      if (command instanceof TransactWriteItemsCommand) {
        const steps = input.TransactItems.map(step => {
          if (step.Put) return { key: keyOf(step.Put.Item), ok: check(rows.get(id(keyOf(step.Put.Item))), step.Put.ConditionExpression), apply: () => rows.set(id(keyOf(step.Put.Item)), step.Put.Item) };
          const u = step.Update, current = rows.get(id(u.Key));
          return { ok: check(current, u.ConditionExpression, u.ExpressionAttributeNames, u.ExpressionAttributeValues), apply: () => rows.set(id(u.Key), update(current || { ...u.Key }, u.UpdateExpression, u.ExpressionAttributeNames, u.ExpressionAttributeValues)) };
        });
        if (steps.some(step => !step.ok)) throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException" });
        steps.forEach(step => step.apply()); return {};
      }
      throw new Error("Unexpected command");
    }
  };
  return db;
}

(async () => {
  const m = await import("./infrastructure/auth-api/shop-orders.mjs");
  const ticketOrders = await import("./infrastructure/auth-api/ticket-orders.mjs");
  const S = v => ({ S: String(v) }), N = v => ({ N: String(v) });

  // Money: the buyer pays items + shipping + 6% of the items (+$1 under $30); the seller gets items + shipping.
  let totals = m.shopOrderTotals({ priceCents: 2000, quantity: 1, shippingCents: 500 });
  assert.deepEqual([totals.feeCents, totals.totalCents, totals.payoutCents], [220, 2720, 2500], "$20 + $5 shipping: fee $2.20 (6% + $1), never on shipping");
  totals = m.shopOrderTotals({ priceCents: 1600, quantity: 2, shippingCents: 400 });
  assert.deepEqual([totals.feeCents, totals.totalCents, totals.payoutCents], [192, 3792, 3600], "two at $16: $32 of items, no $1, 6% = $1.92");

  // Tracking: required when items + shipping are over $19.
  assert.equal(m.trackingRequired({ subtotalCents: N(1500), shippingCents: N(400) }), false, "$19.00 exactly: no tracking needed");
  assert.equal(m.trackingRequired({ subtotalCents: N(1500), shippingCents: N(401) }), true, "$19.01: tracking needed");
  assert.equal(m.cleanShipment({ carrier: "USPS", tracking: "" }, true), null, "over $19 without tracking is refused");
  assert.equal(m.cleanShipment({ carrier: "", tracking: "9400111" }, false), null, "a tracking number needs its carrier");
  assert.deepEqual(m.cleanShipment({ carrier: " Poste  Italiane ", tracking: "rr 1234 5678 it" }, true), { carrier: "Poste Italiane", tracking: "RR12345678IT" });
  assert.equal(m.cleanShipment({ carrier: "<b>x</b>", tracking: "" }, false), null, "no markup in the carrier");
  assert.deepEqual(m.cleanShipment({}, false), { carrier: "", tracking: "" }, "under $19 the seller may ship untracked");

  // Address from Stripe: only what posting needs.
  assert.deepEqual(m.shippingAddress({ collected_information: { shipping_details: { name: "Ana Rossi", address: { line1: "Via Roma 1", line2: null, city: "Bologna", state: "BO", postal_code: "40121", country: "it" } } } }), { name: "Ana Rossi", line1: "Via Roma 1", line2: "", city: "Bologna", state: "BO", postalCode: "40121", country: "IT" });
  assert.equal(m.shippingAddress({}), null);

  // ---- the routes -----------------------------------------------------------------------------------------------
  const db = table();
  const seller = "seller-12345", buyer = "buyer-123456", product = "11111111-1111-4111-8111-111111111111";
  db.put({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`), entityType: S("product"), ownerId: S(seller), productId: S(product), title: S("Latch-On 12-inch"), priceCents: N(2000), shippingCents: N(500), inventory: N(2), status: S("published"), revision: N(3), imageKey: S("users/abc/x.jpg") });
  db.put({ pk: S("BAZAAR"), sk: S(`PRODUCT#${product}`), ownerId: S(seller), productId: S(product), shopName: S("Sleeping Dragon"), title: S("Latch-On 12-inch"), priceCents: N(2000), shippingCents: N(500), inventory: N(2), status: S("published") });
  const stripeCalls = [];
  let stripeFails = false;
  const fetchImpl = async (url, options) => {
    stripeCalls.push({ url, options });
    if (stripeFails) return { ok: false, json: async () => ({ error: { message: "card_declined secret detail" } }) };
    return { ok: true, json: async () => ({ id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" }) };
  };
  let clockMs = Date.parse("2026-12-13T10:00:00Z");
  const notices = [];
  const orders = m.createShopOrders({
    db, commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand },
    authenticate: async event => event.user || "", corsHeaders: origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {},
    tableName: "T", getStripeKey: async () => "sk_test_abc", emailForUser: async id => `${id}@example.test`, signMedia: key => `https://cdn.example/${key}`,
    notifySeller: async notice => notices.push(notice), fetchImpl, clock: () => clockMs, env: {}
  });
  const call = (method, rawPath, { user = buyer, origin = "https://danzstak.com", body } = {}) => orders({ requestContext: { http: { method } }, rawPath, headers: { origin }, user, body: body === undefined ? undefined : JSON.stringify(body) });
  const checkoutPath = `/marketplace/bazaar/${product}/checkout`;

  let r = await call("POST", checkoutPath, { origin: "https://evil.example", body: { quantity: 1 } });
  assert.equal(r.statusCode, 403, "other sites can't start a checkout");
  r = await call("POST", checkoutPath, { user: "", body: { quantity: 1 } });
  assert.equal(r.statusCode, 401);
  r = await call("POST", checkoutPath, { body: { quantity: 11 } });
  assert.equal(r.statusCode, 400, "at most 10 a checkout");
  r = await call("POST", checkoutPath, { user: seller, body: { quantity: 1 } });
  assert.equal(r.statusCode, 409, "a seller can't buy their own item");
  r = await call("POST", checkoutPath, { body: { quantity: 1 } });
  assert.equal(r.statusCode, 409, "an unverified seller can't sell");
  assert.match(JSON.parse(r.body).error, /payout verification/);
  db.put({ pk: S(`SELLER#${seller}`), sk: S("PAYOUTS"), accountId: S("acct_test12345678"), status: S("active") });
  r = await call("POST", checkoutPath, { body: { quantity: 3 } });
  assert.equal(r.statusCode, 409, "can't buy more than the stock");

  r = await call("POST", checkoutPath, { body: { quantity: 1 } });
  assert.equal(r.statusCode, 200, r.body);
  const first = JSON.parse(r.body);
  assert.equal(first.url, "https://checkout.stripe.com/c/pay/cs_test_1");
  assert.equal(first.totalCents, 2720);
  const sent = new URLSearchParams(stripeCalls.at(-1).options.body);
  assert.equal(stripeCalls.at(-1).options.headers["Idempotency-Key"], `shop-checkout-${first.orderId}`, "Stripe never makes two checkouts for one order");
  assert.equal(sent.get("line_items[0][price_data][unit_amount]"), "2000");
  assert.equal(sent.get("line_items[1][price_data][unit_amount]"), "220", "the fee is its own line");
  assert.equal(sent.get("line_items[1][price_data][product_data][name]"), "DanzStak fee");
  assert.equal(sent.get("shipping_options[0][shipping_rate_data][fixed_amount][amount]"), "500", "shipping is the seller's own amount, no fee on it");
  assert.equal(sent.get("metadata[danzstak_kind]"), "shop_order");
  assert.equal(sent.get("payment_intent_data[transfer_group]"), `ORDER_${first.orderId}`, "separate charges and transfers: the money stays with DanzStak");
  assert.ok(!sent.has("payment_intent_data[transfer_data][destination]") && !sent.has("payment_intent_data[application_fee_amount]"), "nothing goes to the seller at checkout");
  assert.ok(sent.get("shipping_address_collection[allowed_countries][0]"), "Stripe asks for the address to ship to");
  assert.equal(db.get({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`) }).inventory.N, "1", "one held for the checkout");
  assert.equal(db.get({ pk: S("BAZAAR"), sk: S(`PRODUCT#${product}`) }).inventory.N, "1", "the Bazaar copy agrees");
  assert.equal(db.get({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`) }).revision.N, "4", "a seller's older edit can't write the old stock back");

  // A price change between reading and holding is caught; a Stripe failure gives the stock back.
  stripeFails = true;
  r = await call("POST", checkoutPath, { body: { quantity: 1 } });
  assert.equal(r.statusCode, 502);
  assert.doesNotMatch(r.body, /card_declined|secret/, "Stripe's own words never reach the member");
  assert.equal(db.get({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`) }).inventory.N, "1", "a failed checkout gives its stock back");
  stripeFails = false;

  // The webhook: signed by Stripe, the exact total, once.
  const secret = "whsec_test_shop";
  const hooks = ticketOrders.createTicketOrders({ db, commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand }, authenticate: async () => "", corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_test_abc", getWebhookSecret: async () => secret, emailForUser: async () => "", sendTicketEmail: async () => {}, renderQr: async () => Buffer.alloc(0), otherStripeEvents: payload => orders.stripeEvent(payload), clock: () => clockMs, env: {} });
  const signed = payload => { const raw = JSON.stringify(payload), ts = Math.floor(clockMs / 1000); return { requestContext: { http: { method: "POST" } }, rawPath: "/marketplace/stripe/webhook", headers: { "stripe-signature": `t=${ts},v1=${crypto.createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex")}` }, body: raw }; };
  const session = (orderId, amount = 2720, extra = {}) => ({ type: "checkout.session.completed", data: { object: { metadata: { danzstak_order: orderId, danzstak_kind: "shop_order" }, payment_status: "paid", currency: "usd", amount_total: amount, payment_intent: "pi_test_1", collected_information: { shipping_details: { name: "Ana Rossi", address: { line1: "Via Roma 1", city: "Bologna", postal_code: "40121", country: "IT" } } }, ...extra } } });
  const forged = signed(session(first.orderId)); forged.headers["stripe-signature"] = "t=1,v1=00";
  assert.equal((await hooks(forged)).statusCode, 400, "an unsigned event is refused");
  await hooks(signed(session(first.orderId, 100)));
  assert.equal(db.get(m.orderKey(first.orderId)).status.S, "pending", "a wrong total never marks the order paid");
  r = await hooks(signed(session(first.orderId)));
  assert.equal(JSON.parse(r.body).ignored, undefined, "shop orders are handled, not ignored");
  assert.equal(db.get(m.orderKey(first.orderId)).status.S, "paid");
  assert.equal(db.get(m.orderKey(first.orderId)).shipTo.M.city.S, "Bologna");
  await hooks(signed(session(first.orderId)));
  assert.equal(notices.length, 1, "Stripe's retry doesn't tell the seller twice");
  assert.deepEqual([notices[0].sellerId, notices[0].quantity, notices[0].title], [seller, 1, "Latch-On 12-inch"]);

  // An abandoned checkout: its stock goes back once.
  r = await call("POST", checkoutPath, { body: { quantity: 1 } });
  const second = JSON.parse(r.body);
  assert.equal(db.get({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`) }).inventory.N, "0");
  r = await call("POST", checkoutPath, { body: { quantity: 1 } });
  assert.equal(r.statusCode, 409, "sold out while another checkout holds the last one");
  const expired = { type: "checkout.session.expired", data: { object: { metadata: { danzstak_order: second.orderId, danzstak_kind: "shop_order" } } } };
  await hooks(signed(expired)); await hooks(signed(expired));
  assert.equal(db.get(m.orderKey(second.orderId)).status.S, "expired");
  assert.equal(db.get({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`) }).inventory.N, "1", "given back once, even when Stripe repeats itself");
  assert.equal(db.get({ pk: S("BAZAAR"), sk: S(`PRODUCT#${product}`) }).inventory.N, "1");

  // Lists: each side sees only its own, never the pending or expired ones; the address only for the seller.
  r = await call("GET", "/marketplace/purchases");
  let list = JSON.parse(r.body).orders;
  assert.deepEqual(list.map(o => [o.id, o.status]), [[first.orderId, "paid"]]);
  assert.equal(list[0].shipTo, undefined, "the buyer's list doesn't echo the address");
  assert.equal(list[0].totalCents, 2720);
  assert.equal(list[0].imageUrl, "https://cdn.example/users/abc/x.jpg");
  r = await call("GET", "/marketplace/sales", { user: seller });
  list = JSON.parse(r.body).orders;
  assert.equal(list[0].shipTo.name, "Ana Rossi");
  assert.equal(list[0].payoutCents, 2500, "the seller sees their price plus shipping");
  assert.equal(list[0].totalCents, undefined, "the seller isn't shown DanzStak's fee line");
  r = await call("GET", "/marketplace/sales");
  assert.deepEqual(JSON.parse(r.body).orders, [], "a buyer has no sales");
  r = await call("GET", `/marketplace/purchases/${first.orderId}`, { user: seller });
  assert.equal(r.statusCode, 404, "only the buyer reads their order");

  // "It arrived" only after shipping; shipping only by the seller, with tracking over $19.
  r = await call("POST", `/marketplace/purchases/${first.orderId}/received`, { body: {} });
  assert.equal(r.statusCode, 409, "can't say it arrived before it ships");
  r = await call("POST", `/marketplace/sales/${first.orderId}/ship`, { body: { carrier: "UPS", tracking: "1Z999AA10123456784" } });
  assert.equal(r.statusCode, 404, "the buyer can't mark it shipped");
  r = await call("POST", `/marketplace/sales/${first.orderId}/ship`, { user: seller, body: { carrier: "UPS" } });
  assert.equal(r.statusCode, 400, "$25 order: tracking needed");
  r = await call("POST", `/marketplace/sales/${first.orderId}/ship`, { user: seller, body: { carrier: "UPS", tracking: "1Z999AA10123456784" } });
  assert.equal(r.statusCode, 200, r.body);
  let order = db.get(m.orderKey(first.orderId));
  assert.equal(order.status.S, "shipped");
  assert.equal(order.releaseAfter.S, "2027-01-03T10:00:00.000Z", "no word from the buyer: released 21 days after shipping");
  r = await call("POST", `/marketplace/sales/${first.orderId}/ship`, { user: seller, body: { carrier: "UPS", tracking: "1Z999AA10123456784" } });
  assert.equal(r.statusCode, 409, "shipped once");
  clockMs += 4 * 86400000;
  r = await call("POST", `/marketplace/purchases/${first.orderId}/received`, { user: seller, body: {} });
  assert.equal(r.statusCode, 404, "only the buyer says it arrived");
  r = await call("POST", `/marketplace/purchases/${first.orderId}/received`, { body: {} });
  assert.equal(r.statusCode, 200);
  order = db.get(m.orderKey(first.orderId));
  assert.equal(order.status.S, "received");
  assert.equal(order.releaseAfter.S, "2026-12-17T10:00:00.000Z", "the buyer's word makes it releasable now");
  r = await call("GET", "/marketplace/sales", { user: seller });
  assert.equal(JSON.parse(r.body).orders[0].shipTo, undefined, "the address leaves the seller's view once it arrived");

  // Live keys are refused until the owner approves.
  const live = m.createShopOrders({ db, commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand }, authenticate: async () => buyer, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "T", getStripeKey: async () => "sk_live_abc", emailForUser: async () => "b@example.test", fetchImpl: async () => { throw new Error("live Stripe must not be called"); }, clock: () => clockMs, env: {} });
  db.put({ ...db.get({ pk: S(`SHOP#${seller}`), sk: S(`PRODUCT#${product}`) }), inventory: N(1) });
  r = await live({ requestContext: { http: { method: "POST" } }, rawPath: checkoutPath, headers: { origin: "https://danzstak.com" }, body: JSON.stringify({ quantity: 1 }) });
  assert.equal(r.statusCode, 503, "a live key is refused: Test Mode only");

  // The seller's bell notice.
  const notice = m.saleNotice({ tableName: "N", email: "Seller@Example.test", orderId: first.orderId, title: "Latch-On", quantity: 2, at: "2026-12-13T10:00:00.000Z" });
  assert.equal(notice.Item.userEmail.S, "seller@example.test");
  assert.equal(notice.Item.eventId.S, `shop_sale#${first.orderId}`, "one notice per order");
  assert.deepEqual(m.saleNoticeFields(notice.Item), { title: "Latch-On", quantity: 2, name: "DanzStak", memberId: "", picture: "" });
  assert.equal(m.saleNotice({ tableName: "N", email: "nope", orderId: first.orderId, title: "x", quantity: 1 }), null);

  // Wiring: the routes are deployed and smoke-checked; the eraser knows about shop orders.
  const fs = require("node:fs");
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  for (const route of ["POST /marketplace/bazaar/{productId}/checkout", "GET /marketplace/purchases", "GET /marketplace/purchases/{orderId}", "POST /marketplace/purchases/{orderId}/received", "GET /marketplace/sales", "POST /marketplace/sales/{orderId}/ship"]) assert.ok(deploy.includes(`"${route}"`), `deploy list has ${route}`);
  assert.ok(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8").includes('"/marketplace/purchases"'));
  const eraser = fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8");
  assert.ok(eraser.includes("BUYER#${m.userId}") && eraser.includes("sellerId = :u"), "Delete my account covers Bazaar orders");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.includes("otherStripeEvents: payload => shopOrders.stripeEvent(payload)"), "shop orders ride the signed marketplace webhook");

  // Every word in the browser module has it/fr/es, including the server lines it shows.
  const browser = fs.readFileSync("assets/shop-orders.js", "utf8");
  const words = JSON.parse(browser.match(/const WORDS = (\{.*\});/)[1]);
  const keys = [...browser.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map(match => JSON.parse(`"${match[1]}"`));
  const server = fs.readFileSync("infrastructure/auth-api/shop-orders.mjs", "utf8");
  const serverLines = [...server.matchAll(/error: "([^"]+)"/g)].map(match => match[1]).filter(line => !/^Forbidden origin$/.test(line));
  for (const key of new Set([...keys, ...serverLines, ...Object.values({ a: "Waiting to ship", b: "To ship", c: "On its way", d: "Shipped", e: "Arrived", f: "Paid out" })])) for (const language of ["it", "fr", "es"]) assert.ok(words[language]?.[key], `${language}: ${key}`);
  console.log("Shop order checks passed: buyer pays items + shipping + 6% (+$1 under $30), stock held and given back once, signed exact-total webhook, seller notice once, tracking over $19, 21-day fallback, buyer-only It arrived, Test Mode only.");
})().catch(error => { console.error(error); process.exit(1); });
