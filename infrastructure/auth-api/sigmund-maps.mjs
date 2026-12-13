// Sigmund's map lookups for the site pass (finder spec Part 4c; owner 13 Dec: "hyou also have access to googleopen
// maps"). Each answers one question about one saved place: which website a map names for it, and, from Google, whether
// it is permanently closed and in which country it is. Nothing here is stored: the finder only reads the website a map
// names, on the place's own site, and keeps a site only when that page passes confirmSite.
//
// googlePlaces({ apiKey, fetch }).lookup(row) → { name, address, website, status, country, byId } | null
//   - a row keyed google-<place id> (members' map searches keep Google's id, which Google lets us store): one Place
//     Details call for that id (byId true);
//   - any other row: one Text Search call asking for ids only (Google: no charge), "<name> <address or town>", then
//     Place Details for the first id; the finder then checks the name and the place (mapMatches) itself.
//   Field mask: id, displayName, formattedAddress, addressComponents, businessStatus, websiteUri. websiteUri makes the
//   call Place Details Enterprise: 1,000 calls a month free, then US$20 per 1,000 (Google's list, 13 Dec 2026).
//   The key is DanzStak's Places key from Secrets Manager (danzstak/places/google-key), never a setting.
// openStreetMap({ host, fetch }).lookup(row) → { places: [{ name, website }] } | null
//   Named places with a website tag within 250 m of the row's own position (rows without one: null). One Overpass
//   query a place, free; the public Overpass servers ask for under 10,000 a day and an honest User-Agent.
export const MAP_UA = "DanzStakSigmund/1.0 (+https://danzstak.com)";
export const PLACES_HOST = "https://places.googleapis.com/v1";
export const PLACES_FIELDS = "id,displayName,formattedAddress,addressComponents,businessStatus,websiteUri";
export const OVERPASS_HOST = "https://overpass-api.de/api/interpreter";
export const OSM_RADIUS_M = 250;
const TIMEOUT_MS = 7000;
// A Google place id (ChIJ…, 27 characters or more). The 20-hex fallback key (a place Google gave no id) is not one.
const GOOGLE_KEY = /^google-([A-Za-z0-9_-]{24,})$/;
export const googleIdOf = key => (String(key || "").match(GOOGLE_KEY) || [])[1] || "";

async function timed(fetchImpl, url, init) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try { return await fetchImpl(url, { ...init, signal: controller.signal }); }
  finally { clearTimeout(timer); }
}

export function googlePlaces({ apiKey, fetch: fetchImpl = globalThis.fetch } = {}) {
  const key = String(apiKey || "").trim();
  if (!key || typeof fetchImpl !== "function") return null;
  const headers = fields => ({ "content-type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": fields, "user-agent": MAP_UA });
  const details = async id => {
    const response = await timed(fetchImpl, `${PLACES_HOST}/places/${encodeURIComponent(id)}`, { method: "GET", headers: headers(PLACES_FIELDS) });
    if (!response.ok) return null;
    const place = await response.json();
    const country = (place.addressComponents || []).find(part => (part.types || []).includes("country"))?.shortText || "";
    return {
      name: String(place.displayName?.text || ""), address: String(place.formattedAddress || ""),
      website: /^https?:\/\//i.test(String(place.websiteUri || "")) ? String(place.websiteUri) : "",
      status: String(place.businessStatus || ""), country: String(country).toUpperCase()
    };
  };
  return {
    async lookup(row) {
      const byId = googleIdOf(row?.venueKey);
      if (byId) { const place = await details(byId); return place ? { ...place, byId: true } : null; }
      const where = String(row?.address || "").trim() || String(row?.locality || "").trim();
      const name = String(row?.name || "").trim();
      if (!name || !where) return null;
      const response = await timed(fetchImpl, `${PLACES_HOST}/places:searchText`, { method: "POST", headers: headers("places.id"), body: JSON.stringify({ textQuery: `${name} ${where}`.slice(0, 300), pageSize: 3 }) });
      if (!response.ok) return null;
      const id = String((await response.json()).places?.[0]?.id || "");
      if (!id) return null;
      const place = await details(id);
      return place ? { ...place, byId: false } : null;
    }
  };
}

export function overpassQuery(lat, lon, radius = OSM_RADIUS_M) {
  return `[out:json][timeout:10];nwr(around:${radius},${Number(lat).toFixed(6)},${Number(lon).toFixed(6)})["name"][~"^(website|contact:website|url)$"~"."];out tags 25;`;
}

export function openStreetMap({ host = OVERPASS_HOST, fetch: fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== "function") return null;
  return {
    async lookup(row) {
      const lat = Number(row?.lat), lon = Number(row?.lon);
      if (row?.lat === "" || row?.lon === "" || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
      const response = await timed(fetchImpl, host, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": MAP_UA }, body: `data=${encodeURIComponent(overpassQuery(lat, lon))}` });
      if (!response.ok) return null;
      const data = await response.json();
      const places = (data.elements || []).map(element => element.tags || {}).map(tags => ({ name: String(tags.name || ""), website: String(tags.website || tags["contact:website"] || tags.url || "") })).filter(place => place.name && /^https?:\/\//i.test(place.website));
      return { places };
    }
  };
}
