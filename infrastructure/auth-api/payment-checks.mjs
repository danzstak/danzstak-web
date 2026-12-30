// Payment records (owner 30 Dec 2026: "Build payment record").
// A paid Stripe payment that doesn't fit its order is refused as before, and is also recorded for the owner's Admin
// page so a person can look at it in Stripe. "Not paid yet" is normal (a bank payment still on its way) and is not
// recorded. A record holds the order, what didn't fit, test or live, and the time; nothing about the buyer.

export const PAYMENT_CHECK_DAYS = 30;
export const PAYMENT_CHECK_KEEP_DAYS = 400;
export const PAYMENT_CHECKS_PER_DAY = 200;
export const PAYMENT_CHECK_KINDS = ["paid_mismatch", "paid_wrong_mode", "paid_order_closed", "paid_no_order"];
const ORDER_KINDS = ["ticket", "shop"];
const WHAT = ["amount", "fee", "currency", "mode", "status"];
const ID = /^[A-Za-z0-9_-]{6,80}$/;

export const paymentCheckDay = ms => new Date(ms).toISOString().slice(0, 10);
export const paymentCheckId = day => `PAYCHECK#${day}`;
const paid = session => session?.payment_status === "paid";
const modeOf = session => (session?.livemode === true ? "live" : "test");

// What kind of refusal this is. null: nothing a person needs to see (not paid yet, or the same payment again after it
// already went through). `fits` lists what was compared; a false one is named in `what`.
export function paymentProblem({ session, order, status, environment, fits = {}, doneStatuses = [] }) {
  if (!paid(session)) return null;
  if (!order) return { kind: "paid_no_order", what: [] };
  if (status !== "pending") return doneStatuses.includes(status) ? null : { kind: "paid_order_closed", what: ["status"] };
  if (modeOf(session) !== (environment || "test")) return { kind: "paid_wrong_mode", what: ["mode"] };
  const what = WHAT.filter(name => name in fits && fits[name] === false);
  return what.length ? { kind: "paid_mismatch", what } : null;
}

export function cleanPaymentCheck(entry) {
  if (!entry || !ORDER_KINDS.includes(entry.orderKind) || !PAYMENT_CHECK_KINDS.includes(entry.kind)) return null;
  const at = String(entry.at || "");
  if (Number.isNaN(Date.parse(at))) return null;
  return {
    at, orderKind: entry.orderKind, kind: entry.kind,
    orderId: ID.test(String(entry.orderId || "")) ? String(entry.orderId) : "",
    what: (Array.isArray(entry.what) ? entry.what : String(entry.what || "").split(",")).filter(name => WHAT.includes(name)),
    mode: entry.mode === "live" ? "live" : "test"
  };
}

// save(id, entry, expiresAt, cap) appends one record to that day's list; read(id) gives a day's list back.
export function createPaymentChecks({ save, read, clock = Date.now, log = () => {} }) {
  // Never changes what the payment handler does: a record that can't be written is only logged.
  async function note(orderKind, orderId, problem, session) {
    if (!problem) return;
    const entry = cleanPaymentCheck({ at: new Date(clock()).toISOString(), orderKind, orderId, kind: problem.kind, what: problem.what, mode: modeOf(session) });
    if (!entry) return;
    log("Payment needs a look", entry.orderKind, entry.kind, entry.what.join(",") || "-");
    const day = paymentCheckDay(clock());
    try { await save(paymentCheckId(day), entry, Math.floor(Date.parse(day) / 1000) + PAYMENT_CHECK_KEEP_DAYS * 86400, PAYMENT_CHECKS_PER_DAY); }
    catch (error) { log("Payment record could not be written", error?.name || "Error"); }
  }

  // The last 30 days for Admin, newest first: how many need a look, live and test apart, and the records themselves.
  async function recent() {
    const days = Array.from({ length: PAYMENT_CHECK_DAYS }, (_, i) => paymentCheckDay(clock() - i * 86400000));
    const lists = await Promise.all(days.map(day => read(paymentCheckId(day)).catch(() => [])));
    const records = lists.flat().map(cleanPaymentCheck).filter(Boolean).sort((a, b) => b.at.localeCompare(a.at));
    return { days: PAYMENT_CHECK_DAYS, live: records.filter(r => r.mode === "live").length, test: records.filter(r => r.mode === "test").length, records: records.slice(0, 50) };
  }

  return { note, recent };
}
