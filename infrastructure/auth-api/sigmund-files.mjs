// Files from the band's phone to its own laptop (docs/tasks/92-sigmund-window.md, "Files to the laptop"; owner 28 Dec 2026: "With uploads open", "To send files to the
// server"). The phone puts a file in the member's own private folder, the laptop fetches it at its next call, says it has it, and DanzStak's copy is deleted. One that is
// never fetched goes after seven days. Never music (DanzStak hosts none), never a program. Nothing here opens a file or shows it to anyone else.
export const FOLDER = "SIGMUND#FOLDER", CLIPS = "SIGMUND#CLIP#", CLIPS_MOST = 5, POST_MOST = 60 * 1024 ** 2; // POST_MOST: what DanzStak can hand to Facebook in one go
export const FILES = "SIGMUND#FILE#", FILE_MOST = 2 * 1024 ** 3, FILES_MOST = 20, KEEP_MS = 7 * 86400000, HALF_MS = 86400000;
const KINDS = new Set("jpg jpeg png webp heic heif gif mp4 mov m4v webm pdf txt csv docx xlsx pptx zip".split(" ")), PICTURES = new Set("jpg jpeg png webp heic gif".split(" ")), CLIPKINDS = new Set("mp4 mov m4v webm".split(" ")), MUSIC = new Set("mp3 wav aif aiff flac m4a aac ogg opus wma alac".split(" ")), ID = /^[a-f0-9]{32}$/;
const ending = name => name.toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] || "";
export const cleanFile = value => String(value ?? "").normalize("NFC").replace(/[\p{C}\\/:*?"<>|]/gu, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").replace(/^(.{1,100}).*?(\.[A-Za-z0-9]{1,5})$/u, "$1$2").slice(0, 110);

// What lies in the laptop's Sigmund folder, as the app names it: pictures and clips, one folder down at most, and the names of their own songs (docs/tasks/95-sigmund-makes-the-media.md, 3e), which never leave the laptop. It is only a list of names; what the app sends is looked at again when it comes.
export function cleanFolder(list) {
  return (Array.isArray(list) ? list : []).slice(0, 300).map(one => ({ name: String(one?.name ?? "").normalize("NFC"), size: Number(one?.size), at: Number(one?.at) || 0 }))
    .filter(({ name, size }) => name.length <= 200 && !/[\p{C}\\:*?"<>|]/u.test(name) && name.split("/").length <= 2 && name.split("/").every(part => part.trim() && !/^\.+$/.test(part)) && (PICTURES.has(ending(name)) || CLIPKINDS.has(ending(name)) || isSong(name)) && Number.isSafeInteger(size) && size > 0);
}
const SONGS = new Set("mp3 m4a wav flac wma aac".split(" "));
export const isSong = name => SONGS.has(ending(String(name)));
// "Eroticon - More Machine - 03 Night Tram (Club Mix).mp3" is "Night Tram (Club Mix)". The same title twice, as an MP3 and a WAV, is one song.
export const titleOf = name => { const stem = String(name).split("/").pop().replace(/\.[^.]+$/, "").trim(); return stem.match(/(?:^|\s-\s)\d{1,2}[ .-]+(\D.*)$/)?.[1].trim() || stem; };
export function songsOf(list) { const had = new Set(); return (list || []).filter(one => isSong(one.name) && !had.has(titleOf(one.name).toLowerCase()) && had.add(titleOf(one.name).toLowerCase())).slice(0, 60).map(one => one.name); }
export const isPicture = name => PICTURES.has(ending(name));

// store: sigmund-machine.mjs. keyOf(userId, id): the object's place. head(key) → { size } or null. drop(key): deletes it.
export function createSigmundFiles({ store, keyOf, signPut, signGet, head, drop, randomId, read = async () => null, clock = Date.now }) {
  const rows = userId => store.list(userId, FILES, { limit: 100 }), row = async (userId, id) => ID.test(id) ? (await rows(userId)).find(one => one.key === FILES + id) || null : null, end = async (userId, one) => { await drop(await keyOf(userId, one.key.slice(FILES.length))); await store.take(userId, one.key); };
  async function open(userId, { name, size }) {
    const clean = cleanFile(name), kind = ending(clean), bytes = Number(size); if (MUSIC.has(kind)) return [415, { code: "MUSIC" }]; if (!KINDS.has(kind)) return [415, { code: "KIND" }]; if (!Number.isSafeInteger(bytes) || bytes < 1) return [400, { code: "BAD" }]; if (bytes > FILE_MOST) return [413, { code: "BIG" }];
    await sweep(userId); if ((await rows(userId)).length >= FILES_MOST) return [429, { code: "MANY" }];
    const id = randomId(); await store.put(userId, FILES + id, { name: clean, size: bytes, at: new Date(clock()).toISOString(), here: false }); return [200, { id, name: clean, url: signPut(await keyOf(userId, id), 3600) }];
  }
  // The phone says it is all there. What counts is what lies there: another size is thrown out.
  async function sent(userId, id) {
    const one = await row(userId, String(id)); if (!one) return [404, { code: "NONE" }]; const there = await head(await keyOf(userId, id)); if (there?.size !== one.size) { await end(userId, one); return [409, { code: "HALF" }]; }
    const { key, rev, ...data } = one; await store.put(userId, key, { ...data, here: true }); return [200, { id, name: one.name }];
  }
  const shown = async userId => (await rows(userId)).filter(one => one.here).map(one => ({ id: one.key.slice(FILES.length), name: one.name }));
  const waiting = async userId => Promise.all((await rows(userId)).filter(one => one.here).slice(0, 3).map(async one => { const id = one.key.slice(FILES.length); return { id, name: one.name, size: one.size, url: signGet(await keyOf(userId, id), 3600) }; }));
  // The laptop has these. Returns how many were really waiting.
  async function got(userId, ids) { let n = 0; for (const id of (Array.isArray(ids) ? ids : []).slice(0, FILES_MOST)) { const one = await row(userId, String(id)); if (one?.here) { await end(userId, one); n += 1; } } return n; }
  // The other way (docs/tasks/95-sigmund-makes-the-media.md, 3c; owner 28 Dec 2026: "Post the video in the Sigmund folder"): the band asks for one by name in the chat, the laptop sends it, and it is kept until its post is up.
  const clips = userId => store.list(userId, CLIPS, { limit: 50 }), clip = async (userId, id) => ID.test(id) ? (await clips(userId)).find(one => one.key === CLIPS + id) || null : null, endClip = async (userId, one) => { await drop(await keyOf(userId, one.key.slice(CLIPS.length))); await store.take(userId, one.key); };
  const inside = async userId => (await store.list(userId, FOLDER, { limit: 1 }))[0]?.files || null, folder = (userId, list) => store.put(userId, FOLDER, { files: cleanFolder(list), at: new Date(clock()).toISOString() });
  const shut = async userId => { for (const one of await clips(userId)) await endClip(userId, one); await store.take(userId, FOLDER); };
  async function fetch(userId, name) {
    const found = (await inside(userId))?.find(one => one.name === name); if (!found || isSong(name)) return null; await sweep(userId); const all = await clips(userId), same = all.find(one => one.name === name && one.size === found.size && one.made === found.at && !one.used); if (same) return { id: same.key.slice(CLIPS.length), name };
    const free = all.filter(one => !one.used).sort((a, b) => a.at.localeCompare(b.at)); if (free.length >= CLIPS_MOST) await endClip(userId, free[0]); const id = randomId(); await store.put(userId, CLIPS + id, { name, size: found.size, made: found.at, at: new Date(clock()).toISOString(), here: false }); return { id, name };
  }
  const wanted = async userId => Promise.all((await clips(userId)).filter(one => !one.here).slice(0, 3).map(async one => { const id = one.key.slice(CLIPS.length); return { id, name: one.name, size: one.size, url: signPut(await keyOf(userId, id), 3600) }; }));
  // The laptop says it went out: what counts is what lies there. One of another size is asked for again.
  async function came(userId, ids) { let n = 0; for (const id of (Array.isArray(ids) ? ids : []).slice(0, 10)) { const one = await clip(userId, String(id)); if (!one || one.here) continue; const there = await head(await keyOf(userId, id)); if (there?.size !== one.size) continue; const { key, rev, ...data } = one; await store.put(userId, key, { ...data, here: true }); n += 1; } return n; }
  async function lost(userId, ids) { for (const id of (Array.isArray(ids) ? ids : []).slice(0, 10)) { const one = await clip(userId, String(id)); if (one && !one.here) await endClip(userId, one); } }
  async function clipState(userId, id) { const one = await clip(userId, String(id)); return !one ? { state: "gone" } : { state: one.here ? "here" : "coming", name: one.name, ...(one.here ? { url: signGet(await keyOf(userId, id), 3600) } : {}) }; }
  async function clipRead(userId, id) { const one = await clip(userId, String(id)); if (!one?.here || one.size > POST_MOST) return null; const bytes = await read(await keyOf(userId, id)); return bytes?.length === one.size ? { name: one.name.split("/").pop(), bytes } : null; }
  async function clipThere(userId, id) { const one = await clip(userId, String(id)); return one?.here ? { name: one.name.split("/").pop(), key: await keyOf(userId, id) } : null; }
  async function clipUsed(userId, id, at) { const one = await clip(userId, String(id)); if (!one) return; const { key, rev, ...data } = one; await store.put(userId, key, { ...data, used: at }); }
  async function sweep(userId) {
    for (const one of await clips(userId)) if (clock() - Date.parse(one.at) > KEEP_MS || one.used && clock() - Date.parse(one.used) > 3600000) await endClip(userId, one);
    for (const one of await rows(userId)) if (clock() - Date.parse(one.at) > (one.here ? KEEP_MS : HALF_MS)) await end(userId, one); }
  return { open, sent, shown, waiting, got, sweep, inside, folder, fetch, wanted, came, lost, clipState, clipRead, clipThere, clipUsed, shut };
}
