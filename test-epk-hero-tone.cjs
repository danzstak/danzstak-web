"use strict";
// The EPK's name reads over any hero photo and never splits inside a word (owner 2026-11-30).
const assert = require("node:assert/strict"), fs = require("node:fs");
const tone = require("./assets/epk-hero-tone.js");
const INK = [237, 237, 234], PAPER_INK = [18, 17, 16], WHITE = [250, 250, 250], BLACK = [8, 8, 8], MID = [120, 120, 120];
assert.deepEqual(tone.pick(INK, [WHITE]), [11, 11, 12], "light ink over a white photo becomes near-black");
assert.equal(tone.pick(INK, [BLACK]), null, "light ink over a dark photo stays");
assert.deepEqual(tone.pick(PAPER_INK, [BLACK]), [255, 255, 255], "the paper look's dark ink over a black photo becomes white");
assert.equal(tone.pick(PAPER_INK, [WHITE]), null);
assert.ok(tone.pick(INK, [WHITE, MID]), "the worst spot behind the name decides");
assert.equal(tone.pick(INK, []), null, "nothing measured: the look's ink stays");
assert.equal(tone.fadeAt(0.1), 0); assert.ok(Math.abs(tone.fadeAt(1) - 0.91) < 1e-9); assert.ok(tone.fadeAt(0.6) > 0 && tone.fadeAt(0.6) < 0.91);
assert.ok(tone.contrast([0, 0, 0], [255, 255, 255]) > 20.9);
const read = file => fs.readFileSync(file, "utf8");
{ const page = read("epk.html"); assert.ok(page.indexOf("assets/epk-hero-tone.js") > 0 && page.indexOf("assets/epk-hero-tone.js") < page.indexOf('src="assets/epk.js'), "loaded before the builder script"); }
assert.match(read("assets/epk.js"), /danzstakEpkHeroTone\?\.watch\(hero, heroSource\)/);
assert.ok(read("service-worker.js").includes('"/assets/epk-hero-tone.js"'));
const css = read("assets/epk-looks.css");
assert.match(css, /\.epk-hero\.has-image\[data-name-tone\] h1\{color:var\(--epk-name-ink\)\}/);
assert.match(css, /\.epk-hero\.has-image\[data-lines-tone\] :is\(p,p \*\)\{color:var\(--epk-lines-ink\)\}/);
assert.match(read("assets/epk-hero-tone.js"), /parse\(style\.color\)/, "the look's ink is read from the hero, so a tone set earlier never flips back");
assert.ok(read(".github/workflows/review.yml").includes("epk-hero-name.cjs"), "the browser check runs in CI");
console.log("epk hero tone: ok");
