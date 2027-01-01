"use strict";
// Ticket payouts (task 01; STRIPE-LIVE): ticket-release.mjs + the dispute and queue hooks in ticket-orders.mjs. Orders are
// paid through the real signed ticket webhook on the in-memory table, then the hourly job runs against a Stripe stand-in.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const { table, commands } = require("./tools/test-support/dynamo-fake.cjs");

(async () => {
  const tickets = await import("./infrastructure/auth-api/ticket-orders.mjs");
  const release = await import("./infrastructure/auth-api/ticket-release.mjs");
  const S = v => ({ S: String(v) }), N = v => ({ N: String(v) });
  const db = table();
  const promoter = "promoter-1234", buyer = "buyer-123456";
  const eventId = "11111111-1111-4111-8111-111111111111", tierId = "22222222-2222-4222-8222-222222222222";
  const endsAt = "2026-12-20T04:00:00.000Z", releaseAfter = "2026-12-23T04:00:00.000Z";
  db.put({ pk: S(`EVENT#${eventId}`), sk: S("META"), status: S("published"), ticketSalesEnabled: { BOOL: true }, namedTickets: { BOOL: false }, organizerId: S(promoter), startsAt: S("2026-12-19T22:00:00.000Z"), endsAt: S(endsAt), title: S("Winter Gig") });
  db.put({ pk: S(`EVENT#${eventId}`), sk: S(`TIER#${tierId}`), status: S("on_sale"), capacity: N(500), sold: N(0), reserved: N(100), priceCents: N(1250), name: S("GA") });
  db.put({ pk: S(`SELLER#${promoter}`), sk: S("PAYOUTS"), accountId: S("acct_test12345678"), status: S("active") });

  let clockMs = Date.parse("2026-12-15T10:00:00Z");
  const clock = () => clockMs;
  let transfers = [], refundedPi = new Set(), disputedPi = new Set(), fullyRefunded = new Set();
  const fetchImpl = async (url, options) => {
    if (url.includes("/v1/payment_intents/")) {
      const pi = decodeURIComponent(url.split("/v1/payment_intents/")[1].split("?")[0]);
      assert.match(url, /expand\[\]=latest_charge/, "the charge comes back with the payment, to see refunds and disputes");
      return { ok: true, json: async () => ({ id: pi, status: "succeeded", latest_charge: { id: `ch_${pi.slice(3)}`, refunded: fullyRefunded.has(pi), amount_refunded: refundedPi.has(pi) ? 500 : 0, disputed: disputedPi.has(pi) } }) };
    }
    if (url.endsWith("/v1/transfers")) {
      transfers.push({ form: new URLSearchParams(options.body), key: options.headers["Idempotency-Key"], auth: options.headers.Authorization });
      return { ok: true, json: async () => ({ id: `tr_test${String(transfers.length).padStart(8, "0")}` }) };
    }
    throw new Error("unexpected Stripe call " + url);
  };
  const secret = "whsec_tickets";
  const pausedPromoters = new Set();
  const releaser = (key = "sk_test_abc", env = {}) => release.createTicketRelease({ db, commands, tableName: "T", getStripeKey: async () => key, paused: async id => pausedPromoters.has(id), fetchImpl, clock, env });
  const hooks = tickets.createTicketOrders({ db, commands, authenticate: async () => "", corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_test_abc", getWebhookSecret: async () => secret, emailForUser: async () => "", sendTicketEmail: async () => {}, renderQr: async () => Buffer.from(""), ticketDispute: payload => releaser().dispute(payload), ticketRefund: payload => releaser().refund(payload), fetchImpl, clock });
  const signed = payload => { const raw = JSON.stringify(payload), ts = Math.floor(clockMs / 1000); return { requestContext: { http: { method: "POST" } }, rawPath: "/marketplace/stripe/webhook", headers: { "stripe-signature": `t=${ts},v1=${crypto.createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex")}` }, body: raw }; };
  const job = (key, env) => releaser(key, env).releaseDue({ deadline: Date.now() + 60000 });
  const order = id => db.get(release.ticketOrderKey(id));
  const queued = () => [...db.rows.values()].filter(row => row.pk.S === "TICKET_RELEASE").map(row => row.orderId.S).sort();

  // Two $12.50 tickets: $25.00 to the promoter, $2.50 fee on top for DanzStak, $27.50 paid.
  let n = 0;
  async function paidOrder({ environment = "test", livemode = false } = {}) {
    const orderId = crypto.randomUUID(), pi = `pi_test${String(++n).padStart(8, "0")}`;
    db.put({ ...release.ticketOrderKey(orderId), entityType: S("ticket_order"), environment: S(environment), orderId: S(orderId), eventId: S(eventId), tierId: S(tierId), buyerId: S(buyer), organizerId: S(promoter), quantity: N(2), unitCents: N(1250), subtotalCents: N(2500), feeCents: N(250), totalCents: N(2750), payoutCents: N(2500), currency: S("usd"), named: { BOOL: false }, attendees: { L: [] }, status: S("pending"), releaseAfter: S(releaseAfter), createdAt: S("2026-12-15T10:00:00.000Z") });
    const answer = await hooks(signed({ type: "checkout.session.completed", data: { object: { livemode, metadata: { danzstak_order: orderId, danzstak_kind: "event_tickets" }, payment_status: "paid", currency: "usd", amount_total: 2750, payment_intent: pi } } }));
    assert.equal(answer.statusCode, 200);
    assert.equal(order(orderId).status.S, "held", "paid tickets are held");
    return { orderId, pi };
  }

  // Paying queues the held money for its release date (3 days after the event ends) and links the payment to the order.
  const a = await paidOrder();
  assert.deepEqual(queued(), [a.orderId]);
  assert.ok(db.get(release.ticketReleaseKey(releaseAfter, a.orderId)), "the row is due 3 days after the event ends");
  assert.equal(db.get(release.ticketPaymentKey(a.pi)).orderId.S, a.orderId, "a dispute can find the order from its payment");

  // Nothing is paid before the release date.
  let counts = await job();
  assert.equal(counts.released, 0);
  assert.equal(transfers.length, 0, "no money moves before 3 days after the event");

  // After it: the promoter's own account gets the full ticket price, from the order's own charge, once.
  clockMs = Date.parse("2026-12-23T05:00:00Z");
  counts = await job();
  assert.equal(counts.released, 1);
  assert.equal(transfers.length, 1);
  const t = transfers[0];
  assert.equal(t.form.get("amount"), "2500", "the promoter gets payoutCents: the full ticket price, never the fee");
  assert.equal(t.form.get("currency"), "usd");
  assert.equal(t.form.get("destination"), "acct_test12345678");
  assert.equal(t.form.get("source_transaction"), `ch_${a.pi.slice(3)}`, "paid from the order's own charge");
  assert.equal(t.form.get("transfer_group"), `ORDER_${a.orderId}`);
  assert.equal(t.form.get("metadata[danzstak_kind]"), "ticket_payout");
  assert.equal(t.key, `ticket-release-${a.orderId}`, "one idempotency key per order: Stripe never pays twice");
  assert.equal(order(a.orderId).status.S, "released");
  assert.equal(order(a.orderId).releasedCents.N, "2500");
  assert.deepEqual(queued(), [], "a paid order leaves the queue");

  // Never twice: another run pays nothing, and a stray copy of the row is dropped because the order is no longer held.
  counts = await job();
  assert.equal(counts.released, 0);
  db.put({ ...release.ticketReleaseKey(releaseAfter, a.orderId), orderId: S(a.orderId) });
  counts = await job();
  assert.equal(counts.skipped, 1);
  assert.equal(transfers.length, 1, "a released order is never paid again");

  // A promoter Stripe hasn't verified waits; the row stays and is paid once they are verified.
  const b = await paidOrder();
  db.put({ pk: S(`SELLER#${promoter}`), sk: S("PAYOUTS"), accountId: S("acct_test12345678"), status: S("onboarding") });
  counts = await job();
  assert.equal(counts.waiting, 1);
  assert.equal(transfers.length, 1);
  assert.deepEqual(queued(), [b.orderId], "it waits in the queue");
  db.put({ pk: S(`SELLER#${promoter}`), sk: S("PAYOUTS"), accountId: S("acct_test12345678"), status: S("active") });
  counts = await job();
  assert.equal(counts.released, 1);
  assert.equal(transfers.length, 2);

  // A card dispute freezes the order and takes it out of the queue; a won dispute puts it back; a lost one closes it.
  clockMs = Date.parse("2026-12-16T10:00:00Z");
  const c = await paidOrder(), d = await paidOrder();
  for (const o of [c, d]) {
    const r = await hooks(signed({ type: "charge.dispute.created", data: { object: { id: `dp_${o.pi.slice(3)}`, payment_intent: o.pi } } }));
    assert.equal(r.statusCode, 200);
    assert.equal(order(o.orderId).status.S, "disputed");
    assert.equal(order(o.orderId).statusBeforeDispute.S, "held");
  }
  assert.deepEqual(queued(), [], "a disputed order is never in the queue");
  clockMs = Date.parse("2026-12-24T10:00:00Z");
  counts = await job();
  assert.equal(transfers.length, 2, "nothing is paid while a dispute is open");
  await hooks(signed({ type: "charge.dispute.closed", data: { object: { id: `dp_${c.pi.slice(3)}`, payment_intent: c.pi, status: "won" } } }));
  await hooks(signed({ type: "charge.dispute.closed", data: { object: { id: `dp_${d.pi.slice(3)}`, payment_intent: d.pi, status: "lost" } } }));
  assert.equal(order(c.orderId).status.S, "held", "a won dispute puts the order back");
  assert.equal(order(d.orderId).status.S, "dispute_lost", "a lost dispute closes it");
  assert.deepEqual(queued(), [c.orderId], "the won one is due again (never earlier than now)");
  counts = await job();
  assert.equal(counts.released, 1);
  assert.equal(transfers.at(-1).form.get("transfer_group"), `ORDER_${c.orderId}`);
  assert.equal(order(d.orderId).status.S, "dispute_lost");

  // A charge the bank is disputing (event not yet arrived) waits; money already refunded is never paid out.
  const e = await paidOrder(), f = await paidOrder();
  clockMs = Date.parse("2026-12-25T10:00:00Z");
  disputedPi.add(e.pi); refundedPi.add(f.pi);
  const before = transfers.length;
  counts = await job();
  assert.equal(counts.waiting, 1);
  assert.equal(counts.refunded, 1);
  assert.equal(transfers.length, before, "no transfer for a disputed or refunded charge");
  assert.deepEqual(queued(), [e.orderId], "the disputed one waits, the refunded one leaves the queue");
  disputedPi.delete(e.pi);
  counts = await job();
  assert.equal(counts.released, 1);

  // A full refund closes the order: its tickets stop opening the door, the unused ones go back on sale, the promoter isn't paid.
  const refund = (pi, extra = {}) => hooks(signed({ type: "charge.refunded", data: { object: { id: `ch_${pi.slice(3)}`, payment_intent: pi, refunded: true, livemode: false, ...extra } } }));
  const passes = o => order(o.orderId).ticketCodes.L.map(code => db.get({ pk: S(`EVENT#${eventId}`), sk: S(`TICKET#${code.S}`) }));
  const sold = () => Number(db.get({ pk: S(`EVENT#${eventId}`), sk: S(`TIER#${tierId}`) }).sold.N);
  const door = tickets.createTicketOrders({ db, commands, authenticate: async () => promoter, corsHeaders: () => ({ "access-control-allow-origin": "x" }), tableName: "T", getStripeKey: async () => "sk_test_abc", clock });
  const checkIn = code => door({ requestContext: { http: { method: "POST" } }, rawPath: `/marketplace/events/${eventId}/door/${code}`, headers: {} });
  const r1 = await paidOrder(), soldBefore = sold(), [used, unused] = passes(r1).map(ticket => ticket.code.S);
  assert.equal((await checkIn(used)).statusCode, 200);
  await refund(r1.pi, { refunded: false, amount_refunded: 100 });
  await refund(r1.pi, { livemode: true });
  assert.equal(order(r1.orderId).status.S, "held", "part of the money back, or a refund in the other mode, changes nothing");
  assert.equal((await refund(r1.pi)).statusCode, 200);
  assert.equal(order(r1.orderId).status.S, "refunded");
  assert.deepEqual(passes(r1).map(ticket => ticket.status.S), ["refunded", "refunded"]);
  assert.equal((await checkIn(unused)).statusCode, 409, "a refunded ticket doesn't open the door");
  assert.equal(sold(), soldBefore - 1, "only the ticket nobody used goes back on sale");
  assert.ok(!queued().includes(r1.orderId), "the promoter is never paid for it");
  await refund(r1.pi);
  assert.equal(sold(), soldBefore - 1, "the same event twice changes nothing");
  // The event never arrived: the payout job closes the order the same way.
  const r2 = await paidOrder(), beforeRefund = transfers.length; fullyRefunded.add(r2.pi);
  assert.equal((await job()).refunded, 1);
  assert.equal(transfers.length, beforeRefund);
  assert.deepEqual([order(r2.orderId).status.S, ...passes(r2).map(ticket => ticket.status.S)], ["refunded", "refunded", "refunded"]);

  // A cancelled event's money goes back to buyers, never to the promoter.
  const g = await paidOrder();
  db.put({ ...db.get({ pk: S(`EVENT#${eventId}`), sk: S("META") }), status: S("cancelled") });
  const beforeCancel = transfers.length;
  counts = await job();
  assert.equal(counts.cancelled, 1);
  assert.equal(transfers.length, beforeCancel);
  assert.equal(order(g.orderId).status.S, "held", "the order stays held for the refund");
  assert.deepEqual(queued(), []);
  db.put({ ...db.get({ pk: S(`EVENT#${eventId}`), sk: S("META") }), status: S("published") });

  // The hold follows the event as it is now, not as it was at checkout. Moved to a later date
  // after tickets sold, the payout moves too: 3 days after the new end, never on the old date.
  const eventKey = { pk: S(`EVENT#${eventId}`), sk: S("META") }, original = db.get(eventKey);
  const moved = await paidOrder();
  db.put({ ...original, startsAt: S("2027-01-09T22:00:00.000Z"), endsAt: S("2027-01-10T04:00:00.000Z") });
  const beforeMove = transfers.length;
  counts = await job();
  assert.equal(counts.moved, 1, "a postponed event moves the payout date");
  assert.equal(transfers.length, beforeMove, "nothing is paid on the old date");
  assert.equal(order(moved.orderId).releaseAfter.S, "2027-01-13T04:00:00.000Z", "3 days after the new end");
  assert.ok(db.get(release.ticketReleaseKey("2027-01-13T04:00:00.000Z", moved.orderId)), "the queue row moves with it");
  assert.ok(!db.get(release.ticketReleaseKey(releaseAfter, moved.orderId)), "and the old row is gone");
  assert.equal((await job()).released, 0, "a second run before the new date pays nothing");
  assert.equal(transfers.length, beforeMove);
  const keepClock = clockMs;
  clockMs = Date.parse("2027-01-13T05:00:00Z");
  assert.equal((await job()).released, 1, "paid 3 days after the event really ends");
  clockMs = keepClock;
  db.put(original);
  // An event taken off sale (back to draft) is not paid out while it stays so; it is looked at again a day later.
  const drafted = await paidOrder();
  db.put({ ...original, status: S("draft") });
  const beforeDraft = transfers.length;
  counts = await job();
  assert.equal(counts.moved, 1);
  assert.equal(transfers.length, beforeDraft, "an unpublished event's money is not paid out");
  assert.equal(order(drafted.orderId).releaseAfter.S, new Date(clockMs + 24 * 3600000).toISOString(), "checked again in a day");
  db.put(original);
  clockMs += 25 * 3600000;
  assert.equal((await job()).released, 1, "paid once it is published again");
  // A paused promoter (spec 49 part 2) is not paid while the pause lasts; the order keeps its row.
  const pausedOrder = await paidOrder();
  pausedPromoters.add(promoter);
  const beforePause = transfers.length;
  assert.equal((await job()).waiting, 1);
  assert.equal(transfers.length, beforePause, "a paused promoter's money waits");
  assert.deepEqual(queued(), [pausedOrder.orderId]);
  pausedPromoters.delete(promoter);
  assert.equal((await job()).released, 1, "paid once the pause is lifted");

  // The amount must be the ticket price recorded at checkout, never more than Stripe collected.
  const h = await paidOrder();
  db.put({ ...order(h.orderId), payoutCents: N(2600) });
  const beforeAmount = transfers.length;
  counts = await job();
  assert.equal(counts.refused, 1);
  assert.equal(transfers.length, beforeAmount, "a wrong amount is refused");
  db.put({ ...order(h.orderId), payoutCents: N(2500) });
  counts = await job();
  assert.equal(counts.released, 1);

  // STRIPE-LIVE: a test order never moves real money. On a live key that isn't approved nothing is paid; once approved,
  // a test order's row leaves the queue without a transfer.
  const i = await paidOrder();
  const beforeLive = transfers.length;
  counts = await job("sk_live_abc", {});
  assert.equal(counts.otherMode, 1, "a test order on a live key is in the other mode");
  assert.deepEqual(queued(), [i.orderId], "kept while live payouts aren't approved");
  counts = await job("sk_live_abc", { MARKETPLACE_PAYOUTS_LIVE: "approved" });
  assert.equal(counts.otherMode, 1);
  assert.deepEqual(queued(), [], "a test order leaves the queue once live payouts are on");
  assert.equal(transfers.length, beforeLive, "test money never becomes a real transfer");

  // A live order waits through a return to test, and is paid on the live key to the promoter's live account only.
  db.put({ pk: S(`SELLER#${promoter}`), sk: S("PAYOUTS#LIVE"), accountId: S("acct_live12345678"), status: S("active"), environment: S("live") });
  const j = await paidOrder({ environment: "live", livemode: true });
  counts = await job("sk_test_abc", {});
  assert.equal(counts.otherMode, 1);
  assert.deepEqual(queued(), [j.orderId], "a live order is kept while the key is a test key");
  counts = await job("sk_live_abc", {});
  assert.equal(counts.failed, 1, "a live key without MARKETPLACE_PAYOUTS_LIVE=approved moves no money");
  assert.equal(transfers.length, beforeLive);
  counts = await job("sk_live_abc", { MARKETPLACE_PAYOUTS_LIVE: "approved" });
  assert.equal(counts.released, 1);
  assert.equal(transfers.at(-1).form.get("destination"), "acct_live12345678", "paid to the promoter's live account");
  assert.equal(transfers.at(-1).auth, "Bearer sk_live_abc");
  // A promoter verified only in testing isn't paid live money.
  db.rows.delete([...db.rows.keys()].find(k => k.includes("PAYOUTS#LIVE")));
  const k = await paidOrder({ environment: "live", livemode: true });
  counts = await job("sk_live_abc", { MARKETPLACE_PAYOUTS_LIVE: "approved" });
  assert.equal(counts.waiting, 1);
  assert.deepEqual(queued(), [k.orderId]);

  // A test payment never fills a live order (and so never queues it).
  const liveOrder = crypto.randomUUID();
  db.put({ ...release.ticketOrderKey(liveOrder), entityType: S("ticket_order"), environment: S("live"), orderId: S(liveOrder), eventId: S(eventId), tierId: S(tierId), buyerId: S(buyer), organizerId: S(promoter), quantity: N(2), subtotalCents: N(2500), feeCents: N(250), totalCents: N(2750), payoutCents: N(2500), status: S("pending"), releaseAfter: S(releaseAfter) });
  await hooks(signed({ type: "checkout.session.completed", data: { object: { livemode: false, metadata: { danzstak_order: liveOrder, danzstak_kind: "event_tickets" }, payment_status: "paid", currency: "usd", amount_total: 2750, payment_intent: "pi_test99999999" } } }));
  assert.equal(order(liveOrder).status.S, "pending");
  assert.ok(!queued().includes(liveOrder));

  // Disputes on Bazaar payments still go to Bazaar: a payment with no ticket link isn't claimed here.
  let shopSaw = 0;
  const withShop = tickets.createTicketOrders({ db, commands, authenticate: async () => "", corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_test_abc", getWebhookSecret: async () => secret, emailForUser: async () => "", sendTicketEmail: async () => {}, renderQr: async () => Buffer.from(""), ticketDispute: payload => releaser().dispute(payload), otherStripeEvents: async () => { shopSaw += 1; return true; }, fetchImpl, clock });
  await withShop(signed({ type: "charge.dispute.created", data: { object: { id: "dp_shop", payment_intent: "pi_shop12345678" } } }));
  assert.equal(shopSaw, 1, "a Bazaar dispute is passed on");
  await withShop(signed({ type: "charge.dispute.created", data: { object: { id: "dp_x", payment_intent: k.pi } } }));
  assert.equal(shopSaw, 1, "a ticket dispute is handled here");

  // Wiring: the hourly schedule pays tickets right after Bazaar, before the tight count and press pickup; the marketplace
  // webhook routes ticket disputes here.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const hourly = index.slice(index.indexOf("async function hourly()"), index.indexOf("export const handler"));
  assert.match(hourly, /ticketPayouts = await ticketRelease\.releaseDue\(\{ deadline: start \+ 19000 \}\)/);
  assert.ok(hourly.indexOf("shopRelease.releaseDue") < hourly.indexOf("ticketRelease.releaseDue") && hourly.indexOf("ticketRelease.releaseDue") < hourly.indexOf("tightStore().daily"));
  assert.match(hourly, /return \{ erase, payouts, ticketPayouts, signups, sigmund, tight, trackLists, salesWatch, chart, releases, pickup, signalOutlets \}/);
  assert.match(index, /ticketRefund: payload => ticketRelease\.refund\(payload\)/);
  assert.match(index, /ticketDispute: payload => ticketRelease\.dispute\(payload\)/);
  assert.match(index, /createTicketRelease\(\{[^\n]*paused: async userId => Boolean\(await accountRestriction\(userId\)\)/, "the live job reads the promoter's pause");
  console.log("Ticket payout checks passed: held until 3 days after the event, the full ticket price to the verified promoter from the order's own charge, once; disputes freeze, refunds and cancelled events never pay; test and live never mix.");
})().catch(error => { console.error(error); process.exit(1); });
