// Club details after unlock (owner 2026-12-01: "When users unlock the club they should get all the info socials and such").
// The Booking Agent's club tiles look like a modern club search: photo, name, capacity, type, address and a row of
// social icons. A club with a public booking email or phone opens only after the member unlocks it; a club with no
// direct contact has nothing to sell, so it opens free (its site's emails and phones are then left out).
// The details come from the club's own public website (https only, no private networks, small reads; promoter-contact.mjs)
// and are kept on the club's shared record for 30 days, so the next member gets them at once. Nothing is guessed:
// a capacity the site doesn't state stays empty.
import { fetchPublicPage, extractContacts } from "./promoter-contact.mjs";

export const DETAILS_FRESH_DAYS = 30;
export const SOCIAL_KEYS = ["instagram", "facebook", "x", "tiktok", "youtube", "soundcloud", "bandcamp", "residentAdvisor"];
const WORKSPACE_ID = "booking-workspace-v1", UNLOCK_PREFIX = "TOUR_MANAGER#CONTACT_UNLOCK#", DAY_MS = 86400000;
const validVenueKey = value => typeof value === "string" && value.length >= 6 && value.length <= 240 && /^[a-zA-Z0-9_.:-]+$/.test(value);
const validEmail = value => typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// "Capacity: 700", "capacity of 1,200", "holds 500 people", "500-capacity room", "capienza 300", "jauge 400", "aforo 250".
export function extractCapacity(html) {
  const text = String(html || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  const number = "(\\d{1,3}(?:[,.]\\d{3})|\\d{2,5})";
  const patterns = [
    new RegExp(`\\b(?:capacity|capienza|capacité|jauge|aforo|kapazität)\\s*(?:of|is|:|-|–|di|de)?\\s*(?:up to|approx\\.?|about|circa|ca\\.?|~)?\\s*${number}`, "i"),
    new RegExp(`\\bholds?\\s+(?:up to\\s+)?${number}\\s*(?:people|persons|guests|standing)?`, "i"),
    new RegExp(`\\b${number}[\\s-]*(?:capacity|cap\\b|person venue|people capacity)`, "i")
  ];
  for (const pattern of patterns) {
    const found = text.match(pattern);
    if (!found) continue;
    const value = Number(found[1].replace(/[,.]/g, ""));
    if (Number.isInteger(value) && value >= 20 && value <= 100000) return value;
  }
  return null;
}

const SOCIAL_MORE = [
  ["x", /https:\/\/(?:www\.)?(?:x|twitter)\.com\/(?!intent|share|home|hashtag|search|i\/)[A-Za-z0-9_]{2,15}\/?(?=["'?#\s<])/],
  ["tiktok", /https:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.]{2,24}\/?/],
  ["youtube", /https:\/\/(?:www\.)?youtube\.com\/(?:@[A-Za-z0-9_.-]{2,40}|channel\/[A-Za-z0-9_-]{10,40}|c\/[A-Za-z0-9_.-]{2,60}|user\/[A-Za-z0-9_.-]{2,60})\/?/]
];

// Social pages, capacity, emails and phones a club publishes on its own site.
export function readVenuePage(html, base) {
  const found = extractContacts(html, base), social = { ...found.social }, page = String(html || "");
  for (const [name, pattern] of SOCIAL_MORE) { const match = page.match(pattern); if (match && !social[name]) social[name] = match[0].replace(/\/$/, ""); }
  return { social, capacity: extractCapacity(html), emails: found.emails, phones: found.phones, contactPage: found.contactPage };
}

export function cleanSocial(value = {}) {
  const out = {};
  for (const key of SOCIAL_KEYS) if (typeof value[key] === "string" && /^https:\/\/[^\s"'<>]{8,300}$/.test(value[key])) out[key] = value[key];
  return out;
}

// Reads the club's home page, and its contact page when the home page lacks something.
export async function lookUpVenue(website, options = {}) {
  const home = await fetchPublicPage(website, options);
  if (!home) return null;
  let found = readVenuePage(home.html, home.url);
  const missing = !found.capacity || !found.emails.length || Object.keys(found.social).length < 2;
  if (missing && found.contactPage) {
    const contact = await fetchPublicPage(found.contactPage, options);
    if (contact) {
      const more = readVenuePage(contact.html, contact.url);
      found = { social: { ...more.social, ...found.social }, capacity: found.capacity || more.capacity, emails: [...new Set([...found.emails, ...more.emails])].slice(0, 3), phones: [...new Set([...found.phones, ...more.phones])].slice(0, 2) };
    }
  }
  return { social: cleanSocial(found.social), capacity: found.capacity || null, emails: found.emails.slice(0, 3), phones: found.phones.slice(0, 2) };
}

export function createVenueDetails({ db, commands, toursTable, directoryTable, lookUp = lookUpVenue, now = () => Date.now() }) {
  const { GetItemCommand, UpdateItemCommand } = commands;

  async function cached(venueKey) {
    try {
      const result = await db.send(new GetItemCommand({ TableName: directoryTable, Key: { venueKey: { S: venueKey } }, ProjectionExpression: "detailSocial, capacity, detailEmails, detailPhones, detailsCheckedAt" }));
      const item = result.Item;
      if (!item?.detailsCheckedAt?.S || now() - Date.parse(item.detailsCheckedAt.S) > DETAILS_FRESH_DAYS * DAY_MS) return null;
      let social = {}, emails = [], phones = [];
      try { social = JSON.parse(item.detailSocial?.S || "{}"); emails = JSON.parse(item.detailEmails?.S || "[]"); phones = JSON.parse(item.detailPhones?.S || "[]"); } catch {}
      return { social: cleanSocial(social), capacity: Number(item.capacity?.N) || null, emails: Array.isArray(emails) ? emails.filter(validEmail).slice(0, 3) : [], phones: Array.isArray(phones) ? phones.map(String).slice(0, 2) : [], checkedAt: item.detailsCheckedAt.S };
    } catch (error) { console.error("Club details cache unavailable:", error.name); return null; }
  }

  async function remember(venueKey, details) {
    const values = { ":social": { S: JSON.stringify(details.social) }, ":emails": { S: JSON.stringify(details.emails) }, ":phones": { S: JSON.stringify(details.phones) }, ":at": { S: details.checkedAt } };
    const sets = ["detailSocial = :social", "detailEmails = :emails", "detailPhones = :phones", "detailsCheckedAt = :at"];
    if (details.capacity) { values[":capacity"] = { N: String(details.capacity) }; sets.push("capacity = :capacity"); }
    // Only clubs already in the database get details; a lookup never creates a record of its own.
    try { await db.send(new UpdateItemCommand({ TableName: directoryTable, Key: { venueKey: { S: venueKey } }, UpdateExpression: `SET ${sets.join(", ")}`, ConditionExpression: "attribute_exists(venueKey)", ExpressionAttributeValues: values })); }
    catch (error) { if (error.name !== "ConditionalCheckFailedException") console.error("Club details not saved:", error.name); }
  }

  // POST /booking-pipeline { action: "venue_details", venueKey }
  async function details(userId, data, reply) {
    const venueKey = String(data?.venueKey || "");
    if (!validVenueKey(venueKey)) return reply(400, { error: "Choose a saved club." });
    const workspace = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: WORKSPACE_ID } }, ConsistentRead: true }));
    let plan = {}; try { plan = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { plan = {}; }
    const venue = (Array.isArray(plan.venues) ? plan.venues : []).find(item => item?.venueKey === venueKey);
    if (!venue) return reply(409, { error: "Save this club to your booking list first." });
    const hasContact = (venue.emails || []).some(validEmail) || (venue.phones || []).length > 0;
    if (hasContact) {
      const unlock = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: `${UNLOCK_PREFIX}${venueKey}` } }, ConsistentRead: true }));
      if (unlock.Item?.status?.S !== "active") return reply(402, { error: "Unlock this club to see its details.", locked: true });
    }
    let found = await cached(venueKey);
    if (!found) {
      const website = (Array.isArray(venue.websites) ? venue.websites : []).find(value => typeof value === "string" && /^https:\/\//.test(value));
      const read = website ? await lookUp(website).catch(() => null) : null;
      found = { social: read?.social || {}, capacity: read?.capacity || null, emails: read?.emails || [], phones: read?.phones || [], checkedAt: new Date(now()).toISOString() };
      if (read) await remember(venueKey, found);
    }
    // A free (no-contact) club never hands out contacts found on its site: those are what an unlock sells.
    return reply(200, { venueKey, social: found.social, capacity: found.capacity, emails: hasContact ? found.emails : [], phones: hasContact ? found.phones : [], checkedAt: found.checkedAt });
  }

  return { details };
}
