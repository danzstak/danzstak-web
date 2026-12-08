"use strict";
// The link-preview pictures for the UK and Europe sign-up pages, uk.html and eu.html (owner 2026-12-08: "make a uk
// page", then yes to an EU one). 1200x630 in the pages' colours; the words sit in the middle so a square crop still
// shows them. Rerun after changing a page: node scripts/make-uk-card.cjs uk (or eu)
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const REGIONS = {
  uk: { stamp: "UK · NOW OPEN", cities: "London · Manchester · Bristol · Glasgow · Leeds", page: "uk.html", file: "danzstak-uk-card.jpg" },
  eu: { stamp: "EUROPE · NOW OPEN", cities: "Berlin · Paris · Amsterdam · Milan · Barcelona", page: "eu.html", file: "danzstak-eu-card.jpg" }
};
const region = REGIONS[process.argv[2] || "uk"];
if (!region) { console.error("Say uk or eu"); process.exit(1); }
const logo = fs.readFileSync(path.join(root, "assets/danzstak-logo.png")).toString("base64");
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}html,body{width:1200px;height:630px;background:#0b0b0c;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#ededea}
.grid{position:absolute;inset:0;background:repeating-linear-gradient(90deg,#16161a 0 1px,transparent 1px 60px),repeating-linear-gradient(0deg,#16161a 0 1px,transparent 1px 60px)}
.in{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;gap:10px}
img{width:96px;height:96px;object-fit:contain}
.k{color:#a6a6a0;font:600 18px "Courier New",monospace;letter-spacing:4px;text-transform:uppercase}
h1{font:900 96px/0.95 Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:-2px;margin-top:6px}
.bar{width:90px;height:8px;background:#ff5a1f;margin:8px 0 4px}
.go{margin-top:10px;background:#15803d;color:#fff;font:700 28px Arial,sans-serif;padding:14px 36px;border-radius:999px}
.stamp{position:absolute;top:44px;right:56px;border:3px solid #ff5a1f;color:#ff5a1f;font:700 26px "Courier New",monospace;letter-spacing:5px;padding:8px 16px;transform:rotate(-4deg)}
.u{position:absolute;bottom:22px;right:32px;color:#8d8d88;font:20px Arial,sans-serif}
</style></head><body><div class="grid"></div><p class="stamp">${region.stamp}</p><div class="in">
<img src="data:image/png;base64,${logo}" alt="">
<p class="k">${region.cities}</p><h1>Pivot off<br>those platforms.</h1><div class="bar"></div>
<p class="go">The first 250 members get in now</p></div><p class="u">danzstak.com/${region.page}</p></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({ path: path.join(root, "assets", region.file), type: "jpeg", quality: 86 });
  await browser.close();
  console.log(`assets/${region.file}`);
})().catch(error => { console.error(error); process.exit(1); });
