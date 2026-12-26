// "everytime a user uploads a song to spotify or somewhere sigmund should send the usera notification to fillout the royalties forms"
// "the notification should open the sigmund chat and and sigmund tells users how to use the ext" (owner 2026-12-26; spec 69).
// Once a day each member with a published EPK is looked up in Deezer's and Apple Music's public catalogues (epk-streaming.mjs), where
// distributors send the same release as to Spotify. Spotify itself isn't read: its terms bar automated reading. A release out in the last
// 30 days gets one bell notice; its row in the member's bell is also pushed to their devices (notice-push.mjs). One notice a day at most.
import { createHash } from "node:crypto";
import { appleArtist, appleArtistsFrom, appleReleasesFrom, deezerArtist, deezerArtistsFrom, deezerReleasesFrom } from "./epk-streaming.mjs";
import { ROYALTY_KEY } from "./royalty-sheet.mjs";

export const RELEASE_PARTITION = "release-watch", RELEASE_PREFS = "SETLISTRELEASES", RELEASE_TYPE = "release";
export const RELEASE_LIMITS = Object.freeze({ days: 30, members: 12, known: 400 });
const S = value => ({ S: String(value) }), DAY = 86400000;
export const titleKey = title => String(title || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+[-–—]\s+(single|ep)$|\s*\((single|ep)\)$/i, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const words = value => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
const daysAgo = (date, today) => Math.round((Date.parse(today) - Date.parse(date)) / DAY);

// Out by today and not older than 30 days, newest first. A pre-save with a later date waits until it's out.
export function freshReleases(releases, today, known = new Set()) {
  const seen = new Set();
  return releases.filter(item => { const id = titleKey(item.title), ago = /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? daysAgo(item.date, today) : -1; if (!id || known.has(id) || seen.has(id) || ago < 0 || ago > RELEASE_LIMITS.days) return false; seen.add(id); return true; }).sort((a, b) => b.date.localeCompare(a.date));
}
export function releaseNotice({ tableName, email, title, at }) {
  const address = String(email || "").trim().toLowerCase(), name = words(title);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !titleKey(name)) return null;
  return {
    TableName: tableName,
    Item: { userEmail: S(address), eventId: S(`${RELEASE_TYPE}#${createHash("sha256").update(titleKey(name)).digest("hex").slice(0, 24)}`), type: S(RELEASE_TYPE), title: S(name), createdAt: S(at), read: { BOOL: false }, expiresAt: { N: String(Math.floor(Date.parse(at) / 1000) + 90 * 86400) } },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export const releaseNoticeFields = item => item?.type?.S === RELEASE_TYPE ? { title: item.title?.S || "", name: "DanzStak", memberId: "", picture: "" } : {};

// The act's own records. An id in its links is the act. A name alone could be somebody else, so an artist found by name counts only
// when it also has a record the EPK already names.
export async function catalogueOf(fetchJson, kit) {
  const links = [...(kit.musicLinks || []), ...(kit.socialLinks || [])].map(link => link?.url), known = new Set([...(kit.releases || []).map(line => titleKey(String(line?.title ?? line).split(/\s+[-–—|]\s+|,|\(/)[0])), ...(kit.musicLinks || []).map(link => titleKey(link?.label))].filter(id => id.length > 3)), name = words(kit.artistName);
  const sites = [
    { ids: links.map(deezerArtist), search: () => fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=10`).then(data => deezerArtistsFrom(data, name)), albums: id => fetchJson(`https://api.deezer.com/artist/${id}/albums?limit=100`).then(deezerReleasesFrom) },
    { ids: links.map(appleArtist), search: () => fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(name)}&entity=musicArtist&limit=10`).then(data => appleArtistsFrom(data, name)), albums: id => fetchJson(`https://itunes.apple.com/lookup?id=${id}&entity=album&sort=recent&limit=50`).then(appleReleasesFrom) }
  ];
  const lists = await Promise.all(sites.map(async site => {
    const own = [...new Set(site.ids.filter(Boolean))].slice(0, 2);
    if (own.length) return (await Promise.all(own.map(site.albums))).flat();
    if (!name || !known.size) return [];
    const found = await Promise.all((await site.search()).slice(0, 2).map(site.albums));
    return found.filter(list => list.some(item => known.has(titleKey(item.title)))).flat();
  }).map(list => list.catch(() => [])));
  return lists.flat();
}

export function createReleaseWatch({ db, commands, toursTable, noticesTable, publicPartition, emailForUser, fetchJson, paused = async () => false, clock = Date.now }) {
  const { GetItemCommand, PutItemCommand, QueryCommand } = commands, key = (userId, sk) => ({ userId: S(userId), tourId: S(sk) });
  const get = async (userId, sk) => (await db.send(new GetItemCommand({ TableName: toursTable, Key: key(userId, sk), ConsistentRead: true }))).Item;
  async function rows(partition, extra) {
    const out = []; let from;
    do { const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": S(partition) }, ...extra, ...(from ? { ExclusiveStartKey: from } : {}) })); out.push(...(page.Items || [])); from = page.LastEvaluatedKey; } while (from);
    return out;
  }
  const alertsOn = async userId => (await get(userId, RELEASE_PREFS))?.off?.BOOL !== true;
  const setAlerts = async (userId, on) => { await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId, RELEASE_PREFS), name: S("New release notices"), off: { BOOL: !on }, updatedAt: S(new Date(clock()).toISOString()) } })); };
  // Who is due today, longest unseen first; a few each hour, so a day covers everyone without a rush on the catalogues.
  async function run({ deadline }) {
    const now = clock(), today = new Date(now).toISOString().slice(0, 10), at = new Date(now).toISOString(), counts = { looked: 0, sent: 0 };
    const [plans, marks] = await Promise.all([rows(publicPartition), rows(RELEASE_PARTITION)]), seen = new Map(marks.map(item => [item.tourId.S, item])), kits = new Map();
    for (const item of plans) { const owner = item.ownerId?.S; let kit; try { kit = JSON.parse(item.plan.S); kit = kit.kit || kit; } catch { continue; } if (owner && kit?.artistName) kits.set(owner, [...(kits.get(owner) || []), kit]); }
    const due = [...kits.keys()].filter(id => seen.get(id)?.checkedOn?.S !== today).sort((a, b) => (seen.get(a)?.checkedOn?.S || "").localeCompare(seen.get(b)?.checkedOn?.S || "")).slice(0, RELEASE_LIMITS.members);
    for (const userId of due) {
      if (clock() >= deadline) break;
      counts.looked += 1;
      const known = new Set(seen.get(userId)?.known?.SS || []); let sent = false;
      if (await alertsOn(userId) && !await paused(userId)) {
        const releases = (await Promise.all(kits.get(userId).slice(0, 5).map(kit => catalogueOf(fetchJson, kit)))).flat(), sheet = await get(userId, ROYALTY_KEY);
        try { for (const song of JSON.parse(sheet.plan.S).songs) known.add(titleKey(song.title)); } catch { /* no sheet yet */ } // already on their royalty sheet
        const next = freshReleases(releases, today, known)[0], notice = next && releaseNotice({ tableName: noticesTable, email: await emailForUser(userId).catch(() => ""), title: next.title, at });
        if (notice) { try { await db.send(new PutItemCommand(notice)); sent = true; } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; } known.add(titleKey(next.title)); }
      }
      if (sent) counts.sent += 1;
      const keep = [...known].filter(Boolean).slice(-RELEASE_LIMITS.known);
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(RELEASE_PARTITION, userId), checkedOn: S(today), ...(keep.length ? { known: { SS: keep } } : {}) } }));
    }
    return counts;
  }
  return { run, alertsOn, setAlerts };
}
