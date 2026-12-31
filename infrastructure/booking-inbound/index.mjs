import { createHash } from "node:crypto";
import { DynamoDBClient, GetItemCommand, PutItemCommand, TransactWriteItemsCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { headerValue, decodePart, decodeSubject, cleanReply, fromAddress, receiptIsSafe, replySender } from "./mime.mjs";
import { bookingReplyNotice, bookingNoticeWrites } from "./notice.mjs";
import { pressTokenKey, senderMatches } from "./press-reply-core.mjs";
import { acceptPressReply } from "./press.mjs";
import { acceptNoteAnswer, noteRoute } from "./note.mjs";
import { acceptFreshMail, bandName } from "./fresh.mjs";
import { answeredIds } from "./thread.mjs";
import { writtenByAMachine } from "./sigmund-note-core.mjs";

const inboundRegion = process.env.AWS_REGION || "us-east-1";
const appRegion = process.env.APP_REGION || "us-west-1";
const bucket = process.env.INBOUND_BUCKET || "";
const tableName = process.env.TOURS_TABLE || "DANZSTAK-Tours";
const noticeTable = process.env.ENGAGEMENT_NOTIFICATIONS_TABLE || "DANZSTAK-EngagementNotifications";
// 16-F: when set (plus dynamodb:PutItem on that table), booking replies also push to the artist's lock screen.
const outboxTable = process.env.ACTIVITY_PUSH_OUTBOX_TABLE || "";
// The raw email SES saved, read only once a route was found (2 MB at most).
async function rawMail(messageId) {
  const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: `incoming/${messageId}` }));
  const bytes = await object.Body.transformToByteArray();
  return bytes.byteLength > MAX_RAW_BYTES ? "" : Buffer.from(bytes).toString("utf8");
}
const s3 = new S3Client({ region: inboundRegion, maxAttempts: 3 });
const db = new DynamoDBClient({ region: appRegion, maxAttempts: 3 });
const TOKEN_OWNER = "TOUR_MANAGER#OPT_OUT_TOKEN";
const MAX_RAW_BYTES = 2 * 1024 * 1024;

const isAutomatic = raw => { const said = name => headerValue(raw, name); return writtenByAMachine({ auto: said("Auto-Submitted"), precedence: said("Precedence"), autoreply: said("X-Autoreply") || said("X-Autorespond"), from: said("From"), returnPath: said("Return-Path"), type: said("Content-Type"), subject: decodeSubject(said("Subject")) }); };
const hash = value => createHash("sha256").update(String(value || "")).digest("hex");
const tokenKey = token => ({ userId: { S: TOKEN_OWNER }, tourId: { S: hash(`tour-manager-opt-out:${token}`) } });
const sendKey = (artistId, outreachId) => ({ userId: { S: artistId }, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${outreachId}` } });
const normalizeEmail = value => String(value || "").match(/<?([^\s<>@]+@[^\s<>@]+)>?/i)?.[1]?.toLowerCase() || "";

// A mail that isn't kept always leaves one line with the reason: never who wrote, never the words, never an address.
export async function handler(event) {
  const answer = await sorted(event);
  if (!answer?.accepted) console.warn("Booking mail not kept", JSON.stringify({ why: answer?.why || answer?.review || "refused" }));
  return answer;
}
async function sorted(event) {
  const record = event?.Records?.[0]?.ses, messageId = record?.mail?.messageId || "", receipt = record?.receipt;
  if (!bucket || !messageId || !receiptIsSafe(receipt)) return { accepted: false, why: "not_safe" };
  const routedAddress = (receipt.recipients || []).map(normalizeEmail).find(address => /^[a-f0-9]{64}@reply\.danzstak\.com$/.test(address));
  if (!routedAddress) return await freshMail(record, messageId, bandName(receipt.recipients));
  const token = routedAddress.split("@")[0], route = (await db.send(new GetItemCommand({ TableName: tableName, Key: tokenKey(token), ConsistentRead: true }))).Item;
  // Not a booking route: a reply to one of DanzStak's own press releases (PRESS-REPLIES) goes to the official account's SYNC.
  if (!route) return await pressReply(record, messageId, token);
  if (!route?.artistId?.S || !route?.outreachId?.S || Number(route.expiresAt?.N || 0) <= Math.floor(Date.now() / 1000)) return { accepted: false, why: "old_route" };
  const source = (await db.send(new GetItemCommand({ TableName: tableName, Key: sendKey(route.artistId.S, route.outreachId.S), ConsistentRead: true }))).Item;
  if (!source) return { accepted: false, why: "no_thread" };
  const raw = await rawMail(messageId);
  if (!raw) return { accepted: false, why: "too_big" };
  const { sender, other } = replySender({ from: headerValue(raw, "From"), envelope: record.mail?.source, recipient: source.recipient?.S, automatic: isAutomatic(raw) });
  if (!sender) return { accepted: false, review: "sender_mismatch" };
  const words = cleanReply(decodePart(raw));
  if (!words) return { accepted: false, why: "no_words" };
  const content = other ? `From: ${sender}\n\n${words}` : words; // the artist sees who answered when it isn't the address they wrote to
  const at = new Date().toISOString(), dedupe = hash(messageId), replyKey = { userId: { S: route.artistId.S }, tourId: { S: `TOUR_MANAGER#BOOKING_REPLY#${route.outreachId.S}#email#${dedupe}` } };
  try {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Put: { TableName: tableName, Item: { ...replyKey, outreachId: { S: route.outreachId.S }, venueKey: { S: route.venueKey?.S || "" }, direction: { S: "inbound" }, action: { S: "reply" }, content: { S: content }, source: { S: "email" }, sender: { S: sender }, providerMessageId: { S: messageId }, createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } },
      { Update: { TableName: tableName, Key: sendKey(route.artistId.S, route.outreachId.S), UpdateExpression: "SET #status = :replied, repliedAt = :at", ConditionExpression: "attribute_exists(userId)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":replied": { S: source.direction?.S === "inbound" ? "received" : "replied" }, ":at": { S: at } } } } // mail that came in by itself never becomes a sent pitch
    ] }));
    // Shared venue freshness (task 07): a real reply proves the club is alive. Dates only; best effort.
    const venueKey = route.venueKey?.S || "";
    if (venueKey.length >= 6 && venueKey.length <= 240 && /^[a-zA-Z0-9_.:-]+$/.test(venueKey)) {
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: { userId: { S: "BOOKING#VENUE_SIGNAL" }, tourId: { S: venueKey } }, UpdateExpression: "SET lastReplyAt = :at", ConditionExpression: "attribute_not_exists(lastReplyAt) OR lastReplyAt < :at", ExpressionAttributeValues: { ":at": { S: at } } })).catch(error => { if (error.name !== "ConditionalCheckFailedException") console.error("Venue signal not recorded:", error.name); });
    }
    await tellArtist({ artistEmail: source.artistEmail?.S, outreachId: route.outreachId.S, dedupe: dedupe.slice(0, 40), venueName: source.venueName?.S, preview: content, at });
    return { accepted: true };
  } catch (error) {
    const existing = await db.send(new GetItemCommand({ TableName: tableName, Key: replyKey, ConsistentRead: true }));
    if (existing.Item) return { accepted: true, duplicate: true };
    throw error;
  }
}

// Bell notification for the artist (owner 2026-11-16). Best effort: the reply is already saved. 16-F: bell + lock-screen push.
async function tellArtist(about) {
  try {
    const notice = bookingReplyNotice({ tableName: noticeTable, action: "reply", ...about });
    if (notice) await db.send(new TransactWriteItemsCommand({ TransactItems: bookingNoticeWrites(notice, outboxTable) }));
  } catch (error) { if (error.name !== "ConditionalCheckFailedException" && error.name !== "TransactionCanceledException") console.error("Booking reply notice not saved:", error.name); }
}

// Mail to a band's own address (fresh.mjs).
async function freshMail(record, messageId, name) {
  if (!name) return { accepted: false, why: "no_name" };
  const raw = await rawMail(messageId), from = headerValue(raw, "From"); if (!raw) return { accepted: false, why: "too_big" };
  return acceptFreshMail({ db, commands: { GetItemCommand, TransactWriteItemsCommand }, tableName, name, sender: fromAddress(from), from: decodeSubject(from), subject: decodeSubject(headerValue(raw, "Subject")), content: cleanReply(decodePart(raw)), messageId, automatic: isAutomatic(raw), answers: answeredIds(headerValue(raw, "References"), headerValue(raw, "In-Reply-To")), tell: tellArtist });
}

// Sigmund's setup note (docs/tasks/89-sigmund-server-setup.md): "this isn't the band" and "stop". An answer that can't be read still means a person has to look.
async function noteReply(messageId, token) {
  const owner = await noteRoute({ db, commands: { GetItemCommand }, tableName, token }); if (!owner) return { accepted: false, why: "no_route" };
  const raw = await rawMail(messageId), automatic = Boolean(raw) && isAutomatic(raw);
  return acceptNoteAnswer({ db, commands: { UpdateItemCommand }, tableName, owner, automatic, content: raw && cleanReply(decodePart(raw)) || "unreadable" });
}

async function pressReply(record, messageId, token) {
  const route = (await db.send(new GetItemCommand({ TableName: tableName, Key: pressTokenKey(token), ConsistentRead: true }))).Item;
  if (!route) return await noteReply(messageId, token);
  if (!route?.outletKey?.S) return { accepted: false, why: "no_outlet" };
  if (Number(route.expiresAt?.N || 0) <= Math.floor(Date.now() / 1000)) return { accepted: false, why: "old_route" };
  const raw = await rawMail(messageId);
  if (!raw) return { accepted: false, why: "too_big" };
  // The From line or the envelope sender, whichever is the outlet's (a newsroom's mail service may use its own envelope).
  const candidates = [headerValue(raw, "From"), record.mail?.source].map(normalizeEmail).filter(Boolean);
  const sender = candidates.find(address => senderMatches(address, route.recipient?.S)) || candidates[0] || "", content = cleanReply(decodePart(raw));
  return acceptPressReply({ db, commands: { TransactWriteItemsCommand, UpdateItemCommand, GetItemCommand }, tableName, route, token, sender, subject: headerValue(raw, "Subject"), content, messageHash: hash(messageId), receivedAt: record.mail?.timestamp });
}
