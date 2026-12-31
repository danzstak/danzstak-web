// What the AI wrote says so (owner, 31 Dec 2026: "all ai generated content from danzstak must me labeled ai"; the words are his: "Words OK, build it"; docs/tasks/105-ai-label.md).
// A line of its own at the end of a text. Words a person wrote get none; words Sigmund wrote keep it when only a few of them were changed. Whose words they are is
// read from the log of what he wrote (ai-log.mjs), never from the page. It is also what a machine looks for: AI_SOURCE is the name the picture trade gives such a picture (IPTC).
import { createHash } from "node:crypto";

export const TEXT_LABEL = Object.freeze({ en: "Written with AI", it: "Scritto con l'IA", fr: "Écrit avec l'IA", es: "Escrito con IA" });
export const PICTURE_LABEL = Object.freeze({ en: "Made with AI", it: "Fatta con l'IA", fr: "Fait avec l'IA", es: "Hecho con IA" });
export const AI_SOURCE = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia";
const flat = line => String(line).normalize("NFC").replace(/[’`]/g, "'").replace(/[.\s]+$/g, "").trim().toLowerCase(), LINES = new Set(Object.values(TEXT_LABEL).map(flat));
export const labelOf = language => TEXT_LABEL[language] || TEXT_LABEL.en;
export const hasLabel = text => String(text ?? "").split(/\r?\n/).some(line => LINES.has(flat(line)));
// The text without the line: for the model, which would copy it, and for comparing.
export const bare = text => String(text ?? "").split(/\r?\n/).filter(line => !LINES.has(flat(line))).join("\n").replace(/\n{3,}/g, "\n\n").trim();
// The line is in the language of the words above it: an Italian email from an English screen says it in Italian.
const SMALL = { en: "the and to of is in for you with on we at this from are", it: "il di che e la per un una con sono è del della ho gli non mi dal alle nel", fr: "le la les et des de un une est pour avec vous nous dans sur du au je pas en", es: "el la los de que y en un una es por con para las del se mi al lo muy" }, SETS = Object.fromEntries(Object.entries(SMALL).map(([language, words]) => [language, new Set(words.split(" "))]));
export function languageOf(text) {
  const words = String(text ?? "").toLowerCase().match(/[\p{L}]+/gu) || [], [first, second] = Object.entries(SETS).map(([language, set]) => [language, words.filter(word => set.has(word)).length]).sort((a, b) => b[1] - a[1]);
  return first[1] >= 2 && first[1] > second[1] ? first[0] : "";
}
export const withLabel = (text, language) => { const words = String(text ?? "").trim(); return !words || hasLabel(words) ? words : `${words}\n\n${labelOf(languageOf(words) || language)}`; };

// Links, the act's name in a greeting and the footer are nobody's writing: only runs of words count.
const wordsOf = text => bare(text).normalize("NFKC").toLowerCase().replace(/https?:\/\/\S+/g, " ").match(/[\p{L}\p{N}]+/gu) || [];
const runs = words => { const out = new Set(); for (let at = 0; at + 3 <= words.length; at += 1) out.add(words.slice(at, at + 3).join(" ")); return out; };
// Is this text still the one the AI wrote? A third of its runs of three words, or half of the draft's, still stand in it. A very short one only when it is the same.
export function stillHis(text, draft) {
  const said = wordsOf(text), wrote = wordsOf(draft); if (!said.length || !wrote.length) return false; if (said.length < 6 || wrote.length < 6) return said.join(" ") === wrote.join(" ");
  const now = runs(said), then = runs(wrote), kept = [...now].filter(run => then.has(run)).length; return kept >= 3 && (kept / now.size >= 1 / 3 || kept / then.size >= 1 / 2);
}

// A yes is to these words, to this address, and to nothing else (owner, 31 Dec 2026: "on letter and emails you the users needs a real approval", "hard consent").
// The page makes this print at the moment of the tick; the server makes it again from what is about to go out.
export const approvalPrint = ({ to, subject, message }) => createHash("sha256").update([String(to ?? "").trim().toLowerCase(), String(subject ?? "").trim(), String(message ?? "").trim()].join("\n"), "utf8").digest("hex");
export const APPROVAL_MS = 24 * 3600000;
export function approved(approval, mail, now) {
  const at = Date.parse(approval?.at); return typeof approval?.print === "string" && approval.print === approvalPrint(mail) && Number.isFinite(at) && at <= now + 5 * 60000 && at > now - APPROVAL_MS;
}
