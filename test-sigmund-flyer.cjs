"use strict";
// Flyers from Sigmund (docs/tasks/79-sigmund-flyers.md; owner 26 Dec 2026: "sigmund should be able to make flyers 3 to choose from").
const assert = require("node:assert/strict"), fs = require("node:fs"), F = require("./assets/flyer.js"), read = file => fs.readFileSync(file, "utf8");
const now = new Date(2026, 11, 26, 18), ask = words => { const { date, venue } = F.readAsk(words, now); return [date, venue]; };

// The day and the venue come from the words only when they are there.
for (const [words, date, venue] of [
  ["can you draw a flyer for tponights gig", "2026-12-26", ""], ["Make a flyer for my show at The Whiskey on 10 Jan", "2027-01-10", "The Whiskey"], ["make me a flyer for tomorrow", "2026-12-27", ""],
  ["fammi un volantino per stasera al Circolo Magnolia", "2026-12-26", "Circolo Magnolia"], ["un flyer pour le 3 février au Supersonic", "2027-02-03", "Supersonic"], ["un flyer para el 5 de marzo en la Sala Apolo", "2027-03-05", "la Sala Apolo"],
  ["flyer for January 9th, 2028 at Gilman", "2028-01-09", "Gilman"], ["make a flyer", "", ""], ["a flyer for the 31 Feb gig", "", ""], ["a flyer for my gig at 8pm", "", ""], ["a flyer for 14 bands", "", ""]
]) assert.deepEqual(ask(words), [date, venue], words);
const more = F.readAsk("flyer for tonight at The Pit, doors 8pm, $10, 21+", now); assert.deepEqual([more.venue, more.doors, more.price, more.age], ["The Pit", "8pm", "$10", "21+"]);

// The right show, or none: a day or venue that was typed is never swapped for another show.
const shows = [{ key: "a", date: "2026-12-20", venue: "Old", state: "Confirmed" }, { key: "b", date: "2026-12-26", venue: "The Pit", state: "Offer" }, { key: "c", date: "2027-01-10", venue: "Whiskey", state: "Confirmed" }], pick = (asked, list = shows) => F.pickShow(list, { date: "", venue: "", ...asked }, "2026-12-26")?.key;
assert.equal(pick({}), "b", "tonight first"); assert.equal(pick({}, [shows[0], shows[2]]), "c", "then the next confirmed one"); assert.equal(pick({ date: "2027-01-10" }), "c"); assert.equal(pick({ venue: "The Whiskey" }), "c"); assert.equal(pick({ date: "2027-01-11" }), undefined); assert.equal(pick({ venue: "Gilman" }), undefined);

// Three different flyers in 24 hours; the same one again is free.
let made = []; for (const key of ["a", "b", "c"]) made = F.allowed(made, key, 1000); assert.equal(F.allowed(made, "d", 2000), null); assert.equal(F.allowed(made, "b", 2000).length, 3); assert.equal(F.allowed(made, "d", 86401001).length, 1);

// Black on every colour, and on paper, reads at 4.5:1 or better.
const light = hex => { const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
for (const colour of [...Object.values(F.COLOURS), F.PAPER]) assert.ok((light(colour) + 0.05) / (light(F.INK) + 0.05) >= 4.5, colour);

// Long words shrink until they fit: nothing runs off the flyer, in any layout or size.
assert.equal(F.LAYOUTS.length, 3);
const long = { act: "Götterdämmerungsorchester and the Extraordinarily Long Name of Sacramento", others: "with one band, another band, a third band, a fourth band and a fifth one with a very long name", date: "Wednesday 30 September", weekday: "Wednesday", day: "30", month: "September", venue: "The Extraordinary Ballroom of the Old Harbour Warehouse", address: "12345 Very Long Street Name Boulevard, San Francisco, California 94110", details: "Doors 8:00 PM · $10 in advance, $15 at the door · 21+", link: "Tickets: danzstak.com/event.html?id=33333333-3333-4333-8333-333333333333" };
for (const [w, h] of [[1080, 1080], [1080, 1920], [1080, 1350], [2551, 3579]]) for (const layout of F.LAYOUTS) for (const facts of [long, { ...long, others: "", address: "", details: "", link: "" }]) {
  const margin = w * 0.05, drawn = []; let font = 10, align = "left"; const ctx = new Proxy({ measureText: text => ({ width: text.length * font * 0.62 }), fillText: (text, x, y) => drawn.push([text, x, y, font, align]), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (own, key) => own[key] ?? (() => {}), set: (own, key, value) => { if (key === "font") font = Number(value.match(/([\d.]+)px/)[1]); else if (key === "textAlign") align = value; return true; } });
  layout(ctx, w, h, margin, facts, { photo: null, logo: null, colour: "#ffd23f", focus: 0.5 }); const words = drawn.filter(([text]) => !/ {3}/.test(text)); assert.ok(words.length >= 4);
  for (const [text, x, y, size, side] of words) { const width = text.length * size * 0.62, left = side === "center" ? x - width / 2 : x; assert.ok(left >= margin - 1 && left + width <= w - margin + 1 && y - size >= 0 && y <= h - margin * 0.9, `${layout.name} ${w}x${h}: "${text}" at ${Math.round(x)},${Math.round(y)}`); }
}

// Typed to Sigmund: asking for one, never a question about flyers.
const code = read("assets/sigmund.js"), one = name => code.match(new RegExp(`const ${name} = .*`))[0], asks = new Function(`${one("plainAsk")}\n${one("FLYER")}\n${one("asksForFlyer")}\nreturn asksForFlyer;`)();
for (const yes of ["can you draw a flyer for tponights gig", "Make a flyer for my show at The Whiskey on 10 Jan", "make me a flyer", "flyer for tonight", "I need a flier for my gig", "sigmund make a gig poster", "Fammi un volantino per stasera", "Puoi farmi una locandina?", "fais-moi un flyer", "Peux-tu créer une affiche pour mon concert ?", "hazme un cartel", "¿Puedes hacer un flyer para mi concierto?", "we want a flyer", "design 3 flyers for my show"]) assert.ok(asks(yes), yes);
for (const no of ["how do I add a flyer to my event", "where can I print flyers cheaply", "should I put my fee on a flyer?", "what goes on a good flyer", "post a gig", "make me an EPK", "do flyers work", "write words for my poster campaign budget"]) assert.ok(!asks(no), no);

// Every word in four languages, safe on the page, and wired in.
const page = read("assets/flyer.js"), body = page.replace(/WORDS = \{.*\};/, ""); for (const lang of ["it", "fr", "es"]) assert.deepEqual(Object.keys(F.WORDS[lang]), Object.keys(F.WORDS.it));
for (const [, text] of body.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)) assert.ok(F.WORDS.it[text], text); for (const text of Object.keys(F.WORDS.it)) assert.ok(body.includes(`"${text}"`), `not used: ${text}`);
assert.doesNotMatch(body, /innerHTML|\.fee\b|show\.contact|show\.notes/); assert.equal((code.match(/flyerOn: "/g) || []).length, 4);
for (const file of ["/flyer.html", "/assets/flyer.js", "/assets/flyer.css"]) assert.ok(read("service-worker.js").includes(`"${file}"`)); assert.match(read("infrastructure/auth-api/index.mjs"), /path === "\/flyer\.html"/); assert.match(read("infrastructure/auth-api/sigmund.mjs"), /never say DanzStak has no flyer maker/); assert.match(read("assets/events-page.js"), /danzstak_flyer_event/);
// Part of the paid Sigmund (owner 26 Dec 2026: "in the monthly plan"): only who the server says, on the page and in his panel (who that is: test-sigmund-docs.cjs).
assert.match(code, /state\?\.flyers === true && asksForFlyer/); assert.match(body, /plan\.data\.flyers !== true\) \{ closed\(\); return; \}/); for (const text of Object.keys(F.WORDS.it)) assert.ok(!/\bfree\b/i.test(text) || text === "Join DanzStak free", text);
console.log("PASS flyers: read from the words, the right show, three layouts that hold their words, 3 a day, four languages");
