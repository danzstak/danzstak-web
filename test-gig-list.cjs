"use strict";
// The public gig list and its ad in The Signal (owner 2026-12-26: "Build gig list"; "you can put the add in the signal"): anyone may read it, the way to the organiser stays in The Stage,
// and the words are in four languages.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8");
(async () => {
  const G = await import("./infrastructure/auth-api/sigmund-gigs.mjs"), O = await import("./infrastructure/auth-api/ops.mjs"), now = Date.parse("2026-12-26T12:00:00Z");
  const call = { id: "a", title: "Spring Fest", organiser: "Spring", kind: "festival", town: "Lyon", country: "France", genres: ["punk"], applyBy: "2027-02-01", when: "June", fee: "yes", feeWords: "10 euros", pays: "", page: "https://spring.example/x", apply: "https://spring.example/form", seenAt: "2026-12-25T10:00:00Z", foundAt: "2026-12-25T10:00:00Z", checkedAt: "2026-12-25T10:00:00Z", why: "internal" };
  const open = G.gigsForAnyone(G.callsForMembers({ calls: [call, { ...call, id: "b", applyBy: "2026-12-01" }] }, now)); assert.deepEqual(open.calls.map(item => item.id), ["a"], "a closed call is gone"); assert.equal(open.calls[0].site, "spring.example"); for (const kept of ["page", "apply", "why", "foundAt"]) assert.ok(!(kept in open.calls[0]), kept);
  const api = read("infrastructure/auth-api/index.mjs"), at = api.indexOf('path === "/gigs/open"'), route = api.slice(at, at + 600); assert.match(route, /gigsForAnyone\(found\)/); assert.doesNotMatch(route, /getAuthenticatedUser/); assert.equal(O.visitField("gigs"), "visitsGigs"); assert.equal(O.sourceTag("signal"), "signal"); assert.equal(O.sourceTag("gigs"), "gigs");
  const page = read("gigs.html"), script = read("assets/gigs.js"), keys = [...page.matchAll(/data-t="(\w+)"/g)].map(found => found[1]); assert.doesNotMatch(script, /innerHTML/); const line = lang => script.split("\n").find(text => text.startsWith(`    ${lang}: {`));
  for (const lang of ["it", "fr", "es"]) for (const key of keys) assert.match(line(lang), new RegExp(`\\b${key}: ["]`), `${lang} ${key}`);
  assert.ok(read("sitemap.xml").includes("https://danzstak.com/gigs.html")); assert.ok(read("index.html").includes('href="gigs.html"')); assert.doesNotMatch(page, /noindex|social network|booking agen/i); assert.match(page, /We can't promise you a gig/);
  const spot = JSON.parse(read("assets/signal-spots.json")).spots[0]; assert.deepEqual([spot.id, spot.link], ["gigs", "/gigs.html?src=signal"], "The Signal's first ad"); assert.ok(fs.existsSync(`${__dirname}/assets/signal/spots/gigs.svg`)); assert.doesNotMatch(read("infrastructure/auth-api/ops.mjs"), /fb-ads/, "no paid ads on other platforms (owner, 26 Dec 2026)");
  console.log("PASS gig list: open to anyone, closed calls gone, organisers' links in The Stage, its ad in The Signal");
})().catch(error => { console.error(error); process.exitCode = 1; });
