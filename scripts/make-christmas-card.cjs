"use strict";
// The link-preview picture for the public Christmas card, christmas.html (owner 2026-12-06: "what is the public link to
// the chrismas card", then "yes"). 1200x630, the email card's colours; the words sit in the middle so a square crop
// still shows them. Rerun after changing the card: node scripts/make-christmas-card.cjs
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const logo = fs.readFileSync(path.join(root, "assets/danzstak-logo.png")).toString("base64");
const flakes = Array.from({ length: 46 }, (_, i) => {
  const x = (i * 263) % 1200, y = (i * 137) % 630, r = 1.5 + (i % 4);
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4efe6" opacity="${0.12 + (i % 5) * 0.05}"/>`;
}).join("");
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}html,body{width:1200px;height:630px;background:#0a1320;overflow:hidden}
svg{position:absolute;inset:0}
.card{position:absolute;inset:34px 40px;border:2px solid #e0b354;border-radius:22px;background:#101c2c;overflow:hidden;display:grid;place-items:center;text-align:center}
.bar{position:absolute;top:0;left:0;right:0;height:16px;background:#c8343a}
.in{display:grid;justify-items:center;gap:6px;padding-top:12px}
img{width:118px;height:118px;object-fit:contain}
.k{color:#e0b354;font:600 18px "Courier New",monospace;letter-spacing:5px;text-transform:uppercase;margin-top:6px}
h1{color:#f4efe6;font:700 92px/1 Georgia,serif;margin-top:8px}
.s{color:#e0b354;font:34px Georgia,serif}
.go{margin-top:22px;background:#15803d;color:#fff;font:700 26px Arial,sans-serif;padding:14px 34px;border-radius:999px}
.u{position:absolute;bottom:18px;right:28px;color:#8d99ab;font:18px Arial,sans-serif}
</style></head><body><svg width="1200" height="630">${flakes}</svg><div class="card"><div class="bar"></div><div class="in">
<img src="data:image/png;base64,${logo}" alt="">
<p class="k">✦ All access · Holiday 2026 ✦</p><h1>Merry Christmas</h1><p class="s">and a loud, happy New Year</p>
<p class="go">The first 250 members get in now</p></div><p class="u">danzstak.com/christmas.html</p></div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({ path: path.join(root, "assets/danzstak-christmas-card.jpg"), type: "jpeg", quality: 86 });
  await browser.close();
  console.log("assets/danzstak-christmas-card.jpg");
})().catch(error => { console.error(error); process.exit(1); });
