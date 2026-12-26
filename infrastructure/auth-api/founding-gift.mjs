// FOUNDING-GIFT (owner 2026-12-17: "nobody gonna join unless you offer something real"; queue row FOUNDING-GIFT).
// Every account in the first places gets a free AI EPK (with what a bought one comes with: its AI redesigns and one
// booking email) and a free AI profile. They come through the same gifted balances as Give credits and gift codes
// (gifted* fields, so a refund never pays a gift back), with source "founding".
//
// Once per account: one marker record per account (partition "founding", founding#<id>) is written in the same
// transaction as the balances, the bell notice and the admin-log line, only if it doesn't exist yet. So a gift and its
// notice exist together or not at all, and a second try gives nothing.
//   - A new account that takes one of the places gets it as its sign-in completes. A place given past the limit by a
//     waitlist pass gets nothing (the owner can still give one by hand with Give credits). Once the places are gone,
//     no new place is given, so the gift stops by itself.
//   - Members already in get it from a one-time pass: the owner's POST /ops/founding-backfill, or Code invoking the
//     function directly once after the deploy ({ source: "danzstak.founding-backfill" }; only someone allowed to
//     invoke the function can, never a web request). Safe to run twice: an account that has its marker is skipped.
//   - Mix shows one card at the top until the AI EPK is built or the member closes it (GET and POST /founding).
// The log keeps counts only: never an address or a name.
export const FOUNDING_SOURCE = "founding";
export const FOUNDING_PARTITION = "founding";
export const FOUNDING_GIFTS = Object.freeze([["aiEpk", 1], ["aiProfile", 1]]);
export const FOUNDING_NOTICE_PRODUCT = "founding";
export const BACKFILL_CONCURRENCY = 4;
export const foundingTourId = accountId => `founding#${accountId}`;
export const foundingNoticeId = accountId => `founding-${accountId}`;
export const isFoundingInvoke = event => event?.source === "danzstak.founding-backfill" && !event?.requestContext;
const ACCOUNT = /^[a-f0-9-]{36}$/;
const VIA = new Set(["signup", "backfill"]);

// The gift's writes, in one transaction: the marker (only if new), each product's balances, the bell notice and one
// admin-log line.
export function foundingTransaction({ tableName, accountId, plans, creditItems, notice, via, by, at }) {
  return [
    { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: {
      userId: { S: FOUNDING_PARTITION }, tourId: { S: foundingTourId(accountId) }, accountId: { S: accountId }, source: { S: FOUNDING_SOURCE },
      products: { SS: plans.map(plan => plan.product) }, via: { S: via }, by: { S: by }, createdAt: { S: at } } } },
    ...plans.flatMap(plan => creditItems(accountId, plan, at)),
    ...(notice ? [{ Put: notice }] : []),
    { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: {
      userId: { S: "ops-log" }, tourId: { S: `founding#${accountId}` }, action: { S: "founding_gift" }, product: { S: FOUNDING_SOURCE },
      quantity: { N: "1" }, accountId: { S: accountId }, by: { S: by }, note: { S: via }, createdAt: { S: at } } } }
  ];
}

// A transaction stopped only by its "only if new" conditions means the account already has its gift.
const alreadyGiven = error => error?.name === "ConditionalCheckFailedException" || (error?.name === "TransactionCanceledException" &&
  (Array.isArray(error.CancellationReasons) ? error.CancellationReasons.some(reason => reason?.Code === "ConditionalCheckFailed") && error.CancellationReasons.every(reason => !reason?.Code || reason.Code === "None" || reason.Code === "ConditionalCheckFailed") : /ConditionalCheckFailed/.test(String(error.message || ""))));

export function createFoundingGift({
  tableName, transact, giftPlan, creditItems, noticeFor = async () => null,
  givenIds = async () => new Set(), listAccounts = async () => [], passSeat = async () => false,
  getMarker = async () => null, epkBuildsLeft = async () => 0, closeCard = async () => {},
  authenticate = async () => null, corsHeaders = () => ({}), allowedOrigins = new Set(),
  now = () => Date.now(), log = () => {}
}) {
  const plans = () => {
    const list = FOUNDING_GIFTS.map(([product, quantity]) => giftPlan(product, quantity));
    if (list.some(plan => !plan)) throw new Error("Founding gift products are not giftable.");
    return list;
  };

  // "given", or "already" when the account has its gift.
  async function give(accountId, { via, by }) {
    if (!ACCOUNT.test(String(accountId || "")) || !VIA.has(via)) throw new Error("Bad founding gift.");
    const at = new Date(now()).toISOString();
    const notice = await noticeFor(accountId, at);
    try { await transact(foundingTransaction({ tableName, accountId, plans: plans(), creditItems, notice, via, by: String(by || via), at })); return "given"; }
    catch (error) { if (alreadyGiven(error)) return "already"; throw error; }
  }

  // Called once a sign-in completes, with signupCap.claim's answer. Every new account while the gift is on (signup-cap.mjs GIFT_ON); it never
  // stops a sign-in.
  async function onSignup(accountId, seat) {
    if (!seat?.ok || seat.existing !== false || seat.pass || seat.gift === false || seat.unchecked) return "none";
    try { return await give(accountId, { via: "signup", by: "signup" }); }
    catch (error) { log("Founding gift could not be given", error?.name || "Error"); return "failed"; }
  }

  // Every account that exists gets it once. Accounts that already have it are skipped first (one read of the
  // markers), so a second run writes nothing. A place given past the limit by a waitlist pass is left out.
  async function backfill({ by = "backfill", deadline = Infinity } = {}) {
    const accounts = (await listAccounts()).filter(account => ACCOUNT.test(String(account?.id || "")) && account.active !== false);
    const have = await givenIds();
    const counts = { accounts: accounts.length, given: 0, already: 0, skippedPass: 0, failed: 0, left: 0, done: true };
    const queue = accounts.filter(account => { if (have.has(account.id)) { counts.already += 1; return false; } return true; });
    async function worker() {
      while (queue.length) {
        if (now() > deadline) { counts.left = queue.length; counts.done = false; return; }
        const { id } = queue.shift();
        try {
          if (await passSeat(id)) { counts.skippedPass += 1; continue; }
          counts[await give(id, { via: "backfill", by }) === "given" ? "given" : "already"] += 1;
        } catch (error) { counts.failed += 1; log("Founding gift backfill: one account failed", error?.name || "Error"); }
      }
    }
    await Promise.all(Array.from({ length: BACKFILL_CONCURRENCY }, worker));
    if (counts.failed) counts.done = false;
    log("Founding gift backfill", JSON.stringify(counts));
    return counts;
  }

  // GET /founding: whether Mix shows the card. POST /founding { close: true }: the member closes it, on every device.
  async function handle(event, method, path) {
    if (path !== "/founding") return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!["GET", "POST"].includes(method)) return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (method === "POST" && !allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    try {
      const marker = await getMarker(session.userId);
      if (!marker) return reply(200, { gift: false, show: false });
      if (method === "POST") {
        let body = {};
        try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return reply(400, { error: "Bad request." }); }
        if (body.close !== true) return reply(400, { error: "Bad request." });
        if (!marker.closedAt) await closeCard(session.userId, new Date(now()).toISOString());
        return reply(200, { gift: true, show: false });
      }
      return reply(200, { gift: true, show: !marker.closedAt && Number(await epkBuildsLeft(session.userId)) > 0 });
    } catch (error) { log("Founding card could not be read", error?.name || "Error"); return reply(503, { error: "Couldn't load. Try again." }); }
  }

  return { give, onSignup, backfill, handle };
}
