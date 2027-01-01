// Tapping a release notice opens its songs filled from the store's catalogue (owner 31 Dec 2026: "these numbers should already be in there
// because I clicked on the link for that track"; "yes the isrc should be there"). Never a guess; what the member typed is never written over.
const assert = require("assert"), fs = require("fs");
(async () => {
  const W = await import("./infrastructure/auth-api/release-watch.mjs");
  assert.equal(W.refOf("https://www.deezer.com/album/302127"), "deezer:302127");
  assert.equal(W.refOf("https://www.deezer.com/en/album/302127?utm=x"), "deezer:302127");
  assert.equal(W.refOf("https://music.apple.com/us/album/night-drive-single/1700000001"), "apple:1700000001");
  assert.equal(W.refOf("deezer:12"), "deezer:12");
  for (const bad of ["https://open.spotify.com/album/abc", "https://evil.example/album/1", "deezer:x", "", null]) assert.equal(W.refOf(bad), "", String(bad));
  // The notice keeps the record; an old one without it stays as it was.
  const notice = W.releaseNotice({ tableName: "n", email: "a@b.co", title: "Night Drive", at: "2027-01-01T00:00:00Z", url: "https://www.deezer.com/album/55" });
  assert.equal(notice.Item.ref.S, "deezer:55"); assert.equal(W.releaseNoticeFields(notice.Item).ref, "deezer:55");
  const old = W.releaseNotice({ tableName: "n", email: "a@b.co", title: "Night Drive", at: "2027-01-01T00:00:00Z" });
  assert.equal(old.Item.ref, undefined); assert.equal("ref" in W.releaseNoticeFields(old.Item), false);
  // Deezer: the album, then each track for its ISRC. A bad or missing code stays empty.
  const deezer = { "https://api.deezer.com/album/55": { title: "Night Drive EP", release_date: "2026-12-30", artist: { name: "Eroticon" }, tracks: { data: [{ id: 1, title: "Night Drive" }, { id: 2, title: "Night Drive (Dark Remix)" }, { id: 3, title: "Harbour" }] } },
    "https://api.deezer.com/track/1": { title: "Night Drive", isrc: "usabc2600001", artist: { name: "Eroticon" } }, "https://api.deezer.com/track/2": { title: "Night Drive (Dark Remix)", isrc: "not-a-code", artist: { name: "Eroticon" } }, "https://api.deezer.com/track/3": { error: { code: 800 } } };
  const fetchJson = async url => { if (url in deezer) return deezer[url]; throw new Error(`not asked for: ${url}`); };
  const ep = await W.releaseTracks(fetchJson, "deezer:55");
  assert.deepEqual([ep.site, ep.release, ep.year, ep.date], ["Deezer", "Night Drive EP", "2026", "2026-12-30"]);
  assert.deepEqual(ep.tracks, [{ title: "Night Drive", artist: "Eroticon", isrc: "USABC2600001" }, { title: "Night Drive (Dark Remix)", artist: "Eroticon", isrc: "" }, { title: "Harbour", artist: "Eroticon", isrc: "" }], "the remix is its own song; no code is made up");
  // Apple: titles, release and year; its public lookup has no ISRC.
  const apple = await W.releaseTracks(async () => ({ results: [{ wrapperType: "collection", collectionName: "Harbour - Single", releaseDate: "2026-12-29T08:00:00Z" }, { wrapperType: "track", kind: "song", trackName: "Harbour", artistName: "Eroticon" }] }), "apple:77");
  assert.deepEqual([apple.site, apple.release, apple.year, apple.tracks], ["Apple Music", "Harbour", "2026", [{ title: "Harbour", artist: "Eroticon", isrc: "" }]]);
  assert.equal(await W.releaseTracks(async () => ({ error: { code: 800 } }), "deezer:9"), null, "not found is nothing, not a guess");
  assert.equal(await W.releaseTracks(fetchJson, "https://open.spotify.com/album/x"), null, "Spotify is never read");
  // The server and the page.
  const lists = fs.readFileSync("infrastructure/auth-api/set-lists.mjs", "utf8"), page = fs.readFileSync("assets/royalties.js", "utf8"), bell = fs.readFileSync("assets/feed-enhancements.js", "utf8");
  assert.match(lists, /op === "release" && releases\?\.tracks/);
  assert.match(bell, /&release=\$\{encodeURIComponent\(notice\.ref\)\}/, "the bell link carries the record");
  assert.match(page, /if \(value && !String\(song\[key\] \|\| ""\)\.trim\(\)\)/, "only empty boxes are filled");
  assert.match(page, /From \{site\}\. Check it, you can change it\./); assert.match(page, /found\.tracks\.length > 1\) \{ release\(\); return; \}/, "an EP, or a remix with the same title: the member picks");
  assert.match(page, /so it's empty on release day/, "ISWC on release day isn't shown as missing");
  assert.doesNotMatch(page, /spotify\.com/i);
  console.log("PASS release notice fill: the record kept with the notice; ISRC, release and year from Deezer (Apple without ISRC); typed boxes kept; EPs and remixes picked; old notices as before");
})().catch(error => { console.error(error); process.exit(1); });
