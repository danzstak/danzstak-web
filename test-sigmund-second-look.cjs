// The second look: what the band never said goes out of a post or a film, and nothing else does (his teacher, 29 Dec 2026).
const assert = require("node:assert/strict"), path = require("node:path"), { pathToFileURL } = require("node:url");
const at = name => import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api", `${name}.mjs`)).href);
(async () => {
  const L = await at("sigmund-second-look"), { createSigmund } = await at("sigmund"), S = await at("sigmund-story");
  // Only words that really stand in the line, and that the band didn't type. It takes out; it can't write.
  const lines = ["Tin Orchard plays Friday.", "A cold wind blows through the hall.", "Come early."], given = "Tin Orchard. Show Friday 9 pm. Come early.", one = (line, what, kept) => [...L.wrongOf({ wrong: [{ line, what, fix: "Snow falls." }] }, lines, given, kept)];
  assert.deepEqual(one(2, "cold wind"), [1]); assert.deepEqual(one(2, "warm wind"), [], "not in that line"); assert.deepEqual(one(3, "early"), [], "they typed it"); assert.deepEqual(one(9, "cold"), []); assert.deepEqual(one(2, ""), []); assert.deepEqual(one(2, "cold wind", lines[1]), [], "it stood in the post they already saw"); assert.deepEqual([...L.wrongOf(null, lines, given)], []);
  // The press kit's words about the band, under a new record: they go, unless the band said them of it.
  const sound = (sound, said) => [...L.wrongOf({ wrong: [{ line: 1, what: "Cold drums", sound }] }, ["Cold drums. Hard focus."], "Seattle act. Cold drums. Hard focus.", "", said)];
  assert.deepEqual([sound(true, "write a post about the new ep"), sound(true, "the ep is cold drums. hard focus."), sound(false, "write a post about the new ep")], [[0], [], []]); assert.match(L.lookSystem({}), /and not about that one/);
  assert.deepEqual(Object.keys(L.LOOK_SCHEMA.properties.wrong.items.properties), ["line", "what", "sound"]); assert.match(L.lookSystem({}), /You write nothing yourself/);
  assert.equal(L.takenOut("Tin Orchard plays Friday.\nA cold wind blows. Come early.\nRust.\n\nDoors 9.", 0, new Set([1, 3])), "Tin Orchard plays Friday.\nCome early.\n\nDoors 9."); assert.equal(L.takenOut("One. Two.", 4, new Set([5])), "One.");
  // Does the rest stand? Two lines, three in a film, and the name they asked for where it was.
  assert.equal(L.stands(["a line", "b line", "c line"], ["a line", "b line"]), true); assert.equal(L.stands(["a line", "b line"], ["a line"]), false); assert.equal(L.stands(["a line"], ["a line"]), true);
  const reel = ["Rust Song.", "A duo.", "From Yuma.", "Rust Song. Loud."]; assert.equal(L.stands(reel, reel.slice(0, 3), "make a video for rust song", true), false, "the song's name is gone from the end"); assert.equal(L.stands(reel, [reel[0], reel[1], reel[3]], "make a video for rust song", true), true);
  assert.equal(L.stands(["Our singer sleeps on steel.", "A duo.", "Yuma."], ["A duo.", "Yuma."], "something about our singer"), false);

  // The whole way: one look after the last draft, and the post goes on when the look fails, is late or finds nothing.
  let now = 1.8e12, post = "", look = null, scenes = null, named = ""; const sent = [], llm = { complete: async request => { sent.push(request); if (request.schema === L.LOOK_SCHEMA) { if (look instanceof Error) throw look; return { json: { wrong: look || [] }, usage: { input: 10, output: 10 }, model: "claude-sonnet-5-6" }; } return { json: scenes ? { ideas: [{ turn: "a", picture: "b" }, { turn: "c", picture: "d" }, { turn: "e", picture: "f" }], obvious: 1, pick: 2, say: "Here.", about: "act", title: "Rust Song", named, song: "", scenes } : { say: "", voice: "", posts: [{ text: post, at: "", picture: 0, plan: "" }] }, usage: { input: 10, output: 10 }, model: "claude-sonnet-5-6" }; } };
  const handler = createSigmund({ clock: () => now, db: { send: async () => ({}) }, commands: {}, authenticate: async () => "u", corsHeaders: () => ({}), tableName: "t", llm }), kit = "Tin Orchard\nduo from Yuma. Song: Rust Song, out May 5. Show: May 9, The Anchor, doors 8.", ask = { want: "post our show", kit, zone: "UTC" }, write = async more => { sent.length = 0; return (await handler.post({ ...ask, ...more }, async () => {})).posts[0].text; };
  // Answers in order: a draft, a look, and when the rest doesn't stand one more of each.
  const base = "Tin Orchard, The Anchor, May 9.\nDoors 8.", cellar = [{ line: 3, what: "flooded cellar" }];
  post = `${base}\nWritten in a flooded cellar.`; look = cellar; assert.equal(await write(), base); assert.equal(sent.length, 2, "what is left stands: nothing is written again"); assert.match(sent[1].user, /<given>[\s\S]*Yuma[\s\S]*3\. Written in a flooded cellar/);
  look = []; assert.equal(await write(), post); assert.equal(sent.length, 2); look = new Error("off"); assert.equal(await write(), post); look = cellar; assert.equal(await write({ was: `${post}\nMore.` }), post, "a line they already saw stays");
  let seen = null; await write({ note: list => { seen = list; } }); assert.deepEqual(seen, ["Written in a flooded cellar."], "his teacher's test can see what went");
  // Too little left: the writer once more, told what to leave out; the new one is looked at too.
  const turns = list => { let n = 0; const old = llm.complete; llm.complete = async request => { const [text, wrong] = list[Math.min(list.length - 1, Math.floor(n / 2))]; n += 1; post = text; look = wrong; return old(request); }; return () => { llm.complete = old; }; };
  let back = turns([["Tin Orchard, May 9.\nWritten in a flooded cellar.", [{ line: 2, what: "flooded cellar" }]], [base, []]]); assert.equal(await write(), base); assert.equal(sent.length, 4); assert.match(sent[2].user, /<again>The artist never gave you this[^<]*flooded cellar/); back();
  back = turns([["Tin Orchard, May 9.\nWritten in a flooded cellar.", [{ line: 2, what: "flooded cellar" }]]]); assert.equal(await write(), "Tin Orchard, May 9.", "wrong twice: only what is true goes"); assert.equal(sent.length, 4); back();
  assert.match((await at("sigmund-posts")).postsSystem("en", false, 0), /the act is we and our/); assert.doesNotMatch((await at("sigmund-posts")).postsSystem("en", true, 0), /the act is we and our/);

  // Not one line is true, twice: no post at all, and he asks for something real in a line he has already.
  back = turns([["Sand in the amps.", [{ line: 1, what: "Sand in the amps" }]]]); sent.length = 0; const none = await handler.post(ask, async () => {}); assert.deepEqual(none.posts, []); assert.equal(none.say, "Send me a photo and I'll write the post. No photo? Tell me what happened."); assert.equal(sent.length, 4); back();

  // A film: the show under the song's name gets its own word, and it never gets too short.
  const draw = ["type", "wave", "pulse", "city"]; scenes = ["Rust Song.", "A duo from Yuma.", "Sand in the amps.", "Rust Song. May 9."].map((words, i) => ({ words, draw: draw[i], picture: "", logo: "" }));
  const film = async () => { sent.length = 0; return (await handler.story({ want: "a video for rust song", seconds: 15, kit }, async () => {}))?.scenes.map(scene => scene.words) || null; };
  look = [{ line: 3, what: "Sand in the amps" }]; assert.deepEqual(await film(), ["Rust Song.", "A duo from Yuma.", "Rust Song. May 9."]); assert.equal(sent.length, 2); assert.match(sent.at(-1).system, /short video/);
  look = [{ line: 4, what: "May 9" }]; await film(); assert.equal(sent.length, 4, "the song's name went with the end: written once more"); assert.match(sent[2].user, /<again>The artist never gave you this[^<]*Rust Song\. May 9/);
  look = [1, 2, 3].map(line => ({ line, what: scenes[line - 1].words })); assert.equal(await film(), null, "one true line is no film, and the made-up one is not shown");
  // The name they asked for opens and closes the film, whatever he wrote; one they didn't type never does.
  look = []; named = "rust song"; scenes = ["A duo from Yuma.", "Two amps.", "One stage.", "See you there."].map((words, i) => ({ words, draw: draw[i], picture: "", logo: "" }));
  const open = await film(); assert.equal(open[0], "Rust Song"); assert.equal(open.at(-1), "Rust Song."); assert.ok(open.includes("A duo from Yuma.") && open.length <= S.countFor(15).most); assert.equal(new Set(open).size, open.length);
  named = "Glass Road"; assert.ok(!(await film()).join(" ").includes("Glass Road")); named = "";
  assert.equal(S.askedFor("Wrong Floor", "make a video for wrong floor"), "Wrong Floor"); assert.equal(S.askedFor("", "a promo video"), ""); assert.deepEqual(S.withName([{ words: "Wrong Floor." }], "Wrong Floor", 4).length, 1);
  assert.match(S.storySystem({ seconds: 30, kinds: ["type"] }), /only what belongs to that song/);
  console.log("PASS the second look takes out what the band never said, and nothing else");
})().catch(error => { console.error(error); process.exit(1); });
