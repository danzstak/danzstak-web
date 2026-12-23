"use strict";
// Owner 2026-12-23: "notifications should push to users. if any notifactions comes to the danzstak it should be pushed to that
// users device". Every notice saved to a bell is queued for that member's devices, worded in their language, and opens its page.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const lines = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8").split(/\r?\n/);
const start = lines.findIndex(line => line === "        ZipFile: |"), source = [];
for (const line of lines.slice(start + 1)) { if (!line.startsWith("          ")) break; source.push(line.slice(10)); }
const S = value => ({ S: value });

(async () => {
  const P = await import("./infrastructure/auth-api/notice-push.mjs");
  // The database client: one place, every kind of notice.
  class PutItemCommand { constructor(input) { this.input = input; } }
  const sent = []; let refuse = "";
  const db = { async send(command) { if (refuse && command.input.TableName === refuse) { const error = new Error("x"); error.name = "Down"; throw error; } sent.push(command.input); return { ok: true }; } };
  P.pushEveryNotice(db, { PutItemCommand, noticesTable: "bell", outboxTable: "outbox" });
  const notice = (email, type = "gift", more = {}) => ({ TableName: "bell", Item: { userEmail: S(email), eventId: S(`${type}#same-id`), type: S(type), createdAt: S("2026-12-23T20:00:00.000Z"), read: { BOOL: false }, ...more } });
  assert.deepEqual(await db.send(new PutItemCommand(notice("a@x.test"))), { ok: true }, "the caller gets its own answer");
  assert.equal(sent.length, 2);
  assert.equal(sent[1].TableName, "outbox"); assert.equal(sent[1].Item.type.S, "notice"); assert.equal(sent[1].Item.status.S, "pending"); assert.equal(sent[1].Item.noticeId.S, "gift#same-id"); assert.equal(sent[1].Item.recipientEmail.S, "a@x.test");
  assert.ok(!sent[1].Item.eventId.S.includes("@"), "no address in the key");
  await db.send(new PutItemCommand(notice("b@x.test", "gift")));
  assert.notEqual(sent[1].Item.eventId.S, sent[3].Item.eventId.S, "one message to many buyers shares an id: each still gets a push");
  sent.length = 0;
  await db.send({ input: { TransactItems: [{ Update: { TableName: "credits" } }, { Put: notice("a@x.test", "a_kind_added_next_year") }] } });
  assert.equal(sent.length, 2, "a notice inside a transaction, of any kind, is pushed");
  sent.length = 0;
  await db.send({ input: { TransactItems: [{ Put: notice("a@x.test", "comment") }, { Put: { TableName: "outbox", Item: {} } }] } });
  await db.send(new PutItemCommand({ TableName: "posts", Item: { userEmail: S("a@x.test"), eventId: S("1"), type: S("x") } }));
  assert.equal(sent.length, 2, "posts and bookings queue their own push; other tables never do");
  refuse = "bell"; sent.length = 0; await assert.rejects(db.send(new PutItemCommand(notice("a@x.test")))); assert.equal(sent.length, 0, "no notice, no push");
  refuse = "outbox"; const log = console.error; console.error = () => {}; assert.deepEqual(await db.send(new PutItemCommand(notice("a@x.test"))), { ok: true }, "a push that can't be queued never undoes the notice"); console.error = log;
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /pushEveryNotice\(db, \{ PutItemCommand, noticesTable: engagementNotificationsTable, outboxTable: activityPushOutboxTable \}\)/);

  // The call service.
  const command = name => class { constructor(input) { this.input = input; this.commandName = name; } };
  const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "QueryCommand", "DeleteItemCommand", "ScanCommand", "UpdateItemCommand", "TransactWriteItemsCommand"].map(name => [name, command(name)]));
  const state = { outbox: {}, bell: {}, settings: {}, targets: [], posts: {} };
  class DynamoDBClient { async send({ input, commandName: name }) {
    if (name === "QueryCommand") return { Items: input.TableName === "push" ? state.targets : [] };
    if (name === "GetItemCommand" && input.TableName === "outbox") return { Item: state.outbox[input.Key.eventId.S] };
    if (name === "GetItemCommand" && input.TableName === "bell") return { Item: state.bell[`${input.Key.userEmail.S}|${input.Key.eventId.S}`] };
    if (name === "GetItemCommand" && input.TableName === "settings") return { Item: state.settings[input.Key.userEmail.S] };
    if (name === "GetItemCommand" && input.TableName === "posts") return { Item: state.posts[input.Key.postId.S] };
    if (name === "GetItemCommand") return {};
    if (name === "UpdateItemCommand" && input.TableName === "outbox") { const row = state.outbox[input.Key.eventId.S]; if (input.ExpressionAttributeValues[":status"]) row.status = input.ExpressionAttributeValues[":status"]; return {}; }
    throw new Error(`${name} ${input.TableName}`);
  } }
  class Client { async send() { return { Users: [] }; } }
  const load = id => id.startsWith("node:") ? require(id) : id === "@aws-sdk/client-dynamodb" ? { DynamoDBClient, ...commands } : new Proxy({ getSignedUrl: async () => "" }, { get: (target, key) => target[key] || (String(key).endsWith("Client") ? Client : command(String(key))) });
  const shim = { exports: {} };
  new Function("require", "module", "exports", "process", "Buffer", "URL", "console", `${source.join("\n")}\nmodule.exports.__t={processActivityPush,noticePushCopy,noticePushUrl,noticePushWords,setDeliver:f=>{deliverPush=f;}};`)(load, shim, shim.exports, { env: { ACTIVITY_PUSH_OUTBOX_TABLE: "outbox", ENGAGEMENT_NOTIFICATIONS_TABLE: "bell", SETTINGS_TABLE: "settings", PUSH_SUBSCRIPTIONS_TABLE: "push", POSTS_TABLE: "posts", FRIENDS_TABLE: "friends", GROUPS_TABLE: "groups" } }, Buffer, URL, console);
  const T = shim.exports.__t, pushed = []; T.setDeliver(async (email, subscription, payload) => { pushed.push(payload); return true; });
  const me = "me@x.test", target = { endpointHash: S("h1"), subscription: S("{}") };
  const run = async (item, settings = { language: S("it") }, targets = [target, { ...target, endpointHash: S("h2") }]) => {
    pushed.length = 0; state.targets = targets; state.settings[me] = settings; state.bell = item ? { [`${me}|n1`]: item } : {};
    state.outbox.p1 = { type: S("notice"), recipientEmail: S(me), noticeId: S("n1"), status: S("pending") };
    assert.equal(await T.processActivityPush("p1"), true); return state.outbox.p1.status.S;
  };
  assert.equal(await run({ type: S("shop_sale"), title: S("Vinyl EP") }), "delivered"); assert.equal(pushed.length, 2, "every device of that member");
  assert.equal(pushed[0].title, "Hai venduto un articolo"); assert.equal(pushed[0].body, "Vinyl EP. Spediscilo dal tuo negozio."); assert.equal(pushed[0].url, "/store.html?manage=1#sales");
  assert.equal(await run({ type: S("shop_sale"), title: S("Vinyl EP") }, undefined), "delivered");
  assert.equal(await run({ type: S("gift") }, { activityAlerts: { BOOL: false } }), "suppressed", "switched off means off");
  assert.equal(await run(null), "suppressed", "only what is in the member's own bell");
  assert.equal(await run({ type: S("gift"), read: { BOOL: true } }), "suppressed", "already read");
  assert.equal(await run({ type: S("gift") }, {}, []), "no_subscription");
  assert.equal(await run({ type: S("a_kind_added_next_year") }, { language: S("es") }), "delivered"); assert.equal(pushed[0].title, "Nueva actividad en DanzStak", "a new kind still pushes, in the member's language");
  assert.equal(T.noticePushCopy("ko", { type: S("gift") }).title, "새 DanzStak 활동", "never English for someone who reads another language");
  assert.ok(!JSON.stringify(T.noticePushCopy("en", { type: S("shop_sale"), title: S("Secret") }, true)).includes("Secret"), "hide previews is kept");
  const kinds = Object.keys(T.noticePushWords.en);
  for (const language of ["it", "fr", "es"]) assert.deepEqual(Object.keys(T.noticePushWords[language]), kinds, language);

  // Likes and comments: on unless the member switched them off (the switch started off, and 20 of 23 were never sent).
  const like = async settings => { pushed.length = 0; state.targets = [target]; state.settings[me] = settings; state.posts.post = { userEmail: S(me), postId: S("post") }; state.bell = { [`${me}|r1`]: { postId: S("post"), actorEmail: S("fan@x.test") } }; state.outbox.r1 = { type: S("reaction"), recipientEmail: S(me), actorEmail: S("fan@x.test"), postId: S("post"), status: S("pending") }; await T.processActivityPush("r1"); return state.outbox.r1.status.S; };
  assert.equal(await like({}), "delivered"); assert.equal(await like({ activityAlerts: { BOOL: false } }), "suppressed");

  // A tap opens the notice's own page: every page it can name exists and the service worker lets it through.
  const worker = fs.readFileSync("service-worker.js", "utf8"), allowed = new RegExp(worker.match(/\/(\^\\\/\(\?:feed\|messages\|profile[^/]*)\/\.test/)[1]);
  const urls = kinds.map(type => T.noticePushUrl({ type: S(type) }));
  for (const [type, product] of [["gift", "translationMinutes"], ["gift", "aiEpk"], ["gift", "bookingEmails"], ["gift", "signalSends"], ["purchase", "aiNews"], ["purchase", "dsNumber"], ["purchase", "aiShop"]]) urls.push(T.noticePushUrl({ type: S(type), product: S(product) }));
  urls.push(T.noticePushUrl({ type: S("ticket_bought"), ticketEventId: S("11111111-1111-4111-8111-111111111111"), orderId: S("22222222-2222-4222-8222-222222222222") }));
  for (const url of urls) { const page = url.split(/[?#]/)[0]; assert.ok(allowed.test(page), `${page} opens from a push`); assert.ok(fs.existsSync(`.${page}`), `${page} exists`); }
  console.log(`Every notice reaches the member's devices: ${kinds.length} kinds worded in 4 languages, any later kind too, on unless switched off.`);
})().catch(error => { console.error(error); process.exit(1); });
