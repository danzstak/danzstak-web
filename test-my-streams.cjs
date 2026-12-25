"use strict";
// My Numbers part 2 (spec 68): streams from the artist's own report files. What the device drops, what counts twice (nothing),
// and who can read it. The layouts below are written from each site's column names; no real export was at hand.
const assert = require("node:assert/strict"), fs = require("node:fs"), zlib = require("node:zlib"), read = file => fs.readFileSync(file, "utf8");
const r = require("./assets/stream-report.js"), fflate = require("./assets/vendor/fflate-0.8.3.js");
const DISTROKID = `Reporting Date\tSale Month\tStore\tArtist\tTitle\tISRC\tUPC\tQuantity\tTeam Percentage\tSong/Album\tCountry of Sale\tSongwriter Royalties Withheld\tEarnings (USD)
2026-11-20\t2026-10\tSpotify\tNight Shift\tNight Drive\tUSABC2600001\t036000291452\t1200\t100\tSong\tUS\t0\t4.2137
2026-11-20\t2026-10\tSpotify\tNight Shift\tNight Drive\tUSABC2600001\t036000291452\t300\t50\tSong\tUS\t0\t1.0511
2026-11-20\t2026-10\tiTunes\tNight Shift\tNight Drive\t\t036000291452\t2\t100\tAlbum\tFR\t0\t13.98
2026-11-20\t2026-09\tDeezer\tNight Shift\tÉcho <img src=x onerror=alert(1)>\tUSABC2600002\t\t41\t100\tSong\tFR\t0\t0.12
2026-11-20\t\tDeezer\tNight Shift\tNo month\tUSABC2600002\t\t7\t100\tSong\tFR\t0\t0.12
2026-11-20\t2026-10\tDeezer\tNight Shift\tHalf\tUSABC2600002\t\t0.5\t100\tSong\tFR\t0\t0.12
`;
const TUNECORE = `Sales Period,Posted Date,Store Name,Country Of Sale,Artist,Release Type,Release Title,Song Title,Label,UPC,Optional UPC,TC Song ID,Optional ISRC,Sales Type,# Units Sold,Per Unit Price,Net Sales,Net Sales Currency,Exchange Rate,Total Earned,Currency
2026-10-01,2026-12-01,Amazon,US,A,Single,Rel,"Song, ""One""",L,036000291452,,1,USABC2600001,Download,"1,002",0.7,0.7,USD,1,0.7,USD
2026-10-01,2026-12-01,Amazon,US,A,Single,Rel,"Song, ""One""",L,036000291452,,1,USABC2600001,Stream,50,0.7,0.7,USD,1,0.7,USD
`;
const CDBABY = "Report Date,Sales Date,Partner,Artist Name,Album Name,Track Name,UPC,ISRC,Territory,Transaction Type,Quantity,Unit Price,Subtotal,Payable\r\n11/30/2026,10/31/2026,Apple Music,A,Rel,Song,036000291452,USABC2600001,DE,Stream,12,0.01,0.12,0.11\r\n";
const load = async (name, body, choice = {}) => { const found = await r.open(name, typeof body === "string" ? new TextEncoder().encode(body).buffer : body, async () => fflate); if (found.problem) return found; const seen = r.understand(found.rows, name); return { seen, ...r.gather(found.rows, seen, { source: seen.source, columns: seen.columns, ...choice }) }; };
(async () => {
  // DistroKid: two lines with the same song, store, country and month are one; a line without a month or a whole number is left out and said.
  const dk = await load("report.tsv", DISTROKID); assert.equal(dk.seen.source, "distrokid"); assert.deepEqual([...dk.buckets.keys()], ["2026-10", "2026-09"]); assert.equal(dk.streams, 1541); assert.equal(dk.downloads, 2); assert.deepEqual(dk.skipped, { units: 1, period: 1, title: 0 });
  assert.deepEqual(dk.buckets.get("2026-10")[0], { store: "Spotify", country: "US", isrc: "USABC2600001", upc: "036000291452", title: "Night Drive", artist: "Night Shift", reported: "2026-11-20", period: "2026-10", units: 1500, kind: "streams" });
  const money = seen => seen.money.map(index => seen.heads[index]); assert.deepEqual(money(dk.seen), ["Team Percentage", "Songwriter Royalties Withheld", "Earnings (USD)"]); assert.ok(!/4\.2137|1\.0511|13\.98/.test(JSON.stringify([...dk.buckets])), "no amount leaves the device");
  // Even pointed at by hand, a money column gives nothing.
  assert.deepEqual((await load("report.tsv", DISTROKID, { columns: { ...dk.seen.columns, units: dk.seen.heads.indexOf("Earnings (USD)") } })).buckets.size, 0);
  const tc = await load("sales.csv", TUNECORE); assert.equal(tc.seen.source, "tunecore"); assert.deepEqual([tc.streams, tc.downloads], [50, 1002]); assert.equal(tc.buckets.get("2026-10")[0].title, 'Song, "One"'); assert.deepEqual(money(tc.seen), ["Per Unit Price", "Net Sales", "Net Sales Currency", "Exchange Rate", "Total Earned", "Currency"]);
  const cd = await load("CD Baby sales.csv", CDBABY); assert.equal(cd.seen.source, "cdbaby"); assert.deepEqual([...cd.buckets.keys()], ["2026-10"]); assert.deepEqual(money(cd.seen), ["Unit Price", "Subtotal", "Payable"]);
  for (const head of ["Earnings (USD)", "Net Sales", "Total", "Revenue", "Amount Due", "€", "Your Share Value", "Royalty Rate"]) assert.ok(r.money(head), head);
  for (const head of ["Quantity", "Total Streams", "# Units Sold", "Country of Sale", "Sale Month", "Store", "Total Units"]) assert.ok(!r.money(head), head);
  // Spotify's own downloads: the song list needs its days said; the daily file is the artist's total; one song's days are refused.
  const songs = "song,listeners,streams,saves,release_date\nNight Drive,500,1200,3,2026-01-01\n", list = await load("Night Shift-songs-28day.csv", songs); assert.deepEqual([list.seen.source, list.seen.window, list.need], ["spotify", "28", ["window"]]);
  assert.deepEqual([...(await load("x-songs-28day.csv", songs, { window: "28", to: "2026-12-20" })).buckets.keys()], ["songs-28-2026-12-20"]);
  const daily = await load("audience.csv", "date,listeners,monthly listeners,streams,playlist adds,saves,followers\n2026-11-30,5,9,12,0,0,3\n2026-12-01,5,9,8,0,0,3\n"); assert.deepEqual([...daily.buckets.keys()], ["days-2026-11", "days-2026-12"]); assert.equal(daily.buckets.get("days-2026-12")[0].period, "2026-12-01");
  assert.deepEqual((await load("song-timeline.csv", "date,streams\n2026-12-01,8\n", { source: "spotify" })).need, ["one-song"]);
  // Dates: the column decides; when it can't, the artist is asked.
  assert.equal(r.orderOf(["10/31/2026", "10/01/2026"]), "month"); assert.equal(r.orderOf(["31/10/2026"]), "day"); assert.equal(r.orderOf(["10/11/2026", "09/11/2026"]), "ask"); assert.equal(r.orderOf(["10/01/2026", "11/01/2026"]), "month"); assert.equal(r.orderOf(["2026-10"]), "none");
  for (const [value, order, want] of [["2026-10", "", "2026-10"], ["Oct 2026", "", "2026-10"], ["October-26", "", "2026-10"], ["10/2026", "", "2026-10"], ["2026M10", "", "2026-10"], ["05/10/2026", "day", "2026-10-05"], ["05/10/2026", "ask", ""], ["2026-02-31", "", ""], ["2026-13", "", ""], ["46296", "", "2026-10-01"], ["hello", "", ""]]) assert.equal(r.dateOf(value, order), want, value);
  for (const [value, want] of [["1,234,567", 1234567], ["12.0", 12], ["0.0042", null], ["1.234", null], ["-3", -3], ["$4", null], ["", null], ["1 234", 1234]]) assert.equal(r.wholeOf(value), want, value);
  // Files: UTF-16, Excel, a zip, and the ones that can't be read.
  const wide = Buffer.from("\ufeff" + DISTROKID, "utf16le"); assert.equal((await load("a.csv", wide.buffer.slice(wide.byteOffset, wide.byteOffset + wide.length))).streams, 1541);
  const cell = (value, at) => typeof value === "number" ? `<c r="${at}"><v>${value}</v></c>` : `<c r="${at}" t="inlineStr"><is><t>${value}</t></is></c>`, sheet = rows => fflate.strToU8(`<worksheet><sheetData>${rows.map((row, y) => `<row r="${y + 1}">${row.map((value, x) => cell(value, String.fromCharCode(65 + x) + (y + 1))).join("")}</row>`).join("")}</sheetData></worksheet>`);
  const book = fflate.zipSync({ "xl/worksheets/sheet1.xml": sheet([["Notes"], ["Read me"]]), "xl/worksheets/sheet2.xml": sheet([["Month", "Store", "Track", "ISRC", "Streams", "Royalty (EUR)"], [46296, "Tidal", "Song", "USABC2600001", 77, 0.31]]) });
  const excel = await load("mine.xlsx", book.buffer, { source: "other" }); assert.equal(excel.streams, 77); assert.deepEqual([...excel.buckets.keys()], ["2026-10"]); assert.equal(excel.seen.source, "");
  assert.equal((await load("a.zip", fflate.zipSync({ "__MACOSX/._r.tsv": new Uint8Array(3), "r.tsv": fflate.strToU8(DISTROKID) }).buffer)).streams, 1541); assert.equal((await load("a.zip", fflate.zipSync({ "r.tsv": new Uint8Array(3), "s.csv": new Uint8Array(3) }).buffer)).problem, "many");
  assert.equal((await load("a.pdf", "%PDF-1.7 x")).problem, "pdf"); assert.equal((await load("a.txt", "just words")).problem, "empty");

  // ---- The server ----
  const m = await import("./infrastructure/auth-api/my-numbers.mjs"), st = await import("./infrastructure/auth-api/my-streams.mjs"), eraser = await import("./infrastructure/auth-api/account-eraser.mjs");
  class GetItemCommand { constructor(i) { this.input = i; } } class PutItemCommand { constructor(i) { this.input = i; } } class DeleteItemCommand { constructor(i) { this.input = i; } } class QueryCommand { constructor(i) { this.input = i; } }
  const table = new Map(), at = key => `${key.userId.S}|${key.tourId.S}`; let race = null;
  const db = { async send(command) {
    const i = command.input;
    if (command instanceof GetItemCommand) return { Item: table.get(at(i.Key)) };
    if (command instanceof DeleteItemCommand) { table.delete(at(i.Key)); return {}; }
    if (command instanceof QueryCommand) { const all = [...table.values()].filter(item => item.userId.S === i.ExpressionAttributeValues[":u"].S), from = Number(i.ExclusiveStartKey?.n || 0); return { Items: all.slice(from, from + 2), ...(from + 2 < all.length ? { LastEvaluatedKey: { n: from + 2 } } : {}) }; }
    if (race) { const other = race; race = null; await other(); }
    const old = table.get(at(i.Item)), wanted = i.ExpressionAttributeValues?.[":r"]?.S; if (wanted ? old?.revision.S !== wanted : old) throw Object.assign(new Error("changed"), { name: "ConditionalCheckFailedException" });
    table.set(at(i.Item), i.Item); return {};
  } };
  const band = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222"; let who = band, n = 0;
  const api = m.createMyNumbers({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand }, authenticate: async () => who, corsHeaders: () => ({}), toursTable: "tours", marketplaceTable: "market", newId: length => (++n).toString(16).padStart(length, "0"), clock: () => Date.parse("2026-12-25T18:00:00Z") });
  const post = async body => { const x = await api.handle({ headers: {}, body: JSON.stringify(body) }, "POST"); return { code: x.statusCode, ...JSON.parse(x.body) }; }, get = async query => { const x = await api.handle({ headers: {}, queryStringParameters: { view: "streams", ...query } }, "GET"); return { code: x.statusCode, ...JSON.parse(x.body) }; };
  const send = async (source, found) => { let added = 0, replaced = 0; for (const [bucket, rows] of found.buckets) { const x = await post({ op: "streams-add", source, bucket, rows }); assert.equal(x.code, 200, JSON.stringify(x)); added += x.added; replaced += x.replaced; } return { added, replaced }; };
  assert.deepEqual((await get()).sources, []);
  assert.deepEqual(await send("distrokid", dk), { added: 3, replaced: 0 }); assert.deepEqual(await send("distrokid", dk), { added: 0, replaced: 3 }, "the same report twice replaces");
  let sources = (await get()).sources; assert.deepEqual(sources.map(entry => entry.source), ["distrokid"]); assert.deepEqual(sources[0].buckets.map(entry => [entry.bucket, entry.streams, entry.downloads]), [["2026-10", 1500, 2], ["2026-09", 41, 0]]);
  // The next report's late lines for October are new ones: they add. The same report with a corrected number replaces.
  const late = { ...dk.buckets.get("2026-10")[0], reported: "2026-12-20", units: 10 }; await post({ op: "streams-add", source: "distrokid", bucket: "2026-10", rows: [late] }); await post({ op: "streams-add", source: "distrokid", bucket: "2026-10", rows: [{ ...late, units: 12 }] });
  assert.equal((await get()).sources[0].buckets[0].streams, 1512);
  // Another source never joins this one, and an amount slipped into a line isn't kept.
  await post({ op: "streams-add", source: "tunecore", bucket: "2026-10", rows: [{ ...tc.buckets.get("2026-10")[1], earnings: 4242.42, price: "0.7", email: "x@example.test" }] }); sources = (await get()).sources; assert.deepEqual(sources.map(entry => entry.buckets[0].streams), [1512, 50]);
  const kept = [...table.values()].map(item => zlib.gunzipSync(item.data.B).toString()).join(""); assert.ok(!/4242|0\.7|example\.test|4\.2137/.test(kept) && /Night Drive/.test(kept));
  const october = await get({ source: "distrokid", bucket: "2026-10" }); assert.deepEqual(october.tracks.map(track => [track.title, track.isrc, track.streams, track.downloads]), [["Night Drive", "USABC2600001", 1512, 0], ["Night Drive", "", 0, 2]]); assert.deepEqual(october.stores.map(row => row.name), ["Spotify", "iTunes"]); assert.deepEqual(october.countries.map(row => [row.name, row.streams]), [["US", 1512], ["FR", 0]]);
  const full = await get({ source: "distrokid", bucket: "2026-10", full: "1" }); assert.equal(full.rows.length, 3); assert.equal(full.rows[0].reported, "2026-11-20");
  // Two phones at once: neither loses its lines.
  race = () => post({ op: "streams-add", source: "distrokid", bucket: "2026-08", rows: [{ ...late, period: "2026-08", store: "Tidal", units: 5 }] }); await post({ op: "streams-add", source: "distrokid", bucket: "2026-08", rows: [{ ...late, period: "2026-08", units: 7 }] }); assert.equal((await get({ source: "distrokid", bucket: "2026-08" })).streams, 12);
  // Spotify: daily numbers count their days.
  await send("spotify", daily); assert.equal((await get()).sources[0].source, "spotify"); assert.equal((await get()).sources[0].buckets[0].days, 1);
  // Refused whole, nothing half saved.
  const good = dk.buckets.get("2026-10")[0];
  for (const bad of [{ source: "spotify", bucket: "2026-10", rows: [good] }, { source: "x", bucket: "2026-10", rows: [good] }, { source: "distrokid", bucket: "2026-13", rows: [good] }, { source: "distrokid", bucket: "2026-10#x", rows: [good] }, { source: "distrokid", bucket: "2026-09", rows: [good] }, { source: "distrokid", bucket: "2026-10", rows: [] }, { source: "distrokid", bucket: "2026-10", rows: [good, good] }, { source: "distrokid", bucket: "2026-10", rows: [{ ...good, units: 1.5 }] }, { source: "distrokid", bucket: "2026-10", rows: [{ ...good, units: "5" }] }, { source: "distrokid", bucket: "2026-10", rows: [{ ...good, title: "", isrc: "", upc: "" }] }, { source: "distrokid", bucket: "2026-10", rows: Array(4001).fill(good) }]) assert.equal((await post({ op: "streams-add", ...bad })).code, 400);
  assert.equal((await get()).sources[1].buckets[0].streams, 1512);
  // Another member sees, changes and deletes nothing of it; signed out, nothing.
  who = other; assert.deepEqual((await get()).sources, []); assert.equal((await get({ source: "distrokid", bucket: "2026-10" })).code, 404); await post({ op: "streams-delete", source: "distrokid", bucket: "2026-10" }); who = ""; assert.equal((await get()).code, 401); assert.equal((await post({ op: "streams-add", source: "distrokid", bucket: "2026-10", rows: [good] })).code, 401);
  who = band; assert.equal((await get()).sources[1].buckets[0].streams, 1512); assert.equal((await post({ op: "streams-delete", source: "distrokid", bucket: "2026-10" })).deleted, "2026-10"); assert.equal((await get({ source: "distrokid", bucket: "2026-10" })).code, 404);

  // ---- Wired in: eraser, export, offline copy, words, and the saved tours these rows used to join ----
  assert.ok([...table.keys()].every(key => key.startsWith(`streams#${band}|`))); assert.match(read("infrastructure/auth-api/account-eraser.mjs"), /`streams#\$\{m\.userId\}`/); assert.equal(st.streamsPartition("x"), "streams#x"); assert.ok(eraser);
  const archive = require("./assets/account-export-core.js").buildAccountArchive({ numbers: {}, streams: [{ source: "distrokid" }] }); assert.deepEqual(archive.numbers.streams, [{ source: "distrokid" }]); assert.match(read("assets/account-export.js"), /view=streams&full=1/);
  for (const file of ["/assets/my-streams.js", "/assets/stream-report.js", "/assets/set-list-import.js"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file);
  const tours = /async function listTourPlans[^]*?\n\}/.exec(read("infrastructure/auth-api/index.mjs"))[0]; assert.ok(!/FilterExpression[^,]*tourId/.test(tours), "DynamoDB refuses a filter on a key"); const isTour = new RegExp(/filter\(item => \/(.+?)\/i\.test/.exec(tours)[1], "i");
  assert.ok(isTour.test("3f2b8c1e-1111-4111-8111-aaaaaaaaaaaa")); for (const id of ["NUMBERS#RELEASES", "NUMBERS#REPORT#mr_0000000000000001", "SETLISTSONGS", "SETLIST#sl_1", "SIGMUND#CHAT", "epk#1", "booking-workspace-v1"]) assert.ok(!isTour.test(id), id);
  const page = read("assets/my-streams.js"), words = JSON.parse(page.match(/WORDS = (\{.*\});/)[1]); assert.deepEqual(Object.keys(words.it), Object.keys(words.fr)); assert.deepEqual(Object.keys(words.it), Object.keys(words.es));
  const slots = text => (text.match(/\{\w+\}/g) || []).sort().join(); for (const lang of ["it", "fr", "es"]) for (const [text, said] of Object.entries(words[lang])) assert.equal(slots(said), slots(text), `${lang}: ${text}`);
  for (const [, text] of page.matchAll(/\bt\("([^"]+)"/g)) assert.ok(words.it[text], `translated: ${text}`); for (const block of ["PROBLEMS", "NEEDS", "COLUMNS"]) for (const [, text] of new RegExp(`${block} = (\\{.*\\});`).exec(page)[1].matchAll(/: "([^"]+)"/g)) assert.ok(words.es[text] || /^(ISRC|UPC)$/.test(text), `translated: ${text}`);
  for (const [, text] of read("infrastructure/auth-api/my-streams.mjs").matchAll(/error: "([^"]+)"/g)) assert.ok(words.fr[text], `translated: ${text}`);
  assert.doesNotMatch(page + read("assets/stream-report.js"), /innerHTML|insertAdjacentHTML|certified/i);
  console.log("PASS streams: money dropped on the device, the same report twice replaces, sources apart, each member their own");
})().catch(error => { console.error(error); process.exitCode = 1; });
