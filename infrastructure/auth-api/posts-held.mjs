// One Stop for posts (docs/tasks/90-sigmund-post-plan.md, "Stop holds the posts"; Sigmund's teacher, 28 Dec 2026: Stop said "Nothing goes out" while a post
// already at Facebook still went up). When an act is stopped, or DanzStak is locked, what waits at Facebook comes off with its words and photo kept here,
// and Instagram posts wait. Starting him again puts nothing back by itself: the member is asked once.
//   FACEBOOK#OUT#<post>   one that Sigmund put at Facebook and that isn't a card of the week: what is needed to put it back
//   FACEBOOK#HELD#<post>  the same, taken off. ask: the question about it is still open
//   FACEBOOK#HOLDERS      whose posts may be waiting, so a lockdown finds them without reading everybody
import { POST_WORDS, SOONEST } from "./sigmund-posts.mjs";

export const OUT = "FACEBOOK#OUT#", HELD = "FACEBOOK#HELD#", HOLDERS = "FACEBOOK#HOLDERS";
const DAY = 86400000, KEEP = 30 * DAY, TOLD = 14 * DAY, text = value => String(value ?? "").trim();

// reach(userId) → { page, app, call } or null. posts: coming, one. week (or null): holdUp, putBack, waiting, leave. instagram: hold, putBack, held, leave, drop.
export function createPostsHeld({ store, posts, week, instagram, reach, stopped, undoRows = async () => [], clock = Date.now, log = () => {} }) {
  const rows = async (userId, prefix, page) => (await store.list(userId, prefix)).map(({ key, value }) => ({ id: key.slice(prefix.length), ...value })).filter(row => !page || row.page === page.id);
  const put = (userId, prefix, { id, ...row }) => store.put(userId, prefix + id, row), soon = row => Date.parse(row.at) < clock() + SOONEST + 30000;
  async function note(userId, page, made) {
    for (const row of await rows(userId, OUT)) if (Date.parse(row.at) < clock() - TOLD) await store.take(userId, OUT + row.id); if (!made.length) return;
    await store.put(HOLDERS, `U#${userId}`, {}); for (const { id, text: words, at, file = "", link = "", clip = "", name = "" } of made) if (/^[\d_]{3,80}$/.test(id || "")) await put(userId, OUT, { id, page: page.id, text: text(words).slice(0, POST_WORDS), at: new Date(at).toISOString(), ...(file ? { file } : {}), ...(link ? { link } : {}), ...(clip ? { clip, ...(name ? { name } : {}) } : {}) });
  }
  // Moved or taken off by hand: what is kept about it follows.
  async function changed(userId, id, at) { const row = await store.take(userId, OUT + id); if (row && at) await store.put(userId, OUT + id, { ...row, at }); }

  // Everything of the member's that waits for its time comes off. Pressed twice or cut short, it goes on where it was. left: posts on the Page that Sigmund
  // doesn't know, so he couldn't put them back and doesn't touch them. failed: something of his that is still there, so it is tried again.
  async function hold(userId, { deadline = clock() + 8000 } = {}) {
    let left = 0, failed = await instagram.hold(userId).then(all => !all, () => true); const at = await reach(userId).catch(() => null); if (!at) return { held: await waiting(userId), left, failed };
    const { page, call } = at;
    try {
      const cards = week ? await week.holdUp(userId, page, call, { deadline }) : { failed: false, ids: [] }; failed ||= cards.failed; const mine = new Map((await rows(userId, OUT, page)).map(row => [row.id, row]));
      for (const post of await posts.coming(page, call)) {
        if (cards.ids.includes(post.id)) continue; const row = mine.get(post.id) || [...mine.values()].find(one => one.clip && one.text === post.text && Math.abs(Date.parse(one.at) - Date.parse(post.at)) < 60000); if (!row) { left += 1; continue; } mine.delete(row.id); if (clock() > deadline) { failed = true; break; }
        await put(userId, HELD, { ...row, text: post.text || row.text, at: post.at, ask: true, since: clock() }); // kept first, so nothing is lost if this stops halfway
        try { await call(`/${post.id}`, { method: "DELETE" }); await store.take(userId, OUT + row.id); } catch (error) { await store.take(userId, HELD + row.id); failed = true; log("scheduled post not held", { code: Number(error?.code) || 0 }); }
      }
      // A video Facebook is still working on isn't on its list yet: it comes off by its own number.
      for (const row of mine.values()) if (row.clip && Date.parse(row.at) > clock()) { if (clock() > deadline) { failed = true; break; } await put(userId, HELD, { ...row, ask: true, since: clock() }); try { await call(`/${row.id}`, { method: "DELETE" }); await store.take(userId, OUT + row.id); } catch (error) { await store.take(userId, HELD + row.id); failed = true; log("scheduled video not held", { code: Number(error?.code) || 0 }); } }
    } catch (error) { failed = true; log("scheduled posts not held", { code: Number(error?.code) || 0 }); }
    return { held: await waiting(userId), left, failed };
  }
  // How many the question is about.
  async function waiting(userId) { const at = await reach(userId).catch(() => null), [free, cards, there] = await Promise.all([rows(userId, HELD, at?.page), week && at ? week.waiting(userId, at.page) : 0, instagram.held(userId)]); return free.filter(row => row.ask).length + cards + there.filter(row => row.ask).length; }
  // How many of the member's own still wait at Facebook, by what is kept here: asked before the Page's key goes, because without it nobody can take them off.
  const planned = async userId => (await rows(userId, OUT)).filter(row => Date.parse(row.at) > clock()).length + (week ? await week.planned(userId) : 0) + await instagram.planned(userId);
  // What was taken off, with its words, until it is put back or deleted. The week's own cards stay in the week.
  async function list(userId) {
    const at = await reach(userId).catch(() => null), free = []; for (const row of await rows(userId, HELD, at?.page)) if (row.since < clock() - KEEP) await store.take(userId, HELD + row.id); else free.push({ id: row.id, text: row.text, at: row.at, photo: Boolean(row.file), late: soon(row) });
    return [...free, ...(await instagram.held(userId)).map(({ ask, ...row }) => row)].sort((a, b) => a.at.localeCompare(b.at));
  }
  // Back to Facebook and Instagram, each at its own time. Whoever takes the row out sends it, so two taps can't send it twice, and one that is on
  // Facebook's list already isn't sent again. One whose time has gone by stays off, with its words.
  async function putBack(event, userId, language, id = "") {
    const told = { back: 0, late: 0, failed: 0 }; if (await stopped(userId)) return told; const at = await reach(userId); if (!at) return told; const { page, app, call } = at, there = await posts.coming(page, call), made = [];
    for (const row of await rows(userId, HELD, page)) {
      if (id ? row.id !== id : !row.ask) continue; if (soon(row)) { told.late += 1; await put(userId, HELD, { ...row, ask: false }); continue; } if (!await store.take(userId, HELD + row.id)) continue;
      let now = there.find(post => post.text === row.text && Math.abs(Date.parse(post.at) - Date.parse(row.at)) < 60000)?.id || ""; if (!now) { const out = JSON.parse((await posts.one(event, userId, page, call, { text: row.text, at: row.at, picture: row.file ? 1 : 0, ...(row.clip ? { clip: row.clip } : {}) }, row.file, language, app, row.link)).body).done?.[0]; now = out?.ok ? out.post : ""; }
      if (!now) { await put(userId, HELD, { ...row, ask: true }); told.failed += 1; continue; } told.back += 1; made.push({ ...row, id: now });
      for (const { key, old } of await undoRows(userId)) if (old.posts?.includes(row.id)) await store.put(userId, key, { ...old, posts: old.posts.map(one => one === row.id ? now : one) }); // Take back still finds it
    }
    await note(userId, page, made); if (week && !id) { const cards = await week.putBack(event, userId, page, call, language, app); for (const key of Object.keys(told)) told[key] += cards[key]; } const more = await instagram.putBack(userId, id); for (const key of Object.keys(told)) told[key] += more[key] || 0;
    await check(userId); return told;
  }
  async function leave(userId) { const at = await reach(userId).catch(() => null); for (const row of await rows(userId, HELD)) if (row.ask) await put(userId, HELD, { ...row, ask: false }); if (week && at) await week.leave(userId, at.page); await instagram.leave(userId); }
  const drop = async (userId, id) => Boolean(await store.take(userId, HELD + id)) || instagram.drop(userId, id);
  // Stop pressed while something was on its way: it comes off again.
  async function check(userId) { if (await stopped(userId)) await hold(userId); }
  async function all({ deadline = clock() + 8000 } = {}) { let failed = 0; for (const { key } of await store.list(HOLDERS, "U#")) { if (clock() > deadline) { failed += 1; continue; } const out = await hold(key.slice(2), { deadline }).catch(() => ({ failed: true })); if (out.failed) failed += 1; } return { failed }; }
  // "Did the flyer go out?" (his teacher, 29 Dec 2026): his own posts of the last two weeks and what is planned. One whose time has come is asked for at
  // Facebook, so "up" is what Facebook says and not what the clock says. Instagram keeps only what waits or failed.
  async function story(userId) {
    const at = await reach(userId).catch(() => null); if (!at) return { page: "", posts: [] }; const { page, call } = at, from = clock() - TOLD;
    const [free, cards, there, off, waits] = await Promise.all([rows(userId, OUT, page), week ? week.told(userId, page) : [], instagram.coming(userId, page), list(userId), posts.coming(page, call).catch(() => null)]);
    const mine = [...free, ...cards].filter(row => Date.parse(row.at) > from).sort((a, b) => b.at.localeCompare(a.at)), past = mine.filter(row => Date.parse(row.at) <= clock()).slice(0, 5), still = row => !waits || Boolean(row.clip) || waits.some(post => post.id === row.id || post.text === row.text && Math.abs(Date.parse(post.at) - Date.parse(row.at)) < 60000), ahead = mine.filter(row => Date.parse(row.at) > clock() && still(row)) /* deleted by hand on Facebook: not coming any more (31 Dec 2026). A video isn't on its list while Facebook works on it */.reverse().slice(0, 10);
    const seen = await Promise.all(past.map(async ({ id, text: words, at: when }) => ({ place: "Facebook", text: words, at: when, state: await call(`/${id}`, { params: { fields: "is_published" } }).then(post => post?.is_published === true ? "up" : post?.is_published === false ? "failed" : "unsure", error => Number(error?.code) === 100 ? "gone" : "unsure") }))); // deleted by hand on Facebook: not spoken of as out any more
    return { page: page.name || "", instagram: Boolean(page.instagram), posts: [...seen.filter(post => post.state !== "gone"), ...ahead.map(({ text: words, at: when }) => ({ place: "Facebook", text: words, at: when, state: "planned" })), ...there.map(row => ({ place: "Instagram", text: row.text, at: row.at, state: row.failed ? "failed" : "planned" })), ...off.map(row => ({ place: row.place === "instagram" ? "Instagram" : "Facebook", text: row.text, at: row.at, state: "off" }))].slice(0, 20) };
  }
  // "Take that post down" (owner, 31 Dec 2026: a post that had been a test was out, and he could only stop planned ones). His own that Facebook says are up,
  // the newest first. Only one of these can go, by its own number, and "gone" is said when Facebook no longer has it.
  async function ups(userId) {
    const at = await reach(userId).catch(() => null); if (!at) return []; const { page, call } = at, mine = [...await rows(userId, OUT, page), ...(week ? await week.told(userId, page) : [])].filter(row => Date.parse(row.at) <= clock()).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
    return (await Promise.all(mine.map(async ({ id, text: words, at: when }) => await call(`/${id}`, { params: { fields: "is_published" } }).then(post => post?.is_published === true, () => false) ? { id, text: words, at: when } : null))).filter(Boolean);
  }
  async function takeDown(userId, id) {
    const at = await reach(userId).catch(() => null), post = at && (await ups(userId)).find(one => one.id === id); if (!post) return "none";
    const failed = await at.call(`/${id}`, { method: "DELETE" }).then(() => false, error => error); if (failed) { if (failed.code === 190) throw failed; const there = await at.call(`/${id}`, { params: { fields: "is_published" } }).then(() => true, error => ![100, 803].includes(Number(error?.code))); if (there) { log("post not taken down", { code: Number(failed.code) || 0 }); return "still"; } }
    await store.take(userId, OUT + id); if (week) await week.gone(userId, id); return "gone";
  }
  async function forget(userId) { for (const prefix of [OUT, HELD]) for (const row of await rows(userId, prefix)) await store.take(userId, prefix + row.id); await store.take(HOLDERS, `U#${userId}`); }
  return { note, changed, hold, planned, waiting, list, putBack, leave, drop, check, all, story, ups, takeDown, forget };
}
