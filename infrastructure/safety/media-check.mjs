// MEDIA-SAFETY (owner 24 Dec 2026: "incase someone is sending porn or something through the site", "Check everything").
// Every photo and video that reaches the media bucket is looked at by Amazon Rekognition, whichever screen it came from:
// posts, SYNC messages, Dailies, covers, EPKs. A video is looked at by stills. What looks like porn is hidden at once (the
// file is moved to quarantine/, where no member's link can reach, and a plain grey picture takes its place), written down,
// and the owner is told. Nothing is deleted here by itself: the owner puts it back or removes it.
//
// A picture where someone may be under 18 is marked and never shown again to anyone, the owner included: that one is for
// the owner's lawyer and the NCMEC CyberTipline, and its copy is kept, never deleted from here.
//
// Pictures are never logged or described: only a key's hash, the label and how sure it was. Words in messages are not read;
// public words are looked at in words-check.mjs.
import { createHash } from "node:crypto";

export const QUARANTINE = "quarantine/";
export const MARK = "danzstak-safety"; // metadata on what this function itself writes: "hidden" or "restored"
export const SURE = 80; // Rekognition's confidence, out of 100
export const MAX_TRIES = 3, DAY_CAP = 10000, STILLS = 20;
const FOLDERS = ["users/", "stories/", "messages/", "epk/", "sigmund/art/"]; // the members' own, the same five the role may change
const PLAIN = new Set(["jpg", "jpeg", "png"]), PICTURES = new Set(["webp", "gif", "avif", "heic", "bmp"]), VIDEOS = new Set(["mp4", "webm", "mov", "m4v"]);
export const RECORD_PARTITION = "safety", SEEN_PARTITION = "safety-seen";

export const idOf = key => createHash("sha256").update(String(key)).digest("hex").slice(0, 40);
export const ending = key => /\.([a-z0-9]{2,5})$/i.exec(String(key || ""))?.[1].toLowerCase() || "";
export const watched = key => typeof key === "string" && key.length > 0 && !key.endsWith("/") && FOLDERS.some(prefix => key.startsWith(prefix));
export const placeOf = key => key.startsWith("messages/") ? "sync" : key.startsWith("stories/") ? "daily" : key.startsWith("epk/") ? "epk" : key.startsWith("sigmund/") || key.includes("/sigmund/") ? "sigmund" : "profile";

// "Explicit" is Rekognition's own heading for nudity and sexual activity. Swimwear, a kiss, a bare chest on a man, blood on
// an album cover are under other headings and pass.
export function worst(labels) {
  return (labels || []).filter(label => (label.Name === "Explicit" || label.ParentName === "Explicit" || /^Explicit (Nudity|Sexual Activity)$/.test(label.ParentName || "")) && Number(label.Confidence) >= SURE)
    .sort((a, b) => Number(b.TaxonomyLevel || 0) - Number(a.TaxonomyLevel || 0) || b.Confidence - a.Confidence)[0] || null;
}
// Pills in a picture ("or selling drugs or somethin", owner 24 Dec 2026) are only shown to the owner, never hidden: a
// headache tablet isn't a crime. A cigarette or a drink on stage passes.
export const drugs = labels => (labels || []).find(label => label.Name === "Pills" && Number(label.Confidence) >= 90) || null;
// Rekognition guesses an age range. The low end decides, so it errs on the side of a child.
export const mayBeMinor = faces => (faces || []).some(face => Number(face?.AgeRange?.Low) < 18);

// head(key) → { etag, size, mark, type } | null       bytes(key) → Buffer      labels({ key } | { bytes }) → labels       faces(same) → faces
// stills(buffer, extension, count) → [jpeg Buffer]     store: seen(id), note(id, {...}), record(id, {...}), get(id), decide(id, ...), spend(n) → false over the cap
// media: quarantine(key, etag), cover(key), restore(key, type), erase(key), refresh(key)        tell(id) tells the owner
export function createMediaCheck({ head, bytes, labels, faces, stills, store, media, tell, clock = Date.now, log = () => {} }) {
  const now = () => new Date(clock()).toISOString();

  async function look(key, kind, size) {
    if (PLAIN.has(kind) && size <= 15 * 1024 * 1024) return [{ key }];
    if (PLAIN.has(kind) || PICTURES.has(kind) || VIDEOS.has(kind)) {
      const found = await stills(await bytes(key), kind, VIDEOS.has(kind) || kind === "gif" ? STILLS : 1);
      if (!found.length) throw Object.assign(new Error("No picture could be read."), { name: "Unreadable" });
      return found.map(still => ({ bytes: still }));
    }
    return null;
  }

  async function check(key) {
    if (!watched(key)) return "skipped";
    const file = await head(key);
    if (!file) return "gone";
    if (file.mark) return "own"; // the grey picture, or one the owner put back
    const id = idOf(key), before = await store.seen(id);
    if (before?.etag === file.etag && (before.result !== "failed" || before.tries >= MAX_TRIES)) return "known";
    const kind = ending(key), seen = { key, etag: file.etag, at: now() };
    if (!PLAIN.has(kind) && !PICTURES.has(kind) && !VIDEOS.has(kind)) { await store.note(id, { ...seen, result: "unread" }); return "unread"; } // a PDF or a text
    try {
      const pictures = await look(key, kind, file.size);
      if (!await store.spend(pictures.length)) { log("Safety check: the day's limit is reached"); return "limit"; }
      let hit = null, minor = false, pills = null;
      for (const picture of pictures) {
        const seenHere = await labels(picture), found = worst(seenHere);
        pills ||= drugs(seenHere);
        if (!found) continue;
        if (!hit || found.Confidence > hit.Confidence) hit = found;
        // Hidden before anything else is asked: the age is only a mark on it.
        if (!minor) minor = mayBeMinor(await faces(picture).catch(() => [{ AgeRange: { Low: 0 } }]));
        if (minor) break;
      }
      if (hit || pills) {
        const why = hit || pills;
        if (hit) { await media.quarantine(key, file.etag); await media.cover(key); }
        await store.record(id, { kind: "picture", hidden: Boolean(hit), key, place: placeOf(key), label: String(why.Name).slice(0, 80), sure: Math.round(why.Confidence), minor, video: VIDEOS.has(kind), type: file.type, at: now(), status: "waiting" });
        if (hit) await media.refresh(key).catch(error => log("Safety check: cached copies not cleared", error?.name || "Error"));
        await tell(id).catch(error => log("Safety check: the owner wasn't told", error?.name || "Error"));
      }
      await store.note(id, { ...seen, result: hit ? "hidden" : pills ? "shown" : "clean" });
      return hit ? "hidden" : pills ? "shown" : "clean";
    } catch (error) {
      log("Safety check failed", error?.name || "Error");
      await store.note(id, { ...seen, result: "failed", tries: (before?.etag === file.etag ? before.tries || 0 : 0) + 1 });
      return "failed";
    }
  }

  // The nightly look at the whole bucket: what was there before the check existed, and anything an event missed.
  async function sweep(keys, deadline) {
    const counts = {};
    for await (const key of keys) {
      if (clock() > deadline) { counts.more = true; break; }
      const result = await check(key).catch(error => { log("Safety check failed", error?.name || "Error"); return "failed"; });
      counts[result] = (counts[result] || 0) + 1;
    }
    return counts;
  }

  // The owner's tap in Admin, passed on by the Auth API (IAM only). back: the member's picture returns. remove: it is gone.
  async function decide({ id, action, by }) {
    if (!/^[a-f0-9]{40}$/.test(String(id || "")) || !["back", "remove"].includes(action)) return { error: "bad" };
    const row = await store.get(id);
    if (!row || row.kind !== "picture" || row.status !== "waiting") return { error: "gone" };
    if (row.minor) return { error: "minor" };
    const there = await head(row.key);
    if (!row.hidden) {
      if (action === "remove" && there) { await media.cover(row.key); await media.refresh(row.key).catch(() => {}); }
    } else if (action === "back") {
      // Put back only over our own grey picture: a member who deleted it, or put another there, isn't overruled.
      if (there?.mark === "hidden") await media.restore(row.key, row.type);
    }
    await store.decide(id, { status: action === "back" ? "back" : "removed", by, decidedAt: now() });
    if (row.hidden) { await media.erase(QUARANTINE + row.key); await media.refresh(row.key).catch(() => {}); }
    return { ok: true };
  }
  return { check, sweep, decide };
}
