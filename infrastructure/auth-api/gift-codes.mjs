// Gift codes (F24, spec 49 part 4; owner 2026-11-19: "I will need a couple AI Shop Manager, a few translations for SYNC
// and a few AI for EPK that I can distribute", "and 10 AI profile").
// - The owner makes single-use codes on the admin page (ops.mjs). A code grants exactly what that product grants when it
//   is bought, through the same balances the owner's Give credits uses (gifted* fields, so a refund never pays a gift back).
// - A code is 16 characters of Crockford's base 32 (digits and capitals without I, L, O and U), 80 bits, shown once when
//   made and stored only as a keyed hash (HMAC with a secret from Secrets Manager), so a leaked table can't be turned back into codes.
// - Redeeming needs a signed-in member. One code, one account, once. Ten tries an hour per account and per network.
// - A code is never written to a log in full: only its last four characters.
export const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CODE_LENGTH = 16;
export const GIFT_KINDS = Object.freeze({
  aiEpk: { product: "aiEpk", quantity: 1 },
  aiShop: { product: "aiShop", quantity: 1 },
  translation: { product: "translationMinutes", quantity: 30 },
  aiProfile: { product: "aiProfile", quantity: 1 },
  sigmund: { product: "sigmundQuestions", quantity: 20 }
});
export const MAX_BATCH = 25;
export const DEFAULT_DAYS = 60;
export const MAX_DAYS = 365;
export const TRIES_PER_HOUR = 10;
export const GIFT_PARTITION = "gift-codes";

// 16 symbols from the alphabet, each from its own random byte with rejection so every symbol is equally likely.
export function makeCode(randomBytes) {
  const size = CODE_ALPHABET.length, limit = 256 - (256 % size);
  let out = "";
  while (out.length < CODE_LENGTH) {
    for (const byte of randomBytes(32)) {
      if (byte < limit) out += CODE_ALPHABET[byte % size];
      if (out.length === CODE_LENGTH) break;
    }
  }
  return out;
}
export const formatCode = code => String(code).match(/.{1,4}/g).join("-");
// What a person types or pastes: any case, spaces and dashes ignored, and the letters people mix up read the way base 32
// reads them (O as 0, I and L as 1).
export function normalizeCode(input) {
  const code = String(input || "").toUpperCase().replace(/[\s-]+/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (code.length !== CODE_LENGTH) return "";
  for (const symbol of code) if (!CODE_ALPHABET.includes(symbol)) return "";
  return code;
}
export const codeTail = code => String(code).slice(-4);
export const GIFT_LINK = "https://danzstak.com/?gift=";

export function createGiftRedeem({ authenticate, corsHeaders, allowedOrigins, keyOf, readCode, redeem, countTry, giftPlan, balances, clock = Date.now, log = () => {} }) {
  const reply = (event, statusCode, body) => ({ statusCode, headers: { ...corsHeaders(event), "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) });
  return async function handle(event, method, path) {
    if (path !== "/gift/redeem") return null;
    if (method !== "POST") return reply(event, 405, { error: "Method not allowed." });
    const origin = event.headers?.origin || event.headers?.Origin || "";
    if (!allowedOrigins.has(origin)) return reply(event, 403, { error: "Forbidden." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(event, 401, { error: "Sign in to use a code." });
    let body = {};
    try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return reply(event, 400, { error: "Bad request." }); }
    // Every try counts, right or wrong, before the code is looked at.
    try { if (!await countTry(session.userId, event)) return reply(event, 429, { error: "Too many tries. Wait an hour and try again." }); }
    catch (error) { log("Gift code limit unavailable", error?.name || "Error"); return reply(event, 503, { error: "That didn't work just now. Try again in a minute." }); }
    const code = normalizeCode(body.code);
    if (!code) return reply(event, 400, { error: "That code doesn't work. Check it and try again." });
    let key;
    try { key = await keyOf(code); } catch (error) { log("Gift code key unavailable", error?.name || "Error"); return reply(event, 503, { error: "That didn't work just now. Try again in a minute." }); }
    const found = await readCode(key);
    const now = clock();
    const why = row => !row ? "That code doesn't work. Check it and try again."
      : row.state === "redeemed" ? "That code was already used."
      : row.state === "cancelled" ? "That code was cancelled."
      : !(Date.parse(row.expiresAt) > now) ? "That code has expired."
      : "";
    if (why(found)) return reply(event, 400, { error: why(found) });
    const kind = GIFT_KINDS[found.kind], plan = kind && giftPlan(kind.product, kind.quantity);
    if (!plan) return reply(event, 400, { error: "That code doesn't work. Check it and try again." });
    try { await redeem({ key, row: found, plan, accountId: session.userId, at: new Date(now).toISOString() }); }
    catch (error) {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") {
        const again = await readCode(key).catch(() => null);
        return reply(event, 409, { error: why(again) || "That code was already used." });
      }
      log("Gift code could not be redeemed", error?.name || "Error", codeTail(code));
      return reply(event, 503, { error: "That didn't work just now. Try again in a minute." });
    }
    let left = null;
    try { left = await balances(session.userId); } catch { /* the gift is in; the balance can be read later */ }
    return reply(event, 200, { redeemed: found.kind, product: plan.product, quantity: plan.quantity, balances: left });
  };
}
