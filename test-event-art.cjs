"use strict";
// EVENT-ART (infrastructure/auth-api/event-art.mjs; owner 18 Dec 2026): free Sigmund logos and flyers for a promoter
// whose event sells tickets on DanzStak. Checks:
// - only the event's own organizer, from a DanzStak page; anyone else gets 404 and learns nothing;
// - "Event with tickets on sale": a draft, an event with DanzStak sales off, no ticket on sale, or a past event makes
//   nothing ("Keep what was made": its pictures still list);
// - 4 made logos and 3 flyers per event, 3 remakes each; the fifth logo, the fourth flyer and the fourth remake are
//   refused and nothing is painted; a failed picture gives its count and its cent back;
// - uploaded logos need the tick, are PNG or JPEG, are never counted, and are capped at UPLOADS_MAX per event;
// - the prompt never asks for words, letters or a name (FLUX draws what it reads, even after "no"); a brand name or an
//   artist's style is refused with SIGMUND-ART's rule;
// - the shared day cap stops event pictures too; files go in the organizer's own folder under sigmund/art/;
// - delete takes the file and the row; a count once used is not given back.
const assert = require("node:assert/strict");

(async () => {
  const art = await import("./infrastructure/auth-api/event-art.mjs");
  const { createEventArt, GIFT, UPLOADS_MAX, eventLogoPrompt, eventFlyerPrompt, cleanBrief, onSale, pngSize } = art;
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {} class PutItemCommand extends Command {} class QueryCommand extends Command {}
  class DeleteItemCommand extends Command {} class UpdateItemCommand extends Command {} class TransactWriteItemsCommand extends Command {}
  const tables = new Map(), table = name => { if (!tables.has(name)) tables.set(name, new Map()); return tables.get(name); };
  const keyOf = key => JSON.stringify(Object.keys(key).sort().map(name => [name, key[name].S]));
  const conditionFails = () => Object.assign(new Error("condition"), { name: "ConditionalCheckFailedException" });
  function update(input) {
    const rows = table(input.TableName), id = keyOf(input.Key), row = structuredClone(rows.get(id) || input.Key);
    const values = input.ExpressionAttributeValues || {}, names = input.ExpressionAttributeNames || {};
    const field = input.UpdateExpression.match(/ADD (#?\w+) (:\w+)/), name = names[field[1]] || field[1], current = Number(row[name]?.N || 0);
    if (input.ConditionExpression) {
      const max = values[":max"] ? Number(values[":max"].N) : null, room = values[":room"] ? Number(values[":room"].N) : null;
      if (row[name] && max !== null && !(current < max)) throw conditionFails();
      if (row[name] && room !== null && !(current <= room)) throw conditionFails();
    }
    row[name] = { N: String(current + Number(values[field[2]].N)) };
    rows.set(id, row);
  }
  const db = { async send(command) {
    const input = command.input;
    if (command instanceof GetItemCommand) return { Item: structuredClone(table(input.TableName).get(keyOf(input.Key))) };
    if (command instanceof PutItemCommand) {
      const rows = table(input.TableName), key = input.TableName === "Tours" ? { userId: input.Item.userId, tourId: input.Item.tourId } : { pk: input.Item.pk, sk: input.Item.sk };
      if (input.ConditionExpression && rows.has(keyOf(key))) throw conditionFails();
      rows.set(keyOf(key), structuredClone(input.Item)); return {};
    }
    if (command instanceof DeleteItemCommand) { table(input.TableName).delete(keyOf(input.Key)); return {}; }
    if (command instanceof UpdateItemCommand) { update(input); return {}; }
    if (command instanceof TransactWriteItemsCommand) {
      const before = new Map([...tables].map(([name, rows]) => [name, new Map(rows)]));
      try { for (const item of input.TransactItems) update(item.Update); }
      catch (error) { for (const [name, rows] of before) tables.set(name, rows); throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException" }); }
      return {};
    }
    if (command instanceof QueryCommand) {
      const values = input.ExpressionAttributeValues, rows = [...table(input.TableName).values()];
      const found = input.TableName === "Tours"
        ? rows.filter(row => row.userId.S === values[":p"].S && row.tourId.S.startsWith(values[":e"].S))
        : rows.filter(row => row.pk.S === values[":pk"].S && row.sk.S.startsWith(values[":tier"].S));
      return { Items: structuredClone(found) };
    }
    throw new Error(command.constructor.name);
  } };

  const promoter = "user_promoter01", stranger = "user_stranger01", eventId = "11111111-1111-4111-8111-111111111111", prefix = "a".repeat(24);
  let now = Date.parse("2026-12-20T20:00:00Z");
  const putEvent = fields => table("Market").set(keyOf({ pk: { S: `EVENT#${eventId}` }, sk: { S: "META" } }), { pk: { S: `EVENT#${eventId}` }, sk: { S: "META" }, organizerId: { S: promoter }, title: { S: "Basement Frequencies" }, status: { S: "published" }, ticketSalesEnabled: { BOOL: true }, startsAt: { S: "2027-01-09T04:00:00.000Z" }, timezone: { S: "America/Los_Angeles" }, venueName: { S: "The Pit" }, venueAddress: { S: "1 Main St, Oakland, CA" }, ...fields });
  const putTier = status => table("Market").set(keyOf({ pk: { S: `EVENT#${eventId}` }, sk: { S: "TIER#t1" } }), { pk: { S: `EVENT#${eventId}` }, sk: { S: "TIER#t1" }, status: { S: status } });
  putEvent({}); putTier("on_sale");
  table("Memory").set(keyOf({ pk: { S: "connector" }, sk: { S: "art" } }), { pk: { S: "connector" }, sk: { S: "art" }, on: { BOOL: true } });
  const connectors = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  const ck = connectors.connectorKey("art");
  table("Memory").set(keyOf({ pk: { S: ck.pk }, sk: { S: ck.sk } }), { pk: { S: ck.pk }, sk: { S: ck.sk }, on: { BOOL: true } });

  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]), Buffer.from([0, 0, 2, 0, 0, 0, 1, 0]), Buffer.alloc(40)]);
  const objects = new Map(), prompts = [];
  let user = promoter, failPaint = false, ids = 0;
  const service = createEventArt({
    db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand },
    marketplaceTable: "Market", toursTable: "Tours", memoryTable: "Memory", tableName: "Sessions",
    authenticate: async () => ({ userId: user }), corsHeaders: origin => ({ "access-control-allow-origin": origin }), allowedOrigins: new Set(["https://danzstak.com"]),
    mediaPrefixOf: async id => id === promoter ? prefix : "b".repeat(24),
    putObject: async ({ key, body, contentType }) => { objects.set(key, { body, contentType }); },
    deleteObject: async key => { objects.delete(key); }, signedUrl: key => key ? `https://cdn.example/${key}` : "",
    paint: async ({ brief, width, height }) => { prompts.push({ brief, width, height }); if (failPaint) throw Object.assign(new Error("down"), { status: 503 }); return PNG; },
    model: "flux", randomId: () => String(++ids).padStart(16, "0"), clock: () => now
  });
  const call = async (method, body = {}, origin = "https://danzstak.com") => {
    const result = await service.handle({ headers: { origin }, ...(method === "GET" ? { queryStringParameters: { event: body.event ?? eventId } } : { body: JSON.stringify({ event: eventId, requestId: `request-${++ids}`, ...body }) }) }, method, art.EVENT_ART_PATH);
    return { status: result.statusCode, body: JSON.parse(result.body) };
  };

  // Only the organizer, from a DanzStak page.
  let r = await call("GET");
  assert.equal(r.status, 200); assert.equal(r.body.onSale, true); assert.deepEqual(r.body.used, { logos: 0, flyers: 0 }); assert.deepEqual(r.body.gift, GIFT);
  assert.equal(r.body.event.title, "Basement Frequencies");
  user = stranger; r = await call("GET"); assert.equal(r.status, 404, "someone else's event: nothing"); assert.equal(r.body.pictures, undefined);
  r = await call("POST", { action: "make", kind: "logo" }); assert.equal(r.status, 404);
  user = promoter;
  assert.equal((await call("GET", {}, "https://evil.example")).status, 403, "only DanzStak pages");
  assert.equal((await call("GET", { event: "../x" })).status, 400);
  assert.equal(await service.handle({ headers: {} }, "GET", "/sigmund/art"), null, "other paths pass by");

  // Four logos, three flyers.
  for (let i = 1; i <= GIFT.logos; i += 1) { r = await call("POST", { action: "make", kind: "logo", brief: "a neon skull with fonts and text" }); assert.equal(r.status, 200, `logo ${i}`); assert.equal(r.body.picture.ai, true); assert.equal(r.body.picture.label, "Made with AI"); assert.equal(r.body.picture.name, "Basement Frequencies"); }
  const painted = prompts.length;
  r = await call("POST", { action: "make", kind: "logo" }); assert.equal(r.status, 409, "a fifth made logo is refused"); assert.equal(r.body.usedUp, true); assert.equal(prompts.length, painted, "nothing painted");
  for (let i = 1; i <= GIFT.flyers; i += 1) assert.equal((await call("POST", { action: "make", kind: "flyer", brief: "purple smoke and lasers over a crowd" })).status, 200, `flyer ${i}`);
  assert.equal((await call("POST", { action: "make", kind: "flyer" })).status, 409, "a fourth flyer is refused");
  r = await call("GET"); assert.deepEqual(r.body.used, { logos: 4, flyers: 3 }); assert.equal(r.body.pictures.length, 7);
  for (const p of prompts) {
    assert.doesNotMatch(p.brief, /\b(?:no|not|text|letters?|words?|fonts?|names?|Basement|Frequencies)\b/i, `prompt asks for pictures only: ${p.brief}`);
    assert.match(p.brief, /Pure imagery/);
  }
  assert.deepEqual([prompts[0].width, prompts[0].height], [1024, 1024]); assert.deepEqual([prompts.at(-1).width, prompts.at(-1).height], [1024, 1280]);
  for (const key of objects.keys()) assert.match(key, new RegExp(`^sigmund/art/${prefix}/events/[0-9]{16}\\.png$`), "files go in the organizer's own folder");

  // Three remakes each, counted on the first picture.
  const logo = r.body.pictures.find(p => p.kind === "logo");
  for (let i = 1; i <= GIFT.remakes; i += 1) { const made = await call("POST", { action: "remake", ref: logo.ref }); assert.equal(made.status, 200, `remake ${i}`); assert.equal(made.body.picture.root, logo.ref); }
  r = await call("POST", { action: "remake", ref: logo.ref }); assert.equal(r.status, 409, "a fourth remake is refused");
  const remade = (await call("GET")).body.pictures.find(p => p.root === logo.ref);
  assert.equal((await call("POST", { action: "remake", ref: remade.ref })).status, 404, "a remake is remade through its first picture");
  assert.equal((await call("GET")).body.pictures.find(p => p.ref === logo.ref).remakes, 3);

  // A failed picture gives back its count.
  const flyer = (await call("GET")).body.pictures.find(p => p.kind === "flyer");
  failPaint = true; r = await call("POST", { action: "remake", ref: flyer.ref }); assert.equal(r.status, 502); failPaint = false;
  assert.equal((await call("GET")).body.pictures.find(p => p.ref === flyer.ref).remakes, 0, "the failed remake isn't counted");
  const spentBefore = Number([...table("Sessions").values()].find(row => /#day#/.test(row.sessionId.S)).cents.N);
  assert.equal(spentBefore, 4 + 3 + 3, "only painted pictures are spent");

  // Uploads: the tick, PNG or JPEG, free, capped.
  r = await call("POST", { action: "upload", image: PNG.toString("base64") }); assert.equal(r.status, 400); assert.equal(r.body.tick, true);
  r = await call("POST", { action: "upload", image: Buffer.from("GIF89a....").toString("base64"), mine: true }); assert.equal(r.status, 415);
  r = await call("POST", { action: "upload", image: PNG.toString("base64"), mine: true, name: "venue.png" }); assert.equal(r.status, 200);
  const upload = r.body.pictures.find(p => p.kind === "upload"); assert.equal(upload.ai, false); assert.equal(upload.name, "venue.png");
  assert.deepEqual(r.body.used, { logos: 4, flyers: 3 }, "uploads don't count");
  for (let i = 1; i < UPLOADS_MAX; i += 1) assert.equal((await call("POST", { action: "upload", image: PNG.toString("base64"), mine: true })).status, 200);
  assert.equal((await call("POST", { action: "upload", image: PNG.toString("base64"), mine: true })).status, 409, "uploads are capped");

  // Rules from SIGMUND-ART.
  const other = "22222222-2222-4222-8222-222222222222";
  table("Market").set(keyOf({ pk: { S: `EVENT#${other}` }, sk: { S: "META" } }), { pk: { S: `EVENT#${other}` }, sk: { S: "META" }, organizerId: { S: promoter }, title: { S: "Nike Night" }, status: { S: "published" }, ticketSalesEnabled: { BOOL: true }, startsAt: { S: "2027-02-01T04:00:00.000Z" } });
  table("Market").set(keyOf({ pk: { S: `EVENT#${other}` }, sk: { S: "TIER#t" } }), { pk: { S: `EVENT#${other}` }, sk: { S: "TIER#t" }, status: { S: "on_sale" } });
  r = await call("POST", { event: other, action: "make", kind: "logo" }); assert.equal(r.status, 422); assert.equal(r.body.rule, "brand");
  r = await call("POST", { event: other, action: "make", kind: "flyer", name: "Warehouse", brief: "in the style of Banksy" }); assert.equal(r.status, 422); assert.equal(r.body.rule, "style");
  // The day cap is shared with SIGMUND-ART: a full day refuses and gives the count back.
  const day = [...table("Sessions").values()].find(row => /#day#/.test(row.sessionId.S)); day.cents = { N: "100" };
  r = await call("POST", { event: other, action: "make", kind: "flyer", name: "Warehouse" }); assert.equal(r.status, 429);
  day.cents = { N: "10" };
  assert.equal((await call("GET", { event: other })).body.used.flyers, 0, "the capped flyer isn't counted");

  // Off sale: nothing new, what was made stays.
  for (const [label, change] of [["draft", () => putEvent({ status: { S: "draft" } })], ["DanzStak sales off", () => putEvent({ ticketSalesEnabled: { BOOL: false } })], ["no ticket on sale", () => { putEvent({}); putTier("sold_out"); }], ["past", () => { putEvent({ startsAt: { S: "2026-12-01T04:00:00.000Z" } }); putTier("on_sale"); }]]) {
    change();
    r = await call("GET"); assert.equal(r.body.onSale, false, label); assert.ok(r.body.pictures.length > 7, `${label}: what was made stays`);
    r = await call("POST", { action: "remake", ref: flyer.ref }); assert.equal(r.status, 403, label); assert.equal(r.body.offSale, true);
  }
  putEvent({}); putTier("on_sale");

  // Delete: the file and the row go; the count stays used.
  const before = objects.size;
  r = await call("POST", { action: "delete", ref: logo.ref }); assert.equal(r.status, 200);
  assert.equal(objects.size, before - 1); assert.equal(r.body.pictures.some(p => p.ref === logo.ref), false); assert.deepEqual(r.body.used, { logos: 4, flyers: 3 });
  user = stranger; assert.equal((await call("POST", { action: "delete", ref: flyer.ref })).status, 404, "nobody else deletes"); user = promoter;

  // Delete my account takes the promoter's event pictures: their rows, and their files with their own folder.
  const fs = require("node:fs");
  assert.match(fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8"), /`event-art#\$\{m\.userId\}`, `\$\{AI_LOG\}\$\{m\.userId\}`\]\) if \(!\(await wipe\(partition\)\)\)/, "the eraser takes the event art rows");
  assert.match(fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8"), /"sigmund\/art"\]/, "and the sigmund/art/<prefix>/ folder that holds the files");
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"GET \/sigmund\/event-art", "POST \/sigmund\/event-art"/, "both routes are deployed");
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\["Event flyers and logos", "\/sigmund\/event-art"\]/, "the deploy smoke checks the route");

  // Helpers.
  assert.equal(cleanBrief("Basement Show", "Make another with different fonts"), "");
  assert.equal(cleanBrief("Basement Show", "Draw a logo for Basement Show with a skull"), "a skull");
  assert.match(eventLogoPrompt("X", ""), /^A bold, simple graphic emblem for a music night, centred/);
  assert.match(eventFlyerPrompt("X", "red waves"), /^Background artwork for a music night: red waves,/);
  assert.equal(onSale(null, [], now), false);
  assert.deepEqual(pngSize(PNG), { width: 512, height: 256 });
  console.log("Event art checks passed: organizer only, tickets on sale, 4 logos and 3 flyers with 3 remakes each, free capped uploads with the tick, pictures-only prompts, SIGMUND-ART rules and caps, off sale keeps what was made, delete.");
})().catch(error => { console.error(error); process.exit(1); });
