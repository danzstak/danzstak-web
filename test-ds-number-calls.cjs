"use strict";
// Owner 2026-12-22 "Build DS calling": a DS number registers a device for SYNC calls in place of a text code.
// Runs the real call-signaling Lambda against a small in-memory DynamoDB. No network.
const assert = require("node:assert/strict"), crypto = require("node:crypto"), fs = require("node:fs");
const lines = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8").split(/\r?\n/), source = [];
for (const line of lines.slice(lines.indexOf("        ZipFile: |") + 1)) { if (!line.startsWith("          ")) break; source.push(line.slice(10)); }
const devices = new Map(), numbers = new Map(), phones = new Map(), reads = [];
const rows = { devices: [devices, k => `${k.userEmail.S}|${k.deviceId.S}`], phone: [phones, k => k.recordKey.S], tours: [numbers, k => `${k.userId.S}|${k.tourId.S}`] };
const has = (input, key) => rows[input.TableName][0].get(rows[input.TableName][1](key));
const db = { async send({ name, input }) {
  if (name === "GetItemCommand") { if (input.TableName === "tours") reads.push(input); return { Item: has(input, input.Key) }; }
  if (name === "QueryCommand") return { Items: [...devices.values()].filter(row => row.userEmail.S === input.ExpressionAttributeValues[":u"].S) };
  if (name === "PutItemCommand") { devices.set(rows.devices[1](input.Item), input.Item); return {}; }
  if (name === "UpdateItemCommand") return {};
  if (name === "TransactWriteItemsCommand") {
    // Every Delete names a one-time row that must still be there (challenge or grant), as the real conditions do.
    if (input.TransactItems.some(step => step.Delete && !has(step.Delete, step.Delete.Key))) throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException" });
    for (const { Delete: gone, Put: put } of input.TransactItems) {
      if (gone) rows[gone.TableName][0].delete(rows[gone.TableName][1](gone.Key));
      if (put) rows[put.TableName][0].set(rows[put.TableName][1](put.Item), put.Item);
    }
    return {};
  }
  throw new Error(`Unexpected ${name}`);
} };
const command = name => class { constructor(input) { this.name = name; this.input = input; } };
const sdk = new Proxy({}, { get: (_, name) => /Client$/.test(String(name)) ? class { send(request) { return db.send(request); } } : command(String(name)) });
const env = { CALLING_DEVICES_TABLE: "devices", PHONE_VERIFICATION_TABLE: "phone", TOURS_TABLE: "tours", DEVICE_SMS_OTP_REQUIRED: "true" }, shim = { exports: {} };
new Function("require", "module", "exports", "process", "Buffer", "URL", "console", `${source.join("\n")}\nmodule.exports.t={createDeviceChallenge,registerCallingDevice,listCallingDevices,previewSharedDevice,authenticatedCallingDevice};`)(
  id => id.startsWith("node:") ? require(id) : sdk, shim, shim.exports, { env }, Buffer, URL, { ...console, log() {}, error() {} });
const call = shim.exports.t, body = r => JSON.parse(r.body);
const user = n => ({ email: `m${n}@example.test`, userId: crypto.randomUUID() });
const own = (who, status = "active", alias = "DS-454-1234") => numbers.set(`${who.userId}|SYNC#NETWORK_ALIAS_ENTITLEMENT`, { status: { S: status }, alias: { S: alias } });
const headers = device => ({ headers: { "x-danzstak-device-id": device.deviceId, "x-danzstak-device-token": device.deviceToken } });
(async () => {
  const challenge = async who => body(await call.createDeviceChallenge(who));
  const register = async (who, extra, given) => { const c = given || await challenge(who); return call.registerCallingDevice({ body: JSON.stringify({ challengeId: c.challengeId, challenge: c.challenge, name: "Van phone", ...extra }) }, who); };
  const A = user(1), B = user(2);

  // Without a number of its own, an account gets nothing, whatever it sends.
  let r = await register(A, { method: "ds_number" });
  assert.equal(r.statusCode, 403); assert.equal(body(r).code, "DS_NUMBER_REQUIRED");
  own(B);
  r = await register(A, { method: "ds_number", dsNumber: "DS-454-1234", alias: "DS-454-1234" });
  assert.equal(r.statusCode, 403, "typing in someone else's DS number proves nothing");
  assert.equal((await register(B, {})).statusCode, 400, "without the DS number method a text code is still required");
  for (const [status, alias] of [["refunded", "DS-454-1234"], ["active", "DS-054-1234"], ["active", ""]]) { own(A, status, alias); assert.equal((await register(A, { method: "ds_number" })).statusCode, 403, `${status} "${alias}" must not register`); }
  assert.equal(devices.size && [...devices.values()].some(row => row.kind.S === "registered"), false, "nothing was registered");

  // With an active number: registered, and able to call.
  own(A, "active", "DS-222-3333");
  const c = await challenge(A);
  r = await register(A, { method: "ds_number" }, c);
  assert.equal(r.statusCode, 201, r.body);
  const a = body(r);
  assert.equal(a.otpVerified, false); assert.equal(a.dsNumberVerified, true);
  const row = devices.get(`${A.email}|${a.deviceId}`);
  assert.equal(row.dsNumber.S, "DS-222-3333"); assert.ok(!row.otpVerifiedAt && !row.verifiedPhoneHash, "it never passes for a text-code check");
  assert.ok(await call.authenticatedCallingDevice(headers(a), A), "the device can call");
  assert.equal(await call.authenticatedCallingDevice(headers(a), B), null, "not for another account");
  assert.equal(await call.authenticatedCallingDevice(headers({ ...a, deviceToken: "x".repeat(43) }), A), null, "not with another token");
  assert.equal((await register(A, { method: "ds_number" }, c)).statusCode, 409, "a registration can't be replayed");
  const list = body(await call.listCallingDevices(headers(a), A));
  assert.equal(list.currentDeviceRegistered, true); assert.equal(list.dsNumberCalls, true); assert.equal(list.devices.length, 1);
  r = await call.previewSharedDevice({ body: JSON.stringify({ source: { physicalDeviceId: a.physicalDeviceId, deviceId: a.deviceId, deviceToken: a.deviceToken } }) }, B);
  assert.equal(r.statusCode, 403, "a DS number covers its own account only, never other accounts on the device");

  // Refunded, replaced, or revoked: calls stop at once.
  own(A, "refunded", "DS-222-3333"); assert.equal(await call.authenticatedCallingDevice(headers(a), A), null, "a refunded number stops calls");
  own(A, "active", "DS-999-8888"); assert.equal(await call.authenticatedCallingDevice(headers(a), A), null, "so does a different number");
  own(A, "active", "DS-222-3333"); row.revokedAt = { S: "2026-12-22T20:00:00Z" }; assert.equal(await call.authenticatedCallingDevice(headers(a), A), null, "and a revoked device");

  // Text-code devices are untouched: no DS lookup, still required to carry the stamp.
  reads.length = 0;
  const token = crypto.randomBytes(32).toString("base64url"), id = crypto.randomUUID(), hash = crypto.createHash("sha256").update(token).digest("hex");
  const phone = { userEmail: { S: B.email }, deviceId: { S: id }, kind: { S: "registered" }, tokenHash: { S: hash }, otpVerifiedAt: { S: "2026-12-01T00:00:00Z" } };
  devices.set(`${B.email}|${id}`, phone);
  assert.ok(await call.authenticatedCallingDevice(headers({ deviceId: id, deviceToken: token }), B)); assert.equal(reads.length, 0, "no extra read for text-code devices");
  delete phone.otpVerifiedAt; assert.equal(await call.authenticatedCallingDevice(headers({ deviceId: id, deviceToken: token }), B), null, "a device with neither check is refused");

  // The permission reads exactly what the code asks for, and nothing else.
  own(A); await register(A, { method: "ds_number" });
  assert.equal(reads[0].ProjectionExpression, "#status, #alias"); assert.deepEqual(Object.values(reads[0].ExpressionAttributeNames), ["status", "alias"]);
  const policy = JSON.parse(fs.readFileSync("infrastructure/call-signaling/ds-number-policy.json", "utf8")).Statement;
  assert.equal(policy.length, 1); assert.equal(policy[0].Action, "dynamodb:GetItem");
  assert.deepEqual(policy[0].Condition["ForAllValues:StringEquals"]["dynamodb:Attributes"], ["userId", "tourId", "status", "alias"]);

  // Before the call service supports it, the page says so and offers nothing.
  delete env.TOURS_TABLE;
  assert.equal(body(await call.listCallingDevices({ headers: {} }, A)).dsNumberCalls, false);
  assert.equal((await register(A, { method: "ds_number" })).statusCode, 403);
  console.log("DS number calls passed: only the account's own active number registers a device; typed, refunded, replaced, replayed or shared numbers don't; text-code devices are unchanged.");
})().catch(error => { console.error(error); process.exit(1); });
