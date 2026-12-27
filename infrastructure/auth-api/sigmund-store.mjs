// "when a user signs up sigmund should tell the user get the extentoin for chrome" (owner 26 Dec 2026; the store page went public and the
// owner said "Yes, tell new members" on 27 Dec 2026). Whether this member still has to be told, and the answer they gave, kept with their account:
// a "Not now" on one computer is never asked again on another. Accounts older than STORE_SINCE are not told.
export const STORE_LIVE = true;
export const STORE_URL = "https://chromewebstore.google.com/detail/sigmund-by-danzstak/ceoclppblknajicldpimkajbgdodogon";
export const STORE_SINCE = "2026-12-27T00:00:00.000Z";
export const STORE_SLOT = "SIGMUND#STORE";
// "phone": seen on a phone, which can't add it, so the first computer still tells them once.
export const STORE_ANSWERS = Object.freeze(["added", "no", "phone"]);

export function createStoreOffer({ readRow, saveAnswer, createdAt, live = STORE_LIVE, since = STORE_SINCE }) {
  const isNew = when => Number.isFinite(Date.parse(when)) && Date.parse(when) >= Date.parse(since);
  return {
    // `later`: nothing to say now, but ask again another day (a failed read never closes the question for good).
    async offer(userId, phone) {
      if (!live) return { offer: false, later: true };
      try {
        const answer = (await readRow(userId))?.answer?.S || "";
        if (answer === "phone") return { offer: !phone };
        if (answer) return { offer: false };
        return { offer: isNew(await createdAt(userId)) };
      } catch { return { offer: false, later: true }; }
    },
    async answer(userId, value) {
      if (!STORE_ANSWERS.includes(value)) return false;
      await saveAnswer(userId, value); return true;
    }
  };
}
