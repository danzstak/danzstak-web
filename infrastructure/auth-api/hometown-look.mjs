// Hometown looks made from the member's own town (owner 2026-12-01: "the hometown theme should come from the users home
// town not pre canned themes").
// POST /hometown-look { town } finds the town (Amazon Location) and asks the AI for the colours of that place itself: its
// landscape, light, water, stone, brick, soil and plants, and the materials its streets are built from. Never flags, coats
// of arms, sports-team colours, logos, brands or transit livery. Each town is worked out once and kept for everyone, so a
// second artist from the same town costs nothing. The browser layers it on the EPK look; contrast is checked there.
import { createHash } from "node:crypto";

export const HOMETOWN_MOTIFS = Object.freeze(["rain", "brick", "concrete", "arches", "rails", "waterline", "haze", "grid", "pines"]);
export const HOMETOWN_LANGS = Object.freeze(["en", "it", "fr", "es"]);
export const HOMETOWN_DAILY_NEW = 12; // new towns one member may have worked out a day (lookups of known towns are free)
const HEX = /^#[0-9a-f]{6}$/;

export const HOMETOWN_SYSTEM = [
  "You are a designer making a colour theme for a musician's press kit from their real home town.",
  "Take the colours from the place itself: its landscape and light, the sea, river or lake, the stone, brick, terracotta, timber or concrete its streets are built from, its soil, plants and weather.",
  "Never use a flag, coat of arms, sports team, logo, brand, transit livery or any other official mark.",
  "ground: a deep, dark colour of the place (it sits behind light text). accent: one bright colour of the place that stands out on it.",
  "motif: the one pattern that fits the place best, from the list given.",
  "vibe: 3 to 8 plain words naming where the two colours come from (for example \"Portico terracotta and ochre\"), in English, Italian, French and Spanish.",
  "If you don't know the place, set known to false and still choose colours from what its name and country suggest."
].join(" ");
export const HOMETOWN_SCHEMA = {
  type: "object", additionalProperties: false, required: ["known", "ground", "accent", "motif", "vibe"],
  properties: {
    known: { type: "boolean" },
    ground: { type: "string" }, accent: { type: "string" },
    motif: { type: "string", enum: [...HOMETOWN_MOTIFS] },
    vibe: { type: "object", additionalProperties: false, required: [...HOMETOWN_LANGS], properties: Object.fromEntries(HOMETOWN_LANGS.map(lang => [lang, { type: "string" }])) }
  }
};

export const townKey = text => String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9,]+/g, " ").replace(/\s*,\s*/g, ",").replace(/\s+/g, " ").replace(/^[ ,]+|[ ,]+$/g, "").slice(0, 80);
const clean = (value, max) => String(value || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const hex = value => { const v = String(value || "").trim().toLowerCase(); return HEX.test(v) ? v : ""; };

// The one shape a town look may have, wherever it comes from (the AI, the cache, or an EPK the artist saved).
export function cleanTownLook(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const ground = hex(raw.ground), accent = hex(raw.accent), motif = HOMETOWN_MOTIFS.includes(raw.motif) ? raw.motif : "", name = clean(raw.name, 60);
  if (!ground || !accent || !motif || !name) return null;
  const vibe = {};
  for (const lang of HOMETOWN_LANGS) { const line = clean(raw.vibe?.[lang], 70); if (line) vibe[lang] = line; }
  const lat = Number(raw.lat), lon = Number(raw.lon), out = { name, ground, accent, motif, vibe }, key = townKey(raw.key);
  if (key) out.key = key; // the town text it was made for, so the builder knows when the town changed
  if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) Object.assign(out, { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 });
  return out;
}
// The AI's answer → a look. The browser keeps the EPK look's own lightness and checks contrast (hometown-looks.js compose()).
export function lookFromAnswer(answer, place, key = "") {
  const ground = hex(answer?.ground), accent = hex(answer?.accent);
  if (!ground || !accent || !HOMETOWN_MOTIFS.includes(answer?.motif)) return null;
  return cleanTownLook({ name: place.name, ground, accent, motif: answer.motif, vibe: answer.vibe, lat: place.lat, lon: place.lon, key });
}

export function createHometownLook({ db, commands, authenticate, corsHeaders, tableName, llm, geocode, clock = Date.now, log = (...args) => console.log(...args), dailyNew = HOMETOWN_DAILY_NEW }) {
  const { GetItemCommand, PutItemCommand, UpdateItemCommand } = commands;
  const reply = (event, statusCode, data) => ({ statusCode, headers: corsHeaders(event.headers?.origin || event.headers?.Origin), body: JSON.stringify(data) });
  const parse = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; } };
  // One shared record per town; the town text is kept only as a hash in the key.
  const cacheKey = key => ({ userId: { S: "hometown-look" }, tourId: { S: `TOWN#${createHash("sha256").update(key).digest("hex").slice(0, 32)}` } });

  return async function handler(event) {
    const method = event.requestContext?.http?.method, path = event.rawPath || event.requestContext?.http?.path || "";
    if (path !== "/hometown-look") return null;
    if (method !== "POST") return reply(event, 405, { error: "Method not allowed" });
    const userId = await authenticate(event);
    if (!userId) return reply(event, 401, { error: "Authentication required" });
    const town = clean(parse(event)?.town, 80), key = townKey(town);
    if (key.replace(/[ ,]/g, "").length < 2) return reply(event, 400, { error: "Add your home town." });
    const cached = await db.send(new GetItemCommand({ TableName: tableName, Key: cacheKey(key) })).catch(() => null);
    const kept = cleanTownLook(JSON.parse(cached?.Item?.look?.S || "null"));
    if (kept) return reply(event, 200, { look: kept, cached: true });
    const llmClient = await llm();
    if (!llmClient) return reply(event, 503, { error: "Hometown looks aren't available right now." });
    // A small daily limit on new towns per member; a failed try gives its place back.
    const day = new Date(clock()).toISOString().slice(0, 10), usageKey = { userId: { S: userId }, tourId: { S: `HOMETOWN#DAY#${day}` } };
    try {
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: usageKey, UpdateExpression: "ADD towns :one SET expiresAt = if_not_exists(expiresAt, :exp)", ConditionExpression: "attribute_not_exists(towns) OR towns < :max", ExpressionAttributeValues: { ":one": { N: "1" }, ":max": { N: String(dailyNew) }, ":exp": { N: String(Math.floor(clock() / 1000) + 3 * 86400) } } }));
    } catch (error) {
      if (error?.name === "ConditionalCheckFailedException") return reply(event, 429, { error: "That's enough new towns for today. Try again tomorrow." });
      throw error;
    }
    const giveBack = () => db.send(new UpdateItemCommand({ TableName: tableName, Key: usageKey, UpdateExpression: "ADD towns :minus", ExpressionAttributeValues: { ":minus": { N: "-1" } } })).catch(() => {});
    let place = { name: town, lat: NaN, lon: NaN, country: "" };
    try {
      const found = geocode ? await geocode(town) : null;
      if (found?.position) place = { name: clean(found.locality || town, 60) || town, lat: Number(found.position[1]), lon: Number(found.position[0]), country: clean(found.countryCode, 4), label: clean(found.label, 160) };
    } catch { /* an unknown town still gets a look from its name */ }
    try {
      const user = `<town>${clean(place.label || town, 160)}</town>${place.country ? `\n<country>${place.country}</country>` : ""}\nMotifs: ${HOMETOWN_MOTIFS.join(", ")}.`;
      const result = await llmClient.complete({ purpose: "extract", system: HOMETOWN_SYSTEM, user, schema: HOMETOWN_SCHEMA, maxTokens: 400 });
      const look = lookFromAnswer(result.json, place, key);
      if (!look) throw new Error("bad look");
      await db.send(new PutItemCommand({ TableName: tableName, Item: { ...cacheKey(key), look: { S: JSON.stringify(look) }, known: { BOOL: result.json.known === true }, createdAt: { S: new Date(clock()).toISOString() } } }));
      log("hometown-look made", { known: result.json.known === true, inputTokens: result.usage?.input, outputTokens: result.usage?.output });
      return reply(event, 200, { look, cached: false });
    } catch (error) {
      await giveBack();
      log("hometown-look failed", { reason: error.message });
      return reply(event, 502, { error: "Couldn't make your town's look right now. Try again in a minute." });
    }
  };
}
