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

console.log("PASS test-seo-head");
