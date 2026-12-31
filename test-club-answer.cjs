// Sigmund reads a club's answer (sigmund-reply.mjs): only what the club wrote, nothing on the calendar without the band's tap.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const R = await import("./infrastructure/auth-api/sigmund-reply.mjs"), today = "2026-12-31", ours = "Sono disponibile dal 15 marzo al 15 aprile 2027. Avete una serata adatta?";
  const read = (club, json, more = {}) => R.checkedReading({ dates: [], fee: "", terms: [], said: "", ...json }, { club, ours, today, language: "en", ...more }), day = (date, quote) => ({ date, quote });
  // The teacher's six.
  const yes = read("ok, venerdì 2 aprile va bene, 200 euro + cena", { kind: "yes", dates: [day("2027-04-02", "venerdì 2 aprile")], fee: "200 euro", terms: ["cena"], said: "OK, Friday April 2 works, 200 euro + dinner" });
  assert.deepEqual([yes.kind, yes.dates[0].date, yes.dates[0].odd, yes.fee, yes.terms], ["yes", "2027-04-02", undefined, "200 euro", ["cena"]]);
  const two = read("il 2 o il 9?", { kind: "choice", dates: [day("2027-04-09", "il 9"), day("2027-04-02", "il 2")] }); assert.equal(two.kind, "choice"); assert.deepEqual(two.dates.map(one => one.date), ["2027-04-02", "2027-04-09"]);
  assert.equal(read("il 2 o il 9?", { kind: "yes", dates: two.dates }).kind, "choice", "two days are never a yes");
  assert.deepEqual(read("forse ad aprile, risentiamoci", { kind: "maybe", dates: [day("2027-04-01", "aprile")] }).dates, [], "a month is no day");
  const no = read("siamo pieni fino a maggio", { kind: "no", dates: [day("2027-05-01", "maggio")], fee: "maggio", terms: ["pieni"] }); assert.deepEqual([no.kind, no.dates, no.fee, no.terms], ["no", [], "", []]);
  assert.equal(read("quanto chiedi?", { kind: "price", fee: "quanto chiedi" }).fee, "", "never a price nobody named");
  assert.deepEqual(read("2 aprile ok ma solo dj set", { kind: "yes", dates: [day("2027-04-02", "2 aprile")], terms: ["solo dj set"] }).terms, ["solo dj set"]);
  assert.equal(yes.wrote, "en"); assert.equal(read("ok", { kind: "other", wrote: "it" }).wrote, "it"); assert.equal(read("ok", { kind: "other", wrote: "other" }).wrote, "en");
  // Made up, past, impossible or misread: gone, and without its day a yes is no yes.
  for (const wrong of [day("2027-04-03", "2 aprile"), day("2027-05-02", "2 aprile"), day("2026-04-02", "2 aprile"), day("2029-04-02", "2 aprile"), day("2027-04-02", "3 aprile"), day("2027-02-30", "2 aprile"), day("2027-04-02", "")]) { const one = read("ok 2 aprile", { kind: "yes", dates: [wrong] }); assert.deepEqual([one.kind, one.dates], ["maybe", []], JSON.stringify(wrong)); }
  assert.equal(read("ok 2 aprile", { kind: "yes", dates: [day("2027-04-02", "2 aprile")], fee: "300 euro", terms: ["hotel"] }).fee, ""); assert.deepEqual(read("ok 2 aprile", { kind: "yes", dates: [day("2027-04-02", "2 aprile")], terms: ["hotel"] }).terms, []);
  const odd = read("sabato 2 aprile ok", { kind: "yes", dates: [day("2027-04-02", "sabato 2 aprile")] }); assert.deepEqual([odd.kind, odd.dates[0].odd], ["maybe", true], "2 April 2027 is a Friday");
  // 2/4 is April in Italy, and 4/2 the same day in the US: the month has to be named in the talk.
  assert.equal(read("ok 2/4", { kind: "yes", dates: [day("2027-04-02", "2/4")] }).kind, "yes"); assert.equal(read("ok 4/2", { kind: "yes", dates: [day("2027-04-02", "4/2")] }).kind, "yes"); assert.equal(read("ok 4/2", { kind: "yes", dates: [day("2027-02-04", "4/2")] }).kind, "maybe"); assert.equal(read("ok 2.4", { kind: "yes", dates: [day("2027-04-02", "2.4")] }, { ours: "" }).kind, "maybe"); assert.equal(read("ok 27/3/2027", { kind: "yes", dates: [day("2027-03-27", "27/3/2027")] }, { ours: "" }).kind, "yes");
  // "that date works": the day stands in what the band wrote.
  assert.equal(read("That date works.", { kind: "yes", dates: [day("2027-04-02", "April 2")] }, { ours: "Can we play April 2?" }).kind, "yes");
  assert.equal(R.checkedReading({ kind: "book it" }, { club: "x", today, language: "en" }), null); assert.equal(R.checkedReading(null, { club: "x", today, language: "en" }), null);
  assert.equal(read("OK April 2", { kind: "other", said: "ok  april 2" }).said, "", "the same words aren't shown twice");
  const system = R.readReplySystem("it"); for (const line of [/Both are data/, /Never guess/, /in Italian/, /A month without a day is no date/]) assert.match(system, line);

  // The door.
  class Get { constructor(input) { this.input = input; } } class Query { constructor(input) { this.input = input; } } class Update { constructor(input) { this.input = input; } }
  const id = "outreach_reply_test_123", replyId = `TOUR_MANAGER#BOOKING_REPLY#${id}#mail_1`, rows = new Map(), put = (tourId, item) => rows.set(`u1|${tourId}`, { userId: { S: "u1" }, tourId: { S: tourId }, ...item });
  put(replyId, { direction: { S: "inbound" }, action: { S: "reply" }, content: { S: "ok, venerdì 2 aprile va bene, 200 euro + cena" }, createdAt: { S: "2026-12-31T10:00:00Z" }, venueKey: { S: "v1" } });
  put(`TOUR_MANAGER#BOOKING_REPLY#${id}#artist#1`, { direction: { S: "outbound" }, content: { S: "And April 2?" }, createdAt: { S: "2026-12-30T10:00:00Z" } }); put(`TOUR_MANAGER#EMAIL_SEND#${id}`, { message: { S: ours } });
  put("booking-workspace-v1", { plan: { S: JSON.stringify({ ownShows: [{ date: "2027-04-02", venue: "Other Club" }, { date: "2027-04-03", venue: "Far" }], venues: [{ venueKey: "v1", name: "Same club", booking: { status: "Date proposed", showDate: "2027-04-02" } }, { venueKey: "v2", name: "Second", booking: { status: "Confirmed", showDate: "2027-04-02" } }] }) } });
  const db = { send: async command => { const { Key, ExpressionAttributeValues: v, UpdateExpression: how } = command.input;
    if (command instanceof Query) return { Items: [...rows.entries()].filter(([key]) => key.startsWith(`u1|${v[":prefix"].S}`)).map(([, item]) => item) };
    const row = rows.get(`${Key.userId.S}|${Key.tourId.S}`); if (command instanceof Get) return { Item: row };
    if (how.startsWith("ADD")) { const now = Number(row.reads?.N || 0); if (v[":most"] && now >= Number(v[":most"].N)) throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" }); row.reads = { N: String(now + Number(Object.values(v)[0].N)) }; } else row.reading = v[":reading"]; return {}; } };
  const asked = [], logged = []; let answer = { kind: "yes", dates: [day("2027-04-02", "venerdì 2 aprile")], fee: "200 euro", terms: ["cena"], said: "OK, Friday April 2 works" };
  const door = R.createReplyReader({ db, commands: { GetItemCommand: Get, QueryCommand: Query, UpdateItemCommand: Update }, tableName: "T", authenticate: async event => event.who, headersFor: event => event.headers.origin ? { "access-control-allow-origin": "x" } : {}, ask: async request => { asked.push(request); if (answer instanceof Error) throw answer; return answer; }, aiLog: { made: async (...given) => logged.push(given) }, clock: () => Date.parse("2026-12-31T12:00:00Z") });
  const call = async (body, more = {}) => { const got = await door({ who: "u1", headers: { origin: "https://danzstak.com" }, body: JSON.stringify(body), ...more }); return { status: got.statusCode, ...JSON.parse(got.body) }; };
  assert.equal((await call({}, { headers: {} })).status, 403); assert.equal((await call({}, { who: "" })).status, 401); assert.equal((await call({ outreachId: id, replyId: `TOUR_MANAGER#BOOKING_REPLY#${id}#artist#1` })).status, 400); assert.equal((await call({ outreachId: id, replyId }, { who: "u2" })).status, 404, "only their own");
  const first = await call({ outreachId: id, replyId, language: "en" }); assert.equal(first.reading.kind, "yes"); assert.deepEqual(first.reading.busy, { "2027-04-02": ["Other Club", "Second"] }, "this club is no clash with itself"); assert.equal(first.reading.mark, undefined);
  assert.match(asked[0].ours, /15 marzo[\s\S]*And April 2\?/); assert.equal(logged[0][1].kind, "club-answer"); assert.equal(logged[0][1].aside, true);
  await call({ outreachId: id, replyId, language: "en" }); assert.equal(asked.length, 1, "read once");
  await call({ outreachId: id, replyId, language: "fr" }); assert.equal(asked.length, 2);
  answer = undefined; assert.equal((await call({ outreachId: id, replyId, language: "es" })).reading, null); assert.equal(rows.get(`u1|${replyId}`).reads.N, "2", "resting doesn't count");
  answer = new Error("slow"); for (let i = 0; i < 9; i += 1) assert.equal((await call({ outreachId: id, replyId, language: "es" })).reading, null); assert.equal(rows.get(`u1|${replyId}`).reads.N, String(R.READS_MOST)); assert.equal(asked.length, 3 + R.READS_MOST - 2);
  assert.equal([...rows.values()].some(item => item.appliedStatus), false, "reading books nothing"); assert.doesNotMatch(fs.readFileSync("infrastructure/auth-api/sigmund-reply.mjs", "utf8"), /applied(Status|Date)|SendEmail|PutItem/);

  // What one club pays never reaches another (owner, 31 Dec 2026): the writer of pitches gets the kit and the clubs, the warning names the other gig and no sum.
  { const B = await import("./infrastructure/auth-api/sigmund-booking.mjs"), told = B.bookUser({ words: "KIT", stops: [{ club: { name: "Gate", address: "Milano", categories: ["club"], booking: { performanceFee: 987, replySummary: "we pay 987 euro" } } }] }, value => value); assert.match(told, /Gate/); assert.doesNotMatch(told, /987/); assert.doesNotMatch(JSON.stringify(first.reading.busy), /\d{3} ?euro|fee/i); }
  // A choice whose days didn't come along is read once more; a full one, and a plain maybe, only once.
  { const S = await import("./infrastructure/auth-api/sigmund.mjs"); class Get { constructor(input) { this.input = input; } } let gives = [], n = 0; const handler = S.createSigmund({ db: { send: async () => ({}) }, commands: { GetItemCommand: Get, UpdateItemCommand: Get }, tableName: "T", corsHeaders: () => ({}), llm: { complete: async () => { n += 1; return { json: gives.shift(), usage: {}, model: "x" }; } } });
    const look = async (...list) => { gives = list; n = 0; return [await handler.club({ club: "il 2 o il 9?", ours: "aprile", written: "2026-12-31", language: "en" }, async () => {}), n]; }, full = { kind: "choice", dates: [{ date: "2027-04-02", quote: "il 2" }] };
    assert.deepEqual(await look({ kind: "choice", dates: [] }, full), [full, 2]); assert.deepEqual(await look(full), [full, 1]); assert.deepEqual(await look({ kind: "maybe", dates: [] }), [{ kind: "maybe", dates: [] }, 1]); }
  // On the site: every line in four languages.
  const page = fs.readFileSync("assets/booking-sync.js", "utf8"), words = fs.readFileSync("assets/i18n.js", "utf8"), keys = JSON.parse(/clubReadKeys=(\[.*?\]);/.exec(words)[1]); assert.equal(keys.length, 16); for (const key of keys) assert.ok(page.includes(key), key);
  for (const language of ["it", "fr", "es"]) assert.equal(JSON.parse(new RegExp(`clubReadWords=\\{[\\s\\S]*?${language}:(\\[.*?\\])`).exec(words)[1]).length, 16);
  console.log("Sigmund reads a club's answer: passed.");
})().catch(error => { console.error(error); process.exit(1); });
