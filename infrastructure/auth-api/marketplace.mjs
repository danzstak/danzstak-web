import { createHash, randomUUID } from "node:crypto";
import { buyerFees } from "./fees.mjs";

const SECURITY_HEADERS = Object.freeze({
  "content-type": "application/json",
  "cache-control": "no-store",
  "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer"
});

const SHOP_NAME_MAX = 60;
const SHOP_DESCRIPTION_MAX = 500;
const PRODUCT_TITLE_MAX = 120;
const PRODUCT_DESCRIPTION_MAX = 2000;
const MAX_PRODUCT_CENTS = 5_000_000;
const MAX_SHIPPING_CENTS = 250_000;
const MAX_INVENTORY = 99_999;
const MAX_SHOP_PRODUCTS = 5_000;
const IMPORT_BATCH_MAX = 100;
const SOURCE_REF_MAX = 120;
const BAZAAR_PAGE_MAX = 60;
const OFFICIAL_OWNER = "official";
const PRODUCT_ID = /^[a-f0-9-]{36}$/i;
const MEMBER_ID = /^[A-Za-z0-9_-]{8,128}$/;

function response(statusCode, data, headers = {}) {
  return { statusCode, headers: { ...SECURITY_HEADERS, ...headers }, body: JSON.stringify(data) };
}

function parseBody(event) {
  try {
    const raw = event?.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event?.body || "{}";
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function boundedText(value, maximum, { required = false } = {}) {
  const text = String(value || "").trim().replace(/\r\n?/g, "\n");
  if ((required && !text) || text.length > maximum) return null;
  return text;
}

function positiveInteger(value, minimum, maximum) {
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum && number <= maximum ? number : null;
}

function safeImageUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (text.length > 2048) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function ownerKey(ownerId) {
  return ownerId === OFFICIAL_OWNER ? "STORE#OFFICIAL" : `SHOP#${ownerId}`;
}

function shopKey(ownerId) {
  return { pk: { S: ownerKey(ownerId) }, sk: { S: "META" } };
}

function productKey(ownerId, productId) {
  return { pk: { S: ownerKey(ownerId) }, sk: { S: `PRODUCT#${productId}` } };
}

function bazaarKey(productId) {
  return { pk: { S: "BAZAAR" }, sk: { S: `PRODUCT#${productId}` } };
}

function number(item, name) {
  const value = Number(item?.[name]?.N);
  return Number.isFinite(value) ? value : 0;
}

// Owner 2026-11-19: shops take photos from the member's phone (a cover, an album, product photos), not only https
// links. Stored as the member's own media keys (users/<owner prefix>/<uuid>.<ext>) and shown through short-lived
// signed URLs, like Tribe covers and post media.
let mediaSigner = () => "";
const SHOP_ALBUM_MAX = 60;
const signedKey = key => (key ? mediaSigner(key) || "" : "");
const clampPlace = (value, low, high, start) => { const n = Number(value); return Math.round(Math.max(low, Math.min(high, Number.isFinite(n) ? n : start)) * 100) / 100; };
const coverPlace = (item, field, low, high, start) => clampPlace(item?.[field]?.N ?? start, low, high, start);

function shopView(item, products, own) {
  return {
    memberId: item.ownerId?.S === OFFICIAL_OWNER ? "" : item.ownerId?.S || "",
    official: item.ownerId?.S === OFFICIAL_OWNER,
    name: item.name?.S || (item.ownerId?.S === OFFICIAL_OWNER ? "DanzStak Store" : "Shop"),
    description: item.description?.S || "",
    ...(item.aiWritten?.BOOL === true ? { aiWritten: true } : {}),
    status: item.status?.S || "draft",
    coverUrl: signedKey(item.coverKey?.S),
    // F12 Move to fit: where the storefront picture sits in its 16:7 box (x/y in percent, zoom 1-3).
    coverPosition: { x: coverPlace(item, "coverX", 0, 100, 50), y: coverPlace(item, "coverY", 0, 100, 50), zoom: coverPlace(item, "coverZoom", 1, 3, 1) },
    album: (item.albumKeys?.L || []).map(entry => entry?.S).filter(Boolean).map(key => own ? { key, url: signedKey(key) } : { url: signedKey(key) }),
    createdAt: item.createdAt?.S || "",
    updatedAt: item.updatedAt?.S || "",
    revision: own ? number(item, "revision") : undefined,
    products: products.map(product => productView(product, own))
  };
}

function productView(item, own) {
  const result = {
    id: String(item.sk?.S || "").replace(/^PRODUCT#/, ""),
    title: item.title?.S || "Product",
    description: item.description?.S || "",
    ...(item.aiWritten?.BOOL === true ? { aiWritten: true } : {}),
    imageUrl: item.imageKey?.S ? signedKey(item.imageKey.S) : item.imageUrl?.S || "",
    productType: item.productType?.S || "physical",
    priceCents: number(item, "priceCents"),
    shippingCents: number(item, "shippingCents"),
    danzstakFeeCents: marketplaceFeeCents(number(item, "priceCents")),
    sellerReceivesCents: number(item, "priceCents") + number(item, "shippingCents"),
    currency: item.currency?.S || "usd",
    available: number(item, "inventory") > 0 && item.status?.S === "published",
    createdAt: item.createdAt?.S || "",
    updatedAt: item.updatedAt?.S || ""
  };
  if (own) Object.assign(result, { inventory: number(item, "inventory"), status: item.status?.S || "draft", revision: number(item, "revision"), imageKey: item.imageKey?.S || "" });
  return result;
}

function bazaarProductView(item) {
  return {
    ...productView(item, false),
    memberId: item.ownerId?.S || "",
    shopName: item.shopName?.S || "Member shop"
  };
}

function cleanShop(body) {
  if (!body || typeof body !== "object") return null;
  const name = boundedText(body.name, SHOP_NAME_MAX, { required: true });
  const description = boundedText(body.description, SHOP_DESCRIPTION_MAX);
  const status = String(body.status || "draft");
  if (!name || description === null || !["draft", "published", "closed"].includes(status)) return null;
  return { name, description, status };
}

function cleanProduct(body) {
  if (!body || typeof body !== "object") return null;
  if (body.productType !== undefined && body.productType !== "physical") return null;
  const title = boundedText(body.title, PRODUCT_TITLE_MAX, { required: true });
  const description = boundedText(body.description, PRODUCT_DESCRIPTION_MAX);
  const imageUrl = safeImageUrl(body.imageUrl);
  const priceCents = positiveInteger(body.priceCents, 50, MAX_PRODUCT_CENTS);
  const shippingCents = positiveInteger(body.shippingCents ?? 0, 0, MAX_SHIPPING_CENTS);
  const inventory = positiveInteger(body.inventory, 0, MAX_INVENTORY);
  const status = String(body.status || "draft");
  if (!title || description === null || imageUrl === null || priceCents === null || shippingCents === null || shippingCents > priceCents || inventory === null || !["draft", "published", "sold_out"].includes(status)) return null;
  return { title, description, imageUrl, priceCents, shippingCents, inventory, status, productType: "physical", currency: "usd" };
}

function hasInflatedShipping(body) {
  const price = positiveInteger(body?.priceCents, 50, MAX_PRODUCT_CENTS);
  const shipping = positiveInteger(body?.shippingCents ?? 0, 0, MAX_SHIPPING_CENTS);
  return price !== null && shipping !== null && shipping > price;
}

// Moving Day (owner 2026-11-17): a shop moves its inventory from its own export.
// The same row moved twice gets the same id, so a retried batch never duplicates.
function importProductId(ownerId, sourceRef) {
  const hex = createHash("sha256").update(`moving-day\u0000${ownerId}\u0000${sourceRef}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${(8 + (parseInt(hex[16], 16) & 3)).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function cleanImport(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.items)) return null;
  if (!body.items.length || body.items.length > IMPORT_BATCH_MAX) return null;
  const status = String(body.status || "draft");
  if (!["draft", "published"].includes(status)) return null;
  const items = body.items.map((raw, index) => {
    const sourceRef = boundedText(raw?.sourceRef, SOURCE_REF_MAX, { required: true });
    const product = cleanProduct({ ...raw, status, productType: "physical" });
    if (!sourceRef || !/^[\w:.#/-]+$/.test(sourceRef)) return { index, error: "Missing or invalid row reference." };
    if (hasInflatedShipping(raw)) return { index, sourceRef, error: "Shipping costs more than the item." };
    if (!product) return { index, sourceRef, error: "Needs a title, a price of at least 0.50 and stock of 0 or more." };
    return { index, sourceRef, product };
  });
  return { status, items };
}

// Owner 2026-11-19: "the bazaar needs to have items mixed up from users, not one user's items then another's — scrambled",
// and F15f: never the same shop twice in a row. The browser sends one seed per visit, so "Show more" pages stay
// consistent. Identical to assets/scramble-by-seller.js (this package can't load files from assets/);
// test-bazaar-scrambled.cjs fails if the two copies differ.
// <scramble-by-seller>
function seededRandom(seed) {
  let h = 2166136261;
  for (const char of String(seed || "")) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
// Seeded shuffle, then deal the cards out shop by shop: each card goes to the shop with the most items left that is not
// one of the previous `gap` cards (2 = the card to its left and the one above it in the phone's 2-column grid), so a
// shop never sits next to itself while another shop still has items. Same seed, same order; never paid, never ranked.
function scrambleBySeller(items, seed, gap = 2) {
  const random = seededRandom(seed), shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) { const swap = Math.floor(random() * (index + 1)); [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]]; }
  const shopOf = item => String(item.memberId || item.shopName || "").trim().toLowerCase();
  const queues = new Map();
  for (const item of shuffled) { const key = shopOf(item); if (!queues.has(key)) queues.set(key, []); queues.get(key).push(item); }
  const order = [...queues.keys()], out = [];
  while (out.length < shuffled.length) {
    const recent = out.slice(-gap).map(shopOf), last = recent[recent.length - 1];
    let pick = null, pickRank = null;
    for (const key of order) {
      const left = queues.get(key).length;
      if (!left) continue;
      const rank = [key === last ? 2 : recent.includes(key) ? 1 : 0, -left];
      if (!pickRank || rank[0] < pickRank[0] || (rank[0] === pickRank[0] && rank[1] < pickRank[1])) { pick = key; pickRank = rank; }
    }
    out.push(queues.get(pick).shift());
  }
  return out;
}
// </scramble-by-seller>
export { scrambleBySeller };

// Task 12: the buyer pays DanzStak's fee on top of the item price (never on shipping); the seller keeps the full price.
export function marketplaceFeeCents(subtotalCents) {
  return buyerFees(subtotalCents);
}

export function createMarketplace({ db, commands, authenticate, corsHeaders, tableName, env = process.env, clock = Date.now, mediaOwnerPrefix = async () => "", signMedia = () => "", aiWrote = async () => false }) {
  mediaSigner = signMedia;
  // A photo key the member may use: their own upload, an image type. "" clears the field.
  async function ownImageKey(id, value) {
    if (value === "") return "";
    const prefix = await mediaOwnerPrefix(id);
    const key = String(value || "");
    return prefix && new RegExp(`^users/${prefix}/[a-f0-9-]{36}\\.(jpg|png|webp|gif)$`).test(key) ? key : null;
  }
  const { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand } = commands;
  const browserHeaders = event => corsHeaders(event?.headers?.origin || event?.headers?.Origin);
  const nowIso = () => new Date(clock()).toISOString();
  const admins = new Set(String(env.MARKETPLACE_ADMIN_USER_IDS || "").split(",").map(value => value.trim()).filter(Boolean));

  async function userId(event) {
    const value = await authenticate(event);
    return MEMBER_ID.test(String(value || "")) ? String(value) : "";
  }

  async function requireMutation(event) {
    const headers = browserHeaders(event);
    if (!headers?.["access-control-allow-origin"]) return { error: response(403, { error: "Forbidden origin" }, headers) };
    const id = await userId(event);
    if (!id) return { error: response(401, { error: "Authentication required." }, headers) };
    return { headers, id };
  }

  // Shops can hold thousands of records after Moving Day, so read every page.
  async function queryProducts(pk, maximum = MAX_SHOP_PRODUCTS + 500) {
    const items = [];
    let ExclusiveStartKey;
    do {
      const result = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "pk = :pk AND begins_with(sk, :product)", ExpressionAttributeValues: { ":pk": { S: pk }, ":product": { S: "PRODUCT#" } }, ConsistentRead: true, Limit: 500, ...(ExclusiveStartKey ? { ExclusiveStartKey } : {}) }));
      items.push(...(result.Items || []));
      ExclusiveStartKey = result.LastEvaluatedKey;
    } while (ExclusiveStartKey && items.length < maximum);
    return items;
  }

  async function records(ownerId) {
    const [shopResult, products] = await Promise.all([
      db.send(new GetItemCommand({ TableName: tableName, Key: shopKey(ownerId), ConsistentRead: true })),
      queryProducts(ownerKey(ownerId))
    ]);
    return { shop: shopResult.Item, products: products.filter(item => item.status?.S !== "archived") };
  }

  function bazaarProjection(shop, product) {
    return {
      ...bazaarKey(product.productId?.S || String(product.sk?.S || "").replace(/^PRODUCT#/, "")),
      entityType: { S: "bazaar_product" },
      ownerId: product.ownerId,
      productId: product.productId,
      shopName: shop.name,
      title: product.title,
      description: product.description,
      ...(product.aiWritten ? { aiWritten: product.aiWritten } : {}),
      imageUrl: product.imageUrl,
      ...(product.imageKey?.S ? { imageKey: product.imageKey } : {}),
      productType: product.productType,
      priceCents: product.priceCents,
      shippingCents: product.shippingCents,
      inventory: product.inventory,
      currency: product.currency,
      status: product.status,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt
    };
  }

  function bazaarMutation(shop, product) {
    const visible = shop?.status?.S === "published" && product?.status?.S === "published" && number(product, "inventory") > 0;
    return visible
      ? { Put: { TableName: tableName, Item: bazaarProjection(shop, product) } }
      : { Delete: { TableName: tableName, Key: bazaarKey(product.productId?.S || String(product.sk?.S || "").replace(/^PRODUCT#/, "")) } };
  }

  async function syncBazaar(shop, products) {
    if (shop.ownerId?.S === OFFICIAL_OWNER || !products.length) return;
    for (let index = 0; index < products.length; index += 25) {
      const batch = products.slice(index, index + 25).map(product => bazaarMutation(shop, product));
      await db.send(new TransactWriteItemsCommand({ TransactItems: batch }));
    }
  }

  async function readBazaar(event) {
    const headers = browserHeaders(event);
    const query = event?.queryStringParameters || {};
    const term = String(query.q || "").trim().toLocaleLowerCase().slice(0, 80);
    const offset = Math.max(0, Math.min(Number.parseInt(query.offset, 10) || 0, 100_000));
    const limit = Math.max(1, Math.min(Number.parseInt(query.limit, 10) || BAZAAR_PAGE_MAX, BAZAAR_PAGE_MAX));
    let all = (await queryProducts("BAZAAR", 20_000)).map(bazaarProductView)
      .filter(item => !term || `${item.title} ${item.description} ${item.shopName}`.toLocaleLowerCase().includes(term))
      .sort((left, right) => String(right.updatedAt).localeCompare(String(left.updatedAt)) || String(left.id).localeCompare(String(right.id)));
    const seed = String(query.seed || "").replace(/[^a-z0-9]/gi, "").slice(0, 32);
    if (!term) all = scrambleBySeller(all, seed || new Date(clock()).toISOString().slice(0, 13));
    const products = all.slice(offset, offset + limit);
    return response(200, { products, total: all.length, nextOffset: offset + products.length < all.length ? offset + products.length : null }, headers);
  }

  async function readBazaarProduct(event, productId) {
    const headers = browserHeaders(event);
    if (!PRODUCT_ID.test(productId)) return response(400, { error: "Valid product required." }, headers);
    const result = await db.send(new GetItemCommand({ TableName: tableName, Key: bazaarKey(productId), ConsistentRead: true }));
    if (!result.Item) return response(404, { error: "This product is no longer available." }, headers);
    // STRIPE-LIVE: the item page shows the test-card note only while the marketplace runs in test mode.
    return response(200, { product: bazaarProductView(result.Item), testMode: env.MARKETPLACE_PAYOUTS_LIVE !== "approved" }, headers);
  }

  async function readShop(event, requestedOwner = "") {
    const headers = browserHeaders(event);
    const signedIn = await userId(event);
    const ownerId = requestedOwner || signedIn;
    if (!ownerId || (ownerId !== OFFICIAL_OWNER && !MEMBER_ID.test(ownerId))) return response(400, { error: "Valid shop owner required." }, headers);
    const own = ownerId !== OFFICIAL_OWNER && signedIn === ownerId;
    const { shop, products } = await records(ownerId);
    if (!shop || (!own && shop.status?.S !== "published")) return response(404, { error: "Shop not found." }, headers);
    const visible = own ? products : products.filter(item => item.status?.S === "published");
    return response(200, { shop: shopView(shop, visible, own) }, headers);
  }

  async function saveShop(event) {
    const access = await requireMutation(event);
    if (access.error) return access.error;
    const body = cleanShop(parseBody(event));
    if (!body) return response(400, { error: `Shop name is required and must be at most ${SHOP_NAME_MAX} characters.` }, access.headers);
    const key = shopKey(access.id);
    const existing = await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
    const at = nowIso(), revision = number(existing.Item, "revision") + 1;
    const request = parseBody(event) || {};
    let coverKey = existing.Item?.coverKey?.S || "";
    if (request.coverKey !== undefined) {
      coverKey = await ownImageKey(access.id, request.coverKey);
      if (coverKey === null) return response(400, { error: "Choose a cover photo you uploaded." }, access.headers);
    }
    // Every shop has its album (owner 2026-11-19: "when a user creates a shop they get a shop album").
    let albumKeys = (existing.Item?.albumKeys?.L || []).map(entry => entry?.S).filter(Boolean);
    if (request.albumKeys !== undefined) {
      if (!Array.isArray(request.albumKeys) || request.albumKeys.length > SHOP_ALBUM_MAX) return response(400, { error: `A shop album holds up to ${SHOP_ALBUM_MAX} photos.` }, access.headers);
      const checked = [];
      for (const value of [...new Set(request.albumKeys.map(String))]) {
        const ok = await ownImageKey(access.id, value);
        if (!ok) return response(400, { error: "Choose album photos you uploaded." }, access.headers);
        checked.push(ok);
      }
      albumKeys = checked;
    }
    // Where the storefront picture sits (F12). A new picture starts centred unless the seller placed it; no picture, no place.
    const coverChanged = coverKey !== (existing.Item?.coverKey?.S || "");
    const place = {};
    for (const [field, low, high, start] of [["coverX", 0, 100, 50], ["coverY", 0, 100, 50], ["coverZoom", 1, 3, 1]]) {
      const kept = coverChanged ? start : coverPlace(existing.Item, field, low, high, start);
      const value = request[field] !== undefined && request[field] !== null && request[field] !== "" ? clampPlace(request[field], low, high, kept) : kept;
      if (coverKey) place[field] = { N: String(value) };
    }
    const item = { ...key, entityType: { S: "shop" }, ownerId: { S: access.id }, name: { S: body.name }, description: { S: body.description }, ...(await aiWrote(access.id, [body.description]) ? { aiWritten: { BOOL: true } } : {}), status: { S: body.status }, revision: { N: String(revision) }, createdAt: existing.Item?.createdAt || { S: at }, updatedAt: { S: at }, ...(coverKey ? { coverKey: { S: coverKey }, ...place } : {}), albumKeys: { L: albumKeys.map(value => ({ S: value })) } };
    await db.send(new PutItemCommand({ TableName: tableName, Item: item }));
    const products = (await queryProducts(ownerKey(access.id))).filter(product => product.status?.S !== "archived");
    await syncBazaar(item, products);
    return response(existing.Item ? 200 : 201, { shop: shopView(item, [], true) }, access.headers);
  }

  async function saveOfficialStore(event) {
    const access = await requireMutation(event);
    if (access.error) return access.error;
    if (!admins.has(access.id)) return response(403, { error: "Official Store access required." }, access.headers);
    const request = parseBody(event);
    const description = boundedText(request?.description, SHOP_DESCRIPTION_MAX);
    const status = String(request?.status || "draft");
    if (description === null || !["draft", "published", "closed"].includes(status)) {
      return response(400, { error: "Enter a valid store description and status." }, access.headers);
    }
    const key = shopKey(OFFICIAL_OWNER);
    const existing = await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
    const at = nowIso(), revision = number(existing.Item, "revision") + 1;
    const item = {
      ...key,
      entityType: { S: "shop" },
      ownerId: { S: OFFICIAL_OWNER },
      name: { S: "DanzStak Store" },
      description: { S: description },
      status: { S: status },
      revision: { N: String(revision) },
      createdAt: existing.Item?.createdAt || { S: at },
      updatedAt: { S: at }
    };
    await db.send(new PutItemCommand({ TableName: tableName, Item: item }));
    return response(existing.Item ? 200 : 201, { shop: shopView(item, [], true) }, access.headers);
  }

  async function createProduct(event, ownerId = "") {
    const access = await requireMutation(event);
    if (access.error) return access.error;
    const target = ownerId || access.id;
    if (target === OFFICIAL_OWNER && !admins.has(access.id)) return response(403, { error: "Official Store access required." }, access.headers);
    if (target !== OFFICIAL_OWNER && target !== access.id) return response(403, { error: "You can manage only your own shop." }, access.headers);
    const shop = await db.send(new GetItemCommand({ TableName: tableName, Key: shopKey(target), ConsistentRead: true }));
    if (!shop.Item) return response(409, { error: "Open the shop before adding products." }, access.headers);
    const request = parseBody(event), body = cleanProduct(request);
    if (hasInflatedShipping(request)) return response(400, { error: "Shipping cannot cost more than the item price. DanzStak blocks inflated postage that could hide the sale price." }, access.headers);
    if (!body) return response(400, { error: "Enter a valid physical product, integer-cent price, inventory and HTTPS image." }, access.headers);
    const imageKey = request?.imageKey === undefined ? "" : await ownImageKey(access.id, request.imageKey);
    if (imageKey === null) return response(400, { error: "Choose a product photo you uploaded." }, access.headers);
    const id = randomUUID(), at = nowIso(), item = { ...productKey(target, id), entityType: { S: "product" }, ownerId: { S: target }, productId: { S: id }, title: { S: body.title }, description: { S: body.description }, ...(await aiWrote(access.id, [body.description]) ? { aiWritten: { BOOL: true } } : {}), imageUrl: { S: body.imageUrl }, ...(imageKey ? { imageKey: { S: imageKey } } : {}), productType: { S: body.productType }, priceCents: { N: String(body.priceCents) }, shippingCents: { N: String(body.shippingCents) }, inventory: { N: String(body.inventory) }, currency: { S: body.currency }, status: { S: body.status }, revision: { N: "1" }, createdAt: { S: at }, updatedAt: { S: at } };
    try {
      const transaction = [{ Put: { TableName: tableName, Item: item, ConditionExpression: "attribute_not_exists(pk)" } }];
      if (target !== OFFICIAL_OWNER) transaction.push(bazaarMutation(shop.Item, item));
      await db.send(new TransactWriteItemsCommand({ TransactItems: transaction }));
    } catch (error) {
      if (["ConditionalCheckFailedException", "TransactionCanceledException"].includes(error?.name)) return response(409, { error: "Product could not be created. Try again." }, access.headers);
      throw error;
    }
    return response(201, { product: productView(item, true) }, access.headers);
  }

  async function importProducts(event) {
    const access = await requireMutation(event);
    if (access.error) return access.error;
    const shop = await db.send(new GetItemCommand({ TableName: tableName, Key: shopKey(access.id), ConsistentRead: true }));
    if (!shop.Item) return response(409, { error: "Name your shop before Moving Day." }, access.headers);
    const request = cleanImport(parseBody(event));
    if (!request) return response(400, { error: `Send 1 to ${IMPORT_BATCH_MAX} items at a time, as drafts or published.` }, access.headers);
    const existing = await queryProducts(ownerKey(access.id));
    const known = new Set(existing.map(item => item.productId?.S));
    let room = MAX_SHOP_PRODUCTS - existing.filter(item => item.status?.S !== "archived").length;
    const results = [];
    for (const entry of request.items) {
      if (entry.error) { results.push({ index: entry.index, sourceRef: entry.sourceRef || "", result: "error", error: entry.error }); continue; }
      const id = importProductId(access.id, entry.sourceRef);
      if (known.has(id)) { results.push({ index: entry.index, sourceRef: entry.sourceRef, result: "skipped", productId: id }); continue; }
      if (room <= 0) { results.push({ index: entry.index, sourceRef: entry.sourceRef, result: "error", error: `A shop can hold ${MAX_SHOP_PRODUCTS} items.` }); continue; }
      const body = entry.product, at = nowIso();
      const item = { ...productKey(access.id, id), entityType: { S: "product" }, ownerId: { S: access.id }, productId: { S: id }, title: { S: body.title }, description: { S: body.description }, imageUrl: { S: body.imageUrl }, productType: { S: body.productType }, priceCents: { N: String(body.priceCents) }, shippingCents: { N: String(body.shippingCents) }, inventory: { N: String(body.inventory) }, currency: { S: body.currency }, status: { S: body.status }, sourceRef: { S: entry.sourceRef }, importedAt: { S: at }, revision: { N: "1" }, createdAt: { S: at }, updatedAt: { S: at } };
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [{ Put: { TableName: tableName, Item: item, ConditionExpression: "attribute_not_exists(pk)" } }, bazaarMutation(shop.Item, item)] }));
        known.add(id); room -= 1;
        results.push({ index: entry.index, sourceRef: entry.sourceRef, result: "moved", productId: id });
      } catch (error) {
        if (["ConditionalCheckFailedException", "TransactionCanceledException"].includes(error?.name)) { known.add(id); results.push({ index: entry.index, sourceRef: entry.sourceRef, result: "skipped", productId: id }); continue; }
        throw error;
      }
    }
    const count = kind => results.filter(item => item.result === kind).length;
    return response(200, { moved: count("moved"), skipped: count("skipped"), errors: count("error"), results }, access.headers);
  }

  async function updateProduct(event, productId, ownerId = "") {
    const access = await requireMutation(event);
    if (access.error) return access.error;
    if (!PRODUCT_ID.test(productId)) return response(400, { error: "Valid product required." }, access.headers);
    const target = ownerId || access.id;
    if (target === OFFICIAL_OWNER && !admins.has(access.id)) return response(403, { error: "Official Store access required." }, access.headers);
    if (target !== OFFICIAL_OWNER && target !== access.id) return response(403, { error: "You can manage only your own shop." }, access.headers);
    const key = productKey(target, productId), existing = await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
    if (!existing.Item) return response(404, { error: "Product not found." }, access.headers);
    const request = parseBody(event), body = cleanProduct(request), expectedRevision = positiveInteger(request?.revision, 1, Number.MAX_SAFE_INTEGER);
    if (hasInflatedShipping(request)) return response(400, { error: "Shipping cannot cost more than the item price. DanzStak blocks inflated postage that could hide the sale price." }, access.headers);
    if (!body || expectedRevision === null) return response(400, { error: "Valid product fields and revision are required." }, access.headers);
    if (number(existing.Item, "revision") !== expectedRevision) return response(409, { error: "This product changed on another device. Reload it before saving." }, access.headers);
    const imageKey = request?.imageKey === undefined ? existing.Item.imageKey?.S || "" : await ownImageKey(access.id, request.imageKey);
    if (imageKey === null) return response(400, { error: "Choose a product photo you uploaded." }, access.headers);
    const { imageKey: _previousImageKey, aiWritten: _previousAi, ...existingWithoutKey } = existing.Item;
    const item = { ...existingWithoutKey, ...(imageKey ? { imageKey: { S: imageKey } } : {}), title: { S: body.title }, description: { S: body.description }, ...(await aiWrote(access.id, [body.description]) ? { aiWritten: { BOOL: true } } : {}), imageUrl: { S: body.imageUrl }, priceCents: { N: String(body.priceCents) }, shippingCents: { N: String(body.shippingCents) }, inventory: { N: String(body.inventory) }, status: { S: body.status }, revision: { N: String(expectedRevision + 1) }, updatedAt: { S: nowIso() } };
    try {
      const shop = await db.send(new GetItemCommand({ TableName: tableName, Key: shopKey(target), ConsistentRead: true }));
      const transaction = [{ Put: { TableName: tableName, Item: item, ConditionExpression: "revision = :revision", ExpressionAttributeValues: { ":revision": { N: String(expectedRevision) } } } }];
      if (target !== OFFICIAL_OWNER) transaction.push(bazaarMutation(shop.Item, item));
      await db.send(new TransactWriteItemsCommand({ TransactItems: transaction }));
    } catch (error) {
      if (["ConditionalCheckFailedException", "TransactionCanceledException"].includes(error?.name)) return response(409, { error: "This product changed on another device. Reload it before saving." }, access.headers);
      throw error;
    }
    return response(200, { product: productView(item, true) }, access.headers);
  }

  async function archiveProduct(event, productId, ownerId = "") {
    const access = await requireMutation(event);
    if (access.error) return access.error;
    if (!PRODUCT_ID.test(productId)) return response(400, { error: "Valid product required." }, access.headers);
    const target = ownerId || access.id;
    if (target === OFFICIAL_OWNER && !admins.has(access.id)) return response(403, { error: "Official Store access required." }, access.headers);
    if (target !== OFFICIAL_OWNER && target !== access.id) return response(403, { error: "You can manage only your own shop." }, access.headers);
    const key = productKey(target, productId), existing = await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }));
    if (!existing.Item) return response(404, { error: "Product not found." }, access.headers);
    const item = { ...existing.Item, status: { S: "archived" }, revision: { N: String(number(existing.Item, "revision") + 1) }, updatedAt: { S: nowIso() } };
    const transaction = [{ Put: { TableName: tableName, Item: item, ConditionExpression: "attribute_exists(pk)" } }];
    if (target !== OFFICIAL_OWNER) transaction.push({ Delete: { TableName: tableName, Key: bazaarKey(productId) } });
    await db.send(new TransactWriteItemsCommand({ TransactItems: transaction }));
    return response(200, { archived: true, productId }, access.headers);
  }

  return async function marketplace(event) {
    const method = event?.requestContext?.http?.method || "";
    const path = event?.rawPath || "";
    if (method === "GET" && path === "/marketplace/store") return readShop(event, OFFICIAL_OWNER);
    if (method === "GET" && path === "/marketplace/bazaar") return readBazaar(event);
    const bazaarProduct = path.match(/^\/marketplace\/bazaar\/([a-f0-9-]{36})$/i);
    if (method === "GET" && bazaarProduct) return readBazaarProduct(event, bazaarProduct[1]);
    if (method === "PUT" && path === "/marketplace/store") return saveOfficialStore(event);
    if (method === "GET" && path === "/marketplace/shop") return readShop(event);
    if (method === "PUT" && path === "/marketplace/shop") return saveShop(event);
    const publicShop = path.match(/^\/marketplace\/shop\/([A-Za-z0-9_-]{8,128})$/);
    if (method === "GET" && publicShop) return readShop(event, publicShop[1]);
    if (method === "POST" && path === "/marketplace/products") return createProduct(event);
    if (method === "POST" && path === "/marketplace/products/import") return importProducts(event);
    const product = path.match(/^\/marketplace\/products\/([a-f0-9-]{36})$/i);
    if (method === "PATCH" && product) return updateProduct(event, product[1]);
    if (method === "DELETE" && product) return archiveProduct(event, product[1]);
    if (method === "POST" && path === "/marketplace/store/products") return createProduct(event, OFFICIAL_OWNER);
    const officialProduct = path.match(/^\/marketplace\/store\/products\/([a-f0-9-]{36})$/i);
    if (method === "PATCH" && officialProduct) return updateProduct(event, officialProduct[1], OFFICIAL_OWNER);
    if (method === "DELETE" && officialProduct) return archiveProduct(event, officialProduct[1], OFFICIAL_OWNER);
    return null;
  };
}

export { cleanImport, importProductId, MAX_SHOP_PRODUCTS, IMPORT_BATCH_MAX, cleanShop, cleanProduct, shopKey, productKey, bazaarKey, productView, shopView, bazaarProductView };
