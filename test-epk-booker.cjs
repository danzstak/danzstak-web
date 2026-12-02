"use strict";
// What a booker reads first (owner 2026-12-02: "make the epks simulate these types of EPK"): the server keeps the numbers,
// For fans of, what you're booking, formats, top cities, upcoming dates, Available for, reply time and the team, in shape
// and within limits; a date that isn't a real day, a ticket link that isn't https and an email that isn't one are dropped;
// the team reaches the public page only when the artist ticks it; music links keep up to 60 (Find my music).
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const { cleanEpk, epkForViewer } = await import("./infrastructure/auth-api/index.mjs");
  const kit = cleanEpk({
    artistName: "Cold Harbour",
    stats: [{ value: "650+", label: "Average draw" }, { value: "", label: "no number" }, { value: "14", label: "Sold out" }, { value: "1.2M", label: "Streams" }, { value: "9", label: "a fourth" }],
    fansOf: ["Wolf Alice", "", "x".repeat(90)], topCities: ["Leeds"],
    liveFacts: [{ label: "Set", text: "60 min" }, { label: "Empty", text: "" }, "string"],
    formats: [{ name: "Full band", detail: "45–75 min" }, { name: "", detail: "no name" }],
    upcomingShows: [{ date: "2027-03-05", venue: "Noorderzaal", city: "Amsterdam", tickets: "https://t.example/a" }, { date: "2027-02-30", venue: "Not a day" }, { date: "5 Mar 2027", venue: "Not ISO" }, { date: "2027-04-01", venue: "Paradiso", tickets: "javascript:alert(1)" }, { date: "2027-05-01", city: "No venue or event" }],
    openDates: "Open dates: March", replyTime: "48 hours", availableFor: ["Spring tour"],
    teamContacts: [{ role: "Agent", name: "Tom", email: "TOM@Example.com" }, { role: "Press", name: "", email: "not-an-email" }, { role: "", name: "No role" }],
    musicLinks: Array.from({ length: 70 }, (_, n) => ({ label: `Track ${n}`, url: `https://x.bandcamp.com/track/${n}` })),
    publicDetails: { contacts: false }
  });
  assert.deepEqual(kit.stats.map(item => item.value), ["650+", "14", "1.2M"], "three numbers at most, each with its number");
  assert.equal(kit.fansOf.length, 2); assert.equal(kit.fansOf[1].length, 60);
  assert.deepEqual(kit.liveFacts, [{ label: "Set", text: "60 min" }]);
  assert.deepEqual(kit.formats, [{ name: "Full band", detail: "45–75 min" }]);
  assert.deepEqual(kit.upcomingShows.map(show => [show.date, show.venue, show.tickets]), [["2027-03-05", "Noorderzaal", "https://t.example/a"], ["2027-04-01", "Paradiso", ""]], "real days only, https tickets only");
  assert.deepEqual(kit.teamContacts, [{ role: "Agent", name: "Tom", email: "tom@example.com" }], "a role and a name or a real email");
  assert.equal(kit.musicLinks.length, 60, "Find my music keeps up to 60 links");
  assert.equal(kit.publicDetails.contacts, false);
  // The team on the public page only when ticked; the owner always sees it.
  assert.deepEqual(epkForViewer(kit, true, false).teamContacts, [], "hidden publicly unless ticked");
  assert.equal(epkForViewer(kit, false, true).teamContacts.length, 1, "the owner sees the team");
  const shown = cleanEpk({ artistName: "Cold Harbour", teamContacts: [{ role: "Agent", name: "Tom" }], publicDetails: { contacts: true } });
  assert.equal(epkForViewer(shown, true, false).teamContacts.length, 1, "shown when ticked");
  assert.deepEqual(epkForViewer({ artistName: "Old", teamContacts: [{ role: "Agent", name: "Tom" }] }, true, false).teamContacts, [], "a kit without the choice keeps the team private");
  // The builder loads the module before epk.js and the page carries its styles.
  const page = fs.readFileSync("epk.html", "utf8");
  assert.ok(page.indexOf("assets/epk-booker.js") < page.indexOf("assets/epk.js?"), "epk-booker.js before epk.js");
  assert.match(page, /assets\/epk-booker\.css/);
  for (const id of ["bookerStats", "fansOf", "topCities", "liveFacts", "formats", "upcomingShows", "openDates", "availableFor", "replyTime", "teamContacts", "publicContacts"]) assert.match(page, new RegExp(`id="${id}"`), id);
  console.log("EPK booker sections: numbers (3), For fans of, what you're booking, formats, top cities, real upcoming dates with https tickets, Available for, reply time and the team kept in shape; the team public only when ticked; 60 music links.");
})().catch(error => { console.error(error); process.exit(1); });
