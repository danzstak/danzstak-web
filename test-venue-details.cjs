"use strict";
// Owner 2026-12-01: "When users unlock the club they should get all the info socials and such."
// Club tiles open only after unlock; the unlocked club shows its social pages and capacity from its own site.
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const mod = await import("./infrastructure/auth-api/venue-details.mjs");
  // Capacity: only what the site says, in the usual wordings and languages; never a year or a street number.
  assert.equal(mod.extractCapacity("<p>Capacity: 700</p>"), 700);
  assert.equal(mod.extractCapacity("<div>The room holds up to 1,200 people</div>"), 1200);
  assert.equal(mod.extractCapacity("<li>500-capacity ballroom</li>"), 500);
  assert.equal(mod.extractCapacity("Capienza 300 persone"), 300);
  assert.equal(mod.extractCapacity("<p>Since 1998 at 565 Broadway</p>"), null);
  assert.equal(mod.extractCapacity("<script>var capacity = 900</script><p>Live music</p>"), null, "scripts are not read");
  // Socials from links on the page; share buttons and posts are not the club's page.
  const page = `<a href="https://www.instagram.com/spanishballroom/">IG</a><a href="https://www.facebook.com/sharer/sharer.php?u=x">share</a>
    <a href="https://www.facebook.com/TheSpanishBallroom">FB</a><a href="https://twitter.com/intent/tweet?x">tw</a><a href="https://x.com/spanishballroom">X</a>
    <a href="https://www.tiktok.com/@spanishballroom">TT</a><a href="https://www.youtube.com/@spanishballroom">YT</a><a href="mailto:booking@spanishballroom.com">mail</a><p>Capacity 700</p>`;
  const read = mod.readVenuePage(page, "https://spanishballroom.com/");
  assert.equal(read.social.instagram, "https://www.instagram.com/spanishballroom");
  assert.equal(read.social.facebook, "https://www.facebook.com/TheSpanishBallroom");
  assert.equal(read.social.x, "https://x.com/spanishballroom");
  assert.equal(read.social.tiktok, "https://www.tiktok.com/@spanishballroom");
  assert.equal(read.social.youtube, "https://www.youtube.com/@spanishballroom");
  assert.equal(read.capacity, 700);
  assert.deepEqual(read.emails, ["booking@spanishballroom.com"]);
  assert.deepEqual(mod.cleanSocial({ instagram: "javascript:alert(1)", facebook: "https://facebook.com/a-club", other: "https://x.example" }), { facebook: "https://facebook.com/a-club" });

  // The route: saved club, unlocked when it has a contact, cached on the club record.
  const unlocks = new Set(), directory = new Map([["club-with-mail", {}], ["club-no-contact", {}]]), lookups = [];
  const venues = [
    { venueKey: "club-with-mail", name: "The Spanish Ballroom", websites: ["https://spanishballroom.com/"], emails: ["booking@spanishballroom.com"], phones: [] },
    { venueKey: "club-no-contact", name: "Airport Tavern", websites: ["https://airporttavern.com/"], emails: [], phones: [] }
  ];
  const db = { async send(command) {
    const input = command.input, key = input.Key;
    if (command.kind === "get" && key.tourId?.S === "booking-workspace-v1") return { Item: { plan: { S: JSON.stringify({ venues }) } } };
    if (command.kind === "get" && key.tourId) return unlocks.has(`${key.userId.S}|${key.tourId.S}`) ? { Item: { status: { S: "active" } } } : {};
    if (command.kind === "get") { const item = directory.get(key.venueKey.S); return { Item: item && Object.keys(item).length ? item : undefined }; }
    if (command.kind === "update") {
      assert.match(input.ConditionExpression, /attribute_exists\(venueKey\)/, "a lookup never creates a club record");
      const item = directory.get(key.venueKey.S); if (!item) { const error = new Error("x"); error.name = "ConditionalCheckFailedException"; throw error; }
      for (const [name, value] of Object.entries(input.ExpressionAttributeValues)) item[{ ":social": "detailSocial", ":emails": "detailEmails", ":phones": "detailPhones", ":at": "detailsCheckedAt", ":capacity": "capacity" }[name]] = value;
      return {};
    }
  } };
  class GetItemCommand { constructor(input) { this.input = input; this.kind = "get"; } }
  class UpdateItemCommand { constructor(input) { this.input = input; this.kind = "update"; } }
  const service = mod.createVenueDetails({ db, commands: { GetItemCommand, UpdateItemCommand }, toursTable: "T", directoryTable: "D", now: () => Date.parse("2026-12-01T20:00:00Z"),
    lookUp: async url => { lookups.push(url); return { social: { instagram: "https://www.instagram.com/club" }, capacity: 700, emails: ["info@club.example"], phones: ["253-555-0100"] }; } });
  const reply = (statusCode, body) => ({ statusCode, body });

  let answer = await service.details("u1", { venueKey: "club-with-mail" }, reply);
  assert.equal(answer.statusCode, 402, "a club with a booking contact stays shut until it is unlocked");
  assert.equal(answer.body.locked, true);
  assert.equal(lookups.length, 0, "nothing is fetched for a locked club");
  unlocks.add("u1|TOUR_MANAGER#CONTACT_UNLOCK#club-with-mail");
  answer = await service.details("u1", { venueKey: "club-with-mail" }, reply);
  assert.equal(answer.statusCode, 200);
  assert.deepEqual(answer.body.social, { instagram: "https://www.instagram.com/club" });
  assert.equal(answer.body.capacity, 700);
  assert.deepEqual(answer.body.emails, ["info@club.example"]);
  answer = await service.details("u2", { venueKey: "club-with-mail" }, reply);
  assert.equal(answer.statusCode, 402, "another member's unlock opens nothing for this member");
  await service.details("u1", { venueKey: "club-with-mail" }, reply);
  assert.equal(lookups.length, 1, "the second look comes from the club record, not the site");

  answer = await service.details("u1", { venueKey: "club-no-contact" }, reply);
  assert.equal(answer.statusCode, 200, "a club with no direct contact has nothing to sell and opens free");
  assert.deepEqual(answer.body.emails, [], "a free club never hands out contacts found on its site");
  assert.deepEqual(answer.body.phones, []);
  assert.equal(answer.body.capacity, 700);
  assert.equal((await service.details("u1", { venueKey: "not-saved-club" }, reply)).statusCode, 409);
  assert.equal((await service.details("u1", { venueKey: "../x" }, reply)).statusCode, 400);

  // Wiring.
  const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(api, /method === "GET" && event\.queryStringParameters\?\.details\) return await venueDetails\.details\(userId, \{ venueKey: event\.queryStringParameters\.details \}, reply\)/, "details ride the booking-pipeline GET: no new API route");
  const page2 = fs.readFileSync("assets/booking-selections.js", "utf8");
  assert.match(page2, /booking-pipeline\?details=\$\{encodeURIComponent\(venueKey\)\}/, "the page asks for an open club's details");
  assert.match(page2, /venue-tile-open/, "each club is a tile");
  console.log("Venue details checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
