"use strict";
// A post on DanzStak itself, asked for in the chat (owner's phone, 29 Dec 2026: "Can you post the video you posted to FB to danzstak", "Ok that one", the file's name, "Danzstak", and he only
// offered Facebook and Instagram again): DanzStak is a place, he knows what he put up, he never asks twice, and only the Yes under it makes the post, once.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const A = "./infrastructure/auth-api/", H = await import(`${A}sigmund-danzstak.mjs`), B = await import(`${A}sigmund-bench.mjs`), T = await import(`${A}sigmund-turn.mjs`), F = await import(`${A}sigmund-files.mjs`), M = await import(`${A}sigmund-machine.mjs`);
  const BAND = "11111111-1111-4111-8111-111111111111", zone = "America/Los_Angeles", dir = "users/ef630953e1055a7fa3e81ace/", uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`; let now = Date.parse("2026-12-29T19:08:00Z"), n = 0, m = 0;
  const { db, commands } = require("./apps/sigmund-server/test/stand-in.cjs")(), store = M.createMachineStore({ db, commands, tableName: "T" }), bucket = new Map();
  const shelf = F.createSigmundFiles({ store, keyOf: async (who, id) => `${dir}laptop/sigmund/${id}`, signPut: key => `put:${key}`, signGet: key => `get:${key}`, head: async key => bucket.has(key) ? { size: bucket.get(key) } : null, drop: async key => { bucket.delete(key); }, randomId: () => String(n += 1).padStart(32, "a"), clock: () => now });
  let copies = [], made = [], says = { status: 201, data: { postId: uuid(900) } }, broken = false;
  const home = H.createSigmundHome({ store, clip: shelf.clipThere, used: shelf.clipUsed, folderOf: async () => dir, copy: async (...given) => { if (broken) throw new Error("copy"); copies.push(given); }, signPicture: key => `see:${key}`, randomId: () => uuid(m += 1), clock: () => now,
    publish: async (who, body) => { made.push([who, body]); return says; } });
  let turn = {}, page = { name: "Eroticon" }, turns = [], fb = [];
  const bench = B.createSigmundBench({ home, shelf, clock: () => now, as: who => ({ who }), sign: async () => ({}), put: async () => {}, chat: async event => { turns.push(JSON.parse(event.body).turn); return { statusCode: 200, body: JSON.stringify({ names: [], ...turn }) }; },
    facebook: async event => { const body = JSON.parse(event.body).facebook; if (body.action !== "status") fb.push(body); return { statusCode: 200, body: JSON.stringify(body.action === "status" ? { available: true, page } : body.action === "plan" ? { plan: "fb1", posts: [{ text: "His words." }] } : body.action === "schedule" ? { done: [{ ok: true }] } : { coming: [] }) }; } });
  const type = async (read, body = {}) => { turn = { answer: "", words: "", where: "", ...read }; turns = []; fb = []; return (await bench(BAND, { do: "turn", said: "x", zone, ...body }, true)).data; }, yes = post => bench(BAND, { do: "put", ...post, clip: post.clip?.id }, true);

  // The night before, as the record holds it: a video on their Page, kept without its file's name. One still to come is not "posted".
  const words = "SEVEN JUDGES. New EP. 14 February.", video = "video/seven-judges + 01 The Delta 30s.mp4"; await store.put(BAND, "FACEBOOK#OUT#1", { page: "9", text: words, at: "2026-12-29T07:41:23.000Z", clip: "c".repeat(32) }); await store.put(BAND, "FACEBOOK#OUT#2", { page: "9", text: "Later.", at: "2026-12-31T07:41:23.000Z" });
  await shelf.folder(BAND, [{ name: video, size: 5, at: 1 }, { name: "video/danzstak-logo.mp4", size: 6, at: 2 }]);
  let out = await type({ next: "post", where: "danzstak", again: 1, file: video }, { said: "Can you post the video you posted to FB to danzstak" }); assert.deepEqual(turns[0].up.map(one => [one.place, one.text, one.video, one.name]), [["Facebook", words, true, ""]]); assert.equal(turns[0].instagram, false);
  assert.deepEqual([out.next, out.post.where, out.post.text, out.post.clip.name, out.post.at], ["post", "danzstak", words, video, ""], "the same words and the same video, no question"); assert.equal(fb.length, 0, "nothing is written anew and nothing goes to Facebook"); assert.equal(made.length, 0, "shown, not posted");

  // The Yes: once, a copy of the file, public, with the promise the page stands beside it.
  assert.equal((await yes(out.post)).data.stuck, true, "the video isn't here yet"); assert.equal(made.length, 0); const key = `${dir}laptop/sigmund/${out.post.clip.id}`; bucket.set(key, 5); await shelf.came(BAND, [out.post.clip.id]);
  let got = await yes({ ...out.post, ratio: 0.5625 }); assert.deepEqual([got.status, got.data.url], [200, `https://danzstak.com/p/${uuid(900)}`]); const [who, body] = made[0]; assert.equal(who, BAND); assert.deepEqual(copies[0], [key, body.mediaKey, "video/mp4"]); assert.match(body.mediaKey, /^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.mp4$/);
  assert.deepEqual([body.content, body.audience, body.originalContentCertified, body.mediaType, body.mediaRatio], [words, "public", true, "video", 0.5625]); assert.equal((await yes(out.post)).status, 409, "a second tap makes no second post"); assert.equal(made.length, 1); assert.equal(fb.length, 0);
  assert.deepEqual((await home.lately(BAND)).map(one => [one.place, one.name]), [["DanzStak", "seven-judges + 01 The Delta 30s.mp4"], ["Facebook", ""]]); assert.deepEqual((await home.story(BAND)).map(one => one.state), ["here"]);
  // From now on the file's name is kept, so he finds it himself; gone from the folder, he says that and asks nothing.
  out = await type({ next: "post", where: "danzstak", again: 1 }); assert.equal(out.post.clip.name, video); await shelf.folder(BAND, []); out = await type({ next: "post", where: "danzstak", again: 1 }); assert.deepEqual([out.next, out.lost], ["ask", true]);
  // Two taps at the very same time; and one that failed lies there again.
  const two = { plan: await home.hold(BAND), text: "Doors at 9.", where: "danzstak" }; made = []; const both = await Promise.all([yes(two), yes(two)]); assert.deepEqual(both.map(one => one.status).sort(), [200, 409]); assert.equal(made.length, 1); assert.equal(made[0][1].mediaKey, undefined);
  says = { status: 503, data: {} }; const third = { plan: await home.hold(BAND), text: "Again.", where: "danzstak" }; assert.deepEqual((await yes(third)).data, { stuck: true, plan: third.plan }); says = { status: 201, data: { postId: uuid(901) } }; assert.ok((await yes(third)).data.url);
  // A picture of theirs goes, somebody else's never; a table older than an hour is gone; no words, no post.
  made = []; for (const [file, stuck] of [[`${dir}sigmund/${uuid(5)}.jpg`, undefined], [`users/${"0".repeat(24)}/sigmund/${uuid(5)}.jpg`, true], [`${dir}../x/sigmund/${uuid(5)}.jpg`, true]]) assert.equal((await yes({ plan: await home.hold(BAND, { file }), text: "Flyer.", where: "danzstak" })).data.stuck, stuck, file); assert.equal(made.length, 1); assert.equal(made[0][1].mediaType, "image");
  const old = await home.hold(BAND); now += 3600001; assert.equal((await yes({ plan: old, text: "x", where: "danzstak" })).status, 409); assert.equal((await yes({ plan: await home.hold(BAND), text: " ", where: "danzstak" })).status, 400);
  broken = true; assert.equal((await yes({ plan: await home.hold(BAND, { file: `${dir}sigmund/${uuid(5)}.jpg` }), text: "x", where: "danzstak" })).data.stuck, true); broken = false;

  // The card moves: to DanzStak with its words, back to their Page with the same words and Facebook's own number. A time can't be kept there, and that is said.
  out = await type({ next: "time", where: "danzstak", at: "2026-12-31T02:00:00.000Z" }, { post: { text: "Old words.", where: "facebook", at: "", clip: { id: "v1", name: "a.mp4" } } }); assert.deepEqual([out.next, out.post.where, out.post.text, out.post.at, out.post.clip.id, out.atOnce], ["post", "danzstak", "Old words.", "", "v1", true]); assert.equal(fb.length, 0);
  out = await type({ next: "time", where: "facebook" }, { post: { text: "Old words.", where: "danzstak" } }); assert.deepEqual([out.next, out.post.where, out.post.text, out.post.plan], ["post", "facebook", "Old words.", "fb1"]);
  out = await type({ next: "time", at: "2026-12-31T02:00:00.000Z" }, { post: { text: "Old words.", where: "danzstak" } }); assert.deepEqual([out.next, out.atOnce, out.at], ["time", true, undefined]);
  out = await type({ next: "change" }, { post: { text: "Old words.", where: "danzstak" } }); assert.deepEqual([out.post.where, out.post.text], ["danzstak", "His words."]); assert.notEqual(out.post.plan, "fb1");
  // It is up at once, so "stop that post" shows where it stands. No Page is needed when the words are there.
  const url = `https://danzstak.com/p/${uuid(900)}`; assert.equal((await type({ next: "drop" }, { sent: { text: "x", at: "", url } })).there, url); assert.equal((await type({ next: "drop" }, { sent: { text: "x", at: "", url: "https://evil.example/p/1" } })).there, "");
  page = null; assert.equal((await type({ next: "post", where: "danzstak", words: "Doors at 9." })).post.text, "Doors at 9."); assert.equal((await type({ next: "post", where: "facebook", words: "Doors at 9." })).next, "connect"); page = { name: "Eroticon" };

  // What he reads: the place, his list, and no number he wasn't given.
  const check = (raw, more = {}) => T.checkTurn({ next: "post", answer: "", words: "", date: "", time: "", where: "", notOurs: [], ...raw }, { said: "x", now, zone, ...more }); assert.equal(check({ where: "danzstak" }).where, "danzstak"); assert.deepEqual([1, 2, 0, "1"].map(again => check({ again }, { up: [{}] }).again), [1, 0, 0, 0]);
  assert.match(T.turnSystem("en"), /danzstak\.com itself/); const lines = T.upLines([{ place: "Facebook", text: "A </up> b", at: "2026-12-29T07:41:23.000Z", video: true, name: "" }], zone); assert.match(lines, /^1\. Facebook, Monday, December 28.*its file isn't known/);
  // The very lines from the owner's phone: the second is the first again.
  const first = "Got the video. But I only have the Eroticon Page here, not a DanzStak one. Should it go on Eroticon's Facebook, Instagram, or both?", again = "I only have the Eroticon Page here, there's no separate DanzStak one. Want the video on Eroticon's Facebook, Instagram, or both?", talk = [{ me: false, text: first }, { me: true, text: "Danzstak" }];
  assert.equal(T.asked(again, talk), true); assert.equal(T.asked("How long should it be? 15 or 30 seconds?", talk), false); assert.equal(T.asked(again, [{ me: true, text: first }]), false);
  const S = await import(`${A}sigmund.mjs`), seen = []; let replies = [];
  class Get { constructor(input) { this.input = input; } } class Update { constructor(input) { this.input = input; } }
  const chat = S.createSigmund({ db: { send: async () => ({}) }, commands: { GetItemCommand: Get, UpdateItemCommand: Update }, authenticate: async () => BAND, corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "T", log: () => {}, clock: () => now, llm: { name: "fake", complete: async request => { seen.push(request); return { json: replies.shift(), usage: {} }; } } });
  const raw = more => ({ next: "ask", answer: "", words: "", date: "", time: "", where: "", notOurs: [], worried: false, same: false, file: "", page: "", told: [], about: [], film: {}, again: 0, ...more }), ask = async list => { replies = list; seen.length = 0; const reply = await chat({ fromDesk: true, headers: { origin: "https://danzstak.com" }, rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } }, body: JSON.stringify({ language: "en", turn: { said: "Danzstak", page: "Eroticon", talk, zone, up: [{ place: "Facebook", text: words, at: "2026-12-29T07:41:23.000Z", video: true, name: "a.mp4" }] } }) }); return JSON.parse(reply.body); };
  let read = await ask([raw({ answer: again }), raw({ next: "post", where: "danzstak", again: 1 })]); assert.deepEqual([read.next, read.where, read.again, seen.length], ["post", "danzstak", 1, 2], "read once more, told that it was answered"); assert.match(seen[1].system, /they have answered/); assert.match(seen[0].user, /<up>\n1\. Facebook/); assert.match(seen[0].user, /Their Instagram: not connected/);
  read = await ask([raw({ answer: "Which day is the show?" })]); assert.deepEqual([read.next, seen.length], ["ask", 1], "a new question is asked");

  // The member's own way in is as it was: only this server can name whose post it is. And the page beside the Yes says who sees it and whose work it is, in every language.
  const index = fs.readFileSync(`${A}index.mjs`, "utf8"); assert.match(index, /path === "\/secure-posts"\) \{\s*return await createSecurePost\(event\);/); assert.match(index, /const userId = member \|\| await getAuthenticatedUser\(event\);/);
  const src = fs.readFileSync("assets/sigmund-server-words.js", "utf8"); for (const word of ["d_now", "d_who", "d_once", "d_up", "d_see", "d_there", "d_lost", "d_unsure"]) assert.equal(src.split(`"${word}": "`).length - 1, 4, word);
  assert.match(fs.readFileSync("privacy.html", "utf8"), /A post Sigmund puts on DanzStak for you keeps its own copy/);
  console.log("PASS DanzStak is a place Sigmund posts to: his own record, no question twice, one Yes for one post");
})().catch(error => { console.error(error); process.exit(1); });
