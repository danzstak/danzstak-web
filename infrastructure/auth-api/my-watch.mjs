// My Numbers, part 3 (owner 2026-12-25; docs/tasks/68-my-numbers.md):
// "YouTube views for videos the artist confirms are theirs, through YouTube's official API. Read its rules on keeping data first.
//  Never add them to other numbers." · "One bell notice when sales or views clearly jump, at most one a day, with an off switch."
//
// YouTube's Developer Policies, read 25 Dec 2026: public statistics may not be kept over 30 days (III.E.4.b) and may not be used to
// make new metrics (III.E.4.h) unless YouTube approved the app for it. So only which videos are the member's is kept. The counts are
// asked for when the page opens, shown as YouTube gave them, never stored, compared, added up or used for a notice.
//
// The sales notice is about DanzStak's own live Bazaar orders. A sale puts the seller on a short list (saw); once a day the hourly
// schedule looks at each one: a release that sold at least 5 in the last 7 full days, and twice its usual week, gets one notice.
//   GET /me/numbers?view=watch · POST /me/numbers { op: "video-add" | "video-remove" | "alerts" }
export const WATCH_KEY = "NUMBERS#WATCH", WATCH_PARTITION = "numbers-watch", SALES_JUMP_TYPE = "sales_jump";
export const WATCH_LIMITS = Object.freeze({ videos: 50, least: 5, times: 2, restDays: 7, startsAtUtc: 17 });
const S = value => ({ S: String(value) }), VIDEO = /^[A-Za-z0-9_-]{11}$/, DAY = 86400000;
const words = (value, most) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most);

// The id in a YouTube link, or "": watch?v=, youtu.be, shorts, live, embed. A channel or a playlist isn't a video.
export function videoIdOf(link) {
  let url; try { url = new URL(String(link || "").trim()); } catch { return ""; }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, ""), parts = url.pathname.split("/").filter(Boolean);
  if (url.protocol !== "https:" && url.protocol !== "http:") return "";
  const id = host === "youtu.be" ? parts[0] : host === "youtube.com" || host === "youtube-nocookie.com" ? parts[0] === "watch" ? url.searchParams.get("v") : ["shorts", "live", "embed"].includes(parts[0]) ? parts[1] : "" : "";
  return VIDEO.test(id || "") ? id : "";
}

// sold: [{ key, title, units, date }] from DanzStak's own orders. today is left out: it isn't over.
// The release that jumped the most against its own usual week (the 4 weeks before), or null.
export function salesJump(sold, today) {
  const end = Date.parse(today), rows = new Map();
  for (const { key, title, units, date } of sold) {
    const ago = Math.round((end - Date.parse(date)) / DAY); if (ago < 1 || ago > 35) continue;
    const row = rows.get(key) || { key, title, count: 0, before: 0 }; row[ago <= 7 ? "count" : "before"] += units; rows.set(key, row);
  }
  return [...rows.values()].map(row => ({ key: row.key, title: row.title, count: row.count, usual: Math.round(row.before / 4) , ratio: row.count / Math.max(1, row.before / 4) }))
    .filter(row => row.count >= WATCH_LIMITS.least && row.ratio >= WATCH_LIMITS.times).sort((a, b) => b.ratio - a.ratio || b.count - a.count)
    .map(({ key, title, count, usual }) => ({ key, title, count, usual }))[0] || null;
}

export function salesJumpNotice({ tableName, email, jump, at }) {
  const address = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !jump) return null;
  return {
    TableName: tableName,
    // One a day: its id is the day.
    Item: { userEmail: S(address), eventId: S(`${SALES_JUMP_TYPE}#${at.slice(0, 10)}`), type: S(SALES_JUMP_TYPE), title: S(words(jump.title, 120)), quantity: { N: String(jump.count) }, usual: { N: String(jump.usual) }, createdAt: S(at), read: { BOOL: false }, expiresAt: { N: String(Math.floor(Date.parse(at) / 1000) + 90 * 86400) } },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export function salesJumpFields(item) {
  if (item?.type?.S !== SALES_JUMP_TYPE) return {};
  return { title: item.title?.S || "", quantity: Number(item.quantity?.N || 0), usual: Number(item.usual?.N || 0), name: "DanzStak", memberId: "", picture: "" };
}

export function createMyWatch({ db, commands, toursTable, noticesTable, newId, youtubeKey, epkVideos = async () => [], soldBy, emailForUser, clock = Date.now, fetcher = fetch, log = console.error }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand } = commands, key = (userId, sk) => ({ userId: S(userId), tourId: S(sk) });
  async function load(userId) {
    const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: key(userId, WATCH_KEY), ConsistentRead: true }))).Item;
    const plan = item ? JSON.parse(item.plan.S) : {};
    return { videos: Array.isArray(plan.videos) ? plan.videos : [], alertsOff: plan.alertsOff === true, told: plan.told || {}, revision: item?.revision?.S || "" };
  }
  // Read, change, save; again if another device saved in between.
  async function save(userId, edit) {
    for (let tries = 0; tries < 4; tries += 1) {
      const { revision, ...plan } = await load(userId), out = edit(plan); if (out?.error) return out;
      try {
        await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId, WATCH_KEY), name: S("My Numbers: watching"), plan: S(JSON.stringify(plan)), revision: S(newId(16)), updatedAt: S(new Date(clock()).toISOString()) }, ...(revision ? { ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(revision) } } : { ConditionExpression: "attribute_not_exists(tourId)" }) }));
        return out || {};
      } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
    }
    return { status: 409, error: "Your numbers changed on another device. Reload, then try again." };
  }
  // YouTube's own words and count, now. null = it didn't answer. A video that is private or gone isn't in the map.
  async function youtube(ids) {
    if (!ids.length) return new Map();
    const apiKey = await youtubeKey(); if (!apiKey) return null;
    try {
      const response = await fetcher(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&maxResults=50&id=${ids.join(",")}`, { headers: { "x-goog-api-key": apiKey }, signal: AbortSignal.timeout(6000) });
      if (!response.ok) { log("YouTube counts unavailable", { status: response.status }); return null; }
      return new Map(((await response.json()).items || []).filter(item => VIDEO.test(item?.id)).map(item => [item.id, { title: words(item.snippet?.title, 160), channel: words(item.snippet?.channelTitle, 100), views: /^\d{1,15}$/.test(item.statistics?.viewCount || "") ? Number(item.statistics.viewCount) : null }]));
    } catch (error) { log("YouTube counts unavailable", { errorName: error?.name || "Error" }); return null; }
  }
  async function view(userId) {
    const [mine, on, linked] = await Promise.all([load(userId), Promise.resolve(youtubeKey()).then(Boolean, () => false), epkVideos(userId).catch(() => [])]);
    const found = on ? await youtube(mine.videos.map(video => video.id)) : null, seen = new Set(mine.videos.map(video => video.id)), suggested = [];
    for (const link of linked) { const id = videoIdOf(link?.url); if (id && !seen.has(id) && suggested.length < 10) { seen.add(id); suggested.push({ id, label: words(link.label, 160) }); } }
    return { alerts: !mine.alertsOff, youtube: { on, answered: Boolean(found), at: new Date(clock()).toISOString(), videos: mine.videos.map(({ id }) => ({ id, ...(found?.get(id) || { title: "", channel: "", views: null }), gone: Boolean(found) && !found.has(id) })), suggested } };
  }
  async function change(userId, data) {
    if (data.op === "alerts") { if (typeof data.on !== "boolean") return { status: 400, error: "Choose on or off." }; return await save(userId, plan => { plan.alertsOff = !data.on; return { alerts: data.on }; }); }
    if (data.op === "video-remove") return await save(userId, plan => { plan.videos = plan.videos.filter(video => video.id !== data.id); return { removed: String(data.id || "") }; });
    const id = videoIdOf(data.url); if (!id) return { status: 400, error: "Paste the link of one YouTube video." };
    const found = await youtube([id]); if (!found) return { status: 503, error: "YouTube didn't answer. Try again in a minute." };
    if (!found.has(id)) return { status: 404, error: "YouTube doesn't show that video. It may be private or gone." };
    return await save(userId, plan => {
      if (plan.videos.some(video => video.id === id)) return { id };
      if (plan.videos.length >= WATCH_LIMITS.videos) return { status: 400, error: "That's the most videos one account can keep." };
      plan.videos.push({ id, addedOn: new Date(clock()).toISOString().slice(0, 10) }); return { id };
    });
  }

  // A live Bazaar sale: look at this seller's week in the next daily pass.
  const saw = async userId => { await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(WATCH_PARTITION, userId), soldOn: S(new Date(clock()).toISOString().slice(0, 10)) } })); };
  async function daily({ deadline }) {
    const now = clock(), today = new Date(now).toISOString().slice(0, 10), counts = { looked: 0, sent: 0 }; if (new Date(now).getUTCHours() < WATCH_LIMITS.startsAtUtc) return counts;
    let from;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": S(WATCH_PARTITION) }, ConsistentRead: true, Limit: 100, ...(from ? { ExclusiveStartKey: from } : {}) }));
      for (const item of page.Items || []) {
        if (clock() >= deadline) return counts; // the rest next hour
        if (item.checkedOn?.S === today) continue;
        const userId = item.tourId.S; counts.looked += 1;
        if (await look(userId, today, new Date(now).toISOString())) counts.sent += 1;
        // No sale since yesterday: nothing left to look at. A sale coming in just now keeps the row (its date changed).
        const same = { ExpressionAttributeValues: { ":d": item.soldOn }, ConditionExpression: "soldOn = :d" };
        try { await db.send(item.soldOn.S < today ? new DeleteItemCommand({ TableName: toursTable, Key: key(WATCH_PARTITION, userId), ...same }) : new PutItemCommand({ TableName: toursTable, Item: { ...item, checkedOn: S(today) }, ...same })); }
        catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
      }
      from = page.LastEvaluatedKey;
    } while (from);
    return counts;
  }
  async function look(userId, today, at) {
    const { alertsOff, told } = await load(userId); if (alertsOff) return false;
    const rested = new Date(Date.parse(today) - WATCH_LIMITS.restDays * DAY).toISOString().slice(0, 10);
    const sold = (await soldBy(userId, new Date(Date.parse(today) - 35 * DAY).toISOString().slice(0, 10))).filter(row => !(told[row.key] > rested)), jump = salesJump(sold, today); // not the same record again within a week
    const notice = jump && salesJumpNotice({ tableName: noticesTable, email: await emailForUser(userId).catch(() => ""), jump, at }); if (!notice) return false;
    try { await db.send(new PutItemCommand(notice)); } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    await save(userId, plan => { plan.told = { ...Object.fromEntries(Object.entries(plan.told).filter(([, day]) => day > rested)), [jump.key]: today }; });
    return true;
  }
  return { view, change, saw, daily };
}
