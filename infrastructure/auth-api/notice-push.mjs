// Owner 2026-12-23: "notifications should push to users. if any notifactions comes to the danzstak it should be pushed to
// that users device". Every row this server saves to a member's bell also gets a push-outbox row; the call service sends it
// to that member's devices (processNoticePush in call-signaling). It sits on the database client, so a kind of notice added
// later is pushed without anyone remembering to. Writers that already add their own outbox row (posts, bookings) are left alone.
import { createHash } from "node:crypto";

export const noticePushId = (email, eventId) => `notice#${createHash("sha256").update(`${email}\0${eventId}`).digest("hex").slice(0, 40)}`;

export function noticePushRows(input, { noticesTable, outboxTable }) {
  const puts = Array.isArray(input?.TransactItems) ? input.TransactItems.map(item => item.Put).filter(Boolean) : input?.Item ? [input] : [];
  if (puts.some(put => put.TableName === outboxTable)) return [];
  return puts.filter(put => put.TableName === noticesTable && put.Item?.userEmail?.S && put.Item?.eventId?.S && put.Item?.type?.S && put.Item.read?.BOOL !== true)
    .map(({ Item }) => ({
      eventId: { S: noticePushId(Item.userEmail.S, Item.eventId.S) }, noticeId: Item.eventId, recipientEmail: Item.userEmail, type: { S: "notice" }, status: { S: "pending" },
      createdAt: Item.createdAt?.S ? Item.createdAt : { S: new Date().toISOString() }, expiresAt: { N: String(Math.floor(Date.now() / 1000) + 30 * 86400) }
    }));
}

export function pushEveryNotice(db, { PutItemCommand, noticesTable, outboxTable }) {
  if (!outboxTable) return db;
  const send = db.send.bind(db);
  db.send = async (command, ...rest) => {
    const result = await send(command, ...rest);
    // Only after the notice is really saved, and a push that can't be queued never undoes the sale, gift or message.
    for (const Item of noticePushRows(command?.input, { noticesTable, outboxTable })) {
      await send(new PutItemCommand({ TableName: outboxTable, Item, ConditionExpression: "attribute_not_exists(eventId)" })).catch(error => {
        if (error?.name !== "ConditionalCheckFailedException") console.error("Notice push not queued", error?.name || "UnknownError");
      });
    }
    return result;
  };
  return db;
}
