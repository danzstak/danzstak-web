// The unsubscribe link in the press emails Sigmund sends by himself (press-autosend.mjs). The link holds the outlet's address sealed
// (AES-256-GCM), so no list of addresses is kept for it. The key is made once by the press Lambda and sits in Sigmund's own table, settings /
// press-unsub-key: both the press Lambda and the Auth API may already use that partition, so nobody needs a new permission.
// A click writes settings / press-off#<hash>, which the press Lambda reads before every send, and the shared opt-out list.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const UNSUB_KEY = "press-unsub-key", OFF_PREFIX = "press-off#", PRESS_UNSUBSCRIBE = "https://api.danzstak.com/outreach/unsubscribe/";
export const PRESS_TOKEN = /^p\.([A-Za-z0-9_-]{40,600})$/;
const KEY = /^[a-f0-9]{64}$/, clean = email => String(email || "").trim().toLowerCase();
export const addressHash = email => createHash("sha256").update(`press:${clean(email)}`).digest("hex").slice(0, 32);
export const newUnsubKey = () => randomBytes(32).toString("hex");
export function pressToken(email, key) {
  if (!KEY.test(key || "") || !clean(email).includes("@")) throw new Error("no unsubscribe key or address");
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv).setAAD(Buffer.from("press-unsubscribe")), sealed = Buffer.concat([cipher.update(clean(email), "utf8"), cipher.final()]);
  return `p.${Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString("base64url")}`;
}
// The address inside, or "" for anything we didn't seal ourselves.
export function readPressToken(token, key) {
  const found = PRESS_TOKEN.exec(String(token || "")); if (!found || !KEY.test(key || "")) return "";
  try {
    const raw = Buffer.from(found[1], "base64url"), open = createDecipheriv("aes-256-gcm", Buffer.from(key, "hex"), raw.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from("press-unsubscribe")).setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([open.update(raw.subarray(28)), open.final()]).toString("utf8");
  } catch { return ""; }
}
