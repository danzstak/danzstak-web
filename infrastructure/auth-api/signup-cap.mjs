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
// Owner 2026-12-26: "remove the 250 limit". No limit on accounts any more: SIGNUP_CAP is null, sign-up is always open and nobody is sent to
// the waitlist. A number here brings a limit back. Same day: "keep the gift on until i say take it off even if its more than 250": every new
// account gets the founding gift while GIFT_ON is true.
export const SIGNUP_CAP = null;
export const GIFT_ON = true;
export const WAITLIST_MAX = 20000;
export const SEAT_COUNTER_ID = "signup-seats";
export const seatId = (sha256, sub) => sha256(`seat:${sub}`);

// usePass(ticket) (spec 49 part 4, the owner's "Let in" on the waitlist): the one-time code from the let-in email,
// carried from Sign Up through the sign-in, lets that person take a place even when every place is taken. It answers
// true only for a pass that existed, hadn't expired and is used now.
export function createSignupCap({ getItem, putItem, addOne, removeOne, listAccounts, accountCreatedAt, sha256, usePass = async () => false, cap = SIGNUP_CAP, gift = GIFT_ON, now = () => Date.now(), log = () => {} }) {
  const answer = taken => cap === null ? { open: true, cap, taken, gift } : { open: taken < cap, cap, taken, gift, left: Math.max(0, cap - taken) };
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
    if (!fresh && cached && now() - cached.at < 30000) return answer(cached.taken);
    try {
      const { taken, seededAt } = await counter();
      cached = { at: now(), taken, seededAt };
      return answer(taken);
    } catch (error) { log("Sign-up places could not be read", error.name || "Error"); return { open: true, cap }; }
  }

  // Called when a sign-in completes. { ok: true } lets the person in; { ok: false } means every place is taken.
  async function claim(sub, ticket = "") {
    try {
      if (await getItem(seatId(sha256, sub))) return { ok: true, existing: true };
      const { seededAt } = await counter();
      const created = await accountCreatedAt(sub);
      if (created && seededAt && created < seededAt) {
        await putItem(seatId(sha256, sub), { type: "member_seat", since: created });
        return { ok: true, existing: true };
      }
      let pass = false;
      try { await addOne(SEAT_COUNTER_ID, cap ?? Number.MAX_SAFE_INTEGER); }
      catch (error) {
        if (error.name !== "ConditionalCheckFailedException") throw error;
        cached = null;
        if (!ticket || !await usePass(ticket)) return { ok: false };
        await addOne(SEAT_COUNTER_ID, Number.MAX_SAFE_INTEGER);
        pass = true;
      }
      // A place given past the limit by a pass says so, so the founding gift (founding-gift.mjs) leaves it out.
      try { await putItem(seatId(sha256, sub), { type: "member_seat", since: new Date(now()).toISOString(), ...(pass ? { via: "pass" } : {}) }); }
      catch (error) { await removeOne(SEAT_COUNTER_ID).catch(() => {}); throw error; }
      cached = null;
      return pass ? { ok: true, existing: false, pass: true } : { ok: true, existing: false, ...(gift ? {} : { gift: false }) };
    } catch (error) { log("Sign-up place could not be checked", error.name || "Error"); return { ok: true, unchecked: true }; }
  }

  return { status, claim };
}

// The waitlist keeps an address only to write to it once when places open. One record per address.
export const validWaitlistEmail = email => typeof email === "string" && email.length <= 254 && /^[^\s@<>"']{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/i.test(email);
export const waitlistLanguage = value => /^[a-z]{2}$/.test(String(value || "").slice(0, 2).toLowerCase()) ? String(value).slice(0, 2).toLowerCase() : "en";
