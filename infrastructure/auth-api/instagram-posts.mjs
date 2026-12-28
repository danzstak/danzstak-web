// Posts for the Instagram account linked to the member's connected Facebook Page (owner 2026-12-26: "and instagram too"; docs/tasks/72-facebook-page.md
// part 4). Meta's guides, read 26 Dec 2026 (developers.facebook.com/docs/instagram-platform/content-publishing, .../ig-user/media, .../media_publish):
// Instagram has no way to hold a post for later, so DanzStak keeps it and sends it at its time; it takes a JPEG "on a public server", 8 MB at most, 4:5
// to 1.91:1, 320 to 1440 wide; a container is made first, checked (status_code), then published; a container lasts 24 hours; 50 posts in 24 hours.
//   One row per post with the member's own records, so Delete my account takes them. A separate queue row holds only whose post is due and when:
//   whoever takes that row out sends the post, so two runs can't send it twice, and a move or a delete can't cross a send.
export const INSTAGRAM_RUN = "danzstak.instagram", IG_POST = "INSTAGRAM#POST#", IG_PICTURES = "INSTAGRAM#PICTURE", IG_MOST = 30;
export const isInstagramInvoke = event => event?.source === INSTAGRAM_RUN && !event?.requestContext;
// DanzStak's own posts always show the logo: without a picture, this card (1200 by 630) goes up.
export const IG_CARD = "https://danzstak.com/assets/danzstak-sigmund-card.jpg", IG_PICTURE_URL = "https://api.danzstak.com/facebook/picture/";
const MINUTE = 60000, EARLY = 10 * MINUTE, AGAIN = 5 * MINUTE, TRIES = 6, LOST = 2 * 3600000, TOO_LATE = 24 * 3600000;

// Width and height from a JPEG's own header; null when it isn't one.
export function jpegSize(bytes) {
  if (!bytes || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < bytes.length;) {
    if (bytes[at] !== 0xff) return null; const mark = bytes[at + 1]; if (mark === 0xff) { at += 1; continue; }
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { height: bytes[at + 5] * 256 + bytes[at + 6], width: bytes[at + 7] * 256 + bytes[at + 8] };
    at += 2 + bytes[at + 2] * 256 + bytes[at + 3];
  }
  return null;
}
export const fitsInstagram = file => { const size = file?.type === "image/jpeg" && file.bytes.length <= 8e6 ? jpegSize(file.bytes) : null; return Boolean(size && size.width >= 320 && size.width <= 1440 && size.width / size.height >= 0.799 && size.width / size.height <= 1.911); };

// store: get, put, take (facebook-connect.mjs) and list(userId, prefix) → [{ key, value }]. queue: put({ at, userId, id }) → its key, take(key) →
// true for the one who got it, due(iso) → [{ key, userId, id }]. pageOf(userId) → { id, token, app, instagram: { id } } or null.
export function createInstagram({ store, queue, graph, pageOf, pictures, stopped = async () => false, randomId, clock, log, wait = ms => new Promise(done => setTimeout(done, ms)) }) {
  const keyOf = id => `${IG_POST}${id}`, iso = at => new Date(at).toISOString();
  const rowsOf = async userId => (await store.list(userId, IG_POST)).map(({ key, value }) => ({ id: key.slice(IG_POST.length), ...value }));
  const keep = (userId, { id, ...row }) => store.put(userId, keyOf(id), row);
  const queued = async (userId, row, at) => { row.due = await queue.put({ at: iso(at), userId, id: row.id }); await keep(userId, row); };
  const drop = async (userId, row) => { if (row.picture) await store.take(IG_PICTURES, row.picture); await store.take(userId, keyOf(row.id)); };
  const stuck = row => row.state === "failed" || Date.parse(row.at) < clock() - LOST;

  // The list for Coming up. One that didn't go up stays there, said so, until they delete it.
  const coming = async (userId, page) => (await rowsOf(userId)).filter(row => row.page === page.id && row.state !== "held").map(row => ({ id: `ig_${row.id}`, place: "instagram", text: row.text, at: row.at, ...(stuck(row) ? { failed: true } : {}) }));
  async function schedule(userId, page, { text, at, file, house }) {
    if (!page.instagram?.id || !file && !house || (await rowsOf(userId)).length >= IG_MOST) return false;
    const row = { id: randomId(), page: page.id, ig: page.instagram.id, text, at: iso(Date.parse(at)), state: "waiting", tries: 0, ...(file ? { file } : {}) };
    await queued(userId, row, Math.max(clock(), Date.parse(at) - EARLY)); return true;
  }
  // → "" when done, or why not.
  async function change(userId, page, { action, id, at }) {
    const row = (await rowsOf(userId)).find(item => `ig_${item.id}` === id && item.page === page.id); if (!row) return "gone";
    const mine = await queue.take(row.due); if (action === "cancel") { if (!mine && !stuck(row)) return "sending"; await drop(userId, row); return ""; }
    if (!mine || stuck(row)) return "sending"; if (row.picture) await store.take(IG_PICTURES, row.picture); const { container, picture, ...fresh } = row;
    await queued(userId, { ...fresh, at: iso(Date.parse(at)), tries: 0 }, Math.max(clock(), Date.parse(at) - EARLY)); return "";
  }
  // Stopped (posts-held.mjs): off the queue, with everything kept. One that is on its way this moment is tried again.
  const rest = ({ container, picture, due, ...row }, ask = true) => ({ ...row, state: "held", ask }), off = async (userId, row, ask) => { if (row.picture) await store.take(IG_PICTURES, row.picture); await keep(userId, rest(row, ask)); };
  const planned = async userId => (await rowsOf(userId)).filter(row => row.state !== "held" && !stuck(row)).length;
  async function hold(userId) { let all = true; for (const row of await rowsOf(userId)) if (row.state !== "held" && !stuck(row)) { if (await queue.take(row.due)) await off(userId, row); else all = false; } return all; }
  const held = async userId => (await rowsOf(userId)).filter(row => row.state === "held").map(row => ({ id: `ig_${row.id}`, place: "instagram", text: row.text, at: row.at, photo: Boolean(row.file), late: Date.parse(row.at) < clock(), ask: row.ask === true }));
  async function putBack(userId, id = "") {
    const told = { back: 0, late: 0 }; for (const row of await rowsOf(userId)) if (row.state === "held" && (id ? `ig_${row.id}` === id : row.ask)) { if (Date.parse(row.at) < clock()) { told.late += 1; await keep(userId, { ...row, ask: false }); continue; } if (!await store.take(userId, keyOf(row.id))) continue; const { ask, ...fresh } = row; await queued(userId, { ...fresh, state: "waiting", tries: 0 }, Math.max(clock(), Date.parse(row.at) - EARLY)); told.back += 1; }
    return told;
  }
  const leave = async userId => { for (const row of await rowsOf(userId)) if (row.state === "held" && row.ask) await keep(userId, { ...row, ask: false }); };
  const take = async (userId, id) => { const row = (await rowsOf(userId)).find(item => `ig_${item.id}` === id && item.state === "held"); if (row) await drop(userId, row); return Boolean(row); };
  async function forget(userId) { for (const row of await rowsOf(userId)) { await queue.take(row.due); await drop(userId, row); } }

  async function send(userId, row) {
    const page = await pageOf(userId), at = Date.parse(row.at), fail = async why => { log("instagram post not sent", { why }); if (row.picture) await store.take(IG_PICTURES, row.picture); const { picture, ...rest } = row; await keep(userId, { ...rest, state: "failed" }); return "failed"; };
    if (!page || page.id !== row.page || page.instagram?.id !== row.ig) return fail("not connected"); if (clock() > at + TOO_LATE) return fail("too late");
    const call = (path, options = {}) => graph(path, { app: page.app, token: page.token, ...options }), later = async when => { await queued(userId, row, when); return "waiting"; };
    const again = async (why, code) => { row.tries += 1; if (code === 190 || row.tries >= TRIES) return fail(why); return later(Math.max(clock() + AGAIN, 0)); };
    if (!row.container) {
      let url = IG_CARD; if (row.file) { row.picture ||= randomId() + randomId(); await store.put(IG_PICTURES, row.picture, { userId, file: row.file, until: clock() + 26 * 3600000 }); url = `${IG_PICTURE_URL}${row.picture}.jpg`; }
      try { row.container = String((await call(`/${row.ig}/media`, { method: "POST", params: { image_url: url, caption: row.text } })).id || ""); } catch (error) { log("instagram container refused", { code: Number(error?.code) || 0 }); return again("container", error?.code); }
      if (!/^\d+$/.test(row.container)) { row.container = ""; return again("container"); } if (at > clock()) return later(at); await keep(userId, row); await wait(3000);
    }
    let state = ""; try { state = (await call(`/${row.container}`, { params: { fields: "status_code" } })).status_code; } catch (error) { return again("status", error?.code); }
    // A publish nobody answered is settled here on the next turn: Instagram says itself whether the post is up.
    if (state === "PUBLISHED") { await drop(userId, row); return "sent"; } if (state === "ERROR" || state === "EXPIRED") { row.container = ""; return again(state.toLowerCase()); } if (state !== "FINISHED") return again("still working");
    if (at > clock()) return later(at);
    try { await call(`/${row.ig}/media_publish`, { method: "POST", params: { creation_id: row.container } }); } catch (error) { log("instagram publish refused", { code: Number(error?.code) || 0 }); return again("publish", error?.code); }
    await drop(userId, row); return "sent";
  }
  // Every five minutes: what is due, the oldest first, each taken once.
  async function run({ deadline = clock() + 22000 } = {}) {
    const told = { sent: 0, waiting: 0, failed: 0 }; let due = []; due = await queue.due(iso(clock()));
    for (const item of due) {
      if (clock() > deadline - 9000) break; if (!await queue.take(item.key)) continue; const kept = await store.get(item.userId, keyOf(item.id)); if (!kept || kept.state === "failed" || kept.due !== item.key) continue;
      const row = { id: item.id, ...kept }; if (await stopped(item.userId)) { await off(item.userId, row); continue; } try { told[await send(item.userId, row)] += 1; } catch (error) { log("instagram run failed", { reason: error?.name || "Error" }); told.failed += 1; }
    }
    if (due.length) log("instagram run", told); return told;
  }
  // The picture, at an address nobody can guess, only from ten minutes before its post until it is up.
  async function picture(name) {
    const token = /^([a-z0-9-]{32,80})\.jpg$/i.exec(name || "")?.[1], kept = token && await store.get(IG_PICTURES, token); if (!kept || kept.until < clock()) return null;
    const loaded = await pictures(kept.userId, [kept.file], "en"); return loaded.files?.[0]?.type === "image/jpeg" ? loaded.files[0].bytes : null;
  }
  return { planned, coming, schedule, change, forget, run, picture, hold, held, putBack, leave, drop: take };
}
