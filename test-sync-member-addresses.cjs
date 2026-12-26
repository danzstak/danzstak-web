"use strict";
// The whole call-signaling function runs here against an in-memory database. A member's email leaves it only for their
// accepted friends; everyone else gets a stand-in made from the public member id, which every route also accepts back.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const lines = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8").replace(/\r\n/g, "\n").split("\n");
const start = lines.findIndex(text => text.startsWith("        ZipFile: |")) + 1;
const end = lines.findIndex((text, index) => index > start && text && !text.startsWith("          "));
const source = lines.slice(start, end).map(text => text.slice(10)).join("\n");

const id = digit => [8, 4, 4, 4, 12].map((size, index) => index === 2 ? "4" + digit.repeat(3) : index === 3 ? "8" + digit.repeat(3) : digit.repeat(size)).join("-");
const me = "me@example.com", friend = "friend@example.com", tribe = "tribe@example.com", asker = "asker@example.com", gone = "gone@example.com", stranger = "stranger@example.com";
const subs = { [me]: id("1"), [friend]: id("2"), [tribe]: id("3"), [asker]: id("4"), [stranger]: id("5") };
const tribeId = id("7");
const at = "2026-12-25T20:00:00.000Z", messageId = "1766692800000#" + id("a");
const S = value => ({ S: String(value) }), N = value => ({ N: String(value) });
const chatId = (a, b) => require("node:crypto").createHash("sha256").update([a, b].sort().join("|")).digest("hex");
const later = Math.floor(Date.now() / 1000) + 3600;
const session = "ab".repeat(32), sessionId = require("node:crypto").createHash("sha256").update(session).digest("hex");
const link = (email, status) => [{ userEmail: S(me), friendEmail: S(email), status: S(status), createdAt: S(at) }, { userEmail: S(email), friendEmail: S(me), status: S(status === "incoming" ? "outgoing" : status), createdAt: S(at) }];
const chat = (email, preview) => ({ userEmail: S(me), contactEmail: S(email), preview: S(preview), updatedAt: S(at), unread: N(1), deliveredAckAt: S("2027-01-01") });
const tables = {
  sessions: [{ sessionId: S(sessionId), type: S("user_session"), userId: S(subs[me]), expiresAt: N(later) }],
  friends: [...link(friend, "friends"), ...link(asker, "incoming")],
  groups: [{ userEmail: S(me), groupId: S(tribeId) }, { userEmail: S(tribe), groupId: S(tribeId) }, { userEmail: S("GROUP#" + tribeId), groupId: S("META") }],
  presence: [friend, tribe, stranger].map(email => ({ email: S(email), expiresAt: N(later) })),
  conversations: [chat(friend, "hey"), chat(tribe, "write to tribe@example.com"), chat(gone, "bye")],
  messages: [friend, tribe].flatMap(email => [
    { conversationId: S(chatId(me, email)), messageId: S(messageId), senderEmail: S(email), recipientEmail: S(me), content: S(tribe), createdAt: S(at) }]),
  settings: [], reactions: [], plans: [], calls: [], devices: [], invites: []
};
const env = { SESSIONS_TABLE: "sessions", FRIENDS_TABLE: "friends", GROUPS_TABLE: "groups", PRESENCE_TABLE: "presence", CONVERSATIONS_TABLE: "conversations", MESSAGES_TABLE: "messages", SETTINGS_TABLE: "settings", MESSAGE_REACTIONS_TABLE: "reactions", PLANS_TABLE: "plans", CALLS_TABLE: "calls", CALLING_DEVICES_TABLE: "devices", CALL_INVITES_TABLE: "invites", USER_POOL_ID: "pool", MEDIA_BUCKET: "media", AWS_REGION: "us-west-1", AWS_ACCESS_KEY_ID: "x", AWS_SECRET_ACCESS_KEY: "x", AWS_SESSION_TOKEN: "x" };
const writes = [];
const named = names => Object.fromEntries(names.map(name => [name, class { constructor(input) { this.input = input; this.name = name; } }]));
const valueOf = value => value?.S ?? value?.N;
async function send({ name, input }) {
  const rows = tables[input.TableName] || [];
  if (name === "GetItemCommand") return { Item: rows.find(row => Object.entries(input.Key).every(([key, value]) => valueOf(row[key]) === valueOf(value))) };
  if (name === "ScanCommand") return { Items: rows };
  if (name === "QueryCommand") {
    const [, key, slot] = /^(\w+) = (:\w+)/.exec(input.KeyConditionExpression);
    return { Items: rows.filter(row => valueOf(row[key]) === valueOf(input.ExpressionAttributeValues[slot])) };
  }
  writes.push({ name, input });
  return {};
}
const users = async ({ input }) => {
  const [, field, value] = /^(\w+) = "(.*)"$/.exec(input.Filter), found = Object.entries(subs).find(([email, sub]) => (field === "sub" ? sub : email) === value);
  return { Users: found ? [{ Attributes: [{ Name: "sub", Value: found[1] }, { Name: "email", Value: found[0] }, { Name: "name", Value: found[0].split("@")[0] }] }] : [] };
};
const libraries = {
  "@aws-sdk/client-dynamodb": { DynamoDBClient: class { send(command) { return send(command); } }, ...named(["GetItemCommand", "BatchGetItemCommand", "PutItemCommand", "QueryCommand", "DeleteItemCommand", "ScanCommand", "UpdateItemCommand", "TransactWriteItemsCommand"]) },
  "@aws-sdk/client-cognito-identity-provider": { CognitoIdentityProviderClient: class { send(command) { return users(command); } }, ...named(["ListUsersCommand", "ListUsersInGroupCommand"]) },
  "@aws-sdk/client-s3": { S3Client: class {}, ...named(["DeleteObjectCommand", "HeadObjectCommand", "GetObjectCommand"]) },
  "@aws-sdk/client-kms": { KMSClient: class {}, ...named(["GetPublicKeyCommand", "SignCommand"]) }
};
const errors = [], service = {};
vm.runInNewContext(source, { require: name => libraries[name] || require(name), exports: service, process: { env }, console: { error: (...parts) => errors.push(parts), log() {}, warn() {} }, Buffer, URL, URLSearchParams, TextEncoder, TextDecoder, setTimeout, clearTimeout, AbortController, fetch: async () => { throw new Error("no network"); } });

async function call(method, path, { query, body, cookie = session } = {}) {
  const response = await service.handler({ rawPath: path, queryStringParameters: query, body: body && JSON.stringify(body), headers: { origin: "https://danzstak.com", authorization: "Bearer " + cookie }, requestContext: { http: { method } } });
  return { status: response.statusCode, text: response.body, data: JSON.parse(response.body) };
}
const standIn = email => subs[email] + "@member.invalid";

(async () => {
  // Reading: the friend keeps their address; nobody else's is anywhere in an answer.
  const directory = await call("GET", "/calls/directory");
  assert.equal(directory.status, 200, directory.text + JSON.stringify(errors));
  const person = email => directory.data.users.find(user => user.memberId === subs[email]);
  assert.equal(person(friend).email, friend, "an accepted friend is still addressed by email");
  assert.equal(person(tribe).email, standIn(tribe), "a Tribe member is a stand-in");
  assert.equal(person(stranger).email, undefined, "a stranger online has no address at all, as before");
  assert.ok(!directory.text.includes(tribe) && !directory.text.includes(stranger));

  const list = await call("GET", "/friends");
  assert.equal(list.data.friends[0].email, friend);
  assert.equal(list.data.incoming[0].email, standIn(asker), "someone asking to be friends isn't shown by email before Accept");

  const chats = await call("GET", "/conversations");
  const contacts = chats.data.conversations.map(item => item.contactEmail);
  assert.ok(contacts.includes(friend) && contacts.includes(standIn(tribe)));
  const ended = contacts.find(contact => /^x[a-f0-9]{40}@member\.invalid$/.test(contact));
  assert.ok(ended, "a chat with an account that is gone still has an address of its own");
  assert.equal(chats.data.conversations.find(item => item.contactEmail === standIn(tribe)).preview, "write to tribe@example.com", "what people wrote is never changed");

  const notices = await call("GET", "/notifications");
  assert.deepEqual(notices.data.notifications.map(item => item.email).sort(), [friend, standIn(asker), standIn(tribe), ended].sort());

  // Writing: the stand-in works everywhere the address did, and the database only ever sees the real one.
  const thread = await call("GET", "/messages", { query: { contact: standIn(tribe) } });
  assert.equal(thread.status, 200, thread.text);
  assert.equal(thread.data.messages[0].senderEmail, standIn(tribe));
  assert.equal(thread.data.messages[0].recipientEmail, me, "your own address stays yours");
  assert.equal(thread.data.messages[0].content, tribe, "an email someone typed as a message stays as written");
  assert.equal((await call("GET", "/messages", { query: { contact: friend } })).data.messages[0].senderEmail, friend);

  writes.length = 0;
  const sent = await call("POST", "/messages", { body: { recipientEmail: standIn(tribe), content: "see " + standIn(friend) } });
  assert.ok(sent.status < 300, sent.text + JSON.stringify(errors));
  assert.equal(sent.data.message.recipientEmail, standIn(tribe));
  assert.equal(sent.data.message.content, "see " + standIn(friend), "text is left alone on the way in too");
  const stored = JSON.stringify(writes);
  assert.ok(stored.includes(`"recipientEmail":{"S":"${tribe}"}`), "the message is stored for the real member");
  assert.ok(!stored.includes(`"S":"${standIn(tribe)}"`), "no stand-in is ever stored as an address");

  const forwarded = await call("POST", "/messages", { body: { action: "forward", contactEmail: friend, messageId, recipients: [standIn(tribe)] } });
  assert.equal(forwarded.data.results?.[0]?.recipient, standIn(tribe), forwarded.text);
  assert.ok((await call("POST", "/messages/typing", { body: { contactEmail: standIn(tribe), typing: true } })).status === 202);
  writes.length = 0;
  assert.equal((await call("POST", "/messages/delete", { query: { contact: ended } })).status, 200, "a chat with a gone account can still be deleted");
  assert.equal(writes[0].input.Key.contactEmail.S, gone);
  writes.length = 0;
  assert.ok((await call("POST", "/friends/respond", { body: { email: standIn(asker), accept: true } })).status < 300);
  assert.ok(JSON.stringify(writes).includes(asker), "Accept works from the stand-in");

  // The stand-in opens nothing by itself: the same contact rule still decides.
  assert.equal((await call("POST", "/messages", { body: { recipientEmail: standIn(stranger), content: "hi" } })).status, 403);
  assert.equal((await call("POST", "/messages", { body: { recipientEmail: id("9") + "@member.invalid", content: "hi" } })).status, 400, "an unknown member is refused");
  assert.equal((await call("POST", "/messages", { cookie: "cd".repeat(32), body: { recipientEmail: standIn(tribe), content: "hi" } })).status, 401, "signed out, a stand-in tells nothing");
  // A page still open from before the change, holding a real address, keeps working.
  assert.ok((await call("POST", "/messages", { body: { recipientEmail: tribe, content: "hi" } })).status < 300);

  // Calls: an incoming call from a Tribe member arrives with the stand-in, and its connection data is untouched.
  const swap = vm.runInNewContext(source + "\n;swapAddresses", { require: name => libraries[name] || require(name), exports: {}, process: { env }, console, Buffer, URL, URLSearchParams, setTimeout, clearTimeout });
  const event = swap({ events: [{ senderEmail: tribe, payload: { sdp: "o=- a@b.example", contactEmail: tribe } }] }, () => "swapped");
  assert.equal(event.events[0].senderEmail, "swapped");
  assert.equal(event.events[0].payload.contactEmail, tribe);
  assert.deepEqual(errors, [], "nothing failed on the way");
  console.log("SYNC member addresses checks passed: only accepted friends' emails leave the call service, and every route takes the stand-in back.");
})().catch(error => { console.error(error, errors); process.exit(1); });
