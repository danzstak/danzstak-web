"use strict";
// The act's releases on the streaming sites (owner 2026-12-01: "and spotify as well and other streaming services", "should
// find all these to select"). Fake catalogues and pages; nothing here reaches the web.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const s = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-streaming.mjs")).href);
  const m = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-mixes.mjs")).href);

  // Artist pages the act lists (his real ones: Deezer 49795762, Apple Music 1745166383, a Spotify artist id).
  assert.equal(s.deezerArtist("https://www.deezer.com/us/artist/49795762"), "49795762");
  assert.equal(s.appleArtist("https://music.apple.com/gb/artist/eroticon/1745166383"), "1745166383");
  assert.equal(s.appleArtist("https://music.apple.com/us/artist/1745166383"), "1745166383");
  assert.equal(s.spotifyArtist("https://open.spotify.com/artist/2F85YtOlkOJcB0pW7e4M3c"), "2F85YtOlkOJcB0pW7e4M3c");
  assert.equal(s.soundcloudAccount("https://soundcloud.com/eroticon"), "eroticon");
  assert.equal(s.bandcampAccount("https://eroticon.bandcamp.com/"), "eroticon.bandcamp.com");
  for (const bad of ["https://evil.com/artist/1", "https://www.deezer.com/us/album/2", "https://daily.bandcamp.com/x", "https://soundcloud.com/discover"]) assert.ok(!s.deezerArtist(bad) && !s.appleArtist(bad) && !s.spotifyArtist(bad) && !s.bandcampAccount(bad) && !s.soundcloudAccount(bad), bad);

  // The catalogues' own answers (shapes of api.deezer.com and itunes.apple.com).
  const deezerSearch = { data: [{ id: 49795762, name: "Eroticon" }, { id: 7, name: "Eroticon Tribute" }] };
  const deezerAlbums = { data: [{ title: "Latch-On", link: "https://www.deezer.com/album/111", cover_xl: "https://e-cdns-images.dzcdn.net/images/cover/a/1000x1000.jpg", release_date: "2021-01-14", record_type: "ep" }, { title: "Bad", link: "javascript:alert(1)" }] };
  const appleSearch = { results: [{ wrapperType: "artist", artistName: "Eroticon", artistId: 1745166383 }, { wrapperType: "artist", artistName: "Erotica", artistId: 5 }] };
  const appleAlbums = { results: [{ wrapperType: "artist", artistName: "Eroticon" }, { wrapperType: "collection", collectionName: "Scorpio - EP", collectionViewUrl: "https://music.apple.com/us/album/scorpio-ep/222?uo=4", artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg", releaseDate: "2022-12-13T08:00:00Z" }, { wrapperType: "collection", collectionName: "She's a Goddess (feat. Patti X) - Single", collectionViewUrl: "https://music.apple.com/us/album/shes-a-goddess/333", releaseDate: "2023-05-01T00:00:00Z" }] };
  assert.deepEqual(s.deezerArtistsFrom(deezerSearch, "Eroticon"), ["49795762"], "exact name only");
  assert.deepEqual(s.appleArtistsFrom(appleSearch, "Eroticon"), ["1745166383"]);
  assert.deepEqual(s.deezerReleasesFrom(deezerAlbums).map(r => [r.title, r.year, r.format]), [["Latch-On", "2021", "ep"]], "safe links only");
  // Owner 2026-12-03, Listen tiles reading "She&#39;s A…": coded names are decoded before they are shown or matched.
  assert.equal(s.deezerReleasesFrom({ data: [{ title: "She&#39;s A Goddess &amp; Really It&#x27;s Like That", link: "https://www.deezer.com/album/9" }] })[0].title, "She's A Goddess & Really It's Like That", "coded names decoded");
  assert.deepEqual(s.appleReleasesFrom(appleAlbums).map(r => [r.title, r.url, r.year, r.format]), [["Scorpio", "https://music.apple.com/us/album/scorpio-ep/222", "2022", "ep"], ["She's a Goddess (feat. Patti X)", "https://music.apple.com/us/album/shes-a-goddess/333", "2023", "single"]], "Apple's ' - EP' and ' - Single' go from the name, its tracking query from the address");
  assert.match(s.appleReleasesFrom(appleAlbums)[0].picture, /600x600bb\.jpg$/, "a bigger Apple cover");

  // findReleases: ids from the listed links first; Spotify, SoundCloud and Bandcamp from the act's own pages.
  const asked = [], pages = [];
  const fetchJson = async url => {
    asked.push(url);
    if (url.startsWith("https://api.deezer.com/search/artist")) return deezerSearch;
    if (url === "https://api.deezer.com/artist/49795762/albums?limit=50") return deezerAlbums;
    if (url.startsWith("https://itunes.apple.com/search")) return appleSearch;
    if (url === "https://itunes.apple.com/lookup?id=1745166383&entity=album&limit=50") return appleAlbums;
    if (url.startsWith("https://open.spotify.com/oembed")) return { title: decodeURIComponent(url).includes("4aawyAB9vmqN3uQ7FjRGTy") ? "Virtual Cortex" : "", thumbnail_url: "https://i.scdn.co/image/ab67616d0000b273" };
    if (url.startsWith("https://soundcloud.com/oembed")) return { title: "Brainstem by Eroticon", thumbnail_url: "https://i1.sndcdn.com/artworks-x-t500x500.jpg" };
    return null;
  };
  const fetchPage = async url => {
    pages.push(url);
    if (url === "https://open.spotify.com/artist/2F85YtOlkOJcB0pW7e4M3c") return { ok: true, records: ["https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy", "https://open.spotify.com/album/0000000000000000000000"] };
    if (url === "https://soundcloud.com/eroticon/tracks") return { ok: true, records: ["https://soundcloud.com/eroticon/brainstem", "https://soundcloud.com/someoneelse/x"] };
    if (url === "https://eroticon.bandcamp.com/music") return { ok: true, records: ["https://eroticon.bandcamp.com/album/latch-on", "https://other.bandcamp.com/album/x"] };
    if (url === "https://eroticon.bandcamp.com/album/latch-on") return { ok: true, title: "Latch-On | Eroticon", pictures: [{ url: "https://f4.bcbits.com/img/a1_10.jpg" }] };
    return { ok: false };
  };
  const links = ["https://www.deezer.com/us/artist/49795762", "https://music.apple.com/us/artist/eroticon/1745166383", "https://open.spotify.com/artist/2F85YtOlkOJcB0pW7e4M3c", "https://soundcloud.com/eroticon", "https://eroticon.bandcamp.com/"];
  const found = await s.findReleases({ fetchJson, fetchPage }, { links, name: "Eroticon", byName: true });
  const by = site => found.releases.filter(r => r.site === site).map(r => r.title);
  assert.deepEqual(by("Deezer"), ["Latch-On"]);
  assert.deepEqual(by("Apple Music"), ["Scorpio", "She's a Goddess (feat. Patti X)"]);
  assert.deepEqual(by("Spotify"), ["Virtual Cortex"], "a Spotify record without a card is left out");
  assert.deepEqual(by("SoundCloud"), ["Brainstem"], "only the act's own SoundCloud, 'by Eroticon' gone");
  assert.deepEqual(by("Bandcamp"), ["Latch-On"], "only the act's own Bandcamp");
  assert.ok(!asked.some(url => /search/.test(url)), "listed links are used without searching by name");
  assert.ok(!pages.some(url => /other\.bandcamp|someoneelse/.test(url)), "no other account's page is read");

  // By name (the builder, nothing listed): exact names only; the AI build (byName false) never searches.
  asked.length = 0;
  const byName = await s.findReleases({ fetchJson, fetchPage }, { links: [], name: "Eroticon", byName: true });
  assert.deepEqual(byName.releases.map(r => r.site).sort(), ["Apple Music", "Apple Music", "Deezer"]);
  asked.length = 0;
  assert.deepEqual((await s.findReleases({ fetchJson, fetchPage }, { links: [], name: "Eroticon" })).releases, []);
  assert.equal(asked.length, 0, "no search unless asked");

  // The JSON reader reads only the catalogues' own hosts.
  const seen = [];
  const reader = s.safeFetchJson({ fetcher: async url => { seen.push(url); return { ok: true, headers: { get: () => "application/json; charset=utf-8" }, text: async () => "{\"data\":[]}" }; }, resolver: async () => [{ address: "151.101.1.1" }] });
  assert.deepEqual(await reader("https://api.deezer.com/artist/1/albums"), { data: [] });
  for (const bad of ["https://evil.example/x", "http://api.deezer.com/x", "https://api.deezer.com.evil.example/x"]) assert.equal(await reader(bad), null, bad);
  assert.deepEqual(seen, ["https://api.deezer.com/artist/1/albums"]);

  // The builder route lists mixes and releases together.
  const origin = "https://danzstak.com", corsHeaders = o => o === origin ? { "access-control-allow-origin": o } : {};
  const svc = m.createEpkMixes({ fetchJson: async () => ({ data: [] }), findReleases: options => s.findReleases({ fetchJson, fetchPage }, options), authenticate: async () => "u", corsHeaders });
  const res = JSON.parse((await svc({ requestContext: { http: { method: "POST" } }, rawPath: "/epk/mixes", headers: { origin }, body: JSON.stringify({ links, name: "Eroticon" }) })).body);
  assert.equal(res.releases.length, found.releases.length); assert.equal(res.note, "");
  console.log("EPK streaming: releases from the act's Deezer, Apple Music, Spotify, SoundCloud and Bandcamp (listed pages first, exact name only when the builder asks, never in the AI build), each by its own name with its cover; the catalogues' hosts only; listed beside the Mixcloud mixes.");
})().catch(error => { console.error(error); process.exit(1); });
