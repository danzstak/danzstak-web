// "everytime a user uploads a song to spotify or somewhere sigmund should send the usera notification to fillout the royalties forms"
// "the notification should open the sigmund chat and and sigmund tells users how to use the ext" (owner 2026-12-26; spec 69).
// Once a day each member with a published EPK is looked up in Deezer's and Apple Music's public catalogues (epk-streaming.mjs), where
// distributors send the same release as to Spotify. Spotify itself isn't read: its terms bar automated reading. A release out in the last
// 30 days gets one bell notice each; its row in the member's bell is also pushed to their devices (notice-push.mjs). Three a day at most.
// The notice opens the royalty desk, so only accounts that have the desk get it (account-plan.mjs).
import { createHash } from "node:crypto";
import { hasRoyaltyDesk } from "./account-plan.mjs";
import { appleArtist, appleArtistsFrom, appleReleasesFrom, deezerArtist, deezerArtistsFrom, deezerReleasesFrom } from "./epk-streaming.mjs";

export const RELEASE_PARTITION = "release-watch", RELEASE_PREFS = "SETLISTRELEASES", RELEASE_TYPE = "release";
export const RELEASE_LIMITS = Object.freeze({ days: 30, members: 12, known: 400, perDay: 3 });
const S = value => ({ S: String(value) }), DAY = 86400000;
export const titleKey = title => String(title || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+[-–—]\s+(single|ep)$|\s*\((single|ep)\)$/i, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const words = value => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
const daysAgo = (date, today) => Math.round((Date.parse(today) - Date.parse(date)) / DAY);

// Out by today and not older than 30 days, newest first. A pre-save with a later date waits until it's out.
export function freshReleases(releases, today, known = new Set()) {
  const seen = new Set();
  return releases.filter(item => { const id = titleKey(item.title), ago = /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? daysAgo(item.date, today) : -1; if (!id || known.has(id) || seen.has(id) || ago < 0 || ago > RELEASE_LIMITS.days) return false; seen.add(id); return true; }).sort((a, b) => b.date.localeCompare(a.date));
}
export function releaseNotice({ tableName, email, title, at, url = "" }) {
  const address = String(email || "").trim().toLowerCase(), name = words(title);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !titleKey(name)) return null;
  return {
    TableName: tableName,
    Item: { userEmail: S(address), eventId: S(`${RELEASE_TYPE}#${createHash("sha256").update(titleKey(name)).digest("hex").slice(0, 24)}`), type: S(RELEASE_TYPE), title: S(name), ...(refOf(url) ? { ref: S(refOf(url)) } : {}), createdAt: S(at), read: { BOOL: false }, expiresAt: { N: String(Math.floor(Date.parse(at) / 1000) + 90 * 86400) } },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export const releaseNoticeFields = item => item?.type?.S === RELEASE_TYPE ? { title: item.title?.S || "", name: "DanzStak", memberId: "", picture: "", ...(refOf(item.ref?.S) ? { ref: item.ref.S } : {}) } : {};

// Which record a notice is about, so tapping it opens that release's songs filled in (owner 31 Dec 2026: "these numbers should already be in
// there because I clicked on the link for that track"; "yes the isrc should be there"). "deezer:<album id>" or "apple:<collection id>".
export function refOf(value) {
  const text = String(value ?? ""), ref = /^(deezer|apple):(\d{1,15})$/.exec(text); if (ref) return text;
  const deezer = /^https:\/\/(?:www\.)?deezer\.com\/(?:[a-z]{2}\/)?album\/(\d{1,15})(?:[/?#]|$)/.exec(text); if (deezer) return `deezer:${deezer[1]}`;
  const apple = /^https:\/\/music\.apple\.com\/.*\/album\/(?:[^/]+\/)?(\d{1,15})(?:[/?#]|$)/.exec(text); if (apple) return `apple:${apple[1]}`;
  return "";
}

// A release's songs from the store's own public catalogue, never a guess. Deezer's track record carries the ISRC (its site doesn't show it);
// Apple's public lookup doesn't, so a release read there comes back without one and the page says so.
export async function releaseTracks(fetchJson, value, limit = 30) {
  const ref = refOf(value); if (!ref) return null;
  const [site, id] = ref.split(":"), year = date => /^\d{4}/.test(String(date || "")) ? String(date).slice(0, 4) : "";
  if (site === "deezer") {
    const album = await fetchJson(`https://api.deezer.com/album/${id}`); if (!album || album.error || !album.title) return null;
    const list = (Array.isArray(album.tracks?.data) ? album.tracks.data : []).filter(track => Number.isSafeInteger(track?.id)).slice(0, limit);
    const full = await Promise.all(list.map(track => fetchJson(`https://api.deezer.com/track/${track.id}`).catch(() => null)));
    return { site: "Deezer", release: words(album.title), year: year(album.release_date), date: /^\d{4}-\d{2}-\d{2}$/.test(album.release_date || "") ? album.release_date : "",
      tracks: list.map((track, at) => { const one = full[at] && !full[at].error ? full[at] : {}; const isrc = String(one.isrc || track.isrc || "").toUpperCase(); return { title: words(one.title || track.title), artist: words(one.artist?.name || track.artist?.name || album.artist?.name), isrc: /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc) ? isrc : "" }; }).filter(track => track.title) };
  }
  const data = await fetchJson(`https://itunes.apple.com/lookup?id=${id}&entity=song&limit=${limit + 1}`), rows = Array.isArray(data?.results) ? data.results : [];
  const album = rows.find(row => row?.wrapperType === "collection"); if (!album) return null;
  return { site: "Apple Music", release: words(String(album.collectionName || "").replace(/\s+-\s+(Single|EP)$/i, "")), year: year(album.releaseDate), date: String(album.releaseDate || "").slice(0, 10),
    tracks: rows.filter(row => row?.wrapperType === "track" && row?.kind === "song").slice(0, limit).map(row => ({ title: words(row.trackName), artist: words(row.artistName), isrc: "" })).filter(track => track.title) };
}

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

export function createReleaseWatch({ db, commands, toursTable, noticesTable, publicPartition, emailForUser, fetchJson, paused = async () => false, clock = Date.now, desk = hasRoyaltyDesk }) {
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
      if (desk(userId) && await alertsOn(userId) && !await paused(userId)) {
        const releases = (await Promise.all(kits.get(userId).slice(0, 5).map(kit => catalogueOf(fetchJson, kit)))).flat();
        // A song that is on their royalty sheet already is told too: the band fills the sheet before the release and wants to hear that it's out (owner, 30 Dec 2026).
        // Every release out that day gets its own notice, each opening its own song (owner 31 Dec 2026: "Yes build and resend", after two
        // singles came out on one day and only one rang). A few a day at most; the rest come the next day, so a back catalogue never floods the bell.
        const due = freshReleases(releases, today, known).slice(0, RELEASE_LIMITS.perDay), email = due.length ? await emailForUser(userId).catch(() => "") : "";
        for (const next of due) {
          const notice = releaseNotice({ tableName: noticesTable, email, title: next.title, url: next.url, at });
          if (notice) { try { await db.send(new PutItemCommand(notice)); sent = true; } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; } known.add(titleKey(next.title)); }
        }
      }
      if (sent) counts.sent += 1;
      const keep = [...known].filter(Boolean).slice(-RELEASE_LIMITS.known);
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(RELEASE_PARTITION, userId), checkedOn: S(today), ...(keep.length ? { known: { SS: keep } } : {}) } }));
    }
    return counts;
  }
  return { run, alertsOn, setAlerts, tracks: ref => releaseTracks(fetchJson, ref) };
}
