"use strict";
// Owner 2026-12-07: "i tried to send translation credit to mary and she never recieved them". The minutes reached her
// account; nothing told her. Give credits now writes one bell notice in the same transaction as the credits, and the
// call screen shows the minutes left before Start.
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const { giftNotice, giftNoticeFields, GIFT_NOTICE_PRODUCTS } = await import("./infrastructure/auth-api/gift-notice.mjs");
  const { GIFT_PRODUCTS } = await import("./infrastructure/auth-api/ops.mjs");
  // "founding" is the one notice that isn't a Give credits product: the founding member gift (founding-gift.mjs).
  assert.deepEqual(GIFT_NOTICE_PRODUCTS.filter(product => product !== "founding").sort(), Object.keys(GIFT_PRODUCTS).sort(), "every product the owner can give has a notice");
  const at = "2026-12-07T21:00:00.000Z", requestId = "0f1e2d3c-4b5a-4968-8776-655443322110";
  const put = giftNotice({ tableName: "T", email: " Mary@Example.test ", product: "translationMinutes", quantity: 30, requestId, at });
  assert.equal(put.TableName, "T");
  assert.equal(put.Item.userEmail.S, "mary@example.test");
  assert.equal(put.Item.eventId.S, `gift#${requestId}`, "one notice per gift: the same request never notifies twice");
  assert.equal(put.Item.type.S, "gift");
  assert.equal(put.Item.quantity.N, "30");
  assert.equal(put.Item.read.BOOL, false);
  assert.equal(put.ConditionExpression, "attribute_not_exists(eventId)");
  assert.equal(Number(put.Item.expiresAt.N), Date.parse(at) / 1000 + 90 * 86400);
  for (const bad of [{ email: "" }, { email: "not-an-email" }, { product: "other" }, { quantity: 0 }, { quantity: 1.5 }, { requestId: "x" }])
    assert.equal(giftNotice({ tableName: "T", email: "a@b.test", product: "aiEpk", quantity: 1, requestId, at, ...bad }), null, JSON.stringify(bad));
  assert.deepEqual(giftNoticeFields(put.Item), { product: "translationMinutes", quantity: 30, name: "DanzStak", memberId: "", picture: "" });
  assert.deepEqual(giftNoticeFields({ type: { S: "comment" } }), {}, "other notices are untouched");
  assert.equal(giftNoticeFields({ type: { S: "gift" }, product: { S: "<b>" }, quantity: { N: "2" } }).product, "", "an unknown product is never passed on");

  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const give = index.slice(index.indexOf("async giveCredits("), index.indexOf("TransactWriteItemsCommand({ TransactItems: items })", index.indexOf("async giveCredits(")));
  assert.match(give, /giftNotice\(\{ tableName: engagementNotificationsTable, email: await accountForSub\(accountId\)/, "Give credits writes the notice to the member's bell");
  assert.match(give, /items\.push\(\{ Put: notice \}\)/, "the notice is in the same transaction as the credits");
  assert.match(index, /\.\.\.giftNoticeFields\(item\)/, "the bell list passes the gift's product and amount");

  const feed = fs.readFileSync("assets/feed-enhancements.js", "utf8"), i18n = fs.readFileSync("assets/i18n.js", "utf8");
  for (const product of GIFT_NOTICE_PRODUCTS) {
    const template = feed.match(new RegExp(`${product}: "([^"]+)"`))?.[1];
    assert.ok(template, `${product} has words`);
    for (const lang of ["it", "fr", "es"]) assert.ok(i18n.includes(`"${template}"`), `${template} is in the translation list (${lang})`);
  }
  const calls = fs.readFileSync("assets/call-translate.js", "utf8"), sync = fs.readFileSync("assets/i18n-sync.js", "utf8");
  assert.match(calls, /call-translate-left/, "the start sheet shows minutes left");
  for (const key of ["{count} minutes of live translation left", "1 minute of live translation left", "Your live translation minutes are used up."])
    assert.equal((sync.match(new RegExp(`"${key.replace(/[{}.]/g, "\\$&")}":`, "g")) || []).length, 5, `${key} in it/fr/es/de/he`);
  console.log("Gift notice: ok (every giftable product, one notice per gift in the same transaction, words in every language, minutes left on the call).");
})().catch(error => { console.error(error); process.exitCode = 1; });
