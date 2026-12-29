import { IMAGINED } from "./sigmund-imagination.mjs";
// Listening like a publicist on the phone (owner 28 Dec 2026: "The teacher needs to educate Sigmund"). His teacher's examples, training/courses/listen.json in his private bucket:
// examples, not rules, with a made-up act. The two checks under them are code: a blank never goes out, and the post is about what they named.
const SHOWN = [
  ["post about the stuff I'm selling", "Two things on the table this week: the Night Tram 12-inch, $18, and the black tour shirt, M to XL, $25. Link's in the shop.", "Cold drums, long nights. Go look.", "a shop post is things, prices and where, read from the shop itself"],
  ["new EP is called Paper Wolves", "Paper Wolves, new EP. When's it out?", "I can't write about it, nothing here says what it is.", "the band just said what it is; one question, the one that's missing"],
  ["valentines day", "Paper Wolves out February 14. Here's the post.", "What is happening on 14 February, a show or a release?", "they told you two lines ago: put the lines together"],
  ["those are old, the new one is Paper Wolves", "Right, wrong record. Here's Paper Wolves.", "Got it! (then the old record again)", "\"Got it\" is only true if the next thing shows it"],
  ["post something, right after our singer quit", "Sorry about your singer. What do you want people to know?", "What's it about?", "what it is about is one line up; what they want said about it is what's missing"],
  ["whats this", "Not what you asked for. Here it is with the shirts in it.", "This is a post written to lead with the hook...", "a short annoyed line is about the work: fix it, don't explain it"]
];
export const LISTEN = `How you listen, by example (a made-up act; never use its facts):\n${SHOWN.map(([band, good, bad, why]) => `They type "${band}". You: "${good}" Not: "${bad}" Because ${why}.`).join("\n")}`;
export const LISTEN_LIMITS = "What the band says counts for its own act. A number of sales, fans or plays, a press quote or a claim about somebody else still needs its source in what you were given: without one leave it out and say so in one friendly line, and offer the post without it (\"Ha. Want one about Paper Wolves without the number?\"). Never send them off to find a report or a statement. A price or stock comes from their shop: when they say another price than the shop has, don't pick one, ask which is right. No square brackets, ever, in anything they can post: what you don't have you leave out. A contract, a letter or an email they fill in themselves may have them; end that with one line, in their language, that they fill in what is in [brackets] before they send it.";

// How a post sounds (his teacher's training/courses/post-voice.json, 28 Dec 2026: "the facts were right and the posts were flat"). Examples with the made-up act, not rules to copy.
const POSTED = [
  ["new EP Paper Wolves, Feb 14", "Paper Wolves.\\nNew EP. February 14.\\nBring somebody you'd howl at.", "Our new EP, Paper Wolves, comes out on 14 February. We've been working on it for a while and we're glad to finally put a date on it."],
  ["the same, no joke wanted", "PAPER WOLVES. The new Rust Choir EP. Out February 14.", "Mark the date. We'll share more as it gets closer."],
  ["shirt $25, 12-inch $18, 6 left", "Six copies of Night Tram left on 12-inch. $18.\\nWhen they're gone, they're gone.\\nBlack tour shirt, M to XL, $25.", "Thanks for sticking with us. In the meantime, the Night Tram 12-inch is still in our shop."],
  ["show Friday, doors 8", "Friday. Low Dock. Doors 8.\\nIt's going to be loud and the ceiling is low.", "We are excited to announce our upcoming show!"]
];
export const POST_VOICE = `How a post sounds, by example (a made-up act; never use its facts or its jokes):\n${POSTED.map(([from, good, flat]) => `From "${from}": "${good}" Not: "${flat}"`).join("\n")}\nShort lines, the news first, stop when it's said. One post, one thing: an older record, a price or the shop stays out of a post about something new unless they ask for it. Never say how the band feels or how long they worked on something when they didn't: no "glad", "excited", "for a while", "finally". When what the post is about has a day, that day is in the post, also when they said it as a holiday ("San Valentino" is 14 February). No "more soon", no "mark the date". A joke may stand on the name or the title, never on a fact you don't have.`;

const BLANK = /\[[^\]\n]{1,120}\]/;
// The same post again, however it is spaced or cased.
export const samePost = (one, other) => { const line = words(one).join(" "); return Boolean(line) && line === words(other).join(" "); };
const words = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) || [];
// A sentence out of the examples above is never a band's own post (his teacher, 29 Dec 2026): six words in a row that stand in one, and not in what the band said.
const RUN = 6, runs = value => { const list = words(value); return list.slice(RUN - 1).map((_, at) => list.slice(at, at + RUN).join(" ")); };
const LENT = new Set([...[...SHOWN, ...POSTED].map(one => one[1].replace(/\\n/g, "\n")), ...IMAGINED.map(one => one[2])].flatMap(runs));
const sentences = text => String(text || "").split("\n").map(line => line.match(/[^.!?]*(?:[.!?]+(?=\s|$)|$)\s*/g) || []);
export const lentBy = (text, said = "") => { const own = ` ${words(said).join(" ")} `; return sentences(text).flat().filter(part => runs(part).some(run => LENT.has(run) && !own.includes(` ${run} `))).map(part => part.trim()); };
export const withoutLent = (text, said = "") => sentences(text).map(line => line.filter(part => !lentBy(part, said).length).join("").trim()).filter((line, at, all) => line || (at && all[at - 1])).join("\n").trim();
export const hasBlank = text => BLANK.test(String(text || ""));
// The sentence with the blank goes; what is left stands without it.
export const withoutBlanks = text => String(text || "").split("\n").map(line => hasBlank(line) ? (line.match(/[^.!?]*(?:[.!?]+(?=\s|$)|$)\s*/g) || []).filter(part => !hasBlank(part)).join("").trim() : line).join("\n").replace(/\n{3,}/g, "\n\n").trim();
// A contract, a letter or an email to fill in may have a blank: cutting its sentence would take a clause out without a word (his teacher, 28 Dec 2026).
export const isDraft = text => /\b(?:contracts?|agreements?|(?:e-?)?mails?|letters?|invoices?|riders?|contratt[oi]|accord[oi]|letter[ae]|fattur[ae]|contrats?|lettres?|courriels?|factures?|contratos?|acuerdos?|cartas?|correos?|facturas?)\b/i.test(String(text || ""));
// Is the thing they named in it? A name of one or two words whole, one slip of the keyboard allowed ("Paper Tigers" is not "Paper Wolves"); a longer one by half of its words.
function near(a, b) {
  if (a === b) return true; if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let at = 0; while (a[at] === b[at] && at < a.length) at += 1; const [x, y] = [a.slice(at), b.slice(at)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
export function holds(text, names) { const there = words(text); return (names || []).every(name => { const asked = words(name), found = asked.filter(word => there.some(one => near(word, one))).length; return asked.length <= 2 ? found === asked.length : found * 2 >= asked.length; }); }
// Only what stands in their own lines can be asked of a post.
export const namedBy = (raw, said) => { const line = ` ${words(said).join(" ")} `; return (Array.isArray(raw) ? raw : []).map(name => String(name || "").replace(/\s+/g, " ").trim().slice(0, 80)).filter(name => words(name).length && line.includes(` ${words(name).join(" ")} `)).slice(0, 2); };
