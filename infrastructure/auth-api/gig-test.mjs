// One test pitch to the member's own mailbox (owner, 31 Dec 2026: "when it is done have the gigs section send me a test"): the same sender, thread and way
// back as a real one. Only by a direct call to the function ({ source: "danzstak.gigtest", userId, id, subject, message }); the site can't reach it, only the
// owner's own accounts, only to the address that account signs in with, one id once. It takes no credit and blocks no later pitch.
import { randomBytes } from "node:crypto";
import { normalizedRecipientHash, optOutTokenHash, providerMessageKey } from "./tour-manager-billing.mjs"; // the keys of a real pitch: the first test wrote its own, and the answer found no thread
export const isGigTestInvoke = event => event?.source === "danzstak.gigtest" && !event?.requestContext && !event?.rawPath;
export function createGigTest({ db, commands, tableName, house, emailOf, nameOf, sendBookingEmail, clock = Date.now, token = () => randomBytes(32).toString("hex") }) {
  return async event => {
    const userId = String(event.userId || ""), id = String(event.id || ""), subject = String(event.subject || "").trim(), message = String(event.message || "").trim();
    if (!house(userId) || !/^gigtest-[a-z0-9-]{8,60}$/.test(id) || !subject || subject.length > 180 || message.length < 20 || message.length > 5000) return { ok: false, reason: "refused" };
    const to = String(await emailOf(userId) || "").trim().toLowerCase(), artistName = String(await nameOf(userId) || "Artist").slice(0, 160), at = new Date(clock()).toISOString(), replyToken = token(), venueName = "Test Club";
    if (!to) return { ok: false, reason: "no_address" };
    const key = { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${id}` } }, once = "attribute_not_exists(userId)";
    try {
      await db.send(new commands.TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...key, artistEmail: { S: to }, status: { S: "sending" }, venueKey: { S: "" }, venueName: { S: venueName }, artistName: { S: artistName }, recipient: { S: to }, subject: { S: subject }, message: { S: message }, template: { S: "test" }, replyToken: { S: replyToken }, createdAt: { S: at } }, ConditionExpression: once } },
        { Put: { TableName: tableName, Item: { userId: { S: "TOUR_MANAGER#OPT_OUT_TOKEN" }, tourId: { S: optOutTokenHash(replyToken) }, artistId: { S: userId }, outreachId: { S: id }, venueKey: { S: "" }, recipientHash: { S: normalizedRecipientHash(to) }, createdAt: { S: at }, expiresAt: { N: String(Math.floor(clock() / 1000) + 400 * 86400) } }, ConditionExpression: once } }
      ] }));
    } catch (error) { if (error?.name === "TransactionCanceledException") return { ok: false, reason: "already_sent" }; throw error; }
    const mark = (status, more = {}) => db.send(new commands.UpdateItemCommand({ TableName: tableName, Key: key, UpdateExpression: `SET #status = :status${more.messageId ? ", sentAt = :at, providerMessageId = :id" : ""}`, ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": { S: status }, ...(more.messageId ? { ":at": { S: at }, ":id": { S: more.messageId } } : {}) } }));
    let sent;
    try { sent = await sendBookingEmail({ userId, sendId: id, artistName, venueName, to, subject, message, replyToken, verified: false }); } catch (error) { await mark("failed"); return { ok: false, reason: error?.name || "Error" }; }
    if (!sent?.messageId) { await mark("failed"); return { ok: false, reason: "not_accepted" }; }
    await db.send(new commands.TransactWriteItemsCommand({ TransactItems: [{ Put: { TableName: tableName, Item: { ...providerMessageKey(sent.messageId), artistId: { S: userId }, sendId: { S: id }, recipientHash: { S: normalizedRecipientHash(to) }, createdAt: { S: at } }, ConditionExpression: once } }] }));
    await mark("sent", { messageId: sent.messageId });
    return { ok: true };
  };
}
