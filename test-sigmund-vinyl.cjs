"use strict";
// "vinyl tracks never go to streaming" (owner, 30 Dec 2026; docs/tasks/104-one-release-sheet.md step 0): a track kept to vinyl is never his to pick. The band names it, and he uses it.
const assert = require("node:assert/strict"), BAND = "11111111-1111-4111-8111-111111111111", zone = "America/Los_Angeles";
(async () => {
  const at = file => import(`./infrastructure/auth-api/${file}.mjs`), V = await at("sigmund-vinyl"), T = await at("sigmund-turn"), B = await at("sigmund-bench"), F = await at("sigmund-film"), O = await at("sigmund-connects");
  const RIVER = "Rust Choir - Paper Wolves - 01 Night Tram.mp3", OTHER = "Unknown Album/Red Room.mp3", MIX = "Night Tram (Club Mix).wav", MADE = "video/paper-wolves + 01 Night Tram 30s.mp4", all = [RIVER, OTHER, MIX, MADE, "Night Tramway.mp3", "Glass Teeth/Slow.mp3"];
  assert.deepEqual(V.mayUse(all, ["night tram"]), [OTHER, "Night Tramway.mp3", "Glass Teeth/Slow.mp3"]); assert.deepEqual(V.mayUse(all, ["Glass Teeth"]), all.slice(0, 5), "a record's folder"); assert.deepEqual(V.mayUse(all, []), all);
  assert.deepEqual(V.mayUse([RIVER, OTHER], ["Night Tram"], "put night tram on it"), [RIVER, OTHER], "they named it"); assert.deepEqual(V.mayUse(["Glass Teeth/Slow.mp3"], ["Glass Teeth"], "a video for glass teeth"), [], "naming the record names no track");
  // Only what they typed counts, in any step he reads, and never from a line in danger.
  const read = (raw, said, more = {}) => T.checkTurn({ next: "talk", answer: "", ...raw }, { said, now: Date.now(), zone, ...more });
  assert.deepEqual(read({ vinyl: { only: ["Night Tram", "Red Room"], off: [] } }, "night tram is only on vinyl").vinyl, { only: ["Night Tram"], off: [] }); assert.deepEqual(read({ vinyl: { only: ["it"], off: ["Night Tram"] } }, "nah put that one online", { talked: "night tram" }).vinyl, { only: [], off: ["Night Tram"] });
  for (const raw of [{}, { vinyl: { only: [], off: [] } }, { vinyl: { only: ["Night Tram"], off: [] }, worried: true }]) assert.equal(read(raw, "night tram").vinyl, undefined);
  assert.ok(T.TURN_SCHEMA.required.includes("vinyl")); assert.match(T.turnSystem("en"), /only on vinyl, or never goes to streaming/);
  // Kept, changed back, and a second mention isn't kept twice.
  const rows = new Map(), store = { list: async (_, key) => rows.has(key) ? [{ key, ...rows.get(key) }] : [], put: async (_, key, data) => { rows.set(key, data); }, take: async (_, key) => rows.delete(key) }, vinyl = V.createSigmundVinyl({ store });
  await vinyl.mark(BAND, { only: ["Night Tram"] }); await vinyl.mark(BAND, { only: ["night tram", "Paper Wolves"] }); assert.deepEqual(await vinyl.names(BAND), ["night tram", "Paper Wolves"]); await vinyl.mark(BAND, { off: ["Paper Wolves", "Night Tram"] }); assert.equal(rows.size, 0); assert.equal(V.vinylNote([]), ""); assert.match(V.vinylNote(["Night Tram"]), /Kept to vinyl.*Night Tram/);
  // In the chat: what he may choose from has no vinyl track in it, for a song under a video and for a new story alike.
  rows.set("SIGMUND#MACHINE-SEEN", { version: "0.10.0" }); let turn = null, story = null, raw = {}; const folder = [RIVER, OTHER, MADE, "Night Tram/a.jpg"].map(name => ({ name, size: 9 })), film = F.createSigmundFilm({ store, randomId: () => "a" });
  const chat = async event => { const body = JSON.parse(event.body); if (body.story) { story = body.story; return { statusCode: 200, body: JSON.stringify({ story: { say: "", scenes: [] } }) }; } if (!body.turn) return { statusCode: 200, body: "{}" }; turn = body.turn; return { statusCode: 200, body: JSON.stringify(T.checkTurn({ next: "film", answer: "", ...raw }, { said: turn.said, now: Date.now(), zone, folder: turn.folder, songs: turn.songs })) }; };
  const make = given => B.createSigmundBench({ film, vinyl, shelf: { inside: async () => folder }, as: () => ({}), chat, facebook: async () => ({ statusCode: 200, body: "{}" }), ...given }), say = (said, given = {}, talk = []) => make(given)(BAND, { do: "turn", said, zone, talk }, true);
  raw = { film: { story: true, seconds: 30, files: [] }, vinyl: { only: ["Night Tram"], off: [] } }; await say("night tram is vinyl only, make a 30 second video for the record"); assert.deepEqual(await vinyl.names(BAND), ["Night Tram"], "it counts at once");
  raw = { film: { story: true, seconds: 30, files: [] } }; await say("make a 30 second video"); assert.deepEqual(turn.songs, [OTHER]); assert.deepEqual(story.songs, [OTHER]); assert.deepEqual(turn.folder, ["Night Tram/a.jpg"], "his own video with it waits until it's asked for; a picture is no song");
  await say("make a 30 second video", {}, [{ me: false, text: "Night Tram?" }]); assert.deepEqual(story.songs, [OTHER], "his own line doesn't count"); await say("with night tram on it"); assert.deepEqual(turn.songs, [RIVER, OTHER]); assert.deepEqual(story.songs, [RIVER, OTHER]);
  await say("make a 30 second video", { vinyl: { names: async () => { throw new Error("x"); } } }); assert.deepEqual(story.songs, [], "can't be read: no song at all"); await say("make a 30 second video", { vinyl: null }); assert.deepEqual(story.songs, [RIVER, OTHER]);
  // A laptop that goes takes his films with it, never the band's rule.
  await film.shut(BAND); assert.deepEqual(await vinyl.names(BAND), ["Night Tram"]); assert.equal(O.connectsNote([]) || "", "");
  console.log("PASS vinyl: a track kept to vinyl is never picked, and used when the band names it");
})().catch(error => { console.error(error); process.exitCode = 1; });
