// The second look: what the band never said goes out of a post or a film, and nothing else does (his teacher, 29 Dec 2026).
const assert = require("node:assert/strict"), path = require("node:path"), { pathToFileURL } = require("node:url");
const at = name => import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api", `${name}.mjs`)).href);
(async () => {
  const L = await at("sigmund-second-look"), { createSigmund } = await at("sigmund"), S = await at("sigmund-story");
  // Only words that really stand in the line, that the band didn't type, and a fix that brings nothing new.
  const lines = ["Tin Orchard plays Friday.", "A cold wind blows through the hall.", "Come early."], given = "Tin Orchard. Show Friday 9 pm. Come early.";
  const one = (line, what, fix = "") => [...L.wrongOf({ wrong: [{ line, what, fix }] }, lines, given)];
  assert.deepEqual(one(2, "cold wind"), [[1, ""]]); assert.deepEqual(one(2, "warm wind"), [], "not in that line"); assert.deepEqual(one(3, "early"), [], "they typed it"); assert.deepEqual(one(9, "cold"), []); assert.deepEqual(one(2, ""), []);
  assert.deepEqual(one(2, "cold wind", "Doors at 7."), [[1, ""]], "no number of its own"); assert.deepEqual(one(2, "cold wind", "Friday, 9 pm."), [[1, "Friday, 9 pm."]]); assert.deepEqual(one(2, "cold wind", "See https://x.test"), [[1, ""]]);
  assert.deepEqual([...L.wrongOf({ wrong: [{ line: 2, what: "cold wind", fix: "" }] }, lines, given, lines[1])], [], "it stood in the post they already saw"); assert.deepEqual([...L.wrongOf(null, lines, given)], []);
  assert.equal(L.putRight("Tin Orchard plays Friday.\nA cold wind blows. Come early.\nRust.\n\nDoors 9.", [], 0, new Map([[1, ""], [3, ""]])), "Tin Orchard plays Friday.\nCome early.\n\nDoors 9."); assert.equal(L.putRight("One. Two.", [], 4, new Map([[5, "$& three."]])), "One. $& three.");

  // The first live run, 30 Dec 2026: a fix never says what another line says, and what they asked for stays named.
  const fixed = (list, wrong, more) => [...L.wrongOf({ wrong }, list, "Tin Orchard, a duo from Yuma. They rehearse above a laundry. The singer welds her own mic stands. Rust Song.", "", more)];
  const two = ["Our singer welds her own mic stands.", "We rehearse above a laundry.", "The spin cycle keeps time for us."]; for (const fix of ["We rehearse above a laundry.", "Yes, we rehearse up there.", "Above a laundry. We rehearse there."]) assert.deepEqual(fixed(two, [{ line: 3, what: "keeps time for us", fix }]), [[2, ""]], fix);
  assert.deepEqual(fixed(["Sparks on the floor.", "Sparks in the van."], [{ line: 1, what: "Sparks", fix: "A duo from Yuma." }, { line: 2, what: "Sparks", fix: "A duo from Yuma." }]), [[0, "A duo from Yuma."], [1, ""]], "two fixes don't say the same");
  assert.deepEqual(fixed(["Sparks on the floor.", "A duo from Yuma."], [{ line: 1, what: "Sparks", fix: "A duo from Yuma." }], { post: [0, 1] }), [[0, "A duo from Yuma."]], "another post may say it too");
  const reel = ["Rust Song, off the barn floor.", "A duo from Yuma.", "Rust Song, loud as rain."], ends = { subject: "make a video for rust song", ends: [0, 2] };
  assert.deepEqual(fixed(reel, [{ line: 1, what: "off the barn floor", fix: "Tin Orchard, from Yuma." }, { line: 3, what: "loud as rain", fix: "Rust Song. Tin Orchard." }], ends), [[2, "Rust Song. Tin Orchard."]], "the first line keeps the song's name");
  assert.deepEqual(fixed(["Our singer sleeps on steel.", "A duo from Yuma."], [{ line: 1, what: "sleeps on steel", fix: "" }], { subject: "something about our singer" }), [], "the only line about it stays");

  // The whole way: one look after the last draft, and the post goes on when the look fails, is late or finds nothing.
  let now = 1.8e12, post = "", look = null, scenes = null; const sent = [], llm = { complete: async request => { sent.push(request); if (request.schema === L.LOOK_SCHEMA) { if (look instanceof Error) throw look; return { json: { wrong: look || [] }, usage: { input: 10, output: 10 }, model: "claude-sonnet-5-6" }; } return { json: scenes ? { ideas: [{ turn: "a", picture: "b" }, { turn: "c", picture: "d" }, { turn: "e", picture: "f" }], obvious: 1, pick: 2, say: "Here.", about: "act", title: "Rust Song", song: "", scenes } : { say: "", voice: "", posts: [{ text: post, at: "", picture: 0, plan: "" }] }, usage: { input: 10, output: 10 }, model: "claude-sonnet-5-6" }; } };
  const handler = createSigmund({ clock: () => now, db: { send: async () => ({}) }, commands: {}, authenticate: async () => "u", corsHeaders: () => ({}), tableName: "t", llm }), kit = "Tin Orchard\nduo from Yuma. Song: Rust Song, out May 5. Show: May 9, The Anchor.", ask = { want: "post our show", kit, zone: "UTC" }, write = async more => { sent.length = 0; return (await handler.post({ ...ask, ...more }, async () => {})).posts[0].text; };
  post = "Tin Orchard, The Anchor, May 9.\nWritten in a flooded cellar."; look = [{ line: 2, what: "flooded cellar", fix: "" }]; assert.equal(await write(), "Tin Orchard, The Anchor, May 9."); assert.equal(sent.length, 2); assert.match(sent[1].user, /<given>[\s\S]*Yuma[\s\S]*2\. Written in a flooded cellar/);
  look = []; assert.equal(await write(), post); look = new Error("off"); assert.equal(await write(), post); look = [{ line: 2, what: "flooded cellar", fix: "" }]; assert.equal(await write({ was: `${post}\nMore.` }), post, "a line they already saw stays");
  look = [{ line: 1, what: "Tin Orchard", fix: "" }, { line: 2, what: "flooded cellar", fix: "" }]; assert.equal(await write({ about: ["The Anchor"] }), post, "what they named is never lost");

  let seen = null; look = [{ line: 2, what: "flooded cellar", fix: "" }]; await write({ note: list => { seen = list; } }); assert.deepEqual(seen, [{ was: "Written in a flooded cellar.", now: "" }], "his teacher's test can see what went");

  // A film: the show under the song's name gets its own word, and it never gets too short.
  const draw = ["type", "wave", "pulse", "city"]; scenes = ["Rust Song.", "A duo from Yuma.", "Sand in the amps.", "Rust Song. May 9."].map((words, i) => ({ words, draw: draw[i], picture: "", logo: "" }));
  const film = async () => { sent.length = 0; return (await handler.story({ want: "a video for rust song", seconds: 15, kit }, async () => {})).scenes.map(scene => scene.words); };
  look = [{ line: 3, what: "Sand in the amps", fix: "" }, { line: 4, what: "May 9", fix: "Rust Song. Out May 5." }]; assert.deepEqual(await film(), ["Rust Song.", "A duo from Yuma.", "Rust Song. Out May 5."]); assert.match(sent.at(-1).system, /short video/);
  look = [1, 2, 3].map(line => ({ line, what: scenes[line - 1].words, fix: "" })); assert.ok((await film()).length >= S.countFor(15).least);
  assert.match(S.storySystem({ seconds: 30, kinds: ["type"] }), /only what belongs to that song/);
  console.log("PASS the second look takes out what the band never said, and nothing else");
})().catch(error => { console.error(error); process.exit(1); });
