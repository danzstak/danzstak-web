import { approved, hasLabel, labelOf } from "./ai-label.mjs";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { AI_EPK_FEE_CENTS, AI_EPK_PRICE_CENTS, AI_EPK_REDESIGNS_INCLUDED, AI_EPK_TOTAL_CENTS } from "./ai-epk.mjs";
import { epkGate, epkGateMessage, epkRecordKeyFor, followUpDate, followUpEligible } from "./booking-pipeline.mjs";
import { signalUpdate } from "./booking-venue-signals.mjs";
import { buyerFees } from "./fees.mjs";
import { applyOwnShowOp } from "./own-shows.mjs";
import { CARD_CHECKOUT_MINUTES } from "./card-credit.mjs";
import { SUPPRESSION_CLEAR_CONDITION, checkBookingContact, createMailDomainCheck, suppressionBlock, suppressionClearValues } from "./booking-contact-check.mjs";

export const TOUR_MANAGER_EMAIL_PRICE_ID = "price_1UcAtqDoNxcsrqZsAWuhsZb8";
export const TOUR_MANAGER_PRODUCT_ID = "prod_VdRn459Fo3WpXT";
// One booking email is $2.50 before the fee, $3.65 all-in (owner 2026-11-30: "3.65 for 1"; docs/tasks/12-buyer-paid-fees.md).
// Checkout names the amount itself on the catalog product, so the price does not depend on a price object in Stripe;
// TOUR_MANAGER_EMAIL_PRICE_ID stays only as the label kept on the session and its pending record.
export const TOUR_MANAGER_EMAIL_UNIT_CENTS = 250;
export const BOOKING_CONTACT_PRICE_ID = "price_1UcAtrDoNxcsrqZswNZlpiAw";
export const BOOKING_CONTACT_PRODUCT_ID = "prod_VdRnQb5LyOiite";
export const BOOKING_CONTACT_UNIT_CENTS = 75;
export const PHONE_NUMBER_PRICE_ID = ""; // carrier phone activation retired; checkout stays disabled
export const PHONE_NUMBER_PRODUCT_ID = "";
export const PHONE_NUMBER_UNIT_CENTS = 300;
export const TEST_TOUR_MANAGER_EMAIL_PRICE_ID = "price_1UY3WPDoNxcsrqZsBvGsCdRY";
export const TEST_TOUR_MANAGER_PRODUCT_ID = "prod_VZBtDXmAr9Qso0";
export const TEST_BOOKING_CONTACT_PRICE_ID = "price_1UY3VADoNxcsrqZs5VMSJ04J";
export const TEST_BOOKING_CONTACT_PRODUCT_ID = "prod_VZBs9swmu7Xenf";
export const TEST_PHONE_NUMBER_PRICE_ID = "price_1UY3WuDoNxcsrqZsvRAdWrKF";
export const TEST_PHONE_NUMBER_PRODUCT_ID = "prod_VZBuoQg7RrEZFZ";
export const SYNC_NETWORK_NUMBER_UNIT_CENTS = 300;
export const TEST_SYNC_NETWORK_NUMBER_PRICE_ID = "price_1UadinDoNxcsrqZsYdYyJxAB";
export const TEST_SYNC_NETWORK_NUMBER_PRODUCT_ID = "prod_VbrRRYRnBc56Qt";
// Live DANZSTAK catalog (acct_1UXmCbDoNxcsrqZs), created 2026-11-15. The live network-number product id isn't recorded here,
// so a live DS number checkout is matched on its live price id (unique to the account), amount, currency and quantity.
export const LIVE_SYNC_NETWORK_NUMBER_PRICE_ID = "price_1UcAtrDoNxcsrqZshxzN5BEz";
export const LIVE_AI_EPK_PRICE_ID = "price_1UcAtrDoNxcsrqZsBC7FoNy8";
export const LIVE_AI_EPK_REDESIGN_PRICE_ID = "price_1UcAtrDoNxcsrqZs48r658a1";
const LIVE_STRIPE_CATALOG = Object.freeze({
  tour: { priceId: TOUR_MANAGER_EMAIL_PRICE_ID, productId: TOUR_MANAGER_PRODUCT_ID },
  contact: { priceId: BOOKING_CONTACT_PRICE_ID, productId: BOOKING_CONTACT_PRODUCT_ID },
  phone: { priceId: PHONE_NUMBER_PRICE_ID, productId: PHONE_NUMBER_PRODUCT_ID }
});
const TEST_STRIPE_CATALOG = Object.freeze({
  tour: { priceId: TEST_TOUR_MANAGER_EMAIL_PRICE_ID, productId: TEST_TOUR_MANAGER_PRODUCT_ID },
  contact: { priceId: TEST_BOOKING_CONTACT_PRICE_ID, productId: TEST_BOOKING_CONTACT_PRODUCT_ID },
  phone: { priceId: TEST_PHONE_NUMBER_PRICE_ID, productId: TEST_PHONE_NUMBER_PRODUCT_ID }
});
const TEST_SYNC_NETWORK_CATALOG = Object.freeze({
  priceId: TEST_SYNC_NETWORK_NUMBER_PRICE_ID,
  productId: TEST_SYNC_NETWORK_NUMBER_PRODUCT_ID
});
const LIVE_SYNC_NETWORK_CATALOG = Object.freeze({ priceId: LIVE_SYNC_NETWORK_NUMBER_PRICE_ID, productId: "" });
function syncNetworkCatalog(livemode) { return livemode ? LIVE_SYNC_NETWORK_CATALOG : TEST_SYNC_NETWORK_CATALOG; }
// Stripe Managed Payments is on for the DANZSTAK account: every product in a Checkout session needs a tax code,
// or Stripe refuses the session (AI-1, 2026-11-23). Inline lines use the same code as the catalog products.
export const STRIPE_SERVICE_TAX_CODE = "txcd_10000000";
export const PAYMENTS_UNAVAILABLE_MESSAGE = "Payments aren't working right now. Nothing was charged. Try again later.";
function stripeCatalog(livemode) { return livemode ? LIVE_STRIPE_CATALOG : TEST_STRIPE_CATALOG; }
// Owner policy 2026-11-15: a refund returns the price minus Stripe's processing fee; the buyer pays the fee.
export const REFUND_NOTICE_TEXT = "Refunds return the price minus Stripe's processing fee.";
// Stripe rejects custom_text on this account (Managed Payments), so the notice is shown on DanzStak before checkout instead.
const REFUND_NOTICE = Object.freeze({});
export const FEE_DEDUCTED_REFUND_POLICY = "fee_deducted";
const PRODUCT = "tour_manager_booking_email";
const CONTACT_PRODUCT = "booking_contact_unlock";
const PHONE_PRODUCT = "danzstak_phone_activation";
const SYNC_NETWORK_PRODUCT = "danzstak_sync_network_alias";
// AI EPK builder (task 08): $5 + the buyer-paid fee line, Stripe Test Mode only until the owner approves live.
const AI_EPK_PRODUCT = "danzstak_ai_epk";
const AI_EPK_CREDITS_KEY = "AI_EPK#CREDITS";
const CREDIT_KEY = "TOUR_MANAGER#BOOKING_EMAIL_CREDITS";
const PROFESSIONAL_KEY = "TOUR_MANAGER#PROFESSIONAL_ENTITLEMENT";
const PHONE_ENTITLEMENT_KEY = "PHONE#ACTIVATION_ENTITLEMENT";
const SYNC_NETWORK_ENTITLEMENT_KEY = "SYNC#NETWORK_ALIAS_ENTITLEMENT";
const SYNC_NETWORK_ALIAS_OWNER = "SYNC#NETWORK_ALIAS";
const BOOKING_WORKSPACE_KEY = "booking-workspace-v1";
const EVENT_OWNER = "STRIPE#TOUR_MANAGER_EVENTS";
const SUPPRESSION_OWNER = "TOUR_MANAGER#GLOBAL_SUPPRESSION";
const OPT_OUT_TOKEN_OWNER = "TOUR_MANAGER#OPT_OUT_TOKEN";
const PROVIDER_MESSAGE_OWNER = "TOUR_MANAGER#PROVIDER_MESSAGE";
const PROVIDER_EVENT_OWNER = "TOUR_MANAGER#PROVIDER_EVENT";
const DANZSTAK_POSTAL_ADDRESS = "DanzStak LLC, 2063 Main St. #237, Oakley, CA 94561, USA";
const MAX_CREDITS_PER_CHECKOUT = 500;
export const MAX_NEW_PITCHES_PER_24_HOURS = 20;
export const BOOKING_CONTACT_COOLDOWN_SECONDS = 30 * 24 * 60 * 60;
const WEBHOOK_TYPES = new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired", "charge.refunded", "charge.dispute.created"]);
export const MEMBER_REFUND_POLICY = "member_request";
// The Stripe account sends every payment to all its webhooks. Bazaar and ticket orders are settled by the marketplace webhook,
// so here they are answered 200 (Stripe retries anything else and can switch the webhook off). The names are the ones that
// shop-orders.mjs and ticket-orders.mjs save; a ticket's charge carries its event instead of a kind.
const ORDER_ID = /^[a-f0-9-]{36}$/i;
function marketplaceOrder(metadata) {
  if (!metadata || metadata.product || !ORDER_ID.test(metadata.danzstak_order || "")) return false;
  return metadata.danzstak_kind ? ["event_tickets", "shop_order"].includes(metadata.danzstak_kind) : ORDER_ID.test(metadata.danzstak_event || "");
}
const securityHeaders = { "content-type": "application/json", "cache-control": "no-store", "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer" };

function response(statusCode, data, headers = {}) { return { statusCode, headers: { ...securityHeaders, ...headers }, body: JSON.stringify(data) }; }
function rawBody(event) { if (typeof event?.body !== "string") return ""; return event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body; }
function parseBody(event) { try { return JSON.parse(rawBody(event) || "{}"); } catch { return null; } }
function validUserId(value) { return typeof value === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(value); }
function aiNewsCreditsKey(userId) { return { userId: { S: userId }, tourId: { S: "AI_NEWS#CREDITS" } }; }
function aiProfileCreditsKey(userId) { return { userId: { S: userId }, tourId: { S: "AI_PROFILE#CREDITS" } }; }
function aiEpkCreditsKey(userId) { return { userId: { S: userId }, tourId: { S: AI_EPK_CREDITS_KEY } }; }
// Task 12: every checkout carries a separate "DanzStak fee" line (6% + $1 under $30) so the receipt shows it.
export const FEE_LINE_NAME = "DanzStak fee";
function feeLineForm(index, subtotalCents) {
  const fee = buyerFees(subtotalCents);
  return fee ? { [`line_items[${index}][price_data][currency]`]: "usd", [`line_items[${index}][price_data][unit_amount]`]: String(fee), [`line_items[${index}][price_data][product_data][name]`]: FEE_LINE_NAME, [`line_items[${index}][price_data][product_data][tax_code]`]: STRIPE_SERVICE_TAX_CODE, [`line_items[${index}][quantity]`]: "1" } : {};
}
function priced(subtotalCents) { const feeCents = buyerFees(subtotalCents); return { feeCents, totalCents: subtotalCents + feeCents }; }
// A paid session must hold exactly the product line plus the fee line, and amount_total must equal price + fee.
// priceId names the line by its Stripe price; { productId } names it by its product at exactly unitCents (a line whose
// amount DanzStak set at checkout).
function paidLines(session, priceId, unitCents) {
  const lines = session?.line_items?.data;
  if (!Array.isArray(lines)) return null;
  const isLine = typeof priceId === "string" ? item => item?.price?.id === priceId : item => item?.price?.product === priceId.productId && Number(item?.price?.unit_amount) === unitCents && item?.description !== FEE_LINE_NAME;
  const line = lines.find(isLine), quantity = Number(line?.quantity);
  if (!line || !Number.isInteger(quantity) || quantity < 1) return null;
  const subtotalCents = quantity * unitCents, feeCents = buyerFees(subtotalCents), fee = lines.find(item => item !== line);
  if (lines.length !== (feeCents ? 2 : 1)) return null;
  if (feeCents && !(fee?.description === FEE_LINE_NAME && Number(fee.quantity) === 1 && fee.price?.currency === "usd" && Number(fee.price?.unit_amount) === feeCents && Number(fee.amount_total) === feeCents)) return null;
  return Number(session.amount_total) === subtotalCents + feeCents ? { line, quantity, subtotalCents, feeCents } : null;
}
// Stripe sells these products and may add VAT or sales tax on top, by the buyer's country (22 Dec 2026: $3.65 was $4.34 in
// Germany). The price checks compare DanzStak's own prices, so the added tax is taken off once Stripe's own figures prove
// it: every line's total is its price, less its discount, plus its tax, and the lines' tax is the checkout's tax. The card
// total stays in cashTotal. Returns null when the figures don't add up. Tax already inside a price changes nothing.
function withoutAddedTax(session) {
  const tax = Number(session?.total_details?.amount_tax || 0);
  if (!tax) return session;
  const cents = value => Number.isInteger(value) && value >= 0, lines = session.line_items?.data, discount = Number(session.total_details.amount_discount || 0);
  if (!cents(tax) || !cents(session.amount_total) || !cents(session.amount_subtotal) || !Array.isArray(lines)) return null;
  const added = session.amount_total - (session.amount_subtotal - discount);
  if (added === 0) return session;
  const sums = lines.every(line => cents(line?.amount_total) && cents(line.amount_tax) && line.amount_total === line.amount_subtotal - Number(line.amount_discount || 0) + line.amount_tax);
  if (added !== tax || !sums || lines.reduce((sum, line) => sum + line.amount_tax, 0) !== tax) return null;
  return { ...session, amount_total: session.amount_total - tax, cashTotal: session.amount_total, taxCents: tax, line_items: { ...session.line_items, data: lines.map(line => ({ ...line, amount_total: line.amount_total - line.amount_tax })) } };
}
function checkoutKey(userId, sessionId) { return { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#CHECKOUT#${sessionId}` } }; }
function creditKey(userId) { return { userId: { S: userId }, tourId: { S: CREDIT_KEY } }; }
function professionalKey(userId) { return { userId: { S: userId }, tourId: { S: PROFESSIONAL_KEY } }; }
function phoneEntitlementKey(userId) { return { userId: { S: userId }, tourId: { S: PHONE_ENTITLEMENT_KEY } }; }
function syncNetworkEntitlementKey(userId) { return { userId: { S: userId }, tourId: { S: SYNC_NETWORK_ENTITLEMENT_KEY } }; }
function syncNetworkAliasKey(alias) { return { userId: { S: SYNC_NETWORK_ALIAS_OWNER }, tourId: { S: alias } }; }
function eventKey(eventId) { return { userId: { S: EVENT_OWNER }, tourId: { S: eventId } }; }
function ledgerKey(userId, at, id) { return { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#LEDGER#${at}#${id}` } }; }
function sendKey(userId, id) { return { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${id}` } }; }
function outreachHourKey(userId, at) { const hour = Math.floor(at / 3600000); return { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#OUTREACH_HOUR#${String(hour).padStart(12, "0")}` } }; }
function normalizedRecipientHash(value) { return createHash("sha256").update(String(value || "").trim().toLowerCase()).digest("hex"); }
function recipientCooldownKey(userId, recipient) { return { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#RECIPIENT_COOLDOWN#${normalizedRecipientHash(recipient)}` } }; }
function suppressionKey(recipient) { return { userId: { S: SUPPRESSION_OWNER }, tourId: { S: normalizedRecipientHash(recipient) } }; }
function providerMessageKey(messageId) { return { userId: { S: PROVIDER_MESSAGE_OWNER }, tourId: { S: createHash("sha256").update(String(messageId || "")).digest("hex") } }; }
function providerEventKey(eventId) { return { userId: { S: PROVIDER_EVENT_OWNER }, tourId: { S: createHash("sha256").update(String(eventId || "")).digest("hex") } }; }
function optOutTokenHash(token) { return createHash("sha256").update(`tour-manager-opt-out:${String(token || "")}`).digest("hex"); }
function optOutTokenKey(token) { return { userId: { S: OPT_OUT_TOKEN_OWNER }, tourId: { S: optOutTokenHash(token) } }; }
function optOutFooter(token) { return `${DANZSTAK_POSTAL_ADDRESS}\nReply or offer dates securely: https://danzstak.com/booking-reply.html#token=${token}\nDon't want booking pitches through DanzStak? Opt out: https://danzstak.com/booking-opt-out.html#token=${token}`; }
function outreachWindow(items, at) {
  const currentHour = Math.floor(at / 3600000), oldestHour = currentHour - 23;
  let previousHourCount = 0, currentHourCount = 0;
  for (const item of items || []) {
    const bucket = Number(String(item.tourId?.S || "").slice("TOUR_MANAGER#OUTREACH_HOUR#".length)), count = Number(item.sendCount?.N || 0);
    if (!Number.isInteger(bucket) || bucket < oldestHour || bucket > currentHour || !Number.isFinite(count) || count < 0) continue;
    if (bucket === currentHour) currentHourCount += count; else previousHourCount += count;
  }
  return { previousHourCount, currentHourCount, total: previousHourCount + currentHourCount };
}
function contactUnlockKey(userId, venueKey) { return { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#CONTACT_UNLOCK#${venueKey}` } }; }
// Owner 2026-12-23: several venue contacts in one order ("The fee is per order"): each $0.75, the DanzStak fee once.
export const MAX_CONTACTS_PER_CHECKOUT = 20;
function validVenueKey(value) { return typeof value === "string" && /^[a-f0-9]{20}$/.test(value); }
function validSyncNetworkAlias(value) { return typeof value === "string" && /^DS-[1-9][0-9]{2}-[0-9]{4}$/.test(value); }

export function generateSyncNetworkAlias(bytes = randomBytes(4)) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 4) throw new TypeError("Four random bytes are required");
  const value = 1_000_000 + (bytes.readUInt32BE(0) % 9_000_000);
  const digits = String(value);
  return `DS-${digits.slice(0, 3)}-${digits.slice(3)}`;
}

export function verifyStripeSignature(payload, header, secret, currentTime = Date.now(), toleranceSeconds = 300) {
  if (typeof payload !== "string" || !payload || typeof header !== "string" || !secret?.startsWith("whsec_")) return false;
  const values = header.split(",").map(value => value.trim()), timestamp = values.find(value => value.startsWith("t="))?.slice(2), signatures = values.filter(value => value.startsWith("v1=")).map(value => value.slice(3));
  if (!/^\d{10,}$/.test(timestamp || "") || !signatures.length) return false;
  const age = Math.abs(Math.floor(currentTime / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > toleranceSeconds) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest();
  return signatures.some(signature => { if (!/^[a-f0-9]{64}$/i.test(signature)) return false; const candidate = Buffer.from(signature, "hex"); return candidate.length === expected.length && timingSafeEqual(candidate, expected); });
}

export function createTourManagerBilling({ db, commands, authenticate, corsHeaders, tableName, sendBookingEmail, sendBookingReply, validateOutreachEpkLink, verifyArtist = null, accountEmail = async () => "", notifyBookingReply = async () => {}, notifyPurchase = async () => {}, onCreditsBought = async () => {}, env = process.env, fetcher = fetch, clock = Date.now, aliasGenerator = generateSyncNetworkAlias, mailDomainProblem = createMailDomainCheck({ clock }), aiEpkReady = async () => ({ ok: false, error: "AI builder coming soon" }), cardCredit = null, aiLog = null }) {
  const { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand } = commands;
  // Spec 47 part 2: the EPK a pitch carries is the one its venue link names (EPK#OUTREACH#<outreachId>, written by the
  // Auth API when the link is made); gates, verification and holds are checked on that EPK, never only the first one.
  async function pitchEpkRecord(userId, outreachId) {
    const link = outreachId ? (await db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: `EPK#OUTREACH#${outreachId}` } }, ConsistentRead: true }))).Item : null;
    return db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: epkRecordKeyFor(link?.epkId?.S) } }, ConsistentRead: true }));
  }
  const testMode = () => /^(?:sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || "");
  const liveKey = () => /^(?:sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || "");
  const paymentsAllowed = () => Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET) && (testMode() || (env.TOUR_MANAGER_LIVE_PAYMENTS === "true" && liveKey()));
  const expectedStripeAccountId = () => String(env.STRIPE_EXPECTED_ACCOUNT_ID || "").trim();
  // STRIPE-LIVE (owner 14 Dec: live on 21 Dec): test mode keeps its own switch; on a live key the DS number sells only
  // when live payments are on (TOUR_MANAGER_LIVE_PAYMENTS=true), like every other DanzStak product.
  const syncNetworkPaymentsAllowed = () => (testMode() ? env.SYNC_NETWORK_NUMBER_TEST_CHECKOUT_ENABLED === "true" : liveKey()) && paymentsAllowed() && env.STRIPE_SYNC_NETWORK_WEBHOOK_SECRET?.startsWith("whsec_") && /^acct_[a-zA-Z0-9]+$/.test(expectedStripeAccountId());
  // A Checkout session id must match the key that made it: cs_test_ on a test key, cs_live_ on a live key.
  const sessionIdForKey = id => (testMode() ? /^cs_test_[a-zA-Z0-9]+$/ : /^cs_live_[a-zA-Z0-9]+$/).test(id || "");
  const nowIso = () => new Date(clock()).toISOString();
  const browserHeaders = event => corsHeaders(event.headers?.origin || event.headers?.Origin);
  let verifiedStripeAccountId = "";

  // Shared venue freshness (task 07): best effort, never blocks the event that caused it.
  async function venueSignal(venueKey, kind, at) {
    const update = signalUpdate(tableName, venueKey, kind, at);
    if (!update) return;
    try { await db.send(new UpdateItemCommand(update)); }
    catch (error) { if (error.name !== "ConditionalCheckFailedException") console.error("Venue signal not recorded:", error.name); }
  }

  async function providerEvents(event) {
    const records = Array.isArray(event?.Records) ? event.Records : [];
    if (!records.length || records.some(record => record?.EventSource !== "aws:sns" || typeof record?.Sns?.Message !== "string")) return null;
    let processed = 0, ignored = 0, duplicates = 0;
    for (const record of records) {
      let notification;
      try { notification = JSON.parse(record.Sns.Message); } catch { ignored += 1; continue; }
      const type = String(notification?.eventType || notification?.notificationType || "").toLowerCase();
      const messageId = String(notification?.mail?.messageId || "").trim();
      if (!/^[a-zA-Z0-9._-]{8,200}$/.test(messageId) || !["delivery", "bounce", "complaint"].includes(type)) { ignored += 1; continue; }
      const mapping = await db.send(new GetItemCommand({ TableName: tableName, Key: providerMessageKey(messageId), ConsistentRead: true })), tags = notification?.mail?.tags || {}, item = mapping.Item || { artistId: { S: String(tags.DanzStakArtistId?.[0] || "") }, sendId: { S: String(tags.DanzStakSendId?.[0] || "") }, recipientHash: { S: String(tags.DanzStakRecipientHash?.[0] || "") } };
      if (!validUserId(item?.artistId?.S) || !/^[a-zA-Z0-9_-]{16,100}$/.test(item?.sendId?.S || "") || !/^[a-f0-9]{64}$/.test(item?.recipientHash?.S || "")) { ignored += 1; continue; }
      if (type === "bounce" && String(notification?.bounce?.bounceType || "").toLowerCase() !== "permanent") { ignored += 1; continue; }
      const eventId = String(record.Sns.MessageId || `${type}:${messageId}:${notification?.mail?.timestamp || ""}`), at = nowIso(), status = type === "delivery" ? "delivered" : type === "bounce" ? "bounced" : "complained";
      const userKey = sendKey(item.artistId.S, item.sendId.S), suppressionItemKey = { userId: { S: SUPPRESSION_OWNER }, tourId: { S: item.recipientHash.S } };
      const [sendResult, existingSuppression] = await Promise.all([
        type !== "complaint" ? db.send(new GetItemCommand({ TableName: tableName, Key: userKey, ConsistentRead: true })) : Promise.resolve({}),
        type !== "delivery" ? db.send(new GetItemCommand({ TableName: tableName, Key: suppressionItemKey, ConsistentRead: true })) : Promise.resolve({})
      ]);
      const build = withRestore => {
        const transaction = [
          { Put: { TableName: tableName, Item: { ...providerEventKey(eventId), eventType: { S: type }, providerMessageHash: { S: providerMessageKey(messageId).tourId.S }, processedAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } },
          { Update: { TableName: tableName, Key: userKey, UpdateExpression: "SET #status = :status, providerEventAt = :at", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": { S: status }, ":at": { S: at } } } }
        ];
        // A bounce never downgrades an opt-out or complaint: those never expire, a bounce blocks for 12 months.
        const existingReason = existingSuppression.Item?.reason?.S || "";
        if (type === "complaint" || (type === "bounce" && (!existingReason || existingReason === "permanent_bounce"))) transaction.push({ Put: { TableName: tableName, Item: { ...suppressionItemKey, reason: { S: type === "bounce" ? "permanent_bounce" : "provider_complaint" }, source: { S: "ses_event" }, optedOutAt: { S: at } } } });
        // Credits are never spent on bounces (task 07): a hard bounce reported after the send gives the credit back, once.
        if (withRestore) {
          const settled = withRestore === "settled", update = transaction[1].Update;
          update.UpdateExpression += ", bounceCreditRestoredAt = :at";
          update.ConditionExpression = "attribute_not_exists(bounceCreditRestoredAt) AND #status = :priorStatus";
          update.ExpressionAttributeValues[":priorStatus"] = { S: sendResult.Item.status.S };
          transaction.push(
            { Update: { TableName: tableName, Key: creditKey(item.artistId.S), UpdateExpression: settled ? "ADD credits :one, sentEmails :minusOne SET updatedAt = :at" : "ADD credits :one, reservedCredits :minusOne SET updatedAt = :at", ConditionExpression: settled ? "sentEmails >= :one" : "reservedCredits >= :one", ExpressionAttributeValues: { ":one": { N: "1" }, ":minusOne": { N: "-1" }, ":at": { S: at } } } },
            { Put: { TableName: tableName, Item: { ...ledgerKey(item.artistId.S, at, `${item.sendId.S}-bounce`), entryType: { S: "email_bounced_restored" }, delta: { N: "1" }, status: { S: "restored" }, description: { S: `Credit restored: ${String(sendResult.Item.venueName?.S || "venue").slice(0, 160)} address bounced` }, createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } }
          );
        }
        return transaction;
      };
      const priorStatus = sendResult.Item?.status?.S || "";
      const restore = type === "bounce" && !sendResult.Item?.bounceCreditRestoredAt?.S ? (["sent", "delivered"].includes(priorStatus) ? "settled" : priorStatus === "provider_accepted" ? "reserved" : "") : "";
      const signal = () => venueSignal(sendResult.Item?.venueKey?.S || "", type === "delivery" ? "delivered" : "bounce", at);
      try { await db.send(new TransactWriteItemsCommand({ TransactItems: build(restore) })); processed += 1; await signal(); }
      catch (error) {
        const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: providerEventKey(eventId), ConsistentRead: true }));
        if (duplicate.Item) { duplicates += 1; continue; }
        if (!restore) throw error;
        // Another bounce event already restored this credit: record the event without a second restore.
        const latest = await db.send(new GetItemCommand({ TableName: tableName, Key: userKey, ConsistentRead: true }));
        if (!latest.Item?.bounceCreditRestoredAt?.S) throw error;
        await db.send(new TransactWriteItemsCommand({ TransactItems: build("") })); processed += 1; await signal();
      }
    }
    return { processed, ignored, duplicates };
  }

  async function stripe(path, options = {}) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000);
    try {
      const result = await fetcher(`https://api.stripe.com/v1${path}`, { ...options, signal: controller.signal, headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...(options.headers || {}) } });
      const data = await result.json().catch(() => ({}));
      if (!result.ok) {
        // Stripe's own reason (type, code, param) goes to the logs; never the key, the request or the message text.
        const reason = data?.error || {};
        console.error("Stripe request refused", { path: String(path).split("?")[0].replace(/\/(?:cs|pi|re|ch)_[A-Za-z0-9_]+/g, "/:id"), status: result.status, type: String(reason.type || "").slice(0, 60), code: String(reason.code || "").slice(0, 60), param: String(reason.param || "").slice(0, 80) });
        const error = new Error("Stripe request failed"); error.statusCode = result.status; error.stripeFailure = true; throw error;
      }
      return data;
    } finally { clearTimeout(timer); }
  }

  async function stripeAccountMatches() {
    const expected = expectedStripeAccountId();
    if (!/^acct_[a-zA-Z0-9]+$/.test(expected) || !paymentsAllowed()) return false;
    if (verifiedStripeAccountId === expected) return true;
    try {
      const account = await stripe("/account");
      if (account?.id !== expected) return false;
      verifiedStripeAccountId = expected;
      return true;
    } catch {
      return false;
    }
  }

  // DanzStak credit from a card (card-credit.mjs): up to the whole total of DanzStak's own product comes off through a
  // one-time Stripe coupon made for this checkout, so even a purchase the credit pays in full still unlocks only from
  // Stripe's signed checkout.session.completed. If Stripe never gets the checkout, the hold goes straight back.
  async function applyCardCredit(userId, totalCents, form) {
    const cents = cardCredit ? await cardCredit.hold(userId, totalCents) : 0;
    if (!cents) return { cents: 0, couponId: "", headers: {} };
    try {
      const coupon = await stripe("/coupons", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "idempotency-key": `card-credit-${userId}-${randomUUID()}` }, body: new URLSearchParams({ amount_off: String(cents), currency: "usd", duration: "once", max_redemptions: "1", name: "DanzStak credit", "metadata[userId]": userId }).toString() });
      if (!/^[A-Za-z0-9_-]{4,80}$/.test(coupon?.id || "")) throw new Error("Stripe returned an invalid coupon");
      form.set("discounts[0][coupon]", coupon.id);
      form.set("expires_at", String(Math.floor(clock() / 1000) + CARD_CHECKOUT_MINUTES * 60));
      // A checkout the credit pays in full is a $0 "no-cost order", which needs API version 2023-08-16 or later.
      return { cents, couponId: coupon.id, headers: cents >= totalCents ? { "stripe-version": "2024-06-20" } : {} };
    } catch (error) { await cardCredit.unhold(userId, cents).catch(() => {}); throw error; }
  }
  async function createSession(userId, credit, idempotencyKey, form) {
    try { return await stripe("/checkout/sessions", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "idempotency-key": idempotencyKey, ...credit.headers }, body: form.toString() }); }
    catch (error) { if (credit.cents) await cardCredit.unhold(userId, credit.cents).catch(() => {}); throw error; }
  }
  const creditFields = credit => credit.cents ? { creditCents: { N: String(credit.cents) }, creditCoupon: { S: credit.couponId } } : {};
  const creditReply = (credit, totalCents) => credit.cents ? { creditCents: credit.cents, payCents: Math.max(0, totalCents - credit.cents) } : {};

  // A checkout paid partly or wholly with card credit shows the coupon as a discount. The checks below compare the prices
  // before any discount, so the discount is added back once it is proven to be exactly the credit this checkout held.
  // Returns null for a discount DanzStak didn't make.
  async function withCardCredit(paid) {
    const session = withoutAddedTax(paid);
    if (!session) return null;
    const discount = Number(session?.total_details?.amount_discount || 0);
    if (!discount) return session;
    const userId = session?.client_reference_id;
    if (!validUserId(userId) || !/^cs_(?:test|live)_[a-zA-Z0-9]+$/.test(session?.id || "")) return null;
    const pending = (await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, session.id), ConsistentRead: true }))).Item;
    const coupons = (Array.isArray(session.discounts) ? session.discounts : []).map(item => typeof item?.coupon === "string" ? item.coupon : item?.coupon?.id);
    if (!(Number(pending?.creditCents?.N) === discount) || (coupons.length && !(coupons.length === 1 && coupons[0] === pending?.creditCoupon?.S))) return null;
    const data = Array.isArray(session.line_items?.data) ? session.line_items.data.map(line => ({ ...line, amount_total: Number(line?.amount_total) + Number(line?.amount_discount || 0) })) : session.line_items?.data;
    const free = Number(session.amount_total) === 0 && session.payment_status === "no_payment_required";
    return { ...session, amount_total: Number(session.amount_total) + discount, cashTotal: Number(session.cashTotal ?? session.amount_total), creditCents: discount, paidWithCreditOnly: free, payment_status: free ? "paid" : session.payment_status, line_items: { ...session.line_items, data } };
  }

  async function checkout(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    if (!paymentsAllowed()) return response(503, { error: "Tour Manager payments are not configured for testing." }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const body = parseBody(event), quantity = Number(body?.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CREDITS_PER_CHECKOUT) return response(400, { error: `Choose 1 to ${MAX_CREDITS_PER_CHECKOUT} booking emails.` }, headers);
    const catalog = stripeCatalog(!testMode()), requestId = randomUUID(), form = new URLSearchParams({ mode: "payment", ...REFUND_NOTICE, "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(TOUR_MANAGER_EMAIL_UNIT_CENTS), "line_items[0][price_data][product]": catalog.tour.productId, "line_items[0][quantity]": String(quantity), ...feeLineForm(1, quantity * TOUR_MANAGER_EMAIL_UNIT_CENTS), client_reference_id: userId, "metadata[product]": PRODUCT, "metadata[userId]": userId, "metadata[priceId]": catalog.tour.priceId, "metadata[quantity]": String(quantity), success_url: "https://danzstak.com/booking-selections.html?credits=success", cancel_url: "https://danzstak.com/booking-selections.html?credits=cancelled" });
    const total = priced(quantity * TOUR_MANAGER_EMAIL_UNIT_CENTS).totalCents, credit = await applyCardCredit(userId, total, form);
    const session = await createSession(userId, credit, `tour-manager-${userId}-${requestId}`, form);
    if (!/^cs_(?:test|live)_[a-zA-Z0-9]+$/.test(session.id || "") || !session.url?.startsWith("https://checkout.stripe.com/")) throw new Error("Stripe returned an invalid Checkout session");
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...checkoutKey(userId, session.id), sessionId: { S: session.id }, status: { S: "pending" }, quantity: { N: String(quantity) }, priceId: { S: catalog.tour.priceId }, environment: { S: testMode() ? "test" : "live" }, createdAt: { S: nowIso() }, ...creditFields(credit) }, ConditionExpression: "attribute_not_exists(userId)" }));
    return response(200, { checkoutUrl: session.url, quantity, unitAmountCents: TOUR_MANAGER_EMAIL_UNIT_CENTS, ...priced(quantity * TOUR_MANAGER_EMAIL_UNIT_CENTS), ...creditReply(credit, total), currency: "usd", testMode: testMode() }, headers);
  }

  async function activeUnlocks(userId, venueKeys) {
    const items = await Promise.all(venueKeys.map(key => db.send(new GetItemCommand({ TableName: tableName, Key: contactUnlockKey(userId, key), ConsistentRead: true }))));
    return new Set(venueKeys.filter((key, index) => items[index].Item?.status?.S === "active"));
  }

  async function contactCheckout(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    if (!paymentsAllowed()) return response(503, { error: "Booking contact payments are not configured for testing." }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    // One venue ({ venueKey }) or a group ({ venueKeys }): a contact the artist already has is never charged again.
    const body = parseBody(event), group = Array.isArray(body?.venueKeys);
    const asked = [...new Set((group ? body.venueKeys : [body?.venueKey]).map(key => String(key || "").trim()))];
    if (!asked.length || !asked.every(validVenueKey)) return response(400, { error: "Choose a saved venue contact." }, headers);
    if (asked.length > MAX_CONTACTS_PER_CHECKOUT) return response(400, { error: `Choose up to ${MAX_CONTACTS_PER_CHECKOUT} venue contacts in one order.` }, headers);
    const owned = await activeUnlocks(userId, asked), venueKeys = asked.filter(key => !owned.has(key)), venueKey = venueKeys[0] || asked[0];
    if (!venueKeys.length) return response(200, { unlocked: true, venueKey, ...(group ? { venueKeys: asked } : {}) }, headers);
    const workspace = await db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY } }, ConsistentRead: true }));
    let plan = {}; try { plan = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { plan = {}; }
    const venues = venueKeys.map(key => (plan.venues || []).find(item => item?.venueKey === key));
    if (venues.some(venue => !venue || !(venue.emails || []).length && !(venue.phones || []).length)) return response(409, { error: venueKeys.length === 1 ? "Save this venue and its public booking contact before unlocking it." : "Save these venues and their public booking contacts before unlocking them." }, headers);
    const quantity = venueKeys.length, subtotal = quantity * BOOKING_CONTACT_UNIT_CENTS;
    const catalog = stripeCatalog(!testMode()), requestId = randomUUID(), form = new URLSearchParams({ mode: "payment", ...REFUND_NOTICE, "line_items[0][price]": catalog.contact.priceId, "line_items[0][quantity]": String(quantity), ...feeLineForm(1, subtotal), client_reference_id: userId, "metadata[product]": CONTACT_PRODUCT, "metadata[userId]": userId, "metadata[priceId]": catalog.contact.priceId, "metadata[venueKey]": venueKey, ...(quantity > 1 ? { "metadata[venueKeys]": venueKeys.join(",") } : {}), success_url: `https://danzstak.com/booking-selections.html?contact=success&venueKey=${encodeURIComponent(venueKey)}`, cancel_url: `https://danzstak.com/booking-selections.html?contact=cancelled&venueKey=${encodeURIComponent(venueKey)}` });
    const total = priced(subtotal).totalCents, credit = await applyCardCredit(userId, total, form);
    const session = await createSession(userId, credit, `contact-unlock-${userId}-${venueKey}-${requestId}`, form);
    if (!/^cs_(?:test|live)_[a-zA-Z0-9]+$/.test(session.id || "") || !session.url?.startsWith("https://checkout.stripe.com/")) throw new Error("Stripe returned an invalid Checkout session");
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...checkoutKey(userId, session.id), sessionId: { S: session.id }, status: { S: "pending" }, product: { S: CONTACT_PRODUCT }, venueKey: { S: venueKey }, ...(quantity > 1 ? { venueKeys: { S: venueKeys.join(",") }, quantity: { N: String(quantity) } } : {}), venueName: { S: String(venues[0].name || "Venue").slice(0, 160) }, priceId: { S: catalog.contact.priceId }, environment: { S: testMode() ? "test" : "live" }, createdAt: { S: nowIso() }, ...creditFields(credit) }, ConditionExpression: "attribute_not_exists(userId)" }));
    return response(200, { checkoutUrl: session.url, venueKey, ...(group ? { venueKeys } : {}), quantity, unitAmountCents: BOOKING_CONTACT_UNIT_CENTS, ...priced(subtotal), ...creditReply(credit, total), currency: "usd", testMode: testMode() }, headers);
  }

  async function phoneCheckout(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    if (env.PHONE_ACTIVATION_CHECKOUT_ENABLED !== "true") return response(503, { error: "Carrier phone activation is not available." }, headers);
    if (!paymentsAllowed()) return response(503, { error: "Phone activation payments are not configured for testing." }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const entitlement = await db.send(new GetItemCommand({ TableName: tableName, Key: phoneEntitlementKey(userId), ConsistentRead: true }));
    if (["pending_provisioning", "active"].includes(entitlement.Item?.status?.S)) {
      return response(200, { entitled: true, status: entitlement.Item.status.S }, headers);
    }
    const catalog = stripeCatalog(!testMode()), requestId = randomUUID();
    const form = new URLSearchParams({
      mode: "payment",
      ...REFUND_NOTICE,
      "line_items[0][price]": catalog.phone.priceId,
      "line_items[0][quantity]": "1",
      ...feeLineForm(1, PHONE_NUMBER_UNIT_CENTS),
      client_reference_id: userId,
      "metadata[product]": PHONE_PRODUCT,
      "metadata[userId]": userId,
      "metadata[priceId]": catalog.phone.priceId,
      success_url: "https://danzstak.com/messages.html?phone=payment-success",
      cancel_url: "https://danzstak.com/messages.html?phone=payment-cancelled"
    });
    const session = await stripe("/checkout/sessions", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "idempotency-key": `phone-activation-${userId}-${requestId}` }, body: form.toString() });
    if (!/^cs_(?:test|live)_[a-zA-Z0-9]+$/.test(session.id || "") || !session.url?.startsWith("https://checkout.stripe.com/")) throw new Error("Stripe returned an invalid Checkout session");
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...checkoutKey(userId, session.id), sessionId: { S: session.id }, status: { S: "pending" }, product: { S: PHONE_PRODUCT }, priceId: { S: catalog.phone.priceId }, environment: { S: testMode() ? "test" : "live" }, createdAt: { S: nowIso() } }, ConditionExpression: "attribute_not_exists(userId)" }));
    return response(200, { checkoutUrl: session.url, unitAmountCents: PHONE_NUMBER_UNIT_CENTS, ...priced(PHONE_NUMBER_UNIT_CENTS), currency: "usd", testMode: testMode() }, headers);
  }

  async function phoneEntitlement(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: phoneEntitlementKey(userId), ConsistentRead: true }));
    return response(200, {
      entitled: ["pending_provisioning", "active"].includes(found.Item?.status?.S),
      status: found.Item?.status?.S || "not_purchased",
      provisioned: found.Item?.status?.S === "active",
      unitAmountCents: PHONE_NUMBER_UNIT_CENTS,
      currency: "usd",
      priceId: stripeCatalog(!testMode()).phone.priceId
    }, headers);
  }

  async function syncNetworkCheckout(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    if (!syncNetworkPaymentsAllowed()) return response(503, { error: "DanzStak Network number checkout isn't open right now." }, headers);
    if (!await stripeAccountMatches()) return response(503, { error: "DanzStak payments are not connected to the approved Stripe account." }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const entitlement = await db.send(new GetItemCommand({ TableName: tableName, Key: syncNetworkEntitlementKey(userId), ConsistentRead: true }));
    if (entitlement.Item?.status?.S === "active" && validSyncNetworkAlias(entitlement.Item?.alias?.S)) {
      return response(200, { entitled: true, status: "active", alias: entitlement.Item.alias.S, testMode: testMode() }, headers);
    }
    // The review-site return address is for test payments only: a live buyer always comes back to danzstak.com.
    const returnBaseUrl = testMode() && /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(String(env.SYNC_NETWORK_NUMBER_RETURN_BASE_URL || ""))
      ? String(env.SYNC_NETWORK_NUMBER_RETURN_BASE_URL).replace(/\/$/, "")
      : "https://danzstak.com";
    const syncCatalog = syncNetworkCatalog(!testMode());
    const form = new URLSearchParams({
      mode: "payment",
      ...REFUND_NOTICE,
      "line_items[0][price]": syncCatalog.priceId,
      "line_items[0][quantity]": "1",
      ...feeLineForm(1, SYNC_NETWORK_NUMBER_UNIT_CENTS),
      client_reference_id: userId,
      "metadata[product]": SYNC_NETWORK_PRODUCT,
      "metadata[userId]": userId,
      "metadata[priceId]": syncCatalog.priceId,
      success_url: `${returnBaseUrl}/messages.html?sync-number=payment-success`,
      cancel_url: `${returnBaseUrl}/messages.html?sync-number=payment-cancelled`
    });
    const session = await stripe("/checkout/sessions", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "idempotency-key": `sync-network-number-${userId}` }, body: form.toString() });
    if (!sessionIdForKey(session.id) || !session.url?.startsWith("https://checkout.stripe.com/")) throw new Error("Stripe returned an invalid Checkout session");
    const existingCheckout = await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, session.id), ConsistentRead: true }));
    if (!existingCheckout.Item) {
      await db.send(new PutItemCommand({ TableName: tableName, Item: { ...checkoutKey(userId, session.id), sessionId: { S: session.id }, status: { S: "pending" }, product: { S: SYNC_NETWORK_PRODUCT }, priceId: { S: syncCatalog.priceId }, environment: { S: testMode() ? "test" : "live" }, createdAt: { S: nowIso() } }, ConditionExpression: "attribute_not_exists(userId)" }));
    } else if (existingCheckout.Item.product?.S !== SYNC_NETWORK_PRODUCT || existingCheckout.Item.priceId?.S !== syncCatalog.priceId) {
      throw new Error("Stored Checkout binding does not match the DanzStak Network number product");
    }
    return response(200, { checkoutUrl: session.url, unitAmountCents: SYNC_NETWORK_NUMBER_UNIT_CENTS, ...priced(SYNC_NETWORK_NUMBER_UNIT_CENTS), currency: "usd", testMode: testMode() }, headers);
  }

  // AI EPK ($5 + fees = $6.30). The price is sent inline (no Stripe catalog product is used) and checked again in the webhook.
  // It sells on a test key, or on a live key once live payments are on (TOUR_MANAGER_LIVE_PAYMENTS=true; STRIPE-LIVE).
  async function aiEpkCheckout(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const kind = ["redesign", "profile", "shop", "news"].includes(parseBody(event)?.kind) ? parseBody(event).kind : "build";
    const ready = await aiEpkReady(userId, kind);
    if (!ready?.ok) return response(503, { error: ready?.error || "AI builder coming soon", comingSoon: true }, headers);
    if (!paymentsAllowed()) return response(503, { error: "AI EPK checkout isn't open right now. Nothing was charged." }, headers);
    if (!await stripeAccountMatches()) return response(503, { error: "DanzStak payments are not connected to the approved Stripe account." }, headers);
    const returnBaseUrl = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(String(env.AI_EPK_RETURN_BASE_URL || "")) ? String(env.AI_EPK_RETURN_BASE_URL).replace(/\/$/, "") : "https://danzstak.com";
    const requestId = randomUUID();
    const form = new URLSearchParams({
      mode: "payment",
      ...REFUND_NOTICE,
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(AI_EPK_PRICE_CENTS),
      "line_items[0][price_data][product_data][name]": kind === "news" ? "AI newsletter by Sigmund" : kind === "redesign" ? "AI EPK redesign" : kind === "profile" ? "AI profile" : kind === "shop" ? "AI shop (setup + 10 listings)" : "AI EPK",
      "line_items[0][price_data][product_data][tax_code]": STRIPE_SERVICE_TAX_CODE,
      "line_items[0][quantity]": "1",
      "line_items[1][price_data][currency]": "usd",
      "line_items[1][price_data][unit_amount]": String(AI_EPK_FEE_CENTS),
      "line_items[1][price_data][product_data][name]": "DanzStak fee",
      "line_items[1][price_data][product_data][tax_code]": STRIPE_SERVICE_TAX_CODE,
      "line_items[1][quantity]": "1",
      client_reference_id: userId,
      "metadata[product]": AI_EPK_PRODUCT,
      "metadata[userId]": userId,
      "metadata[kind]": kind,
      // Write it with AI comes back to Edit profile; the AI EPK and redesign come back to the EPK builder.
      success_url: kind === "news" ? `${returnBaseUrl}/newsletters.html?ai-news=paid` : kind === "profile" ? `${returnBaseUrl}/profile.html?ai-profile=paid` : kind === "shop" ? `${returnBaseUrl}/store.html?manage=1&ai-shop=paid` : `${returnBaseUrl}/epk.html?ai-epk=paid${kind === "redesign" ? "&kind=redesign" : ""}`,
      cancel_url: kind === "news" ? `${returnBaseUrl}/newsletters.html?ai-news=cancelled` : kind === "profile" ? `${returnBaseUrl}/profile.html?ai-profile=cancelled` : kind === "shop" ? `${returnBaseUrl}/store.html?manage=1&ai-shop=cancelled` : `${returnBaseUrl}/epk.html?ai-epk=cancelled`
    });
    const credit = await applyCardCredit(userId, AI_EPK_TOTAL_CENTS, form);
    const session = await createSession(userId, credit, `ai-epk-${userId}-${requestId}`, form);
    if (!sessionIdForKey(session.id) || !session.url?.startsWith("https://checkout.stripe.com/")) throw new Error("Stripe returned an invalid Checkout session");
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...checkoutKey(userId, session.id), sessionId: { S: session.id }, status: { S: "pending" }, product: { S: AI_EPK_PRODUCT }, kind: { S: kind }, amountCents: { N: String(AI_EPK_TOTAL_CENTS) }, environment: { S: testMode() ? "test" : "live" }, createdAt: { S: nowIso() }, ...creditFields(credit) }, ConditionExpression: "attribute_not_exists(userId)" }));
    return response(200, { checkoutUrl: session.url, priceCents: AI_EPK_PRICE_CENTS, feeCents: AI_EPK_FEE_CENTS, totalCents: AI_EPK_TOTAL_CENTS, ...creditReply(credit, AI_EPK_TOTAL_CENTS), currency: "usd", testMode: testMode() }, headers);
  }

  async function syncNetworkEntitlement(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: syncNetworkEntitlementKey(userId), ConsistentRead: true }));
    const active = found.Item?.status?.S === "active" && validSyncNetworkAlias(found.Item?.alias?.S);
    return response(200, {
      entitled: active,
      status: found.Item?.status?.S || "not_purchased",
      alias: active ? found.Item.alias.S : "",
      network: "sync_only",
      carrierNumber: false,
      receivesSms: false,
      emergencyCalling: false,
      deviceOtpRequired: true,
      checkoutAvailable: Boolean(syncNetworkPaymentsAllowed()),
      unitAmountCents: SYNC_NETWORK_NUMBER_UNIT_CENTS,
      currency: "usd",
      testMode: testMode(), // only when a test key is really loaded: the card then says no real money is charged
      priceId: syncNetworkCatalog(liveKey()).priceId
    }, headers);
  }

  async function contactUnlocks(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const result = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#CONTACT_UNLOCK#" } }, ConsistentRead: true, Limit: 200 }));
    const venueKeys = (result.Items || []).filter(item => item.status?.S === "active" && validVenueKey(item.venueKey?.S)).map(item => item.venueKey.S);
    return response(200, { venueKeys, unitAmountCents: BOOKING_CONTACT_UNIT_CENTS, currency: "usd", priceId: stripeCatalog(!testMode()).contact.priceId }, headers);
  }

  async function credits(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: creditKey(userId), ConsistentRead: true }));
    let activity = [];
    if (QueryCommand) {
      const history = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :ledger)", ExpressionAttributeValues: { ":userId": { S: userId }, ":ledger": { S: "TOUR_MANAGER#LEDGER#" } }, ScanIndexForward: false, Limit: 25 }));
      activity = (history.Items || []).map(item => ({ type: item.entryType?.S || "activity", credits: Number(item.delta?.N || 0), status: item.status?.S || "", description: item.description?.S || "", at: item.createdAt?.S || "" }));
    }
    return response(200, { bookingEmailCredits: Number(found.Item?.credits?.N || 0), purchasedCredits: Number(found.Item?.purchasedCredits?.N || 0), sentEmails: Number(found.Item?.sentEmails?.N || 0), reservedCredits: Number(found.Item?.reservedCredits?.N || 0), unitAmountCents: TOUR_MANAGER_EMAIL_UNIT_CENTS, currency: "usd", priceId: stripeCatalog(!testMode()).tour.priceId, activity }, headers);
  }

  async function outreach(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const result = await db.send(new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)",
      ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#EMAIL_SEND#" } },
      ConsistentRead: true,
      ScanIndexForward: false,
      Limit: 200
    }));
    const messages = (result.Items || []).map(item => ({
      id: String(item.tourId?.S || "").slice("TOUR_MANAGER#EMAIL_SEND#".length),
      venueKey: item.venueKey?.S || "",
      venueName: item.venueName?.S || "Venue",
      recipient: item.recipient?.S || "",
      subject: item.subject?.S || "",
      status: item.status?.S || "unknown",
      createdAt: item.createdAt?.S || "",
      sentAt: item.sentAt?.S || "",
      providerAcceptedAt: item.providerAcceptedAt?.S || "",
      repliedAt: item.repliedAt?.S || "",
      followUpTo: item.followUpTo?.S || ""
    }));
    const replyResult = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#BOOKING_REPLY#" } }, ConsistentRead: true, ScanIndexForward: false, Limit: 200 }));
    const replies = (replyResult.Items || []).map(item => ({ id: item.tourId?.S || "", outreachId: item.outreachId?.S || "", venueKey: item.venueKey?.S || "", direction: item.direction?.S === "outbound" ? "outbound" : "inbound", action: item.action?.S || "reply", content: item.content?.S || "", proposedDate: item.proposedDate?.S || "", status: item.status?.S || "received", appliedStatus: item.appliedStatus?.S || "", appliedAt: item.appliedAt?.S || "", createdAt: item.createdAt?.S || "" }));
    return response(200, { messages, replies }, headers);
  }

  async function outreachPreflight(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const body = parseBody(event), venueKey = String(body?.venueKey || "").trim(), to = String(body?.to || "").trim().toLowerCase(), outreachId = String(body?.outreachId || "").trim(), followUpTo = String(body?.followUpTo || "").trim();
    if (!venueKey || venueKey.length > 240 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !/^[a-zA-Z0-9_-]{16,100}$/.test(outreachId)) return response(400, { error: "Choose a saved venue, public booking email, and valid outreach draft." }, headers);
    const preflightMs = clock(), [workspace, contactAccess, suppressed, cooldown, hourly, epkRecord] = await Promise.all([
      db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY } }, ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: contactUnlockKey(userId, venueKey), ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: suppressionKey(to), ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: recipientCooldownKey(userId, to), ConsistentRead: true })),
      db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#OUTREACH_HOUR#" } }, ConsistentRead: true, ScanIndexForward: false, Limit: 48 })),
      pitchEpkRecord(userId, outreachId)
    ]);
    const preflightGate = epkGate(epkRecord?.Item);
    if (!preflightGate.ready) return response(409, { error: epkGateMessage(preflightGate), epk: preflightGate }, headers);
    let plan = {}; try { plan = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { plan = {}; }
    const venue = (plan.venues || []).find(item => item?.venueKey === venueKey && (item.emails || []).some(email => String(email).toLowerCase() === to));
    if (!venue) return response(409, { error: "Save this venue and its public booking email before review." }, headers);
    if (contactAccess.Item?.status?.S !== "active") return response(402, { error: "Unlock this venue's booking contact before review." }, headers);
    const contact = await checkBookingContact({ to, suppressionItem: suppressed.Item, mailDomainProblem, nowMs: preflightMs });
    if (!contact.ok) return response(contact.reason === "dns_unavailable" ? 503 : 409, { error: contact.message, contact: contact.reason }, headers);
    let followUpSource;
    if (followUpTo) {
      if (!/^[a-zA-Z0-9_-]{16,100}$/.test(followUpTo)) return response(400, { error: "Choose a valid booking thread to follow up." }, headers);
      followUpSource = (await db.send(new GetItemCommand({ TableName: tableName, Key: sendKey(userId, followUpTo), ConsistentRead: true }))).Item;
      const pitchSentAt = followUpSource?.sentAt?.S || followUpSource?.providerAcceptedAt?.S || followUpSource?.createdAt?.S || "", due = followUpDate(String(venue.booking?.followUp || ""), pitchSentAt), today = new Date(preflightMs).toISOString().slice(0, 10);
      if (!followUpSource || followUpSource.venueKey?.S !== venueKey || followUpSource.recipient?.S !== to) return response(409, { error: "This follow-up does not match the saved venue thread." }, headers);
      if (!due || due > today || !followUpEligible(pitchSentAt, preflightMs)) return response(409, { error: "This follow-up is not due yet. Give the venue 10 days to answer the first pitch." }, headers);
      if (followUpSource.repliedAt?.S) return response(409, { error: "This venue already replied. Continue the existing thread instead of sending a follow-up." }, headers);
      if (followUpSource.followUpSendId?.S) return response(409, { error: "The one allowed follow-up has already been prepared or sent." }, headers);
      if (!["sent", "delivered"].includes(followUpSource.status?.S || "")) return response(409, { error: "Only a successfully submitted booking pitch can be followed up." }, headers);
    } else if (Number(cooldown.Item?.nextAllowedAt?.N || 0) > Math.floor(preflightMs / 1000)) return response(409, { error: "This booking contact was already pitched in the last 30 days. Continue the existing thread instead." }, headers);
    if (outreachWindow(hourly.Items, preflightMs).total >= MAX_NEW_PITCHES_PER_24_HOURS) return response(429, { error: "You reached the 20 new booking pitches allowed in 24 hours. Try again after an earlier pitch leaves the window." }, headers);
    // the footer the member previews carries a draft reference, never the venue's own opt-out
    // and reply token. sendEmail mints that token when it sends and puts it only in the mailed copy, and optOut and
    // externalReply honour a token only once a send has carried it (mailedToken).
    const token = randomBytes(32).toString("hex"), createdAt = new Date(preflightMs).toISOString(), expiresAt = Math.floor(preflightMs / 1000) + 400 * 86400;
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...optOutTokenKey(token), artistId: { S: userId }, outreachId: { S: outreachId }, venueKey: { S: venueKey }, recipientHash: { S: normalizedRecipientHash(to) }, ...(followUpTo ? { followUpTo: { S: followUpTo } } : {}), createdAt: { S: createdAt }, expiresAt: { N: String(expiresAt) } }, ConditionExpression: "attribute_not_exists(userId)" }));
    // What Sigmund wrote says so, at the top of the footer, so it is in the email they read and approve (ai-label.mjs).
    const draft = aiLog && typeof body?.message === "string" ? await aiLog.draftOf(userId, body.message.slice(0, 5000)) : null, line = draft && !hasLabel(body.message) ? `${labelOf(draft.language)}\n\n` : "";
    return response(200, { footer: `${line}${optOutFooter(token)}`, suppressionChecked: true, ...(line ? { ai: true } : {}) }, headers);
  }

  // a token counts only when a booking email carried it: the send it names holds it as its reply token, and that send
  // went to the email provider (not a reservation that never left, nor one whose credit came back after a failure).
  async function mailedToken(item, token) {
    if (!validUserId(item?.artistId?.S) || !/^[a-zA-Z0-9_-]{16,100}$/.test(item?.outreachId?.S || "")) return false;
    const send = (await db.send(new GetItemCommand({ TableName: tableName, Key: sendKey(item.artistId.S, item.outreachId.S), ConsistentRead: true }))).Item;
    return Boolean(send) && send.replyToken?.S === token && !["reserved", "restored"].includes(send.status?.S || "");
  }

  async function optOut(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const token = String(parseBody(event)?.token || "").trim();
    if (!/^[a-f0-9]{64}$/.test(token)) return response(400, { error: "This opt-out link is invalid or expired." }, headers);
    const tokenResult = await db.send(new GetItemCommand({ TableName: tableName, Key: optOutTokenKey(token), ConsistentRead: true })), item = tokenResult.Item, currentSeconds = Math.floor(clock() / 1000);
    if (!item || Number(item.expiresAt?.N || 0) <= currentSeconds || !/^[a-f0-9]{64}$/.test(item.recipientHash?.S || "") || !(await mailedToken(item, token))) return response(400, { error: "This opt-out link is invalid or expired." }, headers);
    const key = { userId: { S: SUPPRESSION_OWNER }, tourId: { S: item.recipientHash.S } }, optedOutAt = nowIso();
    try {
      // An opt-out replaces an earlier bounce record: bounces expire after 12 months, opt-outs never do.
      await db.send(new PutItemCommand({ TableName: tableName, Item: { ...key, reason: { S: "recipient_opt_out" }, source: { S: "booking_email_footer" }, optedOutAt: { S: optedOutAt } }, ConditionExpression: "attribute_not_exists(userId) OR reason = :bounceReason", ExpressionAttributeValues: { ":bounceReason": { S: "permanent_bounce" } } }));
      return response(200, { optedOut: true, alreadyOptedOut: false }, headers);
    } catch (error) {
      const existing = await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
      if (existing.Item) return response(200, { optedOut: true, alreadyOptedOut: true }, headers);
      throw error;
    }
  }

  async function externalReply(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const body = parseBody(event), token = String(body?.token || "").trim(), content = String(body?.content || "").trim(), proposedDate = String(body?.proposedDate || "").trim(), action = ["reply", "interested", "offer_date", "confirm_date", "pass"].includes(String(body?.action)) ? String(body.action) : "reply", clientMessageId = String(body?.clientMessageId || "").trim();
    const dateAction = action === "offer_date" || action === "confirm_date";
    if (!/^[a-f0-9]{64}$/.test(token) || content.length < 1 || content.length > 4000 || !/^[a-zA-Z0-9_-]{16,100}$/.test(clientMessageId) || (proposedDate && !/^\d{4}-\d{2}-\d{2}$/.test(proposedDate)) || (dateAction && !/^\d{4}-\d{2}-\d{2}$/.test(proposedDate))) return response(400, { error: "Write a reply of 1 to 4,000 characters and include a valid date when offering or confirming one." }, headers);
    const tokenResult = await db.send(new GetItemCommand({ TableName: tableName, Key: optOutTokenKey(token), ConsistentRead: true })), item = tokenResult.Item, nowSeconds = Math.floor(clock() / 1000);
    if (!item || !validUserId(item.artistId?.S) || !/^[a-zA-Z0-9_-]{16,100}$/.test(item.outreachId?.S || "") || Number(item.expiresAt?.N || 0) <= nowSeconds || !(await mailedToken(item, token))) return response(400, { error: "This secure reply link is invalid or expired." }, headers);
    const at = nowIso(), replyKey = { userId: { S: item.artistId.S }, tourId: { S: `TOUR_MANAGER#BOOKING_REPLY#${item.outreachId.S}#${clientMessageId}` } };
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...replyKey, outreachId: { S: item.outreachId.S }, venueKey: { S: item.venueKey?.S || "" }, direction: { S: "inbound" }, action: { S: action }, content: { S: content }, ...(proposedDate ? { proposedDate: { S: proposedDate } } : {}), createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: sendKey(item.artistId.S, item.outreachId.S), UpdateExpression: "SET #status = :replied, repliedAt = :at", ConditionExpression: "attribute_exists(userId)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":replied": { S: "replied" }, ":at": { S: at } } } }
      ] }));
      await venueSignal(item.venueKey?.S || "", "reply", at);
      try { await notifyBookingReply({ artistId: item.artistId.S, outreachId: item.outreachId.S, dedupe: clientMessageId, action, preview: content, proposedDate, at }); }
      catch (error) { if (error.name !== "ConditionalCheckFailedException" && error.name !== "TransactionCanceledException") console.error("Booking reply notice not saved:", error.name); }
      return response(201, { received: true }, headers);
    } catch (error) {
      const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: replyKey, ConsistentRead: true }));
      if (duplicate.Item) return response(200, { received: true, duplicate: true }, headers);
      throw error;
    }
  }

  async function artistReply(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    if (typeof sendBookingReply !== "function") return response(503, { error: "Booking reply delivery is not configured." }, headers);
    if (typeof verifyArtist === "function") {
      const threadId = String(parseBody(event)?.outreachId || "").trim(), epkItem = (await pitchEpkRecord(userId, /^[a-zA-Z0-9_-]{16,100}$/.test(threadId) ? threadId : "")).Item;
      const hold = await verifyArtist({ userId, epkItem, purpose: "reply" }); // task 20: no mail in the act's name during an impersonation hold
      if (!hold?.ok) return response(403, { error: hold?.message || "This EPK is on hold.", verification: hold?.status || "needs_review", hold: true }, headers);
    }
    const body = parseBody(event), outreachId = String(body?.outreachId || "").trim(), typed = String(body?.content || "").trim(), content = aiLog && typed && typed.length <= 4000 ? await aiLog.label(userId, typed) : typed, clientMessageId = String(body?.clientMessageId || "").trim();
    if (!/^[a-zA-Z0-9_-]{16,100}$/.test(outreachId) || !/^[a-zA-Z0-9_-]{16,100}$/.test(clientMessageId) || content.length < 1 || typed.length > 4000) return response(400, { error: "Write a reply of 1 to 4,000 characters for a valid booking thread." }, headers);
    const source = await db.send(new GetItemCommand({ TableName: tableName, Key: sendKey(userId, outreachId), ConsistentRead: true })), message = source.Item, to = String(message?.recipient?.S || "").trim().toLowerCase();
    if (!message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return response(404, { error: "This booking thread is unavailable." }, headers);
    if (["bounced", "complained", "opted_out"].includes(message.status?.S || "")) return response(409, { error: "This contact cannot receive another message." }, headers);
    const suppressed = await db.send(new GetItemCommand({ TableName: tableName, Key: suppressionKey(to), ConsistentRead: true }));
    if (suppressionBlock(suppressed.Item, clock())) return response(409, { error: "This contact opted out or cannot receive another message." }, headers);
    const at = nowIso(), replyKey = { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#artist#${clientMessageId}` } }, item = { ...replyKey, outreachId: { S: outreachId }, venueKey: { S: message.venueKey?.S || "" }, direction: { S: "outbound" }, action: { S: "reply" }, content: { S: content }, status: { S: "sending" }, createdAt: { S: at } };
    try {
      await db.send(new PutItemCommand({ TableName: tableName, Item: item, ConditionExpression: "attribute_not_exists(userId)" }));
    } catch (error) {
      const existing = await db.send(new GetItemCommand({ TableName: tableName, Key: replyKey, ConsistentRead: true }));
      if (existing.Item) return response(existing.Item.status?.S === "sent" ? 200 : 202, { status: existing.Item.status?.S || "pending", duplicate: true }, headers);
      throw error;
    }
    try {
      const delivery = await sendBookingReply({ userId, outreachId, artistName: message.artistName?.S || "Artist", venueName: message.venueName?.S || "Venue", to, subject: message.subject?.S || "Booking pitch", message: content, replyToken: message.replyToken?.S || "" });
      if (!delivery?.messageId) throw new Error("Email provider did not accept the reply");
      const sentAt = nowIso();
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: replyKey, UpdateExpression: "SET #status = :sent, sentAt = :sentAt, providerMessageId = :messageId", ConditionExpression: "#status = :sending", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":sent": { S: "sent" }, ":sending": { S: "sending" }, ":sentAt": { S: sentAt }, ":messageId": { S: delivery.messageId } } }));
      return response(200, { status: "sent" }, headers);
    } catch (error) {
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: replyKey, UpdateExpression: "SET #status = :review, failedAt = :at", ConditionExpression: "#status = :sending", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":review": { S: "reconciliation_required" }, ":sending": { S: "sending" }, ":at": { S: nowIso() } } })).catch(() => null);
      return response(502, { error: "The email provider did not confirm this reply. It was not retried, preventing a duplicate. Check the thread before trying again." }, headers);
    }
  }

  async function useProposedDate(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const body = parseBody(event), outreachId = String(body?.outreachId || "").trim(), replyId = String(body?.replyId || "").trim(), confirmDate = body?.confirm === true;
    const prefix = `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#`;
    if (!/^[a-zA-Z0-9_-]{16,100}$/.test(outreachId) || !replyId.startsWith(prefix) || replyId.length > 260 || replyId.includes("#artist#")) return response(400, { error: "Choose a valid venue date offer." }, headers);
    const [replyResult, workspaceResult] = await Promise.all([
      db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: replyId } }, ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY } }, ConsistentRead: true }))
    ]);
    const offer = replyResult.Item, workspace = workspaceResult.Item;
    // A club that answers by email writes its date in words: the band reads the mail and gives the day of the gig itself (owner 31 Dec 2026: "connect to the calendar once a gig is confirmed").
    if (confirmDate && body?.date !== undefined && offer?.action?.S === "reply") return mailedGig({ userId, outreachId, replyId, offer, workspace, date: String(body.date) }, headers);
    const proposedDate = offer?.proposedDate?.S || "", venueKey = offer?.venueKey?.S || "";
    const expectedAction = confirmDate ? "confirm_date" : "offer_date";
    if (offer?.direction?.S !== "inbound" || offer?.action?.S !== expectedAction || !/^\d{4}-\d{2}-\d{2}$/.test(proposedDate) || !venueKey) return response(409, { error: confirmDate ? "This reply does not contain a written venue date confirmation." : "This reply does not contain a usable venue date offer." }, headers);
    let plan; try { plan = JSON.parse(workspace?.plan?.S || ""); } catch { plan = null; }
    const venue = plan?.venues?.find(item => item?.venueKey === venueKey);
    if (!venue || !workspace?.revision?.S) return response(409, { error: "Save this venue in Tour Manager before adding its proposed date." }, headers);
    const replySummary = String(offer.content?.S || "").slice(0, 3000);
    const status = confirmDate ? "Confirmed" : "Date proposed";
    if (offer.appliedStatus?.S) {
      if (offer.appliedStatus.S !== status) return response(409, { error: "This venue reply was already applied with a different booking status." }, headers);
      return response(200, { saved: true, duplicate: true, proposedDate, venueName: String(venue.name || "Venue"), status, revision: workspace.revision.S }, headers);
    }
    const dateOptions = [...new Set([...(Array.isArray(venue.booking?.dateOptions) ? venue.booking.dateOptions : []), proposedDate])].filter(value => /^\d{4}-\d{2}-\d{2}$/.test(value)).sort().slice(-30);
    venue.booking = { ...(venue.booking || {}), status, showDate: proposedDate, dateOptions, replySummary, ...(confirmDate ? { confirmationEvidence: `Venue confirmed ${proposedDate}: ${replySummary}`.slice(0, 3000) } : {}) };
    const revision = randomUUID(), at = nowIso();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...workspace, userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY }, plan: { S: JSON.stringify(plan) }, revision: { S: revision }, updatedAt: { S: at } }, ConditionExpression: "revision = :revision", ExpressionAttributeValues: { ":revision": { S: workspace.revision.S } } } },
        { Update: { TableName: tableName, Key: { userId: { S: userId }, tourId: { S: replyId } }, UpdateExpression: "SET appliedStatus = :status, appliedAt = :at", ConditionExpression: "attribute_exists(userId) AND attribute_not_exists(appliedStatus)", ExpressionAttributeValues: { ":status": { S: status }, ":at": { S: at } } } }
      ] }));
    } catch (error) {
      return response(409, { error: "Your Tour Manager changed on another device. Reload it, then add this date again." }, headers);
    }
    return response(200, { saved: true, proposedDate, venueName: String(venue.name || "Venue"), status, revision }, headers);
  }

  // The gig goes where the calendar, Music HQ and the flyer on the band's laptop all look: the club in The Stage, or a show of their own when the club wrote first.
  async function mailedGig({ userId, outreachId, replyId, offer, workspace, date }, headers) {
    const real = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
    if (offer.direction?.S !== "inbound" || !real || date < new Date(clock() - 86400000).toISOString().slice(0, 10)) return response(400, { error: "Pick the date of the gig." }, headers);
    let plan; try { plan = JSON.parse(workspace?.plan?.S || "{}"); } catch { return response(409, { error: "Your saved booking workspace needs to be reloaded before editing." }, headers); }
    const venue = offer.venueKey?.S ? (plan.venues || []).find(item => item?.venueKey === offer.venueKey.S) : null, send = venue ? null : (await db.send(new GetItemCommand({ TableName: tableName, Key: sendKey(userId, outreachId), ConsistentRead: true }))).Item;
    const venueName = String(venue?.name || send?.venueName?.S || "Venue"), revision = randomUUID(), at = nowIso(), before = workspace?.revision?.S || "";
    if (offer.appliedStatus?.S) return offer.appliedDate?.S === date ? response(200, { saved: true, duplicate: true, proposedDate: date, venueName, status: "Confirmed", revision: before }, headers) : response(409, { error: "This venue reply was already applied with a different booking status." }, headers);
    if (venue) { const said = String(offer.content?.S || "").slice(0, 3000); venue.booking = { ...(venue.booking || {}), status: "Confirmed", showDate: date, dateOptions: [...new Set([...(Array.isArray(venue.booking?.dateOptions) ? venue.booking.dateOptions : []), date])].sort().slice(-30), replySummary: said, confirmationEvidence: `Venue wrote, and the artist confirmed ${date}: ${said}`.slice(0, 3000) }; }
    else {
      const added = applyOwnShowOp(plan.ownShows, { op: "add", show: { date, venue: venueName, state: "Confirmed" } }, () => `own_${randomUUID().replace(/-/g, "").slice(0, 12)}`); if (added.error) return response(added.status || 400, { error: added.error }, headers);
      plan = { venues: [], artist: {}, ...plan, ownShows: added.shows };
    }
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...(workspace || { name: { S: "Booking workspace" } }), userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY }, plan: { S: JSON.stringify(plan) }, revision: { S: revision }, updatedAt: { S: at } }, ...(before ? { ConditionExpression: "revision = :revision", ExpressionAttributeValues: { ":revision": { S: before } } } : { ConditionExpression: "attribute_not_exists(revision)" }) } },
        { Update: { TableName: tableName, Key: { userId: { S: userId }, tourId: { S: replyId } }, UpdateExpression: "SET appliedStatus = :status, appliedDate = :date, appliedAt = :at", ConditionExpression: "attribute_exists(userId) AND attribute_not_exists(appliedStatus)", ExpressionAttributeValues: { ":status": { S: "Confirmed" }, ":date": { S: date }, ":at": { S: at } } } }
      ] }));
    } catch { return response(409, { error: "Your Tour Manager changed on another device. Reload it, then add this date again." }, headers); }
    return response(200, { saved: true, proposedDate: date, venueName, status: "Confirmed", revision }, headers);
  }

  async function useVenueReplyStatus(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const body = parseBody(event), outreachId = String(body?.outreachId || "").trim(), replyId = String(body?.replyId || "").trim();
    const prefix = `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#`;
    if (!/^[a-zA-Z0-9_-]{16,100}$/.test(outreachId) || !replyId.startsWith(prefix) || replyId.length > 260 || replyId.includes("#artist#")) return response(400, { error: "Choose a valid venue reply." }, headers);
    const [replyResult, workspaceResult] = await Promise.all([
      db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: replyId } }, ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY } }, ConsistentRead: true }))
    ]);
    const venueReply = replyResult.Item, workspace = workspaceResult.Item, venueKey = venueReply?.venueKey?.S || "";
    const statusByAction = { interested: "Interested", pass: "Declined" }, status = statusByAction[venueReply?.action?.S || ""];
    if (venueReply?.direction?.S !== "inbound" || !status || !venueKey) return response(409, { error: "This reply does not contain an interest or pass decision." }, headers);
    let plan; try { plan = JSON.parse(workspace?.plan?.S || ""); } catch { plan = null; }
    const venue = plan?.venues?.find(item => item?.venueKey === venueKey);
    if (!venue || !workspace?.revision?.S) return response(409, { error: "Save this venue in Tour Manager before updating its booking status." }, headers);
    if (venueReply.appliedStatus?.S) {
      if (venueReply.appliedStatus.S !== status) return response(409, { error: "This venue reply was already applied with a different booking status." }, headers);
      return response(200, { saved: true, duplicate: true, status, venueName: String(venue.name || "Venue"), revision: workspace.revision.S }, headers);
    }
    venue.booking = { ...(venue.booking || {}), status, replySummary: String(venueReply.content?.S || "").slice(0, 3000) };
    if (status === "Declined") {
      delete venue.booking.showDate;
      delete venue.booking.confirmationEvidence;
    }
    const revision = randomUUID(), at = nowIso();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...workspace, userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY }, plan: { S: JSON.stringify(plan) }, revision: { S: revision }, updatedAt: { S: at } }, ConditionExpression: "revision = :revision", ExpressionAttributeValues: { ":revision": { S: workspace.revision.S } } } },
        { Update: { TableName: tableName, Key: { userId: { S: userId }, tourId: { S: replyId } }, UpdateExpression: "SET appliedStatus = :status, appliedAt = :at", ConditionExpression: "attribute_exists(userId) AND attribute_not_exists(appliedStatus)", ExpressionAttributeValues: { ":status": { S: status }, ":at": { S: at } } } }
      ] }));
    } catch (error) {
      return response(409, { error: "Your Tour Manager changed on another device. Reload it, then review this reply again." }, headers);
    }
    return response(200, { saved: true, status, venueName: String(venue.name || "Venue"), revision }, headers);
  }

  async function loadVerifiedSession(session, expectedLive) {
    const catalog = stripeCatalog(expectedLive), userId = session.client_reference_id, paid = paidLines(session, { productId: catalog.tour.productId }, TOUR_MANAGER_EMAIL_UNIT_CENTS), line = paid?.line, quantity = Number(line?.quantity), metadata = session.metadata || {};
    const valid = session.mode === "payment" && session.livemode === expectedLive && validUserId(userId) && metadata.product === PRODUCT && metadata.userId === userId && metadata.priceId === catalog.tour.priceId && Number(metadata.quantity) === quantity && line?.price?.product === catalog.tour.productId && line?.price?.currency === "usd" && Number(line?.price?.unit_amount) === TOUR_MANAGER_EMAIL_UNIT_CENTS && Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_CREDITS_PER_CHECKOUT && session.currency === "usd" && paid !== null;
    if (!valid) return null;
    const pending = await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, session.id), ConsistentRead: true })), item = pending.Item;
    return item?.sessionId?.S === session.id && item.priceId?.S === catalog.tour.priceId && Number(item.quantity?.N) === quantity && item.environment?.S === (expectedLive ? "live" : "test") ? { session, userId, quantity } : null;
  }

  async function loadVerifiedContactSession(session, expectedLive) {
    const catalog = stripeCatalog(expectedLive), userId = session.client_reference_id, metadata = session.metadata || {}, venueKey = String(metadata.venueKey || ""), venueKeys = metadata.venueKeys ? String(metadata.venueKeys).split(",") : [venueKey], paid = paidLines(session, catalog.contact.priceId, BOOKING_CONTACT_UNIT_CENTS), line = paid?.line;
    const valid = session.mode === "payment" && session.livemode === expectedLive && validUserId(userId) && venueKeys[0] === venueKey && venueKeys.every(validVenueKey) && new Set(venueKeys).size === venueKeys.length && venueKeys.length <= MAX_CONTACTS_PER_CHECKOUT && metadata.product === CONTACT_PRODUCT && metadata.userId === userId && metadata.priceId === catalog.contact.priceId && Number(line?.quantity) === venueKeys.length && line?.price?.id === catalog.contact.priceId && line?.price?.product === catalog.contact.productId && line?.price?.currency === "usd" && Number(line?.price?.unit_amount) === BOOKING_CONTACT_UNIT_CENTS && session.currency === "usd" && paid !== null;
    if (!valid) return null;
    const pending = await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, session.id), ConsistentRead: true })), item = pending.Item;
    return item?.sessionId?.S === session.id && item.product?.S === CONTACT_PRODUCT && item.venueKey?.S === venueKey && (item.venueKeys?.S || venueKey) === venueKeys.join(",") && item.priceId?.S === catalog.contact.priceId && item.environment?.S === (expectedLive ? "live" : "test") ? { session, userId, venueKey, venueKeys, product: CONTACT_PRODUCT } : null;
  }

  async function loadVerifiedPhoneSession(session, expectedLive) {
    const catalog = stripeCatalog(expectedLive), userId = session.client_reference_id, metadata = session.metadata || {}, paid = paidLines(session, catalog.phone.priceId, PHONE_NUMBER_UNIT_CENTS), line = paid?.line;
    const valid = session.mode === "payment" && session.livemode === expectedLive && validUserId(userId) && metadata.product === PHONE_PRODUCT && metadata.userId === userId && metadata.priceId === catalog.phone.priceId && Number(line?.quantity) === 1 && line?.price?.id === catalog.phone.priceId && line?.price?.product === catalog.phone.productId && line?.price?.currency === "usd" && Number(line?.price?.unit_amount) === PHONE_NUMBER_UNIT_CENTS && session.currency === "usd" && paid !== null;
    if (!valid) return null;
    const pending = await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, session.id), ConsistentRead: true })), item = pending.Item;
    return item?.sessionId?.S === session.id && item.product?.S === PHONE_PRODUCT && item.priceId?.S === catalog.phone.priceId && item.environment?.S === (expectedLive ? "live" : "test") ? { session, userId, product: PHONE_PRODUCT } : null;
  }

  async function loadVerifiedSyncNetworkSession(session, expectedLive) {
    const catalog = syncNetworkCatalog(expectedLive), environment = expectedLive ? "live" : "test";
    const userId = session.client_reference_id, metadata = session.metadata || {}, paid = paidLines(session, catalog.priceId, SYNC_NETWORK_NUMBER_UNIT_CENTS), line = paid?.line;
    const valid = session.mode === "payment" && session.livemode === expectedLive && validUserId(userId) && metadata.product === SYNC_NETWORK_PRODUCT && metadata.userId === userId && metadata.priceId === catalog.priceId && Number(line?.quantity) === 1 && line?.price?.id === catalog.priceId && (!catalog.productId || line?.price?.product === catalog.productId) && line?.price?.currency === "usd" && Number(line?.price?.unit_amount) === SYNC_NETWORK_NUMBER_UNIT_CENTS && session.currency === "usd" && paid !== null;
    if (!valid) return null;
    const pending = await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, session.id), ConsistentRead: true })), item = pending.Item;
    return item?.sessionId?.S === session.id && item.product?.S === SYNC_NETWORK_PRODUCT && item.priceId?.S === catalog.priceId && item.environment?.S === environment ? { session, userId, product: SYNC_NETWORK_PRODUCT } : null;
  }

  async function loadVerifiedAiEpkSession(session, expectedLive) {
    const userId = session.client_reference_id, metadata = session.metadata || {}, lines = Array.isArray(session.line_items?.data) ? session.line_items.data : [];
    const amounts = lines.map(line => Number(line?.amount_total)).sort((a, b) => a - b);
    const valid = session.mode === "payment" && session.livemode === expectedLive && validUserId(userId) && metadata.product === AI_EPK_PRODUCT && metadata.userId === userId && ["build", "redesign", "profile", "shop", "news"].includes(metadata.kind)
      && session.currency === "usd" && Number(session.amount_total) === AI_EPK_TOTAL_CENTS && lines.length === 2 && lines.every(line => Number(line?.quantity) === 1)
      && amounts[0] === AI_EPK_FEE_CENTS && amounts[1] === AI_EPK_PRICE_CENTS;
    if (!valid) return null;
    const pending = await db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, session.id), ConsistentRead: true })), item = pending.Item;
    return item?.sessionId?.S === session.id && item.product?.S === AI_EPK_PRODUCT && Number(item.amountCents?.N) === AI_EPK_TOTAL_CENTS && item.environment?.S === (expectedLive ? "live" : "test") && (item.kind?.S || "build") === metadata.kind ? { session, userId, product: AI_EPK_PRODUCT, kind: metadata.kind } : null;
  }

  // One build credit, plus the one free booking pitch send that comes with every paid AI EPK (owner 2026-11-16).
  // Its AI redesigns need no credit: as many as the artist wants, 3 every 24 hours (owner 2026-12-07; ai-limits.mjs).
  async function grantAiEpk(notification, verified) {
    const processedAt = nowIso();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :paid, paidAt = :paidAt, amountPaidCents = :amount", ConditionExpression: "#status <> :paid AND sessionId = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":paidAt": { S: processedAt }, ":amount": { N: String(verified.session.amount_total + (verified.session.taxCents || 0)) }, ":sessionId": { S: verified.session.id } } } },
        verified.kind === "news"
          ? { Update: { TableName: tableName, Key: aiNewsCreditsKey(verified.userId), UpdateExpression: "ADD purchased :one, available :one SET updatedAt = :at, lastSessionId = :sessionId", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: processedAt }, ":sessionId": { S: verified.session.id } } } }
          : verified.kind === "shop"
          ? { Update: { TableName: tableName, Key: { userId: { S: verified.userId }, tourId: { S: "AI_SHOP#CREDITS" } }, UpdateExpression: "ADD purchased :one SET updatedAt = :at, lastSessionId = :sessionId", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: processedAt }, ":sessionId": { S: verified.session.id } } } }
          : verified.kind === "profile"
          ? { Update: { TableName: tableName, Key: aiProfileCreditsKey(verified.userId), UpdateExpression: "ADD purchased :one SET updatedAt = :at, lastSessionId = :sessionId", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: processedAt }, ":sessionId": { S: verified.session.id } } } }
          : { Update: { TableName: tableName, Key: aiEpkCreditsKey(verified.userId), UpdateExpression: verified.kind === "redesign" ? "ADD redesigns :one, purchasedRedesigns :one SET updatedAt = :at, lastSessionId = :sessionId" : "ADD builds :one, purchasedBuilds :one SET updatedAt = :at, lastSessionId = :sessionId", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: processedAt }, ":sessionId": { S: verified.session.id } } } },
        ...(verified.kind !== "build" ? [] : [{ Update: { TableName: tableName, Key: creditKey(verified.userId), UpdateExpression: "ADD credits :one, includedCredits :one SET updatedAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: processedAt } } } }]),
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: verified.kind === "news" ? "ai_news_purchase" : verified.kind === "shop" ? "ai_shop_purchase" : verified.kind === "profile" ? "ai_profile_purchase" : verified.kind === "redesign" ? "ai_epk_redesign_purchase" : "ai_epk_purchase" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "1" }, status: { S: "settled" }, description: { S: verified.kind === "news" ? "AI newsletter by Sigmund (one newsletter)" : verified.kind === "shop" ? "AI shop (setup and 10 listings)" : verified.kind === "profile" ? "AI profile (Write it with AI)" : verified.kind === "redesign" ? "AI EPK redesign" : "AI EPK build, with 1 included booking pitch send (no cash value, not refundable on its own)" }, createdAt: { S: processedAt } } } }
      ] }));
    } catch (error) {
      const [duplicate, checkout] = await Promise.all([
        db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true })),
        db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), ConsistentRead: true }))
      ]);
      if (duplicate.Item || checkout.Item?.status?.S === "paid") return false; // a second Stripe event for a session already granted
      throw error;
    }
    return true;
  }

  async function loadVerifiedKnownSession(session, expectedLive) {
    if (session?.metadata?.product === AI_EPK_PRODUCT) return loadVerifiedAiEpkSession(session, expectedLive);
    if (session?.metadata?.product === CONTACT_PRODUCT) return loadVerifiedContactSession(session, expectedLive);
    if (session?.metadata?.product === PHONE_PRODUCT) return loadVerifiedPhoneSession(session, expectedLive);
    if (session?.metadata?.product === SYNC_NETWORK_PRODUCT) return loadVerifiedSyncNetworkSession(session, expectedLive);
    return loadVerifiedSession(session, expectedLive);
  }

  async function markCheckoutEvent(notification, verified, status) {
    const processedAt = nowIso();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :status, updatedAt = :updatedAt", ConditionExpression: "#status <> :paid", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": { S: status }, ":updatedAt": { S: processedAt }, ":paid": { S: "paid" } } } }
      ] }));
    } catch (error) { const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true })); if (!duplicate.Item) throw error; }
  }

  async function grantCredits(notification, verified) {
    const processedAt = nowIso(), priceId = stripeCatalog(verified.session.livemode).tour.priceId;
    const before = await db.send(new GetItemCommand({ TableName: tableName, Key: creditKey(verified.userId), ConsistentRead: true }));
    const usageAtPayment = Number(before.Item?.sentEmails?.N || 0) + Number(before.Item?.reservedCredits?.N || 0);
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :paid, paidAt = :paidAt, sentEmailsAtPayment = :usage, amountPaidCents = :amount", ConditionExpression: "#status <> :paid AND sessionId = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":paidAt": { S: processedAt }, ":sessionId": { S: verified.session.id }, ":usage": { N: String(usageAtPayment) }, ":amount": { N: String(Number(verified.session.amount_total || 0) + (verified.session.taxCents || 0)) } } } },
        { Update: { TableName: tableName, Key: creditKey(verified.userId), UpdateExpression: "ADD credits :quantity, purchasedCredits :quantity SET updatedAt = :updatedAt, lastSessionId = :sessionId", ExpressionAttributeValues: { ":quantity": { N: String(verified.quantity) }, ":updatedAt": { S: processedAt }, ":sessionId": { S: verified.session.id } } } },
        { Update: { TableName: tableName, Key: professionalKey(verified.userId), UpdateExpression: "SET #status = :active, paymentMethod = :stripe, paymentReference = :sessionId, priceId = :priceId, activatedAt = if_not_exists(activatedAt, :activatedAt), updatedAt = :activatedAt", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":active": { S: "active" }, ":stripe": { S: "stripe" }, ":sessionId": { S: verified.session.id }, ":priceId": { S: priceId }, ":activatedAt": { S: processedAt } } } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "purchase" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: String(verified.quantity) }, status: { S: "settled" }, description: { S: `${verified.quantity} booking email credits purchased` }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ] }));
    } catch (error) { const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true })); if (duplicate.Item) return false; throw error; }
    try { await onCreditsBought(verified.userId); } catch (error) { console.error("After buying booking credits", { reason: error?.name || "Error" }); } // the credits are theirs whatever happens here
    return true;
  }

  async function grantContactUnlock(notification, verified) {
    const processedAt = nowIso(), priceId = stripeCatalog(verified.session.livemode).contact.priceId;
    // A contact unlocked by another order while this one was being paid stays as it is; one that was refunded opens again.
    const owned = await activeUnlocks(verified.userId, verified.venueKeys);
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :paid, paidAt = :paidAt", ConditionExpression: "#status <> :paid AND sessionId = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":paidAt": { S: processedAt }, ":sessionId": { S: verified.session.id } } } },
        ...verified.venueKeys.filter(key => !owned.has(key)).map(key => ({ Put: { TableName: tableName, Item: { ...contactUnlockKey(verified.userId, key), venueKey: { S: key }, status: { S: "active" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, priceId: { S: priceId }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId) OR #status <> :active", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":active": { S: "active" } } } })),
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "contact_unlock" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "settled" }, description: { S: verified.venueKeys.length > 1 ? `${verified.venueKeys.length} booking contacts unlocked` : "Booking contact unlocked" }, venueKey: { S: verified.venueKey }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ] }));
    } catch (error) { const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true })); if (duplicate.Item) return false; throw error; }
    return true;
  }

  async function grantPhoneEntitlement(notification, verified) {
    const processedAt = nowIso(), priceId = stripeCatalog(verified.session.livemode).phone.priceId;
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :paid, paidAt = :paidAt", ConditionExpression: "#status <> :paid AND sessionId = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":paidAt": { S: processedAt }, ":sessionId": { S: verified.session.id } } } },
        { Put: { TableName: tableName, Item: { ...phoneEntitlementKey(verified.userId), status: { S: "pending_provisioning" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, priceId: { S: priceId }, purchasedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "phone_activation_purchase" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "pending_provisioning" }, description: { S: "DANZSTAK phone activation purchased; provider provisioning pending" }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ] }));
    } catch (error) { const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true })); if (duplicate.Item) return false; throw error; }
    return true;
  }

  async function recordDuplicateSyncNetworkPurchase(notification, verified, entitlement) {
    const processedAt = nowIso();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt }, status: { S: "duplicate_purchase_review" } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :paid, paidAt = :paidAt, duplicatePurchase = :duplicate", ConditionExpression: "#status <> :paid AND sessionId = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":paidAt": { S: processedAt }, ":duplicate": { BOOL: true }, ":sessionId": { S: verified.session.id } } } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "sync_network_alias_duplicate_purchase" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "manual_refund_required" }, description: { S: "Duplicate DanzStak Network number purchase requires refund review" }, alias: { S: entitlement.alias.S }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ] }));
    } catch (error) {
      const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true }));
      if (!duplicate.Item) throw error;
    }
    return { granted: false, alias: entitlement.alias.S, duplicatePurchase: true };
  }

  async function grantSyncNetworkEntitlement(notification, verified) {
    const existing = await db.send(new GetItemCommand({ TableName: tableName, Key: syncNetworkEntitlementKey(verified.userId), ConsistentRead: true }));
    if (existing.Item?.status?.S === "active" && validSyncNetworkAlias(existing.Item?.alias?.S)) return recordDuplicateSyncNetworkPurchase(notification, verified, existing.Item);
    const processedAt = nowIso();
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const alias = String(aliasGenerator()).toUpperCase();
      if (!validSyncNetworkAlias(alias)) throw new Error("DanzStak Network alias generator returned an invalid value");
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
          { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :paid, paidAt = :paidAt", ConditionExpression: "#status <> :paid AND sessionId = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":paidAt": { S: processedAt }, ":sessionId": { S: verified.session.id } } } },
          { Put: { TableName: tableName, Item: { ...syncNetworkAliasKey(alias), alias: { S: alias }, ownerUserId: { S: verified.userId }, status: { S: "active" }, assignedAt: { S: processedAt }, paymentReference: { S: verified.session.id } }, ConditionExpression: "attribute_not_exists(userId) AND attribute_not_exists(tourId)" } },
          { Put: { TableName: tableName, Item: { ...syncNetworkEntitlementKey(verified.userId), alias: { S: alias }, status: { S: "active" }, network: { S: "sync_only" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, priceId: { S: syncNetworkCatalog(verified.session.livemode === true).priceId }, purchasedAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId) AND attribute_not_exists(tourId)" } },
          { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "sync_network_alias_purchase" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "active" }, description: { S: "DanzStak Network number assigned for SYNC-only use" }, alias: { S: alias }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
        ] }));
        return { granted: true, alias, duplicatePurchase: false };
      } catch (error) {
        const processed = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true }));
        if (processed.Item) {
          const entitlement = await db.send(new GetItemCommand({ TableName: tableName, Key: syncNetworkEntitlementKey(verified.userId), ConsistentRead: true }));
          return { granted: false, alias: validSyncNetworkAlias(entitlement.Item?.alias?.S) ? entitlement.Item.alias.S : "", duplicatePurchase: false };
        }
        const collision = await db.send(new GetItemCommand({ TableName: tableName, Key: syncNetworkAliasKey(alias), ConsistentRead: true }));
        if (collision.Item) continue;
        throw error;
      }
    }
    throw new Error("Could not allocate a unique DanzStak Network number");
  }

  async function recordRefundReview(notification, verified, charge) {
    const processedAt = nowIso();
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt }, status: { S: "partial_refund_review" } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "partial_refund" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "manual_review" }, description: { S: `Partial Stripe refund requires review (${Number(charge.amount_refunded || 0)} of ${Number(charge.amount || 0)} cents)` }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ] }));
    } catch (error) { const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true })); if (!duplicate.Item) throw error; }
  }

  async function revokeRefundedPurchase(notification, verified) {
    const processedAt = nowIso(), items = [
      { Put: { TableName: tableName, Item: { ...eventKey(notification.id), sessionId: { S: verified.session.id }, eventType: { S: notification.type }, processedAt: { S: processedAt }, status: { S: "refunded" } }, ConditionExpression: "attribute_not_exists(userId)" } },
      { Update: { TableName: tableName, Key: checkoutKey(verified.userId, verified.session.id), UpdateExpression: "SET #status = :refunded, refundedAt = :refundedAt", ConditionExpression: "#status = :paid", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":refunded": { S: "refunded" }, ":refundedAt": { S: processedAt }, ":paid": { S: "paid" } } } }
    ];
    if (verified.product === CONTACT_PRODUCT) {
      // Only the contacts this order opened; one that another order paid for stays open.
      const held = await Promise.all(verified.venueKeys.map(key => db.send(new GetItemCommand({ TableName: tableName, Key: contactUnlockKey(verified.userId, key), ConsistentRead: true }))));
      const unlocks = verified.venueKeys.filter((key, index) => held[index].Item?.paymentReference?.S === verified.session.id);
      items.push(
        ...unlocks.map(key => ({ Update: { TableName: tableName, Key: contactUnlockKey(verified.userId, key), UpdateExpression: "SET #status = :refunded, refundedAt = :refundedAt", ConditionExpression: "paymentReference = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":refunded": { S: "refunded" }, ":refundedAt": { S: processedAt }, ":sessionId": { S: verified.session.id } } } })),
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "contact_unlock_refund" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "refunded" }, description: { S: "Booking contact unlock refunded and access removed" }, venueKey: { S: verified.venueKey }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      );
    } else if (verified.product === PHONE_PRODUCT) {
      items.push(
        { Update: { TableName: tableName, Key: phoneEntitlementKey(verified.userId), UpdateExpression: "SET #status = :refunded, refundedAt = :refundedAt, provisioningActionRequired = :required", ConditionExpression: "paymentReference = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":refunded": { S: "refunded" }, ":refundedAt": { S: processedAt }, ":required": { BOOL: true }, ":sessionId": { S: verified.session.id } } } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "phone_activation_refund" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "refunded" }, description: { S: "Phone activation payment refunded; provider follow-up required" }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      );
    } else if (verified.product === AI_EPK_PRODUCT && verified.kind === "news") {
      // An AI newsletter counts as used once Sigmund's first draft of it was made (Terms 8A); before that a refund takes it back.
      const news = await db.send(new GetItemCommand({ TableName: tableName, Key: aiNewsCreditsKey(verified.userId), ConsistentRead: true }));
      const unused = Number(news.Item?.available?.N || 0) >= 1;
      if (unused) items.push({ Update: { TableName: tableName, Key: aiNewsCreditsKey(verified.userId), UpdateExpression: "ADD available :minus, refunded :one SET updatedAt = :at", ConditionExpression: "available >= :one", ExpressionAttributeValues: { ":minus": { N: "-1" }, ":one": { N: "1" }, ":at": { S: processedAt } } } });
      items.push({ Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: unused ? "ai_news_refund" : "ai_news_refund_after_draft" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: unused ? "-1" : "0" }, status: { S: "settled" }, createdAt: { S: processedAt } } } });
    } else if (verified.product === AI_EPK_PRODUCT && verified.kind === "shop") {
      // AI shop: a refund takes the purchase back only while none of it was used (Terms 8A).
      const shop = await db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: verified.userId }, tourId: { S: "AI_SHOP#CREDITS" } }, ConsistentRead: true }));
      const n = field => Number(shop.Item?.[field]?.N || 0), bought = Math.max(0, n("purchased") - n("refunded"));
      const unused = bought > 0 && bought * 10 - n("listingsUsed") >= 10 && (bought > 1 || n("setupDrafts") === 0);
      if (unused) items.push({ Update: { TableName: tableName, Key: { userId: { S: verified.userId }, tourId: { S: "AI_SHOP#CREDITS" } }, UpdateExpression: "ADD refunded :one SET updatedAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: processedAt } } } });
      items.push({ Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: unused ? "ai_shop_refund" : "ai_shop_refund_after_draft" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: unused ? "-1" : "0" }, status: { S: "settled" }, createdAt: { S: processedAt } } } });
    } else if (verified.product === AI_EPK_PRODUCT && verified.kind === "profile") {
      // Write it with AI counts as used once a draft was generated (Terms 8A); before that a refund takes it back.
      const profile = await db.send(new GetItemCommand({ TableName: tableName, Key: aiProfileCreditsKey(verified.userId), ConsistentRead: true }));
      const unused = !(Number(profile.Item?.drafts?.N || 0) > 0);
      if (unused) items.push({ Update: { TableName: tableName, Key: aiProfileCreditsKey(verified.userId), UpdateExpression: "ADD refunded :one SET updatedAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: processedAt } } } });
      items.push({ Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: unused ? "ai_profile_refund" : "ai_profile_refund_after_draft" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: unused ? "-1" : "0" }, status: { S: "settled" }, createdAt: { S: processedAt } } } });
    } else if (verified.product === AI_EPK_PRODUCT) {
      // No refund once a draft is produced (spec); a refund of an unused build takes the build and the included send back.
      const [buildsItem, sendsItem] = await Promise.all([
        db.send(new GetItemCommand({ TableName: tableName, Key: aiEpkCreditsKey(verified.userId), ConsistentRead: true })),
        db.send(new GetItemCommand({ TableName: tableName, Key: creditKey(verified.userId), ConsistentRead: true }))
      ]);
      const redesign = verified.kind === "redesign", counter = redesign ? "redesigns" : "builds";
      const unusedBuild = Number(buildsItem.Item?.[counter]?.N || 0) >= 1, unusedSend = !redesign && Number(sendsItem.Item?.credits?.N || 0) >= 1;
      // The 2 redesigns that came with an unused build go back with it (those still unused); includedRedesigns keeps the count straight.
      // A build bought before the free redesigns existed has no includedRedesigns yet: nothing of them to take back.
      const hadFree = !redesign && buildsItem.Item?.includedRedesigns?.N !== undefined;
      const freeLeft = !hadFree ? 0 : Math.min(AI_EPK_REDESIGNS_INCLUDED, Number(buildsItem.Item?.redesigns?.N || 0));
      const freeBack = !hadFree ? "" : `${freeLeft ? ", redesigns :minusFree" : ""}, includedRedesigns :minusIncluded`;
      const freeValues = !hadFree ? {} : { ":minusIncluded": { N: String(-AI_EPK_REDESIGNS_INCLUDED) }, ...(freeLeft ? { ":minusFree": { N: String(-freeLeft) } } : {}) };
      if (unusedBuild) items.push({ Update: { TableName: tableName, Key: aiEpkCreditsKey(verified.userId), UpdateExpression: `ADD ${counter} :minus, refunded${redesign ? "Redesigns" : "Builds"} :one${freeBack} SET updatedAt = :at`, ConditionExpression: `${counter} >= :one`, ExpressionAttributeValues: { ":minus": { N: "-1" }, ":one": { N: "1" }, ":at": { S: processedAt }, ...freeValues } } });
      if (unusedBuild && unusedSend) items.push({ Update: { TableName: tableName, Key: creditKey(verified.userId), UpdateExpression: "ADD credits :minus, includedCredits :minus SET updatedAt = :at", ConditionExpression: "credits >= :one", ExpressionAttributeValues: { ":minus": { N: "-1" }, ":one": { N: "1" }, ":at": { S: processedAt } } } });
      items.push({ Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: unusedBuild ? "ai_epk_refund" : "ai_epk_refund_after_draft" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: unusedBuild ? "-1" : "0" }, status: { S: "settled" }, createdAt: { S: processedAt } } } });
    } else if (verified.product === SYNC_NETWORK_PRODUCT) {
      const entitlement = await db.send(new GetItemCommand({ TableName: tableName, Key: syncNetworkEntitlementKey(verified.userId), ConsistentRead: true }));
      const ownsEntitlement = entitlement.Item?.paymentReference?.S === verified.session.id && validSyncNetworkAlias(entitlement.Item?.alias?.S);
      if (ownsEntitlement) {
        items.push(
          { Update: { TableName: tableName, Key: syncNetworkEntitlementKey(verified.userId), UpdateExpression: "SET #status = :refunded, refundedAt = :refundedAt", ConditionExpression: "paymentReference = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":refunded": { S: "refunded" }, ":refundedAt": { S: processedAt }, ":sessionId": { S: verified.session.id } } } },
          { Update: { TableName: tableName, Key: syncNetworkAliasKey(entitlement.Item.alias.S), UpdateExpression: "SET #status = :retired, retiredAt = :retiredAt", ConditionExpression: "ownerUserId = :owner AND paymentReference = :sessionId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":retired": { S: "retired" }, ":retiredAt": { S: processedAt }, ":owner": { S: verified.userId }, ":sessionId": { S: verified.session.id } } } },
          { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "sync_network_alias_refund" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "refunded" }, description: { S: "DanzStak Network number refunded and retired" }, alias: { S: entitlement.Item.alias.S }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
        );
      } else {
        items.push({ Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "sync_network_alias_duplicate_refund" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: "0" }, status: { S: "refunded" }, description: { S: "Duplicate DanzStak Network number purchase refunded; active alias unchanged" }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } });
      }
    } else {
      items.push(
        { Update: { TableName: tableName, Key: creditKey(verified.userId), UpdateExpression: "ADD credits :minusQuantity, purchasedCredits :minusQuantity SET updatedAt = :updatedAt, lastRefundedSessionId = :sessionId", ExpressionAttributeValues: { ":minusQuantity": { N: String(-verified.quantity) }, ":updatedAt": { S: processedAt }, ":sessionId": { S: verified.session.id } } } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(verified.userId, processedAt, notification.id), entryType: { S: "purchase_refund" }, paymentMethod: { S: "stripe" }, paymentReference: { S: verified.session.id }, delta: { N: String(-verified.quantity) }, status: { S: "refunded" }, description: { S: `${verified.quantity} booking email credits refunded` }, createdAt: { S: processedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      );
      const professional = await db.send(new GetItemCommand({ TableName: tableName, Key: professionalKey(verified.userId), ConsistentRead: true }));
      if (professional.Item?.paymentReference?.S === verified.session.id) {
        items.push({ Update: { TableName: tableName, Key: professionalKey(verified.userId), UpdateExpression: "SET #status = :refunded, refundedAt = :refundedAt, updatedAt = :refundedAt", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":refunded": { S: "refunded" }, ":refundedAt": { S: processedAt } } } });
      }
    }
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: items }));
    } catch (error) {
      const duplicate = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true }));
      if (duplicate.Item) return false;
      throw error;
    }
    return true;
  }

  // Owner 2026-12-22: a purchase reaches the buyer by email, in SYNC and in the bell. The grant is already saved, so a
  // message that can't be sent never fails Stripe's event.
  async function tellBuyer(verified, product, quantity = 1) {
    try { await notifyPurchase({ userId: verified.userId, id: verified.session.id, product, quantity, at: new Date(clock()).toISOString(), test: verified.session.livemode !== true }); }
    catch (error) { console.error("Purchase notice failed", product, error?.name || "error"); }
  }

  async function webhook(event) {
    if (!paymentsAllowed()) return response(503, { error: "Tour Manager payment webhook is not configured." });
    const payload = rawBody(event), signature = event.headers?.["stripe-signature"] || event.headers?.["Stripe-Signature"];
    const webhookSecret = event?.rawPath === "/sync-network-number/stripe/webhook"
      ? env.STRIPE_SYNC_NETWORK_WEBHOOK_SECRET
      : env.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET;
    if (!payload || Buffer.byteLength(payload) > 65536 || !verifyStripeSignature(payload, signature, webhookSecret, clock())) return response(400, { error: "Invalid Stripe signature." });
    let notification; try { notification = JSON.parse(payload); } catch { return response(400, { error: "Invalid Stripe event." }); }
    if (!WEBHOOK_TYPES.has(notification.type)) return response(200, { received: true, ignored: true });
    const supplied = notification.data?.object;
    if (!/^evt_[a-zA-Z0-9]+$/.test(notification.id || "")) return response(400, { error: "Invalid Stripe event." });
    const processed = await db.send(new GetItemCommand({ TableName: tableName, Key: eventKey(notification.id), ConsistentRead: true }));
    if (processed.Item) return response(200, { received: true, duplicate: true });
    const expectedLive = liveKey();
    if (notification.livemode !== expectedLive) return response(400, { error: "Stripe environment mismatch." });
    if (notification.type === "charge.dispute.created") {
      if (!/^dp_[a-zA-Z0-9]+$/.test(supplied?.id || "") || !/^pi_[a-zA-Z0-9]+$/.test(supplied?.payment_intent || "")) return response(400, { error: "Invalid Stripe dispute event." });
      const sessions = await stripe(`/checkout/sessions?payment_intent=${encodeURIComponent(supplied.payment_intent)}&limit=2&expand%5B%5D=data.line_items`);
      const found = Array.isArray(sessions.data) && sessions.data.length === 1 ? sessions.data[0] : null, session = found ? await withCardCredit(found) : null;
      const verified = session ? await loadVerifiedKnownSession(session, expectedLive) : null;
      if (!verified) return response(200, { received: true, ignored: true });
      const revoked = await revokeRefundedPurchase(notification, verified);
      return response(200, { received: true, disputed: true, revoked });
    }
    if (notification.type === "charge.refunded" && supplied?.metadata?.danzstak_refund_policy === MEMBER_REFUND_POLICY) {
      await db.send(new PutItemCommand({ TableName: tableName, Item: { ...eventKey(notification.id), eventType: { S: notification.type }, processedAt: { S: nowIso() }, status: { S: "member_refund_settled" } }, ConditionExpression: "attribute_not_exists(userId)" })).catch(() => {});
      return response(200, { received: true, memberRefund: true });
    }
    if (notification.type === "charge.refunded") {
      if (!/^ch_[a-zA-Z0-9]+$/.test(supplied?.id || "") || !/^pi_[a-zA-Z0-9]+$/.test(supplied?.payment_intent || "") || supplied.currency !== "usd") return response(400, { error: "Invalid Stripe refund event." });
      const sessions = await stripe(`/checkout/sessions?payment_intent=${encodeURIComponent(supplied.payment_intent)}&limit=2&expand%5B%5D=data.line_items`);
      const found = Array.isArray(sessions.data) && sessions.data.length === 1 ? sessions.data[0] : null;
      // The checkout says whose payment it is; the charge decides only when Stripe has no checkout for it.
      if (marketplaceOrder(found ? found.metadata : Array.isArray(sessions.data) && !sessions.data.length ? supplied.metadata : null)) return response(200, { received: true, ignored: true });
      const session = found ? await withCardCredit(found) : null;
      const verified = session ? await loadVerifiedKnownSession(session, expectedLive) : null;
      // A charge only ever holds the card part; the credit part is never refunded (owner 2026-12-10).
      if (!verified || verified.session.payment_status !== "paid" || verified.session.status !== "complete" || Number(supplied.amount) !== Number(verified.session.cashTotal ?? verified.session.amount_total) || !Number.isInteger(Number(supplied.amount_refunded)) || Number(supplied.amount_refunded) < 1 || Number(supplied.amount_refunded) > Number(supplied.amount)) return response(409, { error: "No matching refundable DANZSTAK purchase." });
      if (verified.product === SYNC_NETWORK_PRODUCT && !await stripeAccountMatches()) return response(503, { error: "DanzStak payments are not connected to the approved Stripe account." });
      const feeDeductedRefund = supplied.metadata?.danzstak_refund_policy === FEE_DEDUCTED_REFUND_POLICY;
      if (Number(supplied.amount_refunded) !== Number(supplied.amount) && !feeDeductedRefund) {
        await recordRefundReview(notification, verified, supplied);
        return response(200, { received: true, refundReviewRequired: true, accessChanged: false });
      }
      const revoked = await revokeRefundedPurchase(notification, verified);
      return response(200, { received: true, refunded: revoked, duplicate: !revoked });
    }
    if (!/^cs_(?:test|live)_[a-zA-Z0-9]+$/.test(supplied?.id || "")) return response(400, { error: "Invalid Stripe event." });
    const fetched = await stripe(`/checkout/sessions/${encodeURIComponent(supplied.id)}?expand%5B%5D=line_items`);
    if (fetched.id !== supplied.id) return response(409, { error: "No matching Tour Manager checkout." });
    if (fetched.livemode === expectedLive && marketplaceOrder(fetched.metadata)) return response(200, { received: true, ignored: true });
    const session = await withCardCredit(fetched);
    if (!session) return response(409, { error: "No matching Tour Manager checkout." });
    const verified = await loadVerifiedKnownSession(session, expectedLive);
    if (!verified) return response(409, { error: "No matching Tour Manager checkout." });
    if (verified.product === SYNC_NETWORK_PRODUCT && !await stripeAccountMatches()) return response(503, { error: "DanzStak payments are not connected to the approved Stripe account." });
    if (notification.type === "checkout.session.completed" && verified.session.payment_status !== "paid") { await markCheckoutEvent(notification, verified, "awaiting_payment"); return response(200, { received: true, awaitingPayment: true }); }
    if (notification.type === "checkout.session.async_payment_failed" || notification.type === "checkout.session.expired") {
      await markCheckoutEvent(notification, verified, notification.type.endsWith("failed") ? "payment_failed" : "expired");
      if (cardCredit) await cardCredit.releaseFor(verified.userId, checkoutKey(verified.userId, verified.session.id)).catch(() => {});
      return response(200, { received: true, creditsIssued: 0 });
    }
    if (verified.session.payment_status !== "paid" || verified.session.status !== "complete") return response(409, { error: "Stripe has not verified a completed payment." });
    if (cardCredit && verified.session.creditCents) await cardCredit.spend(verified.userId, checkoutKey(verified.userId, verified.session.id), verified.session.creditCents);
    if (verified.product === CONTACT_PRODUCT) {
      const granted = await grantContactUnlock(notification, verified);
      if (granted) await tellBuyer(verified, "bookingContact", verified.venueKeys.length);
      return response(200, { received: true, contactUnlocked: granted, venueKey: verified.venueKey, duplicate: !granted });
    }
    if (verified.product === AI_EPK_PRODUCT) {
      const granted = await grantAiEpk(notification, verified);
      if (granted) await tellBuyer(verified, { redesign: "aiRedesign", profile: "aiProfile", shop: "aiShop", news: "aiNews" }[verified.kind] || "aiEpk");
      return response(200, { received: true, aiEpkBuildGranted: granted, kind: verified.kind, duplicate: !granted });
    }
    if (verified.product === PHONE_PRODUCT) {
      const granted = await grantPhoneEntitlement(notification, verified);
      if (granted) await tellBuyer(verified, "phone");
      return response(200, { received: true, phoneActivationEntitled: granted, provisioningStatus: "pending_provisioning", duplicate: !granted });
    }
    if (verified.product === SYNC_NETWORK_PRODUCT) {
      const assigned = await grantSyncNetworkEntitlement(notification, verified);
      if (assigned.granted) await tellBuyer(verified, "dsNumber");
      return response(200, { received: true, syncNetworkNumberAssigned: assigned.granted, alias: assigned.alias, duplicate: !assigned.granted, duplicatePurchase: assigned.duplicatePurchase });
    }
    const granted = await grantCredits(notification, verified);
    if (granted) await tellBuyer(verified, "bookingEmails", verified.quantity);
    return response(200, { received: true, creditsIssued: granted ? verified.quantity : 0, duplicate: !granted });
  }

  async function sendEmail(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    if (typeof sendBookingEmail !== "function") return response(503, { error: "Booking email delivery is not configured." }, headers);
    const body = parseBody(event), venueKey = String(body?.venueKey || "").trim(), to = String(body?.to || "").trim().toLowerCase(), subject = String(body?.subject || "").trim(), message = String(body?.message || "").trim(), id = String(body?.idempotencyKey || "").trim(), followUpTo = String(body?.followUpTo || "").trim(), template = ["band", "dj", "festival"].includes(String(body?.template)) ? String(body.template) : "custom";
    if (body?.artistApproved !== true) return response(400, { error: "Review the exact recipient and message, then approve this email before sending." }, headers);
    if (!venueKey || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || subject.length < 3 || subject.length > 180 || message.length < 20 || message.length > 5000 || !/^[a-zA-Z0-9_-]{16,100}$/.test(id) || followUpTo && !/^[a-zA-Z0-9_-]{16,100}$/.test(followUpTo)) return response(400, { error: "Choose a saved venue, reviewed email, subject, message, and valid send identifier." }, headers);
    // A real yes: to this address, this subject and these words, made at the tick on the page. One letter changed after it and there is no yes.
    if (!approved(body.approval, { to, subject, message }, clock())) return response(409, { error: "Open this email again, read it and approve it. Only the exact words you approved go out.", approve: true }, headers);
    const draft = aiLog && !hasLabel(message) ? await aiLog.draftOf(userId, message) : null;
    if (draft) return response(409, { error: "Open this email again, read it and approve it. Only the exact words you approved go out.", approve: true }, headers); // Sigmund's words without their line were never shown like that
    const [workspace, epkRecord] = await Promise.all([
      db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: BOOKING_WORKSPACE_KEY } }, ConsistentRead: true })),
      pitchEpkRecord(userId, id)
    ]);
    const sendGate = epkGate(epkRecord?.Item);
    if (!sendGate.ready) return response(409, { error: epkGateMessage(sendGate), epk: sendGate }, headers);
    // Task 20 (owner 2026-11-24: required): only a verified act pitches venues (server-side, not just the UI), checked before any credit is held.
    const artistCheck = typeof verifyArtist === "function" ? await verifyArtist({ userId, epkItem: epkRecord?.Item, purpose: "pitch" }) : null;
    if (artistCheck && !artistCheck.ok) return response(403, { error: artistCheck.message || "Verify your act before you pitch.", verification: artistCheck.status || "not_verified", hold: artistCheck.hold === true }, headers);
    let plan = {}; try { plan = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { plan = {}; }
    // the From name, the "Sent by … Verified artist on DanzStak" footer and the EPK card name
    // the act the verification check just passed (the pitched EPK's own act name), never the workspace's free-text name.
    const venue = (plan.venues || []).find(item => item?.venueKey === venueKey && (item.emails || []).some(email => String(email).toLowerCase() === to)), epk = String(plan.artist?.epk || "").trim();
    const artistName = String(artistCheck ? artistCheck.actName || "" : plan.artist?.name || "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!venue) return response(409, { error: "Save this venue and its public booking email to your account before sending." }, headers);
    const contactAccess = await db.send(new GetItemCommand({ TableName: tableName, Key: contactUnlockKey(userId, venueKey), ConsistentRead: true }));
    if (contactAccess.Item?.status?.S !== "active") return response(402, { error: "Unlock this venue's booking contact before sending." }, headers);
    if (!artistName) return response(409, { error: "Add your act name and save the booking workspace before sending." }, headers);
    if (!/^https:\/\//i.test(epk)) return response(409, { error: "Publish and save the artist EPK before sending." }, headers);
    if (typeof validateOutreachEpkLink === "function") {
      const validShare = await validateOutreachEpkLink({ userId, venueKey, outreachId: id, message });
      if (!validShare) return response(409, { error: "Preview a current private EPK link for this venue before sending." }, headers);
    } else if (!message.includes(epk)) return response(409, { error: "Publish and save the artist EPK, then include its exact public link in the reviewed email." }, headers);
    const key = sendKey(userId, id), existing = await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
    if (existing.Item) return response(existing.Item.status?.S === "sent" ? 200 : 202, { status: existing.Item.status?.S || "pending", duplicate: true, messageId: existing.Item.providerMessageId?.S || "" }, headers);
    const reservationMs = clock(), reservationSeconds = Math.floor(reservationMs / 1000), reservedAt = new Date(reservationMs).toISOString(), hourKey = outreachHourKey(userId, reservationMs), cooldownKey = recipientCooldownKey(userId, to);
    const footerToken = message.match(/https:\/\/danzstak\.com\/booking-opt-out\.html#token=([a-f0-9]{64})/)?.[1] || "";
    // Owner 2026-11-16: the reply notification needs the artist's account email (never shown to the venue).
    const artistEmail = await accountEmail(userId).then(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "")) ? String(value).toLowerCase() : "").catch(() => "");
    if (!footerToken || !message.includes(DANZSTAK_POSTAL_ADDRESS)) return response(409, { error: "Preview the required DanzStak postal and opt-out footer before sending." }, headers);
    const [hourlyResult, cooldownResult, suppressedResult, footerResult] = await Promise.all([
      db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#OUTREACH_HOUR#" } }, ConsistentRead: true, ScanIndexForward: false, Limit: 48 })),
      db.send(new GetItemCommand({ TableName: tableName, Key: cooldownKey, ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: suppressionKey(to), ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: optOutTokenKey(footerToken), ConsistentRead: true }))
    ]);
    const contact = await checkBookingContact({ to, suppressionItem: suppressedResult.Item, mailDomainProblem, nowMs: reservationMs });
    if (!contact.ok) return response(contact.reason === "dns_unavailable" ? 503 : 409, { error: contact.message, contact: contact.reason }, headers);
    const footerItem = footerResult.Item;
    if (!footerItem || footerItem.artistId?.S !== userId || footerItem.outreachId?.S !== id || footerItem.venueKey?.S !== venueKey || footerItem.recipientHash?.S !== normalizedRecipientHash(to) || Number(footerItem.expiresAt?.N || 0) <= reservationSeconds || (footerItem.followUpTo?.S || "") !== followUpTo) return response(409, { error: "Preview a current opt-out footer for this exact venue and recipient before sending." }, headers);
    let followUpSource;
    if (followUpTo) {
      followUpSource = (await db.send(new GetItemCommand({ TableName: tableName, Key: sendKey(userId, followUpTo), ConsistentRead: true }))).Item;
      const pitchSentAt = followUpSource?.sentAt?.S || followUpSource?.providerAcceptedAt?.S || followUpSource?.createdAt?.S || "", due = followUpDate(String(venue.booking?.followUp || ""), pitchSentAt), today = new Date(reservationMs).toISOString().slice(0, 10);
      if (!followUpSource || followUpSource.venueKey?.S !== venueKey || followUpSource.recipient?.S !== to || !due || due > today || !followUpEligible(pitchSentAt, reservationMs) || followUpSource.repliedAt?.S || followUpSource.followUpSendId?.S || !["sent", "delivered"].includes(followUpSource.status?.S || "")) return response(409, { error: "This follow-up is no longer eligible. Reload the booking thread before sending." }, headers);
    }
    const { previousHourCount, currentHourCount, total: recentOutreachCount } = outreachWindow(hourlyResult.Items, reservationMs);
    if (recentOutreachCount >= MAX_NEW_PITCHES_PER_24_HOURS) return response(429, { error: "You reached the 20 new booking pitches allowed in 24 hours. Try again after an earlier pitch leaves the window." }, headers);
    const cooldownUntil = Number(cooldownResult.Item?.nextAllowedAt?.N || 0);
    if (!followUpTo && cooldownUntil > reservationSeconds) return response(409, { error: "This booking contact was already pitched in the last 30 days. Continue the existing thread instead.", availableAt: new Date(cooldownUntil * 1000).toISOString() }, headers);
    const currentHourAllowance = MAX_NEW_PITCHES_PER_24_HOURS - previousHourCount, cooldownExpiresAt = reservationSeconds + BOOKING_CONTACT_COOLDOWN_SECONDS;
    // the venue's own opt-out and reply token is made here and goes only into the mailed copy; the member saw a draft
    // reference (footerToken) in the preview. The stored message keeps the reviewed text.
    const replyToken = randomBytes(32).toString("hex"), mailedMessage = message.replaceAll(footerToken, replyToken);
    try {
      const reservationItems = [
        { ConditionCheck: { TableName: tableName, Key: suppressionKey(to), ConditionExpression: SUPPRESSION_CLEAR_CONDITION, ExpressionAttributeValues: suppressionClearValues(reservationMs) } },
        { ConditionCheck: { TableName: tableName, Key: optOutTokenKey(footerToken), ConditionExpression: "artistId = :artistId AND outreachId = :outreachId AND venueKey = :venueKey AND recipientHash = :recipientHash AND expiresAt > :now", ExpressionAttributeValues: { ":artistId": { S: userId }, ":outreachId": { S: id }, ":venueKey": { S: venueKey }, ":recipientHash": { S: normalizedRecipientHash(to) }, ":now": { N: String(reservationSeconds) } } } },
        { Update: { TableName: tableName, Key: creditKey(userId), UpdateExpression: "ADD credits :minusOne, reservedCredits :one SET updatedAt = :updatedAt", ConditionExpression: "credits >= :one", ExpressionAttributeValues: { ":minusOne": { N: "-1" }, ":one": { N: "1" }, ":updatedAt": { S: reservedAt } } } },
        { Update: { TableName: tableName, Key: hourKey, UpdateExpression: "ADD sendCount :one SET updatedAt = :updatedAt, expiresAt = :expiresAt", ConditionExpression: "attribute_not_exists(sendCount) OR sendCount < :allowance", ExpressionAttributeValues: { ":one": { N: "1" }, ":allowance": { N: String(currentHourAllowance) }, ":updatedAt": { S: reservedAt }, ":expiresAt": { N: String(reservationSeconds + 31 * 86400) } } } },
        { Put: { TableName: tableName, Item: { ...key, ...(artistEmail ? { artistEmail: { S: artistEmail } } : {}), status: { S: "reserved" }, venueKey: { S: venueKey }, venueName: { S: String(venue.name || "Venue").slice(0, 160) }, artistName: { S: artistName.slice(0, 160) }, recipient: { S: to }, subject: { S: subject }, message: { S: message }, template: { S: template }, replyToken: { S: replyToken }, ...(followUpTo ? { followUpTo: { S: followUpTo } } : {}), artistApprovedAt: { S: reservedAt }, approvedPrint: { S: body.approval.print }, approvedAt: { S: new Date(Date.parse(body.approval.at)).toISOString() }, createdAt: { S: reservedAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Put: { TableName: tableName, Item: { ...optOutTokenKey(replyToken), artistId: { S: userId }, outreachId: { S: id }, venueKey: { S: venueKey }, recipientHash: { S: normalizedRecipientHash(to) }, ...(followUpTo ? { followUpTo: { S: followUpTo } } : {}), createdAt: { S: reservedAt }, expiresAt: { N: String(reservationSeconds + 400 * 86400) } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(userId, reservedAt, id), entryType: { S: "email_reservation" }, delta: { N: "-1" }, status: { S: "reserved" }, description: { S: `Booking email reserved for ${String(venue.name || "venue").slice(0, 160)}` }, createdAt: { S: reservedAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ];
      if (followUpTo) reservationItems.splice(4, 0, { Update: { TableName: tableName, Key: sendKey(userId, followUpTo), UpdateExpression: "SET followUpSendId = :sendId, followUpReservedAt = :at", ConditionExpression: "attribute_exists(userId) AND attribute_not_exists(followUpSendId) AND attribute_not_exists(repliedAt) AND (#status = :sent OR #status = :delivered)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":sendId": { S: id }, ":at": { S: reservedAt }, ":sent": { S: "sent" }, ":delivered": { S: "delivered" } } } });
      else reservationItems.splice(4, 0, { Put: { TableName: tableName, Item: { ...cooldownKey, recipientHash: { S: normalizedRecipientHash(to) }, venueKey: { S: venueKey }, sendId: { S: id }, createdAt: { S: reservedAt }, nextAllowedAt: { N: String(cooldownExpiresAt) }, expiresAt: { N: String(cooldownExpiresAt) } }, ConditionExpression: "attribute_not_exists(userId) OR nextAllowedAt <= :now", ExpressionAttributeValues: { ":now": { N: String(reservationSeconds) } } } });
      await db.send(new TransactWriteItemsCommand({ TransactItems: reservationItems }));
    } catch (error) {
      const [raced, latestHour, latestCooldown, latestCredit, latestFollowUpSource] = await Promise.all([
        db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true })),
        db.send(new GetItemCommand({ TableName: tableName, Key: hourKey, ConsistentRead: true })),
        db.send(new GetItemCommand({ TableName: tableName, Key: cooldownKey, ConsistentRead: true })),
        db.send(new GetItemCommand({ TableName: tableName, Key: creditKey(userId), ConsistentRead: true })),
        followUpTo ? db.send(new GetItemCommand({ TableName: tableName, Key: sendKey(userId, followUpTo), ConsistentRead: true })) : Promise.resolve({})
      ]);
      if (raced.Item) return response(202, { status: raced.Item.status?.S || "pending", duplicate: true }, headers);
      if (previousHourCount + Number(latestHour.Item?.sendCount?.N || 0) >= MAX_NEW_PITCHES_PER_24_HOURS) return response(429, { error: "You reached the 20 new booking pitches allowed in 24 hours. Try again after an earlier pitch leaves the window." }, headers);
      const nextAllowedAt = Number(latestCooldown.Item?.nextAllowedAt?.N || 0);
      if (!followUpTo && nextAllowedAt > reservationSeconds) return response(409, { error: "This booking contact was already pitched in the last 30 days. Continue the existing thread instead.", availableAt: new Date(nextAllowedAt * 1000).toISOString() }, headers);
      if (followUpTo && (latestFollowUpSource.Item?.followUpSendId?.S || latestFollowUpSource.Item?.repliedAt?.S)) return response(409, { error: latestFollowUpSource.Item.repliedAt?.S ? "This venue replied before the follow-up was sent. Continue the booking thread instead." : "The one allowed follow-up has already been prepared or sent." }, headers);
      if (Number(latestCredit.Item?.credits?.N || 0) < 1) return response(402, { error: "Not enough booking-email credits." }, headers);
      throw error;
    }
    let providerAccepted = false;
    try {
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: key, UpdateExpression: "SET #status = :sending, sendingAt = :at", ConditionExpression: "#status = :reserved", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":sending": { S: "sending" }, ":reserved": { S: "reserved" }, ":at": { S: nowIso() } } }));
      const delivery = await sendBookingEmail({ userId, sendId: id, artistName, venueName: venue.name, to, subject, message: mailedMessage, replyToken, verified: artistCheck?.ok === true, epkItem: epkRecord?.Item || null });
      if (!delivery?.messageId) throw new Error("Email provider did not accept the message");
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: key, UpdateExpression: "SET #status = :accepted, providerAcceptedAt = :at, providerMessageId = :messageId", ConditionExpression: "#status = :sending", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":accepted": { S: "provider_accepted" }, ":sending": { S: "sending" }, ":at": { S: nowIso() }, ":messageId": { S: delivery.messageId } } }));
      providerAccepted = true;
      const sentAt = nowIso();
      await aiLog?.out(userId, { place: "booking_email", words: `${subject}\n\n${message}`, yes: body.approval.at });
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: key, UpdateExpression: "SET #status = :sent, sentAt = :at", ConditionExpression: "#status = :accepted", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":sent": { S: "sent" }, ":accepted": { S: "provider_accepted" }, ":at": { S: sentAt } } } },
        { Put: { TableName: tableName, Item: { ...providerMessageKey(delivery.messageId), artistId: { S: userId }, sendId: { S: id }, recipientHash: { S: normalizedRecipientHash(to) }, createdAt: { S: sentAt } }, ConditionExpression: "attribute_not_exists(userId)" } },
        { Update: { TableName: tableName, Key: creditKey(userId), UpdateExpression: "ADD sentEmails :one, reservedCredits :minusOne SET updatedAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":minusOne": { N: "-1" }, ":at": { S: sentAt } } } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(userId, sentAt, `${id}-sent`), entryType: { S: "email_sent" }, delta: { N: "0" }, status: { S: "settled" }, description: { S: `Booking email sent to ${String(venue.name || "venue").slice(0, 160)}` }, createdAt: { S: sentAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
      ] }));
      return response(200, { status: "sent", messageId: delivery.messageId }, headers);
    } catch (error) {
      if (providerAccepted) return response(202, { status: "provider_accepted", message: "The provider accepted the email. Credit reconciliation is pending; this request will not send again." }, headers);
      const state = await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
      if (state.Item?.status?.S === "sending" && !state.Item?.providerMessageId?.S) {
        const restoredAt = nowIso();
        const restoreItems = [
          { Update: { TableName: tableName, Key: key, UpdateExpression: "SET #status = :restored, failedAt = :at", ConditionExpression: "#status = :sending", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":restored": { S: "restored" }, ":sending": { S: "sending" }, ":at": { S: restoredAt } } } },
          { Update: { TableName: tableName, Key: creditKey(userId), UpdateExpression: "ADD credits :one, reservedCredits :minusOne SET updatedAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":minusOne": { N: "-1" }, ":at": { S: restoredAt } } } },
          { Update: { TableName: tableName, Key: hourKey, UpdateExpression: "ADD sendCount :minusOne SET updatedAt = :at", ConditionExpression: "sendCount >= :one", ExpressionAttributeValues: { ":minusOne": { N: "-1" }, ":one": { N: "1" }, ":at": { S: restoredAt } } } },
          { Put: { TableName: tableName, Item: { ...ledgerKey(userId, restoredAt, `${id}-restore`), entryType: { S: "email_restored" }, delta: { N: "1" }, status: { S: "restored" }, description: { S: `Credit restored after ${String(venue.name || "venue").slice(0, 160)} email failed` }, createdAt: { S: restoredAt } }, ConditionExpression: "attribute_not_exists(userId)" } }
        ];
        if (followUpTo) restoreItems.splice(3, 0, { Update: { TableName: tableName, Key: sendKey(userId, followUpTo), UpdateExpression: "REMOVE followUpSendId, followUpReservedAt", ConditionExpression: "followUpSendId = :sendId", ExpressionAttributeValues: { ":sendId": { S: id } } } });
        else restoreItems.splice(3, 0, { Delete: { TableName: tableName, Key: cooldownKey, ConditionExpression: "sendId = :sendId", ExpressionAttributeValues: { ":sendId": { S: id } } } });
        await db.send(new TransactWriteItemsCommand({ TransactItems: restoreItems }));
      }
      return response(502, { error: "The email provider did not accept the booking email. Your credit was restored." }, headers);
    }
  }

  // Member refunds (owner policy 2026-11-15): only purchases with no service used since payment;
  // refund = price minus Stripe's fee; the member sees the exact amount and must accept it; refund issues immediately.
  async function refundQuoteFor(userId, sessionId) {
    if (!/^cs_(?:test|live)_[a-zA-Z0-9]+$/.test(sessionId)) return { refundable: false, reason: "Unknown purchase." };
    const [checkoutResult, creditResult] = await Promise.all([
      db.send(new GetItemCommand({ TableName: tableName, Key: checkoutKey(userId, sessionId), ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: tableName, Key: creditKey(userId), ConsistentRead: true }))
    ]);
    const item = checkoutResult.Item, credit = creditResult.Item || {};
    if (!item || item.product?.S || item.status?.S !== "paid") return { refundable: false, reason: item?.status?.S === "refunded" ? "This purchase was already refunded." : "This purchase can't be refunded." };
    if (!item.sentEmailsAtPayment?.N) return { refundable: false, reason: "This purchase can't be refunded in the app. Contact support@danzstak.com." };
    const quantity = Number(item.quantity?.N || 0), used = Number(credit.sentEmails?.N || 0) + Number(credit.reservedCredits?.N || 0);
    if (used > Number(item.sentEmailsAtPayment.N) || Number(credit.credits?.N || 0) < quantity) return { refundable: false, reason: "Booking emails were sent after this purchase, so it can't be refunded." };
    const session = await stripe(`/checkout/sessions/${encodeURIComponent(sessionId)}`);
    if (Number(item.creditCents?.N || 0) > 0 && session.payment_status === "no_payment_required") return { refundable: false, reason: "This was paid with DanzStak credit, which can't be refunded." };
    if (session.client_reference_id !== userId || session.payment_status !== "paid" || !/^pi_[a-zA-Z0-9]+$/.test(session.payment_intent || "")) return { refundable: false, reason: "This purchase can't be refunded." };
    const intent = await stripe(`/payment_intents/${encodeURIComponent(session.payment_intent)}?expand%5B%5D=latest_charge.balance_transaction`);
    const charge = intent.latest_charge || {}, paidCents = Number(charge.amount || 0), feeCents = Number(charge.balance_transaction?.fee), refundCents = paidCents - feeCents - Number(charge.amount_refunded || 0);
    if (!/^ch_[a-zA-Z0-9]+$/.test(charge.id || "") || !Number.isInteger(feeCents) || charge.disputed) return { refundable: false, reason: "This purchase can't be refunded in the app. Contact support@danzstak.com." };
    if (refundCents < 1) return { refundable: false, reason: "Nothing is left to refund after Stripe's processing fee." };
    return { refundable: true, quantity, paidCents, feeCents, refundCents, currency: "usd", paymentIntent: session.payment_intent, chargeId: charge.id, sentEmailsAtPayment: item.sentEmailsAtPayment.N };
  }

  async function refundPurchases(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const found = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#CHECKOUT#" } }, ScanIndexForward: false, Limit: 50 }));
    const purchases = (found.Items || []).filter(item => !item.product?.S && ["paid", "refunded"].includes(item.status?.S)).map(item => ({ sessionId: item.sessionId?.S, quantity: Number(item.quantity?.N || 0), status: item.status?.S, paidAt: item.paidAt?.S || "", amountPaidCents: Number(item.amountPaidCents?.N || 0) }));
    return response(200, { purchases }, headers);
  }

  async function refundQuote(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    if (!paymentsAllowed()) return response(503, { error: "Refunds are not available right now." }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const quote = await refundQuoteFor(userId, String(parseBody(event)?.sessionId || ""));
    const { paymentIntent, chargeId, sentEmailsAtPayment, ...visible } = quote;
    return response(200, visible, headers);
  }

  async function refundAccept(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return response(403, { error: "Forbidden origin" }, headers);
    if (!paymentsAllowed()) return response(503, { error: "Refunds are not available right now." }, headers);
    const userId = await authenticate(event);
    if (!validUserId(userId)) return response(401, { error: "Authentication required." }, headers);
    const body = parseBody(event), sessionId = String(body?.sessionId || "");
    if (body?.accept !== true) return response(400, { error: "Accept the refund amount to continue." }, headers);
    const quote = await refundQuoteFor(userId, sessionId);
    if (!quote.refundable) return response(409, { error: quote.reason }, headers);
    if (Number(body?.acceptedRefundCents) !== quote.refundCents) return response(409, { error: "The refund amount changed. Review the new amount.", refundCents: quote.refundCents, feeCents: quote.feeCents, paidCents: quote.paidCents }, headers);
    const at = nowIso(), id = `refund-${sessionId}`;
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: checkoutKey(userId, sessionId), UpdateExpression: "SET #status = :refunding, refundRequestedAt = :at, refundCents = :refund, stripeFeeCents = :fee", ConditionExpression: "#status = :paid", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":refunding": { S: "refunding" }, ":paid": { S: "paid" }, ":at": { S: at }, ":refund": { N: String(quote.refundCents) }, ":fee": { N: String(quote.feeCents) } } } },
        { Update: { TableName: tableName, Key: creditKey(userId), UpdateExpression: "ADD credits :minus, purchasedCredits :minus SET updatedAt = :at", ConditionExpression: "credits >= :quantity AND (attribute_not_exists(sentEmails) OR sentEmails <= :usage) AND (attribute_not_exists(reservedCredits) OR reservedCredits <= :zero)", ExpressionAttributeValues: { ":minus": { N: String(-quote.quantity) }, ":quantity": { N: String(quote.quantity) }, ":usage": { N: quote.sentEmailsAtPayment }, ":zero": { N: "0" }, ":at": { S: at } } } }
      ] }));
    } catch { return response(409, { error: "This purchase can't be refunded. Booking emails may have been sent." }, headers); }
    try {
      await stripe(`/charges/${encodeURIComponent(quote.chargeId)}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ "metadata[danzstak_refund_policy]": MEMBER_REFUND_POLICY }).toString() });
      const refund = await stripe("/refunds", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "idempotency-key": `danzstak-member-refund-${sessionId}` }, body: new URLSearchParams({ payment_intent: quote.paymentIntent, amount: String(quote.refundCents), "metadata[danzstak_refund_policy]": MEMBER_REFUND_POLICY, "metadata[userId]": userId }).toString() });
      if (!/^re_[a-zA-Z0-9]+$/.test(refund.id || "")) throw new Error("Stripe refund failed");
      const doneAt = nowIso();
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: checkoutKey(userId, sessionId), UpdateExpression: "SET #status = :refunded, refundedAt = :at, refundId = :refundId", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":refunded": { S: "refunded" }, ":at": { S: doneAt }, ":refundId": { S: refund.id } } } },
        { Put: { TableName: tableName, Item: { ...ledgerKey(userId, doneAt, id), entryType: { S: "purchase_refund" }, paymentMethod: { S: "stripe" }, paymentReference: { S: sessionId }, delta: { N: String(-quote.quantity) }, status: { S: "refunded" }, description: { S: `${quote.quantity} booking email credit${quote.quantity === 1 ? "" : "s"} refunded: $${(quote.refundCents / 100).toFixed(2)} back (Stripe fee $${(quote.feeCents / 100).toFixed(2)} kept)` }, createdAt: { S: doneAt } } } }
      ] }));
      return response(200, { refunded: true, refundCents: quote.refundCents, feeCents: quote.feeCents, quantity: quote.quantity }, headers);
    } catch (error) {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: checkoutKey(userId, sessionId), UpdateExpression: "SET #status = :paid", ConditionExpression: "#status = :refunding", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":refunding": { S: "refunding" } } } },
        { Update: { TableName: tableName, Key: creditKey(userId), UpdateExpression: "ADD credits :plus, purchasedCredits :plus", ExpressionAttributeValues: { ":plus": { N: String(quote.quantity) } } } }
      ] })).catch(() => {});
      return response(502, { error: "Stripe couldn't issue the refund. Nothing was changed; try again later." }, headers);
    }
  }

  // A checkout that Stripe refuses (or that never reaches Stripe) answers one translated line, never the
  // generic "Authentication service error". Nothing is stored before Stripe returns a session, so nothing was charged.
  async function guardedCheckout(event, start) {
    // The old review site still shows test prices and "No real money is charged", so it can't start a live payment.
    if (liveKey() && String(event?.headers?.origin || event?.headers?.Origin || "") === "https://review.danzstak.com") return response(403, { error: "This is an old test site. Open danzstak.com to buy." }, browserHeaders(event));
    try { return await start(event); }
    catch (error) {
      if (!error?.stripeFailure && !/^Stripe /.test(String(error?.message || "")) && error?.name !== "AbortError") throw error;
      if (!error?.stripeFailure) console.error("Stripe checkout failed", { errorName: error?.name || "Error" });
      return response(503, { error: PAYMENTS_UNAVAILABLE_MESSAGE, code: "payments_unavailable" }, browserHeaders(event));
    }
  }

  handle.sendBookingEmail = sendBookingEmail; // for the owner's one test pitch (gig-test.mjs)
  return handle;
  async function handle(event) {
    const providerResponse = await providerEvents(event);
    if (providerResponse) return providerResponse;
    const method = event?.requestContext?.http?.method, path = event?.rawPath;
    if (method === "POST" && ["/tour-manager/stripe/webhook", "/sync-network-number/stripe/webhook"].includes(path)) return webhook(event);
    if (method === "POST" && path === "/tour-manager/checkout") return guardedCheckout(event, checkout);
    if (method === "POST" && path === "/tour-manager/contact-unlock/checkout") return guardedCheckout(event, contactCheckout);
    if (method === "GET" && path === "/tour-manager/contact-unlocks") return contactUnlocks(event);
    if (method === "POST" && path === "/phone-number/checkout") return guardedCheckout(event, phoneCheckout);
    if (method === "GET" && path === "/phone-number/entitlement") return phoneEntitlement(event);
    if (method === "POST" && path === "/sync-network-number/checkout") return guardedCheckout(event, syncNetworkCheckout);
    if (method === "POST" && path === "/tour-manager/ai-epk/checkout") return guardedCheckout(event, aiEpkCheckout);
    if (method === "GET" && path === "/sync-network-number/entitlement") return syncNetworkEntitlement(event);
    if (method === "GET" && path === "/tour-manager/credits") return credits(event);
    if (method === "GET" && path === "/tour-manager/refunds") return refundPurchases(event);
    if (method === "POST" && path === "/tour-manager/refunds/quote") return refundQuote(event);
    if (method === "POST" && path === "/tour-manager/refunds/accept") return refundAccept(event);
    if (method === "GET" && path === "/tour-manager/outreach") return outreach(event);
    if (method === "POST" && path === "/tour-manager/outreach/preflight") return outreachPreflight(event);
    if (method === "POST" && path === "/tour-manager/opt-out") return optOut(event);
    if (method === "POST" && path === "/tour-manager/reply") return externalReply(event);
    if (method === "POST" && path === "/tour-manager/outreach/reply") return artistReply(event);
    if (method === "POST" && path === "/tour-manager/outreach/use-date") return useProposedDate(event);
    if (method === "POST" && path === "/tour-manager/outreach/use-status") return useVenueReplyStatus(event);
    if (method === "POST" && path === "/tour-manager/emails/send") return sendEmail(event);
    return null;
  };
}

export { normalizedRecipientHash, outreachHourKey, outreachWindow, recipientCooldownKey, suppressionKey, providerMessageKey, providerEventKey, optOutTokenHash, optOutFooter };
