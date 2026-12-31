"use strict";
// SIGMUND-ART (docs/tasks/QUEUE.md; owner 17 Dec 2026), infrastructure/auth-api/sigmund-art.mjs:
// - the `art` connector starts off, and off refuses Make and photos;
// - a brief naming a real person, a brand, logo or character, a named artist's style, or asking for DanzStak's mark
//   is refused with the rule and no model call;
// - the cost cap a day and a month stops Make before the model is asked, and a failed picture gives its cost back;
// - every AI picture keeps "Made with AI" in its record and its answer, and nothing is posted;
// - with no model wired, Make is held, says so, and costs nothing; Stability retired its image API on 10 Dec 2026, and
//   the owner chose FLUX.1-schnell through Hugging Face (18 Dec 2026: "Hugging Face schnell"): a POST to the router's fal
//   queue with the token from Secrets Manager (never logged), a poll of the task's own status, the result, the PNG fetched
//   from fal's picture host without the token; flagged, failed or late answers are no picture; without the key Make answers KEY_MISSING and nothing is charged;
// - a member's photo is kept in their own folder and partition: only they see it and only they can delete it; the
//   owner's list never shows it, and the eraser takes the folder and the partition with the rest;
// - the router, the deploy (routes, IAM), the smoke check, the Admin card and its words in it/fr/es are wired.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF

(async () => {
  const A = await import("./infrastructure/auth-api/sigmund-art.mjs");
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  const ORIGIN = "https://danzstak.com", OWNER = "11111111-1111-4111-8111-111111111111", MEMBER = "22222222-2222-4222-8222-222222222222", OTHER = "33333333-3333-4333-8333-333333333333";
  const NOW = Date.parse("2026-12-18T20:00:00.000Z");

  // A small DynamoDB: items by table and key, the condition forms the module uses.
  class Command { constructor(input) { this.input = input; } }
  const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "QueryCommand", "DeleteItemCommand", "UpdateItemCommand", "TransactWriteItemsCommand"].map(name => [name, class extends Command { get kind() { return name; } }]));
  function fakeDb() {
    const tables = new Map(), calls = [];
    const table = name => { if (!tables.has(name)) tables.set(name, new Map()); return tables.get(name); };
    const id = key => JSON.stringify(Object.keys(key).sort().map(name => [name, key[name].S]));
    const keyOf = (name, item) => name === "DANZSTAK-Sessions" ? { sessionId: item.sessionId } : name === "DANZSTAK-Sigmund" ? { pk: item.pk, sk: item.sk } : { userId: item.userId, tourId: item.tourId };
    const update = ({ TableName, Key, ConditionExpression, ExpressionAttributeValues: values }, dry) => {
      const items = table(TableName), current = items.get(id(Key));
      const cents = Number(current?.cents?.N || 0), adding = Number(values[":c"].N);
      if (ConditionExpression && current?.cents && !(cents <= Number(values[":room"].N))) return false;
      if (!dry) items.set(id(Key), { ...(current || Key), ...Key, cents: { N: String(cents + adding) } });
      return true;
    };
    const db = {
      tables, calls,
      async send(command) {
        calls.push(command.kind);
        const input = command.input;
        if (command.kind === "GetItemCommand") return { Item: table(input.TableName).get(id(input.Key)) };
        if (command.kind === "PutItemCommand") {
          const key = keyOf(input.TableName, input.Item);
          if (table(input.TableName).has(id(key))) throw Object.assign(new Error("exists"), { name: "ConditionalCheckFailedException" });
          table(input.TableName).set(id(key), input.Item); return {};
        }
        if (command.kind === "DeleteItemCommand") { table(input.TableName).delete(id(input.Key)); return {}; }
        if (command.kind === "QueryCommand") {
          const partition = input.ExpressionAttributeValues[":p"].S;
          const items = [...table(input.TableName).values()].filter(item => item.userId?.S === partition).sort((a, b) => b.tourId.S.localeCompare(a.tourId.S));
          return { Items: items.slice(0, input.Limit) };
        }
        if (command.kind === "UpdateItemCommand") { update(input, false); return {}; }
        if (command.kind === "TransactWriteItemsCommand") {
          const updates = input.TransactItems.map(item => item.Update);
          if (!updates.every(item => update(item, true))) throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException" });
          for (const item of updates) update(item, false);
          return {};
        }
        throw new Error(`unexpected ${command.kind}`);
      }
    };
    return db;
  }
  const connectorOn = (db, on) => {
    if (!db.tables.has("DANZSTAK-Sigmund")) db.tables.set("DANZSTAK-Sigmund", new Map());
    const key = C.connectorKey("art");
    db.tables.get("DANZSTAK-Sigmund").set(JSON.stringify([["pk", key.pk], ["sk", key.sk]]), { pk: { S: key.pk }, sk: { S: key.sk }, on: { BOOL: on }, at: { S: "2026-12-18T19:00:00.000Z" } });
  };

  // A JPEG header of a given size (SOI, APP0, SOF0), enough for the size check.
  const jpeg = (width, height) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9]);
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  function setup({ paint = null, model = "", on = true, clock = () => NOW } = {}) {
    const db = fakeDb(), stored = new Map(), deleted = [], painted = [], copied = [];
    if (on !== null) connectorOn(db, on);
    let counter = 0;
    const art = A.createSigmundArt({
      db, commands, tableName: "DANZSTAK-Sessions", toursTable: "DANZSTAK-Tours",
      authenticate: async event => event.who ? { userId: event.who, authenticatedAt: event.fresh === false ? Math.floor(NOW / 1000) - 3600 : Math.floor(NOW / 1000) - 60 } : null,
      isOwner: async userId => userId === OWNER, corsHeaders: () => ({}), allowedOrigins: new Set([ORIGIN]),
      mediaPrefixOf: async userId => ({ [OWNER]: "a".repeat(24), [MEMBER]: "b".repeat(24), [OTHER]: "c".repeat(24) })[userId],
      putObject: async ({ key, body, contentType }) => { stored.set(key, { body, contentType }); },
      deleteObject: async key => { deleted.push(key); stored.delete(key); },
      signedUrl: key => `https://media.test/${key}`,
      headObject: async key => stored.has(key) ? { bytes: stored.get(key).body.length, contentType: stored.get(key).contentType } : null,
      copyObject: async ({ from, to, contentType }) => { copied.push([from, to]); stored.set(to, { body: stored.get(from).body, contentType }); },
      paint: paint && (async request => { painted.push(request); return paint(request); }), model,
      randomId: () => (++counter).toString(16).padStart(16, "0"), clock
    });
    const call = async (method, who, body, extra = {}) => {
      const response = await art.handle({ headers: { origin: ORIGIN }, who, body: body ? JSON.stringify({ requestId: `req-${Math.random().toString(36).slice(2, 12)}`, ...body }) : undefined, ...extra }, method, "/sigmund/art");
      return { status: response.statusCode, data: JSON.parse(response.body) };
    };
    return { db, stored, deleted, painted, copied, call };
  }

  // --- The connector: listed, starts off, and the Admin card asks first.
  assert.ok(C.CONNECTOR_NAMES.includes("art"), "art is one of Sigmund's connectors");
  assert.equal(C.connectorStates({}).find(state => state.name === "art").on, false, "it starts off, until the owner allows it");

  // --- Who may ask.
  {
    const { call } = setup();
    assert.equal((await call("GET", null)).status, 401, "signed out");
    assert.equal((await A.createSigmundArt({ db: fakeDb(), commands, authenticate: async () => ({ userId: OWNER }), isOwner: async () => true, corsHeaders: () => ({}), allowedOrigins: new Set([ORIGIN]) }).handle({ headers: { origin: "https://evil.test" } }, "GET", "/sigmund/art")).statusCode, 403, "another site's page");
    assert.equal(await A.createSigmundArt({ db: fakeDb(), commands }).handle({ headers: {} }, "GET", "/ops/sigmund"), null, "other paths pass by");
    assert.equal((await call("PUT", OWNER)).status, 405);
  }

  // --- Off refuses: Make and photos.
  {
    const { call, painted, stored } = setup({ on: false, paint: () => PNG, model: "test-model" });
    const made = await call("POST", OWNER, { action: "make", brief: "A neon dancefloor at night", size: "post" });
    assert.equal(made.status, 403); assert.equal(made.data.connector, "art");
    const photo = await call("POST", MEMBER, { action: "photo", size: "post", image: jpeg(1024, 1024).toString("base64") });
    assert.equal(photo.status, 403, "a member's photo waits for the switch too");
    assert.equal(painted.length, 0); assert.equal(stored.size, 0);
    const never = setup({ on: null, paint: () => PNG, model: "test-model" });
    assert.equal((await never.call("POST", OWNER, { action: "make", brief: "A neon dancefloor at night", size: "post" })).status, 403, "a switch never written is off");
  }

  // --- The brief check: refused with the rule, before any model call.
  {
    const { call, painted } = setup({ paint: () => PNG, model: "test-model" });
    const cases = [
      ["A poster with Taylor Swift on stage", "person"], ["A famous singer in a club", "person"], ["A lookalike of the president", "person"],
      ["A Nike sneaker on a turntable", "brand"], ["Mickey dancing at a rave", "brand"], ["Our flyer with the Spotify logo", "brand"],
      ["A dancefloor in the style of Keith Haring", "style"], ["Lights inspired by Banksy", "style"],
      ["The DanzStak logo glowing on a wall", "mark"]
    ];
    for (const [brief, rule] of cases) {
      const answer = await call("POST", OWNER, { action: "make", brief, size: "post" });
      assert.equal(answer.status, 422, brief); assert.equal(answer.data.rule, rule, brief); assert.equal(answer.data.words, A.RULES[rule]);
    }
    for (const brief of ["A neon dancefloor at night, warm red light", "Flyer for a New Year party in San Francisco", "Cover for a Signal story about techno in Berlin", "Neon Lights over a crowd", "An apple tree by a lake at dawn"]) assert.equal(A.briefRule(brief), null, brief);
    assert.equal(painted.length, 0, "no refused brief reaches the model");
    assert.equal((await call("POST", OWNER, { action: "make", brief: "x".repeat(A.BRIEF_MAX + 1), size: "post" })).status, 400, "a brief past its length");
    assert.equal((await call("POST", OWNER, { action: "make", brief: "A dancefloor", size: "poster" })).status, 400, "an unknown size");
  }

  // --- Owner only, with a fresh sign-in.
  {
    const { call } = setup({ paint: () => PNG, model: "test-model" });
    assert.equal((await call("POST", MEMBER, { action: "make", brief: "A dancefloor", size: "post" })).status, 403, "members don't make AI pictures");
    const stale = await call("POST", OWNER, { action: "make", brief: "A dancefloor", size: "post" }, { fresh: false });
    assert.equal(stale.status, 200, "Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again"); assert.notEqual(stale.data.reauthenticationRequired, true);
  }

  // --- No model chosen: held, nothing reserved.
  {
    const { call, db } = setup();
    const held = await call("POST", OWNER, { action: "make", brief: "A neon dancefloor at night", size: "post" });
    assert.equal(held.status, 503); assert.equal(held.data.held, "MODEL_HELD");
    assert.equal(db.tables.get("DANZSTAK-Sessions"), undefined, "no spend written");
    assert.equal(A.ART_MODEL, "black-forest-labs/FLUX.1-schnell", "the owner's choice: FLUX.1-schnell through Hugging Face");
    const status = await call("GET", OWNER);
    assert.equal(status.data.model, ""); assert.deepEqual(status.data.caps, A.COST_CAPS);
  }

  // --- Made: the label kept, saved under sigmund/art/, nothing posted; the cap stops the next one.
  {
    const { call, stored, painted, db } = setup({ paint: () => PNG, model: "test-model" });
    const made = await call("POST", OWNER, { action: "make", brief: "A neon dancefloor at night", size: "post" });
    assert.equal(made.status, 200);
    assert.equal(made.data.picture.label, A.AI_LABEL); assert.equal(made.data.picture.ai, true); assert.equal(A.AI_LABEL, "Made with AI");
    assert.equal(painted[0].negative, A.NEGATIVE_PROMPT); assert.match(A.NEGATIVE_PROMPT, /logo/); assert.match(A.NEGATIVE_PROMPT, /real person/);
    assert.deepEqual([painted[0].width, painted[0].height], [1024, 1024]);
    const [key] = [...stored.keys()];
    assert.match(key, /^sigmund\/art\/danzstak\/[a-f0-9]{16}\.png$/); assert.equal(stored.get(key).contentType, "image/png");
    const records = [...db.tables.get("DANZSTAK-Tours").values()];
    assert.equal(records.length, 1);
    assert.equal(records[0].userId.S, A.DANZSTAK_PARTITION); assert.equal(records[0].label.S, "Made with AI"); assert.equal(records[0].ai.BOOL, true);
    assert.equal(records[0].brief.S, "A neon dancefloor at night"); assert.equal(records[0].model.S, "test-model"); assert.equal(records[0].by.S, "owner"); assert.ok(records[0].at.S);
    assert.ok(!db.calls.some(kind => /Post|Send/.test(kind)), "nothing is posted or sent");
    const listed = await call("GET", OWNER);
    assert.equal(listed.data.made[0].label, "Made with AI"); assert.equal(listed.data.spend.dayCents, A.priceCents(A.SIZES.post));
    // US$1 a day: with the day spent, the cap stops the next picture before the model is asked.
    const sessions = db.tables.get("DANZSTAK-Sessions");
    const dayKey = JSON.stringify([["sessionId", `sigmund-art#day#${A.sfDay(NOW).day}`]]);
    sessions.get(dayKey).cents.N = String(A.COST_CAPS.dayCents - A.priceCents(A.SIZES.post) + 1);
    const before = painted.length;
    const capped = await call("POST", OWNER, { action: "make", brief: "A neon dancefloor at dawn", size: "post" });
    assert.equal(capped.status, 429); assert.equal(capped.data.capped, true); assert.equal(painted.length, before, "the cap stops it before the model");
    // The month's cap too.
    sessions.get(dayKey).cents.N = "0";
    sessions.get(JSON.stringify([["sessionId", `sigmund-art#month#${A.sfDay(NOW).month}`]])).cents.N = String(A.COST_CAPS.monthCents);
    assert.equal((await call("POST", OWNER, { action: "make", brief: "A neon dancefloor at dawn", size: "story" })).status, 429, "the month's cap");
  }
  {
    // A failed picture gives its cost back.
    const { call, db } = setup({ paint: () => { throw new Error("model"); }, model: "test-model" });
    const failed = await call("POST", OWNER, { action: "make", brief: "A neon dancefloor at night", size: "flyer" });
    assert.equal(failed.status, 502);
    const day = db.tables.get("DANZSTAK-Sessions").get(JSON.stringify([["sessionId", `sigmund-art#day#${A.sfDay(NOW).day}`]]));
    assert.equal(day.cents.N, "0", "nothing charged");
    assert.equal(A.priceCents(A.SIZES.post), 1); assert.equal(A.priceCents(A.SIZES.flyer), 1, "US$0.01 reserved for each picture");
    for (const [width, height] of Object.values(A.SIZES)) assert.ok(width * height <= 2 * 1024 * 1024 && width % 16 === 0 && height % 16 === 0, "every size is at most 2 MP, sides a multiple of 16");
    assert.equal(A.sfDay(Date.parse("2026-12-19T06:30:00Z")).day, "2026-12-18", "the cap's day is San Francisco's");
  }

  // --- FLUX.1-schnell through Hugging Face Inference Providers, provider fal (hfSchnell builds `paint`).
  {
    const sent = [];
    const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, arrayBuffer: async () => new ArrayBuffer(0) });
    const bytes = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => ({}), arrayBuffer: async () => Uint8Array.from(body).buffer });
    const ROUTER = "https://router.huggingface.co/fal-ai", REQ = "/fal-ai/flux/requests/0193abcd-1234-7000-8000-000000000001";
    const QUEUED = { status: "IN_QUEUE", request_id: "0193abcd-1234-7000-8000-000000000001", response_url: `https://queue.fal.run${REQ}` };
    const PICTURE = "https://v3.fal.media/files/rabbit/abc.png";
    let script = [];
    const fetchImpl = async (url, init = {}) => { sent.push({ url: String(url), init }); const step = script.shift(); return step ? step(String(url), init) : json(500, {}); };
    const done = (extra = {}) => () => json(200, { images: [{ url: PICTURE, width: 1024, height: 1280 }], has_nsfw_concepts: [false], ...extra });
    const happy = () => [() => json(200, QUEUED), () => json(200, { status: "IN_PROGRESS" }), () => json(200, { status: "COMPLETED" }), done(), () => bytes(200, [...PNG, 1, 2, 3])];
    const paint = A.hfSchnell({ apiKey: async () => " hf_test ", fetchImpl, sleep: async () => {}, pollMs: 0 });
    script = happy();
    const png = await paint({ brief: "A neon dancefloor at night", negative: A.NEGATIVE_PROMPT, width: 1024, height: 1280 });
    assert.ok(png.subarray(0, 8).equals(PNG), "a PNG back");
    assert.equal(A.ART_MODEL, "black-forest-labs/FLUX.1-schnell"); assert.equal(A.HF_SECRET, "danzstak/huggingface/sigmund-art");
    assert.equal(sent[0].url, `${ROUTER}/fal-ai/flux/schnell?_subdomain=queue`); assert.equal(sent[0].init.method, "POST");
    assert.equal(sent[0].init.headers.authorization, "Bearer hf_test", "the token as a Bearer, trimmed");
    assert.deepEqual(JSON.parse(sent[0].init.body), { prompt: "A neon dancefloor at night", image_size: { width: 1024, height: 1280 }, num_images: 1, output_format: "png", enable_safety_checker: true }, "the brief as written, the size, a PNG, fal's safety checker on");
    assert.ok(sent[0].init.signal, "a timeout");
    assert.deepEqual(sent.slice(1, 3).map(step => step.url), [`${ROUTER}${REQ}/status?_subdomain=queue`, `${ROUTER}${REQ}/status?_subdomain=queue`], "polls the task's own status through the router until COMPLETED");
    assert.equal(sent[3].url, `${ROUTER}${REQ}?_subdomain=queue`, "then the result");
    assert.equal(sent[1].init.headers.authorization, "Bearer hf_test");
    assert.equal(sent[4].url, PICTURE); assert.equal(sent[4].init.headers, undefined, "the token never goes to the picture host");
    // Flagged, failed, unknown, foreign addresses, non-PNG, refused, and too slow: no picture, and never the token in an error.
    for (const [label, steps, match] of [
      ["flagged by the safety checker", [() => json(200, QUEUED), () => json(200, { status: "COMPLETED" }), done({ has_nsfw_concepts: [true] })], /Filtered/],
      ["an unknown status", [() => json(200, QUEUED), () => json(200, { status: "FAILED" })], /Schnell FAILED/],
      ["a task path off fal's flux", [() => json(200, { ...QUEUED, response_url: "https://queue.fal.run/evil/app/requests/0193abcd-1234" })], /No task/],
      ["no task at all", [() => json(200, {})], /No task/],
      ["a picture host off fal.media", [() => json(200, QUEUED), () => json(200, { status: "COMPLETED" }), done({ images: [{ url: "https://evil.example/x.png" }] })], /No picture/],
      ["a look-alike host", [() => json(200, QUEUED), () => json(200, { status: "COMPLETED" }), done({ images: [{ url: "https://fal.media.evil.example/x.png" }] })], /No picture/],
      ["plain http", [() => json(200, QUEUED), () => json(200, { status: "COMPLETED" }), done({ images: [{ url: "http://v3.fal.media/x.png" }] })], /No picture/],
      ["not a PNG", [() => json(200, QUEUED), () => json(200, { status: "COMPLETED" }), done(), () => bytes(200, [0x3c, 0x68, 0x74, 0x6d])], /No picture/]
    ]) {
      script = steps;
      await assert.rejects(paint({ brief: "x", width: 1024, height: 1024 }), error => match.test(error.message) && !/hf_test/.test(error.message), label);
    }
    script = [() => json(402, {})];
    await assert.rejects(paint({ brief: "x", width: 1024, height: 1024 }), error => error.status === 402 && !/hf_test/.test(error.message), "a refusal (no credits) carries the status, never the token");
    let clock = 0;
    const slow = A.hfSchnell({ apiKey: async () => "hf_test", fetchImpl, sleep: async () => { clock += 10000; }, now: () => clock, timeoutMs: 25000 });
    script = [() => json(200, QUEUED), ...Array.from({ length: 10 }, () => () => json(200, { status: "IN_QUEUE" }))];
    await assert.rejects(slow({ brief: "x", width: 1024, height: 1024 }), /Too slow/, "gives up before the Lambda's own time runs out");
    const before = sent.length;
    await assert.rejects(A.hfSchnell({ apiKey: async () => "", fetchImpl })({ brief: "x", width: 1024, height: 1024 }), error => error.code === "NO_KEY");
    assert.equal(sent.length, before, "no token: Hugging Face isn't asked");
    // Through Make: no key gives KEY_MISSING and nothing charged; Hugging Face's refusal gives 502 and nothing charged; neither
    // logs the key.
    const logged = [];
    const keyless = setup({ paint: A.hfSchnell({ apiKey: async () => "", fetchImpl }), model: A.ART_MODEL });
    const held = await keyless.call("POST", OWNER, { action: "make", brief: "A neon dancefloor at night", size: "post" });
    assert.equal(held.status, 503); assert.equal(held.data.held, "KEY_MISSING");
    assert.equal(keyless.db.tables.get("DANZSTAK-Sessions").get(JSON.stringify([["sessionId", `sigmund-art#day#${A.sfDay(NOW).day}`]])).cents.N, "0", "nothing charged without the key");
    script = [() => json(500, {})];
    const refused = setup({ paint: A.hfSchnell({ apiKey: async () => "hf_test", fetchImpl }), model: A.ART_MODEL });
    const art = A.createSigmundArt({ db: refused.db, commands, tableName: "DANZSTAK-Sessions", toursTable: "DANZSTAK-Tours", authenticate: async () => ({ userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 }), isOwner: async () => true, corsHeaders: () => ({}), allowedOrigins: new Set([ORIGIN]), mediaPrefixOf: async () => "a".repeat(24), putObject: async () => {}, deleteObject: async () => {}, signedUrl: key => key, headObject: async () => null, copyObject: async () => {}, paint: A.hfSchnell({ apiKey: async () => "hf_test", fetchImpl }), randomId: () => "0000000000000001", clock: () => NOW, log: (...line) => logged.push(line.join(" ")) });
    const failed = await art.handle({ headers: { origin: ORIGIN }, body: JSON.stringify({ requestId: "req-flux", action: "make", brief: "A neon dancefloor at night", size: "post" }) }, "POST", "/sigmund/art");
    assert.equal(failed.statusCode, 502);
    assert.deepEqual(logged, ["Sigmund art: the model made no picture HTTP 500"], "the log carries the status alone");
    assert.equal(refused.db.tables.get("DANZSTAK-Sessions").get(JSON.stringify([["sessionId", `sigmund-art#day#${A.sfDay(NOW).day}`]])).cents.N, "0", "nothing charged when Hugging Face refuses");
  }

  // --- Members' photos: their own folder, their own partition, only theirs.
  {
    const { call, stored, deleted } = setup();
    const saved = await call("POST", MEMBER, { action: "photo", size: "story", mark: true, image: jpeg(720, 1280).toString("base64") });
    assert.equal(saved.status, 200); assert.equal(saved.data.picture.ai, false);
    const [key] = [...stored.keys()];
    assert.match(key, new RegExp(`^sigmund/art/${"b".repeat(24)}/[a-f0-9]{16}\\.jpg$`), "the member's own media folder");
    assert.equal((await call("POST", MEMBER, { action: "photo", size: "post", image: jpeg(720, 1280).toString("base64") })).status, 400, "the JPEG must be the size it says");
    assert.equal((await call("POST", MEMBER, { action: "photo", size: "post", image: PNG.toString("base64") })).status, 400, "only a JPEG");
    assert.equal((await call("POST", MEMBER, { action: "photo", size: "post", image: "A".repeat(Math.ceil(A.PHOTO_MAX_BYTES / 3) * 4 + 4) })).status, 413);
    const mine = await call("GET", MEMBER);
    assert.equal(mine.data.pictures.length, 1); assert.equal(mine.data.made, undefined, "a member sees no caps and no DanzStak pictures");
    assert.equal((await call("GET", OWNER)).data.pictures.length, 0, "the owner's list never shows a member's photo");
    assert.equal((await call("GET", OTHER)).data.pictures.length, 0, "nor does another member's");
    const ref = mine.data.pictures[0].ref;
    assert.equal((await call("POST", OTHER, { action: "delete", ref })).status, 404, "another member can't delete it");
    assert.equal((await call("POST", OWNER, { action: "delete", ref })).status, 404, "nor can the owner");
    assert.equal((await call("POST", OTHER, { action: "delete", ref, made: true })).status, 403, "a member can't reach DanzStak's pictures");
    assert.equal((await call("POST", MEMBER, { action: "delete", ref })).status, 200);
    assert.deepEqual(deleted, [key], "deleted from the bucket (the wrapper purges versions and the CDN copy)");
    assert.equal((await call("GET", MEMBER)).data.pictures.length, 0);
  }

  // --- Saved media: the owner's uploads (the site's signed upload, purpose "epk"), checked, copied under sigmund/art/.
  {
    const { call, stored, deleted, copied } = setup({ on: false });
    const upload = (prefix, ext, contentType, bytes) => { const key = `epk/${prefix}/aaaaaaaa-aaaa-4aaa-8aaa-${String(stored.size).padStart(12, "0")}.${ext}`; stored.set(key, { body: Buffer.alloc(bytes, 1), contentType }); return key; };
    const flyer = upload("a".repeat(24), "pdf", "application/pdf", 2048);
    assert.equal((await call("POST", MEMBER, { action: "upload", key: flyer })).status, 403, "the owner's alone");
    assert.equal((await call("POST", OWNER, { action: "upload", key: upload("b".repeat(24), "png", "image/png", 10) })).status, 400, "only a file from the owner's own upload");
    assert.equal((await call("POST", OWNER, { action: "upload", key: "users/" + "a".repeat(24) + "/x.png" })).status, 400);
    const wrong = upload("a".repeat(24), "png", "video/mp4", 10);
    assert.equal((await call("POST", OWNER, { action: "upload", key: wrong })).status, 415, "a type that isn't a picture or a PDF");
    assert.ok(deleted.includes(wrong), "and the upload is deleted");
    const big = upload("a".repeat(24), "jpg", "image/jpeg", A.UPLOAD_MAX_BYTES + 1);
    assert.equal((await call("POST", OWNER, { action: "upload", key: big })).status, 413, "over the cap");
    assert.ok(deleted.includes(big));
    const saved = await call("POST", OWNER, { action: "upload", key: flyer, name: "Flyer <draft>.pdf" });
    assert.equal(saved.status, 200, "works with the art connector off: it's the owner's own storage, no AI");
    assert.match(copied[0][1], /^sigmund\/art\/uploads\/[a-f0-9]{16}\.pdf$/, "kept under sigmund/art/uploads/");
    assert.ok(deleted.includes(flyer), "the first copy is deleted everywhere");
    assert.equal(saved.data.picture.name, "Flyer draft.pdf"); assert.equal(saved.data.picture.ai, false);
    const listed = await call("GET", OWNER);
    assert.equal(listed.data.made[0].kind, "upload"); assert.equal(listed.data.made[0].contentType, "application/pdf");
    assert.equal((await call("GET", MEMBER)).data.made, undefined, "members never see it");
    assert.equal((await call("POST", OWNER, { action: "delete", ref: listed.data.made[0].ref, made: true })).status, 200);
    assert.ok(deleted.includes(copied[0][1]), "deleted everywhere");
    assert.equal(A.UPLOAD_MAX_BYTES, 20 * 1024 * 1024);
  }

  // --- Wired: router, eraser, deploy, smoke check, Admin card, words.
  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /if \(path === "\/sigmund\/art"\) \{ const artResponse = await sigmundArt\.handle\(event, method, path\);/);
  assert.ok(index.indexOf('path === "/sigmund/art"') < index.indexOf('path?.startsWith("/ops/")'));
  // Before Ask Sigmund's /sigmund/* (sigmund.mjs answers 405 to any other path): signed in, Saved media "Couldn't load".
  assert.ok(index.indexOf('if (path === "/sigmund/art")') < index.indexOf('if (path === "/sigmund" || path?.startsWith("/sigmund/"))'), "the art route comes before Ask Sigmund's /sigmund/*");
  assert.match(index, /putObject: \(\{ key, body, contentType \}\) => s3\.send\(new PutObjectCommand\(\{ Bucket: mediaBucket/);
  assert.match(index, /deleteObject: key => s3\.send\(new DeleteObjectCommand\(\{ Bucket: mediaBucket, Key: key \}\)\)/, "a delete goes through the wrapper that purges every version");
  assert.match(index, /paint: hfSchnell\(\{ apiKey: artKey \}\)/, "FLUX.1-schnell through Hugging Face is wired");
  assert.match(index, /optionalAiSecret\(process\.env\.HF_SECRET_NAME \|\| HF_SECRET, \["apiKey", "key", "value"\]\)/, "the key from Secrets Manager");
  assert.doesNotMatch(index, /stabilityCore|STABILITY_SECRET/, "Stability's retired API is gone");
  assert.doesNotMatch(index, /sk-[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{20,}/, "no key in the code");
  assert.doesNotMatch(index, /fluxPro|FLUX_SECRET|bfl\.ai/, "BFL's API isn't used");
  const deployScript = read("aws-deploy-auth-api.ps1");
  assert.match(deployScript, /DanzStakHuggingFaceKeyRead/, "the Auth API may read the picture key");
  assert.match(deployScript, /secret:danzstak\/huggingface\/sigmund-art-\*/, "only that secret");
  assert.match(deployScript, /Detach the retired DanzStakStabilityKeyRead/, "the retired Stability key policy comes off the role");
  const eraser = read("infrastructure/auth-api/account-eraser.mjs");
  assert.match(eraser, /MEDIA_FOLDERS = Object\.freeze\(\["users", "stories", "messages", "epk", "sigmund\/art"\]\)/);
  assert.match(eraser, /`sigmund-art#\$\{m\.userId\}`(?:, `event-art#\$\{m\.userId\}`)?(?:, `\$\{AI_LOG\}\$\{m\.userId\}`)?\]\) if \(!\(await wipe\(partition\)\)\)/, "the eraser takes the member's art records");
  const deploy = read("aws-deploy-auth-api.ps1");
  assert.match(deploy, /"GET \/sigmund\/art", "POST \/sigmund\/art"/);
  assert.match(deploy, /Sid = "SigmundArtWrite"; Effect = "Allow"; Action = @\("s3:PutObject"\); Resource = "arn:aws:s3:::\$eraserBucket\/sigmund\/art\/\*"/);
  assert.match(deploy, /"epk\/\*", "sigmund\/art\/\*"\) \} \} \}/, "the eraser may list sigmund/art versions");
  assert.match(deploy, /"arn:aws:s3:::\$eraserBucket\/epk\/\*", "arn:aws:s3:::\$eraserBucket\/sigmund\/art\/\*"\) \}/, "and erase them");
  assert.match(deploy, /Update managed policy \$eraserPolicyName/, "the eraser policy is updated in place");
  assert.doesNotMatch(deploy, /nova-canvas/, "no grant for a model that has reached its end of life");
  assert.match(read("scripts/deploy-smoke.cjs"), /\["Sigmund pictures", "\/sigmund\/art"\]/);

  const html = read("ops.html"), page = read("assets/ops-sigmund-art.js"), sigmund = read("assets/ops-sigmund.js");
  for (const id of ["opsSigMedia", "opsSigMediaToggle", "opsSigMediaBody", "opsSigMediaSummary", "opsSigMediaFile", "opsSigArt", "opsSigArtState", "opsSigArtSpend", "opsSigArtMake", "opsSigArtBrief", "opsSigArtSize", "opsSigArtPhoto", "opsSigArtFile", "opsSigArtCanvas", "opsSigArtList"]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /id="opsSigArt" class="[^"]*" hidden/, "hidden until the server answers");
  assert.match(html, /id="opsSigMediaBody" class="ops-sig__fold-body" hidden>[\s\S]*?id="opsSigArtList"/, "the saved list sits in the Saved media folder, closed on load");
  assert.ok(html.indexOf('id="opsSigMedia"') > html.indexOf('id="opsSigArt"') && html.indexOf('id="opsSigMedia"') < html.indexOf('id="opsSigFinder"'), "Saved media comes right under Create Logo/Flyer (owner 18 Dec 2026: \"Saved images go under the image maker\")");
  assert.match(page, /"danzstak_ops_media_open"/, "its open state is kept on this device");
  assert.match(page, /fetch\(`\$\{API\}\/stories`, [^\n]*purpose: "epk"/, "uploads use the site's own signed upload");
  assert.match(html, /<script src="assets\/ops-sigmund-art\.js\?v=\d+" defer><\/script>\s*<script src="assets\/ops-sigmund\.js/);
  assert.match(sigmund, /window\.danzstakOpsSigmundArt\?\.open\(askReauth\)/, "opens with the Sigmund tab");
  assert.ok(read("service-worker.js").includes('"/assets/ops-sigmund-art.js"'), "kept offline like the rest of Admin");
  assert.doesNotMatch(page, /innerHTML/, "text only");
  // --- Logos (owner 18 Dec 2026: "This is what band guys are gonna type in there", "Art plus page name", "the model
  // should draw a logo for fart r us"): the name from the brief or the field, never the account's; the model draws a
  // logo for it with no lettering; the page sets the name and saves it beside the art, still Made with AI.
  {
    const named = [
      ["Draw a logo for DanzStak", "", "DanzStak"], ["draw a logo for my band fart r us", "", "fart r us"],
      ["Draw a logo for my band The Night Owls", "", "The Night Owls"], ["draw my band Fart R Us a logo", "", "Fart R Us"],
      ["Draw a logo for my band Fart R Us, a happy bean", "", "Fart R Us"], ['logo for our crew called "Bass Pigs"', "", "Bass Pigs"],
      ["Draw my band a logo", "Fart R Us", "Fart R Us"], ["A cool emblem with a bean", "Fart R Us", "Fart R Us"]
    ];
    for (const [brief, field, name] of named) assert.deepEqual(A.logoBrief(brief, field), { name, rule: null }, brief);
    for (const [brief, field, rule] of [["Draw my band a logo", "", "name"], ["A logo for my band", "", "name"], ["A logo for Nike", "", "brand"], ["Draw a logo for my band", "Spotify", "brand"],
      ["Our flyer with the Spotify logo", "", "brand"], ["The DanzStak logo glowing on a wall", "", "mark"], ["Draw a logo for my band in the style of Banksy", "", "style"],
      ["Draw a logo for my band Fart R Us in the style of Banksy", "", "style"], ["A logo for my band Fart R Us with Taylor Swift on it", "", "person"]]) assert.equal(A.logoBrief(brief, field).rule, rule, brief);
    assert.equal(A.logoBrief("A neon dancefloor at night", ""), null, "not a logo: the usual rules");
    assert.equal(A.cleanName(' <b>Fart  R Us</b>"' + "x".repeat(60)).length <= A.NAME_MAX, true);

    const { call, stored, painted, db } = setup({ paint: () => PNG, model: "test-model" });
    const asked = await call("POST", OWNER, { action: "make", brief: "Draw my band a logo", size: "post" });
    assert.equal(asked.status, 422); assert.equal(asked.data.rule, "name"); assert.equal(painted.length, 0);
    const made = await call("POST", OWNER, { action: "make", brief: "draw a logo for my band fart r us", size: "post" });
    assert.equal(made.status, 200, JSON.stringify(made.data));
    assert.equal(made.data.picture.name, "fart r us"); assert.equal(made.data.png, PNG.toString("base64"), "the art comes back for the page to name");
    assert.match(painted[0].brief, /^A bold, simple graphic emblem for a music act: draw a logo for my band, centred .*Pure imagery/, "the model is asked for a logo");
    assert.doesNotMatch(painted[0].brief, /fart r us/i, "the model never gets the name: the page sets it once (owner 18 Dec: the name came out twice)");
    for (const [name, brief, starts] of [["DanzStak", "A logo for DanzStak, gothic style with roses", /^A bold, simple graphic emblem for a music act: A logo, gothic style with roses, centred/],
      ["DanzStak", 'A gothic "DanzStak" logo', /^A bold, simple graphic emblem for a music act: A gothic logo, centred/], ["Night Owls", "logo for my band called Night Owls in neon", /^A bold, simple graphic emblem for a music act: logo for my band in neon, centred/],
      ["DanzStak", "Christmas flyer with snow", /^Christmas flyer with snow\. Pure imagery/], ["DanzStak", "Make another with different fonts", /^Make another\. Pure imagery/]]) {
      const prompt = A.logoPrompt(name, brief);
      assert.match(prompt, starts, brief); assert.equal(prompt.toLowerCase().includes(name.toLowerCase()), false, brief);
      // Owner 18 Dec 2026 "Something strange": told "no text, no name" the model drew "No ame / NAME". It can't read "no",
      // so the prompt never says those words at all.
      assert.doesNotMatch(prompt, /\b(?:no|text|letters?|lettering|words?|fonts?|names?|typography)\b/i, brief);
    }
    const chosen = await call("POST", OWNER, { action: "make", brief: "A logo for DanzStak, gothic style with roses", name: "DanzStak", size: "post" });
    assert.equal(chosen.status, 200, JSON.stringify(chosen.data)); assert.equal(chosen.data.picture.name, "DanzStak", "the chosen name goes on it");
    assert.doesNotMatch(painted[1].brief, /danzstak/i, "the profile name is not sent to the model either");
    painted.splice(1, 1);
    assert.equal(painted[0].negative, A.LOGO_NEGATIVE); assert.match(A.LOGO_NEGATIVE, /letters/); assert.doesNotMatch(A.LOGO_NEGATIVE, /\blogo\b/);
    const plain = await call("POST", OWNER, { action: "make", brief: "A neon dancefloor at night", size: "post" });
    assert.equal(plain.data.png, undefined, "only a logo carries its picture back"); assert.equal(painted[1].negative, A.NEGATIVE_PROMPT);
    // The named copy: the same size, beside the art, still Made with AI, not charged again.
    const ref = made.data.picture.ref, image = jpeg(1024, 1024).toString("base64");
    assert.equal((await call("POST", MEMBER, { action: "named", ref, image })).status, 403, "owner only");
    assert.equal((await call("POST", OWNER, { action: "named", ref: plain.data.picture.ref, image }, { fresh: false })).status, 404, "an older sign-in isn't asked again; a picture with no name still can't be named");
    assert.equal((await call("POST", OWNER, { action: "named", ref: plain.data.picture.ref, image })).status, 404, "only a logo with a name");
    assert.equal((await call("POST", OWNER, { action: "named", ref, image: jpeg(720, 1280).toString("base64") })).status, 400, "the same size as the art");
    assert.equal((await call("POST", OWNER, { action: "named", ref, image: PNG.toString("base64") })).status, 400, "a JPEG");
    const done = await call("POST", OWNER, { action: "named", ref, image });
    assert.equal(done.status, 200); assert.equal(done.data.picture.ai, true); assert.equal(done.data.picture.label, A.AI_LABEL); assert.equal(done.data.picture.name, "fart r us");
    assert.match(done.data.picture.ref, /^.+#[a-f0-9]{16}$/); assert.ok([...stored.keys()].some(key => /^sigmund\/art\/danzstak\/[a-f0-9]{16}\.jpg$/.test(key)));
    const record = [...db.tables.get("DANZSTAK-Tours").values()].find(item => item.named?.BOOL);
    assert.equal(record.from.S, ref); assert.equal(record.cents.N, "0"); assert.equal(record.label.S, A.AI_LABEL);
    // One card per logo (owner 18 Dec 2026: every logo showed twice): the art with a named copy shows only as that copy.
    const listedMade = (await call("GET", OWNER)).data.made;
    assert.equal(listedMade.some(picture => picture.ref === ref), false, "the art behind a named copy isn't listed");
    assert.equal(listedMade.filter(picture => picture.ref === done.data.picture.ref && picture.named && picture.from === ref).length, 1, "its named copy is");
    assert.ok(listedMade.some(picture => picture.ref === plain.data.picture.ref), "a picture with no name still shows");
    const artKey = [...db.tables.get("DANZSTAK-Tours").values()].find(item => item.tourId?.S === ref).key.S;
    assert.equal((await call("POST", OWNER, { action: "delete", ref: done.data.picture.ref, made: true })).status, 200);
    assert.equal([...db.tables.get("DANZSTAK-Tours").values()].some(item => item.tourId?.S === ref || item.tourId?.S === done.data.picture.ref), false, "Delete on the logo takes its art too");
    assert.equal(stored.has(artKey), false, "and the art's file");
    assert.ok((await call("GET", OWNER)).data.made.some(picture => picture.ref === plain.data.picture.ref), "other pictures stay");
  }

  const words = Function(`return ${page.match(/const WORDS = (\{[\s\S]*?\n  \});/)[1]}`)();
  const english = new Set([...page.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)].map(match => JSON.parse(`"${match[1]}"`)));
  for (const text of [...Object.values(A.RULES), "Pictures are switched off.", "The picture model isn't chosen yet.", "That's the most for today or this month.", "No picture this time. Nothing was charged.", "That picture is too big.", "That isn't a JPEG.", "No such picture.", "Sign in again to do this.", "That file is over 20 MB.", "Pictures can be JPEG, PNG or WebP; documents PDF.",
    ...Object.values(page.match(/const SIZE_WORDS = (\{.*\});/) ? Function(`return ${page.match(/const SIZE_WORDS = (\{.*\});/)[1]}`)() : {}),
    ...Object.values(Function(`return ${page.match(/const words = (\{[\s\S]*?\});\n/)[1]}`)())]) english.add(text);
  for (const lang of ["it", "fr", "es"]) for (const text of english) assert.ok(words[lang][text], `${lang}: "${text}"`);
  // The server's refusals the page can show are all in the word lists.
  const server = read("infrastructure/auth-api/sigmund-art.mjs");
  for (const [, text] of server.matchAll(/error: "([^"]+)"/g)) if (!["Method not allowed.", "Authentication required.", "Not found", "Bad request.", "That didn't work. Try again."].includes(text)) assert.ok(words.it[text], `the page says "${text}" in Italian`);
  console.log("Sigmund's pictures: off refuses, rules before the model, caps a day and a month, Made with AI kept, model held, members' photos only theirs, wired, it/fr/es.");
})().catch(error => { console.error(error); process.exit(1); });
