"use strict";
// Rampify conversions (owner 19 Dec 2026, spec cd50acec): "Find the key moments: sign-up, waitlist, booking request, EPK
// create, contact/support, store checkout ... Send labels only, never personal data. Fire the event on success, not on click."
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

// The helper: Rampify's documented queue stub, then a label-only call with a fixed label shape.
const helper = read("assets/rampify-conversions.js");
function sandbox(existing) {
  const window = existing ? { rampify: existing } : {};
  vm.runInNewContext(helper, { window });
  return window;
}
{ const w = sandbox(); assert.equal(w.danzstakConversion("waitlist"), true); assert.equal(JSON.stringify(w.rampify.q.map(([m, a]) => [m, [...a]])), JSON.stringify([["trackConversion", [{ label: "waitlist" }]]]), "queued before the tracker loads, label only"); assert.equal(w.rampify.decorateUrl("https://x.test/"), "https://x.test/"); }
{ const sent = []; const w = sandbox({ trackConversion: arg => sent.push(arg) }); w.danzstakConversion("purchase"); assert.equal(JSON.stringify(sent), JSON.stringify([{ label: "purchase" }]), "goes straight to a loaded tracker"); }
{ const w = sandbox(); for (const bad of ["me@example.com", "Signup", "a", "x y", "drop table", "a".repeat(40), "", undefined]) assert.equal(w.danzstakConversion(bad), false, `refuses ${bad}`); assert.equal(w.rampify.q.length, 0, "nothing else is ever sent"); }

// Each moment fires after the server said yes, never on the click.
const after = (file, success, call, label) => {
  const s = read(file), i = s.indexOf(success), j = s.indexOf(call, i);
  assert.ok(i >= 0, `${file}: success check found`);
  assert.ok(j > i, `${file}: ${label} fires after "${success.slice(0, 50)}"`);
  return s;
};
// No waitlist on the site (owner 29 Dec 2026: "there should be no wait-list"), so no waitlist moment to count.
assert.doesNotMatch(read("assets/home.js"), /danzstakConversion\?\.\("waitlist"\)/);
after("assets/signup-onboarding.js", "if (!needsName(profile)) return;", 'window.danzstakConversion?.("signup")', "signup");
assert.match(read("assets/signup-onboarding.js"), /danzstak_signup_counted/, "signup counts once per browser");
after("assets/booking-billing.js", 'request("/tour-manager/emails/send"', 'window.danzstakConversion?.("booking_request")', "booking_request");
after("assets/epk.js", 'if (!response.ok) throw Object.assign(new Error(data.error || "The EPK could not be saved.")', 'window.danzstakConversion?.("epk_create")', "epk_create");
assert.match(read("assets/epk.js"), /if \(epkSavedBefore === false\) \{ epkSavedBefore = true; window\.danzstakConversion\?\.\("epk_create"\)/, "only an EPK's first save counts");
after("assets/support.js", 'if(!response.ok)throw Error(', 'window.danzstakConversion?.("contact")', "contact");
after("assets/shop-orders.js", 'result.data.order.status !== "pending"', 'window.danzstakConversion?.("purchase")', "purchase");
assert.match(read("assets/shop-orders.js"), /danzstak_paid_\$\{orderId\}/, "a paid order counts once in this tab");
// Labels only: every call passes a string literal.
for (const file of ["home", "signup-onboarding", "booking-billing", "epk", "support", "shop-orders"]) {
  for (const m of read(`assets/${file}.js`).matchAll(/danzstakConversion\?\.\(([^)]*)\)/g)) assert.match(m[1], /^"[a-z_]+"$/, `assets/${file}.js: a fixed label, nothing else (${m[1]})`);
}

// Every page with the tracker loads the helper right before it, deferred, so it runs first.
const pages = require("node:child_process").execFileSync("git", ["ls-files", "*.html"], { encoding: "utf8" }).split("\n").filter(f => f && !/^(docs|infrastructure|scripts)\//.test(f));
let count = 0;
for (const file of pages) {
  const html = read(file);
  if (!html.includes("https://www.rampify.dev/tracker.js")) continue;
  count += 1;
  assert.match(html, /<script src="\/?assets\/rampify-conversions\.js\?v=\d+" defer><\/script>\s*<script defer src="https:\/\/www\.rampify\.dev\/tracker\.js"/, `${file}: helper right before the tracker`);
}
assert.ok(count >= 40, `the helper is on every tracked page (${count})`);
console.log(`PASS test-rampify-conversions (${count} pages; signup, booking_request, epk_create, contact, purchase)`);
