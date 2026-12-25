// Bazaar payouts (queue row PAYOUT, part 2a). Stripe Test Mode only until the owner approves live keys
// (MARKETPLACE_PAYOUTS_LIVE=approved; STRIPE-LIVE). An order is paid out only in the Stripe mode it was paid in.
// The hourly schedule pays sellers for orders whose hold is over: the buyer said it arrived, or 21 days passed since
// shipping with no problem opened. The seller gets their full price plus their shipping (orderTotals.payoutCents);
// DanzStak's fee stays with DanzStak and pays Stripe. The money moves as a Stripe transfer from the order's own charge
// (separate charges and transfers), with an idempotency key per order, so a run that repeats can never pay twice.
// Never paid out: a disputed or refunded order, an order without a charge, a paused seller, or a seller Stripe doesn't
// report as verified (a paused or unverified seller's order waits and is tried again next hour).
import { orderKey, releaseKey } from "./shop-orders.mjs";
import { sellerPayoutKey, sellerReady, stripeKeyEnvironment } from "./payouts.mjs";

const S = value => ({ S: String(value) });
const N = value => ({ N: String(value) });
const text = (item, name) => item?.[name]?.S || "";
const num = (item, name) => { const value = Number(item?.[name]?.N); return Number.isFinite(value) ? value : 0; };
const ID = /^[a-f0-9-]{36}$/i;
const ACCOUNT = /^acct_[A-Za-z0-9]{8,64}$/;
export const RELEASE_BATCH = 10;
const RELEASABLE = new Set(["shipped", "received"]);

function form(data, prefix = "", out = new URLSearchParams()) {
  for (const [key, value] of Object.entries(data)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (value === undefined || value === null) continue;
    if (typeof value === "object") form(value, name, out); else out.append(name, String(value));
  }
  return out;
}

export function createShopRelease({ db, commands, tableName, getStripeKey, refund = async () => false, paused = async () => false, fetchImpl = fetch, clock = Date.now, env = process.env }) {
  const { GetItemCommand, QueryCommand, TransactWriteItemsCommand, DeleteItemCommand } = commands;
  const get = async key => (await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }))).Item;
  const drop = key => db.send(new DeleteItemCommand({ TableName: tableName, Key: key })).catch(() => {});

  async function stripe(method, path, data, idempotencyKey) {
    const key = await getStripeKey();
    if (!/^sk_test_|^rk_test_/.test(key || "") && env.MARKETPLACE_PAYOUTS_LIVE !== "approved") throw Object.assign(new Error("Payouts are in testing."), { code: "testing" });
    const response = await fetchImpl("https://api.stripe.com" + path, { method, headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) }, body: data ? form(data).toString() : undefined });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error("Stripe request failed."), { code: result?.error?.code || "stripe" });
    return result;
  }

  // One order: returns what happened, for the counts in the log (never a name, address or amount per member).
  async function releaseOne(row) {
    const orderId = text(row, "orderId");
    if (!ID.test(orderId)) { await drop({ pk: row.pk, sk: row.sk }); return "bad"; }
    const order = await get(orderKey(orderId));
    const status = text(order, "status");
    // Closed or frozen orders leave the queue; a dispute that is won puts its own row back.
    if (!order || !RELEASABLE.has(status) || text(order, "releaseAfter") !== row.sk.S.slice(0, row.sk.S.lastIndexOf("#"))) { await drop({ pk: row.pk, sk: row.sk }); return "skipped"; }
    // STRIPE-LIVE: an order is paid out with the key of the mode it was paid in (no environment = test). A test order can
    // never move real money, so on a live key its row leaves the queue; a live order waits through any return to test.
    const environment = stripeKeyEnvironment(await getStripeKey().catch(() => "")), paidIn = text(order, "environment") || "test";
    if (paidIn !== environment) { if (paidIn === "test" && env.MARKETPLACE_PAYOUTS_LIVE === "approved") await drop({ pk: row.pk, sk: row.sk }); return "otherMode"; }
    // A paused seller (spec 49 part 2) can't sell, so their held money waits until the owner lifts the pause.
    if (await paused(text(order, "sellerId"))) return "waiting";
    const seller = await get(sellerPayoutKey(text(order, "sellerId"), environment));
    if (!sellerReady(seller, environment)) return "waiting";
    const amount = num(order, "payoutCents");
    if (!Number.isInteger(amount) || amount < 1 || amount > num(order, "amountTotal")) { console.error("Shop payout amount refused", orderId); return "refused"; }
    const paymentIntent = await stripe("GET", `/v1/payment_intents/${encodeURIComponent(text(order, "paymentIntent"))}?expand[]=latest_charge`);
    const charge = paymentIntent?.latest_charge && typeof paymentIntent.latest_charge === "object" ? paymentIntent.latest_charge : null;
    if (paymentIntent?.status !== "succeeded" || !/^(ch|py)_[A-Za-z0-9]{8,64}$/.test(String(charge?.id || ""))) return "waiting";
    // The same rules as ticket payouts: a charge the bank is disputing waits, and money already given back is never paid out.
    // A full refund whose event never arrived closes the order here too.
    if (charge.disputed === true) return "waiting";
    if (charge.refunded === true) await refund({ type: "charge.refunded", data: { object: { ...charge, payment_intent: text(order, "paymentIntent"), livemode: environment === "live" } } });
    if (charge.refunded === true || Number(charge.amount_refunded || 0) > 0) { await drop({ pk: row.pk, sk: row.sk }); return "refunded"; }
    const transfer = await stripe("POST", "/v1/transfers", {
      amount, currency: "usd", destination: text(seller, "accountId"), transfer_group: `ORDER_${orderId}`, source_transaction: charge.id,
      metadata: { danzstak_order: orderId, danzstak_kind: "shop_payout" }
    }, `shop-release-${orderId}`);
    const at = new Date(clock()).toISOString();
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: tableName, Key: orderKey(orderId), UpdateExpression: "SET #s = :released, transferId = :t, releasedAt = :at, releasedCents = :amt, updatedAt = :at", ConditionExpression: "#s = :was", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":released": S("released"), ":was": S(status), ":t": S(String(transfer?.id || "").slice(0, 80)), ":at": S(at), ":amt": N(amount) } } },
      { Delete: { TableName: tableName, Key: { pk: row.pk, sk: row.sk } } }
    ] }));
    return "released";
  }

  // Due rows only (sorted by date); stops before the deadline and carries on next hour.
  async function releaseDue({ deadline = Date.now() + 10000 } = {}) {
    const counts = { released: 0, waiting: 0, skipped: 0, refunded: 0, refused: 0, bad: 0, otherMode: 0, failed: 0 };
    const now = new Date(clock()).toISOString();
    const result = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "pk = :pk AND sk <= :now", ExpressionAttributeValues: { ":pk": S("SHOP_RELEASE"), ":now": S(`${now}#~`) }, Limit: RELEASE_BATCH, ConsistentRead: true }));
    for (const row of result.Items || []) {
      if (Date.now() > deadline - 2000) break;
      try { counts[await releaseOne(row)] += 1; }
      catch (error) { counts.failed += 1; if (error?.code !== "testing") console.error("Shop payout failed", { code: String(error?.code || error?.name || "error").slice(0, 40) }); }
    }
    return counts;
  }

  return { releaseDue, releaseOne };
}
