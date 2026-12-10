// DanzStak credit from a card (owner 2026-12-10: "make it so everyone who opens the card get $5 free credit", then
// "$5 store credit", "Anyone on the list", "yes" to the plan, "no refunds on the $5").
//
// - Every card DanzStak's mailer sends carries a "Claim your $5" button tied to that person's card token (the
//   mail-contact record the sending script registered; no email address is ever stored here). The person signs in or
//   signs up, and $5.00 of DanzStak credit goes on their account.
// - One claim per card and one per account: a forwarded card can't be claimed twice, and nobody can stack cards.
// - The credit pays only for DanzStak's own products (booking emails, contact unlocks, the AI products), never Bazaar
//   items or tickets (that money goes to sellers). It ends at the end of 31 Jan 2027, Pacific time.
// - At checkout the credit is held and comes off through a one-time Stripe coupon, so every purchase, even one the credit
//   covers in full ($0), still unlocks only from Stripe's signed checkout.session.completed. A checkout that expires or
//   is abandoned gives the held credit back. A refund never gives credit back and never pays it out as cash.
export const CARD_CREDIT_CENTS = 500;
export const CARD_CREDIT_ENDS = "2027-02-01T08:00:00.000Z"; // the end of 31 Jan 2027 in California
export const CARD_CREDIT_WALLET = "PROMO#CREDIT";
export const CARD_CLAIM_PARTITION = "card-claim";
export const CARD_CREDIT_TOTALS = { userId: { S: "card-credit" }, tourId: { S: "totals" } };
export const CARD_CHECKOUT_MINUTES = 30; // Stripe's shortest checkout life; the hold comes back after it
const validToken = token => /^[a-f0-9]{32}$/.test(String(token || ""));
const validUserId = value => typeof value === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(value);

export function createCardCredit({ db, commands, tableName, contactPartition = "mail-contact", hash, clock = Date.now }) {
  const { GetItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand } = commands;
  const walletKey = userId => ({ userId: { S: userId }, tourId: { S: CARD_CREDIT_WALLET } });
  const nowIso = () => new Date(clock()).toISOString();
  const ended = () => clock() >= Date.parse(CARD_CREDIT_ENDS);

  async function wallet(userId) {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: walletKey(userId), ConsistentRead: true }));
    return found.Item || null;
  }

  // What the member can spend now. After the end date it reads 0, whatever is left.
  async function balance(userId) {
    if (!validUserId(userId)) return { cents: 0, claimed: false, endsAt: CARD_CREDIT_ENDS };
    await releaseStale(userId).catch(() => {});
    const item = await wallet(userId);
    const left = Math.max(0, Number(item?.balanceCents?.N || 0));
    return { cents: ended() ? 0 : left, claimed: Boolean(item?.cardClaimAt?.S), endsAt: CARD_CREDIT_ENDS, ended: ended() };
  }

  // result: { claimed: true, cents } | { error: "unknown" | "used" | "already" | "ended" }
  async function claim(userId, token) {
    if (!validUserId(userId)) return { error: "unknown" };
    if (!validToken(token)) return { error: "unknown" };
    if (ended()) return { error: "ended" };
    const contact = await db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: contactPartition }, tourId: { S: token } }, ConsistentRead: true }));
    if (!contact.Item) return { error: "unknown" };
    const at = nowIso(), cents = String(CARD_CREDIT_CENTS);
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        // The card: once. Stored as a hash so the claims list can't be matched back to the mailer's tokens.
        { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: CARD_CLAIM_PARTITION }, tourId: { S: hash(`card-claim:${token}`) }, claimedBy: { S: userId }, claimedAt: { S: at } } } },
        // The account: once.
        { Update: { TableName: tableName, Key: walletKey(userId), ConditionExpression: "attribute_not_exists(cardClaimAt)", UpdateExpression: "SET cardClaimAt = :at, endsAt = :ends, updatedAt = :at ADD balanceCents :c, claimedCents :c", ExpressionAttributeValues: { ":at": { S: at }, ":ends": { S: CARD_CREDIT_ENDS }, ":c": { N: cents } } } },
        { Update: { TableName: tableName, Key: CARD_CREDIT_TOTALS, UpdateExpression: "SET updatedAt = :at ADD claims :one, claimedCents :c", ExpressionAttributeValues: { ":at": { S: at }, ":one": { N: "1" }, ":c": { N: cents } } } }
      ] }));
      return { claimed: true, cents: CARD_CREDIT_CENTS, endsAt: CARD_CREDIT_ENDS };
    } catch (error) {
      if (error?.name !== "TransactionCanceledException") throw error;
      const reasons = (error.CancellationReasons || []).map(reason => reason?.Code);
      if (reasons[0] === "ConditionalCheckFailed") {
        const mine = await db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: CARD_CLAIM_PARTITION }, tourId: { S: hash(`card-claim:${token}`) } }, ConsistentRead: true }));
        return mine.Item?.claimedBy?.S === userId ? { claimed: true, cents: 0, again: true, endsAt: CARD_CREDIT_ENDS } : { error: "used" };
      }
      if (reasons[1] === "ConditionalCheckFailed") return { error: "already" };
      throw error;
    }
  }

  // Holds up to wantCents of the member's credit for one checkout. Returns the cents held (0 when there is none).
  async function hold(userId, wantCents) {
    if (!validUserId(userId) || ended()) return 0;
    const item = await wallet(userId);
    const cents = Math.min(Math.max(0, Number(item?.balanceCents?.N || 0)), Math.max(0, Math.floor(Number(wantCents) || 0)));
    if (cents < 1) return 0;
    try {
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: walletKey(userId), ConditionExpression: "balanceCents >= :c AND endsAt > :now", UpdateExpression: "SET updatedAt = :now ADD balanceCents :minus, heldCents :c", ExpressionAttributeValues: { ":c": { N: String(cents) }, ":minus": { N: String(-cents) }, ":now": { S: nowIso() } } }));
      return cents;
    } catch (error) { if (error?.name === "ConditionalCheckFailedException") return 0; throw error; }
  }

  // Straight back, when the checkout never reached Stripe.
  async function unhold(userId, cents) {
    if (!(cents > 0)) return;
    await db.send(new UpdateItemCommand({ TableName: tableName, Key: walletKey(userId), UpdateExpression: "SET updatedAt = :now ADD balanceCents :c, heldCents :minus", ExpressionAttributeValues: { ":c": { N: String(cents) }, ":minus": { N: String(-cents) }, ":now": { S: nowIso() } } }));
  }

  // A checkout that ended unpaid gives its hold back, once (checkoutKey is the billing's pending record).
  async function releaseFor(userId, checkoutKey) {
    const at = nowIso();
    try {
      const found = await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey, ConsistentRead: true }));
      const cents = Number(found.Item?.creditCents?.N || 0);
      if (!(cents > 0) || found.Item?.creditBackAt || found.Item?.creditSpentAt || found.Item?.status?.S === "paid") return false;
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: checkoutKey, ConditionExpression: "creditCents = :c AND attribute_not_exists(creditBackAt) AND attribute_not_exists(creditSpentAt) AND #status <> :paid", UpdateExpression: "SET creditBackAt = :at", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":c": { N: String(cents) }, ":paid": { S: "paid" }, ":at": { S: at } } } },
        { Update: { TableName: tableName, Key: walletKey(userId), UpdateExpression: "SET updatedAt = :at ADD balanceCents :c, heldCents :minus", ExpressionAttributeValues: { ":c": { N: String(cents) }, ":minus": { N: String(-cents) }, ":at": { S: at } } } }
      ] }));
      return true;
    } catch (error) { if (error?.name === "TransactionCanceledException") return false; throw error; }
  }

  // The purchase went through: the held credit is spent (never given back, never refunded).
  async function spend(userId, checkoutKey, cents) {
    if (!(cents > 0)) return;
    const at = nowIso();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: checkoutKey, ConditionExpression: "creditCents = :c AND attribute_not_exists(creditSpentAt) AND attribute_not_exists(creditBackAt)", UpdateExpression: "SET creditSpentAt = :at", ExpressionAttributeValues: { ":c": { N: String(cents) }, ":at": { S: at } } } },
        { Update: { TableName: tableName, Key: walletKey(userId), UpdateExpression: "SET updatedAt = :at ADD heldCents :minus, spentCents :c", ExpressionAttributeValues: { ":c": { N: String(cents) }, ":minus": { N: String(-cents) }, ":at": { S: at } } } },
        { Update: { TableName: tableName, Key: CARD_CREDIT_TOTALS, UpdateExpression: "SET updatedAt = :at ADD spentCents :c, purchases :one", ExpressionAttributeValues: { ":c": { N: String(cents) }, ":one": { N: "1" }, ":at": { S: at } } } }
      ] }));
    } catch (error) { if (error?.name !== "TransactionCanceledException") throw error; }
  }

  // A hold whose checkout is past Stripe's life and never paid comes back, even if Stripe's "expired" never arrived.
  async function releaseStale(userId) {
    const item = await wallet(userId);
    if (!(Number(item?.heldCents?.N || 0) > 0)) return;
    const found = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :u AND begins_with(tourId, :p)", FilterExpression: "attribute_exists(creditCents) AND attribute_not_exists(creditBackAt) AND attribute_not_exists(creditSpentAt)", ExpressionAttributeValues: { ":u": { S: userId }, ":p": { S: "TOUR_MANAGER#CHECKOUT#" } }, ScanIndexForward: false, Limit: 100 }));
    const late = clock() - (CARD_CHECKOUT_MINUTES + 10) * 60 * 1000;
    for (const row of found.Items || []) {
      if (row.status?.S === "paid" || Date.parse(row.createdAt?.S || "") > late) continue;
      await releaseFor(userId, { userId: row.userId, tourId: row.tourId });
    }
  }

  async function totals() {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: CARD_CREDIT_TOTALS }));
    const n = name => Number(found.Item?.[name]?.N || 0);
    return { claims: n("claims"), claimedCents: n("claimedCents"), spentCents: n("spentCents"), purchases: n("purchases"), endsAt: CARD_CREDIT_ENDS };
  }

  return { balance, claim, hold, unhold, releaseFor, spend, releaseStale, totals, ended };
}
