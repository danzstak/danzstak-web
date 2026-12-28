// Owner 26 Dec 2026: "the main menu is getting a bit out of hand", "there should be a social section in there if sigmund
// build is gonna add all these things", "bundle". Related rows fold into groups; every page keeps its own row.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const feed = fs.readFileSync("feed.html", "utf8");
const css = fs.readFileSync("assets/feed-enhancements.css", "utf8");
const i18n = fs.readFileSync("assets/i18n.js", "utf8");
const menu = feed.slice(feed.indexOf('id="mobileNavMenu"'), feed.indexOf("</aside>", feed.indexOf('id="mobileNavMenu"')));
const group = name => { const m = menu.match(new RegExp(`<details class="menu-group">\\s*<summary class="menu-group-toggle"><span class="menu-icon" data-menu-icon="[a-z-]+" aria-hidden="true"></span><span class="menu-label">${name}</span></summary>([\\s\\S]*?)</details>`)); assert.ok(m, `group ${name}`); return m[1]; };
const section = (from, to) => menu.slice(menu.indexOf(`class="menu-section-heading">${from}<`), to ? menu.indexOf(`class="menu-section-heading">${to}<`) : undefined);

const gigs = group("Gigs");
for (const href of ["booking.html", "post-gig.html", "booking-selections.html#tourManagerTitle"]) assert.ok(gigs.includes(`href="${href}"`), `Gigs holds ${href}`);
const money = group("Money");
for (const href of ["numbers.html", "royalties.html"]) assert.ok(money.includes(`href="${href}"`), `Money holds ${href}`);
const orders = group("Orders &amp; codes");
for (const href of ["orders.html", "redeem.html", "claim.html"]) assert.ok(orders.includes(`href="${href}"`), `Orders & codes holds ${href}`);
const help = group("Help &amp; legal");
for (const bit of ['id="menuBugReport"', 'href="support.html"', 'href="privacy.html"', 'href="terms.html"']) assert.ok(help.includes(bit), `Help & legal holds ${bit}`);

const hq = section("Music HQ · for musicians", "Social · for everybody");
for (const href of ["#hq", "epk.html", "setlists.html", "record-stores.html"]) assert.ok(hq.includes(`href="${href}"`), `Music HQ keeps ${href}`);
const social = section("Social · for everybody", "Events · for promoters");
for (const href of ["social.html", "facebook-page.html"]) assert.ok(social.includes(`href="${href}"`), `Social holds ${href}`);
assert.ok(menu.indexOf("Social · for everybody") > menu.indexOf("Music HQ · for musicians"), "Social comes after Music HQ");

// No page lost and none doubled: each of these rows is in the menu exactly once.
for (const href of ["help.html", "feed.html?view=feed", "friends.html", "messages.html", "#groups", "#hq", "epk.html", "booking.html", "post-gig.html", "booking-selections.html#tourManagerTitle", "numbers.html", "royalties.html", "setlists.html", "record-stores.html", "social.html", "facebook-page.html", "newsletters.html", "#events", "bazaar.html", "signal.html", "dashboard.html", "sigmund-server.html#screen", "ops.html", "orders.html", "redeem.html", "claim.html", "profile.html?saved=1#videos", "#settings", "support.html", "privacy.html", "terms.html"])
  assert.equal((menu.match(new RegExp(`href="${href.replace(/[.?#]/g, c => "\\" + c)}"`, "g")) || []).length, 1, `${href} once`);
// Groups start closed, so the menu shows one row per group until it is tapped.
assert.doesNotMatch(menu, /<details class="menu-group" open/, "groups start closed");
assert.equal((menu.match(/<details class="menu-group">/g) || []).length, 4);

// No two Music HQ / Social rows share an icon.
const icons = [...(hq + social).matchAll(/<a [^>]*><span class="menu-icon" data-menu-icon="([a-z-]+)"/g)].map(m => m[1]);
assert.equal(new Set(icons).size, icons.length, `distinct icons: ${icons.join(", ")}`);

assert.match(css, /\.menu \.menu-group-toggle::-webkit-details-marker\{display:none\}/);
assert.match(css, /\.menu \.menu-group\[open\]>\.menu-group-toggle::after\{transform:rotate\(45deg\)\}/);
assert.match(css, /\.menu \.menu-group-toggle:focus-visible\{outline:3px solid/);
for (const word of ["Gigs", "Money", "Orders & codes", "Help & legal"]) for (const lang of ["it", "fr", "es"]) assert.ok(new RegExp(`${lang}": \\{[^}]*"${word}": "`).test(i18n), `${lang}: ${word}`);
console.log("menu bundles ok");

// Press (owner 27 Dec 2026: "The signal and newsletters should go together and name it press").
{
  const press = section("Press · for everybody", "Account");
  assert.ok(press.includes('href="signal.html" id="menuSignalLink"') && press.includes('href="newsletters.html" id="menuNewsLink"'), "The Signal and Newsletters sit together under Press");
  assert.ok(!social.includes("newsletters.html"), "Newsletters left Social");
  assert.ok(!menu.includes("The Signal · for everybody"), "the old heading is gone");
  assert.match(fs.readFileSync("assets/i18n.js", "utf8"), /"Press · for everybody": "Stampa · per tutti"/);
}

