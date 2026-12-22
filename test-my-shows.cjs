"use strict";
// My shows (owner 2026-12-22): the member's own shows only, refunded tickets and the other Stripe mode left out, a removed event
// still remembered, every page read; and the page never puts a door code or a name into the collage.
const assert = require("node:assert/strict"), fs = require("node:fs");
const S = value => ({ S: String(value) });
(async () => {
  const m = await import("./infrastructure/auth-api/ticket-orders.mjs");
  const id = n => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`, rows = {}, history = [];
  const add = (n, { owner = "buyer-12345", environment = "test", status = "valid", event = true, media = "" } = {}) => {
    history.push({ pk: S("BUYER#buyer-12345"), sk: S(`TICKET#2026-12-0${n}#${id(n)}`), orderId: S(id(n)), eventId: S(id(n + 50)), title: S(`Kept ${n}`), venueName: S("Kept hall"), startsAt: S("2026-05-01T20:00:00Z"), timezone: S("UTC") });
    rows[`ORDER#${id(n)}|META`] = { buyerId: S(owner), environment: S(environment), ticketCodes: { L: [S("AB2C-9XYZ")] } };
    if (event) rows[`EVENT#${id(n + 50)}|META`] = { title: S(`Show ${n}`), venueName: S("Hall"), startsAt: S("2026-05-01T20:00:00Z"), timezone: S("UTC"), ...(media ? { mediaKey: S("flyer"), mediaType: S(media) } : {}) };
    rows[`EVENT#${id(n + 50)}|TICKET#AB2C-9XYZ`] = { code: S("AB2C-9XYZ"), attendee: S("Ana Rossi"), tierName: S("GA"), status: S(status) };
  };
  add(1, { media: "image/jpeg", status: "checked_in" }); add(2, { event: false }); add(3, { status: "refunded" }); add(4, { environment: "live" }); add(5, { owner: "someone-else" }); add(6, { media: "video/mp4" });
  class GetItemCommand { constructor(i) { this.input = i; } } class QueryCommand { constructor(i) { this.input = i; } }
  let who = "buyer-12345";
  const db = { async send(c) {
    if (c instanceof GetItemCommand) return { Item: rows[`${c.input.Key.pk.S}|${c.input.Key.sk.S}`] };
    assert.equal(c.input.ExpressionAttributeValues[":pk"].S, `BUYER#${who}`, "only the signed-in member's own rows");
    const from = c.input.ExclusiveStartKey?.n || 0, page = who === "buyer-12345" ? history.slice(from, from + 2) : []; return { Items: page, ...(from + 2 < history.length && page.length ? { LastEvaluatedKey: { n: from + 2 } } : {}) };
  } };
  const api = m.createTicketOrders({ db, commands: { GetItemCommand, QueryCommand }, authenticate: async () => who, corsHeaders: () => ({}), tableName: "T", getStripeKey: async () => "sk_test_x", signMedia: key => `https://media.test/${key}` });
  const ask = async () => { const r = await api({ requestContext: { http: { method: "GET" } }, rawPath: "/marketplace/shows", headers: {} }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
  const { shows } = await ask();
  assert.deepEqual(shows.map(show => show.title), ["Show 1", "Kept 2", "Show 6"], "refunded, live and other people's tickets stay out; a removed event is kept");
  assert.equal(shows[0].flyer, "https://media.test/flyer"); assert.equal(shows[2].flyer, "", "a video isn't a flyer");
  assert.deepEqual(shows[0].tickets, [{ code: "AB2C-9XYZ", name: "Ana Rossi", tier: "GA", in: true }]);
  who = "other-12345"; assert.deepEqual((await ask()).shows, []); who = ""; assert.equal((await ask()).status, 401);
  const page = fs.readFileSync("assets/my-shows.js", "utf8"), drawing = page.slice(page.indexOf("async function collage"), page.indexOf("async function makeCollage"));
  assert.doesNotMatch(drawing, /\.code|tickets|ticket\.name|fetch\(/, "a picture made to share never carries a door code or a name, and nothing is uploaded");
  const words = JSON.parse(page.match(/WORDS = (\{.*\});/)[1]);
  for (const [, key] of page.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)) for (const code of ["it", "fr", "es"]) assert.ok(words[code][key], `${code}: ${key}`);
  assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/shows.html"'));
  console.log("PASS My shows: own shows only, refunds and the other mode left out, removed events kept, collage without codes or names");
})().catch(error => { console.error(error); process.exitCode = 1; });
