// SIGMUND-ART (docs/tasks/QUEUE.md; owner 17 Dec 2026): Sigmund's pictures, behind his `art` connector
// (sigmund-connectors.mjs), off until the owner allows it on Admin → Sigmund → Connectors.
//
// 1. Make pictures (owner only): from a short brief, a picture for DanzStak's own work (a flyer, a card, a cover for a
//    Signal story, a post image). Rules in code, before any model is asked: never a real person's likeness, never
//    another company's logo, character or artwork, never a copy of a named artist's style; DanzStak's own mark is placed
//    by the page, never drawn. FLUX takes no negative prompt, so the rules are kept in code and in fal's own safety checker. A logo for a name is the one
//    exception to "never a logo": see logoBrief below. Every AI-made picture is marked
//    AI_LABEL in its record and its caption. Nothing is posted or sent: a picture waits on Admin for the owner.
//    A cost cap a day and a month (COST_CAPS, San Francisco days), reserved before the model is asked and given back if
//    it fails. The model the queue row names, Amazon Nova Canvas v1, reached its end of life on Bedrock before this was
//    built (GetFoundationModel, 18 Dec 2026), and no other Amazon text-to-image model is offered there. The owner first
//    chose Stability AI's own API (18 Dec 2026: "Stability AI direct"), but Stability retired every image endpoint on
//    10 Dec 2026 (HTTP 410 "endpoint_sunset"; its release notes), and Bedrock's copy of Stable Image Core is a legacy model
//    this account may no longer call. The owner then chose FLUX (18 Dec 2026: "Use FLUX API"), and on Hugging Face
//    (18 Dec 2026: "Hugging Face schnell"): FLUX.1-schnell (Apache-2.0) through Hugging Face Inference Providers, with
//    DanzStak's Hugging Face token in Secrets Manager (danzstak/huggingface/sigmund-art, JSON {"apiKey": ...});
//    `hfSchnell` builds `paint`. Without the key, Make answers KEY_MISSING and nothing is charged; with no `paint`,
//    MODEL_HELD.
// 2. Edit photos (any signed-in member, the owner too): crop, frame, words and the DanzStak mark are done in the browser
//    on a canvas, with no AI (the deploy installs with --ignore-scripts, so a native image library can't be packaged).
//    The server checks the JPEG and its size and keeps it in the member's own folder, sigmund/art/<their media prefix>/,
//    with a record in their own partition: only they see it, only they can delete it, and the account eraser takes it
//    with the rest of their media (account-eraser.mjs).
// Saved media (owner 18 Dec 2026: "sigmund needs an upload button. To view documents and images for flyers and such"):
//    the owner uploads pictures (JPEG, PNG, WebP) and documents (PDF) with the site's own signed upload (POST /stories,
//    purpose "epk", as Admin's ad pictures do); the server checks the type and size (UPLOAD_MAX_BYTES), copies the file
//    to sigmund/art/uploads/ and deletes the first copy everywhere. Each shows in Saved media with Sigmund's pictures.
// 3. Every picture is saved in the media bucket under sigmund/art/ with its brief, model, date and who asked, and can be
//    deleted everywhere like any media (the s3.send wrapper in index.mjs purges every version and the CDN copy).

import { connectorKey } from "./sigmund-connectors.mjs";

export const ART_PATH = "/sigmund/art";
export const ART_CONNECTOR = "art";
export const MEMORY_TABLE = "DANZSTAK-Sigmund";
export const AI_LABEL = "Made with AI";
// The model (owner 18 Dec 2026, after "Use FLUX API": "Hugging Face schnell"). Empty: Make is held.
export const ART_MODEL = "black-forest-labs/FLUX.1-schnell";
export const HF_ROUTER = "https://router.huggingface.co/fal-ai";
export const HF_FAL_MODEL = "fal-ai/flux/schnell";
export const HF_SECRET = "danzstak/huggingface/sigmund-art";
// Sizes, every side a multiple of 16: posts, stories, the 8x10, flyers and link cards.
export const SIZES = Object.freeze({
  post: Object.freeze([1024, 1024]),
  story: Object.freeze([720, 1280]),
  print: Object.freeze([1024, 1280]),
  flyer: Object.freeze([1024, 1280]),
  card: Object.freeze([1216, 640])
});
// Claude's numbers, for the owner's OK: Hugging Face bills at the provider's own rate with no fee of its own
// (huggingface.co/docs/inference-providers/pricing, 18 Dec 2026). US$0.01 is reserved for each picture, to be checked
// against the first Hugging Face bill. At most US$1 a day and US$10 a month.
export const COST_CAPS = Object.freeze({ dayCents: 100, monthCents: 1000 });
export const priceCents = () => 1;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
// fal's answers through Hugging Face: the task's own path (fal-ai/flux[/schnell]/requests/<id>), and the finished picture
// only from fal's own picture hosts (fal.media and its subdomains).
const FAL_REQUEST_PATH = /^\/fal-ai\/flux(?:\/schnell)?\/requests\/[A-Za-z0-9-]{8,80}$/;
const FAL_MEDIA_HOST = /^(?:[a-z0-9-]+\.)*fal\.media$/;
const falMediaUrl = text => { try { const url = new URL(String(text || "")); return url.protocol === "https:" && FAL_MEDIA_HOST.test(url.hostname) ? url : null; } catch { return null; } };
const requestPath = text => { try { const path = new URL(String(text || "")).pathname; return FAL_REQUEST_PATH.test(path) ? path : ""; } catch { return ""; } };

// `paint` for FLUX.1-schnell through Hugging Face Inference Providers (provider fal, the way Hugging Face's own client
// calls it): one POST to the router's fal queue with the brief and size, a poll of the task's status until COMPLETED,
// then the result, then the picture fetched from fal's picture host (without the key). fal's own safety checker stays on;
// a picture it flags is refused. No key: a NO_KEY error (nothing charged). A refused, flagged, late or non-PNG answer
// throws, so the reserve is given back. The key is never logged; an error carries only a status.
export function hfSchnell({ apiKey, fetchImpl = globalThis.fetch, timeoutMs = 25000, pollMs = 500, sleep = ms => new Promise(done => setTimeout(done, ms)), now = Date.now }) {
  return async function paint({ brief, width, height }) {
    const key = String(await apiKey() || "").trim();
    if (!key) throw Object.assign(new Error("No key"), { code: "NO_KEY" });
    const deadline = now() + timeoutMs, headers = { authorization: `Bearer ${key}`, accept: "application/json" };
    const left = () => Math.max(1, deadline - now());
    const started = await fetchImpl(`${HF_ROUTER}/${HF_FAL_MODEL}?_subdomain=queue`, {
      method: "POST", headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ prompt: brief, image_size: { width, height }, num_images: 1, output_format: "png", enable_safety_checker: true }),
      signal: AbortSignal.timeout(left())
    });
    if (!started.ok) throw Object.assign(new Error("Hugging Face refused"), { status: started.status });
    const task = await started.json().catch(() => ({}));
    const path = requestPath(task?.response_url);
    if (!path) throw new Error("No task");
    let status = String(task?.status || "");
    while (status !== "COMPLETED") {
      if (now() >= deadline) throw new Error("Too slow");
      await sleep(pollMs);
      const checked = await fetchImpl(`${HF_ROUTER}${path}/status?_subdomain=queue`, { headers, signal: AbortSignal.timeout(left()) });
      if (!checked.ok) throw Object.assign(new Error("Hugging Face status refused"), { status: checked.status });
      status = String((await checked.json().catch(() => ({})))?.status || "");
      if (!["IN_QUEUE", "IN_PROGRESS", "COMPLETED"].includes(status)) throw new Error(status ? `Schnell ${status}` : "Schnell unknown");
    }
    const done = await fetchImpl(`${HF_ROUTER}${path}?_subdomain=queue`, { headers, signal: AbortSignal.timeout(left()) });
    if (!done.ok) throw Object.assign(new Error("Hugging Face result refused"), { status: done.status });
    const result = await done.json().catch(() => ({}));
    if (Array.isArray(result?.has_nsfw_concepts) && result.has_nsfw_concepts.some(Boolean)) throw new Error("Filtered");
    const picture = falMediaUrl(result?.images?.[0]?.url);
    if (!picture) throw new Error("No picture");
    const image = await fetchImpl(picture, { signal: AbortSignal.timeout(left()) });
    if (!image.ok) throw Object.assign(new Error("Picture not fetched"), { status: image.status });
    const png = Buffer.from(await image.arrayBuffer());
    if (!png.subarray(0, 4).equals(PNG_MAGIC)) throw new Error("No picture");
    return png;
  };
}
export const BRIEF_MAX = 500;
export const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
export const LIST_MAX = 60;
// Claude's number, for the owner's OK: 20 MB a file.
export const UPLOAD_MAX_BYTES = 20 * 1024 * 1024;
export const UPLOAD_FOLDER = "sigmund/art/uploads/";
export const UPLOAD_TYPES = Object.freeze({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" });
const UPLOADED_KEY = /^epk\/([a-f0-9]{24})\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;
export const RECENT_SIGN_IN_SECONDS = 15 * 60;
export const DANZSTAK_PARTITION = "sigmund-art";
export const memberPartition = userId => `sigmund-art#${userId}`;
export const DANZSTAK_FOLDER = "sigmund/art/danzstak/";
export const memberFolder = prefix => `sigmund/art/${prefix}/`;
export const SPEND_KEYS = Object.freeze({ day: date => `sigmund-art#day#${date}`, month: month => `sigmund-art#month#${month}` });
export const NEGATIVE_PROMPT = "logo, trademark, brand name, text, letters, words, watermark, signature, real person, celebrity, famous person, portrait of a real person, cartoon character, mascot, copyrighted character";

export const RULES = Object.freeze({
  person: "Sigmund never draws a real person or anyone's likeness.",
  brand: "Sigmund never draws another company's logo, character or artwork.",
  style: "Sigmund never copies a named artist's style.",
  mark: "DanzStak's own mark is added by the page, never drawn. Leave it out of the brief.",
  name: "What name goes on the logo? Write it in the brief or under Name on it."
});

// The brief check. It is a filter, not a judge: the model's own guardrails stand behind it, and the owner's yes is the
// last gate, since nothing is posted. A real person shows as words that point at one, or as a name (two capitalised
// words that aren't a place, a holiday or a word of the trade).
const PERSON_WORDS = /\b(?:celebrit(?:y|ies)|famous\s+(?:people|person|man|woman|singer|dj|artist|actor|actress|rapper|star)|look-?alikes?|likeness|president|prime\s+minister|senator|pope|influencer)\b/i;
const FAMOUS_NAMES = "disney|pixar|marvel|dc\\s+comics|star\\s+wars|pok[eé]mon|nintendo|super\\s+mario|hello\\s+kitty|mickey|minnie|batman|superman|spider-?man|barbie|lego|nike|adidas|coca-?cola|pepsi|red\\s+bull|google|spotify|youtube|instagram|facebook|tiktok|twitter|soundcloud|beatport|bandcamp|resident\\s+advisor|boiler\\s+room|mcdonald'?s|starbucks|ikea|gucci|louis\\s+vuitton|chanel";
const FAMOUS = new RegExp(`\\b(?:${FAMOUS_NAMES})\\b`, "i");
const BRAND_WORDS = new RegExp(`\\b(?:logos?|trademarks?|branded|brand\\s+names?|mascots?|${FAMOUS_NAMES})\\b`, "i");
const STYLE_WORDS = /\b(?:in\s+the\s+(?:style|manner)\s+of|(?:style|manner)\s+of|à\s+la|a\s+la\s+[A-Z]|inspired\s+by|painted\s+by|drawn\s+by|as\s+if\s+by|like\s+a\s+(?:painting|drawing|photo)\s+by|by\s+(?:the\s+artist|artist|painter|illustrator|photographer))\b/i;
const MARK_WORDS = /\bdanz\s*stak\b.*\b(?:mark|logo|wordmark|name|letters|text)\b|\b(?:mark|logo|wordmark)\b.*\bdanz\s*stak\b/i;
const ALLOWED_CAPS = new Set(("DanzStak Sigmund Signal Mix Christmas Xmas Eve New Year Years Day Night Valentine Valentines Halloween Easter Merry Happy " +
  "San Santa Los Las Saint St Rio Buenos Aires Hong Kong Tel Aviv Mexico City York Angeles Francisco Diego Paulo Petersburg Lucia " +
  "North South East West Lake Bay Coast Island Islands Beach Street Park Square Hall Club Records Radio Live Studio Festival Party " +
  "Techno House Disco Jazz Soul Funk Hip Hop Drum Bass Dub Reggae Rock Punk Ambient Trance Garage Grime Afrobeat Latin Pop " +
  "The A An And Of In On At For With Under Over After Before Summer Winter Spring Autumn Fall January February March April May June July August September October November December " +
  "Monday Tuesday Wednesday Thursday Friday Saturday Sunday").split(" "));
const NAME_PAIR = /\b([A-Z][a-zà-ÿ'’-]+)\s+([A-Z][a-zà-ÿ'’-]+)\b/g;
export function briefRule(text) {
  const brief = String(text || "");
  if (MARK_WORDS.test(brief)) return "mark";
  if (BRAND_WORDS.test(brief)) return "brand";
  if (STYLE_WORDS.test(brief)) return "style";
  if (PERSON_WORDS.test(brief)) return "person";
  // A pair that opens the brief or a sentence is only a capital letter, not a name.
  for (const match of brief.matchAll(NAME_PAIR)) {
    const before = brief.slice(0, match.index).trimEnd();
    if (!before || /[.!?:]$/.test(before)) continue;
    if (!ALLOWED_CAPS.has(match[1]) && !ALLOWED_CAPS.has(match[2])) return "person";
  }
  return null;
}

// Logos (owner 18 Dec 2026: "This is what band guys are gonna type in there", "Art plus page name", "the model should
// draw a logo for fart r us"). A brief that asks for a logo for a name ("Draw a logo for my band Fart R Us") is allowed.
// The name comes from the brief or the Name on it field, never from the account: a band's name can differ from its
// account's. The model is asked for a logo for that name with no lettering (picture models misspell), and the page sets
// the name in clean letters on the art. A famous brand's name is still refused, and the rest of the brief goes through
// the same rules as any other.
export const NAME_MAX = 40;
export const LOGO_NEGATIVE = "text, letters, words, lettering, typography, misspelled words, watermark, signature, trademark, real person, celebrity, famous person, portrait of a real person, copyrighted character";
const ACT = "band|group|crew|label|club|night|party|project|duo|trio|act|page|collective|dj|show|podcast|festival";
const LOGO_ASK = /\blogo\b/i;
const LOGO_FOR = new RegExp(`\\blogo\\s+for\\s+(?:(?:my|our)\\s+|the\\s+(?=(?:${ACT})\\b))?(?:(?:${ACT})\\s+)?(?:(?:called|named)\\s+)?["“'‘]?(.{1,${NAME_MAX}}?)["”'’]?\\s*(?=[,.;:!?]|$|\\s(?:with|in|that|using|on|as|and|which|where)\\b)`, "i");
const LOGO_MY = new RegExp(`\\b(?:my|our)\\s+(?:${ACT})\\s+(?:(?:called|named)\\s+)?["“'‘]?(.{1,${NAME_MAX}}?)["”'’]?\\s+a\\s+logo\\b`, "i");
export const cleanName = text => String(text || "").replace(/[\u0000-\u001f\u007f<>"“”]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();

// { name, rule } for a logo brief (or one with a Name on it), or null for any other brief.
export function logoBrief(text, field) {
  const brief = String(text || "");
  let name = cleanName(field);
  if (!name && !LOGO_ASK.test(brief)) return null;
  if (!name) {
    const found = brief.match(LOGO_FOR) || brief.match(LOGO_MY);
    name = cleanName(found?.[1]);
    if (new RegExp(`^(?:(?:${ACT}|it|this|that|us|me|him|her|them)$|(?:with|in|that|using|on|as|and|which|where|by|inspired)\\b)`, "i").test(name)) name = "";
  }
  if (!name) return { name: "", rule: FAMOUS.test(brief) ? "brand" : (MARK_WORDS.test(brief) ? "mark" : (briefRule(brief.replace(/\blogos?\b/gi, " ")) || "name")) };
  if (FAMOUS.test(name) || FAMOUS.test(brief)) return { name, rule: "brand" };
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rest = brief.replace(new RegExp(escaped, "gi"), " ").replace(/\blogos?\b/gi, " ");
  return { name, rule: briefRule(rest) };
}

// The brief with the name taken out, so the model has no name to write (owner 18 Dec 2026: the logo came back with
// "DanzStak" drawn by the model and again set by the page).
export function withoutName(name, brief) {
  let rest = String(brief || "");
  const clean = cleanName(name);
  if (clean) rest = rest.replace(new RegExp(clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ");
  return rest.replace(/["“”'‘’]\s*["“”'‘’]/g, " ")
    .replace(/\b(?:for|called|named)(?:\s+(?:my|our|the))?\s*(?=[,.;:!?]|$)/gi, " ")
    .replace(/\b(?:called|named)\s+(?=(?:in|with|that|using|on|as|and|which|where|by)\b)/gi, " ")
    .replace(/\s+([,.;:!?])/g, "$1").replace(/([,;:])(?=[,.;:!?]|$)/g, "").replace(/\s+/g, " ").trim().replace(/^[,.;:!?]\s*/, "");
}

// What the model is asked for a picture the page names: the brief without the name, said only as what to draw. The
// model can't read "no": told "no text, no name" it drew "No ame / NAME" (owner 18 Dec 2026: "Something strange"), so
// the prompt never says text, letters, words, fonts or name; the page sets the name once, in clean letters.
const WORDY = /\b(?:text|texts|letters?|lettering|words?|wording|fonts?|typefaces?|typography|titles?|captions?|names?|named|called|writing|written|spelled)\b/gi;
export function logoPrompt(name, brief) {
  const rest = withoutName(name, brief).replace(WORDY, " ").replace(/\b(?:with|in|and)\s+(?:different|other|new|another)?\s*(?=[,.;:!?]|$)/gi, " ")
    .replace(/\s+([,.;:!?])/g, "$1").replace(/\s+/g, " ").trim().replace(/[,.;:!?\s]+$/, "");
  const art = LOGO_ASK.test(brief) ? `A bold, simple graphic emblem for a music act${rest ? `: ${rest}` : ""}, centred on a plain background` : (rest || "Abstract artwork");
  return `${art}. Pure imagery: shapes, symbols, light and colour only.`;
}

// A JPEG's width and height from its frame header, or null.
export function jpegSize(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 < buffer.length) {
    if (buffer[at] !== 0xff) return null;
    const marker = buffer[at + 1];
    if (marker === 0xff) { at += 1; continue; }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue; }
    const length = buffer.readUInt16BE(at + 2);
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) return { height: buffer.readUInt16BE(at + 5), width: buffer.readUInt16BE(at + 7) };
    at += 2 + length;
  }
  return null;
}

// The San Francisco day and month for the caps.
export function sfDay(ms) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms)).map(part => [part.type, part.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, month: `${parts.year}-${parts.month}` };
}

const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const REF = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z#[a-f0-9]{16}$/;

export function createSigmundArt({ db, commands, tableName, toursTable, memoryTable = MEMORY_TABLE, authenticate, isOwner, corsHeaders, allowedOrigins, mediaPrefixOf, putObject, deleteObject, signedUrl, headObject, copyObject, paint = null, model = ART_MODEL, randomId, clock = Date.now, log = () => {} }) {
  const { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand } = commands;
  const S = value => ({ S: String(value) });
  const N = value => ({ N: String(value) });

  async function connectorOn() {
    const key = connectorKey(ART_CONNECTOR);
    const item = (await db.send(new GetItemCommand({ TableName: memoryTable, Key: { pk: S(key.pk), sk: S(key.sk) }, ConsistentRead: true }))).Item;
    return item?.on?.BOOL === true; // never written: its start value, off
  }
  async function spend() {
    const { day, month } = sfDay(clock());
    const read = async id => Number((await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: S(id) }, ConsistentRead: true }))).Item?.cents?.N || 0);
    const [dayCents, monthCents] = await Promise.all([read(SPEND_KEYS.day(day)), read(SPEND_KEYS.month(month))]);
    return { day, month, dayCents, monthCents };
  }
  // Both counters move together or not at all; a counter over its cap refuses the whole reservation.
  async function reserve(cents) {
    const { day, month } = sfDay(clock()), now = Math.floor(clock() / 1000);
    const update = (id, cap, keepDays) => ({ Update: {
      TableName: tableName, Key: { sessionId: S(id) },
      UpdateExpression: "ADD cents :c SET #t = :t, expiresAt = if_not_exists(expiresAt, :e)",
      ConditionExpression: "attribute_not_exists(cents) OR cents <= :room",
      ExpressionAttributeNames: { "#t": "type" },
      ExpressionAttributeValues: { ":c": N(cents), ":room": N(cap - cents), ":t": S("sigmund_art_spend"), ":e": N(now + keepDays * 86400) }
    } });
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [update(SPEND_KEYS.day(day), COST_CAPS.dayCents, 40), update(SPEND_KEYS.month(month), COST_CAPS.monthCents, 400)] }));
      return { day, month };
    } catch (error) {
      if (error?.name === "TransactionCanceledException") return null;
      throw error;
    }
  }
  async function giveBack({ day, month }, cents) {
    for (const id of [SPEND_KEYS.day(day), SPEND_KEYS.month(month)]) {
      try { await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: S(id) }, UpdateExpression: "ADD cents :c", ExpressionAttributeValues: { ":c": N(-cents) } })); }
      catch (error) { log("Sigmund art: spend not given back", error?.name || "Error"); }
    }
  }
  async function list(partition) {
    const items = (await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": S(partition) }, ScanIndexForward: false, Limit: LIST_MAX }))).Items || [];
    return items.map(item => ({
      ref: item.tourId?.S || "", kind: item.kind?.S || "", size: item.size?.S || "", width: Number(item.width?.N || 0), height: Number(item.height?.N || 0),
      name: item.name?.S || "", contentType: item.contentType?.S || "", bytes: Number(item.bytes?.N || 0),
      brief: item.brief?.S || "", model: item.model?.S || "", ai: item.ai?.BOOL === true, label: item.label?.S || "", at: item.at?.S || "",
      url: signedUrl(item.key?.S || ""), ...(item.named?.BOOL ? { named: true, from: item.from?.S || "" } : {})
    }));
  }
  // The art that has a copy with the name on it shows only as that copy (owner 18 Dec 2026: every logo showed twice).
  const onePerLogo = pictures => { const named = new Set(pictures.filter(picture => picture.named).map(picture => picture.from)); return pictures.filter(picture => !named.has(picture.ref)); };
  const record = (partition, ref, fields) => new PutItemCommand({
    TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)",
    Item: { userId: S(partition), tourId: S(ref), type: S("sigmund_art"), ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, typeof value === "boolean" ? { BOOL: value } : typeof value === "number" ? N(value) : S(value)])) }
  });

  async function handle(event, method, path) {
    if (path !== ART_PATH) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!["GET", "POST"].includes(method)) return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    try {
      const owner = await isOwner(session.userId);
      const on = await connectorOn();
      if (method === "GET") {
        const mine = await list(memberPartition(session.userId));
        if (!owner) return reply(200, { on, sizes: SIZES, pictures: mine });
        return reply(200, { on, sizes: SIZES, pictures: mine, made: onePerLogo(await list(DANZSTAK_PARTITION)), model, caps: COST_CAPS, spend: await spend(), label: AI_LABEL });
      }
      let body = null;
      try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { body = null; }
      if (!body || typeof body !== "object") return reply(400, { error: "Bad request." });
      const action = String(body.action || "");
      if (!REQUEST_ID.test(String(body.requestId || ""))) return reply(400, { error: "Bad request." });
      const at = new Date(clock()).toISOString();

      if (action === "make") {
        if (!owner) return reply(403, { error: "Not found" });
        if (!(Number(session.authenticatedAt) > Math.floor(clock() / 1000) - RECENT_SIGN_IN_SECONDS)) return reply(403, { error: "Sign in again to do this.", reauthenticationRequired: true });
        if (!on) return reply(403, { error: "Pictures are switched off.", connector: ART_CONNECTOR });
        const brief = String(body.brief || "").replace(/\s+/g, " ").trim();
        const size = String(body.size || "");
        if (!brief || brief.length > BRIEF_MAX || !SIZES[size]) return reply(400, { error: "Bad request." });
        const logo = logoBrief(brief, body.name);
        const rule = logo ? logo.rule : briefRule(brief);
        if (rule) return reply(422, { rule, words: RULES[rule] });
        if (!model || typeof paint !== "function") return reply(503, { error: "The picture model isn't chosen yet.", held: "MODEL_HELD" });
        const cents = priceCents(SIZES[size]);
        const held = await reserve(cents);
        if (!held) return reply(429, { error: "That's the most for today or this month.", capped: true });
        let png;
        try {
          png = await paint({ brief: logo ? logoPrompt(logo.name, brief) : brief, negative: logo ? LOGO_NEGATIVE : NEGATIVE_PROMPT, width: SIZES[size][0], height: SIZES[size][1] });
          if (!Buffer.isBuffer(png) || !png.length) throw new Error("No picture");
        } catch (error) {
          await giveBack(held, cents);
          if (error?.code === "NO_KEY") return reply(503, { error: "The picture key isn't in yet.", held: "KEY_MISSING" });
          log("Sigmund art: the model made no picture", error?.status ? `HTTP ${error.status}` : (error?.message || error?.name || "Error"));
          return reply(502, { error: "No picture this time. Nothing was charged." });
        }
        const id = randomId(), key = `${DANZSTAK_FOLDER}${id}.png`, ref = `${at}#${id}`;
        await putObject({ key, body: png, contentType: "image/png" });
        const name = logo ? logo.name : "";
        await db.send(record(DANZSTAK_PARTITION, ref, { key, kind: "made", size, width: SIZES[size][0], height: SIZES[size][1], brief, ...(name ? { name } : {}), model, at, by: "owner", accountId: session.userId, ai: true, label: AI_LABEL, cents }));
        // A logo comes back with its picture, so the page can set the name on it without reading it from storage.
        return reply(200, { picture: { ref, kind: "made", size, brief, name, model, ai: true, label: AI_LABEL, at, url: signedUrl(key) }, ...(name ? { png: png.toString("base64") } : {}) });
      }

      // The logo with its name set by the page: a JPEG of the same size, kept beside the art, still marked AI_LABEL.
      if (action === "named") {
        if (!owner) return reply(403, { error: "Not found" });
        if (!(Number(session.authenticatedAt) > Math.floor(clock() / 1000) - RECENT_SIGN_IN_SECONDS)) return reply(403, { error: "Sign in again to do this.", reauthenticationRequired: true });
        const from = String(body.ref || "");
        if (!REF.test(from)) return reply(400, { error: "Bad request." });
        const art = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: S(DANZSTAK_PARTITION), tourId: S(from) }, ConsistentRead: true }))).Item;
        if (art?.kind?.S !== "made" || !art?.name?.S || !SIZES[art?.size?.S]) return reply(404, { error: "No such picture." });
        const image = String(body.image || "");
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > Math.ceil(PHOTO_MAX_BYTES / 3) * 4) return reply(413, { error: "That picture is too big." });
        const jpeg = Buffer.from(image, "base64"), found = jpegSize(jpeg), [width, height] = SIZES[art.size.S];
        if (!found) return reply(400, { error: "That isn't a JPEG." });
        if (found.width !== width || found.height !== height) return reply(400, { error: "Bad request." });
        const id = randomId(), key = `${DANZSTAK_FOLDER}${id}.jpg`, ref = `${at}#${id}`, name = art.name.S, brief = art.brief?.S || "";
        await putObject({ key, body: jpeg, contentType: "image/jpeg" });
        await db.send(record(DANZSTAK_PARTITION, ref, { key, kind: "made", size: art.size.S, width, height, brief, name, named: true, from, model: art.model?.S || "", at, by: "owner", accountId: session.userId, ai: true, label: AI_LABEL, cents: 0 }));
        return reply(200, { picture: { ref, kind: "made", size: art.size.S, brief, name, named: true, ai: true, label: AI_LABEL, at, url: signedUrl(key) } });
      }

      if (action === "upload") {
        if (!owner) return reply(403, { error: "Not found" });
        const from = String(body.key || ""), found = from.match(UPLOADED_KEY);
        if (!found || found[1] !== await mediaPrefixOf(session.userId)) return reply(400, { error: "Bad request." });
        const head = await headObject(from);
        const type = String(head?.contentType || "").toLowerCase();
        if (!head || !UPLOAD_TYPES[type] || UPLOAD_TYPES[type] !== found[2]) { if (head) await deleteObject(from); return reply(415, { error: "Pictures can be JPEG, PNG or WebP; documents PDF." }); }
        if (!(Number(head.bytes) > 0) || Number(head.bytes) > UPLOAD_MAX_BYTES) { await deleteObject(from); return reply(413, { error: "That file is over 20 MB." }); }
        const id = randomId(), key = `${UPLOAD_FOLDER}${id}.${UPLOAD_TYPES[type]}`, ref = `${at}#${id}`;
        const name = String(body.name || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 120) || `${id}.${UPLOAD_TYPES[type]}`;
        await copyObject({ from, to: key, contentType: type });
        await db.send(record(DANZSTAK_PARTITION, ref, { key, kind: "upload", name, contentType: type, bytes: Number(head.bytes), at, by: "owner", accountId: session.userId, ai: false }));
        await deleteObject(from);
        return reply(200, { picture: { ref, kind: "upload", name, contentType: type, bytes: Number(head.bytes), ai: false, at, url: signedUrl(key) } });
      }

      if (action === "photo") {
        if (!on) return reply(403, { error: "Pictures are switched off.", connector: ART_CONNECTOR });
        const size = String(body.size || "");
        if (!SIZES[size]) return reply(400, { error: "Bad request." });
        const image = String(body.image || "");
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > Math.ceil(PHOTO_MAX_BYTES / 3) * 4) return reply(413, { error: "That picture is too big." });
        const jpeg = Buffer.from(image, "base64"), found = jpegSize(jpeg);
        if (!found) return reply(400, { error: "That isn't a JPEG." });
        if (found.width !== SIZES[size][0] || found.height !== SIZES[size][1]) return reply(400, { error: "Bad request." });
        const prefix = await mediaPrefixOf(session.userId);
        if (!/^[a-f0-9]{24}$/.test(String(prefix || ""))) return reply(400, { error: "Bad request." });
        const id = randomId(), key = `${memberFolder(prefix)}${id}.jpg`, ref = `${at}#${id}`;
        await putObject({ key, body: jpeg, contentType: "image/jpeg" });
        await db.send(record(memberPartition(session.userId), ref, { key, kind: "photo", size, width: found.width, height: found.height, at, by: owner ? "owner" : "member", accountId: session.userId, ai: false, mark: body.mark === true }));
        return reply(200, { picture: { ref, kind: "photo", size, ai: false, at, url: signedUrl(key) } });
      }

      if (action === "delete") {
        const ref = String(body.ref || "");
        if (!REF.test(ref)) return reply(400, { error: "Bad request." });
        // Only one's own: a member's own partition, and DanzStak's pictures for the owner.
        const partition = body.made === true ? (owner ? DANZSTAK_PARTITION : "") : memberPartition(session.userId);
        if (!partition) return reply(403, { error: "Not found" });
        if (partition === DANZSTAK_PARTITION && !(Number(session.authenticatedAt) > Math.floor(clock() / 1000) - RECENT_SIGN_IN_SECONDS)) return reply(403, { error: "Sign in again to do this.", reauthenticationRequired: true });
        const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(ref) }, ConsistentRead: true }))).Item;
        if (!item?.key?.S) return reply(404, { error: "No such picture." });
        await deleteObject(item.key.S);
        await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(ref) } }));
        // A logo shows as one card, so its Delete takes the art behind the name too.
        const from = partition === DANZSTAK_PARTITION && item.named?.BOOL && REF.test(item.from?.S || "") ? item.from.S : "";
        const art = from ? (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(from) }, ConsistentRead: true }))).Item : null;
        if (art?.key?.S) {
          await deleteObject(art.key.S);
          await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: S(partition), tourId: S(from) } }));
        }
        return reply(200, { deleted: ref });
      }
      return reply(400, { error: "Bad request." });
    } catch (error) {
      log("Sigmund art failed", error?.name || "Error");
      return reply(500, { error: "That didn't work. Try again." });
    }
  }
  return { handle };
}
