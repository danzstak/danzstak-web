"use strict";
// Every fifth post in Mix (owner 2026-12-01): the server side. /mix/slots gives the newest published EPKs and the newest
// verified acts (with the page they verified on, https only), from the published partition only; publishing stores the
// proof page; the route is public data only, origin-checked, created at deploy and smoke-checked.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { pathToFileURL } = require("node:url");
class QueryCommand { constructor(input) { this.input = input; } }
(async () => {
  const { createEpkSearch } = await import(pathToFileURL(path.resolve("infrastructure/auth-api/epk-search.mjs")).href);
  const kit = (name, extra = {}) => JSON.stringify({ artistName: name, genres: ["Techno"], hometown: "Oakland", media: [], ...extra });
  const items = [
    { tourId: { S: "epk-old" }, plan: { S: kit("Old Act") }, updatedAt: { S: "2026-11-01T00:00:00Z" } },
    { tourId: { S: "epk-new" }, plan: { S: kit("New Act") }, updatedAt: { S: "2026-12-01T00:00:00Z" } },
    { tourId: { S: "epk-ver" }, plan: { S: kit("Eroticon") }, updatedAt: { S: "2026-11-20T00:00:00Z" }, verifiedAt: { S: "2026-11-30T00:00:00Z" }, verifiedUrl: { S: "https://soundcloud.com/eroticon" } },
    { tourId: { S: "epk-bad" }, plan: { S: kit("Plain Http") }, updatedAt: { S: "2026-11-10T00:00:00Z" }, verifiedAt: { S: "2026-11-29T00:00:00Z" }, verifiedUrl: { S: "http://example.com/x" } },
    // An act with an older second published EPK (owner 2026-12-01: four Eroticon EPKs) takes one card, its newest.
    { tourId: { S: "epk-ver-old" }, plan: { S: kit("Eroticon") }, updatedAt: { S: "2026-10-01T00:00:00Z" }, verifiedAt: { S: "2026-10-02T00:00:00Z" }, verifiedUrl: { S: "https://bandcamp.com/x" } }
  ];
  let asked = null;
  const db = { send: async command => { asked = command.input; return { Items: items }; } };
  const search = createEpkSearch({ db, QueryCommand, tableName: "Tours", partition: "epk-public" });
  const { status, body } = await search.recent();
  assert.equal(status, 200);
  assert.equal(asked.ExpressionAttributeValues[":p"].S, "epk-public", "published EPKs only");
  assert.match(asked.ProjectionExpression, /verifiedUrl/);
  assert.deepEqual(body.epks.map(entry => entry.name), ["New Act", "Eroticon", "Plain Http", "Old Act"], "newest first");
  assert.deepEqual(body.verified.map(entry => entry.name), ["Eroticon", "Plain Http"], "the newest verified first");
  assert.equal(body.verified[0].verifiedUrl, "https://soundcloud.com/eroticon");
  assert.equal(body.verified[1].verifiedUrl, "", "a proof page that isn't https is never passed on");
  assert.ok(!JSON.stringify(body).includes("booking"), "no booking details");
  const broken = createEpkSearch({ db: { send: async () => { throw Object.assign(new Error("x"), { name: "ProvisionedThroughputExceededException" }); } }, QueryCommand, tableName: "T", partition: "epk-public" });
  const down = await broken.recent();
  assert.equal(down.status, 503); assert.ok(!JSON.stringify(down.body).includes("Provisioned"), "no AWS detail");
  // The EPK's own link-preview card (owner 2026-12-03): only when the card is on and belongs to the EPK's owner.
  const published = [
    { tourId: { S: "epk-card" }, plan: { S: kit("Card Act") }, updatedAt: { S: "2026-12-02T00:00:00Z" }, ownerId: { S: "u1" } },
    { tourId: { S: "epk-off" }, plan: { S: kit("Off Act") }, updatedAt: { S: "2026-12-01T00:00:00Z" }, ownerId: { S: "u2" } },
    { tourId: { S: "epk-other" }, plan: { S: kit("Other Act") }, updatedAt: { S: "2026-11-30T00:00:00Z" }, ownerId: { S: "u3" } }];
  const cardRows = [
    { tourId: { S: "epk-card" }, ownerId: { S: "u1" }, cardKey: { S: "users/x/y.jpg" }, sig: { S: "abcdef0123456789abcd" } },
    { tourId: { S: "epk-off" }, ownerId: { S: "u2" } }, // the artist turned the card off
    { tourId: { S: "epk-other" }, ownerId: { S: "someone-else" }, cardKey: { S: "users/x/z.jpg" }, sig: { S: "0123456789abcdef" } }];
  const withCards = createEpkSearch({ db: { send: async command => ({ Items: command.input.ExpressionAttributeValues[":p"].S === "epk-card-partition" ? cardRows : published }) }, QueryCommand, tableName: "Tours", partition: "epk-public", cardPartition: "epk-card-partition" });
  const previews = Object.fromEntries((await withCards.recent()).body.epks.map(entry => [entry.name, entry.preview]));
  assert.deepEqual(previews, { "Card Act": "https://danzstak.com/e/epk-card/card.jpg?v=abcdef0123456789", "Off Act": "", "Other Act": "" }, JSON.stringify(previews));
  const cardsDown = createEpkSearch({ db: { send: async command => { if (command.input.ExpressionAttributeValues[":p"].S === "epk-card-partition") throw new Error("x"); return { Items: published }; } }, QueryCommand, tableName: "Tours", partition: "epk-public", cardPartition: "epk-card-partition" });
  assert.equal((await cardsDown.recent()).body.epks.length, 3, "without the cards, Mix still shows the EPKs");
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /partition: epkPublicPartition, cardPartition: EPK_CARD_PARTITION/);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /if \(method === "GET" && path === "\/mix\/slots"\) return await mixSlots\(event\);/);
  assert.match(index, /async function mixSlots\(event\)[\s\S]{0,300}allowedOrigins\.has\(event\.headers\?\.origin\)/, "origin-checked");
  assert.match(index, /verifiedUrl: \{ S: String\(verified\.checkedUrl\)\.slice\(0, 600\) \}/, "publishing stores the page the act verified on");
  assert.match(fs.readFileSync("infrastructure/auth-api/artist-verification.mjs", "utf8"), /status: "verified", verifiedAt: view\.verifiedAt, method: view\.method, checkedUrl: view\.checkedUrl/);
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"GET \/mix\/slots"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /path: "\/mix\/slots"/);
  const feed = fs.readFileSync("feed.html", "utf8");
  assert.ok(feed.includes("assets/mix-slots.js") && feed.includes("assets/mix-slots.css"));
  assert.match(fs.readFileSync("assets/mix-slots.js", "utf8"), /EVERY = 4/, "a card after every fourth post: one in five");
  console.log("Mix slots (server): ok (newest published and verified EPKs, https proof pages only, no AWS detail, origin-checked route, deploy list and smoke check).");
})().catch(error => { console.error(error); process.exitCode = 1; });
