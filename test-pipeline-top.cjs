"use strict";
// Owner 31 Dec 2026, on a phone screenshot of Pipeline mid-load: "You can do better", then "The page also looks different than
// the other page. The site needs fluidity". The top sits in the venue map's dark backstage panel; while it loads it shows grey
// bars, not "Loading…", "—" or "Sign in…"; Buy credits stays solid; "all good" lines stay out of sight.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("booking-selections.html", "utf8"), css = fs.readFileSync("assets/stage-pipeline-look.css", "utf8");
const js = fs.readFileSync("assets/booking-selections.js", "utf8"), billing = fs.readFileSync("assets/booking-billing.js", "utf8");
const start = html.indexOf('<div class="pipeline-start">'), end = html.indexOf("</div>", html.indexOf('<section class="credit-panel"'));
assert.ok(start > 0 && html.indexOf('<h1 aria-label="Your booking pipeline">') > start && html.indexOf('<section class="credit-panel"') < end, "the heading, the EPK row and booking emails sit in the panel");
assert.match(css, /main>\.pipeline-start\{[^}]*background:#0b0b0c repeating-linear-gradient/, "the venue map's dark panel");
assert.match(css, /\.pipeline-start>\.eyebrow\{[^}]*background:#ff5a1f[^}]*rotate:-3deg/, "the tilted sticker");
assert.match(css, /\.pipeline-start h1\{[^}]*text-transform:uppercase/, "the poster headline");
assert.match(js, /filter\(c => !c\.disabled && !c\.closest\("\.buy-credits"\)\)/, "Buy credits stays solid while the workspace loads");
assert.match(billing, /balance\.dataset\.ready = "";/, "the count says when it is known");
assert.match(css, /#bookingCreditBalance:not\(\[data-ready\]\)/, "grey bars until then");
assert.match(js, /accountStatus\.toggleAttribute\("data-quiet"/, "all-good lines stay out of sight");
// Owner 2 Jan 2027, "Fix the Pipeline jump": quiet from the first paint, and the list isn't called empty until it has come.
assert.match(html, /<p id="bookingAccountStatus"[^>]* data-quiet>/, "the status line is quiet before the script runs");
assert.match(css, /body\[data-pipeline-loading\][^{]*\.empty>\*\{visibility:hidden\}/, "no \"Your booking list is empty\" while it loads");
console.log("Pipeline top: the backstage panel, grey bars while loading, Buy credits solid.");
