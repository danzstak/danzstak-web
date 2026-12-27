"use strict";
// Found live 2026-12-23: Sigmund said "couldn't open that page" for every press kit made on DanzStak, because the page is
// drawn in the browser. He reads the published kit itself; private and unpublished kits, emails and phones never reach him.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const E = await import("./infrastructure/auth-api/epk-words.mjs");
  for (const [url, id] of [["https://danzstak.com/e/eroticon-epk2", "eroticon-epk2"], ["https://www.danzstak.com/e/abc/", "abc"], ["https://danzstak.com/epk.html?id=abc-1", "abc-1"], ["https://danzstak.com/e/abc#token=" + "a".repeat(64), ""], ["https://danzstak.com/epk.html?share=abc", ""], ["https://danzstak.com.evil.example/e/abc", ""], ["https://danzstak.com/feed.html", ""], ["https://band.example/e/abc", ""], ["nope", ""]]) assert.equal(E.danzstakEpkId(url), id, url);
  const kit = { artistName: "Night Shift", hometown: "Oakland", shortPitch: "Fast punk.", bio: "Since 2019. Write to us@band.example.", releases: ["Signal Lost, LP, 2024"], musicLinks: [{ label: "Signal Lost", url: "https://nightshift.bandcamp.com/album/x" }], media: [{ role: "press-photo", url: "https://cdn.example/secret-signed" }], bookingName: "Ana", bookingEmail: "ana@band.example", bookingPhone: "+15550000" };
  const text = E.epkWords(kit);
  assert.match(text, /Night Shift[\s\S]*Fast punk[\s\S]*Signal Lost, LP, 2024[\s\S]*nightshift\.bandcamp\.com[\s\S]*1 press photo[\s\S]*a name, an email, a phone/);
  assert.doesNotMatch(text, /@band|5550000|secret-signed/, "no email, phone or signed link"); assert.match(text, /Not on this kit: press quotes/);
  const asked = [], read = E.withDanzstakEpks(async url => { asked.push(url); return { ok: true, text: "web" }; }, async id => id === "night-shift" ? kit : null);
  assert.match((await read("https://danzstak.com/e/night-shift")).text, /Night Shift/); assert.equal((await read("https://danzstak.com/e/not-published")).ok, false);
  assert.equal((await read("https://band.example/epk")).text, "web"); assert.deepEqual(asked, ["https://band.example/epk"], "only other sites are opened as pages");
  // The server's own line, run through Sigmund himself. A reader handed over bare was called with no address, so on the live
  // site he never opened a page, a kit or any other, while tests that built their own reader passed (found 2026-12-23).
  const line = /^  readPage: (.+),$/m.exec(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"))[1], opened = [];
  const site = async url => { opened.push(url); return { ok: true, title: "Rates", text: "The Night Shift room holds 420 people." }; };
  const readPage = new Function("withDanzstakEpks", "safeFetchPage", "publishedKit", `let sigmundPages = null; return ${line};`)(E.withDanzstakEpks, () => site, async id => id === "night-shift" ? kit : null);
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), GetItemCommand = class {}, UpdateItemCommand = class {}, asked2 = [], logs = [];
  const llm = { async complete(request) { asked2.push(request); return { json: { text: "Nice fonts.", kind: "industry", search: "Night Shift room capacity", answer: "It holds 420 [1].", confidence: "high", sources: [1] }, model: "claude-sonnet-5-5", usage: { input: 10, output: 10 } }; } };
  const make = reader => S.createSigmund({ db: { send: async () => ({}) }, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async () => null, corsHeaders: () => ({}), tableName: "Tours", llm: async () => llm,
    search: async () => ({ search: async () => [{ title: "Rates", url: "https://room.example/rates", snippet: "A room." }] }), readPage: reader, log: (message, details) => logs.push([message, details]) });
  const roast = await make(readPage).draft({ task: "epk_roast", url: "https://danzstak.com/e/night-shift", brief: {}, language: "en" });
  assert.equal(roast.status, 200, "a DanzStak kit is roasted"); assert.match(JSON.stringify(asked2.at(-1)), /Fast punk/, "from its own words"); assert.deepEqual(opened, []);
  assert.equal((await make(readPage).draft({ task: "epk_roast", url: "https://band.example/epk", brief: {}, language: "en" })).status, 200); assert.deepEqual(opened, ["https://band.example/epk"]);
  assert.equal((await make(readPage).draft({ task: "epk_roast", url: "https://danzstak.com/e/not-published", brief: {}, language: "en" })).status, 422);
  asked2.length = 0; const said = await make(readPage).answer({ question: "How many people does the Night Shift room hold?", language: "en" });
  assert.equal(said.status, 200); assert.match(JSON.stringify(asked2), /holds 420 people/, "an answer reads the page it found, not only the search's snippet");
  assert.equal(logs.find(([message]) => message === "sigmund answer")[1].pagesRead, 1);
  // "Roast this EPK" in the member's own chat: his saved EPKs by id, published or not; one question each, given back on a failure.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), store = new Map([["me/EPK#aaaaaaaaaa", { ...kit, bookingEmail: "ana@band.example" }]]), looked = [];
  const epks = { redesigns: { status: async () => ({ owned: false, usesLeft: 3, nextAt: "", totalCents: 630 }) }, list: async userId => userId === "me" ? [{ id: "aaaaaaaaaa", label: "", artistName: "Night Shift", published: false, updatedAt: "" }] : [], words: async (userId, id) => { looked.push(`${userId}/${id}`); const found = store.get(`${userId}/EPK#${id}`); return found ? { name: "Night Shift", text: E.epkWords(found) } : null; } };
  let used = 0, broken = false; const db = { async send(command) { if (/used < gifted/.test(command.input?.ConditionExpression || "")) throw Object.assign(new Error("no gift"), { name: "ConditionalCheckFailedException" }); const values = command.input?.ExpressionAttributeValues; if (values?.[":cap"]) { if (used >= 2) throw Object.assign(new Error("cap"), { name: "ConditionalCheckFailedException" }); used += 1; } else if (values?.[":n"]) used += Number(values[":n"].N); return {}; } };
  class Get { constructor(input) { this.input = input; } } class Update { constructor(input) { this.input = input; } }
  const mine = userId => S.createSigmund({ db, commands: { GetItemCommand: Get, UpdateItemCommand: Update }, authenticate: async () => userId, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), tableName: "Tours", epks, dailyAsks: 2, log: () => {},
    llm: async () => ({ complete: async request => { asked2.push(request); if (broken) throw new Error("down"); return { json: { text: "Nice fonts." }, model: "claude-sonnet-5-5", usage: { input: 1, output: 1 } }; } }) });
  const go = async (userId, method, body, query) => { const out = await mine(userId)({ requestContext: { http: { method } }, rawPath: method === "GET" ? "/sigmund" : "/sigmund/chat", queryStringParameters: query, headers: { origin: "https://danzstak.com" }, body: body && JSON.stringify(body) }); return { status: out.statusCode, ...JSON.parse(out.body) }; };
  assert.deepEqual((await go("me", "GET", null, { epks: "1" })).epks.map(epk => [epk.id, epk.published]), [["aaaaaaaaaa", false]]); assert.equal(used, 0, "looking costs nothing");
  asked2.length = 0; const roasted = await go("me", "POST", { roast: "aaaaaaaaaa", question: "Roast my EPK: Night Shift", language: "en" });
  assert.deepEqual([roasted.status, roasted.answer, used], [200, "Nice fonts.", 1]); assert.match(asked2[0].system, /Never joke about anyone's looks/); assert.match(asked2[0].user, /Fast punk/); assert.doesNotMatch(asked2[0].user, /ana@band/);
  assert.equal((await go("other", "POST", { roast: "aaaaaaaaaa" })).status, 404, "never someone else's EPK"); assert.equal(looked.at(-1), "other/aaaaaaaaaa"); assert.equal(used, 1);
  broken = true; assert.equal((await go("me", "POST", { roast: "aaaaaaaaaa" })).status, 502); assert.equal(used, 1, "a failed roast isn't counted"); broken = false;
  used = 2; assert.equal((await go("me", "POST", { roast: "aaaaaaaaaa" })).status, 429);
  assert.match(index, /Key: \{ userId: \{ S: userId \}, tourId: \{ S: epkRecordId\(epkId\) \} \}, ConsistentRead: true \}\)\), kit = epkKitOf\(Item\)/, "read from the member's own records"); assert.match(index, /epkWords\(epkForViewer\(kit, true\)\)/, "as a visitor would see it");
  const panel = fs.readFileSync("assets/sigmund.js", "utf8"), asks = new Function(`${/const ROAST_ASK = [\s\S]*?\)\*\$"\);/.exec(panel)[0]} ${/const plainAsk = [^\n]+/.exec(panel)[0]} return text => ROAST_ASK.test(plainAsk(text));`)();
  for (const text of ["Roast this EPK", "roast my epk", "Can you roast my press kit?", "Fai a pezzi il mio EPK", "Charrie mon EPK", "Critica mi EPK con humor"]) assert.equal(asks(text), true, text);
  for (const text of ["What is a roast?", "Make my EPK", "Roast my band", "How do I send my EPK?", "Critica musicale: come si scrive?"]) assert.equal(asks(text), false, text);
  console.log("Sigmund reads press kits made on DanzStak: the published words, never a private kit, an email, a phone or a signed link.");
})().catch(error => { console.error(error); process.exit(1); });
