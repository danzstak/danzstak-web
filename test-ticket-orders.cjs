"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
(async () => {
  const m = await import("./infrastructure/auth-api/ticket-orders.mjs");
  // pure rules
  assert.match(m.ticketCode(), /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/, "door-readable codes without 0/O/1/I/L");
  assert.equal(m.feeCents(5000), 300, "buyer fee is 6% of the ticket price at $30+");
  assert.equal(m.feeCents(1000), 160, "under $30 the buyer also pays the $1 processing fee");
  assert.equal(m.cleanName("  Shawn   Example "), "Shawn Example");
  assert.equal(m.cleanName("x"), null); assert.equal(m.cleanName("<script>"), null);
  assert.equal(m.releaseAfter({ startsAt: "2026-12-01T20:00:00.000Z", endsAt: "2026-12-02T02:00:00.000Z" }), "2026-12-05T02:00:00.000Z", "promoter is paid 3 days after the event ends");
  const secret = "whsec_test", body = '{"x":1}', t = 1800000000;
  const sig = crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  assert.equal(m.verifyStripeSignature(body, `t=${t},v1=${sig}`, secret, t), true);
  assert.equal(m.verifyStripeSignature(body + " ", `t=${t},v1=${sig}`, secret, t), false, "tampered payload rejected");
  assert.equal(m.verifyStripeSignature(body, `t=${t},v1=${sig}`, secret, t + 1000), false, "replayed webhook rejected");
  // checkout guardrails
  const S = v => ({ S: v });
  const items = {
    "EVENT#11111111-1111-4111-8111-111111111111|META": { status: S("published"), ticketSalesEnabled: { BOOL: true }, namedTickets: { BOOL: true }, organizerId: S("promoter-1234"), startsAt: S("2099-01-01T20:00:00.000Z"), title: S("Gig") },
    "EVENT#11111111-1111-4111-8111-111111111111|TIER#22222222-2222-4222-8222-222222222222": { status: S("on_sale"), capacity: { N: "100" }, sold: { N: "0" }, reserved: { N: "0" }, priceCents: { N: "2000" }, name: S("GA") }
  };
  const db = { async send(c) { if (c.constructor.name === "GetItemCommand") return { Item: items[c.input.Key.pk.S + "|" + c.input.Key.sk.S] }; throw new Error("unexpected write " + c.constructor.name); } };
  class GetItemCommand { constructor(i) { this.input = i; } }
  const pausedOrganizers = new Set();
  const orders = m.createTicketOrders({ db, commands: { GetItemCommand }, paused: async id => pausedOrganizers.has(id), authenticate: async e => e.user, corsHeaders: o => o === "https://danzstak.com" ? { "access-control-allow-origin": o } : {}, tableName: "T", getStripeKey: async () => "sk_test_x", getWebhookSecret: async () => secret, emailForUser: async () => "fan@example.com", sendTicketEmail: async () => {}, renderQr: async () => Buffer.from(""), fetchImpl: async () => { throw new Error("no stripe in this test"); }, clock: () => t * 1000, env: {} });
  const ev = (b, user = "buyer-12345", origin = "https://danzstak.com") => ({ requestContext: { http: { method: "POST" } }, rawPath: "/marketplace/events/11111111-1111-4111-8111-111111111111/checkout", headers: { origin }, body: JSON.stringify(b), user });
  const tier = "22222222-2222-4222-8222-222222222222";
  let r = await orders(ev({ tierId: tier, quantity: 2 }, "buyer-12345", "https://evil.example")); assert.equal(r.statusCode, 403);
  r = await orders(ev({ tierId: tier, quantity: 2 }, "")); assert.equal(r.statusCode, 401);
  r = await orders(ev({ tierId: tier, quantity: 11 })); assert.equal(r.statusCode, 400, "max 10 per order");
  r = await orders(ev({ tierId: tier, quantity: 2, attendees: ["Ana Rossi"] })); assert.equal(r.statusCode, 400, "every named ticket needs a legal name");
  pausedOrganizers.add("promoter-1234");
  r = await orders(ev({ tierId: tier, quantity: 2, attendees: ["Ana Rossi", "Luca Bianchi"] })); assert.equal(r.statusCode, 404, "a paused promoter sells no tickets");
  assert.equal(JSON.parse(r.body).error, "Tickets are not on sale for this event.");
  pausedOrganizers.delete("promoter-1234");
  r = await orders(ev({ tierId: tier, quantity: 2, attendees: ["Ana Rossi", "Luca Bianchi"] })); assert.equal(r.statusCode, 409, "unverified promoters cannot sell");
  assert.match(JSON.parse(r.body).error, /payout verification/);
  // Tickets sell until the event ends (owner 2026-12-22: "Sell until it ends"); without an end time, 6 hours after the start.
  const gigRow = items["EVENT#11111111-1111-4111-8111-111111111111|META"], startsAt = gigRow.startsAt, hours = n => S(new Date((t + n * 3600) * 1000).toISOString());
  for (const [start, end, open, stop] of [[-1, 2, true], [-8, 1, true], [-3, -1, false], [-5, null, true], [-7, null, false], [-1, 2, true, 1], [-1, 2, false, -1], [2, 4, false, -1], [-3, -1, false, 5]]) {
    gigRow.startsAt = hours(start); gigRow.endsAt = end === null ? S("") : hours(end); gigRow.salesEndsAt = stop === undefined ? S("") : hours(stop);
    r = await orders(ev({ tierId: tier, quantity: 1, attendees: ["Ana Rossi"] }));
    assert.match(JSON.parse(r.body).error, open ? /payout verification/ : (stop < 0 ? /^Ticket sales have closed\.$/ : /^This event is over\.$/), `started ${-start} h ago, end ${end}`);
  }
  gigRow.startsAt = startsAt; delete gigRow.endsAt; delete gigRow.salesEndsAt;
  // webhook: bad signature rejected, other kinds ignored
  const wh = (payload, header) => ({ requestContext: { http: { method: "POST" } }, rawPath: "/marketplace/stripe/webhook", headers: { "stripe-signature": header }, body: payload });
  r = await orders(wh(body, `t=${t},v1=deadbeef`)); assert.equal(r.statusCode, 400);
  const other = JSON.stringify({ type: "checkout.session.completed", data: { object: { metadata: { danzstak_kind: "booking_credits" } } } });
  r = await orders(wh(other, `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${other}`).digest("hex")}`)); assert.equal(JSON.parse(r.body).ignored, true, "other Stripe products are not touched");
  // Paid: the purchaser's name is kept with the order, and only a ticked box joins the promoter's newsletter
  for (const [ticked, nameFails] of [[true, false], [false, true]]) {
    const id = "33333333-3333-4333-8333-333333333333", gig = "11111111-1111-4111-8111-111111111111", writes = [], joins = [], told = [];
    const order = { orderId: S(id), eventId: S(gig), tierId: S(tier), buyerId: S("buyer-12345"), organizerId: S("promoter-1234"), quantity: { N: "1" }, subtotalCents: { N: "100" }, feeCents: { N: String(m.feeCents(100)) }, status: S("pending"), environment: S("test"), named: { BOOL: true }, attendees: { L: [S("Ana Rossi")] }, buyerLanguage: S("it"), ...(ticked ? { newsletter: { BOOL: true } } : {}) };
    const paidDb = { async send(c) { if (c.constructor.name === "GetItemCommand") return { Item: c.input.Key.pk.S === `ORDER#${id}` ? order : items[c.input.Key.pk.S + "|" + c.input.Key.sk.S] }; writes.push(c.input); return {}; } };
    class TransactWriteItemsCommand { constructor(i) { this.input = i; } }
    const paid = m.createTicketOrders({ db: paidDb, commands: { GetItemCommand, TransactWriteItemsCommand }, authenticate: async () => "", corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_test_x", getWebhookSecret: async () => secret, emailForUser: async () => "", sendTicketEmail: async () => {}, renderQr: async () => "", memberName: async () => { if (nameFails) throw new Error("slow"); return "Mary Jones"; }, joinNewsletter: async (...args) => { joins.push(args); throw new Error("list is down"); }, notifyMember: async notice => { told.push(notice); if (notice.type === "ticket_bought") throw new Error("bell is down"); }, clock: () => t * 1000 });
    const event = JSON.stringify({ type: "checkout.session.completed", data: { object: { livemode: false, payment_status: "paid", currency: "usd", amount_total: 100 + m.feeCents(100), payment_intent: "pi_x", metadata: { danzstak_kind: "event_tickets", danzstak_order: id } } } });
    r = await paid(wh(event, `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${event}`).digest("hex")}`));
    assert.equal(r.statusCode, 200, "neither a name nor a newsletter list that fails can fail a paid order");
    assert.equal(writes[0].TransactItems[0].Update.ExpressionAttributeValues[":name"].S, nameFails ? "" : "Mary Jones");
    const kept = writes[0].TransactItems.map(item => item.Put?.Item).find(item => item?.pk.S === "BUYER#buyer-12345");
    assert.ok(kept.sk.S.startsWith("TICKET#") && kept.orderId.S === id && kept.eventId.S === gig && kept.environment.S === "test", "the buyer's history of shows gets the ticket with the payment");
    assert.deepEqual(joins, ticked ? [["promoter-1234", "buyer-12345", "it"]] : [], "paying alone never joins a list");
    assert.deepEqual(told.map(n => [n.type, n.userId, n.id, n.quantity, n.ticketEventId]), [["ticket_bought", "buyer-12345", id, 1, gig], ["ticket_sold", "promoter-1234", id, 1, gig]], "the promoter hears about the sale, even when the buyer's notice fails");
    assert.doesNotMatch(JSON.stringify(told[1]), /buyer-12345|Mary|Ana/, "the promoter's notice never names the buyer");
  }
  // The buyer's own order page carries the same QR as the email (owner 2026-12-22); a QR that fails still leaves the code
  for (const broken of [false, true]) {
    const id = "33333333-3333-4333-8333-333333333333", gig = "11111111-1111-4111-8111-111111111111", asked = [];
    const rows = { [`ORDER#${id}`]: { buyerId: S("buyer-12345"), eventId: S(gig), status: S("held"), quantity: { N: "1" }, ticketCodes: { L: [S("AB2C-9XYZ")] } }, [`EVENT#${gig}`]: { code: S("AB2C-9XYZ"), attendee: S("Ana Rossi"), status: S("valid"), tierName: S("GA") } };
    let who = "buyer-12345";
    const view = m.createTicketOrders({ db: { send: async c => ({ Item: rows[c.input.Key.pk.S] }) }, commands: { GetItemCommand }, authenticate: async () => who, corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_test_x", getWebhookSecret: async () => secret, emailForUser: async () => "", sendTicketEmail: async () => {}, renderQr: async text => { asked.push(text); if (broken) throw new Error("no"); return Buffer.from("png"); }, clock: () => t * 1000 });
    const ask = async () => view({ requestContext: { http: { method: "GET" } }, rawPath: `/marketplace/orders/${id}`, headers: {} });
    const ticket = JSON.parse((await ask()).body).order.tickets[0];
    assert.equal(ticket.code, "AB2C-9XYZ"); assert.equal(ticket.qr, broken ? undefined : `data:image/png;base64,${Buffer.from("png").toString("base64")}`);
    assert.deepEqual(asked, [`DANZSTAK-TICKET:${gig}:AB2C-9XYZ`]);
    who = "someone-else"; assert.equal((await ask()).statusCode, 404, "nobody else gets the ticket");
  }
  console.log("Ticket order checks passed: buyer-paid 6% fee (+$1 under $30), 3-day release, named tickets, verified promoters only, signed webhooks, door-readable codes.");
})().catch(e => { console.error(e); process.exit(1); });
