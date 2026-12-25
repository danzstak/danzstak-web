"use strict";
// Song previews on releases (owner 2026-12-01: "also pull the song preview as well"). DanzStak never hosts music: each
// release plays its own site's player. Checks: Bandcamp's player comes from the code the artist pastes
// (owner 2026-12-25: "yes paste"), its pages are never read; the browser matches a release to its Listen link and
// builds each site's player address from the link alone; the EPK page allows only those players.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { pathToFileURL } = require("node:url");
const player = require("./assets/epk-release-player.js");
(async () => {
  const mod = await import(pathToFileURL(path.resolve("infrastructure/auth-api/epk-player.mjs")).href);
  const handler = mod.createEpkPlayer({ corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }) });
  const call = u => handler({ rawPath: "/epk/player", requestContext: { http: { method: "GET" } }, headers: { origin: "https://danzstak.com" }, queryStringParameters: u === undefined ? {} : { u } });
  assert.equal(await handler({ rawPath: "/epk/search", requestContext: { http: { method: "GET" } }, headers: {} }), null, "other paths pass through");
  let res = await call(); assert.equal(res.statusCode, 400); assert.ok(JSON.parse(res.body).error, "signed out, no address: our own 400 with an error (deploy smoke check)");
  res = await call("https://evil.com/album/x"); assert.equal(res.statusCode, 400);
  res = await call("https://eroticon.bandcamp.com/album/latch-on/"); assert.equal(res.statusCode, 200); assert.deepEqual(JSON.parse(res.body), { player: null, picture: null }, "a page kept open gets a plain answer; nothing is read");
  assert.doesNotMatch(fs.readFileSync("infrastructure/auth-api/epk-player.mjs", "utf8"), /fetch\(|fetchPage/);
  res = await handler({ rawPath: "/epk/player", requestContext: { http: { method: "POST" } }, headers: {} }); assert.equal(res.statusCode, 405);
  // The pasted code: the record's number, link and name, and nothing else.
  const paste = require("./assets/epk-bandcamp.js");
  const code = (src, link = "https://eroticon.bandcamp.com/album/latch-on", name = "Latch On by Eroticon") => `<iframe style="border: 0; width: 350px; height: 470px;" src="${src}" seamless><a href="${link}">${name}</a></iframe>`;
  const embed = "https://bandcamp.com/EmbeddedPlayer/album=1234567/size=large/bgcol=ffffff/linkcol=0687f5/tracklist=false/transparent=true/";
  assert.deepEqual(paste.read(code(embed)), { label: "Latch On", url: "https://eroticon.bandcamp.com/album/latch-on#bandcamp=album-1234567" });
  assert.deepEqual(paste.read(code("https://bandcamp.com/EmbeddedPlayer/track=42/size=small/", "https://music.eroticon.example/track/spermbot?from=embed", "Stand by Me by Eroticon")), { label: "Stand by Me", url: "https://music.eroticon.example/track/spermbot#bandcamp=track-42" }, "an act's own domain; a real \"by\" stays");
  assert.equal(paste.read(code("https://bandcamp.com/EmbeddedPlayer/album=9/size=large/track=42/", "https://a.bandcamp.com/track/x", "X &amp; Y | Z by A")).url, "https://a.bandcamp.com/track/x#bandcamp=track-42", "a track's link plays the track");
  assert.equal(paste.read(code("https://bandcamp.com/EmbeddedPlayer/album=9/", "https://a.bandcamp.com/album/x", "X &amp; Y | Z by A")).label, "X & Y / Z");
  for (const bad of ["", "https://eroticon.bandcamp.com/album/latch-on", embed, code("https://evil.example/EmbeddedPlayer/album=1/"), code("https://bandcamp.com.evil.example/EmbeddedPlayer/album=1/"), code("https://bandcamp.com/EmbeddedPlayer/album=1x/"), code("https://bandcamp.com/EmbeddedPlayer/size=large/"), code(embed, "javascript:alert(1)"), code(embed, "http://eroticon.bandcamp.com/album/x"), code(embed, "https://u:p@a.bandcamp.com/album/x")]) assert.equal(paste.read(bad), null, bad);
  const got = paste.read(code(embed));
  assert.equal(paste.place("SpermBot | https://open.spotify.com/album/abc", got), "Latch On | https://eroticon.bandcamp.com/album/latch-on#bandcamp=album-1234567\nSpermBot | https://open.spotify.com/album/abc");
  assert.equal(paste.place("Bandcamp | https://eroticon.bandcamp.com/album/latch-on/\nMy Latch | https://eroticon.bandcamp.com/album/other", got).split("\n")[0], "Latch On | https://eroticon.bandcamp.com/album/latch-on#bandcamp=album-1234567", "a link already listed takes the player, once");
  assert.match(paste.place("My Latch | https://eroticon.bandcamp.com/album/latch-on", got), /^My Latch \| /, "the artist's own name for it stays");
  // The browser: each site's own player from the link.
  assert.match(player.source("https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy").src, /^https:\/\/open\.spotify\.com\/embed\/album\/4aawyAB9vmqN3uQ7FjRGTy/);
  assert.match(player.source("https://music.apple.com/us/album/latch-on/123456?i=7").src, /^https:\/\/embed\.music\.apple\.com\/us\/album\/latch-on\/123456\?i=7$/);
  assert.match(player.source("https://soundcloud.com/eroticon/latch-on").src, /^https:\/\/w\.soundcloud\.com\/player\/\?url=https%3A%2F%2Fsoundcloud\.com%2Feroticon%2Flatch-on/);
  assert.equal(player.source("https://www.deezer.com/fr/album/302127").src, "https://widget.deezer.com/widget/dark/album/302127");
  assert.equal(player.source("https://tidal.com/browse/album/1234").src, "https://embed.tidal.com/albums/1234");
  assert.equal(player.source(got.url).src, "https://bandcamp.com/EmbeddedPlayer/album=1234567/size=large/bgcol=111111/linkcol=ff5a1f/tracklist=false/artwork=none/transparent=true/");
  for (const odd of ["#bandcamp=album-0", "#bandcamp=album-1/../x", "#bandcamp=label-1", "#bandcamp=album-1&x=1", "#bandcamp=album-1234567890123456"]) assert.equal(player.source(`https://eroticon.bandcamp.com/album/latch-on${odd}`), null, odd);
  assert.equal(player.source("https://eroticon.bandcamp.com/album/latch-on"), null, "no code, no player: it stays a link");
  assert.ok(player.bandcampRecord("https://eroticon.bandcamp.com/album/latch-on")); assert.ok(!player.bandcampRecord("https://eroticon.bandcamp.com/"));
  for (const none of ["https://www.discogs.com/release/1", "https://eroticon.bandcamp.com/", "https://open.spotify.com/artist/abc1234567", "https://www.youtube.com/watch?v=abcdefghijk"]) assert.equal(player.source(none), null, none);
  // A release finds its Listen link by name.
  const links = [{ label: "Bandcamp", url: "https://eroticon.bandcamp.com/album/latch-on#bandcamp=album-9" }, { label: "Eroticon 6", url: "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy" }, { label: "Discogs", url: "https://www.discogs.com/artist/1-Eroticon" }];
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
  assert.match(html, /assets\/epk-bandcamp\.js\?v=\d+/); assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/assets/epk-bandcamp.js"'));
  console.log("EPK song previews: ok (Bandcamp from the artist's pasted code, its pages never read, each site's own player, releases matched by name, narrow frame policy).");
})().catch(error => { console.error(error); process.exitCode = 1; });
