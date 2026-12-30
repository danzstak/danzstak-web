"use strict";
// What a member uses, picked in the Control Panel (infrastructure/auth-api/sigmund-connects.mjs): known places by their id, others by the name the member types; saved on their
// account only, and told to Sigmund as picked, never as connected.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const C = await import("./infrastructure/auth-api/sigmund-connects.mjs"), D = await import("./infrastructure/auth-api/member-dashboard.mjs");
  const ME = "11111111-2222-3333-4444-555555555555", rows = new Map();
  assert.equal(new Set(C.CONNECTS.map(item => item.id)).size, C.CONNECTS.length, "every place once");
  for (const group of C.CONNECT_GROUPS) assert.ok(C.CONNECTS.filter(item => item.group === group).length >= 10, `${group}: plenty to pick from`);
  for (const name of ["TuneCore", "BMI", "SoundExchange", "The MLC", "SIAE", "SoundCloud", "Bandcamp"]) assert.ok(C.CONNECTS.some(item => item.name === name), name);
  assert.ok(!C.CONNECTS.some(item => /closed|\(/i.test(item.name)), "nothing that is closed");
  assert.deepEqual(C.cleanConnects(["tunecore", "tunecore", "nope", 7, null, "royalty:bmi"]), ["tunecore", "royalty:bmi"]);
  assert.deepEqual(C.cleanConnects(["own: My  Shop <b>", "own:me@band.com", "own:   ", "own:bigcartel.com/band"]), ["own:My Shop b", "own:bigcartel.com/band"], "typed ones are plain names, never an email address");
  assert.equal(C.cleanConnects(Array.from({ length: 40 }, (_, n) => `own:Place ${n}`)).length, C.OWN_MOST);
  assert.equal(C.connectsNote([]), "");
  const note = C.connectsNote(["tunecore", "instagram", "royalty:bmi", "own:Big Cartel"]);
  assert.match(note, /picked, not signed in/); assert.match(note, /Socials: Instagram\. Distributor: TuneCore\. Collects royalties through: BMI\. They also use: Big Cartel\./); assert.match(note, /never ask for a password/);
  assert.deepEqual(["https://www.instagram.com/band/", "https://band.bandcamp.com/", "https://open.spotify.com/artist/1", "https://notinstagram.com/x", "https://instagram.com.evil.test/", "javascript:alert(1)", ""].map(C.placeOf), ["instagram", "bandcamp", "spotify", "", "", "", ""]);
  assert.deepEqual(C.foundIn({ links: ["https://soundcloud.com/a", "https://soundcloud.com/b"], society: "bmi" }), ["soundcloud", "royalty:bmi"]);
  const connects = C.createSigmundConnects({ assets: async () => ({ links: ["https://open.spotify.com/artist/1", "https://tunecore.com/"], society: "other" }), store: { read: async id => rows.get(id) || null, write: async (id, value) => { rows.set(id, value); }, drop: async id => { rows.delete(id); } }, clock: () => 0 });
  const dash = D.createMemberDashboard({ readDays: async () => ({ days: [], since: "" }), addToDay: async () => {}, writeLayout: async () => assert.fail("a pick is no layout"), connects });
  assert.deepEqual(await dash.handle({ method: "POST", path: "/me/dashboard", member: ME, body: { connects: ["tunecore", "own:Big Cartel", "bad"] } }), [200, { connects: ["tunecore", "own:Big Cartel"] }]);
  assert.equal((await dash.handle({ method: "POST", path: "/me/dashboard", member: "", body: { connects: ["tunecore"] } }))[0], 401);
  const [, seen] = await dash.handle({ method: "GET", path: "/me/dashboard", member: ME, query: { connects: "1" } });
  assert.deepEqual(seen.connects.found, ["spotify"], "offered, not added"); assert.deepEqual(seen.connects.mine, ["tunecore", "own:Big Cartel"]); assert.equal(seen.connects.list.length, C.CONNECTS.length);
  assert.deepEqual((await dash.handle({ method: "GET", path: "/me/dashboard", member: ME.replace("1", "2"), query: { connects: "1" } }))[1].connects.mine, [], "nobody else's");
  await dash.handle({ method: "POST", path: "/me/dashboard", member: ME, body: { connects: [] } }); assert.equal(rows.size, 0, "nothing picked: no record");
  assert.equal("connects" in (await dash.dashboard(ME, 30)), false, "the numbers never wait for it");
  const slow = C.createSigmundConnects({ assets: () => { throw new Error("x"); }, store: { read: async () => ({ picks: ["tidal"] }) } }); assert.deepEqual((({ mine, found }) => ({ mine, found }))(await slow.view(ME)), { mine: ["tidal"], found: [] }, "a kit that can't be read takes nothing away");
  // "sigmund server should know the connnections that sigmund has from danzstk": the same picks stand in his chat on the laptop and phone (fromDesk), in Ask Sigmund and the browser helper, and in the posts he writes; never among the notes on screen.
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), sent = [], saved = []; class Get { constructor(input) { this.input = input; } }
  const ai = { complete: async ask => { sent.push(ask); return { json: { answer: "Ok.", sources: [], confidence: "likely", form: 0, mark: "", gap: "", posts: [], ideas: [], music: true, search: "", site: { kind: "none" }, notes: [], help: [], courses: [], now: false, later: [], desk: false }, usage: {} }; } };
  const memory = { history: async () => [], notes: async () => [{ id: "abc", text: "Plays bass", at: "2026-12-01" }], savedList: async () => [], save: async () => {}, addNotes: async (id, list) => { saved.push(...list); return []; }, dropNotes: async () => {}, addLater: async () => {}, cachedSearch: async () => null, saveSearch: async () => {} };
  let picks = async () => C.connectsNote(["tunecore"]); const handler = S.createSigmund({ db: { send: async () => ({}) }, commands: { GetItemCommand: Get, UpdateItemCommand: Get }, authenticate: async () => ME, corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "T", log: () => {}, memory, uses: id => { assert.equal(id, ME); return picks(); }, answerLlm: ai, llm: ai });
  const ask = async (flag, body) => { sent.length = 0; const out = await handler({ ...flag, headers: { origin: "https://danzstak.com" }, requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", body: JSON.stringify({ language: "en", ...body }) }); return { status: out.statusCode, all: sent.map(one => JSON.stringify(one.user)).join("\n") }; };
  for (const [flag, body, where] of [[{ fromDesk: true }, { question: "how do my songs get on streaming services", table: {} }, "Sigmund Server"], [{}, { question: "how do my songs get on streaming services" }, "Ask Sigmund and the helper"], [{ fromFacebook: true }, { posts: { want: "one post about the record", zone: "America/Los_Angeles" } }, "a post"]]) {
    const got = await ask(flag, body); assert.match(got.all, /Distributor: TuneCore\./, where); assert.match(got.all, /Plays bass/, where);
  }
  picks = async () => { throw new Error("down"); }; assert.match((await ask({}, { question: "how do my songs get on streaming services" })).all, /Plays bass/, "unread picks take nothing else away");
  const js = fs.readFileSync("assets/dashboard.js", "utf8"), words = [...js.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map(match => match[1]);
  for (const text of ["Connect Sigmund", "Add what you use", "Socials", "Royalties", "A label does it", "Not on the list? Type its name or web address.", "Checking…", "Pick your page"]) for (const lang of ["it", "fr", "es"]) assert.ok(js.split(`    ${lang}: {`)[1].split("\n")[0].includes(`"${text}": "`), `${lang}: ${text}`);
  assert.ok(words.length > 20);
  for (const line of ["I use TuneCore. How do I connect it to you?", "how do i connect my socials", "can you connect to bandcamp", "Uso TuneCore. Come lo collego?", "uso distrokid, como lo conecto", "comment relier mon SoundCloud"]) assert.equal(C.asksToConnect(line), true, line);
  for (const line of ["how do I connect with venues in Portland", "is my distributor any good", "write a post about the new ep", "my mic won't connect", "what's a fair split with a label"]) assert.equal(C.asksToConnect(line), false, line);
  assert.match(C.connectKnowledge(), /"Connect Sigmund", they tap "Add what you use"/); assert.match(C.connectKnowledge(), /no sign-in/); assert.match(C.connectKnowledge(), /streams report there and add the file in Music HQ, My Numbers/); assert.match(C.connectKnowledge(), /Spotify's and YouTube's numbers stay on My Numbers/); assert.match(C.connectKnowledge(), /never ask for a password/i);
  assert.match(require("node:fs").readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8"), /signedIn && asksToConnect\(question\) && connectKnowledge\(\)/);
  console.log("PASS What a member uses: known places, their own, saved on their account, told as picked and never as connected");
})().catch(error => { console.error(error); process.exitCode = 1; });
