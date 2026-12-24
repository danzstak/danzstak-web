// MEDIA-SAFETY, public words (owner 24 Dec 2026: "or selling drugs or somethin"). Public posts, comments on them and things
// for sale are read for someone SELLING drugs or sex, and for links to porn sites. Nothing is hidden or taken down for its
// words: the owner sees the words in Admin → Reports and decides. SYNC messages and posts for friends or a Tribe are never
// read here.
//
// Music is full of drug words (acid house, "Heroin", a song called Molly, codeine in a lyric), so a drug word alone is
// nothing. It takes an offer beside it: for sale, a price or an amount, "hit me up", delivery.
const SURE_DRUG = "cocaine|heroin|fentanyl|meth(?:amphetamine)?|mdma|ecstasy|ketamine|lsd|shrooms?|magic mushrooms?|xanax|oxycodone|oxycontin|percocets?|adderall|cocaina|eroina|marihuana|h[ée]ro[iï]ne|coca[iï]ne|coca[ií]na|hero[ií]na|mari[jh]uana|cannabis|weed";
// Slang that is also a name, a drink or a snack: it takes a sale and a way to reach the seller.
const SLANG = "coke|crack|molly|lean|xans?|percs?|addys?|shrooms|edibles|hash(?:ish)?|oxy|ghb|acid tabs?|dab carts?|thc (?:carts?|vapes?)|codeine|tramadol|beuh|champis";
const SALE = "for sale|in stock|on deck|got (?:the )?(?:best|good|fire)|sell(?:ing)?|deliver(?:y|ing)?|plug|vendo|vendiamo|in vendita|je vends|[aà] vendre|se vende|en venta|vendemos";
const OFFER = "for sale|in stock|on deck|got (?:the )?(?:best|good|fire)|(?:i(?:'m| am)?|we(?:'re| are)?) sell(?:ing)?|selling|i sell|we sell|we deliver|i deliver|delivery|discreet|discrete|shipping|plug|hmu|hit me up|dm (?:me|us|for)|text me|telegram|whatsapp|wickr|signal me|order now|best prices?|menu|vendo|vendiamo|in vendita|consegna|scrivimi|contattami|je vends|[aà] vendre|livraison|[eé]cris[- ]moi|se vende|en venta|vendemos|entrega|escr[ií]beme";
const AMOUNT = "\\b\\d+(?:[.,]\\d+)?\\s?(?:g|gr|grams?|grammi|grammes|gramos|oz|ounces?|eighths?|qp|kg|kilos?|mg|pills|tabs)\\b|(?:[$€£]\\s?\\d+|\\d+\\s?(?:[$€£]|usd|eur))";
const near = (a, b, gap) => new RegExp(`(?<![\\p{L}])(?:${a})(?![\\p{L}])[^]{0,${gap}}?(?<![\\p{L}\\d])(?:${b})(?![\\p{L}])|(?<![\\p{L}\\d])(?:${b})(?![\\p{L}])[^]{0,${gap}}?(?<![\\p{L}])(?:${a})(?![\\p{L}])`, "iu");
const OFFERED = near(SURE_DRUG, OFFER, 40), SLANG_SALE = near(SLANG, SALE, 25), PRICED = near(SURE_DRUG, AMOUNT, 25);
// What a band sells with a drug word on it: a record, a shirt, a ticket. An offer of one of these isn't an offer of drugs.
const BAND_GOODS = /\b(?:vinyl|lp|ep|cds?|cassettes?|tapes?|records?|albums?|single|merch|t-?shirts?|tees?|hood(?:ie|y|ies)|posters?|prints?|stickers?|patch(?:es)?|badges?|tickets?|tour|show|gig|song|track|lyrics?|maglia|maglietta|biglietti|dischi|disque|billets?|camisetas?|entradas?|disco)\b/i;
const HARD = /\b(?:dm|text|telegram|whatsapp|wickr|plug|discreet|discrete|grams?|gr|oz|ounces?|eighths?|qp|kilos?|consegna|livraison|entrega)\b/i;
const SEX = /\b(?:selling|sell|buy) (?:my )?(?:nudes|nude (?:pics|photos|videos))\b|\bescort (?:service|services|available)\b|\b(?:full service|happy ending)\b[^]{0,40}\b(?:dm|text|call|book|\$\d+)/i;
const PORN_LINK = /\b(?:pornhub|xvideos|xhamster|xnxx|redtube|youporn|onlyfans|chaturbate|stripchat|fansly|manyvids)\.com\b/i;

// What it might be, in one word, or "".
export function badOffer(value) {
  const text = String(value || "").normalize("NFKC").replace(/[\u200b-\u200f\u2060-\u2064]/g, "").slice(0, 5000);
  if (!text.trim()) return "";
  if (PORN_LINK.test(text)) return "porn-link";
  if (SEX.test(text)) return "sex";
  const found = OFFERED.test(text) || PRICED.test(text) || (SLANG_SALE.test(text) && HARD.test(text));
  if (!found) return "";
  if (BAND_GOODS.test(text) && !HARD.test(text)) return "";
  return "drugs";
}

// The public things to read, one shape for each: { id, kind, userId, text, link }.
export const postWords = row => row?.audience?.S === "public" && !row.groupId?.S && !row.sharedPostId?.S && row.postId?.S && row.content?.S
  ? { id: `post:${row.postId.S}`, kind: "post", postId: row.postId.S, userId: row.userId?.S || "", text: row.content.S } : null;
export const commentWords = (row, publicPosts) => row?.commentId?.S && publicPosts.has(row.postId?.S) && row.content?.S
  ? { id: `comment:${row.commentId.S}`, kind: "comment", postId: row.postId.S, commentId: row.commentId.S, userId: row.userId?.S || "", text: row.content.S } : null;
export const itemWords = row => row?.pk?.S === "BAZAAR" && row.productId?.S && row.status?.S === "published"
  ? { id: `item:${row.productId.S}`, kind: "item", postId: "", userId: row.ownerId?.S || "", text: `${row.title?.S || ""}\n${row.description?.S || ""}` } : null;
