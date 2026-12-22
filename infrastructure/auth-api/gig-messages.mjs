// Owner 2026-12-22: "a promoter can click on the folder and it opens all the tickets sold and the purchasers", "and then the
// promoter should be able to text that group of upcoming gigs". The people who bought tickets for one gig, and one message
// from its promoter to all of them, with the promoter's own upcoming gigs attached if they pick any.
// It arrives in SYNC (Orders) and in the bell, one private copy each: buyers never see each other, and the promoter never
// sees an email address or a phone number. It is never a phone SMS. A buyer who blocked the promoter, or turned that
// promoter's messages off, gets nothing.
const S = value => ({ S: String(value) }), N = value => ({ N: String(value) });
const UUID = /^[a-f0-9-]{36}$/i, MEMBER = /^[A-Za-z0-9-]{8,128}$/;
export const GIG_MESSAGE_LIMITS = { characters: 500, gigs: 5, perGigPerDay: 3 };
const BATCH = 100;

export function cleanGigMessage(value) {
  const text = String(value || "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return text && [...text].length <= GIG_MESSAGE_LIMITS.characters ? text : "";
}
async function inBatches(items, limit, worker) {
  const out = [];
  for (let start = 0; start < items.length; start += limit) out.push(...await Promise.all(items.slice(start, start + limit).map(worker)));
  return out;
}

// Every ticket of a gig with who paid for it. The name is the one kept on the order when it was paid; an older order is looked up.
export function createGigBuyers({ db, commands, tableName, memberName = async () => "" }) {
  const { GetItemCommand, QueryCommand } = commands;
  return async function gigBuyers(eventId) {
    const tickets = []; let from;
    do {
      const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :t)", ExpressionAttributeValues: { ":pk": S(`EVENT#${eventId}`), ":t": S("TICKET#") }, ConsistentRead: true, ...(from ? { ExclusiveStartKey: from } : {}) }));
      tickets.push(...(page.Items || [])); from = page.LastEvaluatedKey;
    } while (from);
    const orderIds = [...new Set(tickets.map(ticket => ticket.orderId?.S).filter(Boolean))].sort();
    const orders = new Map(await inBatches(orderIds, 20, async id => [id, (await db.send(new GetItemCommand({ TableName: tableName, Key: { pk: S(`ORDER#${id}`), sk: S("META") }, ConsistentRead: true }))).Item || {}]));
    // Someone whose every ticket was refunded isn't coming: they stay on the list, but get no message.
    const going = new Set(tickets.filter(ticket => ticket.status?.S !== "refunded").map(ticket => ticket.orderId?.S));
    const buyers = new Map();
    for (const [orderId, order] of orders) {
      const id = order.buyerId?.S || "", key = MEMBER.test(id) && id !== "erased" ? id : orderId;
      const buyer = buyers.get(key) || { id: key === id ? id : "", orderId, name: "", refunded: true };
      if (going.has(orderId) && buyer.refunded) Object.assign(buyer, { refunded: false, orderId });
      buyer.name ||= order.buyerName?.S || ""; buyers.set(key, buyer);
      order.buyer = buyer;
    }
    await inBatches([...buyers.values()].filter(buyer => buyer.id && !buyer.name), 8, async buyer => { buyer.name = await memberName(buyer.id).catch(() => ""); });
    return { tickets, buyers: [...buyers.values()], buyerOf: orderId => orders.get(orderId)?.buyer || null };
  };
}

export function gigMessageNotice({ tableName, email, senderEmail, messageId, eventId, orderId, title, text, gigs = [], at }) {
  return {
    TableName: tableName,
    Item: {
      userEmail: S(email), eventId: S(`gig_message#${messageId}`), type: S("gig_message"), actorEmail: S(senderEmail), title: S(String(title || "").slice(0, 120)), preview: S(text),
      ticketEventId: S(eventId), orderId: S(orderId), ...(gigs.length ? { gigs: { L: gigs.map(gig => ({ M: { id: S(gig.id), title: S(gig.title), startsAt: S(gig.startsAt), timezone: S(gig.timezone) } })) } } : {}),
      createdAt: S(at), read: { BOOL: false }, expiresAt: N(Math.floor(Date.parse(at) / 1000) + 90 * 86400)
    },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export function gigMessageFields(item) {
  if (item?.type?.S !== "gig_message") return {};
  return { title: item.title?.S || "", preview: item.preview?.S || "", ticketEventId: item.ticketEventId?.S || "", orderId: item.orderId?.S || "", gigs: (item.gigs?.L || []).map(({ M = {} }) => ({ id: M.id?.S || "", title: M.title?.S || "", startsAt: M.startsAt?.S || "", timezone: M.timezone?.S || "UTC" })) };
}

export function createGigMessages({ db, commands, authenticate, corsHeaders, tableName, noticesTable, gigBuyers, emailForUser, isBlocked, newsletter = async () => null, clock = Date.now }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand } = commands;
  const json = (statusCode, data, headers = {}) => ({ statusCode, headers: { ...headers, "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(data) });
  const get = async (pk, sk) => (await db.send(new GetItemCommand({ TableName: tableName, Key: { pk: S(pk), sk: S(sk) }, ConsistentRead: true }))).Item || null;
  const muteKey = (buyerId, organizerId) => [`USER#${buyerId}`, `GIGMUTE#${organizerId}`];
  const parse = event => { try { return JSON.parse(event?.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event?.body || "{}") || {}; } catch { return {}; } };

  async function send(eventId, userId, body, headers) {
    const gig = await get(`EVENT#${eventId}`, "META");
    if (!gig || gig.organizerId?.S !== userId) return json(403, { error: "Only the organizer can message this gig's ticket buyers." }, headers);
    const messageId = String(body.messageId || ""), after = Number(body.after || 0);
    if (!UUID.test(messageId) || !Number.isInteger(after) || after < 0) return json(400, { error: "Write a message of up to 500 characters." }, headers);
    // A long list goes out in parts: the first call keeps the message, the next ones carry on with the same words.
    let message = await get(`EVENT#${eventId}`, `MESSAGE#${messageId}`);
    if (!message) {
      const text = cleanGigMessage(body.text), at = new Date(clock()).toISOString();
      if (!text) return json(400, { error: "Write a message of up to 500 characters." }, headers);
      const ids = Array.isArray(body.gigs) ? [...new Set(body.gigs.map(String))] : [];
      if (ids.length > GIG_MESSAGE_LIMITS.gigs || ids.some(id => !UUID.test(id))) return json(400, { error: "Choose up to 5 of your upcoming gigs." }, headers);
      const gigs = await Promise.all(ids.map(id => get(`EVENT#${id}`, "META")));
      if (gigs.some(item => !item || item.organizerId?.S !== userId || item.status?.S !== "published" || !(Date.parse(item.endsAt?.S || item.startsAt?.S || "") > clock()))) return json(400, { error: "Choose up to 5 of your upcoming gigs." }, headers);
      const past = []; let from;
      do {
        const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :m)", ExpressionAttributeValues: { ":pk": S(`EVENT#${eventId}`), ":m": S("MESSAGE#") }, ConsistentRead: true, ...(from ? { ExclusiveStartKey: from } : {}) }));
        past.push(...(page.Items || [])); from = page.LastEvaluatedKey;
      } while (from);
      if (past.filter(item => Date.parse(item.createdAt?.S || "") > clock() - 86400e3).length >= GIG_MESSAGE_LIMITS.perGigPerDay) return json(429, { error: "You've sent 3 messages to this gig today. Try again tomorrow." }, headers);
      message = { pk: S(`EVENT#${eventId}`), sk: S(`MESSAGE#${messageId}`), entityType: S("gig_message"), organizerId: S(userId), text: S(text), createdAt: S(at), gigs: { L: gigs.map((item, index) => ({ M: { id: S(ids[index]), title: S(item.title?.S || ""), startsAt: S(item.startsAt?.S || ""), timezone: S(item.timezone?.S || "UTC") } })) } };
      try { await db.send(new PutItemCommand({ TableName: tableName, Item: message, ConditionExpression: "attribute_not_exists(pk)" })); }
      catch (error) { if (error?.name === "ConditionalCheckFailedException") return json(409, { error: "This message is already being sent." }, headers); throw error; }
    }
    const senderEmail = await emailForUser(userId);
    if (!senderEmail) return json(401, { error: "Authentication required." }, headers);
    const { buyers } = await gigBuyers(eventId);
    const people = buyers.filter(buyer => buyer.id && buyer.id !== userId && !buyer.refunded).sort((a, b) => a.id.localeCompare(b.id)), part = people.slice(after, after + BATCH);
    const gigs = (message.gigs?.L || []).map(({ M }) => ({ id: M.id.S, title: M.title.S, startsAt: M.startsAt.S, timezone: M.timezone.S }));
    const results = await inBatches(part, 8, async buyer => {
      try {
        if (await get(...muteKey(buyer.id, userId))) return "skipped";
        const email = await emailForUser(buyer.id);
        if (!email || await isBlocked(email, senderEmail)) return "skipped";
        await db.send(new PutItemCommand(gigMessageNotice({ tableName: noticesTable, email, senderEmail, messageId, eventId, orderId: buyer.orderId, title: gig.title?.S, text: message.text.S, gigs, at: message.createdAt.S })));
        return "sent";
      } catch (error) {
        if (error?.name === "ConditionalCheckFailedException") return "sent"; // already there: a retry never sends twice
        console.error("Gig message failed", messageId, error?.name || "error");
        return "failed";
      }
    });
    const count = kind => results.filter(result => result === kind).length, next = after + part.length;
    return json(200, { sent: count("sent"), failed: count("failed"), next: next < people.length ? next : null }, headers);
  }

  // The buyer's switch, reached from any message of that promoter.
  async function mute(eventId, userId, body, headers) {
    const organizerId = (await get(`EVENT#${eventId}`, "META"))?.organizerId?.S || "";
    if (!MEMBER.test(organizerId) || organizerId === userId) return json(404, { error: "Event not found." }, headers);
    const [pk, sk] = muteKey(userId, organizerId), Key = { pk: S(pk), sk: S(sk) };
    if (body.muted === false) await db.send(new DeleteItemCommand({ TableName: tableName, Key }));
    else await db.send(new PutItemCommand({ TableName: tableName, Item: { ...Key, entityType: S("gig_mute"), createdAt: S(new Date(clock()).toISOString()) } }));
    return json(200, { muted: body.muted !== false }, headers);
  }

  // Owner 2026-12-22: "the purchaser should have the option to subscribe to newsletter from that promoter". Asks whether the member
  // is on the promoter's list; { join: true } is their yes.
  async function subscribe(eventId, userId, body, headers) {
    const organizerId = (await get(`EVENT#${eventId}`, "META"))?.organizerId?.S || "";
    if (!MEMBER.test(organizerId) || organizerId === "erased" || organizerId === userId) return json(404, { error: "Event not found." }, headers);
    const list = await newsletter(organizerId, userId, { join: body.join === true, language: String(body.language || "") });
    return list?.act ? json(200, { act: list.act, joined: list.joined }, headers) : json(404, { error: "This promoter has no newsletter." }, headers);
  }

  return async function gigMessages(event) {
    const match = String(event?.rawPath || "").match(/^\/marketplace\/events\/([a-f0-9-]{36})\/(message|mute|newsletter)$/i);
    if (!match || event?.requestContext?.http?.method !== "POST") return null;
    const headers = corsHeaders(event?.headers?.origin || event?.headers?.Origin);
    if (!headers?.["access-control-allow-origin"]) return json(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!userId) return json(401, { error: "Authentication required." }, headers);
    const action = { message: send, mute, newsletter: subscribe }[match[2].toLowerCase()];
    return action(match[1], userId, parse(event), headers);
  };
}
