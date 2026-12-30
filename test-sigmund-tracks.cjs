"use strict";
// "when someone asks find the artist search the web and when someone asks find a track our an album search bandcamp, soundcloud, discogs, spotify if you can", "or another streaming platform" (owner, 30 Dec 2026).
const assert = require("node:assert/strict");
(async () => {
  const T = await import("./infrastructure/auth-api/sigmund-tracks.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  const track = { "find the track Glass Teeth by Rust Choir": "Glass Teeth by Rust Choir", "find the album \"Paper Wolves\"": "Paper Wolves", "can you find the song Glass Teeth please": "Glass Teeth", "where can I hear the new single Glass Teeth?": "Glass Teeth", "look up Glass Teeth on bandcamp": "Glass Teeth", "find the Glass Teeth track": "the Glass Teeth", "who made the track Glass Teeth": "Glass Teeth", "find the artist of the song Glass Teeth": "Glass Teeth", "find me a track called Glass Teeth": "Glass Teeth", "trova la canzone Glass Teeth": "Glass Teeth", "cherche l'album Paper Wolves": "Paper Wolves", "busca la canción Glass Teeth": "Glass Teeth", "find Paper Wolves ep by Rust Choir": "Paper Wolves by Rust Choir" };
  for (const [line, name] of Object.entries(track)) assert.deepEqual(T.musicAsk(line), { kind: "track", name }, line);
  for (const [line, name] of Object.entries({ "find the artist Rust Choir": "Rust Choir", "find artist rust choir": "rust choir", "search for the band Rust Choir": "Rust Choir", "cerca l'artista Rust Choir": "Rust Choir", "trouve le groupe Rust Choir": "Rust Choir", "busca la banda Rust Choir": "Rust Choir", "who is the DJ Rust Choir": "Rust Choir" })) assert.deepEqual(T.musicAsk(line), { kind: "artist", name }, line);
  for (const line of ["find a record shop in Reno", "find the record label for my ep", "find record stores near me", "find a song for the video", "find a track for my post", "find techno clubs in portland", "find a band in Reno", "find a producer for my single", "find me a drummer", "find my song in the folder", "where can I sell my record", "make a post for the paper wolves ep", "find my spotify streams", "find playlists on spotify", "write a song", "who is my manager", "find the track", "find the album art", "find a dj for my show", "track my release", "find out who collects my royalties"]) assert.equal(T.musicAsk(line), null, line);

  const page = (url, title, snippet = "") => ({ url, title, snippet, site: new URL(url).hostname }), asked = [];
  const search = async words => {
    asked.push(words); if (words.includes("site:discogs.com")) throw new Error("429");
    if (words.includes("site:bandcamp.com")) return [page("https://other.bandcamp.com/track/wolves", "Wolves"), page("https://rustchoir.bandcamp.com/track/glass-teeth", "Glass Teeth, by Rust Choir", "from the album Paper Wolves"), page("https://bandcamp.com.evil.test/glass-teeth", "Glass Teeth")];
    if (words.includes("site:soundcloud.com")) return [page("https://soundcloud.com/rustchoir/glass-teeth", "Glass Teeth", "SC WORDS")];
    if (words.includes("site:music.apple.com")) return [page("https://www.deezer.com/track/1", "Glass Teeth - Rust Choir")];
    return [];
  };
  const got = await T.findTracks("Glass Teeth by Rust Choir", { search });
  assert.deepEqual(got.items.map(item => item.url), ["https://rustchoir.bandcamp.com/track/glass-teeth", "https://soundcloud.com/rustchoir/glass-teeth", "https://www.deezer.com/track/1"], "in the owner's order, only the real sites, only the name asked for");
  assert.deepEqual(got.looked.map(one => one.state), ["found", "found", "unread", "nothing", "found"]); assert.equal(got.items[1].snippet, "", "SoundCloud gives a title and a link");
  const note = T.trackNote("Glass Teeth", got.looked); assert.match(note, /Nothing came up at: Spotify\./); assert.match(note, /Couldn't be looked at just now: Discogs\./); assert.match(note, /never that it isn't there/);
  assert.deepEqual([...got.items].map(T.mayOpen), [true, false, false], "only Bandcamp's page is opened");

  // Through the real answer: the right places are searched, the act's own name is no adult word, and the page he opens is Bandcamp's.
  const run = async (question, finder) => {
    const searched = [], opened = []; let given = ""; class Command { constructor(input) { this.input = input; } }
    const ai = { name: "t", complete: async request => { if (request.schema?.properties?.answer) given = request.user; return { json: request.schema?.properties?.music ? { music: false, search: "", needs: [], site: { kind: "", text: "", genre: "", place: "" } } : { answer: "Here it is [1].", used: [1], used_sources: [1] }, usage: { input: 1, output: 1 } }; } };
    const handler = S.createSigmund({ db: { send: async () => ({}) }, commands: { GetItemCommand: Command, UpdateItemCommand: Command }, authenticate: async () => "u", corsHeaders: () => ({}), tableName: "t", log: () => {}, llm: ai, answerLlm: ai, search: { search: async words => { searched.push(words); return finder(words); } }, readPage: async () => async url => { opened.push(url); return { ok: true, text: "Glass Teeth 04:10, released 2025" }; } });
    const out = await handler.answer({ question, language: "en" }); return { out, searched, opened, given };
  };
  const one = await run("find the track Glass Teeth by Rust Choir", search); assert.equal(one.out.status, 200); assert.equal(one.searched.length, 5); assert.deepEqual(one.opened, ["https://rustchoir.bandcamp.com/track/glass-teeth"]); assert.match(one.given, /They asked for a track or an album/); assert.match(one.given, /released 2025/); assert.doesNotMatch(one.given, /SC WORDS/);
  const none = await run("find the track Glass Teeth", async words => words.includes("site:") ? [] : [page("https://rustchoir.example/", "Rust Choir")]); assert.equal(none.searched.length, 6); assert.equal(none.searched[5], "Glass Teeth"); assert.match(none.given, /Nothing came up at: Bandcamp, SoundCloud, Discogs, Spotify, other streaming services\./);
  const act = await run("find the artist Eroticon", async () => [page("https://eroticon.example/", "Eroticon, techno act")]); assert.deepEqual(act.searched, ["Eroticon music artist"]); assert.match(act.given, /Eroticon, techno act/); assert.equal(act.out.data.offTopic, undefined);
  // A link he wasn't given goes whole, the marks around it too; the addresses in what he was told to say about connecting stay.
  const own = S.ownLinksOnly; assert.equal(own("In your Control Panel (https://x.example/a), under Connect"), "In your Control Panel, under Connect"); assert.equal(own("Go to https://x.example/a now."), "Go to now."); assert.equal(own("See https://x.example/a."), "See.");
  assert.equal(own("Your Control Panel (https://danzstak.com/dashboard.html), under", (await import("./infrastructure/auth-api/sigmund-connects.mjs")).connectKnowledge()), "Your Control Panel (https://danzstak.com/dashboard.html), under"); assert.equal(own("Panel (https://danzstak.com/dashboard.html.evil.test)", "https://danzstak.com/dashboard.html"), "Panel");
  // "the Delta is not on seven judges" (owner, 30 Dec 2026): he had read it off a file that put one record's picture and another record's song together.
  const B = await import("./infrastructure/auth-api/sigmund-bench.mjs"), R = await import("./infrastructure/auth-api/sigmund-record.mjs"); assert.match(B.wantOf({ said: "post it", clip: { name: "video/red-door + 01 Glass Teeth 30s.mp4" }, file: "red-door + 01 Glass Teeth 30s.mp4" }), /never that the song is on that record/); assert.match(R.RECORD_RULE, /never in a file's name/); assert.match(R.RECORD_RULE, /never "our dad's"/);
  console.log("PASS find a track or an artist: the owner's places in his order, honest about what wasn't found");
})().catch(error => { console.error(error); process.exit(1); });
