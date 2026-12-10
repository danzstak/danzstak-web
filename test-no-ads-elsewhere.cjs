"use strict";
// Spec 59 (owner 9 Dec 2026: "never on the mix or profiles will adds be"): ads live only in The Signal and the Bazaar.
// No other page loads the ad box, carries an ad space or calls an ads route: Mix, profiles, SYNC, EPKs, Events,
// Music HQ (Booking, record shops, newsletters) and every other page. The admin page (Admin → Ads) and the advertise
// page talk about ads but carry no ad space.
const assert = require("node:assert/strict");
const fs = require("node:fs");

const MAY_CARRY_ADS = new Set(["bazaar.html", "signal.html"]);
const NO_SPACE_BUT_ABOUT_ADS = new Set(["ops.html", "advertise.html"]);
const MUST_BE_CLEAN = ["feed.html", "profile.html", "messages.html", "sync.html", "epk.html", "event.html", "booking.html", "record-stores.html", "newsletters.html", "store.html", "shop.html", "product.html", "post.html", "friends.html", "index.html", "news.html"];
const AD_SIGNS = [/ad-box\.(js|css)/, /data-ad-place/, /danzstakAds\b/, /api\.danzstak\.com\/ads\b/, /class="[^"]*\bad-(box|band|tile)\b/];

const pages = fs.readdirSync(".").filter(name => name.endsWith(".html"));
for (const name of MUST_BE_CLEAN) assert.ok(pages.includes(name), `${name} exists (the no-ads check must cover it)`);
for (const name of pages) {
  if (MAY_CARRY_ADS.has(name)) continue;
  const html = fs.readFileSync(name, "utf8");
  for (const sign of AD_SIGNS) {
    if (NO_SPACE_BUT_ABOUT_ADS.has(name) && !/data-ad-place|ad-box\.(js|css)/.test(sign.source)) continue;
    assert.ok(!sign.test(html), `${name} carries no ad (found ${sign})`);
  }
}

// The scripts those pages load: none draws an ad space or calls an ads route. Only the ad box, the Bazaar's grid,
// The Signal's page and the owner's Admin → Ads may.
const MAY_TOUCH_ADS = new Set(["ad-box.js", "bazaar.js", "ops-ads.js", "ops.js", "advertise.js", "ad-prices.js", "signal.js"]);
for (const name of fs.readdirSync("assets").filter(file => file.endsWith(".js"))) {
  if (MAY_TOUCH_ADS.has(name)) continue;
  const code = fs.readFileSync(`assets/${name}`, "utf8");
  assert.ok(!/data-ad-place|danzstakAds\b|dataset\.adPlace|\/ads\/(seen|go)\b|\/ads\?place=/.test(code), `assets/${name} draws no ad and calls no ads route`);
}

// The Bazaar and The Signal are the only two families of places the server knows.
const server = fs.readFileSync("infrastructure/auth-api/ads.mjs", "utf8");
const places = JSON.parse(server.match(/export const PLACES = Object\.freeze\((\[[^\]]+\])\)/)[1]);
assert.ok(places.length && places.every(place => /^(signal|bazaar)-/.test(place)), "every ad place is in The Signal or the Bazaar");
console.log(`No ads elsewhere: ${pages.length - MAY_CARRY_ADS.size} pages and their scripts carry no ad space.`);
