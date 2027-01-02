// Track lists for royalties (owner 2026-12-22: "Add BumaStemra (Netherlands) as a society in DanzStak's track list
// royalties feature"; "Not upload the audio but a track list"; "Free"). Plan: docs/tasks/65-setlist-royalties.md.
//
//   GET  /set-lists   the member's own lists, and the gigs of the last 90 days that still need one
//   POST /set-lists   { op: "save" | "status" | "delete" | "skip" | "reminders" | "songs" | "royalties" }  (a copied list is saved as a new one)
//
// One row per list in the member's own tours partition (SETLIST#<id>), so Delete my account erases it with the rest.
// DanzStak files nothing: "submitted" is only ever the member's own word. No audio, no society login, no fee.
//
// The reminder (hourly schedule, index.mjs): once a day the booking workspaces are read for shows played the day
// before; at noon at the venue the member gets one bell notice, and one more on day 3. Never twice (the notice's own
// key refuses a second), never for a hold or an offer, never once a list exists.
import { createHash } from "node:crypto";
import { ROYALTY_KEY, SHEET_LIMITS, cleanSheet } from "./royalty-sheet.mjs";
import { hasRoyaltyDesk } from "./account-plan.mjs";

const S = value => ({ S: String(value) }), N = value => ({ N: String(value) });
const MEMBER = /^[A-Za-z0-9-]{8,128}$/, LIST_ID = /^sl_[a-f0-9]{16}$/, DAY = /^\d{4}-\d{2}-\d{2}$/, HOUR = 3600000;
export const LIST_PREFIX = "SETLIST#", SKIP_PREFIX = "SETLISTSKIP#", PREFS_KEY = "SETLISTPREFS", SONGS_KEY = "SETLISTSONGS";
export const DUE_PARTITION = "set-list-due", STATE_KEY = { userId: S("set-list-state"), tourId: S("scan") };
export const WORKSPACE_KEY = "booking-workspace-v1";
export const STATUSES = ["draft", "ready", "exported", "submitted"];
export const SOCIETY_IDS = ["bumastemra", "bmi"];
export const LIMITS = { tracks: 200, lists: 500, bytes: 200000, gigDays: 90, songs: 2000, songBytes: 380000 };
export const TRACK_NOTES = { mix: 120, label: 120, bpm: 8, key: 12, length: 10, played: 20 };
export const NOTICE_TYPE = "set_list";
export const ACTS = ["dj", "band", "live"];

const text = (value, max) => typeof value === "string" ? value.normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const day = value => typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value ? value : "";
const clockTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "";
const gigKeyOf = value => typeof value === "string" && /^(venue|own):.{1,400}\|\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
export const gigHash = key => createHash("sha256").update(String(key)).digest("hex").slice(0, 24);

// A Spotify track link and nothing else, without its tracking tail.
export function spotifyLink(value) {
  try {
    const url = new URL(String(value || "").trim());
    const found = url.protocol === "https:" && url.hostname === "open.spotify.com" && /^\/(?:intl-[a-z]{2}\/)?track\/([A-Za-z0-9]{22})\/?$/.exec(url.pathname);
    return found ? `https://open.spotify.com/track/${found[1]}` : "";
  } catch { return ""; }
}

export function cleanList(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "That track list couldn't be read." };
  if (!Array.isArray(input.tracks)) return { error: "That track list couldn't be read." };
  if (input.tracks.length > LIMITS.tracks) return { error: `A track list holds up to ${LIMITS.tracks} tracks.` };
  const tracks = [];
  for (const track of input.tracks) {
    if (!track || typeof track !== "object") continue;
    const link = text(track.spotify, 300), spotify = spotifyLink(link);
    if (link && !spotify) return { error: "The Spotify link must be a track link from open.spotify.com." };
    const row = { title: text(track.title, 200), artist: text(track.artist, 200), writers: text(track.writers, 300), spotify };
    // What the DJ's software said about it, when it said so. Shown to the member; no society gets it.
    for (const [field, most] of Object.entries(TRACK_NOTES)) { const value = text(track[field], most); if (value) row[field] = value; }
    if (row.title || row.artist || row.writers || row.spotify) tracks.push(row);
  }
  const country = text(input.country, 2).toUpperCase();
  return { list: {
    event: text(input.event, 160), date: day(input.date), time: clockTime(input.time), endTime: clockTime(input.endTime), venue: text(input.venue, 160), address: text(input.address, 300), city: text(input.city, 120),
    country: /^[A-Z]{2}$/.test(country) ? country : "", performer: text(input.performer, 160), act: ACTS.includes(input.act) ? input.act : "dj",
    gig: gigKeyOf(input.gig), society: SOCIETY_IDS.includes(input.society) ? input.society : "", tracks
  } };
}

// My songs: the member's own titles, saved once in one row (title, the society's work number, writers; nothing else).
// The same rule as set-list-core.js: marks and spaces don't make another song.
export const songKey = title => String(title || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, "");
export function mergeSongs(have, more) {
  const songs = have.map(song => ({ ...song })), byWork = new Map(), byKey = new Map(); let added = 0;
  const index = song => { if (song.work) byWork.set(song.work, song); byKey.set(songKey(song.title), song); };
  songs.forEach(index);
  for (const entry of more) {
    const song = { title: text(entry?.title, 200), work: /^\d{1,15}$/.test(entry?.work) ? entry.work : "", writers: text(entry?.writers, 300) }, key = songKey(song.title);
    if (!key) continue;
    const twin = byKey.get(key), same = (song.work && byWork.get(song.work)) || (twin && (!twin.work || !song.work) ? twin : null);
    // A title saved by hand gains its number and writers when the society's file arrives.
    if (same) { if (song.work) Object.assign(same, song, { writers: song.writers || same.writers }); else same.writers ||= song.writers; index(same); }
    else { songs.push(song); index(song); added += 1; }
  }
  return { songs: songs.sort((a, b) => a.title.localeCompare(b.title, "en")), added };
}

// What a list still needs before it can be Ready. Writers are asked for, never required: the member may not know them.
export function missingFor(list, today) {
  const missing = ["event", "date", "venue", "city", "country", "performer"].filter(field => !list[field]);
  if (list.date && list.date > today) missing.push("future");
  if (!list.tracks.length) missing.push("tracks");
  else if (list.tracks.some(track => !track.title || !track.artist)) missing.push("trackNames");
  return missing;
}

// Which step may follow which. Submitted comes only from the member's own confirmation; reopening goes back to Draft.
export function canStep(from, to) {
  return ({ draft: ["ready"], ready: ["draft", "exported", "submitted"], exported: ["draft", "exported", "submitted"], submitted: ["draft"] })[from]?.includes(to) === true;
}

// ---- Gigs: the shows the calendar already holds (gig-calendar.js reads the same record) ----
const COUNTRY_NAMES = {
  NL: ["netherlands", "the netherlands", "nederland", "holland", "paesi bassi", "olanda", "pays-bas", "países bajos", "niederlande"], DE: ["germany", "deutschland", "germania", "allemagne", "alemania"], FR: ["france", "francia", "frankreich"],
  IT: ["italy", "italia", "italie", "italien"], ES: ["spain", "españa", "spagna", "espagne", "spanien"], BE: ["belgium", "belgië", "belgique", "belgien", "belgio"], GB: ["united kingdom", "uk", "england", "scotland", "wales", "northern ireland", "great britain"],
  US: ["united states", "united states of america", "usa", "u.s.a."], CH: ["switzerland", "schweiz", "suisse", "svizzera"], AT: ["austria", "österreich"], HR: ["croatia", "hrvatska"], PT: ["portugal"], PL: ["poland", "polska"], CZ: ["czechia", "czech republic", "česko"],
  DK: ["denmark", "danmark"], SE: ["sweden", "sverige"], NO: ["norway", "norge"], FI: ["finland", "suomi"], IE: ["ireland"], GR: ["greece"], HU: ["hungary"], RO: ["romania"], CA: ["canada"], AU: ["australia"], JP: ["japan"], BR: ["brazil", "brasil"], MX: ["mexico", "méxico"]
};
const COUNTRY_OF = new Map(Object.entries(COUNTRY_NAMES).flatMap(([code, names]) => names.map(name => [name, code])));
const US_ZONES = { "America/New_York": "CT DC DE FL GA IN KY MA MD ME MI NC NH NJ NY OH PA RI SC VA VT WV", "America/Chicago": "AL AR IA IL KS LA MN MO MS ND NE OK SD TN TX WI", "America/Denver": "CO ID MT NM UT WY", "America/Phoenix": "AZ", "America/Los_Angeles": "CA NV OR WA", "America/Anchorage": "AK", "Pacific/Honolulu": "HI" };
const US_STATE_ZONE = new Map(Object.entries(US_ZONES).flatMap(([zone, states]) => states.split(" ").map(state => [state, zone])));
const ZONES = { NL: "Europe/Amsterdam", DE: "Europe/Berlin", FR: "Europe/Paris", IT: "Europe/Rome", ES: "Europe/Madrid", BE: "Europe/Brussels", GB: "Europe/London", CH: "Europe/Zurich", AT: "Europe/Vienna", HR: "Europe/Zagreb", PT: "Europe/Lisbon", PL: "Europe/Warsaw", CZ: "Europe/Prague", DK: "Europe/Copenhagen", SE: "Europe/Stockholm", NO: "Europe/Oslo", FI: "Europe/Helsinki", IE: "Europe/Dublin", GR: "Europe/Athens", HU: "Europe/Budapest", RO: "Europe/Bucharest", JP: "Asia/Tokyo" };

// "Weteringschans 6, 1017 SG Amsterdam, Netherlands" → Amsterdam, NL. Only what the address says: a country it does not
// name stays empty and the member picks it.
export function placeOf(address, town = "") {
  const parts = [address, town].filter(Boolean).join(", ").split(",").map(part => part.trim()).filter(Boolean);
  let country = "", state = "", at = -1;
  parts.forEach((part, index) => {
    const code = COUNTRY_OF.get(part.toLowerCase());
    if (code) { country = code; if (at < 0) at = index; }
    const us = /^([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?$/.exec(part);
    if (us && US_STATE_ZONE.has(us[1])) { state = us[1]; at = at < 0 ? index : Math.min(at, index); }
  });
  if (state && !country) country = "US";
  if (country !== "US") state = "";
  const source = town.split(",").map(part => part.trim()).find(part => part && !COUNTRY_OF.has(part.toLowerCase()) && !US_STATE_ZONE.has(part)) || (at > 0 ? parts[at - 1] : "");
  // Drop the postcode around the town ("1017 SG Amsterdam", "10119 Berlin").
  const city = source.replace(/^\d{4}\s?[A-Z]{2}\s+/, "").replace(/^(?:[A-Z]{1,2}-)?\d{4,5}\s+/, "").trim();
  return { city: /\d/.test(city) ? "" : city.slice(0, 120), country, state };
}
export const zoneOf = ({ country, state }) => country === "US" ? US_STATE_ZONE.get(state) || "" : ZONES[country] || "";

// Noon at the venue, `days` after the show, as a UTC time. A place whose zone isn't known gets 20:00 UTC: daytime in the
// Americas, evening in Europe, never the middle of the night in either.
export function noonAfter(date, days, zone) {
  const [y, m, d] = date.split("-").map(Number), guess = Date.UTC(y, m - 1, d + days, 12);
  if (!zone) return guess + 8 * HOUR;
  const wall = at => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(at)).map(x => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
  let at = guess - (wall(guess) - guess);
  at -= wall(at) - guess;
  return at;
}

// Every show that was really on: Confirmed or Played. Holds, offers and pitches never count.
export function gigsOf(workspace) {
  const gigs = [];
  for (const venue of Array.isArray(workspace?.venues) ? workspace.venues : []) {
    const booking = venue?.booking || {}, date = day(booking.showDate), name = text(venue?.name, 160);
    if (!date || !name || !["Confirmed", "Played"].includes(booking.status)) continue;
    const address = text(venue.address, 300);
    gigs.push({ gig: `venue:${text(String(venue.venueKey || name), 400)}|${date}`, date, venue: name, address, ...placeOf(address) });
  }
  for (const show of Array.isArray(workspace?.ownShows) ? workspace.ownShows : []) {
    const date = day(show?.date), name = text(show?.venue, 160);
    if (!date || !name || !/^own_[a-f0-9]{12}$/.test(String(show.id || "")) || (show.state || "Confirmed") !== "Confirmed") continue;
    const address = text(show.address, 300), town = text(show.town, 160);
    gigs.push({ gig: `own:${show.id}|${date}`, date, venue: name, address, ...placeOf(address, town) });
  }
  return gigs.sort((a, b) => b.date.localeCompare(a.date));
}

// ---- The bell notice ----
export function setListNotice({ tableName, email, gig, step, at }) {
  const address = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !gigKeyOf(gig?.gig) || !["next_day", "day_3"].includes(step)) return null;
  return {
    TableName: tableName,
    Item: { userEmail: S(address), eventId: S(`${NOTICE_TYPE}#${gigHash(gig.gig)}#${step}`), type: S(NOTICE_TYPE), title: S(gig.venue), gigKey: S(gig.gig), createdAt: S(at), read: { BOOL: false }, expiresAt: N(Math.floor(Date.parse(at) / 1000) + 90 * 86400) },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export function setListNoticeFields(item) {
  if (item?.type?.S !== NOTICE_TYPE) return {};
  return { title: item.title?.S || "", gig: gigKeyOf(item.gigKey?.S || ""), name: "DanzStak", memberId: "", picture: "" };
}

export function createSetLists({ db, commands, authenticate, corsHeaders, toursTable, noticesTable, emailForUser, newId, clock = Date.now, releases = null, royaltyDesk = hasRoyaltyDesk }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand, ScanCommand } = commands;
  const iso = () => new Date(clock()).toISOString(), today = () => iso().slice(0, 10);
  const key = (userId, sk) => ({ userId: S(userId), tourId: S(sk) });
  const read = item => { try { return { ...JSON.parse(item.plan.S), id: item.tourId.S.slice(LIST_PREFIX.length), status: STATUSES.includes(item.status?.S) ? item.status.S : "draft", revision: item.revision?.S || "", updatedAt: item.updatedAt?.S || "", exportedAt: item.exportedAt?.S || "", submittedAt: item.submittedAt?.S || "" }; } catch { return null; } };
  const get = async (userId, sk) => (await db.send(new GetItemCommand({ TableName: toursTable, Key: key(userId, sk), ConsistentRead: true }))).Item || null;
  async function rows(partition, prefix, extra = {}) {
    const out = []; let from;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :u AND begins_with(tourId, :p)", ExpressionAttributeValues: { ":u": S(partition), ":p": S(prefix) }, ConsistentRead: true, ...extra, ...(from ? { ExclusiveStartKey: from } : {}) }));
      out.push(...(page.Items || [])); from = page.LastEvaluatedKey;
    } while (from);
    return out;
  }
  const listsOf = async userId => (await rows(userId, LIST_PREFIX)).map(read).filter(Boolean).sort((a, b) => (b.date || "9999").localeCompare(a.date || "9999") || b.updatedAt.localeCompare(a.updatedAt));
  const skipped = async userId => new Set((await rows(userId, SKIP_PREFIX)).map(item => item.tourId.S.slice(SKIP_PREFIX.length)));
  const remindersOn = async userId => (await get(userId, PREFS_KEY))?.remindersOff?.BOOL !== true;
  async function workspaceOf(userId) {
    const item = await get(userId, WORKSPACE_KEY);
    try { return item?.plan?.S ? JSON.parse(item.plan.S) : {}; } catch { return {}; }
  }
  const songsIn = item => { try { const songs = JSON.parse(item.plan.S).songs; return Array.isArray(songs) ? songs : []; } catch { return []; } };
  async function changeSongs(userId, data) {
    const item = await get(userId, SONGS_KEY), have = songsIn(item); let songs = have, added = 0;
    if (data.clear === true) songs = [];
    else if (Array.isArray(data.add) && data.add.length <= LIMITS.songs) ({ songs, added } = mergeSongs(have, data.add));
    else if (data.remove && typeof data.remove === "object") songs = have.filter(song => song.title !== data.remove.title || song.work !== (data.remove.work || ""));
    else return { status: 400, error: "Those songs couldn't be read." };
    const plan = JSON.stringify({ songs });
    if (songs.length > LIMITS.songs || Buffer.byteLength(plan, "utf8") > LIMITS.songBytes) return { status: 400, error: "You can keep up to 2,000 songs here." };
    try {
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId, SONGS_KEY), name: S("My songs"), plan: S(plan), revision: S(newId(16)), updatedAt: S(iso()) }, ...(item ? { ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(item.revision?.S || "") } } : { ConditionExpression: "attribute_not_exists(tourId)" }) }));
    } catch (error) {
      if (error?.name === "ConditionalCheckFailedException") return { status: 409, error: "Your songs changed on another device. Reload, then try again." };
      throw error;
    }
    return { songs, added };
  }
  // The royalty sheet (royalty-sheet.mjs): one row, saved whole. An old copy on another device never writes over a newer one.
  const royaltiesIn = item => { try { return { ...JSON.parse(item.plan.S), revision: item.revision?.S || "" }; } catch { return null; } };
  async function changeRoyalties(userId, data) {
    if (data.clear === true) { await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key(userId, ROYALTY_KEY) })); return { royalties: null }; }
    const { sheet, error } = cleanSheet(data.sheet);
    if (error) return { status: 400, error };
    const plan = JSON.stringify(sheet), before = String(data.revision || "");
    if (Buffer.byteLength(plan, "utf8") > SHEET_LIMITS.bytes) return { status: 400, error: "Your royalty sheet is too long." };
    const Item = { ...key(userId, ROYALTY_KEY), name: S("Royalty sheet"), plan: S(plan), revision: S(newId(16)), updatedAt: S(iso()) };
    try {
      await db.send(new PutItemCommand({ TableName: toursTable, Item, ...(before ? { ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(before) } } : { ConditionExpression: "attribute_not_exists(tourId)" }) }));
    } catch (failure) {
      if (failure?.name === "ConditionalCheckFailedException") return { status: 409, error: "Your royalty sheet changed on another device. Reload, then try again." };
      throw failure;
    }
    return { royalties: royaltiesIn(Item) };
  }
  async function overview(userId) {
    const [lists, skips, workspace, reminders] = await Promise.all([listsOf(userId), skipped(userId), workspaceOf(userId), remindersOn(userId)]);
    const have = new Set(lists.map(list => list.gig).filter(Boolean)), now = today(), from = new Date(clock() - LIMITS.gigDays * 24 * HOUR).toISOString().slice(0, 10);
    const gigs = gigsOf(workspace).filter(gig => gig.date <= now && gig.date >= from && !have.has(gig.gig) && !skips.has(gigHash(gig.gig))).map(({ state, ...gig }) => gig);
    return { lists, gigs, reminders, performer: text(workspace?.artist?.name, 160) };
  }

  async function write(userId, list, { id, status = "draft", previous = null, stamps = {} }) {
    const plan = JSON.stringify(list), revision = newId(16), at = iso();
    if (Buffer.byteLength(plan, "utf8") > LIMITS.bytes) return { error: "That track list is too long.", status: 400 };
    const Item = { ...key(userId, LIST_PREFIX + id), name: S("Track list"), plan: S(plan), status: S(status), revision: S(revision), updatedAt: S(at), ...stamps };
    try {
      await db.send(new PutItemCommand({ TableName: toursTable, Item, ...(previous ? { ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(previous) } } : { ConditionExpression: "attribute_not_exists(tourId)" }) }));
    } catch (error) {
      if (error?.name === "ConditionalCheckFailedException") return { error: "This track list changed on another device. Reload it, then try again.", status: 409 };
      throw error;
    }
    return { list: read(Item) };
  }
  const stampsOf = item => ({ ...(item?.exportedAt ? { exportedAt: item.exportedAt } : {}), ...(item?.submittedAt ? { submittedAt: item.submittedAt } : {}) });

  async function change(userId, data) {
    const op = String(data?.op || "");
    if (op === "reminders") {
      if (typeof data.on !== "boolean") return { status: 400, error: "Choose on or off." };
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId, PREFS_KEY), name: S("Track list reminders"), remindersOff: { BOOL: !data.on }, updatedAt: S(iso()) } }));
      return { reminders: data.on };
    }
    if (op === "songs") return await changeSongs(userId, data);
    // The bell notice for a new release (release-watch.mjs): on unless the member switches it off.
    if (op === "release-alerts" && releases) { if (typeof data.on !== "boolean") return { status: 400, error: "Choose on or off." }; await releases.setAlerts(userId, data.on); return { releaseAlerts: data.on }; }
    // The royalty desk isn't on every account (account-plan.mjs). A member can always delete what they saved there.
    if ((op === "release" || op === "royalties" && data.clear !== true) && !royaltyDesk(userId)) return { status: 403, error: "Royalties isn't open on your account.", code: "ROYALTY_DESK" };
    // A release's songs, filled from the store's catalogue, for the notice the member tapped (release-watch.mjs). Read only; nothing is kept.
    if (op === "release" && releases?.tracks) { const found = await releases.tracks(data.ref).catch(() => null); return found ? { release: found } : { status: 404, error: "That release wasn't found in the store's catalogue." }; }
    if (op === "royalties") return await changeRoyalties(userId, data);
    if (op === "skip") {
      const gig = gigKeyOf(data.gig);
      if (!gig) return { status: 400, error: "That gig wasn't found." };
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId, SKIP_PREFIX + gigHash(gig)), name: S("Track list not needed"), updatedAt: S(iso()) } }));
      return { skipped: gig };
    }
    if (op === "save") {
      const { list, error } = cleanList(data.list);
      if (error) return { status: 400, error };
      if (!data.id) return await create(userId, list);
      const item = LIST_ID.test(String(data.id)) ? await get(userId, LIST_PREFIX + data.id) : null;
      if (!item) return { status: 404, error: "That track list is gone." };
      if (item.status?.S === "submitted") return { status: 409, error: "You marked this list as submitted. Reopen it before changing it." };
      if (String(data.revision || "") !== item.revision?.S) return { status: 409, error: "This track list changed on another device. Reload it, then try again." };
      // Any change goes back to Draft: a file made from the old words must not pass for the new ones.
      return await write(userId, list, { id: data.id, previous: item.revision.S, stamps: stampsOf(item) });
    }
    if (op === "status") {
      const item = LIST_ID.test(String(data.id || "")) ? await get(userId, LIST_PREFIX + data.id) : null, list = item && read(item), to = String(data.status || "");
      if (!list) return { status: 404, error: "That track list is gone." };
      if (String(data.revision || "") !== list.revision) return { status: 409, error: "This track list changed on another device. Reload it, then try again." };
      if (!canStep(list.status, to)) return { status: 409, error: "That step isn't possible from here." };
      if (to === "submitted" && data.confirmed !== true) return { status: 400, error: "Confirm that you submitted this list yourself." };
      if (to !== "draft") { const missing = missingFor(list, today()); if (missing.length) return { status: 400, error: "This track list isn't complete yet.", missing }; }
      const { id, status, revision, updatedAt, exportedAt, submittedAt, ...content } = list, at = iso();
      return await write(userId, content, { id, status: to, previous: revision, stamps: { ...stampsOf(item), ...(to === "exported" ? { exportedAt: S(at) } : {}), ...(to === "submitted" ? { submittedAt: S(at) } : {}) } });
    }
    if (op === "delete") {
      if (!LIST_ID.test(String(data.id || ""))) return { status: 404, error: "That track list is gone." };
      await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key(userId, LIST_PREFIX + data.id) }));
      return { deleted: data.id };
    }
    return { status: 400, error: "That isn't something a track list can do." };
  }
  async function create(userId, list) {
    if ((await rows(userId, LIST_PREFIX, { ProjectionExpression: "tourId" })).length >= LIMITS.lists) return { status: 400, error: "You have the most track lists an account can keep. Delete an old one first." };
    return await write(userId, list, { id: `sl_${newId(16)}` });
  }

  async function handle(event, method) {
    const headers = { ...corsHeaders(event.headers?.origin), "content-type": "application/json", "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    const userId = await authenticate(event);
    if (!userId || !MEMBER.test(userId)) return reply(401, { error: "Authentication required." });
    if (method === "GET") {
      // Without the desk the page and the browser extension get no sheet; Download my data still does (savedSheet).
      const open = royaltyDesk(userId), kept = royaltiesIn(await get(userId, ROYALTY_KEY));
      return reply(200, { ...await overview(userId), songs: songsIn(await get(userId, SONGS_KEY)), royaltyDesk: open, royalties: open ? kept : null, ...(open ? {} : { savedSheet: kept }), ...(open && releases ? { releaseAlerts: await releases.alertsOn(userId) } : {}) });
    }
    if (method !== "POST") return reply(405, { error: "Method not allowed" });
    let data; try { data = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || ""); } catch { return reply(400, { error: "That track list couldn't be read." }); }
    const { status, error, ...result } = await change(userId, data);
    return error ? reply(status || 400, { error, ...result }) : reply(200, result);
  }

  // ---- The next-day reminder ----
  const STEPS = [["next_day", 1], ["day_3", 3]];
  async function plan({ deadline, now }) {
    const day = new Date(now).toISOString().slice(0, 10), state = (await db.send(new GetItemCommand({ TableName: toursTable, Key: STATE_KEY, ConsistentRead: true }))).Item;
    if (state?.day?.S === day && state.done?.BOOL === true) return { done: true, planned: 0 };
    let from = state?.day?.S === day && state.cursor?.S ? JSON.parse(state.cursor.S) : undefined, planned = 0, done = false;
    while (clock() < deadline) {
      const page = await db.send(new ScanCommand({ TableName: toursTable, FilterExpression: "tourId = :w", ExpressionAttributeValues: { ":w": S(WORKSPACE_KEY) }, ProjectionExpression: "userId, #plan", ExpressionAttributeNames: { "#plan": "plan" }, ...(from ? { ExclusiveStartKey: from } : {}) }));
      for (const item of page.Items || []) {
        const userId = item.userId?.S || ""; if (!MEMBER.test(userId)) continue;
        let workspace = {}; try { workspace = JSON.parse(item.plan.S); } catch { continue; }
        for (const gig of gigsOf(workspace)) for (const [step, days] of STEPS) {
          const at = noonAfter(gig.date, days, zoneOf(gig));
          if (at < now - 2 * HOUR || at >= now + 26 * HOUR) continue;
          await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(DUE_PARTITION, `${new Date(at).toISOString()}#${userId}#${gigHash(gig.gig)}#${step}`), memberId: S(userId), gigKey: S(gig.gig), step: S(step) } }));
          planned += 1;
        }
      }
      from = page.LastEvaluatedKey;
      if (!from) { done = true; break; }
    }
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...STATE_KEY, day: S(day), done: { BOOL: done }, ...(from ? { cursor: S(JSON.stringify(from)) } : {}) } }));
    return { done, planned };
  }
  async function remind({ deadline }) {
    const now = clock(), counts = { ...(await plan({ deadline, now })), sent: 0, dropped: 0 };
    const due = (await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :u AND tourId <= :now", ExpressionAttributeValues: { ":u": S(DUE_PARTITION), ":now": S(`${new Date(now).toISOString()}~`) }, Limit: 100 }))).Items || [];
    for (const item of due) {
      if (clock() >= deadline) break;
      const userId = item.memberId?.S || "", step = item.step?.S || "", late = now - Date.parse(item.tourId.S.slice(0, 24)) > 36 * HOUR;
      let sent = false;
      if (!late && MEMBER.test(userId) && await remindersOn(userId)) {
        // Read again now: the show may have been cancelled, moved, skipped or already answered since the plan was made.
        const gig = (await overview(userId)).gigs.find(entry => entry.gig === item.gigKey?.S);
        const notice = gig && setListNotice({ tableName: noticesTable, email: await emailForUser(userId).catch(() => ""), gig, step, at: new Date(now).toISOString() });
        if (notice) try { await db.send(new PutItemCommand(notice)); sent = true; } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
      }
      await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: item.userId, tourId: item.tourId } }));
      counts[sent ? "sent" : "dropped"] += 1;
    }
    return counts;
  }
  return { handle, remind };
}
