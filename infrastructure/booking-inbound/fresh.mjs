// A band's own booking address, <name>@book.danzstak.com (owner, 31 Dec 2026). Somebody writes to it out of the blue and the mail opens a booking thread in
// the band's SYNC. The band answers there like in any other thread: the thread holds a reply token, and what comes back to it lands in the same place.
// The band behind a name is a row (userId "BAND_MAIL", tourId "<name>": artistId, artistName, artistEmail), never written in code. No row, no mail.
import { createHash, randomBytes } from "node:crypto";
import { pitchOf } from "./thread.mjs";
export const BAND_MAIL_OWNER = "BAND_MAIL", MAX_NEW_THREADS_A_DAY = 100;
const hash = value => createHash("sha256").update(String(value || "")).digest("hex"), flat = value => String(value || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();

export const bandName = addresses => (addresses || []).map(one => String(one || "").toLowerCase().match(/^<?([a-z0-9][a-z0-9._-]{1,39})@book\.danzstak\.com>?$/)?.[1]).find(Boolean) || "";
export const threadId = (artistId, sender) => `mail-${hash(`${artistId}|${sender}`).slice(0, 40)}`; // one thread for each person who writes
export const senderName = (from, sender) => flat(from).replace(/<[^>]*>\s*$/, "").replace(/^[\s"']+|[\s"']+$/g, "").slice(0, 120) || sender;

// What to write. "received" is no pitch: it counts in no list of sent emails, and stays that way when more mail comes.
export function freshWrites({ tableName, band, id, sender, name, subject, content, messageHash, messageId, at, known, token }) {
  const userId = band.artistId, send = { userId, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${id}` } }, seconds = Math.floor(Date.parse(at) / 1000);
  const reply = { Put: { TableName: tableName, Item: { userId, tourId: { S: `TOUR_MANAGER#BOOKING_REPLY#${id}#email#${messageHash}` }, outreachId: { S: id }, venueKey: { S: known?.venueKey?.S || "" }, direction: { S: "inbound" }, action: { S: "reply" }, content: { S: content }, source: { S: "email" }, sender: { S: sender }, providerMessageId: { S: messageId }, createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } };
  if (known) return [reply, { Update: { TableName: tableName, Key: send, UpdateExpression: "SET #status = :status, repliedAt = :at", ConditionExpression: "attribute_exists(userId)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": { S: known.direction?.S === "inbound" ? "received" : "replied" }, ":at": { S: at } } } }];
  return [reply,
    { Put: { TableName: tableName, Item: { ...send, direction: { S: "inbound" }, status: { S: "received" }, venueKey: { S: "" }, venueName: { S: name }, artistName: band.artistName || { S: "Artist" }, ...(band.artistEmail?.S ? { artistEmail: band.artistEmail } : {}), recipient: { S: sender }, subject: { S: subject }, replyToken: { S: token }, createdAt: { S: at }, repliedAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } },
    { Put: { TableName: tableName, Item: { userId: { S: "TOUR_MANAGER#OPT_OUT_TOKEN" }, tourId: { S: hash(`tour-manager-opt-out:${token}`) }, artistId: userId, outreachId: { S: id }, venueKey: { S: "" }, recipientHash: { S: hash(sender) }, createdAt: { S: at }, expiresAt: { N: String(seconds + 400 * 86400) } }, ConditionExpression: "attribute_not_exists(userId)" } },
    { Update: { TableName: tableName, Key: { userId: { S: BAND_MAIL_OWNER }, tourId: { S: `day#${userId.S}#${at.slice(0, 10)}` } }, UpdateExpression: "ADD threads :one SET expiresAt = :gone", ConditionExpression: "attribute_not_exists(threads) OR threads < :most", ExpressionAttributeValues: { ":one": { N: "1" }, ":most": { N: String(MAX_NEW_THREADS_A_DAY) }, ":gone": { N: String(seconds + 3 * 86400) } } } }
  ];
}

export async function acceptFreshMail({ db, commands, tableName, name, sender, from, subject, content, messageId, automatic, answers = [], tell, now = () => new Date().toISOString() }) {
  if (!name || !sender || /@(?:[a-z0-9-]+\.)*danzstak\.com$/.test(sender)) return { accepted: false, why: "no_sender" };
  const read = async Key => (await db.send(new commands.GetItemCommand({ TableName: tableName, Key, ConsistentRead: true }))).Item;
  const band = await read({ userId: { S: BAND_MAIL_OWNER }, tourId: { S: name } });
  if (!band?.artistId?.S || band.off?.BOOL) return { accepted: false, why: "no_band" };
  // A club the band wrote to, answering by hand to the band's address: its mail belongs in the thread of that pitch.
  const named = await pitchOf({ read, ids: answers, artistId: band.artistId.S }), answered = named ? await read({ userId: band.artistId, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${named}` } }) : null;
  if (automatic && answered?.recipient?.S !== sender) return { accepted: false, why: "machine" }; // "I'm away until Monday" from the club itself is worth knowing
  const pitched = answered ? named : (await read({ userId: band.artistId, tourId: { S: `TOUR_MANAGER#RECIPIENT_COOLDOWN#${hash(sender)}` } }))?.sendId?.S || "", own = answered || (pitched ? await read({ userId: band.artistId, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${pitched}` } }) : null);
  const other = Boolean(answered) && answered.recipient?.S !== sender, id = other || own?.recipient?.S === sender ? pitched : threadId(band.artistId.S, sender), messageHash = hash(messageId), at = now(), title = flat(subject).slice(0, 180) || "Email", who = senderName(from, sender);
  // Only plain words are kept: a picture or a file isn't opened, and he is told so instead of seeing nothing.
  const words = `${other ? `From: ${sender}\n\n` : ""}${content || "(No text in this email.)"}`; // a colleague answered: the band sees who
  const known = id === pitched ? own : await read({ userId: band.artistId, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${id}` } });
  try { await db.send(new commands.TransactWriteItemsCommand({ TransactItems: freshWrites({ tableName, band, id, sender, name: who, subject: title, content: known && !answered ? `${title}\n\n${words}`.slice(0, 4000) : words, messageHash, messageId, at, known, token: randomBytes(32).toString("hex") }) })); }
  catch (error) {
    if (await read({ userId: band.artistId, tourId: { S: `TOUR_MANAGER#BOOKING_REPLY#${id}#email#${messageHash}` } })) return { accepted: true, duplicate: true };
    if (!known && error.CancellationReasons?.at(-1)?.Code === "ConditionalCheckFailed") return { accepted: false, why: "too_many", review: "too_many" };
    throw error;
  }
  await tell({ artistEmail: band.artistEmail?.S, outreachId: id, dedupe: messageHash.slice(0, 40), venueName: known?.venueName?.S || who, preview: words, at });
  return { accepted: true };
}
