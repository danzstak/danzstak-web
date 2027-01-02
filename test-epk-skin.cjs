"use strict";
// Owner 2026-11-16: the EPK builder must look like DanzStak (black, silver, hazard orange, laminate, setlist), not a stock form.
// Owner 1 Jan 2027: the site's magazine look reached it: white paper in Day, black at Night; shared EPKs stay as the artist set.
// In a real browser: browser-checks/epk-builder-look.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8");
const html = read("epk.html"), css = read("assets/epk-skin.css"), laminate = read("assets/epk-laminate.js"), epk = read("assets/epk.js"), worker = read("service-worker.js");
assert.match(html, /<body class="ds-tool-page epk-skin"[^>]*>/);
assert.match(html, /assets\/epk-skin\.css\?v=\d+/);
assert.ok(html.indexOf("epk-skin.css") > html.indexOf("mobile-design-system.css"), "skin loads after the shared design system");
assert.match(html, /class="epk-laminate" aria-hidden="true"/);
assert.match(html, /assets\/epk-laminate\.js\?v=\d+/);
assert.match(html, /id="epkGuideChecklist"/, "the setlist is still there");
// Builder only: the public EPK keeps the artist's chosen genre look.
for (const rule of css.split("}").filter(rule => rule.includes("{") && /\.epk-skin/.test(rule))) assert.match(rule, /\.epk-skin:not\(\.public-mode\)/, `skin rule must skip public EPKs: ${rule.slice(0, 80)}`);
assert.match(css, /--sk-ground:#0b0b0c/); assert.match(css, /--sk-accent:#ff5a1f/);
// Day is its own set of the same names, and so is the one Afterhours, Zine and Studio share (owner 1 Jan 2027: "Fix EPK builder"):
// their light paper under the dark set's pale ink left 430 words, fields and buttons that could not be read.
const names = block => [...block.matchAll(/(--sk-[\w-]+):/g)].map(found => found[1]), sets = [...css.matchAll(/([^{}]*)\{([^{}]*--sk-ground:[^{}]*)\}/g)];
assert.equal(sets.length, 3, "one dark set, one Day set and one for the three other looks");
const [, dayFor, day] = sets[1];
assert.match(dayFor, /:root\[data-look="backstage"\]\[data-look-night\]:not\(\.look-night\) body\.epk-skin:not\(\.public-mode\)$/, "Day is white only in the site's own look, never at Night");
assert.match(day, /--sk-ground:#ffffff;/); assert.match(day, /color-scheme:light/);
assert.deepEqual(names(sets[0][2]).filter(name => !/accent$|font|mono|display|body|paper|tape/.test(name) && !names(day).includes(name)), [], "every dark colour has its Day one");
const [, looksFor, own] = sets[2], light = css.match(/\n:root:is\(\[data-look="zine"\],\[data-look="studio"\]\) body\.epk-skin:not\(\.public-mode\)\{([^}]*)\}/);
assert.match(looksFor, /:root:is\(\[data-look="afterhours"\],\[data-look="zine"\],\[data-look="studio"\]\) body\.epk-skin:not\(\.public-mode\)$/, "the three other looks bring their own paper and ink");
assert.match(own, /--sk-ground:var\(--ds-canvas\);/); assert.match(own, /--sk-ink:var\(--ds-ink\);/);
assert.deepEqual(names(day).filter(name => !/accent/.test(name) && ![...names(own), ...names(light[1])].includes(name)), [], "on light paper no colour is left from the dark set");
// The same address serves shared EPKs: the look steps aside for them before anything is painted.
assert.match(html, /<html[^>]* data-look-night data-look-artist="id share outreach version">/);
const looks = read("assets/ds-looks.js");
assert.ok(looks.indexOf('removeAttribute("data-look-night")') > 0 && looks.indexOf('removeAttribute("data-look-night")') < looks.indexOf('const moved ='), "a shared EPK stops being a moved page first");
assert.match(looks, /dataset\.look = shared \? "backstage" : current/, "a visitor's own look never redraws an artist's EPK");
assert.match(epk, /publicId = query\.get\("id"\), privateId = query\.get\("share"\), outreachId = query\.get\("outreach"\), versionId = query\.get\("version"\)/, "the names in data-look-artist are the ones that open a shared EPK");
assert.match(read("assets/ds-looks.css"), /:not\(:where\(\.epk-preview \*\)\)\{font-family:var\(--look-display\);font-synthesis:none\}/, "the preview keeps the artist's lettering");
assert.doesNotMatch(css, /#1268d8/, "no stock social-network blue");
assert.match(css, /prefers-reduced-motion/);
assert.match(epk, /item\.classList\.toggle\("is-current", current\)/);
assert.match(epk, /setAttribute\("aria-current", "step"\)/);
assert.match(laminate, /\^https:\\\/\\\//, "laminate photo accepts only https image URLs");
assert.match(worker, /"\/assets\/epk-skin\.css", "\/assets\/epk-laminate\.js"/);
// Owner 2026-11-16: upload riders and plots instead of retyping them; some files are huge.
for (const role of ["technical-rider", "stage-plot", "hospitality-rider"]) assert.match(html, new RegExp(`data-rider-slot="${role}"[\\s\\S]*?<input type="file" data-no-scale accept="application/pdf,image/jpeg,image/png,image/webp">`));
assert.match(html, /<details class="epk-type-instead" id="epkTypeInstead">/);
assert.match(epk, /const riderSlots = \[\["epk-pdf",""\],\["technical-rider","publicTechnical"\]/); // the artist's own EPK first (owner 2026-12-02)
assert.match(epk, /application\/pdf" \? 50 \* 1024 \* 1024/);
assert.match(read("infrastructure/auth-api/index.mjs"), /const maximum = image \? 12 \* 1024 \* 1024 : video \? EPK_VIDEO_MAX_BYTES : 50 \* 1024 \* 1024;/);
console.log("EPK builder skin checks passed.");
