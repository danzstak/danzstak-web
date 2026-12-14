#!/usr/bin/env node
// Sigmund's one-time memory copy (docs/sigmund-training/finder.md, Part 3): the directory's verdicts and his old ledger
// become place#<host> / now items, made and checked by his memory's own code. Nothing else gets in.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

(async () => {
  const C = await import("./infrastructure/auth-api/sigmund-memory-copy.mjs");
  const M = await import("./infrastructure/auth-api/sigmund-memory-table.mjs");
  const NOW = Date.parse("2026-12-14T04:00:00Z");
  const row = (venueKey, website, contactVerdict, contactCheckedAt, extra = {}) => ({ venueKey, kind: venueKey.split(":")[0], website, contactVerdict, contactCheckedAt, contactCheckedBy: "claude-day-verifier-2026-12-13", ...extra });
  const rows = [
    row("club:salle.example", "https://www.salle.example/agenda", "verified", "2026-12-13T21:40:00Z", { contactFoundOn: "https://salle.example/contact" }),
    row("outlet:salle.example", "https://salle.example/", "none-on-site", "2026-12-12T10:00:00Z"), // same host, older: the latest wins
    row("radio:wave.example", "https://wave.example/", "maybe-person", "2026-12-11T08:00:00Z", { contactCheckedBy: "claude-night-stalker-n3" }),
    row("record_shop:refuse.example", "https://refuse.example/", "blocked", "2026-12-10T08:00:00Z"),
    row("promoter:down.example", "https://down.example/", "site-down", "2026-12-10T08:00:00Z"),
    row("club:berlin.example", "https://berlin.example/", "dach-held", "2026-12-12T08:00:00Z"),
    row("club:fb.example", "https://www.facebook.com/someclub", "verified", "2026-12-12T08:00:00Z"),
    row("lodging:hotel.example", "https://hotel.example/", "verified", "2026-12-12T08:00:00Z"),
    row("meta-assets", "https://danzstak.com/", "verified", "2026-12-12T08:00:00Z"),
    row("club:unchecked.example", "https://unchecked.example/", "", ""),
    row("club:nodate.example", "https://nodate.example/", "verified", "soon"),
    row("club:nosite.example", "", "verified", "2026-12-12T08:00:00Z"),
    row("outlet:elsewhere.example", "https://elsewhere.example/", "verified", "2026-12-13T08:00:00Z", { contactFoundOn: "https://other-site.example/contact", contactCheckedBy: "sigmund-verifier" })
  ];
  const seen = [
    { host: "old-look.example", code: "STALE", recheckAfter: "2027-02-11T03:00:00.000Z", at: "2026-12-13T03:00:00.000Z" },
    { host: "salle.example", code: "OK", recheckAfter: "2027-01-01T00:00:00.000Z", at: "2026-12-01T00:00:00.000Z" } // older than the hand check
  ];
  const { items, counts } = C.copyItems({ rows, seen, now: NOW });
  const now = Object.fromEntries(items.filter(item => item.sk === "now").map(item => [item.host, item]));
  assert.deepEqual(Object.keys(now).sort(), ["berlin.example", "down.example", "elsewhere.example", "old-look.example", "refuse.example", "salle.example", "wave.example"], "one look a host, own sites only");
  for (const item of items) assert.doesNotThrow(() => M.guardItem(item), `${item.pk} ${item.sk} passes his memory's guard`);
  assert.ok(!/@/.test(JSON.stringify(items)), "no address anywhere in the copy");

  const salle = now["salle.example"];
  assert.equal(salle.pk, "place#salle.example");
  assert.equal(salle.kind, "club", "the latest check wins when one host has two rows");
  assert.equal(salle.contactVerdict, "verified");
  assert.equal(salle.contactCheckedAt, "2026-12-13T21:40:00.000Z");
  assert.equal(salle.recheckAfter, "2027-01-12T21:40:00.000Z", "not read again for 30 days after the hand check");
  assert.equal(salle.foundBy, "claude-day-verifier", "who checked it, without the date");
  assert.equal(salle.foundVia, "directory");
  assert.equal(salle.readOn, "https://salle.example/contact", "the own page it was read on");
  assert.equal(salle.code, "", "a hand check has no judge's code");
  assert.equal(now["wave.example"].contactVerdict, "maybe-person", "a person-shaped desk is remembered as a verdict, never as an address");
  assert.equal(now["wave.example"].foundBy, "claude-night-stalker");
  assert.equal(now["berlin.example"].contactVerdict, "dach-held");
  assert.equal(now["down.example"].contactVerdict, "", "a verdict his memory has no word for is left empty, the look still kept");
  assert.equal(now["elsewhere.example"].readOn, "", "a page that is not the place's own is dropped; the look is kept");
  assert.equal(now["elsewhere.example"].foundBy, "sigmund-verifier");
  assert.equal(counts.readOnDropped, 1);
  const old = now["old-look.example"];
  assert.equal(old.code, "STALE", "his old ledger keeps the judge's code");
  assert.equal(old.recheckAfter, "2027-02-11T03:00:00.000Z", "and its own recheck date");
  assert.equal(old.foundBy, "sigmund");

  const lessons = items.filter(item => item.pk === "lesson#site");
  assert.deepEqual(lessons.map(item => item.sk), ["refuse.example"], "a site that refused the hand check gets its lesson");
  assert.equal(lessons[0].restUntil, "2027-03-10T08:00:00.000Z", "it rests 90 days from that check");
  assert.equal(M.mayRead(NOW, { place: now["refuse.example"], site: lessons[0] }).read, false, "so he doesn't read it");
  assert.equal(M.mayRead(NOW, { place: salle }).read, false, "and a place checked by hand yesterday isn't read either");
  assert.equal(M.mayRead(Date.parse("2027-01-13T00:00:00Z"), { place: salle }).read, true, "until its 30 days are up");

  assert.deepEqual(counts.skipped, { noWebsite: 1, notOwnSite: 1, meta: 1, kind: 1, noVerdict: 1, noDate: 1, refused: 0 });
  assert.equal(counts.places, 7);
  assert.equal(counts.siteLessons, 1);
  assert.deepEqual(counts.verdictNotKept, { blocked: 1, "site-down": 1 });
  assert.ok(!/@/.test(JSON.stringify(counts)), "the counts hold no address");

  // Who checked it, in the names his memory takes.
  assert.equal(C.copyFinder("claude-day-verifier-2026-12-13"), "claude-day-verifier");
  assert.equal(C.copyFinder("claude-wide-wire-r3"), "claude-wide-wire");
  assert.equal(C.copyFinder("sigmund-finder"), "sigmund-finder");
  assert.equal(C.copyFinder(""), "claude-hand");
  assert.equal(C.copyFinder("Some Tool 2"), "claude-some-tool");
  assert.equal(C.copyFinder("owner"), "owner");

  // An item the guard refuses is counted and left out; the rest still go.
  const odd = C.copyItems({ rows: [row("club:x.example", "https://x.example/", "verified", "2026-12-12T08:00:00Z", { contactFoundOn: "https://x.example/mail/booking@x.example" })], now: NOW });
  assert.equal(odd.items.length, 1, "the page with an address in it is dropped, the look kept");
  assert.equal(odd.items[0].readOn, "");
  assert.ok(!/@/.test(JSON.stringify(odd.items)));

  // The command line: a private file in, a private file out, counts only on the screen.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sigmund-copy-"));
  const from = path.join(dir, "sources.json"), to = path.join(dir, "items.json");
  fs.writeFileSync(from, JSON.stringify({ rows, seen }));
  const out = execFileSync(process.execPath, ["scripts/sigmund-memory-copy.mjs", from, to], { encoding: "utf8" });
  const printed = JSON.parse(out);
  assert.equal(printed.items, 8);
  assert.ok(!/salle|wave|@/.test(out), "the screen shows counts, never a host or an address");
  assert.equal(JSON.parse(fs.readFileSync(to, "utf8")).items.length, 8);
  if (process.platform !== "win32") assert.equal(fs.statSync(to).mode & 0o777, 0o600, "the items file is private");
  fs.rmSync(dir, { recursive: true, force: true });

  // The module reads and writes nothing itself: no AWS, no network, no file system.
  const source = fs.readFileSync("infrastructure/auth-api/sigmund-memory-copy.mjs", "utf8");
  assert.ok(!/@aws-sdk|fetch\(|node:fs|child_process|console\.log/.test(source), "shapes items only");

  console.log("test-sigmund-memory-copy: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
