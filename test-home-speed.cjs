"use strict";
// Rampify Phase 2 (owner 19 Dec 2026: "Homepage performance (Lighthouse mobile is 76 now)"). The hero logo was a
// 1.4 MB PNG shown about 372px wide on a phone; Lighthouse mobile measured it as the LCP.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("index.html", "utf8").replace(/\r\n/g, "\n");
const head = html.slice(0, html.indexOf("</head>"));
const hero = html.slice(html.indexOf('<section class="hero"'), html.indexOf("</picture>", html.indexOf('<section class="hero"')) + 10);

// Spec 3c007eb1: AVIF and WebP in sizes that fit, with srcset/sizes; the PNG stays only as the fallback.
const WIDTHS = [480, 640, 800, 1040, 1536];
for (const ext of ["avif", "webp"]) {
  const source = hero.match(new RegExp(`<source type="image/${ext}" srcset="([^"]+)" sizes="([^"]+)">`));
  assert.ok(source, `hero: a ${ext} source`);
  for (const w of WIDTHS) {
    assert.ok(source[1].includes(`assets/danzstak-logo-${w}.${ext} ${w}w`), `hero: ${ext} at ${w}w`);
    const file = `assets/danzstak-logo-${w}.${ext}`;
    assert.ok(fs.existsSync(file), `${file} exists`);
    assert.ok(fs.statSync(file).size < 220 * 1024, `${file} is small (${fs.statSync(file).size} bytes)`);
  }
  assert.equal(source[2], "(max-width: 560px) calc(100vw - 40px), 520px", "hero: sizes follow the CSS (min(520px,100%), 20px padding)");
  for (const w of [240, 480]) assert.ok(fs.existsSync(`assets/danzstak-logo-${w}.${ext}`), `header logo ${w}w ${ext}`);
}
assert.match(html, /<picture>\n<source type="image\/avif" srcset="assets\/danzstak-logo-240\.avif 240w, assets\/danzstak-logo-480\.avif 480w" sizes="112px">/, "header logo: small AVIF");
assert.ok(fs.existsSync("assets/danzstak-logo.png"), "the PNG stays (fallback, JSON-LD logo, other pages)");

// Spec df1ecd90: the LCP image is in the HTML, never lazy, fetchpriority high, and preloaded.
const img = hero.match(/<img class="hero-logo"[^>]*>/)[0];
assert.match(img, /fetchpriority="high"/, "hero: fetchpriority=high");
assert.doesNotMatch(img, /loading="lazy"/, "hero: not lazy");
assert.match(img, /width="1536" height="1024"/, "hero: keeps its size so nothing shifts");
const preload = head.match(/<link rel="preload" as="image" type="image\/avif" imagesrcset="([^"]+)" imagesizes="([^"]+)" fetchpriority="high">/);
assert.ok(preload, "head: preloads the hero AVIF");
assert.equal(preload[1], hero.match(/<source type="image\/avif" srcset="([^"]+)"/)[1], "preload and <source> name the same files");
assert.ok(head.indexOf(preload[0]) < head.indexOf('<link rel="stylesheet"'), "preload comes before the stylesheets");

// Spec ee74eb6e: the toast/dialog styles no longer block the first paint; app-feedback.js switches them on.
assert.match(html, /<link rel="stylesheet" href="assets\/app-feedback\.css\?v=\d+" media="print" data-load-late>/, "feedback styles load late");
assert.match(fs.readFileSync("assets/app-feedback.js", "utf8"), /link\[data-load-late\]\[media="print"\][^\n]*link\.media = "all"/, "app-feedback.js turns them on");

// Spec 2915931a: connect early to the two other origins the homepage calls.
assert.match(head, /<link rel="preconnect" href="https:\/\/api\.danzstak\.com" crossorigin>/, "preconnect: API");
assert.match(head, /<link rel="preconnect" href="https:\/\/www\.rampify\.dev">/, "preconnect: Rampify tracker");
console.log("PASS test-home-speed");
