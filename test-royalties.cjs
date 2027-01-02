"use strict";
// Royalties (owner 2026-12-26, docs/tasks/69-royalties-page.md): the right sign-ups, one private sheet, nothing filled where a site's
// terms say no, the artist's parts left to the artist, and one notice for a new release that opens Sigmund's chat.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8");
const R = require("./assets/royalties-core.js"), match = require("./extensions/sigmund/match.js"), facts = require("./extensions/sigmund/facts.js"), sites = require("./extensions/sigmund/sites.js");
(async () => {
  const { cleanSheet } = await import("./infrastructure/auth-api/royalty-sheet.mjs"), w = await import("./infrastructure/auth-api/release-watch.mjs"), m = await import("./infrastructure/auth-api/set-lists.mjs");
  const states = answers => Object.fromEntries(R.plan(answers).map(row => [row.org, row.state])), all = { wrote: "yes", role: "both", us: "yes", pro: "none", admin: "no", way: "self" };
  // Which sign-ups. Nothing is said before every question that matters has an answer.
  assert.deepEqual(R.plan({ ...all, way: "" }), []); assert.deepEqual(states(all), { ascap: "do", bmi: "do", soundexchange: "do", mlc: "do", hfa: "maybe", songtrust: "skip" });
  assert.deepEqual(states({ ...all, way: "songtrust" }), { ascap: "do", bmi: "do", soundexchange: "do", songtrust: "do", mlc: "skip", hfa: "skip" }, "never two that claim the same songs");
  assert.deepEqual(states({ ...all, admin: "yes", pro: "bmi" }), { soundexchange: "do", bmi: "have", mlc: "skip", songtrust: "skip", hfa: "skip" });
  assert.deepEqual(states({ ...all, us: "no" }), { pro: "do", soundexchange: "do", mlc: "do", hfa: "maybe", songtrust: "skip" }); assert.deepEqual(states({ wrote: "no", role: "performer", us: "yes" }), { soundexchange: "do", pro: "skip", mlc: "skip", songtrust: "skip", hfa: "skip" });
  // Each form's own link, and the extension's site list says the same as the page.
  for (const [id, org] of Object.entries(R.ORGS)) { assert.equal(new URL(org.form).protocol, "https:"); assert.equal(sites.reason(org.form) === "", org.fill, id); assert.ok(R.yours(id).length); }
  assert.deepEqual(Object.entries(R.ORGS).filter(([, org]) => org.fill).map(([id]) => id), ["soundexchange", "mlc"]);

  const me = { first: "Ana Maria", last: "Rossi", stage: "Night Shift", label: "Dock Records", publisher: "Rossi Songs", ipi: "00123456789", publisherIpi: "00987654321", isni: "0000 0001 2345 678x" };
  const song = (title, writers, more = {}) => ({ title, artist: "Night Shift", release: "", year: "2026", isrc: "", iswc: "", writers, ...more }), ana = { first: "Ana", last: "Rossi", ipi: "00123456789", role: "CA", share: 60, me: true }, bo = { first: "Bo", last: "Lee", ipi: "", role: "A", share: 40, me: false };
  // The sheet: known fields only, numbers that can't be right refused, and no place for a secret.
  const { sheet } = cleanSheet({ answers: { ...all, ssn: "1" }, me: { ...me, ssn: "123-45-6789", bank: "1" }, password: "x", songs: [song("Harbour", [ana, bo], { isrc: "us-abc-26-00001", iswc: "T-034.524.680-1" })] });
  assert.deepEqual([sheet.songs[0].isrc, sheet.songs[0].iswc], ["USABC2600001", "T0345246801"]); assert.ok(!/ssn|bank|password|123-45/.test(JSON.stringify(sheet)));
  assert.equal(sheet.me.isni, "000000012345678X", "an ISNI keeps its 16 characters, spaces out");
  for (const bad of [{ me: { isni: "12345" }, songs: [] }, { me: { ipi: "123-45-6789" }, songs: [] }, { me: { ipi: "12345678" }, songs: [] }, { songs: [song("x", [], { isrc: "1" })] }, { songs: [song("", [])] }, { songs: [song("x", [{ ...ana, share: 101 }])] }, { songs: Array(501).fill(song("x", [])) }, {}, null]) assert.ok(cleanSheet(bad).error, JSON.stringify(bad)?.slice(0, 60));
  // Shares, and what each form gets.
  assert.deepEqual(R.problems(sheet.songs[0]), []); assert.equal(R.problems(song("x", [ana]))[0][1].n, 60); assert.equal(R.problems(song("x", [{ ...ana, role: "A", share: 100 }]))[0][0], "Someone has to have written the music."); assert.equal(R.problems(song("x", []))[0][0], "Add the writers.");
  assert.equal(R.mineOf(sheet.songs[0]), 60); assert.match(R.songRows("mlc", sheet.songs[0], sheet).find(([name]) => name === "Writers")[1], /Ana Rossi, Music and words, 60%, IPI 00123456789\nBo Lee, Words, 40%/); assert.deepEqual(R.details("mlc", { ...sheet, answers: { ...all, pro: "bmi" } })[0], ["Legal name", "Ana Maria Rossi"]);
  // The MLC's Create a Member form (owner 29 Dec 2026: "sigmund should fil out these forms for artsit"): member name is the publishing name, else the legal name.
  assert.deepEqual(R.details("mlc", sheet).filter(([name]) => /Member name|ISNI/.test(name)), [["Member name", "Rossi Songs"], ["Your ISNI", "000000012345678X"]]);
  assert.deepEqual(R.details("mlc", { ...sheet, me: { ...sheet.me, publisher: "" } }).find(([name]) => name === "Member name"), ["Member name", "Ana Maria Rossi"]);
  // The MLC's file: its own headings decide, one title once, a formula stays words, 300 rows a file.
  const heads = ["Primary Title*", "MLC Song Code", "ISWC", "Writer Last Name*", "Writer First Name", "Writer IPI Name Number", "Writer Role Code*", "Publisher Name", "Publisher IPI Number*", "Collection Share*", "Recording Title", "Recording Artist Name", "Something New*"], found = R.template([[["Notes"]], [["Bulk Work Registration"], heads]]);
  assert.deepEqual(found.unknown, ["Something New*"]); assert.equal(R.template([[["Title", "Artist"]]]), null);
  const { files, left } = R.bulk(found, { ...sheet, songs: [sheet.songs[0], song("HARBOUR", [{ ...ana, share: 100 }]), song("=cmd()", [{ ...ana, share: 100 }]), song("Half", [ana]), song("Not mine", [{ ...bo, role: "C", share: 100 }])] });
  assert.deepEqual(left, ["HARBOUR", "Half", "Not mine"]); assert.equal(files.length, 1); assert.deepEqual(files[0].split("\n").map(row => row.split("\t").slice(0, 10)), [["Harbour", "", "T0345246801", "Rossi", "Ana", "00123456789", "CA", "Rossi Songs", "00987654321", "60"], ["", "", "", "Lee", "Bo", "", "A", "", "", ""], ["'=cmd()", "", "", "Rossi", "Ana", "00123456789", "CA", "Rossi Songs", "00987654321", "100"]]);
  assert.equal(R.bulk(found, { ...sheet, songs: Array.from({ length: 301 }, (_, i) => song(`Song ${i}`, [{ ...ana, share: 100 }])) }).files.length, 2);

  // The extension: only these fields, and only labels it knows.
  const held = facts.royalty({ me: { ...me, ssn: "1" }, answers: all, songs: [...sheet.songs, song("Solo", [{ ...ana, share: 100 }])] }); assert.deepEqual(Object.keys(held), ["me", "songs"]); assert.equal(held.me.ssn, undefined); assert.equal(facts.royalty({ me: {}, songs: [] }), null);
  const fact = (label, which) => match.royal(label, { me: held.me, song: which === undefined ? null : held.songs[which] }).fact;
  for (const [label, want] of Object.entries({ "First Name*": "first", "Legal last name": "last", "Full legal name": "name", "Stage name": "stage", "Record label name": "label", "Publisher Name": "publisher", "Writer IPI": "ipi", "Publisher IPI": "publisherIpi", "ISNI": "isni", "Member Name*": "member" })) assert.equal(fact(label), want, label);
  for (const label of ["Social Security Number", "Tax ID", "Date of birth", "Gender", "Bank account number", "Password", "Username", "Signature", "Payee first name", "Manager last name", "Street address", "IPI", "Email", "Name on account", "I agree to the terms", "Percent claimed", ""]) assert.equal(fact(label), "", label);
  for (const [label, want] of Object.entries({ "Work Title": "title", "ISRC": "isrc", "ISWC": "iswc", "Recording Artist": "artist", "Year of release": "year", "Writer last name": "writerLast" })) assert.equal(fact(label, want.startsWith("writer") ? 1 : 0), want, label);
  assert.equal(fact("Writer last name", 0), "", "two writers: which box is whose is the member's to say"); for (const label of ["Collection share", "Ownership %", "Writer role", "Co-writer last name", "Publisher share"]) assert.equal(fact(label, 1), "", label);
  assert.equal(held.me.isni, "000000012345678X"); assert.equal(match.royal("Member Name*", { me: held.me }).values[0], "Rossi Songs"); assert.equal(match.royal("Member Name*", { me: { ...held.me, publisher: "" } }).values[0], "Ana Maria Rossi");
  for (const label of ["Member type", "Phone number", "Address line 1", "City", "Postal code", "Email address"]) assert.equal(fact(label), "", `${label}: the member's own`);
  assert.equal(match.royal("Stage name", { me: { ...held.me, stage: "A, B" } }).fact, ""); assert.equal(match.royal("Band names", { me: { ...held.me, stage: "A, B" } }).values[0], "A, B");

  // Saving through /set-lists, and the watch, on one stand-in table.
  class C { constructor(i) { this.input = i; } } class GetItemCommand extends C {} class PutItemCommand extends C {} class DeleteItemCommand extends C {} class QueryCommand extends C {} class ScanCommand extends C {}
  const S = value => ({ S: String(value) }), table = new Map(), notices = new Map(), at = key => `${key.userId.S}|${key.tourId.S}`, refuse = () => { throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" }); };
  const db = { async send(command) {
    const i = command.input, v = i.ExpressionAttributeValues || {};
    if (i.TableName === "notices") { const id = `${i.Item.userEmail.S}|${i.Item.eventId.S}`; if (notices.has(id)) refuse(); notices.set(id, i.Item); return {}; }
    if (command instanceof GetItemCommand) return { Item: table.get(at(i.Key)) };
    if (command instanceof DeleteItemCommand) { table.delete(at(i.Key)); return {}; }
    if (command instanceof QueryCommand) return { Items: [...table.values()].filter(row => row.userId.S === v[":u"].S && row.tourId.S.startsWith(v[":p"]?.S || "")) };
    const old = table.get(at(i.Item)); if (v[":r"] ? old?.revision?.S !== v[":r"].S : i.ConditionExpression && old) refuse(); table.set(at(i.Item), i.Item); return {};
  } };
  const commands = { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand, ScanCommand }; let now = Date.parse("2026-12-26T10:00:00Z"), who = "member-ana-0001", n = 0, asked = [], albums = [], hold = false;
  const watch = w.createReleaseWatch({ db, commands, toursTable: "t", noticesTable: "notices", publicPartition: "epk-public", emailForUser: async id => `${id}@band.example`, paused: async () => hold, desk: () => true, clock: () => now, fetchJson: async url => { asked.push(url); return /search\/artist/.test(url) ? { data: [{ id: 7, name: "Night Shift" }, { id: 8, name: "Night Shift" }] } : /artist\/7\//.test(url) ? { data: albums } : /artist\/8\//.test(url) ? { data: [{ title: "Somebody Else", link: "https://www.deezer.com/album/99", release_date: "2026-12-25" }] } : { results: [] }; } });
  const api = m.createSetLists({ releases: watch, db, commands, authenticate: async () => who, corsHeaders: () => ({}), toursTable: "t", noticesTable: "notices", emailForUser: async id => `${id}@band.example`, newId: size => (++n).toString(16).padStart(size, "0"), clock: () => now, royaltyDesk: () => true });
  const ask = async body => { const answer = await api.handle({ headers: {}, body: body && JSON.stringify(body) }, body ? "POST" : "GET"); return { code: answer.statusCode, ...JSON.parse(answer.body) }; };
  assert.deepEqual([(await ask()).royalties, (await ask()).releaseAlerts], [null, true]); const first = await ask({ op: "royalties", sheet, revision: "" }); assert.equal(first.code, 200); assert.equal((await ask({ op: "royalties", sheet, revision: "" })).code, 409, "an old copy never writes over a newer one");
  assert.equal((await ask({ op: "royalties", sheet: { ...sheet, me: { ...me, last: "Bianchi" } }, revision: first.royalties.revision })).royalties.me.last, "Bianchi"); who = "member-other-02"; assert.equal((await ask()).royalties, null, "nobody else sees it"); who = "member-ana-0001";

  const epk = (id, owner, kit) => table.set(`epk-public|${id}`, { userId: S("epk-public"), tourId: S(id), ownerId: S(owner), plan: S(JSON.stringify(kit)) }), album = (title, date) => ({ title, link: `https://www.deezer.com/album/${title.length}${date.replace(/\D/g, "")}`, release_date: date }), bells = () => [...notices.values()].map(item => item.title.S);
  epk("e1", who, { artistName: "Night Shift", releases: ["Night Drive | 2024"], musicLinks: [{ label: "Spotify", url: "https://open.spotify.com/artist/1" }] });
  albums = [album("Night Drive", "2024-05-01"), album("Harbour", "2026-12-20"), album("Docks (Single)", "2026-12-24"), album("Later", "2027-02-01"), album("Old One", "2026-10-01")];
  assert.deepEqual(await watch.run({ deadline: 0 }), { looked: 0, sent: 0 }); assert.deepEqual(await watch.run({ deadline: Infinity }), { looked: 1, sent: 1 }); assert.deepEqual(bells(), ["Docks (Single)", "Harbour"], "every release out in the last 30 days, newest first; not older, not still to come, and not another act of that name");
  assert.ok(asked.every(url => /^https:\/\/(api\.deezer\.com|itunes\.apple\.com)\//.test(url)), "Spotify is never read"); assert.deepEqual(await watch.run({ deadline: Infinity }), { looked: 0, sent: 0 }, "once a day");
  const day = async () => { now += 86400000; return await watch.run({ deadline: Infinity }); }; assert.equal((await day()).sent, 0, "one notice a release"); albums.push(album("Docks - Single", "2026-12-24")); assert.equal((await day()).sent, 0, "the same record on another site"); albums.push(album("Pier", "2026-12-28"), album("Quay", "2026-12-27"), album("Wharf", "2026-12-26"), album("Dock Two", "2026-12-25")); assert.equal((await day()).sent, 1, "two singles on one day ring as two"); assert.deepEqual(bells().slice(2), ["Pier", "Quay", "Wharf"], "three a day at most"); assert.equal((await day()).sent, 1); assert.deepEqual(bells().slice(5), ["Dock Two"], "the rest the next day");
  albums.push(album("Silent", "2026-12-30")); assert.equal((await ask({ op: "release-alerts", on: false })).releaseAlerts, false); assert.equal((await day()).sent, 0, "switched off"); assert.equal((await ask({ op: "release-alerts", on: "x" })).code, 400); await ask({ op: "release-alerts", on: true }); hold = true; assert.equal((await day()).sent, 0, "a paused account"); hold = false;
  epk("e2", "member-new-0003", { artistName: "Night Shift", releases: [], musicLinks: [] }); await day(); assert.ok(![...notices.values()].some(item => item.userEmail.S.startsWith("member-new")), "a name alone is no proof of who it is");
  assert.deepEqual(w.releaseNoticeFields({ type: S("release"), title: S("Docks") }).title, "Docks");

  // The desk isn't on every account (owner 1 Jan 2027: "you made the royalty desk free when its not"): with nothing passed in, the
  // account plan decides, and a free account is given no sheet, saves nothing, and gets no release notice. It can still delete.
  const plan = await import("./infrastructure/auth-api/account-plan.mjs"); assert.deepEqual([plan.planOf("member-ana-0001"), plan.hasRoyaltyDesk("member-ana-0001"), { ...plan.PLAN_PRICES }], ["free", false, { free: 0, manager: 30, server: 50 }]);
  const free = m.createSetLists({ releases: watch, db, commands, authenticate: async () => who, corsHeaders: () => ({}), toursTable: "t", noticesTable: "notices", emailForUser: async id => `${id}@band.example`, newId: size => "f".repeat(size), clock: () => now });
  const shut = async body => { const answer = await free.handle({ headers: {}, body: body && JSON.stringify(body) }, body ? "POST" : "GET"); return { code: answer.statusCode, ...JSON.parse(answer.body) }; };
  const seen = await shut(); assert.deepEqual([seen.royaltyDesk, seen.royalties, seen.savedSheet.me.last, "releaseAlerts" in seen], [false, null, "Bianchi", false], "what they saved is theirs, for Download my data only");
  for (const body of [{ op: "royalties", sheet, revision: "" }, { op: "release", ref: "deezer:12" }]) { const no = await shut(body); assert.deepEqual([no.code, no.error], ["ROYALTY_DESK", "Royalties isn't open on your account."]); assert.ok(read("assets/royalties.js").includes(no.error), "the page says it in the member's language"); }
  assert.equal((await shut({ op: "royalties", clear: true })).code, 200); assert.equal((await shut()).savedSheet, null, "deleted");
  const before = notices.size, quietWatch = w.createReleaseWatch({ db, commands, toursTable: "t", noticesTable: "notices", publicPartition: "epk-public", emailForUser: async id => `${id}@band.example`, clock: () => now + 86400000 * 5, fetchJson: async url => (/artist\/7\//.test(url) ? { data: [album("Brand New", new Date(now + 86400000 * 5).toISOString().slice(0, 10))] } : { data: [], results: [] }) });
  await quietWatch.run({ deadline: Infinity }); assert.equal(notices.size, before, "no desk, no notice to fill in forms");
  assert.doesNotMatch(read("infrastructure/auth-api/index.mjs"), /create(SetLists|ReleaseWatch)\(\{[^\n]*\b(royaltyDesk|desk):/, "the live wiring takes the account plan's answer");

  // Wired in; every word in four languages; nothing kept on the device; no way to press or read more than before.
  const page = read("assets/royalties.js"), core = read("assets/royalties-core.js"), words = JSON.parse(page.match(/WORDS = (\{.*\});/)[1]), code = page.replace(/WORDS = \{.*\};/, "");
  const said = new Set([...code.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map(hit => JSON.parse(`"${hit[1]}"`))); for (const [, q, options] of code.matchAll(/: \["([^"]+)", \{([^}]+)\}\]/g)) { said.add(q); for (const [, text] of options.matchAll(/: "([^"]+)"/g)) if (!/^(ASCAP|BMI)$/.test(text)) said.add(text); }
  for (const answers of [all, { ...all, way: "songtrust" }, { ...all, admin: "yes", pro: "other" }, { ...all, us: "no" }, { wrote: "no", role: "none", us: "yes" }]) for (const row of R.plan(answers)) said.add(row.why);
  for (const id of [...Object.keys(R.ORGS), "pro"]) for (const text of R.yours(id)) said.add(text); for (const [, text] of core.matchAll(/out\.push\(\["([^"]+)"/g)) said.add(text); for (const [name] of [...R.details("soundexchange", { ...sheet, answers: all }), ...R.details("mlc", { ...sheet, answers: { ...all, pro: "bmi" } }), ...R.songRows("mlc", { ...sheet.songs[0] }, sheet), ...R.songRows("soundexchange", { ...sheet.songs[0], release: "x" }, sheet)]) if (!/^IS[RW]C$/.test(name)) said.add(name);
  for (const [, text] of read("infrastructure/auth-api/royalty-sheet.mjs").matchAll(/error: "([^"]+)"/g)) said.add(text); for (const text of said) for (const lang of ["it", "fr", "es"]) assert.ok(words[lang][text], `${lang}: ${text}`); assert.ok(said.size > 120);
  assert.doesNotMatch(page + core, /innerHTML|localStorage\.setItem|sessionStorage/); assert.doesNotMatch(page, /password"|type = "password"|birth.*createElement/);
  const index = read("infrastructure/auth-api/index.mjs"), feed = read("assets/feed-enhancements.js"), template = read("infrastructure/call-signaling/template.yaml"), eraser = read("infrastructure/auth-api/account-eraser.mjs");
  assert.match(index, /releaseWatch\.run\(/); assert.match(index, /releaseNoticeFields\(item\)/); assert.match(index, /path === "\/royalties\.html"/); assert.match(feed, /royalties\.html\?sigmund=royalties&song=/); assert.match(template, /type==='release'\)return '\/royalties\.html\?sigmund=royalties/); assert.match(eraser, /RELEASE_PARTITION/); assert.match(read("feed.html"), /id="menuRoyaltiesLink"/);
  for (const file of ["/royalties.html", "/assets/royalties.js", "/assets/royalties-core.js", "/assets/royalties.css"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file); assert.match(read("privacy.html"), /id="royalties"/); assert.match(read("assets/account-export-core.js"), /royaltySheet/);
  console.log("PASS royalties: right sign-ups, a private sheet, the artist's own parts left alone, one notice a new release");
})().catch(error => { console.error(error); process.exitCode = 1; });
