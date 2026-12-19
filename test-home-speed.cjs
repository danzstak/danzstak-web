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

console.log("PASS test-home-speed");
