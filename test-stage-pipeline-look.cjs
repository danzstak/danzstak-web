"use strict";
// The Stage → Pipeline on the site's shared look (owner 21 Dec 2026: "you can do better with this page. It looks
// different than the rest of the site"). Look only: every control and word stays; one stray status line is fixed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8").replace(/\r\n/g, "\n");
const html = read("booking-selections.html"), css = read("assets/stage-pipeline-look.css"), js = read("assets/booking-selections.js");

assert.match(html, /<link rel="stylesheet" href="assets\/sigmund\.css\?v=\d+">\n<link rel="stylesheet" href="assets\/stage-pipeline-look\.css\?v=\d+">/, "the look loads last");
assert.ok(html.lastIndexOf('<link rel="stylesheet"') === html.indexOf("stage-pipeline-look.css") - '<link rel="stylesheet" href="assets/'.length, "nothing loads after it");
// Kit tokens: canvas, Archivo, 28/22 type; sections keep 15-D's hairlines (no boxes).
assert.match(css, /--stage-canvas:#F4F4F2/); assert.match(read("assets/ds-tokens.css"), /--ds-canvas:#F4F4F2/, "same canvas as the kit");
assert.match(css, /main h1\{[^}]*font:900 28px\/32px Archivo/);
assert.match(css, /main h2\{font:800 22px\/28px Archivo/);
assert.match(css, /border:0;border-top:1px solid var\(--stage-line\);border-radius:0;background:transparent/);
// The hometown motif no longer fills the page; its accent stripe stays.
assert.match(css, /body\[data-tour-hometown\]:has\(main \.credit-panel\)\{[^}]*background-image:linear-gradient\(var\(--tour-accent\),var\(--tour-accent\)\);[^}]*background-repeat:no-repeat\}/);
// One count of booking emails: the bar keeps Buy credits only.
assert.match(css, /\.credit-panel>\.buy-credits \.buy-credits__balance\{display:none\}/);
// Refresh keeps its word instead of a bare icon.
assert.match(html, /<button id="loadBookingAccount" type="button" class="secondary quiet-reload" aria-label="Reload account workspace" data-icon-layout="label">Refresh<\/button>/);
assert.match(read("assets/icon-buttons.js"), /if \(control\.dataset\.iconLayout === "label"\) return;/);
// The page-load EPK check never leaves "Finding…" or "Publish your EPK…" under a header that already shows View EPK.
const use = js.slice(js.indexOf("async function usePublishedEpk"), js.indexOf("function paintPitchingAs"));
assert.match(use, /const statusBefore = accountStatus\.textContent;/);
assert.match(use, /if \(auto && !changed && !clearHandoff\) \{ accountStatus\.textContent = statusBefore; return true; \}/);
assert.match(use, /if \(auto && !clearHandoff && artist\(\)\.epk\) \{ accountStatus\.textContent = statusBefore; return false; \}/);
assert.match(use, /if \(response\.ok && query && \(!data\.published \|\| !data\.publicId\)\) \{\n\s*response = await fetchWithTimeout\("https:\/\/api\.danzstak\.com\/epk"/, "an unpublished pick falls back to the published EPK");
assert.match(use, /throw new Error\("Publish your EPK before adding it to a booking inquiry\."\)/, "a member with no published EPK is still told, word for word");
assert.match(read("service-worker.js"), /"\/assets\/stage-pipeline-look\.css"/, "precached like the page's other styles");
console.log("Stage Pipeline look checks passed.");
