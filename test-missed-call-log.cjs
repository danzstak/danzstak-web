"use strict";
// Owner 2026-12-09 ("When a user has a missed call it should say missed call from ?"): a call that rings out or is hung up
// before it is answered leaves one line in that chat for both people, counts as unread for the person called, shows in the
// chat list, and turns the ringing notification into "Missed voice call from <name>" in their language.
//
// Runs the real call-signaling send() (unansweredOffer, logMissedCall, notifyCallCancelled with real Web Push encryption)
// against in-memory DynamoDB and decrypts what reached the phone:
//   1. the caller hangs up while the phone rings → one missed-call message (the offer's own id, time of the ring), +1 unread,
//      chat-list lines "Missed voice call" / "Voice call", and the push says "Chiamata vocale persa da Night Shift";
//   2. a second hangup for the same call writes nothing more and adds no unread;
//   3. a video call that rang out says "Videochiamata persa…" and is logged as video;
//   4. an answered call (offer gone) and a declined call (offer gone) log nothing and the push carries no words;
//   5. call alerts off: the line is still logged, the push only closes the ring;
//   6. getMessages hands the line to the page as callLog:"missed" with its kind.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");

const lines = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8").split(/\r?\n/);
const start = lines.findIndex(line => line === "        ZipFile: |");
const source = [];
for (const line of lines.slice(start + 1)) { if (!line.startsWith("          ")) break; source.push(line.slice(10)); }

const tables = {};
const table = name => tables[name] || (tables[name] = []);
const clone = value => JSON.parse(JSON.stringify(value));
const matches = (item, key) => Object.entries(key).every(([name, value]) => item[name]?.S === value.S);
const command = name => class { constructor(input) { this.input = input; this.commandName = name; } };
const commandNames = ["GetItemCommand", "PutItemCommand", "QueryCommand", "DeleteItemCommand", "ScanCommand", "UpdateItemCommand", "TransactWriteItemsCommand"];
const conditionFailed = () => Object.assign(new Error("condition"), { name: "ConditionalCheckFailedException" });
const keyOf = name => name === "messages" ? ["conversationId", "messageId"] : name === "conversations" ? ["userEmail", "contactEmail"] : name === "calls" ? ["recipientEmail", "eventId"] : ["userEmail"];
class DynamoDBClient {
  async send(request) {
    const input = request.input, rows = table(input.TableName);
    switch (request.commandName) {
      case "GetItemCommand": { const item = rows.find(row => matches(row, input.Key)); return item ? { Item: clone(item) } : {}; }
      case "PutItemCommand": {
        const key = Object.fromEntries(keyOf(input.TableName).map(name => [name, input.Item[name]]));
        if (/attribute_not_exists/.test(input.ConditionExpression || "") && rows.some(row => matches(row, key))) throw conditionFailed();
        rows.push(clone(input.Item)); return {};
      }
      case "DeleteItemCommand": { const index = rows.findIndex(row => matches(row, input.Key)); if (index >= 0) rows.splice(index, 1); return {}; }
      case "QueryCommand": {
        const [name] = input.KeyConditionExpression.split("=").map(part => part.trim()), value = Object.values(input.ExpressionAttributeValues)[0].S;
        return { Items: rows.filter(row => row[name]?.S === value).map(clone) };
      }
      case "UpdateItemCommand": {
        if (input.TableName !== "conversations") return {};
        let row = rows.find(item => matches(item, input.Key));
        if (!row) { row = clone(input.Key); rows.push(row); }
        const values = input.ExpressionAttributeValues || {};
        if (/ADD unread/.test(input.UpdateExpression)) row.unread = { N: String(Number(row.unread?.N || 0) + Number(values[":one"].N)) };
        if (/SET preview/.test(input.UpdateExpression)) {
          if (row.updatedAt && !(row.updatedAt.S < values[":u"].S)) throw conditionFailed();
          row.preview = values[":p"]; row.updatedAt = values[":u"];
        }
        return {};
      }
      default: throw new Error(`Unexpected DynamoDB command: ${request.commandName}`);
    }
  }
}
const vapid = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
class KMSClient {
  async send(request) {
    if (request.commandName === "GetPublicKeyCommand") return { PublicKey: vapid.publicKey.export({ type: "spki", format: "der" }) };
    if (request.commandName === "SignCommand") return { Signature: crypto.sign("sha256", request.input.Message, vapid.privateKey) };
    throw new Error("unexpected KMS call");
  }
}
const pushes = [];
const https = {
  request(url, options, callback) {
    const req = { setTimeout() {}, on() { return req; }, destroy() {}, end(body) { pushes.push(Buffer.from(body)); setImmediate(() => callback({ statusCode: 201, resume() {} })); } };
    return req;
  }
};
class Cognito { async send(request) { if (request.commandName === "ListUsersCommand") return { Users: [{ Username: "x", Attributes: [] }] }; throw new Error("unexpected Cognito call"); } }
class Unused { async send() { throw new Error("not used"); } }
const fakeRequire = id => {
  if (id === "node:crypto") return require(id);
  if (id === "node:https") return https;
  if (id === "@aws-sdk/client-dynamodb") return { DynamoDBClient, ...Object.fromEntries(commandNames.map(n => [n, command(n)])) };
  if (id === "@aws-sdk/client-cognito-identity-provider") return { CognitoIdentityProviderClient: Cognito, ListUsersCommand: command("ListUsersCommand") };
  if (id === "@aws-sdk/client-kms") return { KMSClient, GetPublicKeyCommand: command("GetPublicKeyCommand"), SignCommand: command("SignCommand") };
  if (id === "@aws-sdk/client-s3") return { S3Client: Unused, GetObjectCommand: command("GetObjectCommand"), PutObjectCommand: command("PutObjectCommand"), DeleteObjectCommand: command("DeleteObjectCommand") };
  if (id === "@aws-sdk/s3-request-presigner") return { getSignedUrl: async () => "" };
  throw new Error(`Unexpected module: ${id}`);
};
const env = { CALLING_DEVICES_TABLE: "devices", PUSH_SUBSCRIPTIONS_TABLE: "push", CALLS_TABLE: "calls", FRIENDS_TABLE: "friends", GROUPS_TABLE: "groups", SETTINGS_TABLE: "settings", MESSAGES_TABLE: "messages", CONVERSATIONS_TABLE: "conversations", USER_POOL_ID: "pool", DEVICE_SMS_OTP_REQUIRED: "true", VAPID_KEY_ID: "vapid" };
const shim = { exports: {} };
new Function("require", "module", "exports", "process", "Buffer", "URL", "console", `${source.join("\n")}\nmodule.exports.__test={send,logMissedCall,unansweredOffer};`)(fakeRequire, shim, shim.exports, { env }, Buffer, URL, { ...console, error() {} });
const { send } = shim.exports.__test;

const caller = { email: "caller@danzstak.test", userId: "11111111-1111-4111-8111-111111111111" };
const dee = "dee@danzstak.test";
const callerDevice = "33333333-3333-4333-8333-333333333333", callerToken = "C".repeat(43), deeDevice = "55555555-5555-4555-8555-555555555555";
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
const device = (email, id, token) => ({ userEmail: { S: email }, deviceId: { S: id }, kind: { S: "registered" }, allowCalls: { BOOL: true }, tokenHash: { S: hash(token) }, otpVerifiedAt: { S: new Date().toISOString() }, lastUsedAt: { S: new Date().toISOString() } });
table("devices").push(device(caller.email, callerDevice, callerToken), device(dee, deeDevice, "D".repeat(43)));
table("friends").push({ userEmail: { S: caller.email }, friendEmail: { S: dee }, status: { S: "friends" } }, { userEmail: { S: dee }, friendEmail: { S: caller.email }, status: { S: "friends" } });
table("settings").push({ userEmail: { S: caller.email }, profileName: { S: "Night Shift" } }, { userEmail: { S: dee }, language: { S: "it" } });
const b64url = bytes => Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const phoneKeys = crypto.createECDH("prime256v1"); phoneKeys.generateKeys();
const phoneAuth = crypto.randomBytes(16);
table("push").push({ userEmail: { S: dee }, endpointHash: { S: hash("https://fcm.googleapis.com/fcm/send/dee") }, deviceId: { S: deeDevice }, subscription: { S: JSON.stringify({ endpoint: "https://fcm.googleapis.com/fcm/send/dee", keys: { p256dh: b64url(phoneKeys.getPublicKey()), auth: b64url(phoneAuth) } }) } });

// RFC 8291 / 8188 decryption, as the phone does.
const hkdf = (prk, info, length) => crypto.createHmac("sha256", prk).update(Buffer.concat([info, Buffer.from([1])])).digest().subarray(0, length);
function decrypt(body) {
  const salt = body.subarray(0, 16), idlen = body[20], serverPublic = body.subarray(21, 21 + idlen), cipher = body.subarray(21 + idlen);
  const shared = phoneKeys.computeSecret(serverPublic), keyPrk = crypto.createHmac("sha256", phoneAuth).update(shared).digest();
  const ikm = hkdf(keyPrk, Buffer.concat([Buffer.from("WebPush: info\0"), phoneKeys.getPublicKey(), serverPublic]), 32);
  const prk = crypto.createHmac("sha256", salt).update(ikm).digest();
  const decipher = crypto.createDecipheriv("aes-128-gcm", hkdf(prk, Buffer.from("Content-Encoding: aes128gcm\0"), 16), hkdf(prk, Buffer.from("Content-Encoding: nonce\0"), 12));
  decipher.setAuthTag(cipher.subarray(cipher.length - 16));
  const plain = Buffer.concat([decipher.update(cipher.subarray(0, cipher.length - 16)), decipher.final()]);
  return JSON.parse(plain.subarray(0, plain.lastIndexOf(2)).toString());
}
const proof = { "x-danzstak-device-id": callerDevice, "x-danzstak-device-token": callerToken, origin: "https://danzstak.com" };
const signal = async (signalType, callId, mode = "phone") => {
  const response = await send({ headers: proof, body: JSON.stringify({ recipientEmail: dee, callId, mode, signalType, payload: signalType === "offer" ? { type: "offer", sdp: "v=0" } : null }) }, caller);
  assert.equal(response.statusCode, 202, response.body);
};
const missedLines = () => table("messages").filter(row => row.callLog?.S === "missed");
const unread = () => Number(table("conversations").find(row => row.userEmail.S === dee && row.contactEmail.S === caller.email)?.unread?.N || 0);
const preview = owner => table("conversations").find(row => row.userEmail.S === owner)?.preview?.S;
const offerFor = callId => table("calls").find(row => row.callId?.S === callId && row.signalType?.S === "offer");

(async () => {
  // 1. Rings, caller hangs up.
  const first = crypto.randomUUID();
  await signal("offer", first);
  const offerId = offerFor(first).eventId.S, ringAt = offerFor(first).createdAt.S;
  pushes.length = 0;
  await signal("hangup", first);
  assert.equal(missedLines().length, 1, "one missed-call line");
  const line = missedLines()[0];
  assert.equal(line.messageId.S, offerId, "the line's id is the offer's own id");
  assert.equal(line.createdAt.S, ringAt, "the line sits at the time the phone rang");
  assert.equal(line.senderEmail.S, caller.email); assert.equal(line.recipientEmail.S, dee); assert.equal(line.callMode.S, "phone"); assert.equal(line.content.S, "");
  assert.equal(unread(), 1, "counts as one unread for the person called");
  assert.equal(preview(dee), "Missed voice call"); assert.equal(preview(caller.email), "Voice call");
  assert.equal(pushes.length, 1, "one push to Dee's phone");
  const push = decrypt(pushes[0]);
  assert.equal(push.type, "call-resolved"); assert.equal(push.reason, "cancelled");
  assert.equal(push.title, "Chiamata persa"); assert.equal(push.body, "Chiamata vocale persa da Night Shift");
  assert.equal(push.url, `/messages.html?member=${caller.userId}`, "a tap opens the chat with the caller");

  // 2. A second hangup for the same call.
  await signal("hangup", first);
  assert.equal(missedLines().length, 1, "never written twice"); assert.equal(unread(), 1, "no second unread");

  // 3. A video call that rang out.
  const video = crypto.randomUUID();
  await signal("offer", video, "video");
  pushes.length = 0;
  await signal("hangup", video, "video");
  assert.equal(missedLines().length, 2); assert.equal(missedLines()[1].callMode.S, "video");
  assert.equal(decrypt(pushes[0]).body, "Videochiamata persa da Night Shift");
  assert.equal(preview(dee), "Missed video call"); assert.equal(unread(), 2);

  // 4. Answered (the answer takes the offer away) and declined (the decline takes it away too): nothing logged.
  for (const end of ["answered", "declined"]) {
    const callId = crypto.randomUUID();
    await signal("offer", callId);
    tables.calls = table("calls").filter(row => row.eventId.S !== offerFor(callId).eventId.S);
    pushes.length = 0;
    await signal("hangup", callId);
    assert.equal(missedLines().length, 2, `${end}: no missed-call line`);
    assert.equal(pushes.length, 0, `${end}: no missed-call push`);
  }

  // 5. Call alerts off: logged, but the push only closes the ring.
  table("settings").find(row => row.userEmail.S === dee).callAlerts = { BOOL: false };
  const quiet = crypto.randomUUID();
  await signal("offer", quiet);
  pushes.length = 0;
  await signal("hangup", quiet);
  assert.equal(missedLines().length, 3, "still in the chat");
  assert.equal(pushes.length, 1); const closed = decrypt(pushes[0]);
  assert.equal(closed.reason, "cancelled"); assert.equal("title" in closed, false, "no missed-call words with call alerts off");

  // 6. The page gets it as a call line (the template's getMessages mapping).
  const template = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8");
  assert.match(template, /\.\.\.\(x\.callLog\?\.S==='missed'\?\{callLog:'missed',callMode:x\.callMode\?\.S==='video'\?'video':'phone'\}:\{\}\)/, "getMessages passes callLog and callMode");

  // 7. The page draws it, translated, and the service worker shows the words.
  const page = fs.readFileSync("assets/direct-messages.js", "utf8"), worker = fs.readFileSync("service-worker.js", "utf8"), words = fs.readFileSync("assets/i18n-sync.js", "utf8");
  assert.match(page, /if \(message\.callLog === "missed"\) return callLogItem\(message\);/);
  assert.match(worker, /missedCallNotice\(payload, callId\)/);
  for (const key of ["Missed voice call from {name}", "Missed video call from {name}", "Voice call · No answer", "Video call · No answer", "Call back", "Missed voice call", "Missed video call", "Voice call"])
    for (const lang of ["it", "fr", "es"]) assert.ok(new RegExp(`"${key.replace(/[{}·]/g, ".")}": "`).test(words), `${lang}: ${key}`);

  console.log("Missed call log checks passed: a call hung up or rung out before an answer leaves one line in the chat (the offer's id and time, never twice), +1 unread, chat-list lines, and a 'Missed voice/video call from <name>' push in the member's language; answered or declined calls and call alerts off behave.");
})().catch(error => { console.error(error); process.exitCode = 1; });
