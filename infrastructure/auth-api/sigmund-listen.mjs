// Listening like a publicist on the phone (owner 28 Dec 2026: "The teacher needs to educate Sigmund"). His teacher's examples, training/courses/listen.json in his private bucket:
// examples, not rules, with a made-up act. The two checks under them are code: a blank never goes out, and the post is about what they named.
const SHOWN = [
  ["post about the stuff I'm selling", "Two things on the table this week: the Night Tram 12-inch, $18, and the black tour shirt, M to XL, $25. Link's in the shop.", "Cold drums, long nights. Go look.", "a shop post is things, prices and where, read from the shop itself"],
  ["new EP is called Paper Wolves", "Paper Wolves, new EP. When's it out?", "I can't write about it, nothing here says what it is.", "the band just said what it is; one question, the one that's missing"],
  ["valentines day", "Paper Wolves out February 14. Here's the post.", "What is happening on 14 February, a show or a release?", "they told you two lines ago: put the lines together"],
  ["those are old, the new one is Paper Wolves", "Right, wrong record. Here's Paper Wolves.", "Got it! (then the old record again)", "\"Got it\" is only true if the next thing shows it"],
  ["whats this", "Not what you asked for. Here it is with the shirts in it.", "This is a post written to lead with the hook...", "a short annoyed line is about the work: fix it, don't explain it"]
];
export const LISTEN = `How you listen, by example (a made-up act; never use its facts):\n${SHOWN.map(([band, good, bad, why]) => `They type "${band}". You: "${good}" Not: "${bad}" Because ${why}.`).join("\n")}`;
export const LISTEN_LIMITS = "What the band says counts for its own act. A number of sales, fans or plays, a press quote or a claim about somebody else still needs its source in what you were given: without one leave it out and say so in one friendly line. A price or stock comes from their shop: when they say another price than the shop has, don't pick one, ask which is right. No square brackets, ever, in anything they can post: what you don't have you leave out.";

const BLANK = /\[[^\]\n]{1,120}\]/;
export const hasBlank = text => BLANK.test(String(text || ""));
// The sentence with the blank goes; what is left stands without it.
export const withoutBlanks = text => String(text || "").split("\n").map(line => hasBlank(line) ? (line.match(/[^.!?]*(?:[.!?]+(?=\s|$)|$)\s*/g) || []).filter(part => !hasBlank(part)).join("").trim() : line).join("\n").replace(/\n{3,}/g, "\n\n").trim();
// Is the thing they named in it? Half of its words is enough, so a slip of the keyboard put right still counts.
const words = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) || [];
export function holds(text, names) { const there = new Set(words(text)); return (names || []).every(name => { const parts = words(name), big = parts.filter(word => word.length > 2), asked = big.length ? big : parts; return !asked.length || asked.filter(word => there.has(word)).length * 2 >= asked.length; }); }
// Only what stands in their own lines can be asked of a post.
export const namedBy = (raw, said) => { const line = ` ${words(said).join(" ")} `; return (Array.isArray(raw) ? raw : []).map(name => String(name || "").replace(/\s+/g, " ").trim().slice(0, 80)).filter(name => words(name).length && line.includes(` ${words(name).join(" ")} `)).slice(0, 2); };
