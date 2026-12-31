// A post on DanzStak itself (owner's phone, 29 Dec 2026: "Can you post the video you posted to FB to danzstak", then the file's name, then "Danzstak", and he only offered
// Facebook and Instagram again). It is the member's own ordinary post, seen by everyone, made after their Yes under it. What was shown is kept here until that Yes, and one Yes
// makes one post. He also keeps what he put up, so "the one you posted to Facebook" is one he knows.
//   SIGMUND#HOME           what is on the table for DanzStak: the video or picture that goes with it
//   SIGMUND#ATHOME#<post>  one that went up there
import { OUT } from "./posts-held.mjs";

export const TABLE = "SIGMUND#HOME", ATHOME = "SIGMUND#ATHOME#", WORDS_MOST = 5000, KEPT = 14 * 86400000, LATELY = 6;
const HOUR = 3600000, VIDEO = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime" }, PICTURE = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const ending = name => String(name || "").toLowerCase().match(/\.([a-z0-9]{2,4})$/)?.[1] || "", flat = value => String(value ?? "").replace(/\s+/g, " ").trim();
export const pageOfPost = id => `https://danzstak.com/p/${id}`;

// store: sigmund-machine.mjs. clip(userId, id) → { name, key } once the laptop sent it, or null. used(userId, id): its waiting copy may go. folderOf(userId): "users/<their prefix>/".
// copy(from, to, type): a copy of the file for the post. publish(userId, body) → { status, data }: the same way a member's own post is made. randomId(): a UUID.
export function createSigmundHome({ store, clip, used, folderOf, copy, publish, signPicture = () => "", aiLog = null, randomId, clock = Date.now, log = () => {} }) {
  const mine = async (userId, file) => new RegExp(`^${await folderOf(userId)}sigmund/[a-f0-9-]{36}\\.(jpg|png|webp)$`).test(file);
  // Shown, and nothing more: the number under which the Yes finds it.
  async function hold(userId, { clip: id = "", file = "" } = {}) { const plan = randomId(); await store.put(userId, TABLE, { plan, clip: String(id || ""), file: String(file || ""), until: clock() + HOUR }); return plan; }
  // Their Yes. Whoever takes the row out posts it, so two taps make one post; when nothing was made, it lies there again to be tried once more.
  async function put(userId, { plan, text, ratio }) {
    const words = aiLog ? await aiLog.label(userId, text) : String(text || "").trim(), kept = (await store.list(userId, TABLE, { limit: 5 })).find(one => one.key === TABLE); if (!words || words.length > WORDS_MOST) return [400, { code: "BAD" }]; if (!kept || kept.plan !== plan || kept.until < clock()) return [409, { code: "GONE" }];
    const taken = await store.take(userId, TABLE); if (taken?.plan !== plan) { if (taken) await store.put(userId, TABLE, { plan: taken.plan, clip: taken.clip, file: taken.file, until: taken.until }); return [409, { code: "GONE" }]; }
    const again = async why => { log("a post on DanzStak wasn't made", { reason: why }); const { key, rev, ...row } = taken; await store.put(userId, TABLE, row); return [200, { stuck: true, plan }]; };
    let media = null, name = "";
    try {
      if (taken.clip) { const film = await clip(userId, taken.clip), kind = VIDEO[ending(film?.name)]; if (!kind) return again("video"); name = film.name; media = { from: film.key, type: kind, end: ending(film.name) === "m4v" ? "mp4" : ending(film.name), is: "video" }; }
      else if (taken.file) { if (!await mine(userId, taken.file)) return again("picture"); media = { from: taken.file, type: PICTURE[ending(taken.file)], end: ending(taken.file), is: "image" }; }
      if (media) { media.key = `${await folderOf(userId)}${randomId()}.${media.end}`; await copy(media.from, media.key, media.type); }
    } catch (error) { return again(error?.name || "copy"); }
    const { status, data } = await publish(userId, { content: words, audience: "public", originalContentCertified: true, ...(media ? { mediaKey: media.key, mediaType: media.is, uploadSource: media.is === "video" ? "computer" : "mobile", ...(Number(ratio) > 0 ? { mediaRatio: Number(ratio) } : {}) } : {}) });
    if (status !== 201 || !data?.postId) return again(`status ${status}`);
    await aiLog?.out(userId, { place: "danzstak", words });
    // It is up: what fails from here on never makes it look as if it weren't.
    const soft = work => Promise.resolve().then(work).catch(error => log("a post on DanzStak wasn't noted", { reason: error?.name || "Error" }));
    await soft(() => store.put(userId, ATHOME + data.postId, { text: words.slice(0, 1500), at: new Date(clock()).toISOString(), ...(taken.clip ? { clip: taken.clip, name } : {}), ...(taken.file ? { file: taken.file } : {}) })); if (taken.clip) await soft(() => used(userId, taken.clip, new Date(clock()).toISOString()));
    return [200, { at: new Date(clock()).toISOString(), url: pageOfPost(data.postId) }];
  }
  // What went up lately, the newest first: on their Page, from the record posts-held.mjs keeps, and here.
  async function lately(userId) {
    const from = clock() - KEPT, there = (await store.list(userId, OUT, { limit: 100 })).map(row => ({ place: "Facebook", ...row })), home = []; for (const row of await store.list(userId, ATHOME, { limit: 100 })) if (Date.parse(row.at) < from) await store.take(userId, row.key); else home.push({ place: "DanzStak", ...row });
    return [...there, ...home].filter(row => Date.parse(row.at) > from && Date.parse(row.at) <= clock() && flat(row.text)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, LATELY).map(({ place, text, at, clip: id = "", name = "", file = "" }) => ({ place, text, at, video: Boolean(id), name, file }));
  }
  const story = async userId => (await lately(userId)).filter(one => one.place === "DanzStak").map(({ text, at }) => ({ place: "DanzStak", text, at, state: "here" }));
  return { hold, put, lately, story, look: async file => signPicture(file) };
}
