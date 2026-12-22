// Press replies (queue PRESS-REPLIES; owner 2026-12-11: "And the replies come back to the account sync module").
// The same file sits in infrastructure/booking-inbound/press-reply-core.mjs (test-press-replies.cjs keeps them equal):
// the Auth API makes the reply tokens and sends the owner's answers, the inbound mail Lambda files the outlets' replies.
//
// Rows in DANZSTAK-Tours:
//   route    userId "PRESS#REPLY_TOKEN", tourId sha256("press-reply:" + token): outletKey, outletName, releaseId,
//            releaseTitle, subject, recipient, recipientHash, createdAt, expiresAt (60 days). The token itself is never
//            a key: only its hash is.
//   thread   userId "PRESS#THREAD", tourId <outletKey>: one per outlet, on the official DanzStak account (owner group
//            only). recipient (the address DanzStak wrote to), lastSender, replyToken (the address the outlet last wrote
//            back to, so the owner's answer goes out from the same reply address), releaseId, releaseTitle, subject,
//            lastAt, lastPreview, lastDirection, unread, unsubscribedAt.
//   message  userId "PRESS#MSG#<outletKey>", tourId "<time>#in#<hash of the provider id>" or "<time>#out#<client id>".
// Addresses live only on the route, thread and message rows, which only the owner group reads, and never in a log.
import { createHash } from "node:crypto";

export const PRESS_TOKEN_OWNER = "PRESS#REPLY_TOKEN";
export const PRESS_THREAD_OWNER = "PRESS#THREAD";
export const PRESS_SENT_OWNER = "PRESS#REPLY_SENT";
export const PRESS_TOKEN_DAYS = 60;
export const REPLY_DOMAIN = "reply.danzstak.com";
export const SUPPRESSION_OWNER = "TOUR_MANAGER#GLOBAL_SUPPRESSION";
export const OUTLET_KEY = /^outlet:[a-z0-9][a-z0-9.-]{0,251}[a-z0-9]$/;
export const TOKEN = /^[a-f0-9]{64}$/;
export const RELEASE_ID = /^[a-z0-9][a-z0-9-]{2,60}$/;

const sha256 = value => createHash("sha256").update(String(value || "")).digest("hex");
export const normalizeAddress = value => String(value || "").match(/<?([^\s<>@]+@[^\s<>@]+)>?/i)?.[1]?.toLowerCase() || "";
export const recipientHash = email => sha256(String(email || "").trim().toLowerCase());
export const pressTokenHash = token => sha256(`press-reply:${token}`);
export const pressTokenKey = token => ({ userId: { S: PRESS_TOKEN_OWNER }, tourId: { S: pressTokenHash(token) } });
export const pressThreadKey = outletKey => ({ userId: { S: PRESS_THREAD_OWNER }, tourId: { S: outletKey } });
export const pressMessagesOwner = outletKey => `PRESS#MSG#${outletKey}`;
export const suppressionKey = email => ({ userId: { S: SUPPRESSION_OWNER }, tourId: { S: recipientHash(email) } });

// The outlet may answer from another person at the same outlet (editor@ for submissions@): the same address, or an
// address on the same domain or one of its subdomains, counts. Anyone else is not filed.
// A free mail service's domain is shared by strangers, so there only the same address counts.
const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "yahoo.it", "yahoo.fr", "yahoo.es", "yahoo.de", "yahoo.co.uk", "ymail.com", "hotmail.com", "hotmail.it", "hotmail.fr", "hotmail.es", "hotmail.de", "hotmail.co.uk", "outlook.com", "outlook.it", "outlook.fr", "outlook.es", "outlook.de", "live.com", "live.it", "live.fr", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.de", "gmx.net", "gmx.at", "web.de", "t-online.de", "libero.it", "virgilio.it", "tiscali.it", "alice.it", "tim.it", "orange.fr", "wanadoo.fr", "free.fr", "laposte.net", "sfr.fr", "terra.com.br", "uol.com.br", "bol.com.br", "zoho.com", "yandex.com", "yandex.ru", "mail.ru", "qq.com", "163.com", "naver.com", "fastmail.com", "hey.com", "tutanota.com"]);
export function senderMatches(sender, recipient) {
  const from = normalizeAddress(sender), to = normalizeAddress(recipient);
  if (!from || !to) return false;
  if (from === to) return true;
  if (FREE_MAIL.has(to.split("@")[1] || "") || FREE_MAIL.has(from.split("@")[1] || "")) return false;
  const fromHost = from.split("@")[1] || "", toHost = (to.split("@")[1] || "").replace(/^(mail|email|news|press|info)\./, "");
  return Boolean(toHost) && toHost.includes(".") && (fromHost === toHost || fromHost.endsWith(`.${toHost}`) || toHost.endsWith(`.${fromHost}`) && fromHost.includes("."));
}

// "Remove me", "unsubscribe", "stop" and the same in Italian, French, Spanish and German. Read only in the reply's own
// first lines and in a subject the outlet wrote (not "Re: <our headline>"), so a word inside a quoted release or a
// normal sentence ("we'll stop by") doesn't take an outlet off the list.
const ASKS = [
  /\bunsubscribe\b/, /\bopt[\s-]?out\b/, /\bremove (me|us|this address|our address|my address|this email)\b/, /\btake (me|us) off\b/,
  /\bstop (sending|emailing|mailing|contacting)\b/, /\b(do not|don'?t|please don'?t) (email|e-mail|contact|send|write)\b/, /\bno more (emails|e-mails|press releases)\b/,
  /\bdisiscri/, /\b(rimuovetemi|rimuoveteci|cancellatemi|cancellateci|toglietemi|toglieteci)\b/, /\bnon (inviate|mandate|scrivete|inviateci|mandateci)\b/, /\bcancellazione\b/,
  /\bd[ée]sinscri/, /\bd[ée]sabonn/, /\b(retirez|supprimez|enlevez)[\s-](moi|nous)\b/, /\bne (plus|pas) (m|nous)['’\s]?(envoyer|[ée]crire|contacter)/, /\bne plus recevoir\b/,
  /\bdar(me|nos) de baja\b/, /\bdes(u|in)scrib/, /\b(eliminadme|elim[ií]neme|elim[ií]nenme|elim[ií]nennos|qu[ií]tenme|quitadme|borradme|b[oó]rrenme)\b/, /\bno (me|nos) (env[ií]en|escriban|contacten|manden)\b/,
  /\babmelden\b/, /\babbestell/, /\baustragen\b/, /\bentfernen sie (mich|uns)\b/, /\bkeine (e-?mails|mails|nachrichten|pressemitteilungen) mehr\b/
];
const BARE = new Set(["stop", "stopp", "remove", "unsubscribe", "baja", "rimuovi", "cancella", "retirer", "abmelden", "basta"]);
const plain = value => String(value || "").toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();
const stripReplyPrefix = value => String(value || "").replace(/^\s*((re|r|fw|fwd|aw|wg|tr|rif|res|sv|antw)\s*:\s*)+/i, "").trim();

export function unsubscribeAsked({ subject = "", text = "", originalSubject = "" } = {}) {
  const lines = String(text || "").split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith(">")).slice(0, 3);
  const first = plain(lines[0] || "").replace(/[.!?,;:]+$/g, "");
  if (BARE.has(first)) return true;
  const own = stripReplyPrefix(subject), sameAsOurs = plain(own) === plain(stripReplyPrefix(originalSubject));
  const read = [plain(lines.join(" ")).slice(0, 400), own && !sameAsOurs ? plain(own) : ""].filter(Boolean);
  if (own && !sameAsOurs && BARE.has(plain(own).replace(/[.!?,;:]+$/g, ""))) return true;
  return read.some(part => ASKS.some(pattern => pattern.test(part)));
}
