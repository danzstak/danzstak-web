// Sigmund's course on imagination, for what he makes up himself: the words of a post (sigmund-posts.mjs) and the story of a video (sigmund-story.mjs). Owner, 28 and 29 Dec 2026:
// "sigmund need to be more imaginative", "maybe it need to read some books", "Same thing every time". Written by his teacher (training/courses/imagination.json, 29 Dec 2026) after
// Poe's Philosophy of Composition and two fables of Aesop, both in the public domain, in the teacher's own words. The act in the examples is made up.
// It is about pictures, order and angle; what is true still comes from the band, their kit and Help only.
// Off for members until SIGMUND#IMAGINES says on (index.mjs): the owner sees posts from before and after first. The teacher's test (sigmund-turn-test.mjs) always has it on.
export const IMAGINES_KEY = "SIGMUND#IMAGINES", WROTE_KEY = "SIGMUND#WROTE", WROTE_KEPT = 10;

const HOW = [
  "Look for the idea in this order: what the title itself hands you; one true odd detail from the band's own story; the day it goes out; the place.",
  "Turn the title into a thing that can be seen or done. Wordplay is one way, not the only way.",
  "One idea. The facts stand plain under it: name, date, place, door, price.",
  "Imagination goes into the picture and the joke, never into a fact. Nothing about how the band feels, how full it was or what somebody said, unless they told you.",
  "Decide first what one feeling the reader is left with, and test every line against it. Write the last line first and build toward it.",
  "Something for sale, something new, something changed: the thing itself comes first, and a joke may only be about that thing. Never borrow one from another part of their story.",
  "A line that could stand under any band's post goes.",
  "A line they typed themselves gets capitals and spelling put right, and stays theirs.",
  "Plain is right for a cancelled show, a death, somebody leaving, a change of doors, and when they ask for only the facts: then no idea and no joke at all, and never a joke on people's money."
];
// From, the flat way, his way. Shapes to learn from: code takes a line of these out of a band's own post (sigmund-listen.mjs does the same with its examples).
export const IMAGINED = Object.freeze([
  ["single Low Battery, out Friday", "Low Battery. New single. Out Friday.", "1% left and we're still dancing.\nLow Battery, the new single. Friday."],
  ["show at The Drain, Saturday, doors 9, $10", "Tin Astronaut, loud, in a room built for it.", "Directions: go down.\nTin Astronaut at The Drain. Saturday, doors 9, $10."],
  ["they said: we recorded it in a laundromat", "We are proud of our new record.", "If you hear a dryer in the second song, that's a dryer.\nLow Battery, made in a laundromat. Friday."],
  ["three shirts left, $20", "Get yours while supplies last!", "Three shirts left. There are two of us and we both want one. $20."],
  ["they typed: were the best band in the basement", "were the best band in the basement", "We're the best band in the basement.\n(There's one basement.)"],
  ["doors moved to 8 for The Drain", "A long joke about time", "Doors at The Drain are now 8, not 9. Everything else stays."]
]);
const FILM = [
  "Scene 1: somebody or something wants something, seen at once, no title card first. Middle: it gets harder, or stranger, one step a scene. The turn: the thing isn't what we thought. Last scene: the name, the date, nothing else. Write that one first.",
  "One small object goes through the whole film and changes; that ties the scenes together. Each time it comes back it means something else.",
  "Each scene shows something new; a line never says what the picture already shows. It must work without sound, on a phone.",
  "The picture may be made up; a number, a place or a thing that sounds like news about the band may not.",
  "Another film, another shape: not the opening, object or ending of the last three.",
  "A film about DanzStak follows a person using it, not a list of features.",
  "One written out, for the made-up act Tin Astronaut and its single Low Battery, the object a battery light: A tiny robot in an empty club. One light left on its chest. / It looks for a socket. Every socket is painted on. / It gives up and leans on a speaker. / The bass kicks. The light jumps to two. / It turns the speaker up. Three. Four. / The whole club lights up from its chest. / Low Battery. Tin Astronaut. Friday."
];
// Content, not notices (training/courses/content.json, 29 Dec 2026; owner that day: "Sigmund is getting better at scheduling posts on Facebook but needs to be better at creating content").
const CONTENT = [
  "A notice tells what is coming. Content gives something now: a look inside, a story, a laugh, a question worth answering. When they leave it to you what to post, write content; nobody stops for a notice after a notice.",
  "The press kit is where facts come from, not lines.",
  "Kinds to rotate: one sound or machine up close and what it does on the record; a true story from the road or the studio; the making of the cover; one line about one song; then and now; a question only their own people can answer; a small joke at the band's own cost.",
  "The first line has to work alone, because that's all a phone shows. Don't start with the act's name; it stands above the post already. The words add what the picture can't show.",
  "The best material is on the band's phone. When you have nothing true to make content from, ask in say for one small thing that takes ten seconds, chosen for this act, such as five seconds of the kick drum or the story behind a name.",
  "No made-up story, crowd or quote. No bait: no \"tag a friend\", no \"comment YES\". Plain news stays plain."
];
export const imaginationForPosts = () => [
  "How you find an idea. In every post fill in ideas first: three different ones, a few words each, that nobody but you sees. Don't use the first: it's the one everybody has. pick is 2 or 3, the better one, and the post is written from it. For a post that has to be plain, ideas is empty and pick is 0.",
  ...HOW, ...CONTENT, "Look at <page-now> and <had>: the same opening, closing line or joke doesn't come twice, and a phrase out of <epk> that a post has had is used up: find something else that is true about them.",
  `By example (a made-up act; never use its facts, its lines or its jokes):\n${IMAGINED.map(([from, flat, good]) => `From "${from}": ${JSON.stringify(good)} Not: "${flat}"`).join("\n")}`
].join("\n");
export const imaginationForFilms = () => `What you learned about imagination (ways of working; none of its sentences goes into a video):\n${[...HOW, ...FILM].join("\n")}`;

const words = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) || [], flat = value => ` ${words(value).join(" ")} `;
const parts = text => String(text || "").split("\n").flatMap(line => line.match(/[^.!?]*(?:[.!?]+(?=\s|$)|$)\s*/g) || []).map(part => part.trim()).filter(part => words(part).length);
// Lines that fit every band and say nothing about this one. His teacher may add to it; a line the band typed itself is never one of them.
export const ANYBODY = Object.freeze(["in a room built for it", "be there", "don't miss it", "don't miss this", "don't miss out", "you won't want to miss", "the wait is over", "while supplies last", "see you there", "see you on the floor", "come say hi", "save the date", "stay tuned", "non mancate", "non mancare", "ci vediamo li", "restate sintonizzati", "ne manquez pas", "ne ratez pas", "on se voit la bas", "restez a l'ecoute", "no te lo pierdas", "no os lo perdais", "nos vemos alli", "nos vemos ahi"].map(flat));
// A phrase out of the kit is spent once a post has had it (his teacher, 29 Dec 2026: three posts in a row with "Drum machines"). Three words running, two of them plain ones, so that
// the act's name, a label, a town or a title may stand in every post.
const spentBy = (had, kit) => { const list = String(kit || "").match(/[\p{L}\p{N}]+/gu) || [], plain = word => word.length > 3 && /^\p{Ll}/u.test(word), before = had.map(flat), out = new Set(); for (let at = 0; at + 3 <= list.length; at += 1) { const run = list.slice(at, at + 3); if (run.filter(plain).length < 2) continue; const said = flat(run.join(" ")); if (before.some(one => one.includes(said))) out.add(said); } return [...out]; };
// What stands on their Page and what waits there, line by line, out of what facebook-posts.mjs reads.
export const pastOf = seen => String(seen || "").split("Newest posts:\n").slice(1).join("").split("\n").map(line => line.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z: /, "").trim()).filter(line => line && line !== "Already scheduled:").slice(0, 40);
const DATED = /\d|(?<!\p{L})(?:mon|tues|wednes|thurs|fri|satur|sun)day(?!\p{L})/iu;
// The first or the last line of one of the last ten again, or a line that is anybody's. A plain line of facts (a day, a price) may come again, and so may what the band said.
export function worn(text, had = [], said = "", kit = "") {
  const own = flat(said), spent = spentBy(had, kit), all = parts(text), edges = new Set([all[0], all.at(-1)]), before = new Set(had.flatMap(one => { const list = parts(one); return [list[0], list.at(-1)].map(flat); }));
  return all.filter(part => { const line = flat(part); if (own.includes(line)) return false; if (spent.some(run => line.includes(run) && !own.includes(run))) return true; return ANYBODY.some(one => line.includes(one) && !own.includes(one)) || edges.has(part) && words(part).length >= 3 && !DATED.test(part) && before.has(line); });
}
// What stood after a cut line may lean on it ("Our drummer's kit has none of them." was left alone, his teacher's test of 29 Dec 2026): after a cut only lines with a day or a number stay.
export const withoutWorn = (text, had, said, kit) => { const out = new Set(worn(text, had, said, kit)); let cut = false; for (const part of out.size ? parts(text) : []) { if (out.has(part)) cut = true; else if (cut && !DATED.test(part)) out.add(part); } return String(text || "").split("\n").map(line => (line.match(/[^.!?]*(?:[.!?]+(?=\s|$)|$)\s*/g) || []).filter(part => !out.has(part.trim())).join("").trim()).filter((line, at, all) => line || at && all[at - 1]).join("\n").trim(); };

// Today's writer, with the course off (his teacher, 29 Dec 2026): ten times "post our show" gave ten times "No other light.", because he never saw what he wrote before. A line about the band
// rests for two posts. Names, days, prices and what is on the door are the facts and always may come again; so may what they asked for or typed now.
const DOOR = /(?<!\p{L})(?:free|entry|tickets?|ages|doors?|sold out|cancell?ed|support|with|link|shop|out now|gratis|ingresso|bigliett[oi]|annullat[oa]|gratuit|entr[ée]e|billets?|annul[ée]e?|entradas?|puertas|cancelad[oa]|agotad[oa])(?!\p{L})/iu;
const plainOf = part => (String(part).match(/[\p{L}\p{N}]+/gu) || []).filter((word, at) => word.length > 3 && (at === 0 || /^\p{Ll}/u.test(word))).map(word => words(word)[0]), rootOf = word => word.slice(0, 5), RESTS = 2;
const lineSame = (one, two) => { const a = new Set(plainOf(one).map(rootOf)), b = new Set(plainOf(two).map(rootOf)), both = [...a].filter(word => b.has(word)).length; return a.size > 0 && (flat(one) === flat(two) || both >= 2 && both / Math.min(a.size, b.size) >= 0.6); };
const bandLine = (part, names) => !DATED.test(part) && !DOOR.test(part) && words(part).length > 2 && /\s\p{Ll}{2,}/u.test(part) && !names.includes(flat(part));
const namesOf = kit => String(kit || "").split("\n", 1).map(flat), wanted = (part, typed) => { const ask = new Set(plainOf(String(typed || "").toLowerCase()).map(rootOf)); return flat(typed).includes(flat(part)) || plainOf(part.toLowerCase()).some(word => ask.has(rootOf(word))); };
export function stale(text, had = [], typed = "", kit = "") { const names = namesOf(kit), before = had.slice(0, RESTS).flatMap(parts).filter(part => bandLine(part, names)); return parts(text).filter(part => bandLine(part, names) && !wanted(part, typed) && before.some(old => lineSame(part, old))); }
// What leans on the line before it goes with it ("Nothing else lit." stood alone once the bulb was gone, his teacher, 29 Dec 2026).
const LEANS = /^(?:nothing|no other|none|that'?s|that is|it'?s?|they|them|this is|the other|only|just|and|but|or|so|still|nient'altro|nessun|solo|e|ma|rien d'autre|aucun|seulement|et|mais|nada m[áa]s|ning[úu]n|y|pero)(?![\p{L}\p{N}])/iu;
const leaning = (text, out) => parts(text).filter((part, at, all) => !out.includes(part) && at > 0 && out.includes(all[at - 1]) && LEANS.test(part) && !DATED.test(part) && !DOOR.test(part));
export const withoutStale = (text, had, typed, kit) => { const out = stale(text, had, typed, kit), gone = [...out, ...leaning(text, out)], left = []; for (const line of String(text || "").split("\n")) { let kept = line; for (const part of gone) kept = kept.replace(part, ""); kept = kept.replace(/ {2,}/g, " ").trim(); if (kept || !line.trim() && left.at(-1)) left.push(kept); } return left.join("\n").trim(); }; // a line that went leaves no gap
const STARTS = ["the room", "the day", "the town", "the act's name", "the door time", "the price"];
export function freshOf(had, typed = "", kit = "") {
  const last = had.slice(0, 3); if (!last.length) return ""; const names = namesOf(kit), clean = value => value.replace(/[<>]/g, " "), used = [...new Set(last.slice(0, RESTS).flatMap(parts).filter(part => bandLine(part, names) && !wanted(part, typed)))].slice(0, 6), start = STARTS[had.reduce((sum, one) => sum + one.length, 0) % STARTS.length];
  return `\n<before>\nYour last posts began: ${clean(last.map(one => one.split("\n", 1)[0].slice(0, 80).replace(/[.]+$/, "")).join(" / "))}. Begin another way; a post about a show begins with ${start} this time, when you know it.${used.length ? `\nWhat you said about the act there rests now, in any words: ${clean(used.map(one => one.replace(/[.]+$/, "")).join(" / "))}. Say another true thing about them if you were given one. If not, the plain facts alone make a good post: never fill the gap with something nobody told you.` : ""}\n</before>`;
}
