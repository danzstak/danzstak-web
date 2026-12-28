// The owner's lockdown switch (Admin → Watch). One settings record, "ops#lockdown", field "level":
//   0  open: everything works.
//   2  sign-ups, uploads and outgoing mail are closed. Members can still sign in, read, post text and message.
//   3  read only: every change is refused, except signing in and out, Admin, and payment messages from Stripe.
// Pausing one account is not here: it stays per account in ops.mjs (setRestriction). "Sign everyone out" is an action,
// not a level: it ends every signed-in device except the owners'.
//
// The lockdown code (owner 27 Dec 2026, "i should have a code for lockdown"): the owner chooses it once in Admin; from
// then on every lock, unlock and sign-out needs it, and changing it needs the old one. Only a salted scrypt hash is
// kept, in its own record ("ops#lockdown-code"); the code is never logged or sent back. Five wrong codes close the
// switch for 15 minutes. A forgotten code is cleared by deleting that record in the AWS console.
//
// The owner is never locked out: Admin (/ops/...) and signing in (/auth/...) are open at every level, and a request
// from an owner's session passes every gate. Nothing is deleted by a lock; each lock, unlock and sign-out needs a
// fresh sign-in and a second tap, and is written to the admin log.
//
// lockdownLevel() is what other code reads (Sigmund's chat reads it too). It is cached for a few seconds per warm
// function; if the record can't be read it keeps the last level it knew (0 before the first read).

import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const LOCKDOWN_KEY = "ops#lockdown";
export const LOCKDOWN_CODE_KEY = "ops#lockdown-code";
const CODE_MIN = 6, CODE_MAX = 64, WRONG_LIMIT = 5, WRONG_WAIT_MS = 15 * 60 * 1000;
const hashCode = (code, salt) => new Promise((resolve, reject) => scrypt(String(code), salt, 32, { N: 16384, r: 8, p: 1 }, (error, key) => error ? reject(error) : resolve(key)));
export async function makeCodeHash(code) { const salt = randomBytes(16); return { salt: salt.toString("base64"), hash: (await hashCode(code, salt)).toString("base64") }; }
export async function codeMatches(code, stored) {
  if (!stored?.hash || !stored?.salt || typeof code !== "string" || !code) return false;
  const want = Buffer.from(stored.hash, "base64"), got = await hashCode(code, Buffer.from(stored.salt, "base64"));
  return want.length === got.length && timingSafeEqual(want, got);
}
export const LOCKDOWN_LEVELS = Object.freeze([0, 2, 3]);
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const REASONS = Object.freeze(["attack", "abuse", "bug", "drill", "other"]);
const RECENT_SIGN_IN_SECONDS = 10 * 60;

// Routes that never close: signing in and out, Admin, Stripe's signed payment messages (money already taken), and the Stop of a
// band's laptop (sigmund-machine.mjs refuses pairing and starting itself while the switch is on).
const ALWAYS_OPEN = [/^\/auth\//, /^\/ops(\/|$)/, /^\/machine(\/|$)/, /\/stripe\/webhook$/];
// Level 2: sign-ups and anything that sends files in. Uploads are signed in many places, so they are matched here by
// the route's words; a false match only closes a little more while the switch is on.
const SIGNUP = [["GET", /^\/auth\/signup$/], ["POST", /^\/waitlist(\/.*)?$/]];
const UPLOAD = /(^|\/)(uploads?|upload-url|presign|media|photos?|avatar|covers?|profile-video|videos?|mixes|albums?|art|import|attachments?)(\/|$)/i;
const WRITES = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Which gate a request meets at a level, or "" for none. Pure, so the tests can walk every route.
export function lockdownBlocks(level, method, path) {
  const at = String(path || ""), verb = String(method || "").toUpperCase();
  if (!level || verb === "OPTIONS") return "";
  if (level >= 2 && SIGNUP.some(([want, pattern]) => want === verb && pattern.test(at))) return "signup";
  if (ALWAYS_OPEN.some(pattern => pattern.test(at))) return "";
  if (level >= 3 && WRITES.has(verb)) return "readonly";
  if (level >= 2 && WRITES.has(verb) && UPLOAD.test(at)) return "upload";
  return "";
}

export const LOCKDOWN_WORDS = Object.freeze({
  en: "This is closed for a short while. Please try again later.",
  it: "Questa funzione è chiusa per poco tempo. Riprova più tardi.",
  fr: "C'est fermé pour un petit moment. Réessaie plus tard.",
  es: "Esto está cerrado por un rato. Vuelve a intentarlo más tarde.",
  de: "Das ist kurz geschlossen. Versuch es später noch einmal.",
  pt: "Isto está fechado por pouco tempo. Tente de novo mais tarde."
});
export const lockdownWords = language => LOCKDOWN_WORDS[String(language || "").slice(0, 2)] || LOCKDOWN_WORDS.en;

export function createLockdown({
  readSetting, saveLevel, signOutAll, readCode = async () => null, saveCode = async () => {}, saveWrong = async () => {}, authenticate, isOwner, corsHeaders = () => ({}), language = () => "en",
  clock = Date.now, cacheMs = 10000, log = () => {}
}) {
  let known = { level: 0, at: "", by: "" }, readAt = -Infinity;

  async function current({ fresh = false } = {}) {
    if (!fresh && clock() - readAt < cacheMs) return known;
    try {
      const found = await readSetting();
      const level = LOCKDOWN_LEVELS.includes(Number(found?.level)) ? Number(found.level) : 0;
      known = { level, at: String(found?.at || ""), by: String(found?.by || "") };
      readAt = clock();
    } catch (error) { log("Lockdown level could not be read", error?.name || "Error"); }
    return known;
  }
  const lockdownLevel = async () => (await current()).level;

  // Called first for every request. Returns a 503 answer when the switch closes this route for this person, else null.
  async function gate(event, method, path) {
    const level = await lockdownLevel();
    const kind = lockdownBlocks(level, method, path);
    if (!kind) return null;
    const session = await authenticate(event).catch(() => null);
    if (session?.userId && await isOwner(session.userId).catch(() => false)) return null;
    return { statusCode: 503, headers: { ...corsHeaders(event?.headers?.origin), "content-type": "application/json", "retry-after": "600" }, body: JSON.stringify({ error: lockdownWords(language(event)), code: "LOCKDOWN" }) };
  }

  // Outgoing mail stops at level 2 and above. The mail client asks this before each send.
  const mailClosed = async () => (await lockdownLevel()) >= 2;

  // GET /ops/lockdown and POST /ops/lockdown, owner only.
  async function handle(event, method, path) {
    if (path !== "/ops/lockdown") return null;
    const headers = { ...corsHeaders(event?.headers?.origin), "content-type": "application/json", "cache-control": "no-store" };
    const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
    const session = await authenticate(event).catch(() => null);
    if (!session?.userId) return reply(401, { error: "Sign in to see this page." });
    if (!await isOwner(session.userId).catch(() => false)) return reply(404, { error: "Not found." });
    if (method === "GET") return reply(200, { ...await current({ fresh: true }), hasCode: Boolean((await readCode())?.hash) });
    if (method !== "POST") return reply(405, { error: "Not allowed." });
    let body = {};
    try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return reply(400, { error: "Bad request." }); }
    // Lock now (owner 27 Dec 2026: "it would have to be fast if an intruder came in"): the code and two taps, no
    // reason to pick and no fresh sign-in. It can't delete anything and can always be undone. Opening again, any other
    // level and the code itself are careful: a reason and a sign-in from the last 10 minutes as well.
    const action = String(body.action || ""), requestId = String(body.requestId || ""), fast = action === "lock";
    const reason = fast ? "attack" : String(body.reason || "");
    if (!["lock", "set", "signout", "code"].includes(action) || !REQUEST_ID.test(requestId)) return reply(400, { error: "Bad request." });
    if (!REASONS.includes(reason)) return reply(400, { error: "Pick a reason." });
    // The second tap: the page sends confirm only after the owner taps the same button again.
    if (body.confirm !== true) return reply(400, { error: "Tap again to confirm." });
    // A fresh sign-in: within the last 10 minutes, like Delete my account. Not for Lock now.
    if (!fast && !(Number(session.authenticatedAt) > clock() / 1000 - RECENT_SIGN_IN_SECONDS)) return reply(403, { error: "Sign in again to do this.", reauthenticationRequired: true });
    // The lockdown code: wrong too often waits 15 minutes; none chosen yet means choose it first.
    const stored = await readCode();
    if (Number(stored?.waitUntil) > clock()) return reply(429, { error: "Too many wrong codes. Try again in 15 minutes." });
    const given = typeof body.code === "string" ? body.code : "";
    if (stored?.hash ? !await codeMatches(given, stored) : action !== "code") {
      if (stored?.hash) {
        const wrong = (Number(stored.wrong) || 0) + 1;
        await saveWrong({ wrong: wrong >= WRONG_LIMIT ? 0 : wrong, waitUntil: wrong >= WRONG_LIMIT ? clock() + WRONG_WAIT_MS : 0 }).catch(() => {});
        return reply(403, { error: "That's not the lockdown code." });
      }
      return reply(409, { error: "Choose your lockdown code first." });
    }
    if (stored?.hash && Number(stored.wrong)) await saveWrong({ wrong: 0, waitUntil: 0 }).catch(() => {});
    const at = new Date(clock()).toISOString(), note = String(body.note || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200);
    try {
      if (action === "code") {
        const next = typeof body.newCode === "string" ? body.newCode : "";
        if (next.length < CODE_MIN || next.length > CODE_MAX) return reply(400, { error: "Use 6 to 64 characters." });
        await saveCode({ ...await makeCodeHash(next), at, by: session.userId, requestId, reason, changed: Boolean(stored?.hash) });
        return reply(200, { done: "code" });
      }
      // Read only, which also stops outgoing mail, then everyone but the owners signed out. Tapped again while locked,
      // it goes on signing out where it stopped.
      if (action === "lock") {
        await saveLevel({ level: 3, at, by: session.userId, requestId, reason, note });
        known = { level: 3, at, by: session.userId }; readAt = clock();
        let result = null;
        try { result = await signOutAll({ by: session.userId, keepSession: session.sessionHash || "", requestId: `${requestId}-out`, reason, note, at }); }
        catch (error) { log("Lock now: sign-out did not finish", error?.name || "Error"); result = { devices: 0, more: true }; }
        return reply(200, { done: "lock", level: 3, at, devices: Number(result?.devices) || 0, more: result?.more === true });
      }
      if (action === "set") {
        const level = Number(body.level);
        if (!LOCKDOWN_LEVELS.includes(level)) return reply(400, { error: "Choose a level." });
        await saveLevel({ level, at, by: session.userId, requestId, reason, note });
        known = { level, at, by: session.userId }; readAt = clock();
        return reply(200, { done: "set", level, at });
      }
      const result = await signOutAll({ by: session.userId, keepSession: session.sessionHash || "", requestId, reason, note, at });
      return reply(200, { done: "signout", devices: Number(result?.devices) || 0, more: result?.more === true });
    } catch (error) {
      if (error?.name === "TransactionCanceledException" || error?.name === "ConditionalCheckFailedException") return reply(409, { error: "Already done." });
      log("Lockdown action could not be saved", error?.name || "Error");
      return reply(503, { error: "That didn't save. Try again." });
    }
  }

  return { lockdownLevel, gate, mailClosed, handle, current };
}
