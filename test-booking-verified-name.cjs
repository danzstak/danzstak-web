"use strict";
// The From name, the footer and the EPK card on a booking email all name the act the verification check passed (the
// pitched EPK's own act name), with line breaks removed.
const assert = require("node:assert/strict");

(async () => {
  const { createTourManagerBilling } = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {}
  class PutItemCommand extends Command {}
  class QueryCommand extends Command {}
  class TransactWriteItemsCommand extends Command {}
  class UpdateItemCommand extends Command {}
  class DeleteItemCommand extends Command {}
  const commands = { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand, DeleteItemCommand };
  const records = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  const userId = "user_12345678";
  // A plain store: this test is about which name goes out, not about the send's conditions (test-tour-manager-email-credits).
  const set = (key, values, expression = "") => {
    const item = records.get(keyOf(key)) || { ...structuredClone(key) };
    for (const [, left, right] of String(expression).replace(/^SET\s+/, "").split(/\s+(?:ADD|REMOVE)\s+/)[0].matchAll(/([#\w]+) = (:\w+)/g)) item[left === "#status" ? "status" : left] = structuredClone(values[right]);
    records.set(keyOf(key), item);
  };
  const db = { async send(command) {
    const input = command.input;
    if (command instanceof GetItemCommand) return { Item: records.get(keyOf(input.Key)) };
    if (command instanceof QueryCommand) return { Items: [...records.values()].filter(item => item.userId.S === input.ExpressionAttributeValues[":userId"]?.S && item.tourId.S.startsWith(input.ExpressionAttributeValues[":prefix"]?.S || "\u0000")) };
    if (command instanceof PutItemCommand) { records.set(keyOf(input.Item), structuredClone(input.Item)); return {}; }
    if (command instanceof UpdateItemCommand) { set(input.Key, input.ExpressionAttributeValues, input.UpdateExpression); return {}; }
    if (command instanceof TransactWriteItemsCommand) {
      for (const item of input.TransactItems) {
        if (item.Put) records.set(keyOf(item.Put.Item), structuredClone(item.Put.Item));
        if (item.Update) set(item.Update.Key, item.Update.ExpressionAttributeValues, item.Update.UpdateExpression);
        if (item.Delete) records.delete(keyOf(item.Delete.Key));
      }
      return {};
    }
    throw new Error(`Unexpected command ${command.constructor.name}`);
  } };

  const verifiedAct = "Small Band", typedName = "Famous Headliner";
  const kit = name => ({ artistName: name, heroImage: "https://danzstak.com/media/small.jpg", shortBio: "Loud and on time.", musicLinks: [{ label: "Bandcamp", url: "https://small.bandcamp.com" }], videoLinks: [{ label: "Live", url: "https://www.youtube.com/watch?v=small" }], bookingEmail: "band@example.com" });
  const reset = epkName => {
    records.clear();
    records.set(`${userId}|TOUR_MANAGER#BOOKING_EMAIL_CREDITS`, { userId: { S: userId }, tourId: { S: "TOUR_MANAGER#BOOKING_EMAIL_CREDITS" }, credits: { N: "3" }, reservedCredits: { N: "0" } });
    records.set(`${userId}|TOUR_MANAGER#CONTACT_UNLOCK#venue-1`, { userId: { S: userId }, tourId: { S: "TOUR_MANAGER#CONTACT_UNLOCK#venue-1" }, venueKey: { S: "venue-1" }, status: { S: "active" } });
    // The workspace's own act name is free text: here the member typed someone else's.
    records.set(`${userId}|booking-workspace-v1`, { userId: { S: userId }, tourId: { S: "booking-workspace-v1" }, plan: { S: JSON.stringify({ artist: { name: typedName, epk: "https://danzstak.com/epk.html?id=smallband" }, venues: [{ venueKey: "venue-1", name: "Club Test", emails: ["bookings@example.com"] }] }) } });
    records.set(`${userId}|epk-workspace-v1`, { userId: { S: userId }, tourId: { S: "epk-workspace-v1" }, plan: { S: JSON.stringify(kit(epkName)) }, published: { BOOL: true } });
  };
  const mailed = [];
  const service = verifyArtist => createTourManagerBilling({ db, commands, authenticate: async () => userId, corsHeaders: origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {}, tableName: "Tours", env: {}, clock: () => Date.parse("2026-12-19T12:00:00.000Z"), validateOutreachEpkLink: async () => true, mailDomainProblem: async () => "", accountEmail: async () => "", verifyArtist,
    sendBookingEmail: async mail => { mailed.push(mail); return { messageId: `ses-${mailed.length}` }; }, sendBookingReply: async () => ({ messageId: "reply" }) });
  const call = (billing, path, body) => billing({ requestContext: { http: { method: "POST" } }, rawPath: path, headers: { origin: "https://danzstak.com" }, body: JSON.stringify(body) });
  async function pitch(billing, id) {
    const preflight = await call(billing, "/tour-manager/outreach/preflight", { venueKey: "venue-1", to: "bookings@example.com", outreachId: id });
    assert.equal(preflight.statusCode, 200, preflight.body);
    const message = `Please book us for the proposed date. Private EPK: https://danzstak.com/epk.html?outreach=x\n\n---\n${JSON.parse(preflight.body).footer}`;
    return call(billing, "/tour-manager/emails/send", { venueKey: "venue-1", to: "bookings@example.com", subject: "Booking request", message, template: "band", approval: require("./tests/approve.cjs")("bookings@example.com", "Booking request", message, Date.parse("2026-12-19T12:00:00.000Z")), artistApproved: true, idempotencyKey: id });
  }

  // The real gate says which act it verified.
  const gateSource = require("node:fs").readFileSync("infrastructure/auth-api/artist-verification.mjs", "utf8");
  assert.match(gateSource, /return \{ ok: true, status: "verified", verifiedAt: view\.verifiedAt, method: view\.method, checkedUrl: view\.checkedUrl, actName: name \}/, "a verified gate names the act it checked");
  const wiring = require("node:fs").readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(wiring, /verifyArtist: \(\{ userId, epkItem, purpose \}\) => artistVerificationService\(\)\.gate\(\{ userId, artistName: kitArtistName\(epkItem\), epkItem, purpose \}\)/, "the gate checks the pitched EPK's own act name");

  // A verified act pitches under its verified name, whatever the workspace says.
  reset(verifiedAct);
  const verified = ({ epkItem }) => ({ ok: true, status: "verified", actName: JSON.parse(epkItem.plan.S).artistName.replace(/\s+/g, " ").trim() });
  let sent = await pitch(service(verified), "verifiedpitch0001");
  assert.equal(sent.statusCode, 200, sent.body);
  assert.equal(mailed.at(-1).artistName, verifiedAct, "the From name, footer and EPK card name the verified act, not the typed name");
  assert.equal(mailed.at(-1).verified, true);
  assert.equal(records.get(`${userId}|TOUR_MANAGER#EMAIL_SEND#verifiedpitch0001`).artistName.S, verifiedAct, "replies in the thread keep the verified name");

  // Line breaks never reach the footer or the From name.
  reset("Small\r\nBand\tLive");
  sent = await pitch(service(({ epkItem }) => ({ ok: true, status: "verified", actName: JSON.parse(epkItem.plan.S).artistName })), "brokenname000001");
  assert.equal(sent.statusCode, 200, sent.body);
  assert.equal(mailed.at(-1).artistName, "Small Band Live");

  // A pass without a verified name sends nothing.
  reset(verifiedAct);
  const before = mailed.length;
  sent = await pitch(service(() => ({ ok: true })), "nonamepitch00001");
  assert.equal(sent.statusCode, 409); assert.match(JSON.parse(sent.body).error, /act name/);
  assert.equal(mailed.length, before, "nothing goes out without a verified name");

  console.log("Booking verified-name checks passed: pitches name the act the verification passed (never the workspace's typed name), keep it for the thread, strip line breaks, and send nothing without it.");
})().catch(error => { console.error(error); process.exit(1); });
