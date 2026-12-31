"use strict";
// Sigmund lines up the run (owner 2026-12-23, docs/tasks/71-sigmund-books-it.md): the member's own unpitched clubs in route order, nights
// that don't clash, words with real facts only, one question given back on failure, and nothing sent without the member.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8");
(async () => {
  const B = await import("./infrastructure/auth-api/sigmund-booking.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  const at = { SF: [-122.42, 37.77], Bellingham: [-122.48, 48.75], Seattle: [-122.33, 47.61], Portland: [-122.68, 45.52], Salem: [-123.04, 44.94], Sacramento: [-121.49, 38.58] };
  const club = (name, more = {}) => ({ venueKey: name.toLowerCase(), name, address: `1 Main St, ${name}`, categories: ["techno"], position: at[name], booking: { status: "Not contacted" }, ...more });
  const home = { name: "Seattle", position: at.Seattle }, names = run => run.stops.map(stop => stop.club.name);

  // The owner's own criss-cross example comes out as one line down the coast, from a home at the top.
  const five = ["Portland", "Sacramento", "Bellingham", "Salem"].map(name => club(name)), run = B.planRun({ home: { name: "Vancouver", position: [-123.12, 49.28] }, from: "2027-03-01", to: "2027-03-31", clubs: five });
  assert.deepEqual(names(run), ["Bellingham", "Portland", "Salem", "Sacramento"]); const dates = run.stops.map(stop => stop.date); assert.deepEqual(dates, [...dates].sort()); assert.equal(new Set(dates).size, 4); assert.equal(dates[0], "2027-03-01");
  assert.ok((Date.parse(dates[3]) - Date.parse(dates[2])) / 86400000 >= 2, "a drive longer than one day's gets its travel day");
  for (const stop of run.stops) { assert.ok(!stop.dateEnd || !dates.includes(stop.dateEnd), "the second night is never another club's"); assert.ok(stop.dateEnd <= "2027-03-31"); }
  // Nights already taken stay taken; a club with no place or no night is said, never dropped quietly.
  const tight = B.planRun({ home, from: "2027-03-01", to: "2027-03-03", clubs: [club("Seattle"), club("Bellingham"), club("Portland"), club("Nowhere")], ownShows: [{ date: "2027-03-01" }] });
  assert.ok(!tight.stops.some(stop => stop.date === "2027-03-01")); assert.equal(tight.stops.length + tight.unplaced.length, 4); assert.equal(tight.unplaced.find(item => item.name === "Nowhere").reason, "no_place"); assert.ok(tight.unplaced.some(item => item.reason === "no_night"));
  const booked = club("Portland", { booking: { status: "Confirmed", showDate: "2027-03-05" } }), around = B.planRun({ home, from: "2027-03-01", to: "2027-03-10", clubs: [club("Salem"), club("Bellingham")], venues: [booked] });
  assert.equal(around.stops.length, 2); assert.ok(!around.stops.some(stop => stop.date === "2027-03-05" || stop.dateEnd === "2027-03-05" || stop.venueKey === "portland"), "a booked show stays and is never asked again");
  assert.ok(B.planRun({ home, from: "2027-03-01", to: "2027-03-01", clubs: [club("Sacramento")] }).error);

  const list = [club("Portland"), club("Salem", { booking: { status: "Email sent" } }), { name: "Typed in", address: "Here", booking: {} }], ask = { clubs: ["portland", "salem", "stranger", "Typed in|Here"], from: "2027-03-01", to: "2027-03-20" };
  assert.deepEqual(B.pickClubs(list, ask, "2027-01-01").clubs.map(item => item.name), ["Portland", "Typed in"], "only their own clubs, never one already pitched");
  for (const [bad, day] of [[{ ...ask, clubs: [] }], [{ ...ask, clubs: Array.from({ length: 21 }, (_, i) => `c${i}`) }], [{ ...ask, to: "2027-02-01" }], [{ ...ask, to: "2028-02-01" }], [{ ...ask, from: "nope" }], [ask, "2027-03-02"], [{ ...ask, clubs: ["salem"] }]]) assert.ok(B.pickClubs(list, bad, day || "2027-01-01").error);

  const full = { ...run, act: "Night Shift", link: "https://danzstak.com/epk.html?id=p1", words: "Night Shift, techno duo since 2019. Played Berghain in 2024." }, good = { pitch: "Night Shift is a techno duo that plays live, and has since 2019. We sold 900 tickets last year. We played Berghain in 2024.", lines: [{ club: 1, line: "Your techno nights are where our live set belongs." }, { club: 2, line: "Your 700 cap room is perfect." }, { club: 9, line: "x" }] };
  for (const language of ["en", "it", "fr", "es"]) { const out = B.writeRun(good, full, language); assert.equal(out.length, 4); for (const stop of out) { assert.ok(stop.message.includes(full.link)); assert.ok(stop.message.includes("{dates}") && stop.subject.includes("{dates}")); assert.doesNotMatch(stop.message, /900|700|\[|undefined/); assert.match(stop.message, /since 2019[\s\S]*Berghain/); assert.ok(stop.message.length < 4400); } assert.match(out[0].message, /belongs/); assert.doesNotMatch(out[1].message, /belongs/); }
  for (const bad of [null, {}, { pitch: "Too short.", lines: [] }, { pitch: "We have 5000 fans who follow us everywhere we go, always.", lines: [] }]) assert.equal(B.writeRun(bad, full, "en"), null);

  let asks = 0, answer = good, plan = full; const asked = [], me = "2b0c8a5e-1111-4222-8333-444455556666";
  const handler = S.createSigmund({ db: { send: async command => { const n = command.input.ExpressionAttributeValues; if (command.kind === "get") return { Item: { asks: { N: String(asks) } } }; if (n?.[":one"]) asks += 1; if (n?.[":n"]) asks += Number(n[":n"].N); return { Attributes: {} }; } }, commands: { GetItemCommand: class { constructor(i) { this.kind = "get"; this.input = i; } }, UpdateItemCommand: class { constructor(i) { this.input = i; } } }, tableName: "t", corsHeaders: () => ({ "access-control-allow-origin": "x" }), authenticate: async event => event.who, log: () => {}, booking: { plan: async (userId, body) => { assert.equal(userId, me); return body.clubs ? plan : { error: "Pick the clubs you want to play." }; } }, llm: { complete: async request => { asked.push(request); return { model: "m", usage: { input: 1, output: 1 }, json: answer }; } } });
  const post = async (book, who = me) => { const out = await handler({ who, headers: { origin: "x" }, requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", body: JSON.stringify({ book, language: "en" }) }); return { status: out.statusCode, data: JSON.parse(out.body) }; };
  let got = await post({ clubs: ["a"] }); assert.deepEqual([got.status, got.data.stops.length, asks], [200, 4, 1]); assert.ok(!JSON.stringify(got.data).includes("booking@"), "no address"); assert.match(asked[0].user, /1\. Bellingham/);
  answer = { pitch: "" }; got = await post({ clubs: ["a"] }); assert.deepEqual([got.status, asks], [502, 1], "a failed run gives the question back"); const before = asked.length; assert.equal((await post({})).status, 400); assert.equal((await post({ clubs: ["a"] }, "")).status, 401); assert.deepEqual([asked.length, asks], [before, 1], "a run that can't be planned costs nothing");

  const page = read("assets/stage-sigmund.js"), rest = page.replace(/WORDS = \{.*\};/, ""), words = JSON.parse(page.match(/WORDS = (\{.*\});/)[1]);
  const said = [...rest.matchAll(/(?:\bt\(|\? |: |== 1 \? )"([A-Z][^"]{2,})"/g)].map(hit => hit[1]).filter(text => !/^(English|UTC|POST|Email sent|Fran|Espa|Ital)/.test(text)); assert.ok(said.length > 35); for (const text of said) for (const lang of ["it", "fr", "es"]) assert.ok(words[lang][text], `${lang}: ${text}`);
  assert.doesNotMatch(rest, /innerHTML|localStorage\.setItem|setInterval/); assert.equal((rest.match(/danzstakSendBookingEmail/g) || []).length, 1); assert.match(rest, /send\.disabled = !approved\(\)\.length/); assert.doesNotMatch(read("infrastructure/auth-api/sigmund-booking.mjs"), /sendBookingEmail|PutItem|UpdateItem/);
  assert.match(read("booking-selections.html"), /id="stageSigmund"[\s\S]*booking-selections\.js[\s\S]*stage-sigmund\.js/); for (const file of ["/assets/stage-sigmund.js", "/assets/stage-sigmund.css"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file);
  console.log("PASS Sigmund lines up the run: route order, free nights, real facts, the member sends");
})().catch(error => { console.error(error); process.exitCode = 1; });
