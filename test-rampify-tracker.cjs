// Rampify tracker on every page (Rampify spec db1f62cc, owner 19 Dec: "install this so ramify can find everything")
// and the sitemap listing every public page (owner 19 Dec: "all the pages are not indexed").
const fs = require("fs");
const assert = require("assert");
const read = f => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const TAG = '<script defer src="https://www.rampify.dev/tracker.js" data-site-id="39463432-b561-4909-918a-8720e4f656aa"></script>';
const HOST = "https://www.rampify.dev";
// connect.html, Sigmund sign-in's connect screen (21 Dec), runs no third-party script: a script there could press Allow
// for the member. It is noindex, so Rampify has nothing to find on it. sigmund-server.html (28 Dec, spec 88) for the same reason: it shows the code that
// pairs a laptop and holds the buttons that run it.
// facebook-page.html (28 Dec) is only the old address of Social pages: it sends the visitor on at once and shows nothing.
const NO_TRACKER = new Set(["connect.html", "sigmund-server.html", "facebook-page.html"]);
const pages = fs.readdirSync(".").filter(f => f.endsWith(".html") && !NO_TRACKER.has(f)).concat(["sync/index.html"]);
for (const page of NO_TRACKER) assert.ok(!fs.readFileSync(page, "utf8").includes("rampify"), `${page}: no tracker`);
assert.ok(pages.length >= 40, "found the site pages");
for (const f of pages) {
  const s = read(f);
  assert.strictEqual(s.split(TAG).length - 1, 1, `${f}: the tracker tag once`);
  const head = s.slice(0, s.search(/<\/head>/i));
  assert.ok(head.includes(TAG), `${f}: tracker inside <head>`);
  const csp = (s.match(/http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i) || [])[1];
  assert.ok(csp, `${f}: has its CSP`);
  for (const d of ["script-src", "connect-src"]) {
    const part = csp.split(";").map(p => p.trim()).find(p => p.split(/\s+/)[0] === d);
    assert.ok(part && part.split(/\s+/).includes(HOST), `${f}: ${d} allows ${HOST}`);
  }
  // Only the one new host: nothing else loosened.
  assert.doesNotMatch(csp, /'unsafe-eval'|script-src[^;]*\*/, `${f}: script-src stays strict`);
}
// Sitemap: the public pages are listed; no noindex or robots-blocked page is.
const sitemap = read("sitemap.xml"), robots = read("robots.txt");
const locs = [...sitemap.matchAll(/<loc>https:\/\/danzstak\.com\/([^<]*)<\/loc>/g)].map(m => m[1]);
// Booking and SYNC are members' tools and store.html without a member sends people to the Bazaar: a signed-out visitor (and
// Google) is sent somewhere else, so they are left out (owner approved 25 Dec 2026).
for (const p of ["booking.html", "store.html", "sync.html"]) assert.ok(!locs.includes(p), `sitemap leaves out /${p}`);
for (const p of ["booking.html", "sync.html"]) assert.match(read(p), /<meta name="robots" content="noindex,follow">/, `${p} is noindex`);
for (const p of ["", "signal", "bazaar.html", "support.html", "eu.html", "uk.html", "how-to-make-an-epk.html", "epk-builder.html", "music-business-network.html", "dj-gigs.html", "how-to-get-booked.html", "find-venues-for-bands.html", "plan-a-band-tour.html", "sell-band-merch.html", "advertise.html", "record-stores.html", "moving-day.html", "help.html", "help-it.html", "help-fr.html", "help-es.html", "signal-bot.html", "privacy.html", "terms.html"])
  assert.ok(locs.includes(p), `sitemap lists /${p}`);
assert.strictEqual(new Set(locs).size, locs.length, "no page twice");
const blocked = [...robots.split("User-agent: *")[1].matchAll(/Disallow: \/(\S+)/g)].map(m => m[1]);
for (const p of locs) {
  if (!p.endsWith(".html")) continue;
  assert.ok(!blocked.includes(p), `${p} is not blocked in robots.txt`);
  assert.doesNotMatch(read(p), /<meta name="robots" content="[^"]*noindex/i, `${p} is not noindex`);
}
console.log(`ok - Rampify tracker on ${pages.length} pages; sitemap ${locs.length} pages`);
