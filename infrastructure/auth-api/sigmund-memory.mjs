// Sigmund's memory (owner 2026-12-08: "A dbase needs to be made so Sigmund does not forget"; chose all three):
// 1. Each member's chats: the last CHAT_TURNS turns, private to the member, back on any device, cleared any time.
// 2. Notes about the member: short facts they told him about themselves or their act (name, genre, town, label, what
//    they're working on). The member sees every note and can delete one or all. Never health, family, money, contact
//    details or passwords: those are dropped before saving.
// 3. What he learns from the web: the pages he read (a slice of their words) and the results of a search, shared by
//    everyone so the next answer is faster and the same. Only public pages and search results; no member data, the
//    keys are hashes.
//
// Records (tours table):
//   <userId> / SIGMUND#CHAT    turns: JSON [{ role, text, confidence?, sources, cards, at }]   (kept 180 days after the last chat)
//   <userId> / SIGMUND#NOTES   notes: JSON [{ id, text, at, askOn? }]; askOn: a day (YYYY-MM-DD) he may ask about it, once
//   <userId> / SIGMUND#SAVED   list: JSON [{ id, title, at }], newest first, SAVED_MAX at most (owner 2026-12-23: "or save a chat")
//   <userId> / SIGMUND#SAVED#<id> turns: JSON, as in SIGMUND#CHAT; kept until the member deletes it
//   sigmund-web / page#<sha256(url)>     url, title, text, readAt   (7 days)
//   sigmund-web / search#<sha256(query)> items JSON                  (1 day)
import { createHash, randomBytes } from "node:crypto";

export const CHAT_TURNS = 40;
export const NOTES_MAX = 20;
export const SAVED_MAX = 20;
export const NOTE_CHARS = 120;
export const CHAT_DAYS = 180, PAGE_DAYS = 7, SEARCH_DAYS = 1;
export const MEMORY_KEYS = Object.freeze({ chat: "SIGMUND#CHAT", notes: "SIGMUND#NOTES", saved: "SIGMUND#SAVED", voice: "SIGMUND#VOICE", web: "sigmund-web" });
const DAY = 86400000;
const hash = value => createHash("sha256").update(String(value)).digest("hex");
const parse = (value, fallback) => { try { const out = JSON.parse(value || ""); return Array.isArray(out) ? out : fallback; } catch { return fallback; } };

// A note is kept only when it's about music life, short, and carries nothing private.
const PRIVATE = /(@|\bhttps?:|\+?\d[\d\s().-]{6,}\d|password|passcode|\bpin\b|credit card|iban|bank|salary|income|debt|health|illness|sick|diagnos|pregnan|divorce|religio|politic|my (wife|husband|kids?|children|son|daughter|mother|father|mom|dad)|\baddress\b|street|\bssn\b|social security)/i;
export function cleanNote(value) {
  const text = String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, NOTE_CHARS);
  return text.length >= 3 && !PRIVATE.test(text) ? text : "";
}
const sameNote = (a, b) => a.toLowerCase().replace(/[^a-z0-9]+/g, "") === b.toLowerCase().replace(/[^a-z0-9]+/g, "");

const DAYS = /\b(?:\d{1,4}(?:st|nd|rd|th|er|°|º)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|d[eé]cembre|enero|febrero|abril|mayo|junio|julio|septiembre|octubre|noviembre|diciembre)(?![\p{L}\p{N}])/giu;
export function newDate(next, old) { const bare = text => String(text).replace(DAYS, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase(), month = text => (String(text).match(DAYS) || []).some(part => /\p{L}{3}/u.test(part)); return month(next) && month(old) && bare(next).length > 4 && bare(next) === bare(old); }
export function createSigmundMemory({ db, commands, tableName, clock = Date.now }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand } = commands;
  const key = (userId, tourId) => ({ userId: { S: userId }, tourId: { S: tourId } });
  const read = async (userId, tourId) => (await db.send(new GetItemCommand({ TableName: tableName, Key: key(userId, tourId), ConsistentRead: true }))).Item || null;
  const ttl = days => ({ N: String(Math.floor((clock() + days * DAY) / 1000)) });
  const fresh = item => item && Number(item.expiresAt?.N || 0) * 1000 > clock();

  async function history(userId) { return parse((await read(userId, MEMORY_KEYS.chat))?.turns?.S, []); }
  async function save(userId, question, answer) {
    const at = new Date(clock()).toISOString();
    const short = list => (Array.isArray(list) ? list : []).slice(0, 8).map(item => ({ kind: item.kind || "", title: String(item.title || "").slice(0, 160), url: String(item.url || "").slice(0, 500), subtitle: String(item.subtitle || "").slice(0, 160), picture: String(item.picture || "").slice(0, 500) }));
    const turns = [...await history(userId),
      { role: "member", text: String(question).slice(0, 1000), at },
      { role: "sigmund", text: String(answer.answer || "").slice(0, 3000), ...(["likely", "guess"].includes(answer.confidence) ? { confidence: answer.confidence } : {}), ...(answer.epk?.id ? { epk: { id: String(answer.epk.id).slice(0, 20), name: String(answer.epk.name || "").slice(0, 80), ...(answer.epk.fixed ? { fixed: true } : {}), ...(answer.epk.canFix ? { canFix: true } : {}) } } : {}), sources: short(answer.sources), cards: short(answer.cards), at }
    ].slice(-CHAT_TURNS);
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...key(userId, MEMORY_KEYS.chat), turns: { S: JSON.stringify(turns) }, updatedAt: { S: at }, expiresAt: ttl(CHAT_DAYS) } }));
  }

  async function notes(userId) { return parse((await read(userId, MEMORY_KEYS.notes))?.notes?.S, []); }
  async function writeNotes(userId, list) {
    if (!list.length) { await db.send(new DeleteItemCommand({ TableName: tableName, Key: key(userId, MEMORY_KEYS.notes) })); return; }
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...key(userId, MEMORY_KEYS.notes), notes: { S: JSON.stringify(list) }, updatedAt: { S: new Date(clock()).toISOString() } } }));
  }
  // New notes go first; the same fact said again replaces the old one; the oldest go past NOTES_MAX.
  // "Paper Wolves is out 6 March" takes the place of "... 14 February": the same words with another day (his teacher, 29 Dec 2026).
  async function addNotes(userId, raw) {
    const added = [...new Set((Array.isArray(raw) ? raw : []).slice(0, 6).map(cleanNote).filter(Boolean))].slice(0, 3);
    if (!added.length) return [];
    const at = new Date(clock()).toISOString();
    const kept = (await notes(userId)).filter(note => note.askOn || !added.some(text => sameNote(text, note.text) || newDate(text, note.text)));
    const list = [...added.map(text => ({ id: randomBytes(6).toString("hex"), text, at })), ...kept].slice(0, NOTES_MAX);
    await writeNotes(userId, list);
    return list;
  }
  // "Ask about later" (sigmund-manager.mjs): a note with the day he may ask, seen and deleted like any other.
  async function addLater(userId, later) {
    const text = cleanNote(later?.text), list = await notes(userId);
    if (!text || !later.on || list.some(note => sameNote(text, note.text))) return null;
    const next = [{ id: randomBytes(6).toString("hex"), text, at: new Date(clock()).toISOString(), askOn: later.on }, ...list].slice(0, NOTES_MAX);
    await writeNotes(userId, next);
    return next;
  }
  // Asked once, or too old to ask: gone. null when there was nothing to take away.
  async function dropNotes(userId, ids) {
    const list = await notes(userId), next = list.filter(note => !ids.includes(note.id));
    if (next.length === list.length) return null;
    await writeNotes(userId, next);
    return next;
  }
  async function forgetNote(userId, id) { const list = (await notes(userId)).filter(note => note.id !== id); await writeNotes(userId, list); return list; }
  // Chats the member asked to keep. The id comes from the words, so the same chat saved twice is one copy.
  async function savedList(userId) { return parse((await read(userId, MEMORY_KEYS.saved))?.list?.S, []); }
  async function savedChat(userId, id) { return parse((await read(userId, `${MEMORY_KEYS.saved}#${id}`))?.turns?.S, null); }
  const writeSaved = (userId, list) => db.send(new PutItemCommand({ TableName: tableName, Item: { ...key(userId, MEMORY_KEYS.saved), list: { S: JSON.stringify(list) } } }));
  // { list }, or { empty } with nothing to save, or { full } at SAVED_MAX.
  async function saveChat(userId) {
    const turns = await history(userId); if (!turns.length) return { empty: true };
    const words = JSON.stringify(turns), id = hash(words).slice(0, 12), list = await savedList(userId);
    if (list.some(chat => chat.id === id)) return { list };
    if (list.length >= SAVED_MAX) return { full: true };
    const at = new Date(clock()).toISOString(), title = String(turns.find(turn => turn.role === "member")?.text || turns[0].text || "").replace(/\s+/g, " ").trim().slice(0, 80);
    await db.send(new PutItemCommand({ TableName: tableName, Item: { ...key(userId, `${MEMORY_KEYS.saved}#${id}`), turns: { S: words }, title: { S: title }, savedAt: { S: at } } }));
    const next = [{ id, title, at }, ...list]; await writeSaved(userId, next); return { list: next };
  }
  const dropSaved = (userId, id) => db.send(new DeleteItemCommand({ TableName: tableName, Key: key(userId, `${MEMORY_KEYS.saved}#${id}`) }));
  async function forgetSaved(userId, id) { const list = (await savedList(userId)).filter(chat => chat.id !== id); await dropSaved(userId, id); await writeSaved(userId, list); return list; }
  async function forgetChat(userId) { await db.send(new DeleteItemCommand({ TableName: tableName, Key: key(userId, MEMORY_KEYS.chat) })); }
  async function forgetAll(userId) {
    await Promise.all((await savedList(userId)).map(chat => dropSaved(userId, chat.id)));
    await Promise.all([MEMORY_KEYS.chat, MEMORY_KEYS.notes, MEMORY_KEYS.saved, MEMORY_KEYS.voice].map(tourId => db.send(new DeleteItemCommand({ TableName: tableName, Key: key(userId, tourId) }))));
  }

  // The shared web memory. Never throws: without it Sigmund just reads the web again.
  async function cachedPage(url) {
    try { const item = await read(MEMORY_KEYS.web, `page#${hash(url)}`); return fresh(item) ? { ok: true, url, title: item.title?.S || "", text: item.text?.S || "" } : null; } catch { return null; }
  }
  async function savePage(url, page) {
    try { await db.send(new PutItemCommand({ TableName: tableName, Item: { ...key(MEMORY_KEYS.web, `page#${hash(url)}`), url: { S: String(url).slice(0, 1000) }, title: { S: String(page.title || "").slice(0, 300) }, text: { S: String(page.text || "").slice(0, 4000) }, readAt: { S: new Date(clock()).toISOString() }, expiresAt: ttl(PAGE_DAYS) } })); } catch { /* fine */ }
  }
  const searchKey = query => `search#${hash(String(query).trim().toLowerCase())}`;
  async function cachedSearch(query) {
    try { const item = await read(MEMORY_KEYS.web, searchKey(query)); return fresh(item) ? parse(item.items?.S, null) : null; } catch { return null; }
  }
  async function saveSearch(query, items) {
    try { await db.send(new PutItemCommand({ TableName: tableName, Item: { ...key(MEMORY_KEYS.web, searchKey(query)), items: { S: JSON.stringify(items.slice(0, 8).map(({ url, title, site, snippet }) => ({ url, title, site, snippet }))) }, expiresAt: ttl(SEARCH_DAYS) } })); } catch { /* fine */ }
  }
  // A page reader that remembers: a page read in the last 7 days isn't fetched again.
  const remembering = reader => async url => {
    const known = await cachedPage(url);
    if (known) return known;
    const page = await reader(url);
    if (page?.ok && page.text) await savePage(url, { title: page.title, text: String(page.text).replace(/\s+/g, " ").trim() });
    return page;
  };

  return { history, save, notes, addNotes, addLater, dropNotes, forgetNote, forgetChat, savedList, savedChat, saveChat, forgetSaved, forgetAll, cachedSearch, saveSearch, remembering };
}
