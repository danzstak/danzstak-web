"use strict";
// Track lists for royalties (owner 2026-12-22): saving, the four statuses, gigs that need a list, the reminder the day after,
// the Excel file, and what the page and the extension may never do.
const assert = require("node:assert/strict"), fs = require("node:fs");
const importer = require("./assets/set-list-import.js"), core = require("./assets/set-list-core.js"), fflate = require("./assets/vendor/fflate-0.8.3.js");
const S = value => ({ S: String(value) }), read = file => fs.readFileSync(file, "utf8");
(async () => {
  const m = await import("./infrastructure/auth-api/set-lists.mjs");
  class GetItemCommand { constructor(i) { this.input = i; } } class PutItemCommand { constructor(i) { this.input = i; } } class DeleteItemCommand { constructor(i) { this.input = i; } } class QueryCommand { constructor(i) { this.input = i; } } class ScanCommand { constructor(i) { this.input = i; } }
  const rows = new Map(), notices = new Map(), at = key => `${key.userId.S}|${key.tourId.S}`;
  const db = { async send(command) {
    const i = command.input, v = i.ExpressionAttributeValues || {};
    if (command instanceof GetItemCommand) return { Item: rows.get(at(i.Key)) };
    if (command instanceof DeleteItemCommand) { rows.delete(at(i.Key)); return {}; }
    if (command instanceof ScanCommand) return { Items: [...rows.values()].filter(row => row.tourId.S === v[":w"].S) };
    if (command instanceof QueryCommand) return { Items: [...rows.values()].filter(row => row.userId.S === v[":u"].S && (v[":p"] ? row.tourId.S.startsWith(v[":p"].S) : row.tourId.S <= v[":now"].S)).sort((a, b) => a.tourId.S < b.tourId.S ? -1 : 1) };
    const refuse = () => { throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" }); };
    if (i.TableName === "notices") { const key = `${i.Item.userEmail.S}|${i.Item.eventId.S}`; assert.equal(i.ConditionExpression, "attribute_not_exists(eventId)"); if (notices.has(key)) refuse(); notices.set(key, i.Item); return {}; }
    const old = rows.get(at(i.Item));
    if (/not_exists/.test(i.ConditionExpression || "") && old) refuse();
    if (/revision/.test(i.ConditionExpression || "") && old?.revision?.S !== v[":r"].S) refuse();
    rows.set(at(i.Item), i.Item); return {};
  } };
  const dj = "member-dj-0001", band = "member-band-02"; let who = dj, now = Date.parse("2026-12-20T18:00:00Z"), n = 0;
  const api = m.createSetLists({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand, ScanCommand }, authenticate: async () => who, corsHeaders: () => ({}), toursTable: "tours", noticesTable: "notices", emailForUser: async id => `${id}@example.test`, newId: length => (++n).toString(16).padStart(length, "0"), clock: () => now });
  const ask = async (body, method = body ? "POST" : "GET") => { const r = await api.handle({ headers: {}, body: body && JSON.stringify(body) }, method); return { code: r.statusCode, ...JSON.parse(r.body) }; };
  const workspace = (id, value) => rows.set(`${id}|booking-workspace-v1`, { userId: S(id), tourId: S("booking-workspace-v1"), plan: S(JSON.stringify(value)) });
  const paradiso = { venueKey: "osm-1", name: "Paradiso", address: "Weteringschans 6, 1017 SG Amsterdam, Netherlands", booking: { status: "Confirmed", showDate: "2026-12-19" } };

  // Places: only what the address says.
  assert.deepEqual(m.placeOf(paradiso.address), { city: "Amsterdam", country: "NL", state: "" });
  assert.deepEqual(m.placeOf("1805 Geary Blvd, San Francisco, CA 94115"), { city: "San Francisco", country: "US", state: "CA" });
  assert.deepEqual(m.placeOf("", "Berlin, Germany"), { city: "Berlin", country: "DE", state: "" });
  assert.equal(m.placeOf("Somewhere 5").country, "", "a country the address doesn't name is never guessed");
  assert.equal(new Date(m.noonAfter("2026-12-19", 1, "Europe/Amsterdam")).toISOString(), "2026-12-20T11:00:00.000Z", "noon at the venue, the next day");
  assert.equal(new Date(m.noonAfter("2026-07-04", 1, "America/Los_Angeles")).toISOString(), "2026-07-05T19:00:00.000Z");
  assert.equal(new Date(m.noonAfter("2026-03-28", 1, "Europe/Amsterdam")).toISOString(), "2026-03-29T10:00:00.000Z", "clock change day");

  // A gig needs a list; holds, offers, pitches and shows still to come don't.
  workspace(dj, { artist: { name: "DJ Test" }, venues: [paradiso, { ...paradiso, venueKey: "osm-2", name: "Melkweg", booking: { status: "Pitched", showDate: "2026-12-18" } }, { ...paradiso, venueKey: "osm-3", name: "Later", booking: { status: "Confirmed", showDate: "2027-01-19" } }], ownShows: [{ id: "own_aaaaaaaaaaaa", date: "2026-12-18", venue: "Bottom of the Hill", town: "San Francisco, CA", state: "Confirmed" }, { id: "own_bbbbbbbbbbbb", date: "2026-12-17", venue: "Maybe", town: "Berlin", state: "Hold" }] });
  let home = await ask();
  assert.deepEqual(home.gigs.map(gig => [gig.venue, gig.city, gig.country]), [["Paradiso", "Amsterdam", "NL"], ["Bottom of the Hill", "San Francisco", "US"]]);
  assert.equal(home.performer, "DJ Test");

  // The reminder: noon the day after, once, only while there is no list; and day 3.
  now = Date.parse("2026-12-20T09:00:00Z"); await api.remind({ deadline: now + 1000 });
  const bell = () => [...notices.values()].map(item => item.eventId.S.split("#").pop() + ":" + item.title.S);
  assert.ok(!bell().some(line => /Paradiso/.test(line)), "not before noon in Amsterdam");
  now = Date.parse("2026-12-20T11:10:00Z"); await api.remind({ deadline: now + 1000 }); await api.remind({ deadline: now + 1000 });
  assert.equal(bell().filter(line => line === "next_day:Paradiso").length, 1, "one reminder, however often the hour runs");
  assert.ok(![...notices.values()].some(item => /Melkweg|Later|Maybe/.test(item.title.S)));
  const notice = m.setListNoticeFields([...notices.values()].find(item => item.title.S === "Paradiso"));
  assert.equal(notice.gig, "venue:osm-1|2026-12-19", "the tap opens that gig's list");

  // A DJ set of other people's tracks, one writer missing.
  const list = { event: "Paradiso", date: "2026-12-19", venue: "Paradiso", city: "Amsterdam", country: "NL", performer: "DJ Test", act: "dj", gig: notice.gig, society: "bumastemra", tracks: [{ title: "Song One", artist: "Another Act", writers: "Ana Rossi", spotify: "https://open.spotify.com/intl-it/track/4uLU6hMCjMI75M1A2tKUQC?si=x" }, { title: "Song Two", artist: "Someone Else" }] };
  let saved = (await ask({ op: "save", list })).list;
  assert.equal(saved.status, "draft"); assert.equal(saved.tracks[0].spotify, "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC"); assert.equal(core.missingWriters(saved), 1);
  assert.ok(!(await ask()).gigs.some(gig => gig.gig === notice.gig), "a gig with a list isn't asked for again");
  now = Date.parse("2026-12-22T11:10:00Z"); await api.remind({ deadline: now + 1000 });
  assert.ok(!bell().includes("day_3:Paradiso"), "no second reminder once the list exists");
  assert.ok(bell().includes("day_3:Bottom of the Hill") === false, "a day 3 reminder whose time passed unplanned isn't sent late");

  // Statuses. Missing writers don't stop a list; a missing artist does. Submitted needs the member's own yes.
  const step = (item, status, extra = {}) => ask({ op: "status", id: item.id, revision: item.revision, status, ...extra });
  assert.equal((await step(saved, "exported")).code, 409, "a draft isn't exported");
  assert.equal((await step(saved, "submitted", { confirmed: true })).code, 409, "a draft isn't submitted");
  saved = (await step(saved, "ready")).list; assert.equal(saved.status, "ready");
  saved = (await step(saved, "exported")).list; assert.equal(saved.status, "exported"); assert.ok(saved.exportedAt);
  assert.equal((await step(saved, "submitted")).code, 400, "never marked submitted without the member's confirmation");
  assert.equal((await ask({ op: "save", id: saved.id, revision: "old", list })).code, 409, "two devices can't write over each other");
  saved = (await step(saved, "submitted", { confirmed: true })).list; assert.equal(saved.status, "submitted"); assert.ok(saved.submittedAt);
  assert.equal((await ask({ op: "save", id: saved.id, revision: saved.revision, list })).code, 409, "a submitted list is reopened before it changes");
  saved = (await step(saved, "draft")).list; saved = (await ask({ op: "save", id: saved.id, revision: saved.revision, list: { ...list, event: "Night" } })).list; assert.equal(saved.status, "draft");
  const short = (await ask({ op: "save", list: { ...list, gig: "", country: "", tracks: [{ title: "No artist" }] } })).list;
  assert.deepEqual((await step(short, "ready")).missing, ["country", "trackNames"]);
  assert.deepEqual((await step((await ask({ op: "save", list: { ...list, gig: "", date: "2027-05-01" } })).list, "ready")).missing, ["future"], "a show that hasn't happened isn't ready");
  assert.equal((await ask({ op: "save", list: { ...list, tracks: [{ title: "a", artist: "b", spotify: "https://evil.example/track/1" }] } })).code, 400);
  assert.equal((await ask({ op: "save", list: { ...list, tracks: Array(201).fill({ title: "a", artist: "b" }) } })).code, 400);
  assert.equal(m.cleanList({ ...list, audio: "x.wav", password: "x" }).list.audio, undefined, "only the list's own fields are kept"); assert.ok(!JSON.stringify(m.cleanList({ ...list, password: "hunter2" })).includes("hunter2"));

  // Somebody else can't read, change or delete it.
  who = band; assert.deepEqual((await ask()).lists, []); assert.equal((await step(saved, "ready")).code, 404); await ask({ op: "delete", id: saved.id }); who = dj; assert.ok((await ask()).lists.some(item => item.id === saved.id));
  // "Not needed" and reminders off.
  await ask({ op: "skip", gig: "own:own_aaaaaaaaaaaa|2026-12-18" }); assert.deepEqual((await ask()).gigs, []);
  workspace(band, { venues: [{ ...paradiso, venueKey: "osm-9", name: "Vera", booking: { status: "Played", showDate: "2026-12-24" } }] });
  who = band; assert.equal((await ask({ op: "reminders", on: false })).reminders, false); now = Date.parse("2026-12-25T11:10:00Z"); await api.remind({ deadline: now + 1000 }); assert.ok(!bell().includes("next_day:Vera"));
  await ask({ op: "reminders", on: true }); now = Date.parse("2026-12-27T11:10:00Z"); await api.remind({ deadline: now + 1000 }); assert.ok(bell().includes("day_3:Vera"));
  // A show cancelled after the plan was made is never asked about.
  workspace(band, { venues: [{ ...paradiso, venueKey: "osm-8", name: "Doornroosje", booking: { status: "Confirmed", showDate: "2026-12-27" } }] });
  now = Date.parse("2026-12-28T09:00:00Z"); await api.remind({ deadline: now + 1000 }); workspace(band, { venues: [] }); now = Date.parse("2026-12-28T11:10:00Z"); await api.remind({ deadline: now + 1000 }); assert.ok(!bell().includes("next_day:Doornroosje"));
  who = ""; assert.equal((await ask()).code, 401);

  // The society: the Netherlands only; no invented deadline; no invented Excel columns.
  const buma = core.SOCIETIES.bumastemra;
  assert.equal(core.societyFor("NL"), buma); assert.equal(core.societyFor("DE"), null); assert.equal(core.societyFor(""), null);
  assert.deepEqual(buma.accepts, { members: true, nonMembers: true }); assert.deepEqual(buma.methods, ["manual", "excel"]);
  assert.equal(buma.deadline, null); assert.match(buma.excelSource, /^https:\/\/bumastemra\.nl\//);
  // The download has the tables of BumaStemra's published sheet: same tabs, same cells, same headings, the works in their own table.
  const [night, setA] = buma.excel.sheets, night18 = { event: "Paradiso", venue: "Paradiso", city: "Amsterdam", date: "2026-12-19", performer: "DJ Vera", tracks: [{ title: "One", artist: "X", writers: "A. Writer" }, { title: "Two", artist: "Y", writers: "" }] };
  assert.deepEqual(buma.excel.sheets.map(sheet => sheet.name), ["Speellijst Nederland", "Repertoire A", "Repertoire B", "Repertoire C", "Repertoire D", "Speellijst Buitenland"]);
  const show = core.layOut(night, night18), songs = core.layOut(setA, night18);
  assert.deepEqual([..."BCDEFGHIJ"].map(column => show[`${column}17`]), ["Datum", "Naam festival", "Locatie", "Plaats", "Ontvangen uitkoopsom / gage (ex BTW)", "Repertoire A - B - C - D ", "Contractant", "E-mailadres contractant", "Extra info (optie)"]);
  assert.deepEqual([show.D3, show.D11, show.B18, show.C18, show.D18, show.E18, show.G18], ["DJ Vera", 1, 46375, undefined, "Paradiso", "Amsterdam", "A"]);
  assert.equal(core.layOut(night, { ...night18, event: "ADE" }).C18, "ADE"); for (const mine of ["D5", "D6", "D7", "D8", "D9", "D10"]) assert.equal(show[mine], undefined);
  assert.deepEqual([songs.C3, songs.C4, songs.B5, songs.C5, songs.B6, songs.C6, songs.B7, songs.C7], ["A", "DJ Vera", "Titel", "Rechthebbenden", "One", "A. Writer", "Two", undefined], "an artist is never written as a rights holder");
  // BMI: US shows, songwriters only, BMI's own published dates, nothing to upload.
  const bmi = core.SOCIETIES.bmi, us = core.layOut(bmi.excel.sheets[0], { ...night18, time: "21:30", endTime: "23:00", address: "1 Test St" });
  assert.equal(core.societyFor("US"), bmi); assert.equal(bmi.accepts.nonMembers, false); assert.deepEqual(bmi.methods, ["manual"]);
  assert.deepEqual(["2026-04-01", "2026-09-30", "2026-10-01", "2027-03-31", "2027-04-01", "2025-01-01", ""].map(date => core.roundsFor(bmi, date).map(round => round.by)), [["2026-12-21"], ["2026-12-21", "2027-03-31"], ["2027-03-31", "2027-06-30"], ["2027-06-30"], [], [], []], "BMI's own schedule, and no date it hasn't published"); assert.deepEqual(core.roundsFor(buma, "2026-12-19"), []);
  assert.deepEqual([us.B1, us.B2, us.B3, us.B4, us.B6, us.A10, us.B10, us.C10, us.A11, us.B11, us.C11, us.D12, us.B12], ["DJ Vera", 46375, "21:30", "23:00", "1 Test St", "Composition performed", "Composer/Author", "BMI Work #", "One", "A. Writer", undefined, "Y", undefined]);
  assert.deepEqual(["21:30", "24:00", "9pm", undefined].map(time => m.cleanList({ ...list, time }).list.time), ["21:30", "", "", ""]); assert.equal(m.cleanList({ ...list, society: "bmi" }).list.society, "bmi"); assert.deepEqual(m.SOCIETY_IDS, Object.keys(core.SOCIETIES)); assert.equal(require("./extensions/sigmund/adapters.js").bmi.enabled, false);
  // The exporter: any mapping, several sheets; a title that looks like a formula stays text.
  const mapping = { file: "x", sheets: [{ name: "Speellijst", cells: { B2: "event", C2: { text: "fixed" } }, columns: { B: ["Titel", "title"], AA: ["Show", "event"] }, headerRow: 4 }, { name: "Two", columns: { A: ["", "position"] }, firstRow: 3 }] };
  const files = fflate.unzipSync(core.toXlsx({ ...list, tracks: [{ title: "=HYPERLINK(1)", artist: "A & <b>" }, { title: "Two" }] }, mapping, fflate)), sheet = fflate.strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.match(sheet, /<c r="B5"(?: s="\d")? t="inlineStr"><is><t xml:space="preserve">=HYPERLINK\(1\)</); assert.doesNotMatch(sheet, /<f>/); assert.match(sheet, /<c r="AA6"/); assert.match(fflate.strFromU8(files["xl/worksheets/sheet2.xml"]), /<c r="A4"><v>2<\/v>/);
  assert.match(fflate.strFromU8(fflate.unzipSync(core.toXlsx(list, core.PLAIN, fflate))["xl/worksheets/sheet1.xml"]), /Another Act/);
  // Reading a list: plain lines, timestamps, tables, UTF-16.
  assert.deepEqual(importer.readText("1. A - B\n[00:05:10] C – D\nonly a title").map(track => [track.artist, track.title]), [["A", "B"], ["C", "D"], ["", "only a title"]]);
  assert.deepEqual(importer.readText('Title,Artist,Composer\n"One, two",X,Y')[0], { title: "One, two", artist: "X", writers: "Y", spotify: "" });
  assert.equal(importer.readText("7 Seconds")[0].title, "7 Seconds"); assert.equal(importer.decode(Buffer.from("\ufeffA - B", "utf16le")), "A - B");

  // My songs. A made-up catalog in the columns of BMI's own export: one row per writer and publisher.
  const csv = 'TitleNumber,Title,WtrPubIndicator,PubType,Participant,Share,IPNameNumber,CurrentAffliation,RegistrationDate,RegistrationOrigin,ISWCNumber\r\n111,DON T WAIT,P,O,SOME PUBLISHER,100.00,00999,"BMI     ",01/01/2025,WORKS REGISTRATION,T1\r\n111,DON T WAIT,W," ",ROSSI ANA MS,50.00,00998,"BMI     ",01/01/2025,WORKS REGISTRATION,T1\r\n111,DON T WAIT,W," ",DOE JO,50.00,00997,"BMI     ",01/01/2025,WORKS REGISTRATION,T1\r\n222,ANTHEM,W," ",DOE JO,100.00,00997,"BMI     ",01/01/2025,WORKS REGISTRATION,T2\r\n';
  const mine = core.readSongs(csv); assert.deepEqual(mine, [{ title: "DON T WAIT", work: "111", writers: "ROSSI ANA, DOE JO" }, { title: "ANTHEM", work: "222", writers: "DOE JO" }]); assert.doesNotMatch(JSON.stringify(mine), /PUBLISHER|0099|50\.00/, "shares, publishers and IPI numbers are left in the file");
  assert.deepEqual(core.readSongs("TITLE STATUS\nANTHEM\tRegistered\nDON T WAIT Registered\nRegistered\nanthem\n").map(song => song.title), ["ANTHEM", "DON T WAIT"], "copied off the page");
  for (const title of ["Don't Wait", "DON T WAIT", "Señorita No. 5", "Ночь"]) assert.equal(m.songKey(title), core.songKey(title)); assert.equal(core.songKey("Don’t Wait"), core.songKey("DON T WAIT")); assert.notEqual(core.songKey("Anthem"), core.songKey("Anthem Remix")); assert.ok(core.songKey("Ночь"));
  const order = core.sortForPortal({ performer: "The Act", tracks: [{ title: "Don't Wait", artist: "The Act", writers: "" }, { title: "Cover", artist: "Other" }, { title: "Anthem", artist: "The Act", writers: "" }, { title: "Brand New", artist: "the act" }, { title: "Anthem", artist: "The Act" }] }, mine);
  assert.deepEqual([order.catalog.map(track => track.title + track.work), order.covers.map(track => track.title), order.unlisted.map(track => track.title)], [["ANTHEM222", "DON T WAIT111"], ["Cover"], ["Brand New"]]);
  who = band; assert.deepEqual((await ask()).songs, []);
  let kept = await ask({ op: "songs", add: [{ title: "Don't Wait" }, { title: "  " }, null] }); assert.deepEqual([kept.added, kept.songs.length], [1, 1]);
  kept = await ask({ op: "songs", add: mine }); assert.equal(kept.added, 1); assert.deepEqual(kept.songs, [mine[1], mine[0]].map(({ title, work, writers }) => ({ title, work, writers })), "a title saved by hand takes its number from the file");
  assert.equal((await ask({ op: "songs", add: mine })).added, 0, "the same file twice adds nothing"); assert.equal((await ask()).songs.length, 2); assert.ok(!(await ask()).lists.some(entry => entry.songs), "songs never show as a list");
  who = dj; assert.deepEqual((await ask()).songs, [], "each member's own"); who = band;
  assert.equal((await ask({ op: "songs", remove: { title: "ANTHEM", work: "222" } })).songs.length, 1); assert.equal((await ask({ op: "songs" })).code, 400); assert.equal((await ask({ op: "songs", add: Array(2001).fill({ title: "a" }) })).code, 400); assert.deepEqual((await ask({ op: "songs", clear: true })).songs, []); who = dj;

  // The list off the decks, in every format, from bytes; made-up songs.
  const give = (name, data) => { const bytes = Buffer.from(data); return importer.read(name, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), async () => fflate); }, names = found => found.lists.map(entry => entry.tracks.map(track => `${track.artist} / ${track.title}`)), same = [["A & B / One", "C / Two"]];
  assert.deepEqual(names(await give("rekordbox.txt", Buffer.from("\ufeff#\tTrack Title\tArtist\tBPM\r\n1\tOne\tA & B\t128.00\r\n2\tTwo\tC\t130\r\n", "utf16le"))), same);
  const m3u = await give("x.m3u8", "#EXTM3U\n#EXTINF:361,A & B - One\n/Users/me/Secret/1.mp3\n/Users/me/Secret/02 - C - Two.wav\n"); assert.deepEqual(names(m3u), same); assert.doesNotMatch(JSON.stringify(m3u), /Secret|Users/);
  assert.deepEqual(names(await give("x.m3u", "#EXTM3U\n#EXTVDJ:<time>22:05</time><artist>A &amp; B</artist><title>One</title>\nD:\\1.mp3\nD:\\C - Two.mp3")), same);
  assert.deepEqual(names(await give("serato.csv", 'name,artist,start time\n"12/19/2026","","10:00 PM"\n"One","A & B","10:01 PM"\n"Two","C",""\n')), same, "Serato's session row isn't a track");
  assert.deepEqual(names(await give("x.pls", "[playlist]\nFile2=/x/C - Two.mp3\nTitle1=A & B - One\nFile1=/x/1.mp3")), same);
  assert.deepEqual(names(await give("x.html", "<html><table><tr><th>Title</th><th>Artist</th></tr><tr><td>One</td><td>A &amp; B</td></tr><tr><td>Two</td><td>C</td></tr></table></html>")), same);
  assert.deepEqual(names(await give("x.json", '{"tracks":[{"title":"One","artist":"A & B"},{"title":"Two","artist":"C"}]}')), same);
  assert.deepEqual(names(await give("x.txt", "VirtualDJ History 2026/12/19\n-----\n22:05 : A & B - One\n22:10 : C - Two")), same);
  assert.deepEqual(names(await give("x.xlsx", core.toXlsx({ event: "E", tracks: [{ title: "One", artist: "A & B" }, { title: "Two", artist: "C" }] }, core.PLAIN, fflate))), same, "Excel");
  const nml = await give("x.nml", '<NML><COLLECTION><ENTRY TITLE="One" ARTIST="A &amp; B"><LOCATION DIR="/:m/:" FILE="1.mp3" VOLUME="HD"/><INFO LABEL="L"/></ENTRY><ENTRY TITLE="Cued" ARTIST="D"><LOCATION DIR="/:m/:" FILE="2.mp3" VOLUME="HD"/></ENTRY></COLLECTION><PLAYLISTS><NODE TYPE="PLAYLIST" NAME="Night"><PLAYLIST><ENTRY><PRIMARYKEY KEY="HD/:m/:1.mp3"/><EXTENDEDDATA STARTTIME="81203" PLAYEDPUBLIC="1"/></ENTRY><ENTRY><PRIMARYKEY KEY="HD/:m/:2.mp3"/><EXTENDEDDATA PLAYEDPUBLIC="0"/></ENTRY></PLAYLIST></NODE></PLAYLISTS></NML>'); assert.deepEqual(names(nml), [["A & B / One"]], "only what the room heard"); assert.equal(nml.lists[0].tracks[0].played, "22:33");
  const rekordbox = list => `<DJ_PLAYLISTS><COLLECTION>${Array.from({ length: 201 }, (_, n) => `<TRACK TrackID="${n}" Name="S${n}" Artist="X"/>`).join("")}</COLLECTION>${list}</DJ_PLAYLISTS>`;
  assert.equal((await give("x.xml", rekordbox(""))).problem, "library"); assert.deepEqual(names(await give("x.xml", rekordbox('<PLAYLISTS><NODE Type="0" Name="ROOT"><NODE Type="1" Name="Fri"><TRACK Key="7"/></NODE></NODE></PLAYLISTS>'))), [["X / S7"]]);
  for (const [name, data] of [["a.mp3", "x"], ["a.txt", "ID3\u0004"], ["a", "RIFF0000WAVE"]]) assert.equal((await give(name, data)).problem, "audio"); assert.equal((await give("a.xls", [0xd0, 0xcf, 0x11, 0xe0])).problem, "old-excel"); assert.deepEqual((await give("a.zip", "PK broken")).lists, []);
  assert.deepEqual(m.cleanList({ ...list, tracks: [{ title: "a", artist: "b", label: "L", bpm: "128", place: "/Users/me" }] }).list.tracks[0], { title: "a", artist: "b", writers: "", spotify: "", label: "L", bpm: "128" });

  // The page: every word in it/fr/es; the plain words the owner asked for; no logo, no promise.
  const page = read("assets/set-lists.js"), words = JSON.parse(page.match(/WORDS = (\{.*\});/)[1]);
  for (const [, key] of page.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)) for (const code of ["it", "fr", "es"]) assert.ok(words[code][key], `${code}: ${key}`);
  for (const code of ["it", "fr", "es"]) for (const [key, value] of Object.entries(words[code])) assert.deepEqual((value.match(/\{\w+\}/g) || []).sort(), (key.match(/\{\w+\}/g) || []).sort(), `${code}: ${key}`);
  assert.match(page, /does not make you a \{society\} member/); assert.match(page, /Royalties go to the writers/); assert.match(page, /can't promise/); assert.match(page, /not a partner/);
  assert.doesNotMatch(page + read("setlists.html"), /type = "password"|type="password"|\.wav|\.mp3|audio\//);
  // The extension: off for BumaStemra, no access to any society's site, never a password or a submit.
  const manifest = JSON.parse(read("extensions/sigmund/manifest.json")), adapters = require("./extensions/sigmund/adapters.js");
  assert.deepEqual(manifest.permissions, ["storage", "activeTab", "scripting", "sidePanel", "debugger"]); // the open tab, only when tapped: docs/tasks/67-sigmund-browser.md
  assert.equal(manifest.host_permissions, undefined); assert.deepEqual(manifest.content_scripts.flatMap(script => script.matches), ["https://danzstak.com/*", "https://danzstak.com/setlists.html*", "https://danzstak.com/epk.html*", "https://danzstak.com/booking.html*", "https://danzstak.com/royalties.html*", "https://danzstak.com/social.html*", "https://danzstak.com/facebook-page.html*", "https://danzstak.com/social-pages.html*", "https://danzstak.com/sigmund-works.html*", "https://danzstak.com/signal.html*", "https://danzstak.com/signal", "https://danzstak.com/signal?*"], "only DanzStak's own pages");
  for (const [id, adapter] of Object.entries(adapters)) if (adapter.enabled) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(adapter.termsReadOn) && /^\d{4}-\d{2}-\d{2}$/.test(adapter.formSeenOn) && adapter.row, `${id}: terms read and form seen before it fills`);
  assert.equal(adapters.bumastemra.enabled, false); assert.equal((await require("./extensions/sigmund/fill.js").fill({}, adapters.bumastemra, list)).reason, "off"); assert.doesNotMatch(read("extensions/sigmund/fill.js"), /\.submit\(|requestSubmit/);
  // Wiring.
  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /setLists\.remind\(/); assert.match(index, /\.\.\.setListNoticeFields\(item\)/); assert.match(index, /setlists\\\.html/);
  for (const route of ["GET /set-lists", "POST /set-lists"]) assert.ok(read("aws-deploy-auth-api.ps1").includes(`"${route}"`)); assert.match(read("scripts/deploy-smoke.cjs"), /"\/set-lists"/);
  for (const file of ["/setlists.html", "/assets/set-lists.js", "/assets/set-lists.css", "/assets/set-list-core.js", "/assets/set-list-import.js"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file);
  assert.match(read("assets/account-export.js"), /trackLists: "\/set-lists"/); assert.match(read("assets/feed-enhancements.js"), /setlists\.html\?gig=/);
  console.log("PASS Track lists: statuses, gigs, next-day reminder, export, society facts, extension off");
})().catch(error => { console.error(error); process.exitCode = 1; });
