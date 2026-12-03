// Doors open for a limited number of accounts (owner 2026-11-29: "open danzstak up for 250 users"; anyone with the link
// may join until the places are gone, then "Testing is full" with a waitlist).
//
// One counter record holds how many accounts exist. It is seeded once from the member directory (every account that
// already exists keeps its place) and remembers when. After that:
//   - an account created before the seed is let in and marked, without counting again;
//   - a new account takes one place, atomically, only while places are left;
//   - an account that has its mark is never checked again.
// The check that matters runs when a sign-in completes, so a sign-up started any other way meets the same limit.
// If the counter can't be read or written, people are let in: the limit must never lock members out.
export const SIGNUP_CAP = 250;
export const WAITLIST_MAX = 20000;
export const SEAT_COUNTER_ID = "signup-seats";
const seatId = (sha256, sub) => sha256(`seat:${sub}`);

export function createSignupCap({ getItem, putItem, addOne, removeOne, listAccounts, accountCreatedAt, sha256, cap = SIGNUP_CAP, now = () => Date.now(), log = () => {} }) {
  let cached = null; // { at, taken, seededAt }: the landing page asks often, the counter changes rarely

  async function counter() {
    const found = await getItem(SEAT_COUNTER_ID);
    if (found) return { taken: Number(found.count || 0), seededAt: String(found.seededAt || "") };
    const existing = await listAccounts();
    const seededAt = new Date(now()).toISOString();
    try { await putItem(SEAT_COUNTER_ID, { type: "signup_counter", count: existing, seededAt }, { onlyIfNew: true }); }
    catch (error) { if (error.name !== "ConditionalCheckFailedException") throw error; return counter(); }
    return { taken: existing, seededAt };
  }

  async function status({ fresh = false } = {}) {
    if (!fresh && cached && now() - cached.at < 30000) return { open: cached.taken < cap, cap, left: Math.max(0, cap - cached.taken) };
    try {
      const { taken, seededAt } = await counter();
      cached = { at: now(), taken, seededAt };
      return { open: taken < cap, cap, left: Math.max(0, cap - taken) };
    } catch (error) { log("Sign-up places could not be read", error.name || "Error"); return { open: true, cap }; }
  }

  // Called when a sign-in completes. { ok: true } lets the person in; { ok: false } means every place is taken.
  async function claim(sub) {
    try {
      if (await getItem(seatId(sha256, sub))) return { ok: true, existing: true };
      const { seededAt } = await counter();
      const created = await accountCreatedAt(sub);
      if (created && seededAt && created < seededAt) {
        await putItem(seatId(sha256, sub), { type: "member_seat", since: created });
        return { ok: true, existing: true };
      }
      try { await addOne(SEAT_COUNTER_ID, cap); }
      catch (error) { if (error.name === "ConditionalCheckFailedException") { cached = null; return { ok: false }; } throw error; }
      try { await putItem(seatId(sha256, sub), { type: "member_seat", since: new Date(now()).toISOString() }); }
      catch (error) { await removeOne(SEAT_COUNTER_ID).catch(() => {}); throw error; }
      cached = null;
      return { ok: true, existing: false };
    } catch (error) { log("Sign-up place could not be checked", error.name || "Error"); return { ok: true, unchecked: true }; }
  }

  return { status, claim };
}

// The waitlist keeps an address only to write to it once when places open. One record per address.
export const validWaitlistEmail = email => typeof email === "string" && email.length <= 254 && /^[^\s@<>"']{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/i.test(email);
export const waitlistLanguage = value => /^[a-z]{2}$/.test(String(value || "").slice(0, 2).toLowerCase()) ? String(value).slice(0, 2).toLowerCase() : "en";
