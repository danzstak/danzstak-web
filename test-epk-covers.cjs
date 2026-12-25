"use strict";
// Record covers from the artist's own release links (owner 2026-12-01: "Need to pull those album covers", "Need to check
// Spotify and tidal all those streaming platforms"). Fake page and picture readers; nothing here reaches the web.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const c = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-covers.mjs")).href);
  const ai = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);
  const origin = "https://danzstak.com", corsHeaders = o => o === origin ? { "access-control-allow-origin": o } : {};
  const event = (method, p, body, query) => ({ requestContext: { http: { method } }, rawPath: p, headers: { origin }, body: body ? JSON.stringify(body) : "", queryStringParameters: query });
  const parse = res => JSON.parse(res.body);

  // Real page markup through the AI EPK's own picture finder.
  const html = (title, image, type = "music.album") => `<html><head><meta property="og:type" content="${type}"><meta property="og:title" content="${title}"><meta property="og:image" content="${image}"><title>${title}</title></head><body>x</body></html>`;
  const sites = {
    "https://eroticon.bandcamp.com/album/latch-on": html("Latch-On, by Eroticon", "https://f4.bcbits.com/img/a111_10.jpg"),
    "https://open.spotify.com/album/abc": html("SpermBot", "https://i.scdn.co/image/ab67616d0000b273"),
    "https://tidal.com/browse/album/123": html("Eroticon 6 by Eroticon on TIDAL", "https://resources.tidal.com/images/a/b/c/1280x1280.jpg", "website"),
    "https://www.deezer.com/en/album/999": html("Latch-On - Eroticon", "https://e-cdns-images.dzcdn.net/images/cover/x/500x500.jpg"),
    "https://evil.example.com/album/x": html("Bad", "https://evil.example.com/x.jpg"),
    "https://open.spotify.com/artist/zzz": html("Eroticon", "https://i.scdn.co/image/artist", "profile"),
    "https://soundcloud.com/eroticon/sets/x": html("Hostile", "https://evil.example.com/steal.jpg")
  };
  const read = [];
  const fetchPage = async url => { read.push(url); const page = sites[url]; if (!page) return { ok: false, reason: "unreachable" }; return { ok: true, url, title: (page.match(/<title>(.*?)<\/title>/) || [])[1], text: "x", pictures: ai.pagePictures(page, url) }; };
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const fetched = [];
  const fetchPicture = async url => { fetched.push(url); return { type: "image/jpeg", bytes: jpeg }; };
  let signedIn = true;
  const svc = c.createEpkCovers({ fetchPage, fetchPicture, authenticate: async () => signedIn ? "user_1" : "", corsHeaders });

  const found = parse(await svc(event("POST", "/epk/covers", { links: [...Object.keys(sites), "https://music.apple.com/us/album/x/1?i=2", "http://eroticon.bandcamp.com/album/old"] })));
  assert.deepEqual(found.covers.map(cover => [cover.title, new URL(cover.url).hostname]), [
    ["SpermBot", "i.scdn.co"], ["Eroticon 6", "resources.tidal.com"], ["Latch-On", "e-cdns-images.dzcdn.net"]], "Spotify, Tidal and Deezer covers named after their record; an artist page's photo is not a cover; a picture from another server is refused");
  assert.ok(!read.some(url => /evil\.example|bandcamp|^http:/.test(url)), "only music sites' pages, never Bandcamp's, https only");
  assert.ok(read.length <= c.COVERS_MAX_PAGES, "at most 24 pages read");

  // Many links: at most 24 pages are read.
  const manyRead = [], many = c.createEpkCovers({ fetchPage: async url => { manyRead.push(url); return { ok: false }; }, fetchPicture, authenticate: async () => "u", corsHeaders });
  await many(event("POST", "/epk/covers", { links: Array.from({ length: 40 }, (_, n) => `https://open.spotify.com/album/${n}`) }));
  assert.equal(manyRead.length, 24);

  // Titles: the platform's words go, a real "by" in a record's name stays.
  const stand = c.createEpkCovers({ fetchPage: async url => ({ ok: true, url, title: "", pictures: ai.pagePictures(html("Stand by Me", "https://i.scdn.co/image/x"), url) }), fetchPicture, authenticate: async () => "u", corsHeaders });
  assert.equal(parse(await stand(event("POST", "/epk/covers", { links: ["https://open.spotify.com/album/s"] }))).covers[0].title, "Stand by Me");
  // The owner's case (2026-12-03): one song on two sites, one page coding its apostrophe ("She&#39;s", even twice) and with
  // only a <title>; it is listed once, with the real apostrophe.
  const goddess = {
    "https://www.deezer.com/track/77": html("She&#39;s A Goddess (Featuring Patti-X), by Eroticon", "https://e-cdns-images.dzcdn.net/images/cover/y.jpg"),
    "https://open.spotify.com/track/4goddess": `<html><head><meta property="og:image" content="https://i.scdn.co/image/goddess"><title>She&amp;#39;s A Goddess (Featuring Patti-X) - song by Eroticon | Spotify</title></head><body>x</body></html>`
  };
  const two = c.createEpkCovers({ fetchPage: async url => { const page = goddess[url]; return { ok: true, url, title: ai.htmlToText(page).title, pictures: ai.pagePictures(page, url) }; }, fetchPicture, authenticate: async () => "u", corsHeaders });
  const once = parse(await two(event("POST", "/epk/covers", { links: Object.keys(goddess) }))).covers;
  assert.deepEqual(once.map(cover => cover.title), ["She's A Goddess (Featuring Patti-X)"], JSON.stringify(once));
  assert.equal(ai.decodeHtml("Caf&eacute; &amp;amp; &#x1F3B5; &rsquo;"), "Café & 🎵 \u2019");
  assert.equal(c.recordKey("She’s a Goddess"), c.recordKey("She's A Goddess"));
  // The picture route: only the music sites' own picture servers.
  const ok = await svc(event("GET", "/epk/covers/picture", null, { u: found.covers[0].url }));
  assert.equal(ok.statusCode, 200); assert.equal(ok.isBase64Encoded, true); assert.equal(ok.headers["content-type"], "image/jpeg"); assert.equal(ok.headers["x-content-type-options"], "nosniff");
  for (const u of ["https://evil.example.com/x.jpg", "http://i.scdn.co/a.jpg", "https://f4.bcbits.com/img/a.jpg", "https://169.254.169.254/latest", "https://user:pw@i.scdn.co/a.jpg", "https://lh3.googleusercontent.com.evil.com/a.jpg", "https://drive.googleusercontent.com/a"]) {
    assert.equal((await svc(event("GET", "/epk/covers/picture", null, { u }))).statusCode, 400, `refused: ${u}`);
  }
  assert.equal(fetched.length, 1, "nothing else was fetched");
  for (const host of ["https://lh3.googleusercontent.com/a=w544", "https://m.media-amazon.com/images/I/x.jpg", "https://geo-media.beatport.com/image/x.jpg", "https://is1-ssl.mzstatic.com/image/x.jpg", "https://cdn-images.dzcdn.net/images/cover/x.jpg"]) assert.ok(c.coverImage(host), `allowed: ${host}`);

  // Signed out, wrong origin, nothing to read.
  signedIn = false; assert.equal((await svc(event("POST", "/epk/covers", { links: [] }))).statusCode, 401); signedIn = true;
  assert.equal((await svc({ ...event("POST", "/epk/covers", { links: [] }), headers: { origin: "https://evil.example" } })).statusCode, 403);
  const none = parse(await svc(event("POST", "/epk/covers", { links: ["https://example.com/a"] })));
  assert.deepEqual(none.covers, []); assert.match(none.note, /Listen/);

  // Wired.
  const index = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/index.mjs"), "utf8");
  assert.match(index, /path === "\/epk\/covers" \|\| path === "\/epk\/covers\/picture"\) \{ const covers = await epkCoversService\(\)\(event\)/);
  const deploy = fs.readFileSync(path.join(__dirname, "aws-deploy-auth-api.ps1"), "utf8");
  assert.match(deploy, /"POST \/epk\/covers", "GET \/epk\/covers\/picture"/);
  assert.match(fs.readFileSync(path.join(__dirname, "scripts/deploy-smoke.cjs"), "utf8"), /\["EPK covers", "\/epk\/covers\/picture"\]/);
  assert.match(fs.readFileSync(path.join(__dirname, "epk.html"), "utf8"), /assets\/epk-covers\.js\?v=\d+/);
  console.log("EPK covers: Spotify, Tidal (and Deezer, Apple Music, YouTube Music, Amazon, Beatport…) release pages give each record's cover by name, one per record; only music sites' pages and picture servers, https, signed in; wired into the API, deploy list, smoke check and the builder.");
})().catch(error => { console.error(error); process.exit(1); });
