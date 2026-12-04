"use strict";
// EPK search (owner 2026-11-30, on the EPK page: "should say search EPK not people"). Published EPKs only, by act,
// genre or town; one Query of the published partition, kept for a minute; nothing private ever comes back.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const s = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-search.mjs")).href);
  class QueryCommand { constructor(input) { this.input = input; } }
  const kit = (name, genres, hometown, extra = {}) => JSON.stringify({ artistName: name, genres, hometown, shortPitch: `${name} live`, bookingEmail: "private@example.com", bookingPhone: "+1 555 0100", media: [{ key: `users/aaaaaaaaaaaaaaaaaaaaaaaa/${name.length}.png`, role: "logo", contentType: "image/png", public: true }, { key: "users/aaaaaaaaaaaaaaaaaaaaaaaa/secret.png", role: "press-photo", contentType: "image/png", public: false }], ...extra });
  const rows = [
    { tourId: { S: "eroticon-epk2" }, plan: { S: kit("Eroticon", ["Electronic", "electronic", "House", "Techno"], "San Francisco") }, updatedAt: { S: "2026-11-30T20:00:00Z" }, verifiedAt: { S: "2026-11-01" } },
    { tourId: { S: "night-shift" }, plan: { S: kit("Night Shift", ["Punk"], "Oakland") }, updatedAt: { S: "2026-11-20T00:00:00Z" } },
    { tourId: { S: "sleeping-dragon" }, plan: { S: kit("Sleeping Dragon Records", ["Techno"], "Berlin") }, updatedAt: { S: "2026-11-10T00:00:00Z" } },
    { tourId: { S: "café-noir" }, plan: { S: kit("Bad Id", ["Techno"], "Paris") } },
    { tourId: { S: "broken" }, plan: { S: "{not json" } },
    { tourId: { S: "nameless" }, plan: { S: JSON.stringify({ genres: ["Techno"] }) } }
  ];
  let queries = 0, now = 0;
  const db = { async send(command) {
    queries += 1;
    assert.ok(command instanceof QueryCommand, "a Query, never a Scan");
    assert.equal(command.input.ExpressionAttributeValues[":p"].S, "epk-public", "only the published partition");
    const start = command.input.ExclusiveStartKey ? 3 : 0;
    return { Items: rows.slice(start, start + 3), ...(start ? {} : { LastEvaluatedKey: { userId: { S: "epk-public" }, tourId: { S: "sleeping-dragon" } } }) };
  } };
  const search = s.createEpkSearch({ db, QueryCommand, tableName: "Tours", partition: "epk-public", sign: key => `https://cdn.example/${key}?sig=1`, clock: () => now });

  const techno = await search("techno");
  assert.equal(techno.status, 200);
  assert.deepEqual(techno.body.results.map(item => item.publicId), ["eroticon-epk2", "sleeping-dragon"], "every page read; bad ids, broken and nameless records left out; newest first on a tie");
  const one = techno.body.results[0];
  assert.deepEqual(Object.keys(one).sort(), ["genres", "hometown", "name", "picture", "pitch", "publicId", "url", "verified"]);
  assert.deepEqual(one.genres, ["Electronic", "House", "Techno"], "a genre once");
  assert.equal(one.url, "https://danzstak.com/e/eroticon-epk2");
  assert.match(one.picture, /^https:\/\/cdn\.example\/users\/aaaaaaaaaaaaaaaaaaaaaaaa\/8\.png\?sig=1$/, "the public logo, signed");
  // Owner 2026-12-01: an EPK in Mix drawn as a letter: any public picture counts (a record jacket), else the typed picture link.
  const s2 = await import(require("node:url").pathToFileURL(require("node:path").join(__dirname, "infrastructure/auth-api/epk-search.mjs")).href);
  assert.equal(s2.indexEntry("x", { artistName: "A", media: [{ role: "artwork", public: true, contentType: "image/jpeg", key: "k/j.jpg" }] }).pictureKey, "k/j.jpg", "a record jacket when nothing else");
  assert.equal(s2.indexEntry("x", { artistName: "A", heroImage: "https://img.example/hero.jpg", media: [{ role: "press-photo", public: false, contentType: "image/jpeg", key: "k/p.jpg" }] }).pictureUrl, "https://img.example/hero.jpg", "the typed picture link when no public picture");
  // The Mix poster (owner 2026-12-04, "You can do better"): a real photo of the act, never a logo or a cover; the logo apart.
  { const e = s2.indexEntry("x", { artistName: "A", media: [{ role: "logo", featured: true, public: true, contentType: "image/png", key: "k/l.png" }, { role: "artwork", public: true, contentType: "image/jpeg", key: "k/a.jpg" }, { role: "press-photo", public: true, contentType: "image/jpeg", key: "k/p.jpg" }, { role: "biography", public: false, contentType: "image/jpeg", key: "k/b.jpg" }] });
    assert.deepEqual([e.photoKey, e.logoKey], ["k/p.jpg", "k/l.png"], "the poster photo is the press photo, the logo apart"); }
  assert.equal(s2.indexEntry("x", { artistName: "A", media: [{ role: "artwork", featured: true, public: true, contentType: "image/jpeg", key: "k/a.jpg" }] }).photoKey, "", "a cover is never the poster photo");
  assert.equal(s2.indexEntry("x", { artistName: "A", heroImage: "javascript:alert(1)" }).pictureUrl, "", "https links only");
  assert.equal(s2.indexEntry("x", { artistName: "A", heroImage: "https://img.example/hero.jpg", media: [{ role: "logo", public: true, contentType: "image/png", key: "k/l.png" }] }).pictureUrl, "", "an uploaded public picture comes first");
  assert.equal(one.verified, true);
  assert.ok(!JSON.stringify(techno.body).includes("private@example.com") && !JSON.stringify(techno.body).includes("555") && !JSON.stringify(techno.body).includes("secret"), "no booking details or private files");
  assert.equal(queries, 2, "two pages read");

  // The act's own name ranks first; words must all match; accents and case don't matter.
  assert.deepEqual((await search("ero")).body.results.map(item => item.name), ["Eroticon"]);
  assert.deepEqual((await search("dragon berlin")).body.results.map(item => item.name), ["Sleeping Dragon Records"]);
  assert.deepEqual((await search("SAN FRANCÍSCO")).body.results.map(item => item.name), ["Eroticon"]);
  assert.deepEqual((await search("punk berlin")).body.results, [], "every word must match");
  assert.equal(queries, 2, "kept for a minute");
  now += s.EPK_SEARCH_TTL_MS + 1; await search("techno"); assert.equal(queries, 4, "read again after a minute");

  // Too short, and a database that fails.
  assert.equal((await search("a")).status, 400);
  const broken = s.createEpkSearch({ db: { async send() { throw Object.assign(new Error("AccessDeniedException: arn:aws:iam::123"), { name: "AccessDeniedException" }); } }, QueryCommand, tableName: "Tours", partition: "epk-public" });
  const failed = await broken("techno");
  assert.equal(failed.status, 503); assert.ok(!/arn:|AccessDenied/.test(JSON.stringify(failed.body)), "no raw AWS error");

  // Wired: the route, the deploy route list, the smoke check.
  const index = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/index.mjs"), "utf8");
  assert.match(index, /method === "GET" && path === "\/epk\/search"\) return await searchEpks\(event\)/);
  assert.match(fs.readFileSync(path.join(__dirname, "aws-deploy-auth-api.ps1"), "utf8"), /"GET \/epk\/search"/);
  assert.match(fs.readFileSync(path.join(__dirname, "scripts/deploy-smoke.cjs"), "utf8"), /\/epk\/search\?q=a/);
  // The EPK page's box searches EPKs.
  assert.match(fs.readFileSync(path.join(__dirname, "epk.html"), "utf8"), /<body[^>]+data-top-search="epk"/);
  console.log("EPK search: published partition only (Query, paged), act / genre / town with every word required and the name first, a genre once, public logo signed, no booking details or private files, kept a minute, 400 under 2 letters, 503 with no AWS detail; route, deploy list, smoke check and the EPK page's box wired.");
})().catch(error => { console.error(error); process.exit(1); });
