// Somebody writes the word under a post of DanzStak's own Page that offers it, and gets one private message with the open calls (owner 2026-12-26:
// "sigmund needs to dm these users with a danzstak pitch", "start smal and grow nightly", then "Build comment messages";
// docs/tasks/78-comment-messages.md). Only people who asked: the word has to be in the post and in the comment. Meta's guides, read 26 Dec 2026
// (developers.facebook.com/documentation/business-messaging/messenger-platform/discovery/private-replies, .../policy, .../overview): one message per
// comment, within 7 days; an automated chat says that it is one; pages_messaging. Runs with the five-minute timer of instagram-posts.mjs.
//   { facebook: { action: "commenters", on, word, text } } -> { commenters }. DanzStak's own Page only.
import { createHash } from "node:crypto";

export const COMMENT_KEY = "FACEBOOK#COMMENTERS", DONE_KEY = "FACEBOOK#COMMENTED", ON_PART = "FACEBOOK#COMMENTERS-ON", MESSAGE_SCOPE = "pages_messaging";
export const TEXT_MOST = 600, DAY_MOST = 200, RUN_MOST = 20, COMMENT_LINK = "https://danzstak.com/gigs.html?src=fb-comment";
export const FIRST_TEXT = "Hi, it's Sigmund from DanzStak. Here are the open calls you asked for: festivals, support slots and open mics that want acts now. Each one shows who may apply, the last day and any fee. Seeing them is free. Join DanzStak free and I help you pitch for them. Members come first.";
const DAY = 86400000, AGO = 6.5 * DAY, KEEP = 30 * DAY, text = value => String(value ?? "").normalize("NFC").trim();
const tidy = value => text(value).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]+/g, " ").replace(/ +/g, " ").trim(), short = value => createHash("sha256").update(String(value)).digest("base64url").slice(0, 12);
export const cleanWord = value => { const word = text(value).toUpperCase(); return /^[\p{L}\p{N}]{2,20}$/u.test(word) ? word : ""; };
const escaped = word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), alone = (word, flags) => new RegExp(`(?<![\\p{L}\\p{N}])${escaped(word)}(?![\\p{L}\\p{N}])`, flags);
// The post offers it: the word stands there in capitals. The comment asks: the word in capitals, or a short comment with the word in it, so "great gig
// last night, thank you all for coming" gets nothing.
export const offers = (post, word) => alone(word, "u").test(text(post));
export const asks = (comment, word) => { const said = text(comment); return alone(word, "u").test(said) && said !== said.toUpperCase() || alone(word, "iu").test(said) && (said.match(/[\p{L}\p{N}]+/gu) || []).length <= 4; };
// The link and the line that says it is automatic are always there, whatever the words are.
export const fullText = (words, word) => `${words}\n${COMMENT_LINK}\n\nI'm DanzStak's AI. This is one automatic message, sent because you commented ${word}.`;

export function createCommentMessages({ stopped = async () => false, store, graph, pageOf, clock, log }) {
  const today = () => new Date(clock()).toISOString().slice(0, 10);
  // What was sent, as short codes nobody can read back into a person, for 30 days: one message a person, one a comment.
  const doneOf = async userId => (((await store.get(userId, DONE_KEY))?.done) || []).filter(([, at]) => at > clock() - KEEP);
  async function show(userId, page) {
    const kept = await store.get(userId, COMMENT_KEY), sent = (await doneOf(userId)).filter(([, , one]) => one === 1);
    return { ready: page.messages === true, on: kept?.on === true && kept.page === page.id, word: kept?.word || "GIG", text: kept?.text || FIRST_TEXT, week: sent.filter(([, at]) => at > clock() - 7 * DAY).length, ...(kept?.problem ? { problem: kept.problem } : {}) };
  }
  // → "" or what is wrong.
  async function set(userId, page, body) {
    const word = cleanWord(body.word), words = tidy(body.text), on = body.on === true; if (!word) return "Use one word, letters and numbers only."; if (words.length < 20 || words.length > TEXT_MOST) return "Write 20 to 600 characters."; if (on && !page.messages) return "Allow private messages on Facebook first.";
    const old = await store.get(userId, COMMENT_KEY); await store.put(userId, COMMENT_KEY, { page: page.id, on, word, text: words, since: on && old?.on && old.page === page.id && old.word === word ? old.since : clock() });
    if (on) await store.put(ON_PART, `U#${userId}`, { on: true }); else await store.take(ON_PART, `U#${userId}`); return "";
  }
  async function forget(userId) { await store.take(ON_PART, `U#${userId}`); for (const key of [COMMENT_KEY, DONE_KEY]) await store.take(userId, key); }

  async function one(userId, deadline) {
    const told = { sent: 0, refused: 0 }, kept = await store.get(userId, COMMENT_KEY); if (!kept?.on) { await store.take(ON_PART, `U#${userId}`); return told; }
    const page = await pageOf(userId), stop = async problem => { log("comment messages stopped", { problem }); await store.put(userId, COMMENT_KEY, { ...kept, problem }); return told; };
    if (!page || page.id !== kept.page || !page.house || !page.messages) return kept.problem === "connect" ? told : stop("connect"); const call = (path, options = {}) => graph(path, { app: page.app, token: page.token, ...options });
    let feed; try { feed = (await call(`/${page.id}/feed`, { params: { fields: "id,message,from,comments.filter(toplevel).order(reverse_chronological).limit(100){id,message,from{id},created_time,can_reply_privately}", limit: "25" } })).data; } catch (error) { return error?.code === 190 ? stop("connect") : (log("comments not read", { code: Number(error?.code) || 0 }), told); }
    let done = await doneOf(userId); const known = new Set(done.map(([code]) => code)), mark = async (codes, sent) => { codes.forEach((code, at) => { known.add(code); done.push([code, clock(), sent && !at ? 1 : 0]); }); await store.put(userId, DONE_KEY, { done }); };
    // Only comments written after it was switched on, and not older than Meta allows. The first to ask is the first to get it.
    const waiting = (Array.isArray(feed) ? feed : []).filter(post => post?.from?.id === page.id && offers(post.message, kept.word)).flatMap(post => post.comments?.data || []).filter(note => /^[\d_]{3,80}$/.test(note?.id || "") && note.from?.id !== page.id && note.can_reply_privately !== false && asks(note.message, kept.word))
      .map(note => ({ id: note.id, at: Date.parse(note.created_time) || 0, codes: [short(note.id), ...(note.from?.id ? [short(`${userId}:${note.from.id}`)] : [])] })).filter(note => note.at >= Math.max(kept.since, clock() - AGO)).sort((a, b) => a.at - b.at);
    let left = Math.min(RUN_MOST, DAY_MOST - done.filter(([, at, sent]) => sent === 1 && new Date(at).toISOString().slice(0, 10) === today()).length);
    for (const note of waiting) {
      if (left < 1 || clock() > deadline - 9000) break; if (note.codes.some(code => known.has(code))) continue;
      try { await call(`/${page.id}/messages`, { method: "POST", params: { recipient: JSON.stringify({ comment_id: note.id }), message: JSON.stringify({ text: fullText(kept.text, kept.word) }) } }); left -= 1; told.sent += 1; await mark(note.codes, true); }
      catch (error) {
        const code = Number(error?.code) || 0; log("comment message refused", { code }); if (code === 190) return stop("connect"); if (code === 10 || code >= 200 && code < 300) return stop("meta"); if ([4, 17, 32, 613, 80001, 80006].includes(code)) return told;
        // Nobody answered, or Meta had a bad moment: the next run tries again, and Meta itself takes one message a comment. Refused for good: never again.
        if (code && ![1, 2].includes(code) && code < 500 || code > 599) { told.refused += 1; await mark(note.codes.slice(0, 1), false); }
      }
    }
    if (told.sent && kept.problem) { const { problem, ...clear } = kept; await store.put(userId, COMMENT_KEY, clear); } return told;
  }
  async function run({ deadline = clock() + 22000 } = {}) {
    const all = { sent: 0, refused: 0 }; for (const { key } of await store.list(ON_PART, "U#")) { if (clock() > deadline - 9000) break; try { if (await stopped(key.slice(2))) continue; const told = await one(key.slice(2), deadline); all.sent += told.sent; all.refused += told.refused; } catch (error) { log("comment messages failed", { reason: error?.name || "Error" }); } }
    if (all.sent || all.refused) log("comment messages run", all); return all;
  }
  return { show, set, forget, run };
}
