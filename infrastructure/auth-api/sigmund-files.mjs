// Files from the band's phone to its own laptop (docs/tasks/92-sigmund-window.md, "Files to the laptop"; owner 28 Dec 2026: "With uploads open", "To send files to the
// server"). The phone puts a file in the member's own private folder, the laptop fetches it at its next call, says it has it, and DanzStak's copy is deleted. One that is
// never fetched goes after seven days. Never music (DanzStak hosts none), never a program. Nothing here opens a file or shows it to anyone else.
export const FILES = "SIGMUND#FILE#", FILE_MOST = 2 * 1024 ** 3, FILES_MOST = 20, KEEP_MS = 7 * 86400000, HALF_MS = 86400000;
const KINDS = new Set("jpg jpeg png webp heic heif gif mp4 mov m4v webm pdf txt csv docx xlsx pptx zip".split(" ")), MUSIC = new Set("mp3 wav aif aiff flac m4a aac ogg opus wma alac".split(" ")), ID = /^[a-f0-9]{32}$/;
const ending = name => name.toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] || "";
export const cleanFile = value => String(value ?? "").normalize("NFC").replace(/[\p{C}\\/:*?"<>|]/gu, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").replace(/^(.{1,100}).*?(\.[A-Za-z0-9]{1,5})$/u, "$1$2").slice(0, 110);

// store: sigmund-machine.mjs. keyOf(userId, id): the object's place. head(key) → { size } or null. drop(key): deletes it.
export function createSigmundFiles({ store, keyOf, signPut, signGet, head, drop, randomId, clock = Date.now }) {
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
  async function sweep(userId) { for (const one of await rows(userId)) if (clock() - Date.parse(one.at) > (one.here ? KEEP_MS : HALF_MS)) await end(userId, one); }
  return { open, sent, shown, waiting, got, sweep };
}
