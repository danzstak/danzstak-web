// ACCT part 1 (owner 2026-11-30): Delete my account, the request. The owner chose a 7-day wait: the account is signed
// out everywhere and locked at once, its posts leave Mix, and everything is erased after 7 days unless the member signs
// in and keeps the account. This module holds the request and the lock; the eraser is part 2 (it reads `due()`).
//
// Records live in the tours table in their own partition, so a member's tour list never sees them:
//   ACCOUNT_DELETION / <memberId>      requestedAt, eraseAfter (ISO), status "pending"
// While a request is pending the member has no session and gets none: a sign-in ends on the landing page with a
// one-time "keep" pass (15 minutes) that can only cancel the request.
import { randomBytes, createHash } from "node:crypto";

export const WAIT_DAYS = 7;
export const KEEP_PASS_SECONDS = 15 * 60;
export const CONFIRM_WORD = "DELETE";
const PARTITION = "ACCOUNT_DELETION";
const MEMBER = /^[a-f0-9-]{36}$/;
const sha256 = value => createHash("sha256").update(value).digest("hex");

export function createAccountDeletion({ db, commands, toursTable, sessionsTable, now = () => Date.now(), cacheSeconds = 60 }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand } = commands;
  const key = userId => ({ userId: { S: PARTITION }, tourId: { S: userId } });
  let cached = null, cachedAt = 0;

  async function status(userId) {
    if (!MEMBER.test(userId || "")) return null;
    const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: key(userId), ConsistentRead: true }))).Item;
    return item ? { pending: true, requestedAt: item.requestedAt?.S || "", eraseAfter: item.eraseAfter?.S || "" } : null;
  }
  // Asking twice keeps the first date: a second request never moves the erase day later.
  async function request(userId) {
    if (!MEMBER.test(userId || "")) throw new Error("Valid member required.");
    const at = now(), record = { requestedAt: new Date(at).toISOString(), eraseAfter: new Date(at + WAIT_DAYS * 86400000).toISOString() };
    try {
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId), requestedAt: { S: record.requestedAt }, eraseAfter: { S: record.eraseAfter }, status: { S: "pending" } }, ConditionExpression: "attribute_not_exists(tourId)" }));
    } catch (error) {
      if (error?.name !== "ConditionalCheckFailedException") throw error;
      return status(userId);
    }
    cached = null;
    return { pending: true, ...record };
  }
  async function cancel(userId) {
    if (!MEMBER.test(userId || "")) return false;
    await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key(userId) }));
    cached = null;
    return true;
  }
  async function all() {
    const items = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: PARTITION } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
    } while (start);
    return items;
  }
  // Who is leaving (their posts are hidden meanwhile). Kept for a minute; a failure hides nobody rather than break Mix.
  async function pendingIds() {
    if (cached && now() - cachedAt < cacheSeconds * 1000) return cached;
    try { cached = new Set((await all()).map(item => item.tourId.S)); cachedAt = now(); } catch { return cached || new Set(); }
    return cached;
  }
  // Whose 7 days are over (for the eraser, part 2).
  async function due() {
    const at = new Date(now()).toISOString();
    return (await all()).filter(item => (item.eraseAfter?.S || "9") <= at).map(item => item.tourId.S);
  }

  // The one-time pass a leaving member gets at sign-in: it can cancel the request and nothing else.
  async function issueKeepPass(userId) {
    const pass = randomBytes(32).toString("hex");
    await db.send(new PutItemCommand({ TableName: sessionsTable, Item: { sessionId: { S: sha256("keep-account:" + pass) }, type: { S: "account_keep_pass" }, userId: { S: userId }, expiresAt: { N: String(Math.floor(now() / 1000) + KEEP_PASS_SECONDS) } } }));
    return pass;
  }
  async function redeemKeepPass(pass) {
    if (!/^[a-f0-9]{64}$/.test(String(pass || ""))) return "";
    const sessionId = { S: sha256("keep-account:" + pass) };
    let item;
    try {
      item = (await db.send(new DeleteItemCommand({ TableName: sessionsTable, Key: { sessionId }, ConditionExpression: "#type = :type AND expiresAt > :now", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "account_keep_pass" }, ":now": { N: String(Math.floor(now() / 1000)) } }, ReturnValues: "ALL_OLD" }))).Attributes;
    } catch (error) {
      if (error?.name !== "ConditionalCheckFailedException") throw error;
      return "";
    }
    return item?.userId?.S || "";
  }

  return { status, request, cancel, pendingIds, due, issueKeepPass, redeemKeepPass };
}
