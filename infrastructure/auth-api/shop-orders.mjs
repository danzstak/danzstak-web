// Bazaar checkout (queue row PAYOUT, part 1). Stripe Test Mode only until the owner approves live keys
// (MARKETPLACE_PAYOUTS_LIVE=approved; STRIPE-LIVE). Each order remembers the Stripe mode it was paid in.
// The buyer pays the item price, the seller's shipping and DanzStak's fee (fees.mjs: 6% of the items + $1 under $30,
// never on shipping) to DanzStak's own Stripe account (separate charges and transfers). The money is held: the order
// only records when it may be released (knowledge base, Marketplace: tracking required over $19; released when the
// buyer confirms it arrived, or 21 days after shipping with no problem opened). Paying the seller, refunds and disputes
// are part 2 (the release job); nothing here moves money to a seller.
// An order is paid only from Stripe's signature-verified webhook (ticket-orders.mjs checks the signature and hands
// shop orders here), and only when Stripe collected exactly the total recorded at checkout.
import { randomUUID } from "node:crypto";
import { orderTotals } from "./fees.mjs";
import { PAYOUT_COUNTRIES, sellerPayoutKey, sellerReady, stripeKeyEnvironment } from "./payouts.mjs";
import { paymentProblem } from "./payment-checks.mjs";
// Where a shop order can be once its payment went through; any other closed order ("expired", "failed") was never paid.
export const SHOP_DONE = ["paid", "shipped", "received", "released", "disputed", "refunded"];

export const FEE_LINE_NAME = "DanzStak fee";
export const MAX_ITEMS_PER_ORDER = 10;
export const TRACKING_REQUIRED_OVER_CENTS = 1900; // items + shipping
export const UNCONFIRMED_RELEASE_DAYS = 21;
// The buyer's "It arrived" can end the hold early, but never sooner than this after payment, so a card
// problem can surface before the seller is paid.
export const MIN_RELEASE_DAYS_AFTER_PAYMENT = 7;
export const CHECKOUT_MINUTES = 31; // Stripe's minimum session life is 30 minutes
const ID = /^[a-f0-9-]{36}$/i;
const MEMBER = /^[A-Za-z0-9_-]{8,128}$/;
const APP = "https://danzstak.com";
const DAY = 86400000;
const LIST_MAX = 50;

const S = value => ({ S: String(value) }), N = value => ({ N: String(value) });
const num = (item, name) => { const value = Number(item?.[name]?.N); return Number.isFinite(value) ? value : 0; };
const text = (item, name) => item?.[name]?.S || "";

export function orderKey(orderId) { return { pk: S(`ORDER#${orderId}`), sk: S("META") }; }
// One row per order waiting to be paid out, sorted by when it may be (shop-release.mjs reads the ones that are due).
export function releaseKey(releaseAfter, orderId) { return { pk: S("SHOP_RELEASE"), sk: S(`${releaseAfter}#${orderId}`) }; }
// Stripe's dispute events name the payment, not the order: this row leads back to it.
export function paymentKey(paymentIntent) { return { pk: S(`PI#${paymentIntent}`), sk: S("SHOP_ORDER") }; }
export function shopOrderTotals({ priceCents, quantity, shippingCents }) { return orderTotals({ subtotalCents: priceCents * quantity, shippingCents }); }
export function trackingRequired(order) { return num(order, "subtotalCents") + num(order, "shippingCents") > TRACKING_REQUIRED_OVER_CENTS; }

// Free text a seller types for the carrier and tracking number: short, printable, nothing that reads as markup.
export function cleanShipment(body, needTracking) {
  const carrier = String(body?.carrier || "").replace(/\s+/g, " ").trim();
  const tracking = String(body?.tracking || "").replace(/\s+/g, "").toUpperCase();
  if (carrier.length > 40 || /[<>"'`]/.test(carrier)) return null;
  if (tracking && !/^[A-Z0-9-]{6,40}$/.test(tracking)) return null;
  if (needTracking && (!tracking || !carrier)) return null;
  if (tracking && !carrier) return null;
  return { carrier, tracking };
}

// Only the fields a seller needs to post the parcel. Stripe gives the address the buyer typed at checkout.
export function shippingAddress(session) {
  const details = session?.collected_information?.shipping_details || session?.shipping_details || null;
  const address = details?.address || {};
  const clean = (value, max) => String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
  const result = { name: clean(details?.name, 120), line1: clean(address.line1, 200), line2: clean(address.line2, 200), city: clean(address.city, 100), state: clean(address.state, 100), postalCode: clean(address.postal_code, 20), country: clean(address.country, 2).toUpperCase() };
  return result.name && result.line1 && result.country ? result : null;
}

function form(data, prefix = "", out = new URLSearchParams()) {
  for (const [key, value] of Object.entries(data)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (value === undefined || value === null) continue;
    if (typeof value === "object") form(value, name, out); else out.append(name, String(value));
  }
  return out;
}

export function createShopOrders({ db, commands, authenticate, corsHeaders, tableName, getStripeKey, emailForUser, signMedia = () => "", notifySeller = async () => {}, notifyMember = async () => {}, paymentCheck = async () => {}, paused = async () => false, fetchImpl = fetch, clock = Date.now, env = process.env }) {
  const { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand } = commands;
  const json = (statusCode, data, headers = {}) => ({ statusCode, headers: { ...headers, "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(data) });
  const nowIso = () => new Date(clock()).toISOString();
  const get = async key => (await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }))).Item;
  const productKey = (ownerId, productId) => ({ pk: S(`SHOP#${ownerId}`), sk: S(`PRODUCT#${productId}`) });
  const bazaarKey = productId => ({ pk: S("BAZAAR"), sk: S(`PRODUCT#${productId}`) });
  const body = event => { try { return JSON.parse(event?.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event?.body || "{}"); } catch { return null; } };

  async function stripeKey() {
    const value = await getStripeKey();
    if (!/^sk_test_|^rk_test_/.test(value || "") && env.MARKETPLACE_PAYOUTS_LIVE !== "approved") throw Object.assign(new Error("Bazaar checkout is in testing."), { status: 503 });
    return value;
  }
  async function stripe(method, path, data, idempotencyKey) {
    const response = await fetchImpl("https://api.stripe.com" + path, { method, headers: { Authorization: "Bearer " + await stripeKey(), "Content-Type": "application/x-www-form-urlencoded", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) }, body: data ? form(data).toString() : undefined });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Stripe's code and parameter name only: never the message, which can carry customer details.
      console.error("Stripe request failed", { path, code: result?.error?.code || "", param: result?.error?.param || "" });
      throw Object.assign(new Error("Stripe request failed."), { status: 502 });
    }
    return result;
  }
  async function signedIn(event, mutation = false) {
    const headers = corsHeaders(event?.headers?.origin || event?.headers?.Origin);
    if (mutation && !headers?.["access-control-allow-origin"]) return { headers, error: json(403, { error: "Forbidden origin" }, headers) };
    const userId = String(await authenticate(event) || "");
    if (!MEMBER.test(userId)) return { headers, error: json(401, { error: "Sign in to buy in the Bazaar." }, headers) };
    return { headers, userId };
  }

  async function checkout(event, productId) {
    const { headers, userId, error } = await signedIn(event, true);
    if (error) return error;
    const request = body(event);
    const quantity = Number(request?.quantity ?? 1);
    if (!request || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEMS_PER_ORDER) return json(400, { error: `Choose 1–${MAX_ITEMS_PER_ORDER} of this item.` }, headers);
    const listing = await get(bazaarKey(productId));
    const sellerId = text(listing, "ownerId");
    if (!listing || !MEMBER.test(sellerId) || text(listing, "status") !== "published") return json(404, { error: "This item isn't for sale." }, headers);
    if (sellerId === userId) return json(409, { error: "This is your own item." }, headers);
    // A paused seller can't sell (spec 49 part 2): their listings stay up for reading, but nobody can buy them.
    if (await paused(sellerId)) return json(404, { error: "This item isn't for sale." }, headers);
    const product = await get(productKey(sellerId, productId));
    if (!product || text(product, "status") !== "published") return json(404, { error: "This item isn't for sale." }, headers);
    if (num(product, "inventory") < quantity) return json(409, { error: num(product, "inventory") ? "Not that many left." : "Sold out." }, headers);
    let environment;
    try { environment = stripeKeyEnvironment(await stripeKey()); }
    catch (failure) { return json(failure.status === 503 ? 503 : 502, { error: failure.status === 503 ? failure.message : "Checkout is unavailable right now." }, headers); }
    // Risk control: only sellers Stripe has verified can sell, so the money always has somewhere to go. A seller verified
    // only in testing isn't verified for real money (STRIPE-LIVE): they do "Get paid" again on live.
    const seller = await get(sellerPayoutKey(sellerId, environment));
    if (!sellerReady(seller, environment)) return json(409, { error: "This seller hasn't finished payout verification with Stripe yet, so this item can't be bought here yet." }, headers);
    const email = await emailForUser(userId);
    if (!email) return json(409, { error: "Your account needs an email address for your receipt." }, headers);
    const price = num(product, "priceCents"), shipping = num(product, "shippingCents");
    const totals = shopOrderTotals({ priceCents: price, quantity, shippingCents: shipping });
    const orderId = randomUUID(), at = nowIso();
    const title = text(product, "title").slice(0, 120) || "Bazaar item";
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        // The stock is held for this checkout; it comes back if the checkout expires. Price and shipping must still be
        // the ones the buyer saw, and the revision moves so a seller's older edit can't write the old stock back.
        { Update: { TableName: tableName, Key: productKey(sellerId, productId), UpdateExpression: "SET inventory = inventory - :q, revision = if_not_exists(revision, :zero) + :one", ConditionExpression: "inventory >= :q AND #s = :published AND priceCents = :price AND shippingCents = :ship", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":q": N(quantity), ":zero": N(0), ":one": N(1), ":published": S("published"), ":price": N(price), ":ship": N(shipping) } } },
        { Update: { TableName: tableName, Key: bazaarKey(productId), UpdateExpression: "SET inventory = inventory - :q", ConditionExpression: "attribute_exists(pk) AND inventory >= :q", ExpressionAttributeValues: { ":q": N(quantity) } } },
        { Put: { TableName: tableName, Item: { ...orderKey(orderId), entityType: S("shop_order"), environment: S(environment), orderId: S(orderId), productId: S(productId), sellerId: S(sellerId), buyerId: S(userId), title: S(title), ...(text(product, "imageKey") ? { imageKey: S(text(product, "imageKey")) } : {}), shopName: S(text(listing, "shopName").slice(0, 60) || "Shop"), quantity: N(quantity), unitCents: N(price), subtotalCents: N(totals.subtotalCents), shippingCents: N(totals.shippingCents), feeCents: N(totals.feeCents), totalCents: N(totals.totalCents), payoutCents: N(totals.payoutCents), currency: S("usd"), status: S("pending"), createdAt: S(at), updatedAt: S(at) }, ConditionExpression: "attribute_not_exists(pk)" } },
        { Put: { TableName: tableName, Item: { pk: S(`BUYER#${userId}`), sk: S(`SHOP#${at}#${orderId}`), orderId: S(orderId) } } },
        { Put: { TableName: tableName, Item: { pk: S(`SELLER#${sellerId}`), sk: S(`SALE#${at}#${orderId}`), orderId: S(orderId) } } }
      ] }));
    } catch { return json(409, { error: "That item just changed or sold. Reload and try again." }, headers); }
    try {
      const session = await stripe("POST", "/v1/checkout/sessions", {
        mode: "payment", client_reference_id: orderId, customer_email: email, expires_at: Math.floor(clock() / 1000) + CHECKOUT_MINUTES * 60,
        // Stripe turns Managed Payments on by default, and it refuses transfer_group: DanzStak pays the seller later itself.
        managed_payments: { enabled: false },
        line_items: {
          0: { quantity, price_data: { currency: "usd", unit_amount: price, product_data: { name: title, tax_code: "txcd_99999999" } } },
          ...(totals.feeCents ? { 1: { quantity: 1, price_data: { currency: "usd", unit_amount: totals.feeCents, product_data: { name: FEE_LINE_NAME, tax_code: "txcd_10000000" } } } } : {})
        },
        shipping_address_collection: { allowed_countries: Object.fromEntries([...PAYOUT_COUNTRIES].map((country, index) => [index, country])) },
        shipping_options: { 0: { shipping_rate_data: { type: "fixed_amount", display_name: shipping ? "Shipping" : "Free shipping", fixed_amount: { amount: shipping, currency: "usd" } } } },
        payment_intent_data: { transfer_group: `ORDER_${orderId}`, metadata: { danzstak_order: orderId, danzstak_kind: "shop_order" } },
        metadata: { danzstak_order: orderId, danzstak_kind: "shop_order" },
        success_url: `${APP}/product.html?id=${productId}&order=${orderId}`, cancel_url: `${APP}/product.html?id=${productId}&order=${orderId}&cancelled=1`
      }, `shop-checkout-${orderId}`);
      if (!/^https:\/\/checkout\.stripe\.com\//.test(session?.url || "")) throw Object.assign(new Error("No checkout page."), { status: 502 });
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET sessionId = :s", ExpressionAttributeValues: { ":s": S(session.id || "") } }));
      return json(200, { url: session.url, orderId, ...totals }, headers);
    } catch (failure) {
      await giveBack(orderId, "failed");
      return json(failure.status === 503 ? 503 : 502, { error: failure.status === 503 ? failure.message : "Checkout is unavailable right now." }, headers);
    }
  }

  // An unpaid checkout ends: the order closes and its stock goes back on the shelf, once.
  async function giveBack(orderId, status) {
    if (!ID.test(String(orderId || ""))) return;
    const order = await get(orderKey(orderId));
    if (!order || text(order, "status") !== "pending") return;
    const quantity = num(order, "quantity"), sellerId = text(order, "sellerId"), productId = text(order, "productId");
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :st, updatedAt = :at", ConditionExpression: "#s = :pending", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":st": S(status), ":pending": S("pending"), ":at": S(nowIso()) } } },
        { Update: { TableName: tableName, Key: productKey(sellerId, productId), UpdateExpression: "SET inventory = inventory + :q, revision = if_not_exists(revision, :zero) + :one", ConditionExpression: "attribute_exists(pk)", ExpressionAttributeValues: { ":q": N(quantity), ":zero": N(0), ":one": N(1) } } }
      ] }));
    } catch { return; }
    // The Bazaar copy is only there while the shop is published; when it's gone the next shop save rebuilds it.
    try { await db.send(new UpdateItemCommand({ TableName: tableName, Key: bazaarKey(productId), UpdateExpression: "SET inventory = inventory + :q", ConditionExpression: "attribute_exists(pk)", ExpressionAttributeValues: { ":q": N(quantity) } })); } catch {}
  }

  // Owner 2026-12-22: each step reaches the other member by email, in SYNC and in the bell. A message that can't be sent
  // never undoes the step itself.
  async function tell(type, order, at) {
    const orderId = text(order, "orderId");
    try { await notifyMember({ type, userId: text(order, type === "shop_arrived" ? "sellerId" : "buyerId"), id: orderId, title: text(order, "title"), quantity: num(order, "quantity"), at, test: text(order, "environment") !== "live" }); }
    catch (failure) { console.error("Order notice failed", type, orderId, failure?.name || "error"); }
  }

  async function paid(session) {
    const orderId = session?.metadata?.danzstak_order || session?.client_reference_id;
    if (!ID.test(String(orderId || ""))) return;
    const order = await get(orderKey(orderId));
    // A paid payment that doesn't fit its order is refused and recorded for the owner's Admin page (payment-checks.mjs).
    const refuse = fits => paymentCheck("shop", orderId, paymentProblem({ session, order, status: order ? text(order, "status") : undefined, environment: order ? text(order, "environment") : undefined, fits, doneStatuses: SHOP_DONE }), session);
    if (!order || text(order, "status") !== "pending") return refuse(); // idempotent: already paid or closed
    // STRIPE-LIVE: a test payment never pays a live order, and a live payment never a test one (no environment = test).
    if ((session.livemode === true ? "live" : "test") !== (text(order, "environment") || "test")) return refuse();
    const expected = shopOrderTotals({ priceCents: num(order, "unitCents"), quantity: num(order, "quantity"), shippingCents: num(order, "shippingCents") });
    const fits = { status: session.payment_status === "paid", currency: session.currency === "usd", amount: Number(session.amount_total) === expected.totalCents && num(order, "totalCents") === expected.totalCents };
    if (!Object.values(fits).every(Boolean)) {
      console.error("Shop order total mismatch", orderId);
      return refuse(fits);
    }
    const address = shippingAddress(session);
    const at = nowIso();
    const paymentIntent = /^pi_[A-Za-z0-9]{8,64}$/.test(String(session.payment_intent || "")) ? session.payment_intent : "";
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :paid, paymentIntent = :pi, amountTotal = :amt, paidAt = :at, updatedAt = :at" + (address ? ", shipTo = :to" : ""), ConditionExpression: "#s = :pending", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":paid": S("paid"), ":pending": S("pending"), ":pi": S(paymentIntent), ":amt": N(session.amount_total), ":at": S(at), ...(address ? { ":to": { M: Object.fromEntries(Object.entries(address).map(([k, v]) => [k, S(v)])) } } : {}) } } },
        ...(paymentIntent ? [{ Put: { TableName: tableName, Item: { ...paymentKey(paymentIntent), orderId: S(orderId) } } }] : [])
      ] }));
    } catch { return; }
    const test = text(order, "environment") !== "live";
    await Promise.all([
      Promise.resolve().then(() => notifySeller({ sellerId: text(order, "sellerId"), orderId, title: text(order, "title"), quantity: num(order, "quantity"), at, test })).catch(failure => console.error("Sale notice failed", orderId, failure?.name || "error")),
      tell("shop_bought", order, at)
    ]);
  }

  // A card dispute freezes the order: it is never paid out while one is open. A won dispute puts it back where it was;
  // a lost one keeps it closed (the bank took the money back). Stripe names the payment, so the PI row finds the order.
  async function dispute(payload) {
    const object = payload?.data?.object || {};
    const paymentIntent = String(object.payment_intent || "");
    if (!/^pi_[A-Za-z0-9]{8,64}$/.test(paymentIntent)) return false;
    const link = await get(paymentKey(paymentIntent));
    const orderId = text(link, "orderId");
    if (!ID.test(orderId)) return false;
    const order = await get(orderKey(orderId));
    if (!order || text(order, "entityType") !== "shop_order") return false;
    const status = text(order, "status"), at = nowIso(), disputeId = String(object.id || "").slice(0, 80);
    if (payload.type === "charge.dispute.created") {
      if (!["paid", "shipped", "received", "released"].includes(status)) return true;
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :disputed, statusBeforeDispute = :was, disputeId = :d, disputedAt = :at, updatedAt = :at", ConditionExpression: "#s = :was", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":disputed": S("disputed"), ":was": S(status), ":d": S(disputeId), ":at": S(at) } } },
          ...(text(order, "releaseAfter") && status !== "released" ? [{ Delete: { TableName: tableName, Key: releaseKey(text(order, "releaseAfter"), orderId) } }] : [])
        ] }));
      } catch {}
      return true;
    }
    if (payload.type === "charge.dispute.closed" && status === "disputed") {
      const won = object.status === "won", was = text(order, "statusBeforeDispute");
      const back = won && ["paid", "shipped", "received", "released"].includes(was) ? was : "dispute_lost";
      // Back to waiting: due again from now if it had arrived, else on its old date (never earlier than now).
      const due = back === "received" ? at : back === "shipped" ? (text(order, "releaseAfter") > at ? text(order, "releaseAfter") : at) : "";
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :back, disputeClosedAt = :at, updatedAt = :at" + (due ? ", releaseAfter = :due" : ""), ConditionExpression: "#s = :disputed", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":back": S(back), ":disputed": S("disputed"), ":at": S(at), ...(due ? { ":due": S(due) } : {}) } } },
          ...(due ? [{ Put: { TableName: tableName, Item: { ...releaseKey(due, orderId), orderId: S(orderId) } } }] : [])
        ] }));
      } catch {}
      return true;
    }
    return true;
  }

  // A full refund closes the order: the seller is never paid for it, and an item that wasn't shipped goes back on the shelf.
  // Part of the money back leaves the order open (the payout job sees the charge and doesn't pay). A write that fails throws,
  // so Stripe sends the event again.
  async function refund(payload) {
    const charge = payload?.data?.object || {}, paymentIntent = String(charge.payment_intent || "");
    if (!/^pi_[A-Za-z0-9]{8,64}$/.test(paymentIntent)) return false;
    const orderId = text(await get(paymentKey(paymentIntent)), "orderId");
    if (!ID.test(orderId)) return false;
    const order = await get(orderKey(orderId));
    if (!order || text(order, "entityType") !== "shop_order") return false;
    const status = text(order, "status"), at = nowIso();
    if (charge.refunded !== true || (charge.livemode === true ? "live" : "test") !== (text(order, "environment") || "test") || !["paid", "shipped", "received", "released", "disputed"].includes(status)) return true;
    const shelf = productKey(text(order, "sellerId"), text(order, "productId")), quantity = num(order, "quantity");
    const restock = status === "paid" && Boolean(await get(shelf));
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :refunded, statusBeforeRefund = :was, refundedAt = :at, updatedAt = :at", ConditionExpression: "#s = :was", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":refunded": S("refunded"), ":was": S(status), ":at": S(at) } } },
      ...(text(order, "releaseAfter") ? [{ Delete: { TableName: tableName, Key: releaseKey(text(order, "releaseAfter"), orderId) } }] : []),
      ...(restock ? [{ Update: { TableName: tableName, Key: shelf, UpdateExpression: "SET inventory = inventory + :q, revision = if_not_exists(revision, :zero) + :one", ConditionExpression: "attribute_exists(pk)", ExpressionAttributeValues: { ":q": N(quantity), ":zero": N(0), ":one": N(1) } } }] : [])
    ] }));
    if (restock) try { await db.send(new UpdateItemCommand({ TableName: tableName, Key: bazaarKey(text(order, "productId")), UpdateExpression: "SET inventory = inventory + :q", ConditionExpression: "attribute_exists(pk)", ExpressionAttributeValues: { ":q": N(quantity) } })); } catch {}
    if (text(order, "transferId")) console.error("Shop order refunded after its payout", orderId);
    return true;
  }

  // Called by the marketplace webhook after it checked Stripe's signature.
  async function stripeEvent(payload) {
    if (/^charge\.dispute\./.test(String(payload?.type || ""))) return dispute(payload);
    if (payload?.type === "charge.refunded") return refund(payload);
    const object = payload?.data?.object || {};
    if (object?.metadata?.danzstak_kind !== "shop_order") return false;
    if (payload.type === "checkout.session.completed" || payload.type === "checkout.session.async_payment_succeeded") await paid(object);
    if (payload.type === "checkout.session.expired" || payload.type === "checkout.session.async_payment_failed") await giveBack(object?.metadata?.danzstak_order, "expired");
    return true;
  }

  function view(order, role) {
    const status = text(order, "status");
    const result = {
      id: text(order, "orderId"), status, productId: text(order, "productId"), title: text(order, "title"), shopName: text(order, "shopName"),
      imageUrl: text(order, "imageKey") ? signMedia(text(order, "imageKey")) || "" : "",
      quantity: num(order, "quantity"), subtotalCents: num(order, "subtotalCents"), shippingCents: num(order, "shippingCents"),
      carrier: text(order, "carrier"), tracking: text(order, "tracking"), createdAt: text(order, "createdAt"), paidAt: text(order, "paidAt"), shippedAt: text(order, "shippedAt"), receivedAt: text(order, "receivedAt"), releaseAfter: text(order, "releaseAfter"), releasedAt: text(order, "releasedAt"), refundedAt: text(order, "refundedAt"),
      trackingRequired: trackingRequired(order)
    };
    if (role === "buyer") Object.assign(result, { sellerId: text(order, "sellerId"), feeCents: num(order, "feeCents"), totalCents: num(order, "totalCents") });
    if (role === "seller") {
      result.payoutCents = num(order, "payoutCents");
      // The address is shown only while the seller still has to post the parcel or answer about it.
      const to = order.shipTo?.M;
      if (to && ["paid", "shipped"].includes(status)) result.shipTo = Object.fromEntries(Object.entries(to).map(([k, v]) => [k, v?.S || ""]));
    }
    return result;
  }

  async function list(event, role) {
    const { headers, userId, error } = await signedIn(event);
    if (error) return error;
    const pk = role === "buyer" ? `BUYER#${userId}` : `SELLER#${userId}`, prefix = role === "buyer" ? "SHOP#" : "SALE#";
    const result = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :p)", ExpressionAttributeValues: { ":pk": S(pk), ":p": S(prefix) }, ScanIndexForward: false, Limit: LIST_MAX, ConsistentRead: true }));
    const ids = (result.Items || []).map(item => text(item, "orderId")).filter(id => ID.test(id));
    const orders = (await Promise.all(ids.map(id => get(orderKey(id))))).filter(order => order && text(order, role === "buyer" ? "buyerId" : "sellerId") === userId && !["pending", "failed", "expired"].includes(text(order, "status")));
    return json(200, { orders: orders.map(order => view(order, role)) }, headers);
  }

  async function one(event, orderId) {
    const { headers, userId, error } = await signedIn(event);
    if (error) return error;
    const order = await get(orderKey(orderId));
    if (!order || text(order, "entityType") !== "shop_order" || text(order, "buyerId") !== userId) return json(404, { error: "Order not found." }, headers);
    return json(200, { order: view(order, "buyer") }, headers);
  }

  async function ship(event, orderId) {
    const { headers, userId, error } = await signedIn(event, true);
    if (error) return error;
    const order = await get(orderKey(orderId));
    if (!order || text(order, "entityType") !== "shop_order" || text(order, "sellerId") !== userId) return json(404, { error: "Order not found." }, headers);
    if (text(order, "status") === "refunded") return json(409, { error: "This order was refunded. Don't ship it." }, headers);
    if (text(order, "status") !== "paid") return json(409, { error: "This order is already marked shipped." }, headers);
    const needTracking = trackingRequired(order);
    const shipment = cleanShipment(body(event), needTracking);
    if (!shipment) return json(400, { error: needTracking ? "Orders over $19 need the carrier and a tracking number." : "Check the carrier and tracking number." }, headers);
    const at = nowIso(), releaseAfter = new Date(clock() + UNCONFIRMED_RELEASE_DAYS * DAY).toISOString();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :shipped, carrier = :c, tracking = :t, shippedAt = :at, releaseAfter = :r, updatedAt = :at", ConditionExpression: "#s = :paid AND sellerId = :me", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":shipped": S("shipped"), ":paid": S("paid"), ":me": S(userId), ":c": S(shipment.carrier), ":t": S(shipment.tracking), ":at": S(at), ":r": S(releaseAfter) } } },
        { Put: { TableName: tableName, Item: { ...releaseKey(releaseAfter, orderId), orderId: S(orderId) } } }
      ] }));
    } catch { return json(409, { error: "This order is already marked shipped." }, headers); }
    await tell("shop_shipped", order, at);
    return json(200, { order: view({ ...order, status: S("shipped"), carrier: S(shipment.carrier), tracking: S(shipment.tracking), shippedAt: S(at), releaseAfter: S(releaseAfter) }, "seller") }, headers);
  }

  async function received(event, orderId) {
    const { headers, userId, error } = await signedIn(event, true);
    if (error) return error;
    const order = await get(orderKey(orderId));
    if (!order || text(order, "entityType") !== "shop_order" || text(order, "buyerId") !== userId) return json(404, { error: "Order not found." }, headers);
    if (text(order, "status") === "refunded") return json(409, { error: "This order was refunded." }, headers);
    if (text(order, "status") !== "shipped") return json(409, { error: text(order, "status") === "received" ? "You already said it arrived." : "The seller hasn't shipped this yet." }, headers);
    const at = nowIso();
    // The release moves from 21 days after shipping to now, but never earlier than 7 days after payment, and never
    // later than it already was. The old row goes and the new one takes its place.
    const paidMs = Date.parse(text(order, "paidAt") || text(order, "createdAt")), was = text(order, "releaseAfter");
    const floor = new Date((Number.isFinite(paidMs) ? paidMs : clock()) + MIN_RELEASE_DAYS_AFTER_PAYMENT * DAY).toISOString();
    let releaseAfter = floor > at ? floor : at;
    if (was && was < releaseAfter) releaseAfter = was;
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :received, receivedAt = :at, releaseAfter = :r, updatedAt = :at", ConditionExpression: "#s = :shipped AND buyerId = :me", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":received": S("received"), ":shipped": S("shipped"), ":me": S(userId), ":at": S(at), ":r": S(releaseAfter) } } },
        ...(was && was !== releaseAfter ? [{ Delete: { TableName: tableName, Key: releaseKey(was, orderId) } }] : []),
        { Put: { TableName: tableName, Item: { ...releaseKey(releaseAfter, orderId), orderId: S(orderId) } } }
      ] }));
    } catch { return json(409, { error: "You already said it arrived." }, headers); }
    await tell("shop_arrived", order, at);
    return json(200, { order: view({ ...order, status: S("received"), receivedAt: S(at), releaseAfter: S(releaseAfter) }, "buyer") }, headers);
  }

  async function route(event) {
    const method = event?.requestContext?.http?.method || "", path = event?.rawPath || "";
    let match = path.match(/^\/marketplace\/bazaar\/([a-f0-9-]{36})\/checkout$/i);
    if (match && method === "POST") return checkout(event, match[1].toLowerCase());
    if (path === "/marketplace/purchases" && method === "GET") return list(event, "buyer");
    if (path === "/marketplace/sales" && method === "GET") return list(event, "seller");
    match = path.match(/^\/marketplace\/purchases\/([a-f0-9-]{36})$/i);
    if (match && method === "GET") return one(event, match[1].toLowerCase());
    match = path.match(/^\/marketplace\/purchases\/([a-f0-9-]{36})\/received$/i);
    if (match && method === "POST") return received(event, match[1].toLowerCase());
    match = path.match(/^\/marketplace\/sales\/([a-f0-9-]{36})\/ship$/i);
    if (match && method === "POST") return ship(event, match[1].toLowerCase());
    return null;
  }
  route.stripeEvent = stripeEvent;
  return route;
}

// The seller's bell notice for a sale (feed-enhancements.js words it, kind "shop_sale"). One per order, 90 days.
export const SALE_NOTICE_TYPE = "shop_sale";
export function saleNotice({ tableName, email, orderId, title, quantity, at }) {
  const address = String(email || "").trim().toLowerCase(), count = Number(quantity);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !ID.test(String(orderId || "")) || !Number.isInteger(count) || count < 1) return null;
  const createdAt = at || new Date().toISOString();
  return {
    TableName: tableName,
    Item: { userEmail: S(address), eventId: S(`${SALE_NOTICE_TYPE}#${orderId}`), type: S(SALE_NOTICE_TYPE), title: S(String(title || "").slice(0, 120)), quantity: N(count), createdAt: S(createdAt), read: { BOOL: false }, expiresAt: N(Math.floor(Date.parse(createdAt) / 1000) + 90 * 86400) },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export function saleNoticeFields(item) {
  if (item?.type?.S !== SALE_NOTICE_TYPE) return {};
  return { title: item.title?.S || "", quantity: Math.max(1, Number(item.quantity?.N || 1)), name: "DanzStak", memberId: "", picture: "" };
}
