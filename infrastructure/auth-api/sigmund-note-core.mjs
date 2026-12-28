// The note a band gets at its own public email when somebody sets Sigmund up for it, and what its answer means (docs/tasks/89-sigmund-server-setup.md).
// The same file sits in infrastructure/booking-inbound (test-sigmund-setup.cjs keeps them equal): the Auth API sends the note, the inbound mail Lambda reads the answer.
//   route  userId "SIGMUND#NOTE_TOKEN", tourId sha256("sigmund-note:" + token): data { owner, until }. The token itself is never kept.
//   note   the member's own row "SIGMUND#MACHINE-NOTE": the answer lands here as saidBand or saidStop, a time and never the words or who wrote them.
import { createHash } from "node:crypto";

export const NOTE_TOKENS = "SIGMUND#NOTE_TOKEN", NOTE_ROW = "SIGMUND#MACHINE-NOTE", NOTE_DAYS = 400;
export const noteTokenHash = token => createHash("sha256").update(`sigmund-note:${token}`).digest("hex");
export const noteTokenKey = token => ({ userId: { S: NOTE_TOKENS }, tourId: { S: noteTokenHash(token) } });

const flat = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
const ASIDE = /^[^\p{L}\p{N}]*|[^\p{L}\p{N}]*$/gu;
const STOP = /^(please )?(stop|stopp|basta|fermati|ferma|arrete|arretez|para|parar|stop please|stop it|stop now)( please| per favore| s'il (te|vous) plait| por favor)?$/;
const FINE = /^((that was me|that was us|it was me|it was us|this was me|this was us|that's me|that's us|yes it's me|it's me|it's us|this is us|this is me|all good|looks good|sounds good|go ahead|ero io|sono io|siamo noi|tutto bene|tutto ok|c'etait moi|c'est moi|c'est nous|c'est bon|tout va bien|fui yo|soy yo|somos nosotros|todo bien|ok|okay|thanks|thank you|thx|cool|great|perfect|nice|yes|yep|hi|hello|grazie|perfetto|va bene|bene|merci|parfait|d'accord|gracias|perfecto|vale|si|oui)([ ,.!]+|$))+$/;
// A mail program wrote it, not a person: out of office, or a mail that couldn't be delivered.
const AWAY = /^(re: ?)?(automatic reply|auto(matic)?[- ]?(reply|response|antwort)|out of (the )?office|risposta automatica|fuori sede|reponse automatique|absence|respuesta automatica|fuera de la oficina|undeliver(able|ed)|delivery status|mail delivery|delivery (has )?fail|returned mail|abwesenheit)/;
export const writtenByAMachine = ({ auto = "", precedence = "", autoreply = "", from = "", returnPath = "", type = "", subject = "" }) => /^(?!no\b).+/i.test(auto) || /^(bulk|auto_reply|junk)$/i.test(precedence) || /^(?!no\b).+/i.test(autoreply) || /\b(mailer-daemon|postmaster)@/i.test(from) || /^<\s*>$/.test(returnPath) || /multipart\/report/i.test(type) || AWAY.test(flat(subject));
// "band": this isn't the band, or anything a person would have to read. "stop": stop, nothing more. "": nothing to do. When in doubt he stops and a person looks.
export function noteAnswer(text) {
  const own = String(text || "").split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith(">")).join(" "), said = flat(own).replace(ASIDE, "");
  if (!said) return ""; if (STOP.test(said)) return "stop"; return FINE.test(`${said} `) ? "" : "band";
}
