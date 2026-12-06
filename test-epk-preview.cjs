"use strict";
// No site's stock picture as the act's picture (owner 2026-12-06, his EPK's About showing SoundCloud's grey cloud: "Needs
// the preview from SoundCloud for the placeholder", "all pages are gonna need the previews"). Checks: the public route
// reads only SoundCloud pages, through SoundCloud's oEmbed card, never returns a stock picture and remembers answers; the
// AI EPK's picture reader drops stock pictures from every site and takes the avatar and track artwork from a SoundCloud
// page; the browser's flat-picture test tells a stock logo from a photo; the page, the deploy and the smoke check know it.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const mod = await import(pathToFileURL(path.resolve("infrastructure/auth-api/epk-preview.mjs")).href);
  const ai = await import(pathToFileURL(path.resolve("infrastructure/auth-api/ai-epk.mjs")).href);
  // Only SoundCloud pages.
  assert.equal(mod.soundcloudLink("https://soundcloud.com/eroticon/"), "https://soundcloud.com/eroticon");
  assert.equal(mod.soundcloudLink("https://m.soundcloud.com/eroticon/latch-on"), "https://soundcloud.com/eroticon/latch-on");
  assert.equal(mod.soundcloudLink("https://soundcloud.com/eroticon/sets/live"), "https://soundcloud.com/eroticon/sets/live");
  for (const bad of ["http://soundcloud.com/eroticon", "https://soundcloud.com/", "https://soundcloud.com/discover", "https://evil.com/eroticon", "https://soundcloud.com.evil.com/x", "https://u:p@soundcloud.com/x", "https://soundcloud.com/a/b/c/d", "nope"]) assert.equal(mod.soundcloudLink(bad), "", bad);
  // Only real pictures: an avatar, artwork or banner on SoundCloud's picture server, in the large size.
  assert.equal(mod.realSoundcloudPicture("https://i1.sndcdn.com/avatars-000123-abc-large.jpg"), "https://i1.sndcdn.com/avatars-000123-abc-t500x500.jpg");
  assert.equal(mod.realSoundcloudPicture("https://i1.sndcdn.com/artworks-999-xyz-t300x300.png"), "https://i1.sndcdn.com/artworks-999-xyz-t500x500.png");
  assert.equal(mod.realSoundcloudPicture("https://i1.sndcdn.com/visuals-000123-abc-original.jpg"), "https://i1.sndcdn.com/visuals-000123-abc-original.jpg", "a banner keeps its own size");
  for (const stock of ["https://soundcloud.com/images/fb_placeholder.png", "https://a-v2.sndcdn.com/assets/images/sc-icons/fluid-b4e7a64b8b.png", "https://a1.sndcdn.com/images/default_avatar_large.png", "https://i1.sndcdn.com/avatars-default_avatar-large.jpg", "http://i1.sndcdn.com/avatars-1-large.jpg", "https://i1.sndcdn.com.evil.com/avatars-1-large.jpg", "https://evil.com/avatars-1-large.jpg", ""]) assert.equal(mod.realSoundcloudPicture(stock), "", stock);
  // Mixcloud accounts and shows, their picture from Mixcloud's picture server only.
  assert.equal(mod.mixcloudLink("https://www.mixcloud.com/eroticon/noonsesh-14/"), "https://www.mixcloud.com/eroticon/noonsesh-14/");
  assert.equal(mod.mixcloudLink("https://mixcloud.com/eroticon"), "https://www.mixcloud.com/eroticon/");
  for (const bad of ["http://www.mixcloud.com/eroticon/", "https://www.mixcloud.com/discover/techno/", "https://mixcloud.com.evil.com/x/", "https://www.mixcloud.com/a/b/c/"]) assert.equal(mod.mixcloudLink(bad), "", bad);
  assert.equal(mod.realMixcloudPicture("https://thumbnailer.mixcloud.com/unsafe/600x600/extaudio/a/b/c.jpg"), "https://thumbnailer.mixcloud.com/unsafe/600x600/extaudio/a/b/c.jpg");
  assert.equal(mod.realMixcloudPicture("https://evil.com/unsafe/600x600/a.jpg"), "");
  // The route.
  let reads = 0, now = 0; const asked = [];
  const handler = mod.createEpkPreview({ fetchJson: async url => { reads++; asked.push(url); return url.startsWith("https://api.mixcloud.com/") ? { pictures: { large: "https://thumbnailer.mixcloud.com/unsafe/600x600/extaudio/a.jpg" } } : url.includes("noavatar") ? { thumbnail_url: "https://soundcloud.com/images/fb_placeholder.png" } : url.includes("down") ? null : { thumbnail_url: "https://i1.sndcdn.com/avatars-000123-abc-large.jpg" }; }, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), clock: () => now });
  const call = (u, method = "GET") => handler({ rawPath: "/epk/preview", requestContext: { http: { method } }, headers: { origin: "https://danzstak.com" }, queryStringParameters: u === undefined ? {} : { u } });
  assert.equal(await handler({ rawPath: "/epk/player", requestContext: { http: { method: "GET" } }, headers: {} }), null, "other paths pass through");
  let res = await call(); assert.equal(res.statusCode, 400); assert.ok(JSON.parse(res.body).error, "signed out, no address: our own 400 with an error (deploy smoke check)");
  res = await call("https://evil.com/x"); assert.equal(res.statusCode, 400); assert.equal(reads, 0, "nothing is read for another site");
  assert.equal((await call("https://soundcloud.com/eroticon", "POST")).statusCode, 405);
  res = await call("https://soundcloud.com/eroticon"); assert.equal(res.statusCode, 200); assert.equal(JSON.parse(res.body).picture, "https://i1.sndcdn.com/avatars-000123-abc-t500x500.jpg"); assert.match(res.headers["cache-control"], /public, max-age=86400/);
  assert.equal(asked[0], "https://soundcloud.com/oembed?format=json&url=https%3A%2F%2Fsoundcloud.com%2Feroticon", "SoundCloud's own oEmbed card");
  await call("https://soundcloud.com/eroticon/"); assert.equal(reads, 1, "the same page is asked once a day at most");
  now += 25 * 3600 * 1000; await call("https://soundcloud.com/eroticon"); assert.equal(reads, 2, "asked again after a day");
  res = await call("https://soundcloud.com/noavatar"); assert.equal(JSON.parse(res.body).picture, null, "SoundCloud's stock picture is never returned"); assert.match(res.headers["cache-control"], /max-age=600/);
  res = await call("https://www.mixcloud.com/eroticon/noonsesh-14/"); assert.equal(JSON.parse(res.body).picture, "https://thumbnailer.mixcloud.com/unsafe/600x600/extaudio/a.jpg", "a Mixcloud show's own picture");
  assert.equal(asked.at(-1), "https://api.mixcloud.com/eroticon/noonsesh-14/", "Mixcloud's own public API");
  res = await call("https://soundcloud.com/down"); assert.equal(res.statusCode, 200); assert.equal(JSON.parse(res.body).picture, null);
  // The AI EPK's picture reader: no stock picture from any site; a SoundCloud page gives its avatar and track artwork.
  const page = `<meta property="og:image" content="https://soundcloud.com/images/fb_placeholder.png"><meta property="og:title" content="Eroticon"><script>window.__sc_hydration = [{"avatar_url":"https:\\u002F\\u002Fi1.sndcdn.com\\u002Favatars-000123-abc-large.jpg","username":"eroticon"},{"artwork_url":"https://i1.sndcdn.com/artworks-999-xyz-large.jpg","id":1,"title":"Latch On"}]</script>`;
  const found = ai.pagePictures(page, "https://soundcloud.com/eroticon");
  assert.deepEqual(found.map(p => [p.url, p.kind, p.title]), [["https://i1.sndcdn.com/avatars-000123-abc-t500x500.jpg", "photo", "Eroticon"], ["https://i1.sndcdn.com/artworks-999-xyz-t500x500.jpg", "artwork", "Latch On"]], "the act's own avatar and artwork, never SoundCloud's logo");
  assert.deepEqual(ai.pagePictures('<meta property="og:image" content="https://example.com/assets/default-avatar.png">', "https://example.com/act").map(p => p.url), [], "another site's default avatar is dropped too");
  assert.deepEqual(ai.pagePictures('<meta property="og:image" content="https://example.com/img/act-live.jpg">', "https://example.com/act").map(p => p.url), ["https://example.com/img/act-live.jpg"], "a real picture stays");
  // A Bandcamp record's cover from the player route, from Bandcamp's own picture server only.
  const player = await import(pathToFileURL(path.resolve("infrastructure/auth-api/epk-player.mjs")).href);
  const playerRoute = player.createEpkPlayer({ fetchPage: async () => ({ ok: true, player: { type: "album", id: 42 }, pictures: [{ url: "https://evil.com/img/x.jpg" }, { url: "https://f4.bcbits.com/img/a123_10.jpg" }] }), corsHeaders: () => ({}) });
  const played = JSON.parse((await playerRoute({ rawPath: "/epk/player", requestContext: { http: { method: "GET" } }, headers: {}, queryStringParameters: { u: "https://eroticon.bandcamp.com/album/latch-on" } })).body);
  assert.deepEqual(played, { player: { type: "album", id: 42 }, picture: "https://f4.bcbits.com/img/a123_10.jpg" }, "the record's cover with its player");
  // A model's stand-in for a missing value is no value.
  for (const stand of ["<UNKNOWN>", "unknown", "N/A", " <venue> "]) assert.equal(ai.cleanText(stand), "", stand);
  assert.equal(ai.cleanText("Conor Byrne Pub/Co-op"), "Conor Byrne Pub/Co-op");
  // The browser's flat-picture test: a stock logo (one ground colour plus white) against a photo.
  global.window = {}; require("./assets/epk-stock-picture.js"); const stock = global.window.danzstakEpkStock;
  const pixels = fill => { const data = new Uint8ClampedArray(32 * 32 * 4); for (let i = 0; i < 32 * 32; i++) { const [r, g, b] = fill(i); data.set([r, g, b, 255], i * 4); } return data; };
  assert.equal(stock.flatPixels(pixels(i => (i % 32 > 8 && i % 32 < 24 && i > 320 && i < 700) ? [255, 255, 255] : [184, 192, 216])), true, "SoundCloud's grey cloud is a stock picture");
  let seed = 7; const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  assert.equal(stock.flatPixels(pixels(() => [rand() * 255, rand() * 255, rand() * 255])), false, "a photo is not");
  assert.equal(stock.flatPixels(pixels(i => [40 + (i % 32) * 6, 20 + Math.floor(i / 32) * 5, 90])), false, "a smooth gradient photo is not");
  assert.equal(stock.flatPixels(pixels(i => [i % 97 === 0 || i % 89 === 0 ? 255 : 6, i % 97 === 0 ? 250 : 4, 8])), false, "a dark stage photo (black with white lights) is not");
  assert.equal(stock.flatPixels(pixels(() => [120, 120, 120])), false, "a solid fill is not a site's stock picture");
  assert.equal(stock.flatPixels(pixels(i => i % 32 > 12 && i % 32 < 20 ? [255, 255, 255] : [204, 204, 204])), true, "a default avatar: a white figure on light grey");
  // The act's SoundCloud pages, its own account first.
  assert.deepEqual(stock.soundcloudLinks({ musicLinks: [{ label: "Latch On", url: "https://soundcloud.com/eroticon/latch-on" }, { label: "Bandcamp", url: "https://eroticon.bandcamp.com" }], socialLinks: [{ label: "SoundCloud", url: "https://soundcloud.com/eroticon" }] }), ["https://soundcloud.com/eroticon", "https://soundcloud.com/eroticon/latch-on"]);
  // Wired in: the page, the offline list, the deploy and the smoke check.
  const html = fs.readFileSync("epk.html", "utf8"); assert.match(html, /assets\/epk-stock-picture\.js\?v=\d+/);
  assert.match(fs.readFileSync("assets/epk.js", "utf8"), /danzstakEpkStock\?\.apply\(kit, preview\)/);
  assert.match(fs.readFileSync("service-worker.js", "utf8"), /"\/assets\/epk-stock-picture\.js"/);
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"GET \/epk\/preview"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /"\/epk\/preview"/);
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /path === "\/epk\/preview"/);
  assert.match(fs.readFileSync("assets/epk-booker.js", "utf8"), /unknown\|n\\\/a/, "the page never shows a stand-in on a show");
  const i18n = fs.readFileSync("assets/i18n-music.js", "utf8"); assert.equal((i18n.match(/"Picture from SoundCloud":/g) || []).length, 3, "it, fr, es");
  console.log("test-epk-preview: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
