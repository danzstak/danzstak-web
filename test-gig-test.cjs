"use strict";
// One test pitch to the owner's own mailbox: nobody else can get it, once per id, and the answer finds its thread.
const assert = require("node:assert/strict"), fs = require("node:fs"), { createHash } = require("node:crypto");
(async () => {
  const { createGigTest, isGigTestInvoke } = await import("./infrastructure/auth-api/gig-test.mjs");
  assert.equal(isGigTestInvoke({ source: "danzstak.gigtest" }), true); assert.equal(isGigTestInvoke({ source: "danzstak.gigtest", rawPath: "/x" }), false); assert.equal(isGigTestInvoke({ source: "danzstak.gigtest", requestContext: {} }), false);
  class TransactWriteItemsCommand { constructor(input) { this.input = input; } } class UpdateItemCommand { constructor(input) { this.input = input; } }
  const rows = new Map(), mails = [], keyOf = one => `${one.userId.S}|${one.tourId.S}`; let fail = false;
  const db = { async send({ input }) {
    if (input.TransactItems) { if (input.TransactItems.some(({ Put }) => rows.has(keyOf(Put.Item)))) throw Object.assign(new Error("x"), { name: "TransactionCanceledException" }); for (const { Put } of input.TransactItems) rows.set(keyOf(Put.Item), Put.Item); return {}; }
    rows.get(keyOf(input.Key)).status = input.ExpressionAttributeValues[":status"]; return {};
  } };
  const token = () => "a".repeat(64), run = createGigTest({ db, commands: { TransactWriteItemsCommand, UpdateItemCommand }, tableName: "T", house: id => id === "own", emailOf: async () => "Own@Example.com", nameOf: async () => "Night Act", token, sendBookingEmail: async mail => { mails.push(mail); if (fail) throw new Error("no"); return { messageId: "m1" }; } });
  const ask = { userId: "own", id: "gigtest-first-one", subject: "TEST", message: "A test pitch, long enough.", to: "stranger@example.com" };
  for (const bad of [{ userId: "other" }, { id: "x" }, { subject: "" }, { message: "short" }]) assert.equal((await run({ ...ask, ...bad })).ok, false);
  assert.equal(mails.length, 0);
  assert.deepEqual(await run(ask), { ok: true }); assert.equal(mails[0].to, "own@example.com", "never an address from the call"); assert.equal(mails[0].artistName, "Night Act");
  assert.equal(rows.get("own|TOUR_MANAGER#EMAIL_SEND#gigtest-first-one").status.S, "sent");
  // The keys are made here exactly as the mail reader makes them: the first test (31 Dec 2026) wrote another one, and the owner's answer went nowhere.
  assert.match(fs.readFileSync("infrastructure/booking-inbound/index.mjs", "utf8"), /tokenKey = token => \(\{ userId: \{ S: TOKEN_OWNER \}, tourId: \{ S: hash\(`tour-manager-opt-out:\$\{token\}`\) \} \}\)/);
  assert.equal(rows.get(`TOUR_MANAGER#OPT_OUT_TOKEN|${createHash("sha256").update(`tour-manager-opt-out:${token()}`).digest("hex")}`).outreachId.S, "gigtest-first-one", "the answer finds this thread");
  const { pitchOf } = await import("./infrastructure/booking-inbound/thread.mjs"), read = async Key => rows.get(keyOf(Key)); assert.equal(await pitchOf({ read, ids: ["m1"], artistId: "own" }), "gigtest-first-one", "and so does Reply to the band's own address");
  assert.deepEqual(await run(ask), { ok: false, reason: "already_sent" }); assert.equal(mails.length, 1);
  rows.clear(); fail = true; assert.equal((await run({ ...ask, id: "gigtest-second-one" })).ok, false); assert.equal(rows.get("own|TOUR_MANAGER#EMAIL_SEND#gigtest-second-one").status.S, "failed");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"); assert.match(index, /isGigTestInvoke\(event\) \? await gigTest\(\)\(event\)/); assert.match(index, /createGigTest\(\{[^\n]*house: isHouseAccount, emailOf: accountForSub/);
  console.log("Gig test passed: own mailbox only, once, and the answer finds its thread.");
})().catch(error => { console.error(error); process.exit(1); });
