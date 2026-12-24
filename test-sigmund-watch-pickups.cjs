"use strict";
// SIGMUND-WATCH part 3, which release a mention is a pickup for (docs/sigmund-training/finder.md Part 13 point 2; owner
// 16 Dec 2026, "Match the headline": a mention counts for the release whose headline, or a translation of it, is in the
// article, within 30 days of that release going out; a site the release wasn't sent to counts; no match stays a
// mention). Offline: the headlines are the ones the release really went out under; case, accents and punctuation don't
// matter, a shortened headline doesn't count; the 30 days hold for dated and undated pages; nothing but the release, the
// headline matched and the date is returned.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const W = await import("./infrastructure/auth-api/sigmund-watch.mjs");
  const R = await import("./infrastructure/auth-api/press-results.mjs");
  const DAY = 86400000;
  const launch = R.pressRelease("2026-12-24");

  // --- The launch release's headlines are the ones in the sent record (v1, v2, v3; v4, v5 and v6 kept v3; w5now and v7
  // added 24 Dec), nothing added.
  const sent = JSON.parse(fs.readFileSync("data/press/launch-2026-12-24-sent.json", "utf8"));
  const recorded = ["v1", "v2", "v3", "w5now", "v7"].map(version => sent.titles[version].headline.replace(/\s*\(owner's title\)$/, ""));
  assert.deepEqual([...launch.headlines], recorded, "the release's headlines are the sent record's, in order");
  assert.equal(launch.pressTitle, recorded[2], "the press title is v3's headline");
  assert.equal(sent.titles.v6.headline, recorded[2], "v6 (sent from 14 Dec) kept v3's headline, so the list needs no fourth");
  assert.equal(W.releaseHeadlines(launch).length, 5, "five distinct headlines, the press title counted once");

  // --- The 21 Dec release (Sigmund opens to other AI apps): its two headlines are the sent record's, and a page that
  // prints one is that release's pickup, not the launch's.
  const r21 = R.pressRelease("2026-12-21");
  const sent21 = JSON.parse(fs.readFileSync("data/press/2026-12-21-sent.json", "utf8"));
  assert.deepEqual([...r21.headlines], [sent21.headlines.v1, sent21.headlines["v2-booking-agent-tool"]]);
  assert.equal(r21.distributedOn, "2026-12-21");
  const r21hit = W.pickupFor({ title: "News", text: `Oakland. ${sent21.headlines["v2-booking-agent-tool"]}. More.`, at: "2026-12-23T09:00:00Z" });
  assert.equal(r21hit.release, "2026-12-21");
  // The doors-open wave's headline (v7) counts for the launch.
  assert.equal(W.pickupFor({ title: sent.titles.v7.headline, text: "", at: "2026-12-26T09:00:00Z" }).release, "2026-12-24");
  assert.equal(W.PICKUP_DAYS, 30);

  // --- The headline in the article's text, as the page prints it, makes it this release's pickup.
  const body = "Berlin, 20 Dec. DanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bands. Read on.";
  const hit = W.pickupFor({ title: "Weekly news", text: body, at: "2026-12-20T09:00:00Z" });
  assert.deepEqual(hit, { release: "2026-12-24", headline: W.headlineText(recorded[2]), publishedAt: "2026-12-20T09:00:00.000Z", dated: true });
  assert.deepEqual(Object.keys(hit).sort(), ["dated", "headline", "publishedAt", "release"], "nothing from the page but its date");
  // In the title, another case, punctuation and accents: still the same headline.
  assert.equal(W.pickupFor({ title: "NEW MUSIC SOCIAL NETWORK DANZSTAK OPENS DEC 24 — FOR ARTISTS LEAVING BILLIONAIRE OWNED PLATFORMS", text: "", at: "2026-12-12T00:00:00Z" })?.release, "2026-12-24");
  assert.equal(W.pickupFor({ title: "DanzStak, the Prémier Social Network for Art, Opens Its Doors on Christmas Eve", at: "2026-12-13T00:00:00Z" })?.release, "2026-12-24");

  // --- A shortened or reworded headline, or a page that only names DanzStak, stays a mention.
  assert.equal(W.pickupFor({ title: "DanzStak debuts tour booking network", text: "", at: "2026-12-20T00:00:00Z" }), null, "a shortened headline");
  assert.equal(W.pickupFor({ title: "DanzStak launches a booking network and press wire for indie bands", at: "2026-12-20T00:00:00Z" }), null, "a reworded headline");
  const page = { title: "Our picks", text: "We tried DanzStak this week.", link: "https://zine.example/picks", at: "2026-12-20T00:00:00Z" };
  assert.equal(W.findMentions([page], "zine.example").length, 1, "it is a mention");
  assert.equal(W.pickupFor(page), null, "but no release's pickup");
  // A headline glued to another word is not that headline.
  assert.equal(W.pickupFor({ text: "xDanzStak Debuts Tour Booking Network and Press Wire Built for Independent Bandsx", at: "2026-12-20T00:00:00Z" }), null);

  // --- Within 30 days of going out (first send 11 Dec, a day's grace before it), dated by the page's own date.
  const at = date => W.pickupFor({ text: body, at: date });
  assert.equal(at("2027-01-10T00:00:00Z")?.release, "2026-12-24", "30 days after the first send, 11 Dec (owner 16 Dec: \"Count from 11 Dec\")");
  assert.equal(at("2027-01-10T00:00:01Z"), null, "past 30 days");
  assert.equal(at("2026-12-10T00:00:00Z")?.release, "2026-12-24", "a day's grace before the send");
  assert.equal(at("2026-12-09T23:59:59Z"), null, "before the release went out");
  // A page with no date of its own is dated by the day Sigmund found it.
  const undated = W.pickupFor({ text: body }, R.PRESS_RELEASES, { foundAt: Date.parse("2026-12-30T05:00:00Z") });
  assert.deepEqual(undated, { release: "2026-12-24", headline: W.headlineText(recorded[2]), publishedAt: "2026-12-30T05:00:00.000Z", dated: false });
  assert.equal(W.pickupFor({ text: body }, R.PRESS_RELEASES, { foundAt: Date.parse("2027-01-11T00:00:00Z") }), null, "found too late");

  // --- Any site counts: the rule has no send list, only the page and the releases.
  assert.equal(W.pickupFor.length, 1, "pickupFor(item, releases, options): no sends or host needed");

  // --- A translated headline counts once it is on the release (made-up releases here, not the real one's list).
  const fr = { id: "test-fr", distributedOn: "2027-02-01", pressTitle: "Sigmund Helps Bands Book Their Own Tours", headlines: ["Sigmund aide les groupes à réserver leurs propres tournées"] };
  assert.equal(W.pickupFor({ text: "« Sigmund aide les groupes a reserver leurs propres tournees »", at: "2027-02-03T00:00:00Z" }, [fr])?.release, "test-fr");
  // Two releases with the same headline: the one that went out last before the page.
  const again = { id: "test-again", distributedOn: "2027-02-20", pressTitle: fr.pressTitle };
  assert.equal(W.pickupFor({ text: fr.pressTitle, at: "2027-02-25T00:00:00Z" }, [fr, again])?.release, "test-again");
  assert.equal(W.pickupFor({ text: fr.pressTitle, at: "2027-02-10T00:00:00Z" }, [fr, again])?.release, "test-fr");
  // Too short to tell one release from any page: never used.
  assert.deepEqual(W.releaseHeadlines({ pressTitle: "DanzStak opens" }), []);
  assert.equal(W.pickupFor({ text: "DanzStak opens", at: "2027-03-02T00:00:00Z" }, [{ id: "short", distributedOn: "2027-03-01", pressTitle: "DanzStak opens" }]), null);
  // Nothing to read, or a bad release, is no pickup and no error.
  assert.equal(W.pickupFor(null), null);
  assert.equal(W.pickupFor({ text: body, at: "2026-12-20T00:00:00Z" }, [{ id: "x", distributedOn: "", pressTitle: recorded[2] }]), null);

  console.log("Sigmund watch pickups: headline match, 30 days, any site, translations by list only, nothing kept from the page");
})().catch(error => { console.error(error); process.exit(1); });
