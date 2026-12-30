// One question before a post about a record he only knows by its title and date (owner's OK, 30 Dec 2026; his teacher: four EP posts, all flat, because there was nothing else to say).
// The writer says which record the post is about and what he knows of it; the question itself is put together here. Asked once in a talk, never with a photo or a video,
// never when they said to just write it. What they answer is kept with what they told him (sigmund-turn.mjs, `told`), so the next post on that record doesn't ask.
import { POSTS_SCHEMA } from "./sigmund-posts.mjs";

const text = { type: "string" };
export const RECORD_SCHEMA = { ...POSTS_SCHEMA, required: ["record", ...POSTS_SCHEMA.required], properties: { record: { type: "object", additionalProperties: false, required: ["name", "known", "plain", "language"], properties: { name: text, known: text, plain: { type: "boolean" }, language: { type: "string", enum: ["en", "it", "fr", "es"] } } }, ...POSTS_SCHEMA.properties } };
export const RECORD_RULE = [
  "record: fill this in first. name: the EP, album, single or song the post is about, exactly as it is written in <ask>, <talk>, <told> or <epk>. \"The new EP\" is the one those name as new. Empty when the post isn't about one record: a show, the shop, a shirt, the act itself, news.",
  "known: something that was said about that very record and that people would want to know: how it sounds, who is on it, what it is about, how it was made, its price or what is left in the shop. Copy it word for word. Whatever they say about it in <ask> counts, however short: \"it's about my grandmother's kitchen\" is known. Not enough, so leave known empty: its name, that it is new or an EP, its day, the act, the label, names of tracks, and anything said about the act or another record.",
  "Which record a song is on stands in what they said or in <epk>, never in a file's name. Whose something is stays as they told it: \"my dad's drum machine\" is never \"our dad's\".",
  "plain: true when they want it written without more questions (\"just write it\"). language: the language they type in."
].join("\n");
const ASK = {
  en: { open: name => `What's one thing about ${name} people should know?`, rest: "How it sounds, who's on it", seven: "why seven" },
  it: { open: name => `Qual è una cosa di ${name} che la gente deve sapere?`, rest: "Come suona, chi ci suona", seven: "perché sette" },
  fr: { open: name => `Quelle est la chose à savoir sur ${name} ?`, rest: "Le son, qui joue dessus", seven: "pourquoi sept" },
  es: { open: name => `¿Qué es lo que la gente debe saber de ${name}?`, rest: "Cómo suena, quién toca", seven: "por qué siete" }
};
const flat = value => ` ${(String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) || []).join(" ")} `;
export function recordQuestion(record, { facts, talk = "" }) {
  const name = String(record?.name || "").replace(/\s+/g, " ").trim().slice(0, 80), known = flat(record?.known), all = flat(facts); if (!flat(name).trim() || !all.includes(flat(name)) || record.plain === true) return "";
  // Copied, or told in slightly other words ("his dad's" for "my dad's"): the words that carry it were all said. A name, a day or the word "EP" alone carries nothing.
  const own = ` ${flat(name)} ep album single track song record release out new february january march april may june july august september october november december about their this that them they with from have were what `, carry = [...new Set(known.trim().split(" "))].filter(word => word.length > 3 && !own.includes(` ${word} `));
  if (known.trim() && known !== flat(name) && (all.includes(known) || carry.length > 1 && carry.every(word => all.includes(` ${word} `)))) return ""; if (Object.values(ASK).some(one => flat(talk).includes(flat(one.open(name))))) return "";
  const words = ASK[record.language] || ASK.en, seven = /\b(?:seven|7)\b/i.test(name), end = record.language === "fr" ? " ?" : "?"; if (record.language === "es") return `${words.open(name)} ${words.rest}${seven ? `, ${words.seven}` : ""}.`;
  return `${words.open(name)} ${words.rest}${seven ? `, ${words.seven}` : ""}${end}`;
}
