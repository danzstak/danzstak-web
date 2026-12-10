"use strict";
// Song previews on releases (owner 2026-12-01: "also pull the song preview as well"). DanzStak never hosts music: each
// release plays its own site's player. Checks: Bandcamp's record number is read from its page's meta; the public route
// only reads Bandcamp album and track pages and remembers answers; the browser matches a release to its Listen link and
// builds each site's player address from the link alone; the EPK page allows only those players.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { pathToFileURL } = require("node:url");
const player = require("./assets/epk-release-player.js");
(async () => {
  const ai = await import(pathToFileURL(path.resolve("infrastructure/auth-api/ai-epk.mjs")).href);
  const mod = await import(pathToFileURL(path.resolve("infrastructure/auth-api/epk-player.mjs")).href);
  // Bandcamp's page meta.
  assert.deepEqual(ai.bandcampPlayer('<meta name="bc-page-properties" content="{&quot;item_type&quot;:&quot;a&quot;,&quot;item_id&quot;:1234567,&quot;tralbum_page_version&quot;:0}">'), { type: "album", id: 1234567 });
  assert.deepEqual(ai.bandcampPlayer(`<meta name='bc-page-properties' content='{"item_type":"t","item_id":42}'>`), { type: "track", id: 42 });
  assert.equal(ai.bandcampPlayer('<meta name="bc-page-properties" content="{&quot;item_type&quot;:&quot;b&quot;,&quot;item_id&quot;:1}">'), null);
  assert.equal(ai.bandcampPlayer("<html></html>"), null);
  // Only Bandcamp album and track pages.
  assert.equal(mod.bandcampRecord("https://eroticon.bandcamp.com/album/latch-on/"), "https://eroticon.bandcamp.com/album/latch-on");
  assert.equal(mod.bandcampRecord("https://eroticon.bandcamp.com/track/spermbot"), "https://eroticon.bandcamp.com/track/spermbot");
  for (const bad of ["https://eroticon.bandcamp.com/", "https://eroticon.bandcamp.com/music", "http://eroticon.bandcamp.com/album/x", "https://evil.com/album/x", "https://bandcamp.com.evil.com/album/x", "https://u:p@x.bandcamp.com/album/x", "https://x.bandcamp.com/album/x/../../y"]) assert.equal(mod.bandcampRecord(bad), "", bad);
  let reads = 0, now = 0;
  const handler = mod.createEpkPlayer({ fetchPage: async url => { reads++; return url.endsWith("latch-on") ? { ok: true, player: { type: "album", id: 99 } } : { ok: true, player: null }; }, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), clock: () => now });
  const call = u => handler({ rawPath: "/epk/player", requestContext: { http: { method: "GET" } }, headers: { origin: "https://danzstak.com" }, queryStringParameters: u === undefined ? {} : { u } });
  assert.equal(await handler({ rawPath: "/epk/search", requestContext: { http: { method: "GET" } }, headers: {} }), null, "other paths pass through");
  let res = await call(); assert.equal(res.statusCode, 400); assert.ok(JSON.parse(res.body).error, "signed out, no address: our own 400 with an error (deploy smoke check)");
  res = await call("https://evil.com/album/x"); assert.equal(res.statusCode, 400); assert.equal(reads, 0, "nothing is read for another site");
  res = await call("https://eroticon.bandcamp.com/album/latch-on/"); assert.equal(res.statusCode, 200); assert.deepEqual(JSON.parse(res.body).player, { type: "album", id: 99 }); assert.match(res.headers["cache-control"], /public, max-age=86400/);
  await call("https://eroticon.bandcamp.com/album/latch-on"); assert.equal(reads, 1, "the same record is read once a day at most");
  now += 25 * 3600 * 1000; await call("https://eroticon.bandcamp.com/album/latch-on"); assert.equal(reads, 2, "read again after a day");
  res = await call("https://eroticon.bandcamp.com/album/none"); assert.equal(JSON.parse(res.body).player, null); assert.match(res.headers["cache-control"], /max-age=600/);
  res = await handler({ rawPath: "/epk/player", requestContext: { http: { method: "POST" } }, headers: {} }); assert.equal(res.statusCode, 405);
  // The browser: each site's own player from the link.
  assert.match(player.source("https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy").src, /^https:\/\/open\.spotify\.com\/embed\/album\/4aawyAB9vmqN3uQ7FjRGTy/);
  assert.match(player.source("https://music.apple.com/us/album/latch-on/123456?i=7").src, /^https:\/\/embed\.music\.apple\.com\/us\/album\/latch-on\/123456\?i=7$/);
  assert.match(player.source("https://soundcloud.com/eroticon/latch-on").src, /^https:\/\/w\.soundcloud\.com\/player\/\?url=https%3A%2F%2Fsoundcloud\.com%2Feroticon%2Flatch-on/);
  assert.equal(player.source("https://www.deezer.com/fr/album/302127").src, "https://widget.deezer.com/widget/dark/album/302127");
  assert.equal(player.source("https://tidal.com/browse/album/1234").src, "https://embed.tidal.com/albums/1234");
  assert.equal(player.source("https://eroticon.bandcamp.com/album/latch-on").bandcamp, "https://eroticon.bandcamp.com/album/latch-on");
  for (const none of ["https://www.discogs.com/release/1", "https://eroticon.bandcamp.com/", "https://open.spotify.com/artist/abc1234567", "https://www.youtube.com/watch?v=abcdefghijk"]) assert.equal(player.source(none), null, none);
  // A release finds its Listen link by name.
  const links = [{ label: "Bandcamp", url: "https://eroticon.bandcamp.com/album/latch-on" }, { label: "Eroticon 6", url: "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy" }, { label: "Discogs", url: "https://www.discogs.com/artist/1-Eroticon" }];
  assert.equal(player.find("Latch-On", links)?.url, links[0].url, "by the address's own name");
  assert.equal(player.find("Eroticon 6", links)?.url, links[1].url, "by the link's label");
  assert.equal(player.find("Eroticon", links), null, "a self-titled release never plays a record that only starts with its name");
  assert.equal(player.find("Latch On EP", links)?.url, links[0].url, "format words are set aside");
  assert.equal(player.find("Unknown Record", links), null);
  assert.equal(player.find("Erotic", links), null);
  // The page allows only those players, and loads the module before epk.js.
  const html = fs.readFileSync("epk.html", "utf8");
  assert.match(html, /frame-src https:\/\/www\.youtube\.com https:\/\/www\.youtube-nocookie\.com https:\/\/player\.vimeo\.com https:\/\/open\.spotify\.com https:\/\/bandcamp\.com https:\/\/embed\.music\.apple\.com https:\/\/w\.soundcloud\.com https:\/\/widget\.deezer\.com https:\/\/embed\.tidal\.com https:\/\/player-widget\.mixcloud\.com;/);
  assert.ok(html.indexOf("epk-release-player.js") > 0 && html.indexOf("epk-release-player.js") < html.indexOf("assets/epk.js?v="));
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"GET \/epk\/player"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\["EPK song previews", "\/epk\/player"\]/);
  assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/assets/epk-release-player.js"'));
  console.log("EPK song previews: ok (Bandcamp record numbers from its own page, public route reads only Bandcamp records once a day, each site's own player, releases matched by name, narrow frame policy).");
})().catch(error => { console.error(error); process.exitCode = 1; });
