"use strict";
// Catalog upload (owner 29 Dec 2026: "I should be able to upload my catalog", "CVS or off is what I can download from bmi", "Pdf",
// "I am multiple artists on bmi", "It should make all the artists I am and separate the works. In BMI it's one big list",
// "creat them in royalties only", "that is my main artist"). One society list becomes the member's artists, each with its songs.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8").replace(/\r\n/g, "\n");
const C = require("./assets/catalog-import.js"), P = require("./assets/pdf-text.js"), R = require("./assets/royalties-core.js"), fflate = require("./assets/vendor/fflate-0.8.3.js");
(async () => {
  const { cleanSheet } = await import("./infrastructure/auth-api/royalty-sheet.mjs");

  // CSV: a BOM, \r\n, quoted commas and quotes, semicolons.
  assert.deepEqual(C.csv('\uFEFFTitle,Writer\r\n"Night, Again","SMITH ""JJ"" JOHN"\r\n\r\n'), [["Title", "Writer"], ["Night, Again", 'SMITH "JJ" JOHN']]);
  assert.deepEqual(C.csv("Title;Share %\nA;50,5\n"), [["Title", "Share %"], ["A", "50,5"]]);
  // Headings, read loosely.
  assert.deepEqual(["Title", "Work Title", "BMI Work #", "ISWC", "Participant Name", "Writer/Composer", "Role", "IPI/CAE #", "Share %", "Performer", "Recording Artist", "Writer Last Name", "Publisher"].map(C.fieldOf),
    ["title", "title", "work", "iswc", "name", "name", "role", "ipi", "share", "artist", "artist", "last", ""]);
  // Names: BMI's LAST FIRST, "Last, First", "First Last"; roles; a publisher is never a writer.
  assert.deepEqual(C.nameOf("ROSSI ANA MARIA"), { first: "Ana Maria", last: "Rossi", printed: "Rossi Ana Maria" }); assert.deepEqual(C.nameOf("Lee, Bo"), { first: "Bo", last: "Lee", printed: "Bo Lee" }); assert.deepEqual(C.nameOf("Bo Lee"), { first: "Bo", last: "Lee", printed: "Bo Lee" });
  assert.deepEqual(C.nameOf("MCCOY DJ (CAE 123)"), { first: "Dj", last: "McCoy", printed: "McCoy Dj" }); assert.deepEqual(C.namesIn("SMITH JOHN / DOE JANE"), ["SMITH JOHN", "DOE JANE"]); assert.deepEqual(C.namesIn("Smith, John"), ["Smith, John"]); assert.deepEqual(C.namesIn("SMITH JOHN, DOE JANE"), ["SMITH JOHN", "DOE JANE"]);
  assert.deepEqual(["CA", "Writer", "C", "Composer", "A", "Lyricist", "E", "Publisher", "AM", "PA"].map(C.roleOf), ["CA", "CA", "C", "C", "A", "A", "", "", "", ""]);

  // One big BMI list: a row a writer, the title only on the first row; publishers, pseudonyms with their own IPI, co-writers.
  const bmi = [
    "Title,BMI Work #,ISWC,Participant Name,Role,IPI/CAE #,Share %",
    "NIGHT DRIVE,1001,T-034.524.680-1,EROTICON,CA,00123456789,50.00%", ",,,LEE BO,C,00999999999,50.00%", ",,,DOCK SONGS LLC,E,00555555555,100.00%",
    "\"SLOW, SLOWER\",1002,,EROTICON,CA,00123456789,100%",
    "MOON TIDE,1003,,DJ PALMA,CA,00222222222,", ",,,KAY ZED,A,,",
    "HARBOUR,1004,,DJ PALMA,CA,00222222222,60", ",,,EROTICON,CA,00123456789,40",
    "HARBOUR,1005,,KAY ZED,CA,,100",
    "BAD NUMBERS,1006,T-1,EROTICON,CA,123-45-6789,100"
  ].join("\r\n");
  const works = C.worksIn(C.csv(bmi));
  assert.deepEqual(works.map(work => work.title), ["Night Drive", "Slow, Slower", "Moon Tide", "Harbour", "Harbour", "Bad Numbers"], "titles in capitals are shown in title case");
  assert.deepEqual(works[0], { title: "Night Drive", original: "NIGHT DRIVE", work: "1001", iswc: "T0345246801", artist: "", publisher: { name: "Dock Songs LLC", ipi: "00555555555" }, writers: [{ first: "", last: "Eroticon", ipi: "00123456789", role: "CA", share: 50, printed: "Eroticon" }, { first: "Bo", last: "Lee", ipi: "00999999999", role: "C", share: 50, printed: "Lee Bo" }] }, "the publisher row is left out");
  assert.deepEqual(works[2].writers.map(writer => writer.share), [0, 0], "missing shares stay empty, never 50/50");
  assert.deepEqual([works[5].iswc, works[5].writers[0].ipi], ["", ""], "a number that can't be right is left empty (and a Social Security pattern is never an IPI)");

  // Which names are his: his IPI ticks Eroticon; with no IPI known, the fewest names that cover every work.
  const me = { first: "Sam", last: "Example", stage: "", ipi: "00123456789" };
  assert.deepEqual(C.people(works, me).filter(person => person.mine).map(person => person.name), ["Eroticon", "Kay Zed"], "his IPI, then a guess for the works without it");
  assert.equal(C.people(works, me).find(person => person.name === "Lee Bo").mine, false, "a co-writer on a work that already has his name isn't guessed");
  const guess = C.people(works, {}).filter(person => person.mine).map(person => person.key); assert.equal(guess[0], "EROTICON"); assert.ok(works.every(work => work.writers.some(writer => guess.includes(C.keyOf(writer)))), "a guess, for the member to fix: names that between them are on every work");
  assert.ok(["Eroticon", "Dj Palma"].every(name => C.people(works, { stage: "Eroticon, DJ Palma" }).find(person => person.name === name).mine), "his artist names tick their writer names");

  // His artists, the main one first. A song with two of his names goes under the first, once, and is said. One with none of his names goes to the main artist.
  const mine = ["EROTICON", "PALMADJ"], main = "Eroticon", under = C.artists(works, mine, { main });
  assert.deepEqual(under.map(item => item.artist), ["Eroticon", "Eroticon", "Dj Palma", "Dj Palma", "Eroticon", "Eroticon"]); assert.deepEqual(under[3].also, ["Eroticon"]);
  assert.deepEqual(C.groups(under.map(item => item.artist), main).map(group => [group.name, group.items.length]), [["Eroticon", 4], ["Dj Palma", 2]]);
  assert.deepEqual(C.groups(["B", "A", "A", ""], "B").map(group => group.name), ["B", "A", ""], "the main artist leads even with fewer songs; no name goes last");
  // Rename: two spellings become one act.
  assert.deepEqual(C.groups(C.artists(works, mine, { main, rename: { DJPALMA: "Eroticon" } }).map(item => item.artist), main).map(group => [group.name, group.items.length]), [["Eroticon", 6]]);
  // A file with its own artist column keeps each song's artist.
  const withArtist = C.worksIn(C.csv("Work Title,Writer,Performer\nA,EROTICON,Night Shift\nB,EROTICON,Eroticon\nC,EROTICON,\n"));
  assert.deepEqual(C.artists(withArtist, ["EROTICON"], { main }).map(item => item.artist), ["Night Shift", "Eroticon", "Eroticon"]);

  // The plan: me ticked on his names, same title + other writers kept apart and said, a writerless song filled in, the same work twice once.
  const old = [{ title: "Night Drive", artist: "", release: "", year: "", isrc: "", iswc: "", writers: [{ first: "", last: "Eroticon", ipi: "", role: "CA", share: 50, me: true }, { first: "Bo", last: "Lee", ipi: "", role: "C", share: 50, me: false }] }, { title: "Moon Tide", artist: "", release: "", year: "", isrc: "", iswc: "", writers: [] }];
  const result = C.plan(C.merge([works, works]), { songs: old, mine, main });
  assert.deepEqual([result.already, result.filled, result.twice, result.added], [["Night Drive"], ["Moon Tide"], ["Harbour"], ["Slow, Slower", "Harbour", "Harbour", "Bad Numbers"]]);
  assert.deepEqual(result.songs.find(song => song.title === "Moon Tide")?.writers ?? result.songs[1].writers, [{ first: "Palma", last: "Dj", ipi: "00222222222", role: "CA", share: 0, me: true }, { first: "Zed", last: "Kay", ipi: "", role: "A", share: 0, me: false }]);
  assert.equal(result.songs[1].artist, "Dj Palma"); assert.deepEqual(result.songs.slice(2).map(song => song.artist), ["Eroticon", "Dj Palma", "Eroticon", "Eroticon"]);
  assert.ok(R.problems(result.songs[1]).length, "a song without shares isn't ready until the member checks it");
  // What it saves is what the server keeps.
  const { sheet, error } = cleanSheet({ answers: {}, me: { ...me, stage: C.withActs("", ["Dj Palma", "Eroticon", ""], main) }, songs: result.songs }); assert.equal(error, undefined); assert.equal(sheet.songs.length, 6); assert.equal(sheet.me.stage, "Eroticon, Dj Palma");
  assert.equal(C.mainOf(sheet.me), "Eroticon"); assert.equal(C.withActs("Night Shift, Eroticon", ["Dj Palma"], "Eroticon"), "Eroticon, Night Shift, Dj Palma"); assert.ok(C.withActs("", Array.from({ length: 80 }, (_, i) => `Artist number ${i}`), "").length <= 300);
  // 500 songs at most; a song's 21st writer doesn't come in.
  const many = Array.from({ length: 520 }, (_, i) => ({ title: `Song ${i}`, iswc: "", artist: "", writers: [{ first: "", last: "Eroticon", ipi: "", role: "CA", share: 100 }] }));
  const full = C.plan(many, { songs: [], mine, main }); assert.equal(full.songs.length, 500); assert.equal(full.cut.length, 20); assert.ok(JSON.stringify({ songs: full.songs }).length < 380000);
  const crowd = C.plan([{ title: "Crowd", iswc: "", artist: "", writers: Array.from({ length: 25 }, (_, i) => ({ first: "W", last: `N${i}`, ipi: "", role: "CA", share: 4 })) }], { mine: [] }); assert.equal(crowd.songs[0].writers.length, 20); assert.deepEqual(crowd.trimmed, ["Crowd"]);
  assert.equal(cleanSheet({ songs: crowd.songs }).error, undefined);

  // Several files, one list: read() with each kind of file.
  const file = (name, text) => ({ name, arrayBuffer: async () => (typeof text === "string" ? new TextEncoder().encode(text) : text).buffer });
  assert.equal((await C.read(file("cat.csv", bmi), {})).works.length, 6);
  assert.equal((await C.read(file("x.csv", "nothing,here\n1,2"), {})).problem, "empty"); assert.equal((await C.read(file("old.xls", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])), {})).problem, "old-excel");

  // PDF rows: pieces of text placed on the page line up under the heading's columns, page footers left out, the heading on page 2 once.
  const at = (str, x, y) => ({ str, x, y, h: 9, w: str.length * 4.5 });
  const page1 = [at("Title", 20, 700), at("BMI Work #", 150, 700), at("Participant Name", 250, 700), at("Share %", 400, 700), at("NIGHT", 20, 685), at("DRIVE", 47, 685), at("1001", 150, 685), at("EROTICON", 250, 685), at("50%", 400, 685), at("LEE BO", 250, 672), at("50%", 400, 672), at("Page 1 of 2", 20, 40)];
  const page2 = [at("Title", 20, 700), at("BMI Work #", 150, 700), at("Participant Name", 250, 700), at("Share %", 400, 700), at("MOON TIDE", 20, 685), at("1003", 150, 685), at("DJ PALMA", 250, 685)];
  const rows = C.pdfRows([page1, page2]);
  assert.deepEqual(rows, [["Title", "BMI Work #", "Participant Name", "Share %"], ["NIGHT DRIVE", "1001", "EROTICON", "50%"], ["", "", "LEE BO", "50%"], ["MOON TIDE", "1003", "DJ PALMA", ""]]);
  assert.deepEqual(C.worksIn(rows).map(work => [work.title, work.writers.length]), [["Night Drive", 2], ["Moon Tide", 1]]);

  // The PDF reader itself: a plain PDF, and a compressed one whose letters come back through a ToUnicode map.
  const build = (content, { flate = false, cmap = "" } = {}) => {
    const objects = [], add = body => { objects.push(body); return objects.length; }, bin = text => Uint8Array.from(text, c => c.charCodeAt(0) & 255);
    const stream = (dict, data) => { const bytes = flate ? fflate.zlibSync(bin(data)) : bin(data); return [`<< ${dict}${flate ? " /Filter /FlateDecode" : ""} /Length ${bytes.length} >>\nstream\n`, bytes, "\nendstream"]; };
    const toUni = cmap ? add(stream("", cmap)) : 0, font = add([`<< /Type /Font /Subtype /${cmap ? "Type0 /Encoding /Identity-H /ToUnicode " + toUni + " 0 R" : "Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding"} >>`]);
    const body = add(stream("", content)), page = add([`<< /Type /Page /Parent 6 0 R /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${body} 0 R >>`]);
    add(["<< /Type /Catalog /Pages 6 0 R >>"]); add([`<< /Type /Pages /Kids [${page} 0 R] /Count 1 >>`]);
    const parts = ["%PDF-1.4\n"]; objects.forEach((body, i) => parts.push(`${i + 1} 0 obj\n`, ...[].concat(body), "\nendobj\n")); parts.push("trailer\n<< /Root 5 0 R >>\n%%EOF");
    return Buffer.concat(parts.map(part => typeof part === "string" ? Buffer.from(part, "latin1") : Buffer.from(part)));
  };
  const plainPdf = build("BT /F1 10 Tf 1 0 0 1 20 700 Tm (Title) Tj 1 0 0 1 150 700 Tm (Participant Name) Tj 1 0 0 1 20 685 Tm (CAF\\311 \\(LIVE\\)) Tj 1 0 0 1 150 685 Tm [(ERO) -20 (TICON)] TJ ET");
  const plainPages = P.pages(new Uint8Array(plainPdf), fflate); assert.deepEqual(plainPages[0].map(item => item.str), ["Title", "Participant Name", "CAFÉ (LIVE)", "EROTICON"]);
  assert.deepEqual(C.worksIn(C.pdfRows(plainPages)).map(work => [work.title, work.writers[0].last]), [["Café (Live)", "Eroticon"]]);
  const map = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap 1 begincodespacerange <0000> <FFFF> endcodespacerange 2 beginbfchar <0001> <0054> <0002> <0069> endbfchar 1 beginbfrange <0003> <0005> <0074> endbfrange endcmap";
  const packed = build("BT /F1 12 Tf 30 650 Td <00010002000300040005> Tj ET", { flate: true, cmap: map }); assert.deepEqual(P.pages(new Uint8Array(packed), fflate)[0].map(item => item.str), ["Tituv"]);
  assert.throws(() => P.pages(new Uint8Array(Buffer.from("%PDF-1.4\ntrailer << /Encrypt 9 0 R >>")), fflate), /encrypted/);
  assert.deepEqual([...P.cmap("1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfchar <41> <0042> endbfchar").map], [["41", "B"]]);

  // BMI's own catalog export (owner's real file, 29 Dec 2026, checked by counts only): TitleNumber, a P (publisher) row and a W (writer) row a
  // work, IPNameNumber with leading zeros, a padded CurrentAffliation, titles in capitals with every apostrophe turned into a space, and no
  // artist column. The fixture is made up: same columns, invented names and numbers.
  const export_ = read("tests/fixtures/bmi-catalog-synthetic.csv"), table = C.csv(export_);
  assert.deepEqual(table[0].map(C.fieldOf), ["work", "title", "role", "", "name", "share", "ipi", "", "", "", "iswc"], "WtrPubIndicator is the role, IPNameNumber the IPI, TitleNumber the work number");
  assert.deepEqual(["IP Name Number", "CAE/IPI", "Writer/Publisher Indicator", "Title Number", "Wtr Pub"].map(C.fieldOf), ["ipi", "ipi", "role", "work", "role"]);
  const bmiWorks = C.worksIn(table);
  assert.equal(bmiWorks.length, 10, "two rows a work make one work");
  assert.ok(bmiWorks.every(work => work.writers.length === 1 && work.writers[0].last === "Quillon"), "the publisher (P row) is never a writer");
  assert.deepEqual(bmiWorks[0].writers[0], { first: "Arden James", last: "Quillon", ipi: "00987654321", role: "CA", share: 100, printed: "Quillon Arden James" }, "MR dropped, LAST FIRST read, the IPI keeps its zeros, W is music and words");
  assert.deepEqual(["SMITH JOHN MRS", "DOE JANE DR", "ROE RAY JR", "Ms. Ann Lee", "MR"].map(raw => C.display(C.nameOf(raw))), ["John Smith", "Jane Doe", "Ray Roe", "Ann Lee", "Mr"], "honorifics dropped, but never the whole name");
  assert.deepEqual(bmiWorks.map(work => work.title), ["Really It's Like That", "Baby Don't Stop", "Comet's Tail Radio Edit", "We Can't Sleep", "System EXE", "Neon City", "Neon City Zoran Vale Remix", "Neon City Luka Fenrirremix", "I'm On Fire You're Cold", "River's End AI Dream"]);
  assert.equal(bmiWorks[1].original, "BABY DON T STOP", "the title as BMI printed it is kept for matching");
  assert.deepEqual(["IT S", "WON T GO", "THEY LL SEE", "I VE I D", "ISN T AIN T DIDN T DOESN T WASN T COULDN T SHOULDN T WOULDN T", "S CLUB", "Already Mixed"].map(C.tidy), ["It's", "Won't Go", "They'll See", "I've I'd", "Isn't Ain't Didn't Doesn't Wasn't Couldn't Shouldn't Wouldn't", "S Club", "Already Mixed"]);
  assert.deepEqual(C.publisherOf(bmiWorks), { name: "Mapleford Digital Music", ipi: "00111222333" }, "one publisher on every work is offered, not set");
  assert.equal(C.publisherOf([...bmiWorks, { ...bmiWorks[0], publisher: { name: "Other Pub", ipi: "" } }]), null);
  // Him: his IPI ticks his name; with no IPI known, the only writer in the file is ticked. Everything goes under the main artist, Eroticon.
  assert.deepEqual(C.people(bmiWorks, { ipi: "987654321" }).map(person => [person.name, person.count, person.mine]), [["Quillon Arden James", 10, true]], "an IPI matches with or without its zeros");
  assert.deepEqual(C.people(bmiWorks, {}).map(person => person.mine), [true], "one writer in the whole file is him");
  const bmiMine = C.people(bmiWorks, {}).filter(person => person.mine).map(person => person.key), bmiMe = { stage: "Eroticon" };
  const bmiPlan = C.plan(bmiWorks, { mine: bmiMine, main: "Eroticon", me: bmiMe });
  assert.equal(bmiPlan.added.length, 10); assert.ok(bmiPlan.songs.every(song => song.artist === "Eroticon"), "his writer name isn't an act: every work goes under the main artist");
  // Remixes are other people's remixes of his tracks (owner 29 Dec 2026: "Remixes of my tracks"): the remixer's name stays in the title and is never an artist.
  assert.deepEqual(bmiPlan.songs.filter(song => /remix|edit/i.test(song.title)).map(song => [song.title, song.artist]), [["Comet's Tail Radio Edit", "Eroticon"], ["Neon City Zoran Vale Remix", "Eroticon"], ["Neon City Luka Fenrirremix", "Eroticon"]]);
  assert.deepEqual(C.groups(C.artists(bmiWorks, bmiMine, { main: "Eroticon", me: bmiMe }).map(item => item.artist), "Eroticon").map(group => group.name), ["Eroticon"]);
  assert.ok(bmiPlan.songs.every(song => !R.problems(song).length && song.writers[0].me && song.writers[0].role === "CA" && song.writers[0].share === 100), "100% to one writer, music and words: ready");
  assert.equal(cleanSheet({ me: bmiMe, songs: bmiPlan.songs }).error, undefined);
  // He moves works: picked works go to a new artist; the rest stay under the main artist.
  const moved = bmiWorks.map((work, index) => index === 2 || index === 4 ? { ...work, act: "Night Alias" } : work), movedPlan = C.plan(moved, { mine: bmiMine, main: "Eroticon", me: bmiMe });
  assert.deepEqual(C.groups(movedPlan.songs.map(song => song.artist), "Eroticon").map(group => [group.name, group.items.length]), [["Eroticon", 8], ["Night Alias", 2]]);
  assert.equal(C.plan(moved, { mine: bmiMine, main: "Eroticon", me: bmiMe, rename: { NIGHTALIAS: "Nite Alias" } }).songs[2].artist, "Nite Alias", "a moved act can still be renamed");
  // With several of his names ticked, his legal name is the main artist and each other name its own act (honorific dropped).
  const legalWorks = C.worksIn(C.csv("Title,Participant,WtrPubIndicator\nONE,DOE JANE MS,W\nTWO,DJ ZEPHYR,W\nTHREE,DOE JANE,W\n,DJ ZEPHYR,W\n"));
  assert.deepEqual(C.artists(legalWorks, ["JANEDOE", "ZEPHYRDJ"], { main: "Eroticon", me: { first: "Jane", last: "Doe", stage: "Eroticon" } }).map(item => item.artist), ["Eroticon", "Dj Zephyr", "Dj Zephyr"], "a work with his legal name and an act's name goes under the act");
  // The same file twice adds nothing; the work number keeps two works with one title apart; a tidied title still matches the song already there.
  assert.equal(C.merge([bmiWorks, C.worksIn(C.csv(export_))]).length, 10);
  assert.equal(C.merge([[{ ...bmiWorks[0], work: "1" }], [{ ...bmiWorks[0], work: "2" }]]).length, 2);
  assert.deepEqual(C.plan(bmiWorks, { songs: bmiPlan.songs, mine: bmiMine, main: "Eroticon", me: bmiMe }).already.length, 10);
  assert.deepEqual(C.plan(bmiWorks.slice(1, 2), { songs: [{ title: "BABY DON T STOP", artist: "", release: "", year: "", isrc: "", iswc: "", writers: [] }], mine: bmiMine, main: "Eroticon", me: bmiMe }).filled, ["Baby Don't Stop"]);

  // Wired in: loaded before the page, precached; the PDF reader only on demand; nothing sent anywhere new; Your songs split by artist.
  const page = read("assets/royalties.js"), html = read("royalties.html"), worker = read("service-worker.js");
  assert.ok(html.indexOf("assets/catalog-import.js") > 0 && html.indexOf("assets/catalog-import.js") < html.indexOf("assets/royalties.js")); assert.ok(worker.includes('"/assets/catalog-import.js"')); assert.ok(!worker.includes("pdf-text.js"), "the PDF reader isn't precached");
  assert.ok(!html.includes("pdf-text.js")); assert.match(page, /script\.src = "assets\/pdf-text\.js\?v=\d+"/); assert.match(page, /file\.multiple = true/); assert.match(page, /C\.groups\(sheet\.songs\.map\(song => song\.artist \|\| main\), main\)/);
  assert.doesNotMatch(read("assets/catalog-import.js") + read("assets/pdf-text.js"), /fetch\(|XMLHttpRequest|localStorage|innerHTML|eval\(|new Function/); assert.doesNotMatch(page, /\/epk/); assert.match(page, /t\("Move songs to another artist"\)/); assert.match(page, /works\[index\]\.act = name/); assert.match(page, /publisher: chosen\.name/);
  console.log("PASS catalog import: CSV, Excel and PDF read on the device; one big list split into the member's artists, main artist first; nothing guessed");
})().catch(error => { console.error(error); process.exitCode = 1; });
