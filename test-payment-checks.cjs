// Payment records (owner 2026-12-30: "Build payment record"): a Stripe payment that doesn't fit its order stays refused
// and is recorded for the owner's Admin page; "not paid yet" and a repeat of a payment that went through are not.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const p = await import("./infrastructure/auth-api/payment-checks.mjs");
  const order = {}, paid = { payment_status: "paid", livemode: false }, live = { payment_status: "paid", livemode: true };
  const problem = args => p.paymentProblem(args);

  assert.equal(problem({ session: { payment_status: "unpaid" }, order, status: "pending", fits: { amount: false } }), null, "not paid yet is normal: no record");
  assert.deepEqual(problem({ session: paid, order: null }), { kind: "paid_no_order", what: [] });
  assert.equal(problem({ session: paid, order, status: "held", doneStatuses: ["held"] }), null, "a repeat after the payment went through: no record");
  assert.deepEqual(problem({ session: paid, order, status: "expired", doneStatuses: ["held"] }), { kind: "paid_order_closed", what: ["status"] });
  assert.deepEqual(problem({ session: live, order, status: "pending", environment: "test" }), { kind: "paid_wrong_mode", what: ["mode"] });
  assert.deepEqual(problem({ session: paid, order, status: "pending" }), null, "no environment means test, and nothing compared failed");
  assert.deepEqual(problem({ session: paid, order, status: "pending", fits: { amount: false, fee: true, currency: false } }), { kind: "paid_mismatch", what: ["amount", "currency"] });

  // Records: one list a day, nothing about the buyer, a write that fails never throws, the last 30 days newest first.
  let now = Date.parse("2026-12-30T19:00:00Z");
  const store = new Map(), logs = [];
  let failNext = false;
  const checks = p.createPaymentChecks({
    save: async (id, entry, expiresAt, cap) => { if (failNext) { failNext = false; throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" }); } assert.equal(cap, p.PAYMENT_CHECKS_PER_DAY); assert.ok(expiresAt > now / 1000); store.set(id, [...(store.get(id) || []), entry]); },
    read: async id => store.get(id) || [],
    clock: () => now, log: (...parts) => logs.push(parts.join(" "))
  });
  await checks.note("ticket", "ord_ABC12345", null, paid);
  assert.equal(store.size, 0, "no problem, no record");
  await checks.note("ticket", "ord_ABC12345", { kind: "paid_mismatch", what: ["amount", "buyerEmail"] }, live);
  assert.deepEqual(store.get("PAYCHECK#2026-12-30"), [{ at: "2026-12-30T19:00:00.000Z", orderKind: "ticket", orderId: "ord_ABC12345", kind: "paid_mismatch", what: ["amount"], mode: "live" }], "only the order, what didn't fit, the mode and the time");
  now += 86400000;
  await checks.note("shop", "ord_DEF67890", { kind: "paid_no_order", what: [] }, paid);
  failNext = true;
  await checks.note("shop", "ord_GHI00000", { kind: "paid_no_order", what: [] }, paid);
  assert.ok(logs.some(line => line.startsWith("Payment record could not be written")), "a failed write is only logged");
  await checks.note("bogus", "ord_X", { kind: "paid_no_order", what: [] }, paid);
  const recent = await checks.recent();
  assert.deepEqual([recent.days, recent.live, recent.test, recent.records.map(r => r.orderId)], [30, 1, 1, ["ord_DEF67890", "ord_ABC12345"]]);
  now += 31 * 86400000;
  assert.equal((await checks.recent()).records.length, 0, "older than 30 days drops out of Admin");

  // Wiring: both payment handlers record their refusals; the server keeps one list a day; Admin shows the count.
  const ticket = fs.readFileSync("infrastructure/auth-api/ticket-orders.mjs", "utf8"), shop = fs.readFileSync("infrastructure/auth-api/shop-orders.mjs", "utf8");
  for (const [name, source] of [["ticket", ticket], ["shop", shop]]) {
    assert.match(source, new RegExp(`paymentCheck\\("${name}", orderId, paymentProblem\\(`), `${name} payments record their refusals`);
    assert.equal((source.match(/return refuse\(/g) || []).length, 3, `every ${name} refusal after the order is read goes through refuse()`);
  }
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.equal((index.match(/paymentCheck: paymentChecks\.note/g) || []).length, 2, "the server hands the record to both handlers");
  assert.match(index, /readPaymentChecks: \(\) => paymentChecks\.recent\(\)/);
  assert.match(index, /ConditionExpression: "attribute_not_exists\(entries\) OR size\(entries\) < :cap"/, "a day's list has a cap");
  assert.match(fs.readFileSync("infrastructure/auth-api/ops.mjs", "utf8"), /payments: payments \?\? null/, "the Admin summary carries the records");
  const admin = fs.readFileSync("assets/ops.js", "utf8");
  assert.match(admin, /chip\(t\("Payments to check"\)/, "Admin shows a Payments to check light");
  assert.match(admin, /healthStrip\(data\.health, data\.payments\)/);

  console.log("Payment record checks passed: refused payments that were paid are recorded (order, what didn't fit, mode, time), not-paid-yet and repeats are not, writes never fail a payment, Admin shows the last 30 days.");
})().catch(error => { console.error(error); process.exitCode = 1; });
