"use strict";
// The AI EPK digs deeper (owner 2026-12-02: "look up the record companies and band members socials and find more stuff and
// make a detailed epk", "if we charge the AI ones need to be really good"): the act's Discogs read through its public API
// (profile, real name, other names, members and their other bands, releases oldest first, labels with their other
// artists), and the new fact kinds filling the booker sections (numbers, upcoming dates, for fans of, live facts, top
// cities, the team). Fake Discogs answers; nothing reaches the web.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const d = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-discogs.mjs")).href);
  const ai = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);
  assert.equal(d.discogsArtistId("https://www.discogs.com/artist/123456-Eroticon"), "123456");
  assert.equal(d.discogsArtistId("https://www.discogs.com/fr/artist/123456"), "123456");
  for (const bad of ["https://www.discogs.com/release/9-X", "https://evil.example/artist/1", "not a url"]) assert.equal(d.discogsArtistId(bad), "", bad);
  assert.equal(d.plainProfile("Formed in [b]Seattle[/b] with [a=CyborPunx] on [l=Sleeping Dragon Records] [a12345] see [url=https://x.y]site[/url] https://spam.example"), "Formed in Seattle with CyborPunx on Sleeping Dragon Records see site");

  const answers = {
    "/artists/123456": { name: "Eroticon (2)", profile: "Started in [b]1988[/b] in Seattle as part of [a=CyborPunx].", realname: "Real Name", aliases: [{ name: "DJ Eroticon" }], namevariations: ["Eroticon 6"], groups: [{ name: "CyborPunx" }], urls: ["https://eroticon.bandcamp.com", "http://insecure.example"], members: [{ id: 7, name: "Ana Rossi", active: true }, { id: 8, name: "Bo (3)", active: false }] },
    "/artists/7": { name: "Ana Rossi", realname: "Anna Rossi", groups: [{ name: "Night Shift" }, { name: "Eroticon" }] },
    "/artists/8": { name: "Bo", groups: [] },
    "/artists/123456/releases?sort=year&sort_order=asc&per_page=100": { releases: [{ id: 50, title: "First Light", year: 1996, label: "Sleeping Dragon Records", format: "12\"", role: "Main", type: "release" }, { id: 51, title: "Latch-On", year: 2021, label: "Sleeping Dragon Records", format: "12\", EP", role: "Main", type: "release" }, { id: 52, title: "Guest Spot", year: 2000, label: "Other", role: "Appearance" }] },
    "/releases/50": { labels: [{ id: 900, name: "Sleeping Dragon Records" }] },
    "/labels/900": { name: "Sleeping Dragon Records", profile: "Independent label from [b]Paris[/b], since 1994." },
    "/labels/900/releases?per_page=50": { releases: [{ artist: "Eroticon" }, { artist: "Hazard Unit" }, { artist: "Various" }, { artist: "Night Shift" }] }
  };
  const asked = [];
  const fetchJson = async p => { asked.push(p); return answers[p] || null; };
  const found = await d.researchDiscogs(fetchJson, { links: ["https://eroticon.bandcamp.com/", "https://www.discogs.com/artist/123456-Eroticon"] });
  assert.equal(found.url, "https://www.discogs.com/artist/123456");
  for (const line of ["Discogs artist: Eroticon.", "Started in 1988 in Seattle as part of CyborPunx.", "Real name as credited: Real Name.", "Also records as: DJ Eroticon.", "Member of: CyborPunx.", "- Ana Rossi, credited as Anna Rossi; also in Night Shift.", "- Bo (former member).", "- First Light (1996), Sleeping Dragon Records, 12\".", "First release on Discogs: 1996.", "Other artists on the label: Hazard Unit, Night Shift."]) assert.ok(found.text.includes(line), `has: ${line}\n${found.text}`);
  assert.ok(!found.text.includes("Guest Spot"), "appearances on others' records aren't the act's releases");
  assert.match(found.text, /Label Sleeping Dragon Records \(2 releases with this act\): Independent label from Paris, since 1994\./);
  assert.deepEqual(found.sites, ["https://eroticon.bandcamp.com"], "the act's own https sites");
  assert.ok(asked.length <= 25, `within Discogs' unsigned limit (${asked.length})`);
  assert.equal(await d.researchDiscogs(fetchJson, { links: ["https://eroticon.bandcamp.com/"] }), null, "no Discogs link, no search");

  // The reader keeps to api.discogs.com.
  const seen = [];
  const reader = d.safeFetchDiscogs({ fetcher: async url => { seen.push(url); return { ok: true, headers: { get: () => "application/json" }, text: async () => "{\"name\":\"X\"}" }; }, resolver: async () => [{ address: "104.18.0.1" }] });
  assert.deepEqual(await reader("/artists/1"), { name: "X" });
  assert.equal(await reader("https://evil.example/artists/1"), null);
  assert.deepEqual(seen, ["https://api.discogs.com/artists/1"]);

  // New fact kinds, checked and mapped into the booker sections.
  const src = "https://www.discogs.com/artist/123456", next = `${new Date().getFullYear() + 1}`;
  const facts = ai.validateFacts({ facts: [
    { kind: "stat", title: "1.2M", text: "Streams on Latch-On", date: "2026" },
    { kind: "stat", title: "lots", text: "no number" },
    { kind: "upcoming", date: `${next}-03-05`, title: "Paradiso", text: "Spring tour", city: "Amsterdam", url: "https://tickets.example/p" },
    { kind: "upcoming", date: `${next}-02-30`, title: "Not a day" },
    { kind: "upcoming", date: "2001-01-01", title: "Long gone" },
    { kind: "fansof", title: "Front 242" },
    { kind: "live", role: "Set length", text: "60–90 min" },
    { kind: "contact", role: "Label", title: "Sleeping Dragon Records", email: "info@sleepingdragon.example" },
    { kind: "contact", role: "Booking agent", title: "", email: "not an email" },
    { kind: "city", title: "Berlin" },
    { kind: "member", title: "Ana Rossi", role: "synths", text: "also in Night Shift" },
    { kind: "label", title: "Sleeping Dragon Records", text: "Paris label since 1994" }
  ].map(fact => ({ text: "", title: "", year: "", label: "", outlet: "", date: "", quote: "", city: "", role: "", email: "", url: "", ...fact, sourceUrl: src })) }, [src]);
  assert.deepEqual(facts.map(fact => fact.kind), ["stat", "upcoming", "upcoming", "fansof", "live", "contact", "city", "member", "label"], "a number needs a digit, a date a real day, a contact a role and a name or real email");
  const draft = ai.buildDraft({ input: { artistName: "Eroticon", city: "SF", genre: "", links: [] }, confirmed: [src], facts, writing: { shortPitch: "", shortBio: "x", bio: "y", bookingPitch: "", checklist: [], look: "techno", factIds: [] } });
  assert.deepEqual(draft.kit.stats, [{ value: "1.2M", label: "Streams on Latch-On, 2026" }]);
  assert.deepEqual(draft.kit.upcomingShows, [{ date: `${next}-03-05`, event: "Spring tour", venue: "Paradiso", city: "Amsterdam", time: "", tickets: "https://tickets.example/p" }], "past dates never reach the draft");
  assert.deepEqual(draft.kit.fansOf, ["Front 242"]); assert.deepEqual(draft.kit.topCities, ["Berlin"]);
  assert.deepEqual(draft.kit.liveFacts, [{ label: "Set length", text: "60–90 min" }]);
  assert.deepEqual(draft.kit.teamContacts, [{ role: "Label", name: "Sleeping Dragon Records", email: "info@sleepingdragon.example" }]);
  assert.deepEqual(draft.kit.lineup, ["Ana Rossi - synths - also in Night Shift"]);
  for (const field of ["stats", "upcomingShows", "fansOf", "topCities", "liveFacts", "teamContacts"]) assert.ok(draft.aiFields.includes(field) && draft.sources[field].includes(src), `${field} is marked and sourced`);
  // The writer is asked for a detailed bio built on labels and members; the fact reader knows the new kinds.
  assert.match(JSON.stringify(ai.FACTS_SCHEMA), /"stat".*"upcoming".*"contact"/);
  console.log("AI EPK digs deeper: Discogs (profile, real name, other names, members and their other bands, releases oldest first, labels and their other artists, the act's own sites) within the unsigned limit; numbers, upcoming dates, for fans of, live facts, top cities and the team checked and filled into the booker sections, each sourced.");
})().catch(error => { console.error(error); process.exit(1); });
