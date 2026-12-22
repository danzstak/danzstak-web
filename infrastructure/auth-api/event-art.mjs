// EVENT-ART (docs/tasks/QUEUE.md, owner 18 Dec 2026): "Sigmund logo/flyer should go in the events section for promoters
// if they sell tickets on danzstak they get free flyers and logo created to put on flyers".
//
// The owner's answers the same evening:
// - who: "Event with tickets on sale": the event's own promoter, while the event sells tickets on DanzStak;
// - how many: "Users may create 4 logos or so" (a cap of 4 made logos) and "A logo + 3 flyers" (3 flyers), with
//   "3 remakes each";
// - "So they may upload the logos or create one" and "Uploads dont count": uploaded logos are free and don't count;
// - "there could be 10 or more logos to a flyer": the page sets as many as are picked in a logo row;
// - flyer words "filled from the event" and "let users choose the font": the page sets them, never the model;
// - "Keep what was made": an event taken off sale keeps its pictures, but makes no new ones;
// - "some have the flyer ready then its just upload flyer": none of this is needed to post an event.
//
// Pictures come from SIGMUND-ART's model behind the same `art` connector and the same day and month spend caps
// (sigmund-art.mjs). Every made picture is marked Made with AI. The promoter's pictures sit in their own partition of
// the tours table ("event-art#<userId>", one "<eventId>#…" row each) and their files in their own media folder
// (sigmund/art/<prefix>/events/), so Delete my account and the media purge take them with the rest.
import { connectorKey } from "./sigmund-connectors.mjs";
import { AI_LABEL, ART_CONNECTOR, COST_CAPS, MEMORY_TABLE, NEGATIVE_PROMPT, LOGO_NEGATIVE, PHOTO_MAX_BYTES, SPEND_KEYS, briefRule, cleanName, jpegSize, priceCents, sfDay, withoutName, RULES } from "./sigmund-art.mjs";

export const EVENT_ART_PATH = "/sigmund/event-art";
export const GIFT = Object.freeze({ logos: 4, flyers: 3, remakes: 3 });
// Claude's number, for the owner's OK: room for "10 or more logos to a flyer", with a ceiling on stored uploads.
export const UPLOADS_MAX = 24;
export const LOGO_SIZE = Object.freeze([1024, 1024]);
export const FLYER_SIZE = Object.freeze([1024, 1280]);
export const BRIEF_MAX = 300;
export const eventPartition = userId => `event-art#${userId}`;
export const eventFolder = prefix => `sigmund/art/${prefix}/events/`;
export const rowKey = (eventId, ref) => `${eventId}#${ref}`;
const EVENT_ID = /^[a-f0-9-]{36}$/i;
const REF = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z#[a-f0-9]{16}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Words about lettering are taken out of the brief: the model can't spell, so it is asked for pictures only, and it
// reads "no text" as "text" (owner 18 Dec 2026, "Something strange"). Nothing in a prompt is a "no".
const WORDY = /\b(?:text|texts|letters?|lettering|words?|wording|fonts?|typefaces?|typography|titles?|captions?|names?|named|called|writing|written|spelled|logos?|flyers?|posters?)\b/gi;
export function cleanBrief(name, brief) {
  let rest = withoutName(name, String(brief || "")).replace(WORDY, " ")
    .replace(/\b(?:please\s+)?(?:make|draw|create|do|give\s+me)\s+(?:me\s+)?(?:another|one\s+more|a\s+new|new|one|a|an)?\b/gi, " ")
    .replace(/\s+/g, " ").trim();
  // Words left hanging once the lettering words are out ("with different", "in", "and"), until none are left.
  for (let before = ""; before !== rest;) {
    before = rest;
    rest = rest.replace(/\b(?:with|in|and|for|of|a|an|the|on|using)\s+(?=(?:with|in|and|for|of|a|an|the|on|using)\b)/gi, "")
      .replace(/^(?:with|in|and|for|of|on|using)\s+/i, "")
      .replace(/\b(?:with|in|and|for|of|a|an|the|different|other|new|another|some|using|that|has|have)\s*(?=[,.;:!?]|$)/gi, " ")
      .replace(/\s+([,.;:!?])/g, "$1").replace(/\s+/g, " ").trim().replace(/^[,.;:!?\s]+|[,.;:!?\s]+$/g, "");
  }
  return rest;
}
export function eventLogoPrompt(name, brief) {
  const rest = cleanBrief(name, brief);
  return `A bold, simple graphic emblem for a music night${rest ? `: ${rest}` : ""}, centred on a plain background. Pure imagery: shapes, symbols, light and colour only.`;
}
export function eventFlyerPrompt(name, brief) {
  const rest = cleanBrief(name, brief);
  return `Background artwork for a music night${rest ? `: ${rest}` : ""}, with calm open space across the top and the bottom. Pure imagery: shapes, symbols, light and colour only.`;
}
// The rules for an event picture: the brief and the name go through SIGMUND-ART's checks.
export function eventRule(name, brief) {
  const clean = cleanName(name);
  const named = clean ? briefRule(`a ${clean.toLowerCase()} night`) : null;
  if (named === "brand" || named === "mark") return named;
  return briefRule(String(brief || "").replace(/\blogos?\b/gi, " "));
}

// "Event with tickets on sale": published, DanzStak ticket sales on, at least one ticket on sale, not yet started.
export function onSale(event, tiers, nowMs) {
  if (!event || event.status?.S !== "published" || event.ticketSalesEnabled?.BOOL !== true) return false;
  if (!(tiers || []).some(tier => tier.status?.S === "on_sale")) return false;
  const starts = Date.parse(event.startsAt?.S || "");
  return Number.isFinite(starts) && starts > nowMs;
}

export function pngSize(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24 || !buffer.subarray(0, 8).equals(PNG_MAGIC)) return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

export function createEventArt({ db, commands, marketplaceTable, toursTable, memoryTable = MEMORY_TABLE, tableName, authenticate, corsHeaders, allowedOrigins, mediaPrefixOf, putObject, deleteObject, signedUrl, paint = null, model = "", randomId, clock = Date.now, log = () => {} }) {
  const { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand } = commands;
  const S = value => ({ S: String(value) });
  const N = value => ({ N: String(value) });

  async function connectorOn() {
    const key = connectorKey(ART_CONNECTOR);
    const item = (await db.send(new GetItemCommand({ TableName: memoryTable, Key: { pk: S(key.pk), sk: S(key.sk) }, ConsistentRead: true }))).Item;
    return item?.on?.BOOL === true;
  }
  async function eventOf(eventId) {
    const [found, tiers] = await Promise.all([
      db.send(new GetItemCommand({ TableName: marketplaceTable, Key: { pk: S(`EVENT#${eventId}`), sk: S("META") }, ConsistentRead: true })),
      db.send(new QueryCommand({ TableName: marketplaceTable, KeyConditionExpression: "pk = :pk AND begins_with(sk, :tier)", ExpressionAttributeValues: { ":pk": S(`EVENT#${eventId}`), ":tier": S("TIER#") }, ConsistentRead: true, Limit: 100 }))
    ]);
    return { event: found.Item || null, tiers: tiers.Items || [] };
  }
  // The same counters as SIGMUND-ART: event pictures share Sigmund's day and month caps.
  async function reserve(cents) {
    const { day, month } = sfDay(clock()), now = Math.floor(clock() / 1000);
    const update = (id, cap, keepDays) => ({ Update: {
      TableName: tableName, Key: { sessionId: S(id) },
      UpdateExpression: "ADD cents :c SET #t = :t, expiresAt = if_not_exists(expiresAt, :e)",
      ConditionExpression: "attribute_not_exists(cents) OR cents <= :room",
      ExpressionAttributeNames: { "#t": "type" },
      ExpressionAttributeValues: { ":c": N(cents), ":room": N(cap - cents), ":t": S("sigmund_art_spend"), ":e": N(now + keepDays * 86400) }
    } });
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [update(SPEND_KEYS.day(day), COST_CAPS.dayCents, 40), update(SPEND_KEYS.month(month), COST_CAPS.monthCents, 400)] }));
      return { day, month };
    } catch (error) {
      if (error?.name === "TransactionCanceledException") return null;
      throw error;
    }
  }
  async function giveBackSpend({ day, month }, cents) {
    for (const id of [SPEND_KEYS.day(day), SPEND_KEYS.month(month)]) {
      try { await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: S(id) }, UpdateExpression: "ADD cents :c", ExpressionAttributeValues: { ":c": N(-cents) } })); }
      catch (error) { log("Event art: spend not given back", error?.name || "Error"); }
    }
  }
  // One count on the event's gift record ("logos" or "flyers"), or one remake on the picture; null when used up.
  async function take(partition, sortKey, field, max) {
    try {
      await db.send(new UpdateItemCommand({
        TableName: toursTable, Key: { userId: S(partition), tourId: S(sortKey) },
        UpdateExpression: "ADD #f :one SET #t = if_not_exists(#t, :t)",
        ConditionExpression: "attribute_not_exists(#f) OR #f < :max",
        ExpressionAttributeNames: { "#f": field, "#t": "type" },
        ExpressionAttributeValues: { ":one": N(1), ":max": N(max), ":t": S(sortKey.endsWith("#gift") ? "event_art_gift" : "event_art") }
      }));
      return true;
    } catch (error) {
      if (error?.name === "ConditionalCheckFailedException") return false;
      throw error;
    }
  }
  async function giveBack(partition, sortKey, field) {
    try { await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(sortKey) }, UpdateExpression: "ADD #f :minus", ExpressionAttributeNames: { "#f": field }, ExpressionAttributeValues: { ":minus": N(-1) } })); }
    catch (error) { log("Event art: count not given back", error?.name || "Error"); }
  }
  async function items(partition, eventId) {
    const all = [];
    let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p AND begins_with(tourId, :e)", ExpressionAttributeValues: { ":p": S(partition), ":e": S(`${eventId}#`) }, ExclusiveStartKey: start, ConsistentRead: true }));
      all.push(...(page.Items || []));
      start = page.LastEvaluatedKey;
    } while (start && all.length < 400);
    return all;
  }
  const view = item => ({
    ref: String(item.tourId?.S || "").replace(/^[a-f0-9-]{36}#/i, ""), kind: item.kind?.S || "", root: item.root?.S || "", remakes: Number(item.remakes?.N || 0),
    name: item.name?.S || "", brief: item.brief?.S || "", width: Number(item.width?.N || 0), height: Number(item.height?.N || 0),
    ai: item.ai?.BOOL === true, label: item.label?.S || "", at: item.at?.S || "", url: signedUrl(item.key?.S || "")
  });
  async function state(userId, eventId, records) {
    const all = await items(eventPartition(userId), eventId), gift = all.find(item => item.tourId?.S === rowKey(eventId, "gift"));
    const pictures = all.filter(item => REF.test(String(item.tourId?.S || "").slice(eventId.length + 1))).sort((a, b) => String(b.tourId.S).localeCompare(String(a.tourId.S))).map(view);
    return {
      onSale: onSale(records.event, records.tiers, clock()), gift: GIFT, uploadsMax: UPLOADS_MAX,
      used: { logos: Number(gift?.logos?.N || 0), flyers: Number(gift?.flyers?.N || 0) },
      pictures, label: AI_LABEL,
      event: { title: records.event.title?.S || "", startsAt: records.event.startsAt?.S || "", timezone: records.event.timezone?.S || "UTC", venueName: records.event.venueName?.S || "", venueAddress: records.event.venueAddress?.S || "" }
    };
  }
  const record = (partition, ref, fields) => new PutItemCommand({
    TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)",
    Item: { userId: S(partition), tourId: S(ref), type: S("event_art"), ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, typeof value === "boolean" ? { BOOL: value } : typeof value === "number" ? N(value) : S(value)])) }
  });

  async function handle(event, method, path) {
    if (path !== EVENT_ART_PATH) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!["GET", "POST"].includes(method)) return reply(405, { error: "Method not allowed." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    try {
      let body = {};
      if (method === "POST") {
        try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { body = null; }
        if (!body || typeof body !== "object") return reply(400, { error: "Bad request." });
      }
      const eventId = String(method === "GET" ? event.queryStringParameters?.event || "" : body.event || "");
      if (!EVENT_ID.test(eventId)) return reply(400, { error: "Bad request." });
      const records = await eventOf(eventId);
      // Only the event's own promoter; anyone else is told nothing about it.
      if (!records.event || records.event.organizerId?.S !== session.userId) return reply(404, { error: "Event not found." });
      if (method === "GET") return reply(200, { on: await connectorOn(), ...(await state(session.userId, eventId, records)) });

      const action = String(body.action || "");
      if (!REQUEST_ID.test(String(body.requestId || ""))) return reply(400, { error: "Bad request." });
      const partition = eventPartition(session.userId), at = new Date(clock()).toISOString();
      const prefix = await mediaPrefixOf(session.userId);
      if (!/^[a-f0-9]{24}$/.test(String(prefix || ""))) return reply(400, { error: "Bad request." });

      if (action === "make" || action === "remake") {
        if (!onSale(records.event, records.tiers, clock())) return reply(403, { error: "Free pictures are for events with tickets on sale on DanzStak. What was made stays.", offSale: true });
        if (!(await connectorOn())) return reply(403, { error: "Pictures are switched off." });
        let kind, name, brief, root = "";
        if (action === "make") {
          kind = String(body.kind || "");
          if (!["logo", "flyer"].includes(kind)) return reply(400, { error: "Bad request." });
          name = cleanName(body.name || records.event.title?.S || "");
          brief = String(body.brief || "").replace(/\s+/g, " ").trim();
          if (brief.length > BRIEF_MAX) return reply(400, { error: "Bad request." });
        } else {
          root = String(body.ref || "");
          if (!REF.test(root)) return reply(400, { error: "Bad request." });
          const first = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(rowKey(eventId, root)) }, ConsistentRead: true }))).Item;
          if (!first || first.root?.S) return reply(404, { error: "No such picture." });
          kind = first.kind?.S; name = first.name?.S || ""; brief = first.brief?.S || "";
          if (!["logo", "flyer"].includes(kind)) return reply(400, { error: "Bad request." });
        }
        const rule = eventRule(name, brief);
        if (rule) return reply(422, { rule, words: RULES[rule] });
        if (!model || typeof paint !== "function") return reply(503, { error: "The picture model isn't chosen yet." });
        const counted = action === "make" ? [partition, rowKey(eventId, "gift"), kind === "logo" ? "logos" : "flyers", kind === "logo" ? GIFT.logos : GIFT.flyers] : [partition, rowKey(eventId, root), "remakes", GIFT.remakes];
        if (!(await take(...counted))) return reply(409, { error: action === "make" ? "All the free ones are made." : "All 3 remakes are used.", usedUp: true });
        const cents = priceCents();
        const held = await reserve(cents);
        if (!held) { await giveBack(...counted.slice(0, 3)); return reply(429, { error: "Sigmund has made all the pictures he can today. Try again tomorrow.", capped: true }); }
        const [width, height] = kind === "logo" ? LOGO_SIZE : FLYER_SIZE;
        let png;
        try {
          png = await paint({ brief: kind === "logo" ? eventLogoPrompt(name, brief) : eventFlyerPrompt(name, brief), negative: kind === "logo" ? LOGO_NEGATIVE : NEGATIVE_PROMPT, width, height });
          if (!Buffer.isBuffer(png) || !png.length) throw new Error("No picture");
        } catch (error) {
          await giveBackSpend(held, cents);
          await giveBack(...counted.slice(0, 3));
          log("Event art: the model made no picture", error?.status ? `HTTP ${error.status}` : (error?.code || error?.name || "Error"));
          return reply(502, { error: "No picture this time. It wasn't counted." });
        }
        const id = randomId(), key = `${eventFolder(prefix)}${id}.png`, ref = `${at}#${id}`;
        await putObject({ key, body: png, contentType: "image/png" });
        const fields = { key, kind, name, brief, width, height, at, accountId: session.userId, eventId, model, ai: true, label: AI_LABEL, cents, remakes: 0, ...(root ? { root } : {}) };
        await db.send(record(partition, rowKey(eventId, ref), fields));
        return reply(200, { picture: view({ tourId: S(ref), ...Object.fromEntries(Object.entries(fields).map(([n, v]) => [n, typeof v === "boolean" ? { BOOL: v } : typeof v === "number" ? N(v) : S(v)])) }), ...(await state(session.userId, eventId, records)) });
      }

      // A logo the promoter uploads: free, never counted, placed as it is. Upload needs the tick (SIGMUND-FLYER).
      if (action === "upload") {
        if (body.mine !== true) return reply(400, { error: "Tick that these pictures are yours to use, or that you have permission.", tick: true });
        const image = String(body.image || "");
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > Math.ceil(PHOTO_MAX_BYTES / 3) * 4) return reply(413, { error: "That picture is over 3 MB." });
        const buffer = Buffer.from(image, "base64"), png = pngSize(buffer), jpeg = png ? null : jpegSize(buffer), size = png || jpeg;
        if (!size || size.width < 16 || size.height < 16 || size.width > 4096 || size.height > 4096) return reply(415, { error: "Logos can be PNG or JPEG." });
        const uploads = (await items(partition, eventId)).filter(item => item.kind?.S === "upload").length;
        if (uploads >= UPLOADS_MAX) return reply(409, { error: "That's the most logos one event can keep. Delete one first." });
        const id = randomId(), ext = png ? "png" : "jpg", key = `${eventFolder(prefix)}${id}.${ext}`, ref = `${at}#${id}`;
        const name = String(body.name || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 80);
        await putObject({ key, body: buffer, contentType: png ? "image/png" : "image/jpeg" });
        await db.send(record(partition, rowKey(eventId, ref), { key, kind: "upload", name, width: size.width, height: size.height, at, accountId: session.userId, eventId, ai: false, mine: true }));
        return reply(200, await state(session.userId, eventId, records));
      }

      // Delete one of this event's pictures. A count, once used, is not given back.
      if (action === "delete") {
        const ref = String(body.ref || "");
        if (!REF.test(ref)) return reply(400, { error: "Bad request." });
        const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(rowKey(eventId, ref)) }, ConsistentRead: true }))).Item;
        if (!item?.key?.S) return reply(404, { error: "No such picture." });
        await deleteObject(item.key.S);
        await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(rowKey(eventId, ref)) } }));
        return reply(200, await state(session.userId, eventId, records));
      }
      return reply(400, { error: "Bad request." });
    } catch (error) {
      log("Event art failed", error?.name || "Error");
      return reply(500, { error: "That didn't work. Try again." });
    }
  }
  return { handle };
}
