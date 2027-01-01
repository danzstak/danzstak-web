// Spec 109 step 2: one song from BMI's capitals, its 30-letter cut and the distributor's spelling. Unsure pairs are asked, never merged on a guess.
const assert = require("assert"), fs = require("fs");
global.window = {}; const C = require("./assets/catalog-import.js");
const L = C.loose;
assert.equal(L("BABY DONT STOP", "Baby Don't Stop"), "same", "capitals and apostrophes");
assert.equal(L("Status Quo", "The Status Quo"), "maybe", "a leading The");
assert.equal(L("Fall Into Night Night Dark Ra", "Fall Into Night (Night Dark Radio Edit)"), "maybe", "BMI cuts titles at 30 letters");
assert.equal(L("Crisis", "Crisis (Night Remix)"), "", "a remix is its own song");
assert.equal(L("Data Revolution", "Data Revolution (Club Mix)"), "", "a short title is not a cut one");
assert.equal(L("Techno", "Techno Tide"), "");
assert.equal(L("", "Anything"), "");
const writer = { first: "Ana", last: "Rossi", ipi: "", role: "CA", share: 100 };
const work = (title, writers = [writer]) => ({ title, original: title, work: "", iswc: "", artist: "", publisher: null, writers });
const songs = [{ title: "The Status Quo", artist: "", release: "", year: "", isrc: "", iswc: "", writers: [] }];
let result = C.plan([work("Status Quo"), work("Night Drive")], { songs, mine: ["ANAROSSI"] });
assert.deepEqual(result.maybe.map(pair => [pair.title, pair.song]), [["Status Quo", "The Status Quo"]], "the pair is asked");
assert.deepEqual(result.added, ["Night Drive"], "an unsure title is held, not added");
const key = result.maybe[0].key;
result = C.plan([work("Status Quo")], { songs, mine: ["ANAROSSI"], pairs: { [key]: "same" } });
assert.deepEqual([result.filled, result.added, result.maybe.length], [["Status Quo"], [], 0], "Same song fills the writers in, no second copy");
result = C.plan([work("Status Quo")], { songs, mine: ["ANAROSSI"], pairs: { [key]: "apart" } });
assert.deepEqual([result.added, result.maybe.length], [["Status Quo"], 0], "Different songs adds it");
// Two files at once: the cut title from one meets the full title from the other.
result = C.plan([work("Fall Into Night (Night Dark Radio Edit)"), work("FALL INTO NIGHT NIGHT DARK RA")], { songs: [], mine: ["ANAROSSI"] });
assert.deepEqual([result.added.length, result.maybe.length], [1, 1], "within one upload too");
// One writer printed two ways: with and without the middle name. One song, and the IPI from the society's file kept.
assert.ok(C.sameWriter({ first: "Ana Maria", last: "Rossi" }, { first: "Ana", last: "Rossi" }), "a middle name more");
assert.ok(!C.sameWriter({ first: "Ana", last: "Rossi" }, { first: "Bea", last: "Rossi" }), "another first name");
assert.ok(!C.sameWriter({ first: "Ana", last: "Rossi" }, { first: "Ana", last: "Russo" }), "another last name");
result = C.plan([work("Night Drive", [{ first: "Ana", last: "Rossi", ipi: "", role: "CA", share: 0 }]), work("NIGHT DRIVE", [{ first: "Ana Maria", last: "Rossi", ipi: "00000000000", role: "CA", share: 100 }])], { songs: [], mine: [] });
assert.deepEqual([result.added.length, result.already.length, result.twice.length], [1, 1, 0], "one song, not kept twice");
assert.deepEqual([result.songs[0].writers[0].ipi, result.songs[0].writers[0].share], ["00000000000", 100], "the IPI and share fill in");
const page = fs.readFileSync("assets/royalties.js", "utf8");
assert.match(page, /pairs: catalog\.pairs/); assert.match(page, /t\("Same song"\)/); assert.match(page, /t\("Different songs"\)/);
console.log("PASS royalties loose titles: BMI's capitals and 30-letter cut, a leading The; unsure pairs asked, remixes kept apart; one writer printed two ways is one writer");
