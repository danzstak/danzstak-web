"use strict";
// Owner 2026-12-22: "when a purchase happens it should arrive in all those places": "email, sync, notifications".
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const m = await import("./infrastructure/auth-api/order-notices.mjs");
  const id = "22222222-2222-4222-8222-222222222222", at = "2026-12-22T19:00:00.000Z";
  const shipped = m.orderNotice({ tableName: "N", email: "Buyer@Example.test", type: "shop_shipped", id, title: "TEST", quantity: 1, at });
  assert.equal(shipped.Item.userEmail.S, "buyer@example.test");
  assert.equal(shipped.Item.eventId.S, `shop_shipped#${id}`);
  assert.equal(shipped.ConditionExpression, "attribute_not_exists(eventId)", "each step is told once");
  assert.deepEqual(m.orderNoticeFields(shipped.Item), { title: "TEST", quantity: 1, orderId: id, name: "DanzStak", memberId: "", picture: "" });
  const bought = m.orderNotice({ tableName: "N", email: "a@b.co", type: "purchase", id: "cs_test_abcdefgh1234", product: "dsNumber", at });
  assert.deepEqual(m.orderNoticeFields(bought.Item), { title: "", quantity: 1, product: "dsNumber", name: "DanzStak", memberId: "", picture: "" }, "Stripe's checkout id never reaches the browser");
  assert.equal(m.orderNotice({ tableName: "N", email: "nope", type: "shop_bought", id }), null);
  assert.equal(m.orderNotice({ tableName: "N", email: "a@b.co", type: "purchase", id, product: "unknown" }), null);
  assert.deepEqual(m.orderNoticeFields({ type: { S: "gift" } }), {}, "other notices are untouched");

  const products = Object.keys(m.PURCHASE_PAGES), english = {};
  for (const language of ["en", "it", "fr", "es", "de", "pt"]) {
    for (const type of ["shop_bought", "shop_sale", "shop_shipped", "shop_arrived"]) {
      const mail = m.orderEmail({ type, language, title: "Vinyl $& one", quantity: 2, test: true });
      assert.ok(mail.subject.includes("Vinyl $& one × 2") && !/[{}]/.test(mail.subject + mail.text), `${language} ${type}`);
      if (language === "en") english[type] = mail.text; else assert.notEqual(mail.text, english[type], `${language} ${type} is translated`);
    }
    for (const product of products) { const mail = m.orderEmail({ type: "purchase", language, product, quantity: 10 }); assert.ok(mail && !/undefined|[{}]/.test(mail.subject + mail.text), `${language} ${product}`); }
  }
  assert.match(m.orderEmail({ type: "shop_shipped", language: "en", title: "TEST" }).text, /https:\/\/danzstak\.com\/orders\.html/);
  assert.match(m.orderEmail({ type: "shop_bought", language: "en", title: "TEST", test: true }).text, /No real money was charged/);
  assert.doesNotMatch(m.orderEmail({ type: "shop_bought", language: "en", title: "TEST" }).text, /test\./, "a real payment never says it was a test");
  assert.equal(m.orderEmail({ type: "ticket_bought", language: "en", title: "Show" }), null, "tickets keep their own email with the QR codes");
  assert.equal(m.orderEmail({ type: "ticket_sold", language: "en", title: "Show" }), null, "a ticket sale is a notice, not an email per ticket");
  assert.equal(m.orderNoticeFields(m.orderNotice({ tableName: "N", email: "a@b.co", type: "ticket_sold", id, title: "Show", quantity: 3, ticketEventId: id, at }).Item).ticketEventId, id, "the promoter's notice knows its gig");
  assert.doesNotMatch(m.orderEmail({ type: "shop_bought", language: "en", title: "a\r\nBcc: x@y.z" }).subject, /[\r\n]/);

  // Wiring: the notice is written before the email, and a repeat stops there.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), tell = index.slice(index.indexOf("async function tellMember"), index.indexOf("const ticketOrders = createTicketOrders"));
  assert.ok(tell.indexOf("new PutItemCommand(notice)") < tell.indexOf("new SendEmailCommand"), "notice first, then email");
  assert.match(tell, /ConditionalCheckFailedException"\) return;/);
  assert.match(index, /notifyPurchase: purchase => tellMember/);
  assert.equal((index.match(/notifyMember: tellMember/g) || []).length, 2, "Bazaar orders and tickets");
  assert.equal((fs.readFileSync("infrastructure/auth-api/tour-manager-billing.mjs", "utf8").match(/await tellBuyer\(/g) || []).length, 5, "every DanzStak purchase");

  // The bell: every line in every language it has, and SYNC's chat too.
  const feed = fs.readFileSync("assets/feed-enhancements.js", "utf8"), i18n = fs.readFileSync("assets/i18n.js", "utf8");
  const keys = JSON.parse(i18n.match(/const orderNoticeKeys=(\[.*\]);/)[1]);
  const table = i18n.slice(i18n.indexOf("const orderNotices={"), i18n.indexOf("for(const [language,values] of Object.entries(orderNotices))"));
  for (const code of ["it", "fr", "es", "de", "pt"]) assert.equal(JSON.parse(table.match(new RegExp(`\\n  ${code}:(\\[.*\\])`))[1]).length, keys.length, code);
  for (const type of m.ORDER_NOTICE_TYPES) { const line = feed.match(new RegExp(`\\n  ${type}: "([^"]+)"`)); assert.ok(line && keys.includes(line[1]), type); assert.ok(fs.readFileSync("assets/notifications.js", "utf8").includes(`${type}: [`), `${type} badge`); }
  const sync = fs.readFileSync("assets/orders-sync.js", "utf8"), words = Function(`return ${sync.match(/const WORDS = (\{[\s\S]*?\n  \});/)[1]}`)();
  const used = [...sync.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map(match => match[1]);
  assert.ok(used.length > 12);
  for (const code of ["it", "fr", "es"]) for (const key of [...used, "Booking emails", "DS number", "AI newsletter", "Phone activation"]) assert.ok(words[code][key], `${code}: ${key}`);
  for (const page of ["messages.html", "sync/index.html"]) assert.match(fs.readFileSync(page, "utf8"), /assets\/orders-sync\.js\?v=\d+/);
  console.log("PASS each step of a purchase reaches email, SYNC and notifications");
})().catch(error => { console.error(error); process.exit(1); });
