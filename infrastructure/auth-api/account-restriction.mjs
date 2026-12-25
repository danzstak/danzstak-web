// A paused account (spec 49 part 2): the member can still sign in, read, react, report, delete their own things and
// download their data, but can't post, message or sell. The owner pauses from the admin page (ops.mjs); the pause is
// one record in the sessions table, "restrict#<account id>", which call-signaling reads too for SYNC messages,
// Dailies and friend requests.
//
// Only these writes are refused. Deleting is never refused, so a paused member can always clear their own things.
export const RESTRICTION_PREFIX = "restrict#";

const BLOCKED = [
  // Posting
  ["POST", /^\/secure-posts$/], ["PATCH", /^\/secure-posts\/[^/]+$/],
  ["POST", /^\/comments$/], ["PATCH", /^\/comments\/[^/]+$/],
  ["POST", /^\/reviews$/], ["PATCH", /^\/reviews\/[^/]+$/], ["POST", /^\/profile-video$/],
  ["POST", /^\/groups$/], ["POST", /^\/groups\/[^/]+\/(everyone|cover)$/],
  ["POST", /^\/albums(\/.*)?$/], ["PATCH", /^\/albums\/[^/]+$/],
  // Messaging (booking mail goes out under the member's name)
  ["POST", /^\/tour-manager\/emails\/send$/], ["POST", /^\/tour-manager\/reply$/], ["POST", /^\/tour-manager\/outreach\/reply$/],
  ["POST", /^\/epk\/outreach-share$/], ["POST", /^\/fans\/newsletter(\/test)?$/], ["POST", /^\/fans\/senders$/],
  // Selling
  ["POST", /^\/marketplace\/products(\/import)?$/], ["PATCH", /^\/marketplace\/products\/[^/]+$/],
  ["POST", /^\/marketplace\/store\/products$/], ["PATCH", /^\/marketplace\/store\/products\/[^/]+$/],
  ["PUT", /^\/marketplace\/(store|shop)$/],
  ["POST", /^\/marketplace\/events$/], ["PATCH", /^\/marketplace\/events\/[^/]+$/], ["POST", /^\/marketplace\/events\/[^/]+\/(tiers|message)$/],
  ["POST", /^\/shop\/ai(\/.*)?$/]
];

// Writes on a blocked route that only hide or remove the member's own thing stay open (rewriting a
// review is posting, "Remove from here" only hides it). Decided on the parsed body.
const STILL_ALLOWED = [
  ["PATCH", /^\/reviews\/[^/]+$/, body => body?.action === "remove_from_here"]
];

export function blockedWhenPaused(method, path, body = null) {
  const at = String(path || "");
  if (!BLOCKED.some(([verb, pattern]) => verb === method && pattern.test(at))) return false;
  return !STILL_ALLOWED.some(([verb, pattern, allows]) => verb === method && pattern.test(at) && allows(body));
}

export const PAUSED_WORDS = Object.freeze({
  en: "Your account is paused. You can still read and download your data, but posting, messages, calls and selling are off for now. Write to support@danzstak.com if you think this is a mistake.",
  it: "Il tuo account è in pausa. Puoi ancora leggere e scaricare i tuoi dati, ma per ora non puoi pubblicare, inviare messaggi, fare chiamate o vendere. Scrivi a support@danzstak.com se pensi sia un errore.",
  fr: "Ton compte est en pause. Tu peux toujours lire et télécharger tes données, mais publier, envoyer des messages, appeler et vendre sont désactivés pour le moment. Écris à support@danzstak.com si tu penses que c'est une erreur.",
  es: "Tu cuenta está en pausa. Aún puedes leer y descargar tus datos, pero por ahora no puedes publicar, enviar mensajes, hacer llamadas ni vender. Escribe a support@danzstak.com si crees que es un error."
});
export function pausedWords(language) {
  const code = String(language || "").toLowerCase().slice(0, 2);
  return PAUSED_WORDS[code] || PAUSED_WORDS.en;
}

export const restrictionKey = userId => RESTRICTION_PREFIX + userId;
export function restrictionOf(item) {
  if (!item || item.type?.S !== "account_restriction" || item.status?.S !== "paused") return null;
  return { status: "paused", at: item.at?.S || "", reason: item.reason?.S || "" };
}
