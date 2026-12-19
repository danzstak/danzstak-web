// A tight database (owner 2026-12-13: "make a tight dbase"): once a day, and when the owner taps Count again, the venue
// directory is read once and counted for what makes it loose: rows listed twice, rows never checked, places that look
// closed, addresses on rows that aren't verified, free-mail addresses, places held for the lawyer, rows with no country,
// and "websites" that are only a social or listing page. Each count names the job that cleans it.
//
// Read only: this counts and changes nothing. The report holds counts only: never a name, an address, an email or a key.
// It is kept on one record ("ops#dbhealth", sessions table), and each day's record keeps the headline counts so the
// page draws a 14-day line without reading the directory.

import { DACH_HOLD } from "./dach-hold.mjs";
import { countryFromAddress } from "./country-fill.mjs";

export const HEALTH_ID = "ops#dbhealth";
export const STALE_DAYS = 90;
// What the count reads of each row (the email only to count shared and free-mail addresses; it never leaves the count).
// The mark, first-seen date and invite date only to pick which of a double stays (planDuplicates).
export const HEALTH_FIELDS = Object.freeze(["venueKey", "kind", "name", "locality", "address", "country", "regions", "website", "email", "status", "outletStatus", "contactVerdict", "contactCheckedAt", "signalGrade", "checkVerdict", "siteResult", "pressBounced", "duplicateOf", "firstSeenAt", "invitedAt"]);
// The headline counts, in the order the page shows them, and the job that cleans each one.
export const TIGHT_LINES = Object.freeze([
  { id: "duplicates", job: "merge" },
  { id: "unchecked", job: "verify" },
  { id: "closed", job: "closed" },
  { id: "unverified", job: "recheck" },
  { id: "freeMail", job: "recheck" },
  { id: "held", job: "lawyer" },
  { id: "noCountry", job: "country" },
  { id: "listing", job: "ownSite" },
  { id: "stale", job: "verify" }
]);
export const tightField = id => `tight_${id}`;

// Checked with no usable contact (the verdicts the checks write), and the ones that say a place may be gone.
export const NO_CONTACT = Object.freeze(["none-on-site", "maybe-person", "free-mail", "blocked", "not-on-site", "no-mx", "bounced", "site-down", "held", "wrong-type"]);
const GONE = Object.freeze({ "site-down": "siteDown", "no-mx": "noMx", bounced: "bounced" });
// Free-mail and internet-provider mailboxes: never a place's own address.
export const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "aol.com", "icloud.com", "me.com", "msn.com", "proton.me", "protonmail.com",
  "yahoo.co.uk", "hotmail.co.uk", "btinternet.com", "yahoo.fr", "hotmail.fr", "orange.fr", "free.fr", "wanadoo.fr", "laposte.net", "sfr.fr", "yahoo.it", "hotmail.it", "libero.it", "virgilio.it", "tiscali.it",
  "yahoo.es", "hotmail.es", "outlook.es", "gmx.de", "gmx.net", "web.de", "t-online.de", "mail.ru", "yandex.ru", "qq.com", "163.com", "comcast.net", "seznam.cz", "wp.pl", "o2.pl", "interia.pl"]);
// Social, link-page, listing, ticketing and map sites: a row whose "website" is one of these has no own site yet.
export const LISTING_HOSTS = Object.freeze(["facebook.com", "instagram.com", "linktr.ee", "linktree.com", "bandcamp.com", "soundcloud.com", "ra.co", "residentadvisor.net", "allevents.in", "feverup.com", "tiktok.com",
  "twitter.com", "x.com", "threads.net", "youtube.com", "beacons.ai", "carrd.co", "business.site", "sites.google.com", "linkin.bio", "lnk.bio", "taplink.cc", "songkick.com", "bandsintown.com", "dice.fm",
  "ticketmaster.com", "yelp.com", "tripadvisor.com", "foursquare.com", "wikipedia.org", "eventbrite.com", "eventbrite.co.uk", "eventbrite.it", "eventbrite.fr", "eventbrite.es", "eventbrite.com.au", "eventbrite.ca",
  "shotgun.live", "xceed.me", "skiddle.com", "seetickets.com", "wegottickets.com", "ticketweb.com", "axs.com", "livenation.com", "tixr.com", "partiful.com", "posh.vip", "mixcloud.com", "spotify.com",
  "google.com", "goo.gl", "bit.ly", "tumblr.com", "myspace.com"]);
// Germany, Austria, Switzerland and Liechtenstein: held only while DACH_HOLD is on (the lawyer said yes, owner 19 Dec 2026).
export const HELD_CODES = Object.freeze(["DE", "AT", "CH", "LI"]);
const HELD_WORDS = /(?<![\p{L}\p{N}])(germany|deutschland|austria|österreich|osterreich|switzerland|schweiz|suisse|svizzera|liechtenstein|berlin|hamburg|munich|münchen|cologne|köln|frankfurt|leipzig|dresden|stuttgart|düsseldorf|vienna|wien|graz|linz|innsbruck|salzburg|zurich|zürich|geneva|genève|basel|bern|lausanne|bremen|hannover|nürnberg|nuremberg|mannheim|karlsruhe|bonn|dortmund|münster|freiburg|mainz|wiesbaden|kassel|rostock|kiel|lübeck|luzern|lucerne|lugano|winterthur|st\. gallen|vaduz)(?![\p{L}\p{N}])/iu;

const text = (item, name) => {
  const value = item?.[name];
  if (!value) return "";
  if (typeof value === "string") return value;
  if ("S" in value) return String(value.S);
  if ("N" in value) return String(value.N);
  if ("L" in value) return value.L.map(entry => entry?.S || "").join(", ");
  if ("SS" in value) return value.SS.join(", ");
  return "";
};
export function hostOf(url) {
  const match = /^[a-z]+:\/\/([^/?#:]+)/i.exec(String(url || "").trim());
  const host = match ? match[1].toLowerCase() : "";
  return host.startsWith("www.") ? host.slice(4) : host;
}
export const isListing = host => !!host && LISTING_HOSTS.some(domain => host === domain || host.endsWith(`.${domain}`));
// A name for matching: no part in brackets or after " - ", no leading "the", letters and digits only.
export function nameKey(name) {
  let value = String(name || "").toLowerCase().replace(/\(.*?\)/g, " ").split(/\s[-|–—·@]\s/)[0];
  value = value.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/^\s*the\s+/, "");
  return value.split(/\s+/).filter(Boolean).join(" ");
}
// In Germany, Austria, Switzerland or Liechtenstein by its country, a two-letter code in capitals in its regions, its
// town or address, or its domain's ending. ("Rio de Janeiro" is not "DE".)
export function heldPlace(row) {
  if (!DACH_HOLD) return false; // the lawyer said yes (owner 19 Dec 2026, dach-hold.mjs)
  const country = text(row, "country").trim();
  if (HELD_CODES.includes(country.toUpperCase()) || HELD_WORDS.test(country)) return true;
  if (text(row, "regions").split(/[,\s/·|]+/).some(token => HELD_CODES.includes(token))) return true;
  if (HELD_WORDS.test(`${text(row, "locality")} ${text(row, "address")}`)) return true;
  return ["de", "at", "ch", "li"].includes(hostOf(text(row, "website")).split(".").pop());
}

// Rows listed twice (spec 49 Part 6c). Two rows are one place when they are the same kind and have the same name in the
// same town, or the same name and the same own site with no other town. A town is the part before its first comma
// ("Iowa City, IA" is Iowa City). Only a group that nothing in it contradicts is sure enough to mark:
//   - two own sites ("holocene.org" and a ticket reseller's page): for the owner to look at;
//   - two different verified addresses: for the owner to look at;
//   - two street numbers that share nothing ("123 Main St" and "45 Main St"): for the owner to look at.
// The same site and name in two towns is a chain or a move ("Keys on Main" in Tacoma and Seattle): never joined. A station
// listed as both an outlet and a radio station is two roles, not a double: never joined.
// In a sure group the row that stays is, in order: the one the group's marks already point to, a verified contact, one
// sent the release, an own site, any verdict, a street address, a Google place, the first seen, then by key. Every other
// row not yet marked gets a mark pointing to it. Nothing is merged or deleted: the merge is the owner's.
export const townKey = locality => String(locality || "").split(",")[0].normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
const streetNumbers = address => new Set(String(address || "").split(",")[0].match(/\d+/g) || []);
export function planDuplicates(items) {
  const rows = (items || []).filter(item => {
    const key = text(item, "venueKey");
    return key && !key.startsWith("meta-") && text(item, "status") !== "rejected" && text(item, "outletStatus") !== "rejected";
  });
  const own = row => { const host = hostOf(text(row, "website")); return host && !isListing(host) ? host : ""; };
  const parent = rows.map((_, index) => index);
  const find = index => { while (parent[index] !== index) { parent[index] = parent[parent[index]]; index = parent[index]; } return index; };
  const join = (a, b) => { parent[find(a)] = find(b); };
  const byTown = new Map(), bySite = new Map();
  rows.forEach((row, index) => {
    const kind = text(row, "kind") || "none", name = nameKey(text(row, "name")), town = townKey(text(row, "locality")), host = own(row);
    if (name.replace(/\s/g, "").length >= 4 && town) { const key = `${kind} ${name} ${town}`; if (byTown.has(key)) join(index, byTown.get(key)); else byTown.set(key, index); }
    if (name && host) { const key = `${kind} ${host} ${name}`; bySite.set(key, [...(bySite.get(key) || []), index]); }
  });
  let otherTowns = 0;
  for (const members of bySite.values()) {
    if (members.length < 2) continue;
    if (new Set(members.map(index => townKey(text(rows[index], "locality"))).filter(Boolean)).size > 1) { otherTowns += 1; continue; }
    for (const index of members.slice(1)) join(index, members[0]);
  }
  const groups = new Map();
  rows.forEach((_, index) => { const root = find(index); groups.set(root, [...(groups.get(root) || []), index]); });
  const pointedTo = new Map();
  for (const row of rows) { const to = text(row, "duplicateOf"); if (to) pointedTo.set(to, (pointedTo.get(to) || 0) + 1); }
  const rank = row => [pointedTo.get(text(row, "venueKey")) || 0, text(row, "contactVerdict") === "verified", !!text(row, "invitedAt"), !!own(row), !!text(row, "contactVerdict"),
    !!text(row, "address").trim(), text(row, "venueKey").startsWith("google-")].map(Number);
  const before = (a, b) => {
    const ra = rank(a), rb = rank(b);
    for (let index = 0; index < ra.length; index += 1) if (ra[index] !== rb[index]) return rb[index] - ra[index];
    const seen = (text(a, "firstSeenAt") || "~").localeCompare(text(b, "firstSeenAt") || "~");
    return seen || text(a, "venueKey").localeCompare(text(b, "venueKey"));
  };
  const sure = { groups: 0, extra: 0 }, look = { groups: 0, extra: 0, twoOwnSites: 0, twoVerified: 0, twoStreets: 0 }, marks = [];
  let marked = 0;
  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue;
    const members = indexes.map(index => rows[index]);
    const open = members.filter(row => !text(row, "duplicateOf"));
    marked += members.length - open.length;
    if (open.length < 2) continue;
    const sites = new Set(members.map(own).filter(Boolean));
    const addresses = new Set(members.filter(row => text(row, "contactVerdict") === "verified").map(row => text(row, "email").trim().toLowerCase()).filter(Boolean));
    const numbers = members.map(row => streetNumbers(text(row, "address"))).filter(set => set.size);
    const streetsDiffer = numbers.some((a, i) => numbers.slice(i + 1).some(b => ![...a].some(number => b.has(number))));
    const why = sites.size > 1 ? "twoOwnSites" : addresses.size > 1 ? "twoVerified" : streetsDiffer ? "twoStreets" : "";
    if (why) { look.groups += 1; look.extra += open.length - 1; look[why] += 1; continue; }
    const [keeper, ...rest] = open.sort(before);
    const sameTown = !!townKey(text(keeper, "locality")) && new Set(members.map(row => `${nameKey(text(row, "name"))} ${townKey(text(row, "locality"))}`)).size === 1;
    sure.groups += 1; sure.extra += rest.length;
    for (const row of rest) marks.push({ key: text(row, "venueKey"), keeper: text(keeper, "venueKey"), why: sameTown ? "name-town" : "site-name" });
  }
  return { sure, look, otherTowns, marked, marks };
}

// Addresses on rows that aren't verified (spec 49 Part 6d). The owner's rule: an address is kept only when it is verified
// on the place's own site, and never a free-mail or maybe-person address. Each such address goes into one bucket:
//   - move out, on the owner's tap: a free-mail address (or the check said free mail), a maybe-person address, or a
//     check that read the site and didn't find it ("not-on-site", "none-on-site") or found the place gone ("site-down",
//     "no-mx", "bounced");
//   - re-check: never checked. Sigmund's verify pass checks it (with a website), or his site pass first (without one);
//   - blocked: the site refused the check, and a refusal is never got past, so it is the owner's call.
// Never touched here: a place held for the lawyer (that move is the owner's own call) and a row sent the release.
// Another verdict (a wrong kind of place) is counted apart. The addresses themselves stay in the server.
const MOVE_OUT = Object.freeze(["free-mail", "maybe-person", "not-on-site", "none-on-site", "site-down", "no-mx", "bounced"]);
export function planAddresses(items) {
  const rows = (items || []).filter(item => {
    const key = text(item, "venueKey");
    return key && !key.startsWith("meta-") && text(item, "status") !== "rejected" && text(item, "outletStatus") !== "rejected";
  });
  const moveOut = Object.fromEntries([["total", 0], ...MOVE_OUT.map(why => [why, 0])]), recheck = { withSite: 0, noSite: 0 }, other = {}, moves = [];
  let blocked = 0, held = 0, sent = 0;
  for (const row of rows) {
    const email = text(row, "email"), verdict = text(row, "contactVerdict");
    if (!email.trim() || verdict === "verified") continue;
    if (heldPlace(row)) { held += 1; continue; }
    if (text(row, "invitedAt")) { sent += 1; continue; }
    const why = FREE_MAIL.has(email.trim().toLowerCase().split("@").pop()) ? "free-mail" : MOVE_OUT.includes(verdict) ? verdict : "";
    if (why) { moveOut[why] += 1; moveOut.total += 1; moves.push({ key: text(row, "venueKey"), was: email, why }); }
    else if (verdict === "blocked") blocked += 1;
    else if (!verdict) recheck[text(row, "website").trim() ? "withSite" : "noSite"] += 1;
    else other[verdict] = (other[verdict] || 0) + 1;
  }
  return { moveOut, recheck, blocked, held, sent, other, moves };
}

// One read of the directory, counted. Rows that are not assets (meta rows, rejected rows) are left out; old lodging rows
// are counted apart, as rows to remove.
export function directoryHealth(items, { now = Date.now() } = {}) {
  const rows = (items || []).filter(item => {
    const key = text(item, "venueKey");
    return key && !key.startsWith("meta-") && text(item, "status") !== "rejected" && text(item, "outletStatus") !== "rejected";
  });
  const byKind = {}, noContact = {}, unverifiedBy = {};
  const closed = { siteDown: 0, noMx: 0, bounced: 0, pressBounced: 0, gradedDead: 0, checkedClosed: 0, maybeClosed: 0, googleClosed: 0 };
  const lines = Object.fromEntries(TIGHT_LINES.map(line => [line.id, 0]));
  const unchecked = { noWebsite: 0, withWebsite: 0 }, held = { rows: 0, withEmail: 0 }, noCountry = { fillable: 0, byCountry: {} };
  let verified = 0, lodging = 0, notHttps = 0, subpage = 0;
  const staleBefore = now - STALE_DAYS * 86400000;
  const hostNames = new Map(), hostKinds = new Map(), emails = new Map();
  rows.forEach((row, index) => {
    const kind = text(row, "kind"), verdict = text(row, "contactVerdict"), website = text(row, "website").trim(), host = hostOf(website), email = text(row, "email").trim().toLowerCase();
    byKind[kind || "none"] = (byKind[kind || "none"] || 0) + 1;
    if (kind === "lodging") lodging += 1;
    if (verdict === "verified") verified += 1;
    else if (verdict) noContact[verdict] = (noContact[verdict] || 0) + 1;
    else { lines.unchecked += 1; unchecked[website ? "withWebsite" : "noWebsite"] += 1; }
    const checkedAt = Date.parse(text(row, "contactCheckedAt"));
    if (verdict && Number.isFinite(checkedAt) && checkedAt < staleBefore) lines.stale += 1;
    // Closed or dead: any one sign counts the row once.
    const signs = [GONE[verdict], text(row, "pressBounced") && "pressBounced", text(row, "signalGrade") === "dead" && "gradedDead", text(row, "checkVerdict") === "closed" && "checkedClosed",
      text(row, "outletStatus") === "maybe closed" && "maybeClosed", text(row, "siteResult") === "closed" && "googleClosed"].filter(Boolean);
    for (const sign of signs) closed[sign] += 1;
    if (signs.length) lines.closed += 1;
    if (email) {
      if (verdict !== "verified") { lines.unverified += 1; unverifiedBy[verdict || "unchecked"] = (unverifiedBy[verdict || "unchecked"] || 0) + 1; }
      if (FREE_MAIL.has(email.split("@").pop())) lines.freeMail += 1;
      emails.set(email, (emails.get(email) || 0) + 1);
    }
    if (heldPlace(row)) { held.rows += 1; if (email) { held.withEmail += 1; lines.held += 1; } }
    if (!text(row, "country").trim() && !text(row, "regions").trim()) {
      lines.noCountry += 1;
      // What the country fill could set from the row's own address (country-fill.mjs).
      const found = countryFromAddress(text(row, "address"));
      if (found) { noCountry.fillable += 1; noCountry.byCountry[found.country] = (noCountry.byCountry[found.country] || 0) + 1; }
    }
    if (host && isListing(host)) lines.listing += 1;
    else if (host) {
      if (!/^https:\/\//i.test(website)) notHttps += 1;
      if (/^[a-z]+:\/\/[^/]+\/[^?#]+/i.test(website)) subpage += 1;
      const names = hostNames.get(host) || new Set(); names.add(nameKey(text(row, "name"))); hostNames.set(host, names);
      const kinds = hostKinds.get(host) || new Set(); kinds.add(kind); hostKinds.set(host, kinds);
    }
  });
  // Listed twice: the rows still to mark in sure groups, and the ones for the owner to look at. Marked rows wait on the
  // owner's merge and are counted apart.
  const { marks, ...doubles } = planDuplicates(rows);
  const { moves, ...addresses } = planAddresses(rows);
  lines.duplicates = doubles.sure.extra + doubles.look.extra;
  const shared = [...emails.values()].filter(count => count > 1);
  return {
    rows: rows.length, byKind, verified, lines,
    detail: {
      duplicates: { groups: doubles.sure.groups + doubles.look.groups, extra: lines.duplicates, ...doubles, sameSiteOtherNames: [...hostNames.values()].filter(names => names.size > 1).length, outletAndRadio: [...hostKinds.values()].filter(kinds => kinds.has("outlet") && kinds.has("radio")).length, sharedEmails: { addresses: shared.length, rows: shared.reduce((sum, count) => sum + count, 0) } },
      unchecked, noContact, closed, unverified: unverifiedBy, addresses, held, noCountry,
      other: { noKind: byKind.none || 0, lodging, notHttps, subpage }
    }
  };
}

// What the page shows: each headline count now, its 14-day line from the day records, and amber when it grew in 7 days.
export function tightOf(days, records, saved) {
  const report = saved?.report || null;
  const lines = TIGHT_LINES.map(({ id, job }) => {
    let last = null;
    const series = days.map(day => { const value = records?.[day]?.[tightField(id)]; if (Number.isFinite(value)) last = value; return last; });
    const count = Number.isFinite(report?.lines?.[id]) ? report.lines[id] : null;
    if (count !== null) series[series.length - 1] = count;
    const weekAgo = series[series.length - 8];
    return { id, job, count, series, grew: count !== null && Number.isFinite(weekAgo) && count > weekAgo };
  });
  return { countedAt: String(saved?.countedAt || ""), rows: report?.rows ?? null, verified: report?.verified ?? null, lines, detail: report?.detail ?? null };
}

// The store (index.mjs wires it): one parallel read of the directory (only HEALTH_FIELDS), the report kept on
// HEALTH_ID, and the headline counts on the day's record. Once a day the hourly schedule claims the count (from 11:00
// UTC, at most one try an hour until it is done); a count that runs out of time keeps nothing and is tried next hour.
export const DAILY_FROM_HOUR = 11;
export const SEGMENTS = 4;
export function createTightStore({ db, commands, tables, dayRecord, clock = Date.now, segments = SEGMENTS }) {
  const { GetItemCommand, UpdateItemCommand, ScanCommand } = commands;
  const names = Object.fromEntries(HEALTH_FIELDS.map((field, index) => [`#h${index}`, field]));
  const projection = Object.keys(names).join(", ");
  const today = () => new Date(clock()).toISOString().slice(0, 10);
  async function scan(deadline) {
    const part = async segment => {
      const items = [];
      let start;
      do {
        if (clock() > deadline) { const error = new Error("The count ran out of time."); error.name = "TightTimeout"; throw error; }
        const page = await db.send(new ScanCommand({ TableName: tables.directory, Segment: segment, TotalSegments: segments, ProjectionExpression: projection, ExpressionAttributeNames: names, ...(start ? { ExclusiveStartKey: start } : {}) }));
        items.push(...(page.Items || []));
        start = page.LastEvaluatedKey;
      } while (start);
      return items;
    };
    return (await Promise.all(Array.from({ length: segments }, (_, segment) => part(segment)))).flat();
  }
  return {
    async read() {
      const item = (await db.send(new GetItemCommand({ TableName: tables.ops, Key: { sessionId: { S: HEALTH_ID } } }))).Item;
      if (!item?.report?.S) return null;
      try { return { report: JSON.parse(item.report.S), countedAt: item.countedAt?.S || "" }; } catch { return null; }
    },
    async count({ deadline = clock() + 20000 } = {}) {
      const report = directoryHealth(await scan(deadline), { now: clock() });
      const at = new Date(clock()).toISOString();
      await db.send(new UpdateItemCommand({ TableName: tables.ops, Key: { sessionId: { S: HEALTH_ID } }, UpdateExpression: "SET #type = :type, report = :report, countedAt = :at, countedDay = :day", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "ops_dbhealth" }, ":report": { S: JSON.stringify(report) }, ":at": { S: at }, ":day": { S: today() } } }));
      const day = dayRecord(clock());
      await db.send(new UpdateItemCommand({ TableName: tables.ops, Key: { sessionId: { S: day.id } }, UpdateExpression: `SET #type = :type, expiresAt = if_not_exists(expiresAt, :expires), ${TIGHT_LINES.map((line, index) => `#t${index} = :t${index}`).join(", ")}`,
        ExpressionAttributeNames: { "#type": "type", ...Object.fromEntries(TIGHT_LINES.map((line, index) => [`#t${index}`, tightField(line.id)])) },
        ExpressionAttributeValues: { ":type": { S: "ops_day" }, ":expires": { N: String(day.expires) }, ...Object.fromEntries(TIGHT_LINES.map((line, index) => [`:t${index}`, { N: String(report.lines[line.id]) }])) } }));
      return { rows: report.rows, countedAt: at };
    },
    // The hourly schedule's once a day: from DAILY_FROM_HOUR UTC, when today's count isn't done and no try in the last 50
    // minutes. Nothing to do: null.
    async daily({ deadline } = {}) {
      if (new Date(clock()).getUTCHours() < DAILY_FROM_HOUR) return null;
      try {
        await db.send(new UpdateItemCommand({ TableName: tables.ops, Key: { sessionId: { S: HEALTH_ID } }, UpdateExpression: "SET #type = :type, claimedAt = :now",
          ConditionExpression: "(attribute_not_exists(countedDay) OR countedDay <> :day) AND (attribute_not_exists(claimedAt) OR claimedAt < :cutoff)",
          ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "ops_dbhealth" }, ":now": { S: new Date(clock()).toISOString() }, ":day": { S: today() }, ":cutoff": { S: new Date(clock() - 50 * 60000).toISOString() } } }));
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return null; throw error; }
      return this.count({ deadline });
    }
  };
}
