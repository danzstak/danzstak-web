// Press replies in SYNC (queue PRESS-REPLIES; owner 2026-12-11: "And the replies come back to the account sync module").
//
// DanzStak's own press releases go out from "The Signal by DanzStak" with a Reply-To of <token>@reply.danzstak.com, one
// token per outlet and release. The inbound mail Lambda (infrastructure/booking-inbound) files each reply in that
// outlet's one thread on the official DanzStak account; the owner group reads the threads in SYNC → Press and answers
// from the same reply address. Row layout: press-reply-core.mjs.
//
//   POST /ops/press/reply-tokens   owner only: { releaseId, releaseTitle, subject, outlets: [{ outletKey, name?, email? }] }
//                                  → { tokens: [{ outletKey, replyTo }], skipped: [{ outletKey, reason }] }
//   direct invoke                  { "source": "danzstak.press-reply-tokens", "detail": <the same body> } (IAM only)
//   GET  /ops/press/replies        owner only: the threads (no address), newest first
//   GET  /ops/press/replies?outlet=<key>  owner only: one thread with its messages and the outlet's address
//   POST /ops/press/replies        owner only: { outletKey, content, clientMessageId } → emailed from the same reply address
//
// Members never see any of it: every route answers 403 "Not found" unless the session is in the danzstak-owner group.
// Logs carry error names only: never an address, a token or the words of a message.
import { randomBytes } from "node:crypto";
import {
  OUTLET_KEY, PRESS_SENT_OWNER, PRESS_THREAD_OWNER, PRESS_TOKEN_DAYS, RELEASE_ID, REPLY_DOMAIN, TOKEN,
  normalizeAddress, pressMessagesOwner, pressThreadKey, pressTokenKey, recipientHash, suppressionKey
} from "./press-reply-core.mjs";

export const PRESS_REPLY_ROUTES = Object.freeze(["/ops/press/reply-tokens", "/ops/press/replies"]);
export const MAX_OUTLETS = 500;
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const s = (item, name) => typeof item?.[name]?.S === "string" ? item[name].S : "";
const n = (item, name) => Number(item?.[name]?.N || 0) || 0;
const clip = (value, max) => String(value || "").replace(/[\r\n\u0000]+/g, " ").trim().slice(0, max);

export function createPressReplies({ db, commands, tableName, authenticate, isOwner, corsHeaders, allowedOrigins, readOutlet = async () => null, sendReply = null, clock = Date.now, newToken = () => randomBytes(32).toString("hex"), log = (message, name) => console.error(message, { errorName: name }) }) {
  const { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand } = commands;
  const iso = () => new Date(clock()).toISOString();

  const suppressed = async email => Boolean((await db.send(new GetItemCommand({ TableName: tableName, Key: suppressionKey(email), ConsistentRead: true }))).Item);

  // One token per outlet for one release. The token is returned once to the owner group (or the direct invoke) and kept
  // only as a hash; the thread row is made or refreshed so the outlet's name and address are ready when it answers.
  async function makeTokens(input) {
    const releaseId = String(input?.releaseId || "").trim().toLowerCase(), releaseTitle = clip(input?.releaseTitle, 160), subject = clip(input?.subject, 200);
    const outlets = Array.isArray(input?.outlets) ? input.outlets : null;
    if (!RELEASE_ID.test(releaseId)) return { status: 400, error: "Choose a release." };
    if (!outlets?.length || outlets.length > MAX_OUTLETS) return { status: 400, error: `Send 1 to ${MAX_OUTLETS} outlets.` };
    const at = iso(), expiresAt = Math.floor(clock() / 1000) + PRESS_TOKEN_DAYS * 86400, tokens = [], skipped = [];
    const seen = new Set();
    const one = async raw => {
      const outletKey = String(raw?.outletKey || "").trim().toLowerCase();
      if (!OUTLET_KEY.test(outletKey)) return skipped.push({ outletKey: outletKey.slice(0, 260), reason: "bad_key" });
      if (seen.has(outletKey)) return skipped.push({ outletKey, reason: "repeated" });
      seen.add(outletKey);
      const stored = (!raw?.email || !raw?.name) ? await readOutlet(outletKey).catch(() => null) : null;
      const email = normalizeAddress(raw?.email || stored?.contactEmail || ""), name = clip(raw?.name || stored?.name || outletKey.slice(7), 160);
      if (!EMAIL.test(email)) return skipped.push({ outletKey, reason: "no_address" });
      if (await suppressed(email)) return skipped.push({ outletKey, reason: "suppressed" });
      const token = newToken();
      if (!TOKEN.test(token)) throw new Error("Reply token is invalid");
      await db.send(new PutItemCommand({ TableName: tableName, Item: { ...pressTokenKey(token), outletKey: { S: outletKey }, outletName: { S: name }, releaseId: { S: releaseId }, releaseTitle: { S: releaseTitle }, subject: { S: subject }, recipient: { S: email }, recipientHash: { S: recipientHash(email) }, createdAt: { S: at }, expiresAt: { N: String(expiresAt) } }, ConditionExpression: "attribute_not_exists(userId)" }));
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: pressThreadKey(outletKey), UpdateExpression: "SET outletKey = :key, outletName = :name, recipient = :email, recipientHash = :hash, tokenAt = :at, createdAt = if_not_exists(createdAt, :at)", ExpressionAttributeValues: { ":key": { S: outletKey }, ":name": { S: name }, ":email": { S: email }, ":hash": { S: recipientHash(email) }, ":at": { S: at } } }));
      tokens.push({ outletKey, replyTo: `${token}@${REPLY_DOMAIN}` });
    };
    for (let index = 0; index < outlets.length; index += 10) await Promise.all(outlets.slice(index, index + 10).map(one));
    return { status: 200, releaseId, expiresAt: new Date(expiresAt * 1000).toISOString(), tokens, skipped };
  }

  async function threads() {
    const items = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: PRESS_THREAD_OWNER } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
    } while (start && items.length < 5000);
    // Only threads an outlet answered; never the address in the list.
    return items.filter(item => s(item, "lastAt")).map(item => ({
      outletKey: s(item, "outletKey") || s(item, "tourId"), outletName: s(item, "outletName"), releaseId: s(item, "releaseId"), releaseTitle: s(item, "releaseTitle"),
      lastAt: s(item, "lastAt"), lastPreview: s(item, "lastPreview"), lastDirection: s(item, "lastDirection") === "outbound" ? "outbound" : "inbound",
      unread: n(item, "unread"), unsubscribed: Boolean(s(item, "unsubscribedAt"))
    })).sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }

  async function thread(outletKey) {
    const item = (await db.send(new GetItemCommand({ TableName: tableName, Key: pressThreadKey(outletKey), ConsistentRead: true }))).Item;
    if (!item || !s(item, "lastAt")) return null;
    const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: pressMessagesOwner(outletKey) } }, ScanIndexForward: true, Limit: 300 }));
    if (n(item, "unread")) await db.send(new UpdateItemCommand({ TableName: tableName, Key: pressThreadKey(outletKey), UpdateExpression: "SET unread = :zero", ExpressionAttributeValues: { ":zero": { N: "0" } } })).catch(error => log("Press thread not marked read", error?.name || "Error"));
    return {
      thread: { outletKey, outletName: s(item, "outletName"), releaseId: s(item, "releaseId"), releaseTitle: s(item, "releaseTitle"), address: s(item, "lastSender") || s(item, "recipient"), unsubscribed: Boolean(s(item, "unsubscribedAt")), canReply: TOKEN.test(s(item, "replyToken")) && !s(item, "unsubscribedAt") },
      messages: (page.Items || []).map(message => ({
        id: s(message, "tourId"), direction: s(message, "direction") === "outbound" ? "outbound" : "inbound", content: s(message, "content"),
        from: s(message, "direction") === "outbound" ? "" : s(message, "sender"), releaseTitle: s(message, "releaseTitle"),
        status: s(message, "status") || (s(message, "direction") === "outbound" ? "sent" : "received"), unsubscribe: message.unsubscribe?.BOOL === true, at: s(message, "createdAt")
      }))
    };
  }

  // The owner's answer: one email to the outlet that wrote, From The Signal, with the same reply address as Reply-To, so
  // its next answer comes back into this thread. Once per client id; never to an address that asked to be left alone.
  async function reply(body) {
    const outletKey = String(body?.outletKey || "").trim().toLowerCase(), content = String(body?.content || "").trim(), clientMessageId = String(body?.clientMessageId || "").trim();
    if (!OUTLET_KEY.test(outletKey) || !/^[a-zA-Z0-9_-]{16,100}$/.test(clientMessageId) || content.length < 1 || content.length > 4000) return { status: 400, error: "Write a reply of 1 to 4,000 characters." };
    if (typeof sendReply !== "function") return { status: 503, error: "Replies aren't switched on." };
    const item = (await db.send(new GetItemCommand({ TableName: tableName, Key: pressThreadKey(outletKey), ConsistentRead: true }))).Item;
    const token = s(item, "replyToken"), to = normalizeAddress(s(item, "lastSender") || s(item, "recipient"));
    if (!item || !TOKEN.test(token) || !EMAIL.test(to)) return { status: 404, error: "This thread is unavailable." };
    if (s(item, "unsubscribedAt") || await suppressed(to) || await suppressed(s(item, "recipient"))) return { status: 409, error: "This outlet asked not to be emailed." };
    const at = iso(), key = { userId: { S: pressMessagesOwner(outletKey) }, tourId: { S: `${at}#out#${clientMessageId}` } };
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { userId: { S: PRESS_SENT_OWNER }, tourId: { S: clientMessageId }, outletKey: { S: outletKey }, messageKey: { S: key.tourId.S }, createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Put: { TableName: tableName, Item: { ...key, direction: { S: "outbound" }, content: { S: content }, status: { S: "sending" }, releaseId: { S: s(item, "releaseId") }, releaseTitle: { S: s(item, "releaseTitle") }, createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ] }));
    } catch (error) {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return { status: 200, duplicate: true, statusText: "sent" };
      throw error;
    }
    try {
      const delivery = await sendReply({ to, subject: s(item, "subject") || s(item, "releaseTitle") || "The Signal by DanzStak", message: content, replyToken: token, outletKey });
      if (!delivery?.messageId) throw new Error("Email provider did not accept the reply");
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: key, UpdateExpression: "SET #status = :sent, sentAt = :at, providerMessageId = :id", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":sent": { S: "sent" }, ":at": { S: iso() }, ":id": { S: delivery.messageId } } }));
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: pressThreadKey(outletKey), UpdateExpression: "SET lastAt = :at, lastPreview = :preview, lastDirection = :out", ExpressionAttributeValues: { ":at": { S: at }, ":preview": { S: content.replace(/\s+/g, " ").slice(0, 160) }, ":out": { S: "outbound" } } })).catch(error => log("Press thread not updated", error?.name || "Error"));
      return { status: 200, statusText: "sent" };
    } catch (error) {
      log("Press reply not sent", error?.name || "Error");
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: key, UpdateExpression: "SET #status = :review, failedAt = :at", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":review": { S: "not_sent" }, ":at": { S: iso() } } })).catch(() => null);
      return { status: 502, error: "The email didn't go out. Check the thread before trying again." };
    }
  }

  async function handle(event, method, path) {
    if (!PRESS_REPLY_ROUTES.includes(path)) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const answer = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    const allowed = path === "/ops/press/replies" ? ["GET", "POST"] : ["POST"];
    if (!allowed.includes(method)) return answer(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return answer(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return answer(403, { error: "Not found" });
    if (!await isOwner(session.userId)) return answer(403, { error: "Not found" });
    let body = {};
    if (method === "POST") { try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return answer(400, { error: "Bad request." }); } }
    try {
      if (path === "/ops/press/reply-tokens") { const { status, error, ...made } = await makeTokens(body); return answer(status, error ? { error } : made); }
      if (method === "GET") {
        const outlet = String(event.queryStringParameters?.outlet || "").trim().toLowerCase();
        if (!outlet) return answer(200, { threads: await threads() });
        if (!OUTLET_KEY.test(outlet)) return answer(400, { error: "Choose an outlet." });
        const found = await thread(outlet);
        return found ? answer(200, found) : answer(404, { error: "No such thread." });
      }
      const { status, error, ...done } = await reply(body);
      return answer(status, error ? { error } : done);
    } catch (error) { log("Press replies unavailable", error?.name || "Error"); return answer(503, { error: "Couldn't load. Try again." }); }
  }

  // The managing session's direct invoke (no web request can reach it: API Gateway events always carry requestContext).
  const isInvoke = event => event?.source === "danzstak.press-reply-tokens" && !event?.requestContext;
  async function invoke(event) { const { status, error, ...made } = await makeTokens(event?.detail || {}); return error ? { status, error } : made; }

  return { handle, invoke, isInvoke, makeTokens, threads, thread, reply };
}
