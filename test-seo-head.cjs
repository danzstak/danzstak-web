"use strict";
// Rampify SEO specs (owner 19 Dec 2026: "Phase 1: Technical SEO"). Each public page's <head> carries a
// unique title of 50-60 characters with the key term first, a self-referencing canonical in the site's
// one URL form, a unique description of 150-160 characters, and Open Graph + Twitter Card tags.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const head = file => { const s = read(file); return s.slice(0, s.search(/<\/head>/i)); };
const attr = (h, re) => (h.match(re) || [])[1];

// Spec 80b2e80f: titles too short on /store.html, /support.html and /bazaar.html.
const titles = {
  "store.html": "DanzStak Store | Merch and Member Shops from Music Artists",
  "support.html": "DanzStak Support | Account, Billing and The Stage Help",
  "bazaar.html": "DanzStak Bazaar | Vinyl, Tapes, CDs and Merch from Artists",
};
for (const [file, title] of Object.entries(titles)) {
  const t = attr(head(file), /<title>([^<]*)<\/title>/);
  assert.equal(t, title, `${file}: title`);
  assert.ok(t.length >= 50 && t.length <= 60, `${file}: title is 50-60 characters (${t.length})`);
  assert.match(t, /^DanzStak (Store|Support|Bazaar) \|/, `${file}: key term first`);
}
assert.equal(new Set(Object.values(titles)).size, 3, "titles are unique");

// Spec b12e72ef: store.html had no canonical. It names itself, marked so a member's shop keeps its query.
assert.match(head("store.html"), /<link rel="canonical" href="https:\/\/danzstak\.com\/store\.html" data-keep-query>/, "store.html: self-canonical");

// Spec 1547f202: a unique description of 150-160 characters on each of these pages.
const DESCRIBED = ["index.html", "booking.html", "store.html", "support.html", "bazaar.html", "signal.html", "terms.html", "privacy.html"];
const descriptions = DESCRIBED.map(file => {
  const d = attr(head(file), /<meta\s+name="description"\s+content="([^"]*)"/);
  assert.ok(d, `${file}: has a description`);
  assert.ok(d.length >= 150 && d.length <= 160, `${file}: description is 150-160 characters (${d.length})`);
  assert.doesNotMatch(d, /\d/, `${file}: no numbers in print`);
  return d;
});
assert.equal(new Set(descriptions).size, DESCRIBED.length, "descriptions are unique");
// The privacy line repeats the policy's own words, nothing more.
const policy = read("privacy.html");
assert.ok(policy.includes("Your data is not our product.") && policy.includes("We do not sell or rent personal information"), "privacy.html: the description's claims are in the policy");

// Spec 457c16fe: Open Graph and Twitter Card tags, with the homepage's share picture (no page has its own yet).
const meta = (h, key, name) => attr(h, new RegExp(`<meta ${key}="${name}" content="([^"]*)">`));
for (const file of ["booking.html", "store.html", "support.html", "bazaar.html", "terms.html", "privacy.html"]) {
  const h = head(file);
  const title = attr(h, /<title>([^<]*)<\/title>/), description = attr(h, /<meta\s+name="description"\s+content="([^"]*)"/);
  const canonical = attr(h, /<link rel="canonical" href="([^"]+)"/);
  assert.equal(meta(h, "property", "og:title"), title, `${file}: og:title is the title`);
  assert.equal(meta(h, "property", "og:description"), description, `${file}: og:description is the description`);
  assert.equal(meta(h, "property", "og:url"), canonical, `${file}: og:url is the canonical`);
  assert.equal(meta(h, "property", "og:type"), "website", `${file}: og:type`);
  assert.equal(meta(h, "property", "og:image"), "https://danzstak.com/assets/danzstak-share-apps-v3.png", `${file}: og:image`);
  assert.equal(meta(h, "name", "twitter:card"), "summary_large_image", `${file}: twitter:card`);
  assert.equal(meta(h, "name", "twitter:image"), meta(h, "property", "og:image"), `${file}: twitter:image`);
  assert.ok(fs.existsSync("assets/danzstak-share-apps-v3.png"), "the share picture is in the repo");
}

console.log("PASS test-seo-head");
