// Owner 2026-12-07: "i tried to send translation credit to mary and she never recieved them". The minutes reached her
// account, but nothing told her. Every Give credits now also puts one notice in the member's bell, written in the same
// transaction as the credits, so a gift and its notice exist together or not at all. The browser words it in the
// member's language (feed-enhancements.js, kind "gift").
export const GIFT_NOTICE_TYPE = "gift";
// AI redesigns come with the AI EPK and aren't given on their own (owner 2026-12-07).
// "founding": the founding member gift (founding-gift.mjs), an AI EPK and an AI profile in one notice.
export const GIFT_NOTICE_PRODUCTS = Object.freeze(["aiEpk", "aiProfile", "aiShop", "bookingEmails", "translationMinutes", "signalSends", "sigmundQuestions", "founding"]);

export function giftNotice({ tableName, email, product, quantity, requestId, at }) {
  const address = String(email || "").trim().toLowerCase(), count = Number(quantity);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !GIFT_NOTICE_PRODUCTS.includes(product) || !Number.isInteger(count) || count < 1) return null;
  if (!/^[a-zA-Z0-9_-]{8,100}$/.test(String(requestId || ""))) return null;
  const createdAt = at || new Date().toISOString();
  return {
    TableName: tableName,
    Item: {
      userEmail: { S: address }, eventId: { S: `${GIFT_NOTICE_TYPE}#${requestId}` }, type: { S: GIFT_NOTICE_TYPE },
      product: { S: product }, quantity: { N: String(count) },
      createdAt: { S: createdAt }, read: { BOOL: false }, expiresAt: { N: String(Math.floor(Date.parse(createdAt) / 1000) + 90 * 86400) }
    },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}

// What the bell list sends the browser for a gift row: the product and how many, nothing else.
export function giftNoticeFields(item) {
  if (item?.type?.S !== GIFT_NOTICE_TYPE) return {};
  const product = GIFT_NOTICE_PRODUCTS.includes(item.product?.S) ? item.product.S : "";
  return { product, quantity: Math.max(1, Number(item.quantity?.N || 1)), name: "DanzStak", memberId: "", picture: "" };
}
