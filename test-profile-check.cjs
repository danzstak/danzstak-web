"use strict";
// Clean up my profile (owner 23 Dec 2026: "It should scan my profile and suggest things like double posts"): what counts as a double,
// what may be offered for everyone, who is waiting for an answer, what is typed to ask for it, and that he never acts by himself.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const source = fs.readFileSync("assets/profile-check.js", "utf8"), win = { addEventListener() {} };
vm.runInNewContext(source, { window: win, document: { documentElement: { lang: "en" } }, location: { pathname: "/feed.html", search: "" }, Intl, Date, URL, console });
const C = win.danzstakProfileCheck, now = Date.parse("2026-12-23T20:00:00Z"), ago = days => new Date(now - days * 86400000).toISOString();
let n = 0; const post = (content, days, extra = {}) => ({ postId: `p${n += 1}`, isOwner: true, audience: "public", content, createdAt: ago(days), ...extra }), ids = list => list.map(item => item.postId);

const a = post("New 12-inch is out now!", 3), b = post("new 12 inch is OUT now", 2);
assert.deepEqual(JSON.parse(JSON.stringify(C.doubles([b, a, post("Something else entirely", 1)]).map(ids))), [[a.postId, b.postId]], "the same words, whatever the case and dots");
const none = (label, ...posts) => assert.equal(C.doubles(posts).length, 0, label);
none("every month isn't a double", post("Tonight at the club, come down", 40), post("Tonight at the club, come down", 2));
none("captions the app wrote", post("Shared media", 2, { mediaType: "image" }), post("Shared media", 1, { mediaType: "image" }));
none("a photo and a video", post("Live at the Chapel", 2, { mediaType: "image" }), post("Live at the Chapel", 1, { mediaType: "video" }));
none("photos of another shape", post("Live at the Chapel", 2, { mediaType: "image", mediaRatio: 1.5 }), post("Live at the Chapel", 1, { mediaType: "image", mediaRatio: 0.8 }));
none("a Tribe and the profile", post("Live at the Chapel", 2, { groupId: "g" }), post("Live at the Chapel", 1));
none("someone else's", post("Live at the Chapel", 2, { isOwner: false }), post("Live at the Chapel", 1));
none("different links", post("Listen here https://x.example/one", 2), post("Listen here https://x.example/two", 1));
assert.equal(C.doubles([post("Three of the same thing", 5), post("Three of the same thing", 4), post("Three of the same thing", 3)])[0].length, 3);

// A Facebook download brings one share in twice, with the member's words and as "Shared source" (owner's own posts, 24 Dec 2026).
const share = (words, days, link = "https://x.example/p/one?fbclid=a", extra = {}) => post(`${words}\n\nShared source: ${link}`, days, { importSource: "facebook", ...extra });
const own1 = share("Check it out", 2), own2 = share("Shared source", 2, "https://www.x.example/p/one"), own3 = share("Shared source", 2, "https://x.example/p/one");
assert.equal(C.doubles([own1, own3]).length, 1, "the same share, twice"); assert.equal(C.best([own3, own1]).postId, own1.postId, "the member's own words stay"); assert.equal(C.best([own3, own1], item => item === own3 ? 2 : 0).postId, own3.postId, "likes first");
none("the same link another day", share("Tonight's mix", 6), share("One more time for this one", 2)); none("two links at once", share("Shared source", 2), share("Shared source", 2, "https://x.example/p/two"));
assert.deepEqual([...ids(C.bare([post("Happy birthday bud", 3, { importSource: "facebook" }), post("Happy birthday bud", 3), own2, post("A photo", 1, { importSource: "facebook", mediaType: "image", mediaUrl: "x" }), post("Hers", 1, { importSource: "facebook", isOwner: false }), post("In the Tribe", 1, { importSource: "facebook", groupId: "g" })]))].length, 1, "only words brought over: never what was written here, a photo, a link, or someone else's");

const offered = (content, extra = {}) => C.couldBePublic([post(content, 5, { audience: "friends", ...extra })], now).length === 1;
for (const text of ["Playing Saturday night, doors at 10", "New EP is out now", "Il nostro concerto è sabato", "Nouveau vinyle en boutique", "Concierto en Madrid"]) assert.equal(offered(text), true, text);
for (const text of ["Lunch with friends", "My daughter at her first concert", "Birthday party with the band", "Our show is on, call me on +1 415 555 0172", "Gig tonight, write me@band.example", "Il compleanno di Ana, poi concerto", "In the hospital, no gig tonight"]) assert.equal(offered(text), false, text);
assert.equal(offered("New EP is out now", { audience: "private" }), true); assert.equal(offered("New EP is out now", { audience: "public" }), false); assert.equal(offered("New EP is out now", { groupId: "g" }), false); assert.equal(offered("New EP is out now", { isOwner: false }), false);

const said = (days, extra = {}) => ({ content: "When does it drop?", createdAt: ago(days), isOwner: false, myReaction: "", ...extra });
assert.equal(C.waiting([said(3), said(2)], now).length, 2); assert.equal(C.waiting([said(3), said(2, { isOwner: true }), said(1)], now).length, 1, "only what came after the member's last answer");
assert.equal(C.waiting([said(3, { myReaction: "Like" })], now).length, 0); assert.equal(C.waiting([said(90)], now).length, 0); assert.equal(C.waiting([], now).length, 0);

const shows = [{ date: "2026-12-01", venue: "Old Room" }, { date: "2027-01-09", venue: "The Chapel", city: "San Francisco" }, { date: "2027-06-01", venue: "Far Away" }];
assert.equal(C.nextShow(shows, [], now).venue, "The Chapel"); assert.equal(C.nextShow(shows, [post("See you at the chapel!", 3)], now), null, "already posted about"); assert.equal(C.nextShow(undefined, [], now), null);
assert.equal(C.quietFor([post("x", 20)], now), 20); assert.equal(C.quietFor([], now), -1);

// Every line in Italian, French and Spanish.
const blocks = new Function(`${source.slice(source.indexOf("  const EN = {"), source.indexOf("  const lang = "))}\nreturn { EN, WORDS };`)();
for (const code of ["it", "fr", "es"]) { assert.deepEqual(Object.keys(blocks.WORDS[code]), Object.keys(blocks.EN), code); assert.deepEqual(Object.keys(blocks.WORDS[code].parts), Object.keys(blocks.EN.parts), code); for (const [key, value] of Object.entries(blocks.EN)) for (const slot of String(value).match(/\{\w+\}/g) || []) assert.ok(blocks.WORDS[code][key].includes(slot), `${code} ${key} ${slot}`); }
// Free, and nothing by itself: no AI route, and each change sits inside a button's own tap.
assert.doesNotMatch(source, /sigmund\/chat|profile\/ai/); assert.equal(source.split('method: "DELETE"').length, 2); assert.equal(source.split('method: "PATCH"').length, 2); assert.doesNotMatch(source, /method: "POST"|innerHTML/);

// Typed in Ask Sigmund.
const panel = fs.readFileSync("assets/sigmund.js", "utf8"), norm = /const plainAsk = [^\n]+/.exec(panel)[0], code = panel.slice(panel.indexOf("  const LEAD = "), panel.indexOf("  // This panel's own Back step has to finish before his working"));
const asks = new Function("history", `${norm}\n${code}\nreturn asksToCheckProfile;`)([]);
for (const text of ["Can you fix my profile", "clean up my profile", "Clean up a profile", "scan my profile", "find my double posts", "delete the duplicate posts", "make my profile better", "Ripulisci il mio profilo", "Nettoie mon profil", "Limpia mi perfil"]) assert.equal(asks(text), true, text);
for (const text of ["fix my bio", "rewrite my profile", "fix my epk", "how do I clean up my profile?", "delete my profile", "change my profile picture", "clean up my shop", "make my profile", "check my profile settings"]) assert.equal(asks(text), false, text);

// The daily limit is said once, in a colour that reads on his dark panel, and the button waits.
const ai = fs.readFileSync("assets/profile-ai.js", "utf8"); assert.match(ai, /go\.disabled = !\(state\.draftsLeftToday > 0\)/); assert.match(ai, /res\.status === 429 && go\.disabled \? ""/); assert.match(fs.readFileSync("assets/sigmund-driver.css", "utf8"), /\.sigmund-sheet \.epk-ai-status\{color:var\(--sig-ink\)\}/);
console.log("Clean up my profile: real doubles only, never private life, free, and every change is the member's own tap.");
