// Ad spaces (spec 59; owner 9 Dec 2026: "build a place for adverising in the zine and the stores", "never on the mix
// or profiles will adds be", "i dont want it like fb ads"). Ads live only in The Signal (front page, articles, the
// monthly issue email) and the Bazaar (banner, Sponsored tiles). An ad is a poster: a picture on DanzStak's own media,
// words and one https link, the same for every reader of that page. No tracking, no cookies, no member is read:
// counts are kept per ad per day only (shown, tapped).
//
// Routes:
//   GET  /ads?place=…&section=…   public: today's ads for one place, in their turn for the day (house ads fill gaps in the page)
//   POST /ads/seen                public, anonymous, batched: {"shown":[ids]}; bots are ignored
//   GET  /ads/go/<id>             counts one tap, then 302 to that ad's own link (and only that link)
//   GET  /ops/ads                 owner only: every ad with its daily counts
//   POST /ops/ads                 owner only, fresh sign-in, written with an admin-log line in one transaction
export const ADS_PARTITION = "ads";
export const ADS_COUNT_PARTITION = "ads-count";
export const PLACES = Object.freeze(["signal-front", "signal-article", "signal-email", "bazaar-banner", "bazaar-tile"]);
// Sections an ad can be held to: the Bazaar's crates and The Signal's sections. Empty = everywhere in its place.
export const CRATES = Object.freeze(["vinyl", "tape", "cd", "tee", "poster", "patch", "gear"]);
export const SIGNAL_SECTIONS = Object.freeze(["release", "tour", "video", "signing", "news"]);
export const SECTIONS = Object.freeze([...CRATES, ...SIGNAL_SECTIONS]);
export const HOUSE_ADVERTISER = "DanzStak";
export const LIMITS = Object.freeze({ advertiser: 60, headline: 40, line: 120, button: 20, link: 500 });
export const MAX_PER_PLACE = 6;
export const MAX_SEEN_PER_CALL = 24;
export const COUNT_DAYS = 14;
export const RECENT_SIGN_IN_SECONDS = 15 * 60;
const AD_ID = /^ad-[a-f0-9]{12}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CACHE_MS = 60 * 1000;
// Link previewers, crawlers and headless browsers never count as a reader.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|embedly|headless|lighthouse|curl|wget|python-requests|node-fetch|axios|go-http|java\//i;

export const isBot = userAgent => !userAgent || BOT.test(String(userAgent));
export const adDay = ms => new Date(ms).toISOString().slice(0, 10);
const plain = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function cleanLink(value) {
  const text = String(value || "").trim();
  if (!text || text.length > LIMITS.link) return "";
  let url;
  try { url = new URL(text); } catch { return ""; }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) return "";
  return url.href;
}

const validDay = value => DAY.test(String(value || "")) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

// The owner's form → a clean ad, or { error } in plain words. imageOk(key) says whether a picture key is the owner's upload.
export function cleanAd(input, imageOk = () => false) {
  const advertiser = plain(input?.advertiser, LIMITS.advertiser), headline = plain(input?.headline, LIMITS.headline + 1);
  const line = plain(input?.line, LIMITS.line + 1), button = plain(input?.button, LIMITS.button + 1);
  if (!advertiser) return { error: "Name the advertiser." };
  if (!headline) return { error: "Write a headline." };
  if (headline.length > LIMITS.headline) return { error: `Keep the headline to ${LIMITS.headline} characters.` };
  if (line.length > LIMITS.line) return { error: `Keep the line to ${LIMITS.line} characters.` };
  if (!button) return { error: "Write the button words." };
  if (button.length > LIMITS.button) return { error: `Keep the button to ${LIMITS.button} characters.` };
  const link = cleanLink(input?.link);
  if (!link) return { error: "The link must start with https://" };
  const places = [...new Set((Array.isArray(input?.places) ? input.places : []).map(String))].filter(place => PLACES.includes(place));
  if (!places.length) return { error: "Choose where it shows." };
  const section = String(input?.section || "");
  if (section && !SECTIONS.includes(section)) return { error: "Choose a section or crate from the list." };
  const startDay = String(input?.startDay || ""), endDay = String(input?.endDay || "");
  if (!validDay(startDay) || !validDay(endDay)) return { error: "Pick the start and end dates." };
  if (endDay < startDay) return { error: "The end date is before the start date." };
  if ((Date.parse(endDay) - Date.parse(startDay)) / 86400000 > 400) return { error: "An ad runs 400 days at most." };
  const imageKey = String(input?.imageKey || "");
  if (imageKey && !imageOk(imageKey)) return { error: "Upload the picture again." };
  return { ad: { advertiser, headline, line, button, link, places: PLACES.filter(place => places.includes(place)), section, startDay, endDay, on: input?.on !== false, imageKey } };
}

// Is this ad up today? Switched on and today inside its dates.
export const liveOn = (ad, day) => Boolean(ad && ad.on && ad.startDay <= day && day <= ad.endDay);

// The ads for one place today, in their turn: every fitting ad, by id, rotated by the day so each takes the first spot
// in turn (fair by day, the same for every reader). A section only narrows: an ad with no section fits every section.
export function adsFor(ads, place, section, ms) {
  const day = adDay(ms), dayIndex = Math.floor(ms / 86400000);
  const fit = ads.filter(ad => liveOn(ad, day) && ad.places.includes(place) && (!ad.section || ad.section === section))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  if (!fit.length) return [];
  const start = dayIndex % fit.length;
  return [...fit.slice(start), ...fit.slice(0, start)].slice(0, MAX_PER_PLACE);
}

// What a reader's page gets: the words, the picture link and the tap link. Never who made it or its counts.
export const publicAd = (ad, { apiBase, signedUrl }) => ({
  id: ad.id, advertiser: ad.advertiser, headline: ad.headline, line: ad.line, button: ad.button,
  imageUrl: ad.imageKey ? signedUrl(ad.imageKey) : "", href: `${apiBase}/ads/go/${ad.id}`, house: ad.advertiser === HOUSE_ADVERTISER
});

const fromItem = item => ({
  id: item.tourId.S, advertiser: item.advertiser?.S || "", headline: item.headline?.S || "", line: item.line?.S || "", button: item.button?.S || "",
  link: item.link?.S || "", places: (item.places?.L || []).map(value => value.S).filter(Boolean), section: item.section?.S || "",
  startDay: item.startDay?.S || "", endDay: item.endDay?.S || "", on: item.on?.BOOL === true, imageKey: item.imageKey?.S || "",
  createdAt: item.createdAt?.S || "", updatedAt: item.updatedAt?.S || ""
});
const toItem = (id, ad, at, by, createdAt) => ({
  userId: { S: ADS_PARTITION }, tourId: { S: id }, advertiser: { S: ad.advertiser }, headline: { S: ad.headline }, line: { S: ad.line }, button: { S: ad.button },
  link: { S: ad.link }, places: { L: ad.places.map(place => ({ S: place })) }, section: { S: ad.section }, startDay: { S: ad.startDay }, endDay: { S: ad.endDay },
  on: { BOOL: ad.on }, imageKey: { S: ad.imageKey }, createdAt: { S: createdAt || at }, updatedAt: { S: at }, by: { S: by }
});

export function createAds({ db, commands, tableName, authenticate, isOwner, corsHeaders, allowedOrigins, mediaPrefix, signedUrl, apiBase = "https://api.danzstak.com", randomId, clock = Date.now, log = () => {} }) {
  const { QueryCommand, UpdateItemCommand, TransactWriteItemsCommand } = commands;
  let cache = null, cacheAt = 0;

  async function listAds({ fresh = false } = {}) {
    if (!fresh && cache && clock() - cacheAt < CACHE_MS) return cache;
    const out = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: ADS_PARTITION } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) if (AD_ID.test(item.tourId?.S || "")) out.push(fromItem(item));
      start = page.LastEvaluatedKey;
    } while (start);
    cache = out; cacheAt = clock();
    return out;
  }

  async function addCount(id, field, by = 1) {
    const day = adDay(clock());
    await db.send(new UpdateItemCommand({ TableName: tableName, Key: { userId: { S: ADS_COUNT_PARTITION }, tourId: { S: `${id}#${day}` } }, UpdateExpression: "ADD #f :n SET adId = :id, #d = :day", ExpressionAttributeNames: { "#f": field, "#d": "day" }, ExpressionAttributeValues: { ":n": { N: String(by) }, ":id": { S: id }, ":day": { S: day } } }));
  }

  async function readCounts() {
    const out = new Map(), since = adDay(clock() - (COUNT_DAYS - 1) * 86400000); let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: ADS_COUNT_PARTITION } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) {
        const id = item.adId?.S || "", day = item.day?.S || "";
        if (!id || day < since) continue;
        if (!out.has(id)) out.set(id, []);
        out.get(id).push({ day, shown: Number(item.shown?.N || 0), tapped: Number(item.tapped?.N || 0) });
      }
      start = page.LastEvaluatedKey;
    } while (start);
    for (const rows of out.values()) rows.sort((a, b) => a.day.localeCompare(b.day));
    return out;
  }

  const read = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return null; } };

  // Public routes never call authenticate and never set a cookie: the same answer for everyone.
  async function handlePublic(event, method, path) {
    const origin = event.headers?.origin, base = corsHeaders(origin);
    const reply = (statusCode, data, extra = {}) => ({ statusCode, headers: { ...base, ...extra }, body: JSON.stringify(data) });
    if (path === "/ads") {
      if (method !== "GET") return reply(405, { error: "Method not allowed." });
      const place = String(event.queryStringParameters?.place || ""), section = String(event.queryStringParameters?.section || "");
      if (!PLACES.includes(place)) return reply(400, { error: "Choose a place." });
      if (section && !SECTIONS.includes(section)) return reply(400, { error: "Unknown section." });
      let ads = [];
      try { ads = adsFor(await listAds(), place, section, clock()); }
      catch (error) { log("Ads could not be read", error?.name || "Error"); return reply(200, { place, ads: [] }, { "cache-control": "no-store" }); }
      return reply(200, { place, ads: ads.map(ad => publicAd(ad, { apiBase, signedUrl })) }, { "cache-control": "public, max-age=120" });
    }
    if (path === "/ads/seen") {
      if (method !== "POST") return reply(405, { error: "Method not allowed." });
      if (!allowedOrigins.has(origin)) return reply(403, { error: "Not found" });
      if (isBot(event.headers?.["user-agent"])) return { statusCode: 204, headers: base, body: "" };
      const body = read(event);
      if (!body || !Array.isArray(body.shown)) return reply(400, { error: "Bad request." });
      const ids = [...new Set(body.shown.map(String))].filter(id => AD_ID.test(id)).slice(0, MAX_SEEN_PER_CALL);
      const day = adDay(clock());
      const live = new Set((await listAds().catch(() => [])).filter(ad => liveOn(ad, day)).map(ad => ad.id));
      await Promise.all(ids.filter(id => live.has(id)).map(id => addCount(id, "shown").catch(error => log("Ad count could not be written", error?.name || "Error"))));
      return { statusCode: 204, headers: base, body: "" };
    }
    const go = path.match(/^\/ads\/go\/([^/]+)$/);
    if (go) {
      if (method !== "GET") return reply(405, { error: "Method not allowed." });
      const id = go[1], ad = AD_ID.test(id) ? (await listAds().catch(() => [])).find(item => item.id === id) || (await listAds({ fresh: true }).catch(() => [])).find(item => item.id === id) : null;
      const link = ad ? cleanLink(ad.link) : "";
      if (!link) return reply(404, { error: "That ad isn't running." });
      if (liveOn(ad, adDay(clock())) && !isBot(event.headers?.["user-agent"])) await addCount(id, "tapped").catch(error => log("Ad tap could not be counted", error?.name || "Error"));
      return { statusCode: 302, headers: { ...base, location: link, "referrer-policy": "no-referrer", "cache-control": "no-store" }, body: "" };
    }
    return null;
  }

  async function handleOps(event, method) {
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!["GET", "POST"].includes(method)) return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    if (!await isOwner(session.userId)) return reply(403, { error: "Not found" });
    if (method === "GET") {
      const [ads, counts] = await Promise.all([listAds({ fresh: true }), readCounts().catch(() => new Map())]);
      const day = adDay(clock());
      const rows = ads.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(ad => {
        const days = counts.get(ad.id) || [];
        return { ...ad, imageUrl: ad.imageKey ? signedUrl(ad.imageKey) : "", live: liveOn(ad, day), days, shown: days.reduce((sum, row) => sum + row.shown, 0), tapped: days.reduce((sum, row) => sum + row.tapped, 0) };
      });
      return reply(200, { ads: rows, places: PLACES, crates: CRATES, sections: SIGNAL_SECTIONS, limits: LIMITS, countDays: COUNT_DAYS, today: day });
    }
    const body = read(event);
    if (!body) return reply(400, { error: "Bad request." });
    if (!(Number(session.authenticatedAt) > Math.floor(clock() / 1000) - RECENT_SIGN_IN_SECONDS)) return reply(403, { error: "Sign in again to do this.", reauthenticationRequired: true });
    const action = String(body.action || ""), requestId = String(body.requestId || "");
    if (!REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
    const at = new Date(clock()).toISOString(), ads = await listAds({ fresh: true });
    const logLine = (what, id, note) => ({ Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: "ops-log" }, tourId: { S: `ads#${requestId}` }, action: { S: what }, accountId: { S: "" }, reason: { S: "" }, note: { S: note.slice(0, 200) }, product: { S: id }, by: { S: session.userId }, createdAt: { S: at } } } });
    const fail = (error, words) => {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already done." });
      log(words, error?.name || "Error");
      return reply(503, { error: "That didn't save. Try again." });
    };
    if (action === "save") {
      const existing = body.id ? ads.find(ad => ad.id === String(body.id)) : null;
      if (body.id && !existing) return reply(404, { error: "No such ad." });
      const prefix = await mediaPrefix(session.userId).catch(() => "");
      const pattern = prefix ? new RegExp(`^epk/${prefix}/[a-f0-9-]{36}\\.(jpg|png|webp)$`) : null;
      // An edit may keep the picture it already has even if another owner uploaded it.
      const checked = cleanAd(body.ad || {}, key => Boolean(pattern?.test(key)) || key === existing?.imageKey);
      if (checked.error) return reply(400, { error: checked.error });
      const id = existing?.id || `ad-${randomId()}`;
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Put: { TableName: tableName, Item: toItem(id, checked.ad, at, session.userId, existing?.createdAt), ...(existing ? { ConditionExpression: "attribute_exists(tourId)" } : { ConditionExpression: "attribute_not_exists(tourId)" }) } },
          logLine(existing ? "ad_edit" : "ad_make", id, `${checked.ad.advertiser}: ${checked.ad.headline}`)
        ] }));
      } catch (error) { return fail(error, "Ad could not be saved"); }
      cache = null;
      return reply(200, { saved: { id, ...checked.ad } });
    }
    if (action === "switch") {
      const ad = ads.find(item => item.id === String(body.id || ""));
      if (!ad) return reply(404, { error: "No such ad." });
      const on = body.on === true;
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Update: { TableName: tableName, Key: { userId: { S: ADS_PARTITION }, tourId: { S: ad.id } }, ConditionExpression: "attribute_exists(tourId)", UpdateExpression: "SET #on = :on, updatedAt = :at", ExpressionAttributeNames: { "#on": "on" }, ExpressionAttributeValues: { ":on": { BOOL: on }, ":at": { S: at } } } },
          logLine(on ? "ad_on" : "ad_off", ad.id, `${ad.advertiser}: ${ad.headline}`)
        ] }));
      } catch (error) { return fail(error, "Ad could not be switched"); }
      cache = null;
      return reply(200, { id: ad.id, on });
    }
    return reply(400, { error: "Bad request." });
  }

  async function handle(event, method, path) {
    if (path === "/ops/ads") return handleOps(event, method);
    if (path === "/ads" || path.startsWith("/ads/")) return handlePublic(event, method, path);
    return null;
  }

  // For The Signal's monthly issue email: today's ads for that place, ready to draw (no tracking pixel; the button
  // still goes through /ads/go so a tap counts).
  async function forEmail(section = "") {
    try { return adsFor(await listAds(), "signal-email", section, clock()).map(ad => publicAd(ad, { apiBase, signedUrl })); }
    catch { return []; }
  }

  return { handle, forEmail, listAds };
}
