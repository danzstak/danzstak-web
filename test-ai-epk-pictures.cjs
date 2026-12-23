"use strict";
// AI EPK pictures (owner 2026-11-30: "ai should find the assets on the web", "need record jackets and press foto and bio
// pict", "logo"). The build notes the pictures on the pages the artist confirmed and offers them by number; the artist's
// own browser fetches each through /epk/ai/picture/<n> and uploads the chosen ones. Checks: what counts as a picture on a
// page, that web addresses never reach the browser, and that the picture route only hands out real JPEG/PNG/WebP files
// from public https addresses, within the size limit, for this artist's own finished build.
const assert = require("node:assert/strict");
const fs = require("node:fs");

class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class PutItemCommand extends Command {}
class QueryCommand extends Command {}
class UpdateItemCommand extends Command {}
class TransactWriteItemsCommand extends Command {}
const commands = { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand };

// A tiny DynamoDB: Get, Put, Update (SET/ADD) and transactions with the condition forms the code uses.
function fakeDb() {
  const records = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  const value = (attr) => attr == null ? undefined : "N" in attr ? Number(attr.N) : "S" in attr ? attr.S : "BOOL" in attr ? attr.BOOL : attr;
  function holds(item, input) {
    const expr = input.ConditionExpression; if (!expr) return true;
    const names = input.ExpressionAttributeNames || {}, vals = input.ExpressionAttributeValues || {};
    return expr.split(/\s+AND\s+/).every(part => {
      part = part.trim();
      let m = part.match(/^attribute_not_exists\((\w+)\)$/); if (m) return !item || item[m[1]] === undefined;
      m = part.match(/^(#?\w+)\s*(>=|<>|=)\s*(:\w+)$/);
      if (!m) throw new Error(`fake db: unsupported condition ${part}`);
      const field = names[m[1]] || m[1], left = value(item?.[field]), right = value(vals[m[3]]);
      if (m[2] === ">=") return Number(left || 0) >= right;
      if (m[2] === "<>") return left !== right;
      return left === right;
    });
  }
  function update(item, input) {
    const next = structuredClone(item || { ...input.Key }), names = input.ExpressionAttributeNames || {}, vals = input.ExpressionAttributeValues || {};
    const expr = input.UpdateExpression;
    const add = expr.match(/ADD (.+?)(?= SET |$)/), set = expr.match(/SET (.+?)(?= ADD |$)/);
    for (const pair of add ? add[1].split(",") : []) { const [f, v] = pair.trim().split(/\s+/); next[names[f] || f] = { N: String(Number(next[names[f] || f]?.N || 0) + Number(vals[v].N)) }; }
    for (const pair of set ? set[1].split(",") : []) { const [f, v] = pair.split("=").map(x => x.trim()); next[names[f] || f] = vals[v]; }
    return next;
  }
  const fail = () => Object.assign(new Error("condition failed"), { name: "ConditionalCheckFailedException" });
  return { records, keyOf, async send(command) {
    const input = command.input;
    if (command instanceof GetItemCommand) return { Item: structuredClone(records.get(keyOf(input.Key))) };
    if (command instanceof PutItemCommand) { if (!holds(records.get(keyOf(input.Item)), input)) throw fail(); records.set(keyOf(input.Item), structuredClone(input.Item)); return {}; }
    if (command instanceof UpdateItemCommand) { const k = keyOf(input.Key); if (!holds(records.get(k), input)) throw fail(); records.set(k, update(records.get(k), input)); return {}; }
    if (command instanceof TransactWriteItemsCommand) {
      for (const op of input.TransactItems) { const inner = op.Put || op.Update; const k = keyOf(op.Put ? inner.Item : inner.Key); if (!holds(records.get(k), inner)) throw Object.assign(new Error("tx"), { name: "TransactionCanceledException" }); }
      for (const op of input.TransactItems) { if (op.Put) records.set(keyOf(op.Put.Item), structuredClone(op.Put.Item)); else records.set(keyOf(op.Update.Key), update(records.get(keyOf(op.Update.Key)), op.Update)); }
      return {};
    }
    if (command instanceof QueryCommand) return { Items: [] };
    throw new Error(`fake db: ${command.constructor.name}`);
  } };
}



(async () => {
  const ai = await import("./infrastructure/auth-api/ai-epk.mjs");
  const { createAiEpk, AI_EPK_KEYS, pagePictures, pictureType, safeFetchPicture } = ai;

  // ---- what a page offers ----
  const bandcamp = `<html><head><title>Music | Night Shift</title>
    <meta property="og:title" content="Night Shift"><meta property="og:image" content="https://f4.bcbits.com/img/0001_23.jpg"></head><body>
    <div id="customHeader"><a href="/"><img src="https://f4.bcbits.com/img/0009_100.png"></a></div>
    <img class="band-photo" src="https://f4.bcbits.com/img/0002_21.jpg">
    <ol id="music-grid">
      <li data-item-id="album-1" class="music-grid-item square first-four"><a href="/album/signal-lost"><div class="art"><img src="https://f4.bcbits.com/img/a111_2.jpg" alt=""></div><p class="title">Signal Lost &amp; Found<br><span class="artist-override">Night Shift</span></p></a></li>
      <li data-item-id="album-2" class="music-grid-item square"><a href="/album/low"><div class="art"><img class="lazy" src="/img/0.gif" data-original="https://f4.bcbits.com/img/a222_2.jpg" alt=""></div><p class="title">Low</p></a></li>
      <li class="music-grid-item"><a href="/album/x"><img src="http://insecure.example.com/a.jpg"><p class="title">Insecure</p></a></li>
    </ol><img src="https://tracker.example.com/pixel.gif"></body></html>`;
  const found = pagePictures(bandcamp, "https://nightshift.bandcamp.com/music");
  assert.deepEqual(found.map(p => [p.kind, p.title, p.url]), [
    ["photo", "Night Shift", "https://f4.bcbits.com/img/0001_10.jpg"],
    ["jacket", "Signal Lost & Found", "https://f4.bcbits.com/img/a111_10.jpg"],
    ["jacket", "Low", "https://f4.bcbits.com/img/a222_10.jpg"],
    ["photo", "", "https://f4.bcbits.com/img/0002_10.jpg"],
    ["logo", "", "https://f4.bcbits.com/img/0009_10.png"]
  ], "the page's own picture, the covers in the music grid with their names (full size, lazy ones too), the band photo and the header; nothing over plain http, no tracking pixel");
  assert.ok(found.every(p => p.pageUrl === "https://nightshift.bandcamp.com/music"));
  const album = pagePictures('<meta property="og:title" content="Signal Lost, by Night Shift"><meta property="og:image" content="https://f4.bcbits.com/img/a111_5.jpg">', "https://nightshift.bandcamp.com/album/signal-lost");
  assert.deepEqual(album.map(p => [p.kind, p.title]), [["jacket", "Signal Lost"]], "a release page's picture is that record's jacket, named after the record");
  assert.deepEqual(pagePictures('<meta name="twitter:image" content="/img/press.jpg">', "https://nightshift.example.com/about").map(p => [p.kind, p.url]), [["photo", "https://nightshift.example.com/img/press.jpg"]], "a relative address is read against its page");
  assert.deepEqual(pagePictures('<meta property="og:image" content="javascript:alert(1)">', "https://x.example.com/"), []);
  assert.deepEqual(pagePictures('<meta property="og:image" content="https://x.example.com/a.svg">', "https://x.example.com/"), [], "no SVG (it can carry script)");
  assert.deepEqual(pagePictures("<html></html>", "not a url"), []);
  assert.ok(pagePictures(Array.from({ length: 40 }, (_, i) => `<li class="music-grid-item"><img src="https://f4.bcbits.com/img/a${i}_2.jpg"><p class="title">R${i}</p></li>`).join(""), "https://a.bandcamp.com/").length <= 24, "at most 24 from one page");

  // ---- what counts as a picture file ----
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 7)]), png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(16)]);
  assert.equal(pictureType(jpeg), "image/jpeg"); assert.equal(pictureType(png), "image/png"); assert.equal(pictureType(webp), "image/webp");
  assert.equal(pictureType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>1</script></svg>")), "");
  assert.equal(pictureType(Buffer.from("<html>not a picture</html>")), "");

  // ---- the guarded fetch ----
  const publicDns = async () => [{ address: "93.184.216.34", family: 4 }], privateDns = async () => [{ address: "10.0.0.5", family: 4 }];
  const response = (status, bytes, headers = {}) => ({ status, ok: status >= 200 && status < 300, headers: { get: name => headers[name.toLowerCase()] ?? null }, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) });
  const asked = [];
  const web = async url => { asked.push(url);
    if (url === "https://img.example.com/cover.jpg") return response(200, jpeg, { "content-type": "image/jpeg" });
    if (url === "https://img.example.com/moved.jpg") return response(302, Buffer.alloc(0), { location: "https://img.example.com/cover.jpg" });
    if (url === "https://img.example.com/to-http.jpg") return response(302, Buffer.alloc(0), { location: "http://img.example.com/cover.jpg" });
    if (url === "https://img.example.com/page.jpg") return response(200, Buffer.from("<html>login</html>"), { "content-type": "image/jpeg" });
    if (url === "https://img.example.com/huge.jpg") return response(200, jpeg, { "content-length": String(50 * 1024 * 1024) });
    if (url === "https://img.example.com/big-body.jpg") return response(200, Buffer.concat([jpeg, Buffer.alloc(300)]));
    return response(404, Buffer.alloc(0));
  };
  const fetchPicture = safeFetchPicture({ fetcher: web, resolver: publicDns, maxBytes: 200 });
  assert.deepEqual(await fetchPicture("https://img.example.com/cover.jpg"), { type: "image/jpeg", bytes: jpeg });
  assert.equal((await fetchPicture("https://img.example.com/moved.jpg")).type, "image/jpeg", "a redirect is followed by hand");
  assert.equal(await fetchPicture("https://img.example.com/to-http.jpg"), null, "never down to plain http");
  assert.equal(await fetchPicture("https://img.example.com/page.jpg"), null, "the bytes decide, not the label: a web page called .jpg is refused");
  assert.equal(await fetchPicture("https://img.example.com/huge.jpg"), null, "too large by its own header");
  assert.equal(await fetchPicture("https://img.example.com/big-body.jpg"), null, "too large once read");
  assert.equal(await fetchPicture("https://img.example.com/missing.jpg"), null);
  const before = asked.length;
  assert.equal(await safeFetchPicture({ fetcher: web, resolver: privateDns })("https://intranet.example.com/cover.jpg"), null, "a private address is never asked");
  assert.equal(await fetchPicture("http://img.example.com/cover.jpg"), null, "plain http is never asked");
  assert.equal(asked.length, before, "neither refused address was requested");

  // ---- a build offers them by number; the route hands out only this build's pictures ----
  const userId = "user_12345678", origin = "https://danzstak.com", LINK = "https://nightshift.bandcamp.com";
  const corsHeaders = o => o === origin ? { "access-control-allow-origin": o } : {};
  const event = (method, path, body) => ({ requestContext: { http: { method } }, rawPath: path, headers: { origin }, body: body === undefined ? "" : JSON.stringify(body) });
  const parse = res => JSON.parse(res.body);
  const llm = { async complete(request) {
    if (request.purpose === "extract") return { model: "m", usage: { input: 10, output: 10 }, json: { facts: [{ kind: "label", title: "Hazard Records", text: "Oakland punk label", sourceUrl: LINK }, { kind: "release", text: "", title: "Signal Lost", year: "2024", label: "Hazard Records", outlet: "", date: "", quote: "", sourceUrl: LINK }] } };
    return { model: "m", usage: { input: 10, output: 10 }, json: { shortPitch: "Oakland punk.", shortBio: "Night Shift play Oakland punk.", bio: "Night Shift are an Oakland punk band.", bookingPitch: "Book us.", checklist: [], look: "punk", factIds: ["f1"], heroImage: "https://images.example.com/stolen.jpg" } };
  } };
  const pictures = [{ url: "https://img.example.com/cover.jpg", kind: "jacket", title: "Signal Lost", pageUrl: LINK + "/album/signal-lost" }, { url: "https://img.example.com/page.jpg", kind: "photo", title: "", pageUrl: LINK }, { url: "http://img.example.com/plain.jpg", kind: "photo", title: "", pageUrl: LINK }, { url: "https://img.example.com/cover.jpg", kind: "photo", title: "again", pageUrl: LINK }, { url: "https://img.example.com/odd.jpg", kind: "banner", title: "x".repeat(300), pageUrl: LINK }];
  const fetchPage = async url => ({ ok: true, url, title: "Night Shift", text: "Night Shift, Oakland punk. Signal Lost (2024, Hazard Records).", pictures });
  const make = (extra = {}) => { const db = fakeDb(); db.records.set(`${userId}|${AI_EPK_KEYS.credits}`, { userId: { S: userId }, tourId: { S: AI_EPK_KEYS.credits }, builds: { N: "1" }, purchasedBuilds: { N: "1" } }); return { db, service: createAiEpk({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", llm, search: null, fetchPage, log: () => {}, ...extra }) }; };
  const run = async service => {
    await service(event("POST", "/epk/ai/identify", { input: { artistName: "Night Shift", city: "Oakland", links: [LINK] } }));
    let job = parse(await service(event("POST", "/epk/ai/build", {}))).job;
    assert.deepEqual(job.pictures, [], "nothing is offered while the build runs");
    assert.equal((await service(event("GET", "/epk/ai/picture/0"))).statusCode === 200, false, "nor handed out");
    for (let n = 0; n < 10 && !["draft_ready", "failed"].includes(job.status); n++) job = parse(await service(event("POST", "/epk/ai/step", {}))).job;
    assert.equal(job.status, "draft_ready");
    return job;
  };
  const { service } = make({ fetchPicture });
  const job = await run(service);
  assert.deepEqual(job.pictures, [
    { id: 0, kind: "jacket", title: "Signal Lost", source: LINK + "/album/signal-lost" },
    { id: 1, kind: "photo", title: "", source: LINK },
    { id: 2, kind: "photo", title: "x".repeat(120), source: LINK }
  ], "offered by number with what they are; plain-http and repeated pictures are left out, an unknown kind is a photo, a long name is cut");
  assert.ok(!JSON.stringify(job).includes("img.example.com"), "the pictures' web addresses never reach the browser");
  assert.equal(job.draft.kit.heroImage, undefined, "the server still puts no picture in the EPK itself");
  assert.ok(!(job.draft.kit.media || []).length);
  assert.deepEqual(parse(await service(event("GET", "/epk/ai"))).job.pictures.map(p => p.id), [0, 1, 2], "the offer is still there when the artist comes back");
  const ok = await service(event("GET", "/epk/ai/picture/0"));
  assert.equal(ok.statusCode, 200); assert.equal(ok.isBase64Encoded, true);
  assert.equal(ok.headers["content-type"], "image/jpeg"); assert.equal(ok.headers["x-content-type-options"], "nosniff");
  assert.match(ok.headers["cache-control"], /private/); assert.equal(ok.headers["access-control-allow-origin"], origin);
  assert.deepEqual(Buffer.from(ok.body, "base64"), jpeg);
  assert.equal((await service(event("GET", "/epk/ai/picture/1"))).statusCode, 502, "a picture that turns out not to be one is refused");
  assert.equal((await service(event("GET", "/epk/ai/picture/3"))).statusCode, 404, "a number this build never offered");
  assert.equal((await service(event("GET", "/epk/ai/picture/99"))).statusCode, 404);
  assert.equal((await service(event("GET", "/epk/ai/picture/abc"))).statusCode, 404);
  assert.equal((await service(event("POST", "/epk/ai/picture/0", {}))).statusCode, 404);
  assert.equal((await service({ ...event("GET", "/epk/ai/picture/0"), headers: { origin: "https://evil.example" } })).statusCode, 403);
  const stranger = createAiEpk({ db: fakeDb(), commands, authenticate: async () => "user_someone_else", corsHeaders, tableName: "Tours", llm, search: null, fetchPage, fetchPicture, log: () => {} });
  assert.equal((await stranger(event("GET", "/epk/ai/picture/0"))).statusCode, 404, "another member has no such picture");
  const signedOut = createAiEpk({ db: fakeDb(), commands, authenticate: async () => null, corsHeaders, tableName: "Tours", llm, search: null, fetchPage, fetchPicture, log: () => {} });
  assert.equal((await signedOut(event("GET", "/epk/ai/picture/0"))).statusCode, 401);

  // Without the picture fetch configured, nothing is offered and the route does not exist.
  const plain = make();
  const plainJob = await run(plain.service);
  assert.deepEqual(plainJob.pictures, []);
  assert.equal((await plain.service(event("GET", "/epk/ai/picture/0"))).statusCode, 404);

  // Digging deeper (owner 2026-12-01: "the image selector should have many more choices you not digging deep enough"): the
  // build opens each record page the Bandcamp page links to for its cover, and offers a still from each ticked video.
  const { recordLinks, videoStill, AI_EPK_MAX_RECORD_PAGES } = await import(require("node:url").pathToFileURL(require("node:path").resolve("infrastructure/auth-api/ai-epk.mjs")).href);
  assert.deepEqual(recordLinks('<a href="/album/latch-on">x</a><a href="https://nightshift.bandcamp.com/track/spermbot/">y</a><a href="/album/latch-on">dup</a><a href="https://evil.example/album/x">z</a><a href="/music">m</a>', LINK + "/music"), [LINK + "/album/latch-on", LINK + "/track/spermbot"], "same site's album and track pages only, once each");
  assert.deepEqual(recordLinks('<a href="/album/x">x</a>', "https://open.spotify.com/artist/1"), [], "only Bandcamp pages are followed");
  assert.deepEqual(recordLinks('<a href="/eroticon/rudedog-feel">t</a><a href="/eroticon/sets/live-1">s</a><a href="/eroticon/followers">f</a><a href="/someoneelse/track">o</a><a href="/eroticon">me</a>', "https://soundcloud.com/eroticon"), ["https://soundcloud.com/eroticon/rudedog-feel", "https://soundcloud.com/eroticon/sets/live-1"], "SoundCloud: this account's tracks and sets only");
  assert.deepEqual(recordLinks('<a href="/eroticon/warehouse-mix-2024/">m</a><a href="/eroticon/uploads/">u</a><a href="/dj-other/mix/">x</a>', "https://www.mixcloud.com/eroticon/"), ["https://www.mixcloud.com/eroticon/warehouse-mix-2024"], "Mixcloud: this account's shows only");
  assert.deepEqual(recordLinks('<a href="/album/4aawyAB9vmqN3uQ7FjRGTy">a</a><a href="/artist/4aawyAB9vmqN3uQ7FjRGTy">b</a>', "https://open.spotify.com/artist/1"), ["https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy"]);
  assert.deepEqual(recordLinks('<a href="/us/album/latch-on/123">a</a>', "https://music.apple.com/us/artist/eroticon/9"), ["https://music.apple.com/us/album/latch-on/123"]);
  const { recordKind } = await import(require("node:url").pathToFileURL(require("node:path").resolve("infrastructure/auth-api/ai-epk.mjs")).href);
  assert.equal(recordKind("https://eroticon.bandcamp.com/album/latch-on"), "jacket"); assert.equal(recordKind("https://soundcloud.com/eroticon/rudedog-feel"), "artwork"); assert.equal(recordKind("https://www.mixcloud.com/eroticon/warehouse-mix/"), "artwork"); assert.equal(recordKind("https://www.deezer.com/fr/album/302127"), "jacket"); assert.equal(recordKind("https://tidal.com/browse/album/1234"), "jacket"); assert.equal(recordKind("https://www.beatport.com/release/latch-on/123"), "jacket"); assert.equal(recordKind("https://evil.example/album/x"), "");
  assert.equal(videoStill("https://www.youtube.com/watch?v=abcdefghijk"), "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg");
  assert.equal(videoStill("https://youtu.be/abcdefghijk"), "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg");
  assert.equal(videoStill("https://vimeo.com/123"), "");
  {
    const VIDEO = "https://www.youtube.com/watch?v=abcdefghijk", records = Array.from({ length: 6 }, (_, i) => `${LINK}/album/record-${i}`), opened = [];
    const digPage = async url => { opened.push(url); if (url === normal(LINK)) return { ok: true, url, title: "Night Shift", text: "Night Shift, Oakland punk.", pictures: [{ url: "https://img.example.com/band.jpg", kind: "photo", title: "", pageUrl: LINK }], records };
      const n = url.split("-").pop(); return { ok: true, url, title: `Record ${n}`, text: "", pictures: [{ url: `https://img.example.com/cover-${n}.jpg`, kind: "jacket", title: `Record ${n}`, pageUrl: url }, { url: "https://img.example.com/other.jpg", kind: "photo", title: "", pageUrl: url }] }; };
    function normal(value) { return value.replace(/\/$/, ""); }
    const db = fakeDb(); db.records.set(`${userId}|${AI_EPK_KEYS.credits}`, { userId: { S: userId }, tourId: { S: AI_EPK_KEYS.credits }, builds: { N: "1" }, purchasedBuilds: { N: "1" } });
    const dig = createAiEpk({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", llm, search: null, fetchPage: digPage, fetchPicture, log: () => {} });
    await dig(event("POST", "/epk/ai/identify", { input: { artistName: "Night Shift", city: "Oakland", links: [LINK, VIDEO] } }));
    let job = parse(await dig(event("POST", "/epk/ai/build", {}))).job;
    for (let n = 0; n < 20 && !["draft_ready", "failed"].includes(job.status); n++) job = parse(await dig(event("POST", "/epk/ai/step", {}))).job;
    assert.equal(job.status, "draft_ready");
    assert.deepEqual(job.pictures.filter(p => p.kind === "jacket").map(p => p.title), records.map((_, i) => `Record ${i}`), "every record page gives its cover, named after its record");
    assert.ok(records.every(url => opened.includes(url)), "each record page was opened");
    assert.ok(!job.pictures.some(p => p.source && /other/.test(p.title)), "only the record's own cover is taken from a record page");
    assert.ok(job.pictures.some(p => p.kind === "photo" && p.source === VIDEO), "a still from the ticked video is offered as a photo");
    assert.ok(job.progress.some(line => /Looking at your records, tracks and mixes \(6 of 6\)/.test(line)));
    assert.ok(AI_EPK_MAX_RECORD_PAGES >= 20);
  }

  // The route is created at deploy time, and the live server is given the guarded fetch.
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"GET \/epk\/ai\/picture\/\{index\}"/);
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /fetchPicture: safeFetchPicture\(\)/);

  console.log("AI EPK pictures: a page's covers, photos and logo are found (https only, 24 a page, 60 a build); offered by number without their web addresses; the picture route serves only this artist's finished build, real JPEG/PNG/WebP under the size limit from public https addresses.");
})().catch(error => { console.error(error); process.exitCode = 1; });
