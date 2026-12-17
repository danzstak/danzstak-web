// Press replies (queue PRESS-REPLIES): an outlet answers one of DanzStak's own press releases at
// <token>@reply.danzstak.com. The token's route names the outlet and the release; the reply goes into that outlet's one
// SYNC thread on the official DanzStak account. Unsubscribe words in the reply put the address on the suppression list
// (the one booking mail and Signal invites share). Logs carry error names only, never an address or the words.
import { pressMessagesOwner, pressThreadKey, senderMatches, suppressionKey, unsubscribeAsked, OUTLET_KEY } from "./press-reply-core.mjs";

const s = (item, name) => typeof item?.[name]?.S === "string" ? item[name].S : "";

// route: the token's row; content: the cleaned reply; receivedAt: SES's own time (the same on every retry).
export async function acceptPressReply({ db, commands, tableName, route, token, sender, subject, content, messageHash, receivedAt, nowMs = Date.now() }) {
  const outletKey = s(route, "outletKey"), recipient = s(route, "recipient");
  if (!OUTLET_KEY.test(outletKey) || !recipient || Number(route?.expiresAt?.N || 0) <= Math.floor(nowMs / 1000)) return { accepted: false };
  if (!senderMatches(sender, recipient)) return { accepted: false, review: "sender_mismatch" };
  const words = String(content || "").slice(0, 4000);
  if (!words) return { accepted: false };
  const at = new Date(nowMs).toISOString(), when = /^\d{4}-\d{2}-\d{2}T/.test(String(receivedAt || "")) ? new Date(receivedAt).toISOString() : at;
  const unsubscribed = unsubscribeAsked({ subject, text: words, originalSubject: s(route, "subject") });
  const messageKey = { userId: { S: pressMessagesOwner(outletKey) }, tourId: { S: `${when}#in#${messageHash}` } };
  const values = {
    ":name": { S: s(route, "outletName") || outletKey.slice(7) }, ":outlet": { S: outletKey }, ":recipient": { S: recipient },
    ":release": { S: s(route, "releaseId") }, ":title": { S: s(route, "releaseTitle") }, ":subject": { S: s(route, "subject") },
    ":token": { S: token }, ":sender": { S: sender }, ":at": { S: when }, ":preview": { S: words.replace(/\s+/g, " ").slice(0, 160) },
    ":in": { S: "inbound" }, ":one": { N: "1" }, ":zero": { N: "0" }
  };
  let update = "SET outletName = :name, outletKey = :outlet, recipient = if_not_exists(recipient, :recipient), releaseId = :release, releaseTitle = :title, subject = :subject, replyToken = :token, lastSender = :sender, lastAt = :at, lastPreview = :preview, lastDirection = :in, createdAt = if_not_exists(createdAt, :at), unread = if_not_exists(unread, :zero) + :one";
  if (unsubscribed) { update += ", unsubscribedAt = :at"; }
  try {
    await db.send(new commands.TransactWriteItemsCommand({ TransactItems: [
      { Put: { TableName: tableName, Item: { ...messageKey, direction: { S: "inbound" }, content: { S: words }, sender: { S: sender }, subject: { S: String(subject || "").slice(0, 200) }, releaseId: { S: s(route, "releaseId") }, releaseTitle: { S: s(route, "releaseTitle") }, ...(unsubscribed ? { unsubscribe: { BOOL: true } } : {}), createdAt: { S: when } }, ConditionExpression: "attribute_not_exists(userId)" } },
      { Update: { TableName: tableName, Key: pressThreadKey(outletKey), UpdateExpression: update, ExpressionAttributeValues: values } }
    ] }));
  } catch (error) {
    const existing = await db.send(new commands.GetItemCommand({ TableName: tableName, Key: messageKey, ConsistentRead: true }));
    if (existing.Item) return { accepted: true, duplicate: true };
    throw error;
  }
  if (unsubscribed) {
    // The address DanzStak wrote to, and the one that answered when it differs. An opt-out replaces a bounce record.
    for (const address of [...new Set([recipient, sender].filter(Boolean))]) {
      try {
        await db.send(new commands.UpdateItemCommand({ TableName: tableName, Key: suppressionKey(address), UpdateExpression: "SET reason = :reason, #source = :source, optedOutAt = :at", ConditionExpression: "attribute_not_exists(userId) OR reason = :bounce", ExpressionAttributeNames: { "#source": "source" }, ExpressionAttributeValues: { ":reason": { S: "recipient_opt_out" }, ":source": { S: "press_reply" }, ":at": { S: at }, ":bounce": { S: "permanent_bounce" } } }));
      } catch (error) { if (error?.name !== "ConditionalCheckFailedException") console.error("Press opt-out not saved:", error?.name || "Error"); }
    }
  }
  return { accepted: true, unsubscribed };
}
