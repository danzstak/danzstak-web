// Ticket payouts (task 01, STRIPE-LIVE: needed before Stripe goes live on 21 Dec). The hourly schedule pays promoters
// from the ticket money DanzStak is holding, once the hold is over: 3 days after the event ends (ticket-orders.mjs
// releaseAfter). The promoter gets the full ticket price (the order's payoutCents); the buyer paid DanzStak's fee on top,
// and that fee stays with DanzStak and pays Stripe. The money moves as a Stripe transfer from the order's own charge
// (separate charges and transfers), with an idempotency key per order and a conditional update, so a run that repeats
// can never pay twice. Never paid out: a disputed or refunded order, an order whose event was cancelled, an order
// without a charge, or a promoter Stripe doesn't report as verified (that order waits and is tried again next hour).
// An order is paid out only in the Stripe mode it was paid in, exactly like Bazaar payouts (shop-release.mjs).
// The hold follows the event as it is now, not as it was at checkout: an event moved to a later
// date moves its orders' payout with it, and an event taken off sale (back to draft) is not paid out while it stays so.
import { sellerPayoutKey, sellerReady, stripeKeyEnvironment } from "./payouts.mjs";
import { releaseAfter as eventReleaseAfter } from "./ticket-orders.mjs";

const S = value => ({ S: String(value) });
const N = value => ({ N: String(value) });
const text = (item, name) => item?.[name]?.S || "";
const num = (item, name) => { const value = Number(item?.[name]?.N); return Number.isFinite(value) ? value : 0; };
const ID = /^[a-f0-9-]{36}$/i;
const PAYMENT_INTENT = /^pi_[A-Za-z0-9]{8,64}$/;
export const TICKET_RELEASE_BATCH = 10;

export function ticketOrderKey(orderId) { return { pk: S(`ORDER#${orderId}`), sk: S("META") }; }
export function ticketReleaseKey(releaseAfter, orderId) { return { pk: S("TICKET_RELEASE"), sk: S(`${releaseAfter}#${orderId}`) }; }
// Stripe names the payment on a dispute; this row finds the ticket order from it (Bazaar has its own, sk SHOP_ORDER).
export function ticketPaymentKey(paymentIntent) { return { pk: S(`PI#${paymentIntent}`), sk: S("TICKET_ORDER") }; }
export function validPaymentIntent(value) { return PAYMENT_INTENT.test(String(value || "")); }

function form(data, prefix = "", out = new URLSearchParams()) {
  for (const [key, value] of Object.entries(data)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (value === undefined || value === null) continue;
    if (typeof value === "object") form(value, name, out); else out.append(name, String(value));
  }
  return out;
}

export const UNPUBLISHED_RECHECK_HOURS = 24;

export function createTicketRelease({ db, commands, tableName, getStripeKey, paused = async () => false, fetchImpl = fetch, clock = Date.now, env = process.env }) {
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

  // One order: returns what happened, for the counts in the log (never a name or an amount per member).
  async function releaseOne(row) {
    const orderId = text(row, "orderId");
    if (!ID.test(orderId)) { await drop({ pk: row.pk, sk: row.sk }); return "bad"; }
    const order = await get(ticketOrderKey(orderId));
    // Only held ticket orders are paid; anything else (released, disputed, refunded) leaves the queue. A dispute that is
    // won puts its own row back.
    if (!order || text(order, "entityType") !== "ticket_order" || text(order, "status") !== "held" || text(order, "releaseAfter") !== row.sk.S.slice(0, row.sk.S.lastIndexOf("#"))) { await drop({ pk: row.pk, sk: row.sk }); return "skipped"; }
    // A cancelled event's ticket money goes back to the buyers, never to the promoter: the row leaves the queue and the
    // order stays held for the refund.
    const event = await get({ pk: S(`EVENT#${text(order, "eventId")}`), sk: S("META") });
    if (text(event, "status") === "cancelled") { await drop({ pk: row.pk, sk: row.sk }); return "cancelled"; }
    // The payout waits for the event as it stands today: moved later, the order's date moves too; not published (taken
    // back to draft), it is looked at again a day later. Both move the order's own row, so a waiting order never blocks
    // the ones behind it in the queue.
    const was = text(order, "releaseAfter");
    const current = Date.parse(text(event, "endsAt") || text(event, "startsAt")) ? eventReleaseAfter({ startsAt: text(event, "startsAt"), endsAt: text(event, "endsAt") }) : "";
    if (current && current > was) return reschedule(orderId, was, current);
    if (text(event, "status") !== "published") return reschedule(orderId, was, new Date(clock() + UNPUBLISHED_RECHECK_HOURS * 3600000).toISOString());
    // A paused promoter (spec 49 part 2) is not paid while the pause lasts.
    if (await paused(text(order, "organizerId"))) return "waiting";
    // STRIPE-LIVE: an order is paid out with the key of the mode it was paid in (no environment = test). A test order can
    // never move real money, so on a live key its row leaves the queue; a live order waits through any return to test.
    const environment = stripeKeyEnvironment(await getStripeKey().catch(() => "")), paidIn = text(order, "environment") || "test";
    if (paidIn !== environment) { if (paidIn === "test" && env.MARKETPLACE_PAYOUTS_LIVE === "approved") await drop({ pk: row.pk, sk: row.sk }); return "otherMode"; }
    const promoter = await get(sellerPayoutKey(text(order, "organizerId"), environment));
    if (!sellerReady(promoter, environment)) return "waiting";
    const amount = num(order, "payoutCents");
    if (!Number.isInteger(amount) || amount < 1 || amount !== num(order, "subtotalCents") || amount > num(order, "amountTotal")) { console.error("Ticket payout amount refused", orderId); return "refused"; }
    const paymentIntent = await stripe("GET", `/v1/payment_intents/${encodeURIComponent(text(order, "paymentIntent"))}?expand[]=latest_charge`);
    const charge = paymentIntent?.latest_charge && typeof paymentIntent.latest_charge === "object" ? paymentIntent.latest_charge : null;
    if (paymentIntent?.status !== "succeeded" || !/^(ch|py)_[A-Za-z0-9]{8,64}$/.test(String(charge?.id || ""))) return "waiting";
    // A charge the bank is disputing waits (the dispute event freezes the order); money already given back is never paid out.
    if (charge.disputed === true) return "waiting";
    // A full refund whose event never arrived closes the order here too.
    if (charge.refunded === true) await refund({ type: "charge.refunded", data: { object: { ...charge, payment_intent: text(order, "paymentIntent"), livemode: environment === "live" } } });
    if (charge.refunded === true || Number(charge.amount_refunded || 0) > 0) { await drop({ pk: row.pk, sk: row.sk }); return "refunded"; }
    const transfer = await stripe("POST", "/v1/transfers", {
      amount, currency: "usd", destination: text(promoter, "accountId"), transfer_group: `ORDER_${orderId}`, source_transaction: charge.id,
      metadata: { danzstak_order: orderId, danzstak_kind: "ticket_payout" }
    }, `ticket-release-${orderId}`);
    const at = new Date(clock()).toISOString();
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: tableName, Key: ticketOrderKey(orderId), UpdateExpression: "SET #s = :released, transferId = :t, releasedAt = :at, releasedCents = :amt, updatedAt = :at", ConditionExpression: "#s = :held", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":released": S("released"), ":held": S("held"), ":t": S(String(transfer?.id || "").slice(0, 80)), ":at": S(at), ":amt": N(amount) } } },
      { Delete: { TableName: tableName, Key: { pk: row.pk, sk: row.sk } } }
    ] }));
    return "released";
  }

  // Moves a held order's payout date (and its queue row) to a later one. The order must still be held on the date the
  // row was for, so a run that repeats, or a dispute that arrives meanwhile, never leaves two rows or pays early.
  async function reschedule(orderId, was, due) {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: tableName, Key: ticketOrderKey(orderId), UpdateExpression: "SET releaseAfter = :due, updatedAt = :at", ConditionExpression: "#s = :held AND releaseAfter = :was", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":due": S(due), ":at": S(new Date(clock()).toISOString()), ":held": S("held"), ":was": S(was) } } },
      { Delete: { TableName: tableName, Key: ticketReleaseKey(was, orderId) } },
      { Put: { TableName: tableName, Item: { ...ticketReleaseKey(due, orderId), orderId: S(orderId) } } }
    ] }));
    return "moved";
  }

  // Due rows only (sorted by date); stops before the deadline and carries on next hour.
  async function releaseDue({ deadline = Date.now() + 10000 } = {}) {
    const counts = { released: 0, waiting: 0, moved: 0, skipped: 0, cancelled: 0, refunded: 0, refused: 0, bad: 0, otherMode: 0, failed: 0 };
    const now = new Date(clock()).toISOString();
    const result = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "pk = :pk AND sk <= :now", ExpressionAttributeValues: { ":pk": S("TICKET_RELEASE"), ":now": S(`${now}#~`) }, Limit: TICKET_RELEASE_BATCH, ConsistentRead: true }));
    for (const row of result.Items || []) {
      if (Date.now() > deadline - 2000) break;
      try { counts[await releaseOne(row)] += 1; }
      catch (error) { counts.failed += 1; if (error?.code !== "testing") console.error("Ticket payout failed", { code: String(error?.code || error?.name || "error").slice(0, 40) }); }
    }
    return counts;
  }

  // A card dispute on a ticket order freezes it: it is never paid out while one is open. A won dispute puts it back on
  // its release date (never earlier than now); a lost one keeps it closed (the bank took the money back). Returns false
  // when the payment isn't a ticket order, so Bazaar's own dispute handling can look at it.
  async function dispute(payload) {
    const object = payload?.data?.object || {};
    const paymentIntent = String(object.payment_intent || "");
    if (!validPaymentIntent(paymentIntent)) return false;
    const orderId = text(await get(ticketPaymentKey(paymentIntent)), "orderId");
    if (!ID.test(orderId)) return false;
    const order = await get(ticketOrderKey(orderId));
    if (!order || text(order, "entityType") !== "ticket_order") return false;
    const status = text(order, "status"), at = new Date(clock()).toISOString(), disputeId = String(object.id || "").slice(0, 80);
    if (payload.type === "charge.dispute.created") {
      if (!["held", "released"].includes(status)) return true;
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Update: { TableName: tableName, Key: ticketOrderKey(orderId), UpdateExpression: "SET #s = :disputed, statusBeforeDispute = :was, disputeId = :d, disputedAt = :at, updatedAt = :at", ConditionExpression: "#s = :was", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":disputed": S("disputed"), ":was": S(status), ":d": S(disputeId), ":at": S(at) } } },
          ...(status === "held" && text(order, "releaseAfter") ? [{ Delete: { TableName: tableName, Key: ticketReleaseKey(text(order, "releaseAfter"), orderId) } }] : [])
        ] }));
      } catch {}
      return true;
    }
    if (payload.type === "charge.dispute.closed" && status === "disputed") {
      const won = object.status === "won", was = text(order, "statusBeforeDispute");
      const back = won && ["held", "released"].includes(was) ? was : "dispute_lost";
      const due = back === "held" ? (text(order, "releaseAfter") > at ? text(order, "releaseAfter") : at) : "";
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Update: { TableName: tableName, Key: ticketOrderKey(orderId), UpdateExpression: "SET #s = :back, disputeClosedAt = :at, updatedAt = :at" + (due ? ", releaseAfter = :due" : ""), ConditionExpression: "#s = :disputed", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":back": S(back), ":disputed": S("disputed"), ":at": S(at), ...(due ? { ":due": S(due) } : {}) } } },
          ...(due ? [{ Put: { TableName: tableName, Item: { ...ticketReleaseKey(due, orderId), orderId: S(orderId) } } }] : [])
        ] }));
      } catch {}
      return true;
    }
    return true;
  }

  // A full refund closes the order: its tickets stop opening the door, the ones nobody used go back on sale, and the promoter
  // is never paid for it. Part of the money back leaves the tickets alone (the payout job sees the charge and doesn't pay).
  // Returns false when the payment isn't a ticket order. A write that fails throws, so Stripe sends the event again.
  async function refund(payload) {
    const charge = payload?.data?.object || {}, paymentIntent = String(charge.payment_intent || "");
    if (payload?.type !== "charge.refunded" || !validPaymentIntent(paymentIntent)) return false;
    const orderId = text(await get(ticketPaymentKey(paymentIntent)), "orderId");
    if (!ID.test(orderId)) return false;
    const order = await get(ticketOrderKey(orderId));
    if (!order || text(order, "entityType") !== "ticket_order") return false;
    const status = text(order, "status"), at = new Date(clock()).toISOString();
    if (charge.refunded !== true || (charge.livemode === true ? "live" : "test") !== (text(order, "environment") || "test") || !["held", "released", "disputed"].includes(status)) return true;
    const eventId = text(order, "eventId"), tierKey = { pk: S(`EVENT#${eventId}`), sk: S(`TIER#${text(order, "tierId")}`) };
    const [tier, ...found] = await Promise.all([get(tierKey), ...(order.ticketCodes?.L || []).map(code => get({ pk: S(`EVENT#${eventId}`), sk: S(`TICKET#${code.S}`) }))]);
    const tickets = found.filter(ticket => ["valid", "checked_in"].includes(text(ticket, "status"))), unused = tickets.filter(ticket => text(ticket, "status") === "valid").length;
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: tableName, Key: ticketOrderKey(orderId), UpdateExpression: "SET #s = :refunded, statusBeforeRefund = :was, refundedAt = :at, updatedAt = :at", ConditionExpression: "#s = :was", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":refunded": S("refunded"), ":was": S(status), ":at": S(at) } } },
      ...(text(order, "releaseAfter") ? [{ Delete: { TableName: tableName, Key: ticketReleaseKey(text(order, "releaseAfter"), orderId) } }] : []),
      ...tickets.map(ticket => ({ Update: { TableName: tableName, Key: { pk: ticket.pk, sk: ticket.sk }, UpdateExpression: "SET #s = :refunded, refundedAt = :at", ConditionExpression: "#s = :was", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":refunded": S("refunded"), ":was": S(text(ticket, "status")), ":at": S(at) } } })),
      ...(tier && unused ? [{ Update: { TableName: tableName, Key: tierKey, UpdateExpression: "SET sold = sold - :q", ConditionExpression: "sold >= :q", ExpressionAttributeValues: { ":q": N(unused) } } }] : [])
    ] }));
    if (text(order, "transferId")) console.error("Ticket order refunded after its payout", orderId);
    return true;
  }

  return { releaseDue, releaseOne, dispute, refund };
}
