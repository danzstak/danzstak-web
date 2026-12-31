// The log of what the AI made (owner, 31 Dec 2026: "and keep logs of all ai generated content"; docs/tasks/105-ai-label.md). Written before anyone sees the words: what can't be
// written down isn't shown. Kept with the account, each in a partition of its own, and erased with it (account-eraser.mjs). Never printed: the function's own log gets counts only.
//   ai-log#<userId> / MADE#<time>#<id>  { kind, text, language, at }   what he wrote. aside: true = no source for a label: the member's own words, only tidied, or a plan nobody else reads
//   ai-log#<userId> / OUT#<time>#<id>   { place, text, ai, at, yes }   what went out, where, and when they said yes to it
import { randomUUID } from "node:crypto";
import { hasLabel, stillHis, withLabel } from "./ai-label.mjs";

export const AI_LOG = "ai-log#", MADE = "MADE#", OUT_ROW = "OUT#", TEXT_MOST = 20000, LOOK_BACK = 400;
const text = value => String(value ?? "").trim();
// store: put and list of createMachineStore (sigmund-machine.mjs).
export function createAiLog({ store, clock = Date.now, id = randomUUID, log = () => {} }) {
  const at = () => new Date(clock()).toISOString(), key = kind => `${kind}${at()}#${id()}`;
  // Every text of one piece of work, each on its own row, so a post is compared with a post.
  async function made(userId, { kind, texts, language = "en", aside = false }) {
    const list = (Array.isArray(texts) ? texts : [texts]).map(text).filter(Boolean); if (!userId || !list.length) return 0;
    await Promise.all(list.map(one => store.put(AI_LOG + userId, key(MADE), { kind, text: one.slice(0, TEXT_MOST), language, at: at(), ...(aside ? { aside: true } : {}) }))); return list.length;
  }
  // The draft these words come from, or null. The newest first. A log that can't be read stops what is going out: nothing leaves without knowing.
  async function draftOf(userId, words, rows = null) {
    if (!text(words)) return null; const list = rows || await store.list(AI_LOG + userId, MADE, { newest: true, limit: LOOK_BACK });
    return list.find(row => row.aside !== true && stillHis(words, row.text)) || null;
  }
  // The words as they go out: with the line when he wrote them.
  async function label(userId, words, language) { const draft = hasLabel(words) ? null : await draftOf(userId, words); return draft ? withLabel(words, language || draft.language) : text(words); }
  // One flag for a page with several fields: did he write any of them?
  async function anyOf(userId, fields) { const list = fields.map(text).filter(Boolean); if (!list.length) return false; const rows = await store.list(AI_LOG + userId, MADE, { newest: true, limit: LOOK_BACK }); return list.some(one => rows.some(row => row.aside !== true && stillHis(one, row.text))); }
  // It is out already, so a note that fails is only told.
  async function out(userId, { place, words, ai = false, yes = "" }) { try { await store.put(AI_LOG + userId, key(OUT_ROW), { place, text: text(words).slice(0, TEXT_MOST), ai: ai === true || hasLabel(words), at: at(), yes: yes || at() }); } catch (error) { log("what went out wasn't noted", { place, reason: error?.name || "Error" }); } }
  return { made, draftOf, label, anyOf, out };
}
