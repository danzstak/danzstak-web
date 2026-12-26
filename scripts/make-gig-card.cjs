"use strict";
// The gig list's link-preview card (gigs.html, owner 2026-12-26). Run after changing the words: node scripts/make-gig-card.cjs
const fs = require("node:fs"), path = require("node:path"), { chromium } = require("playwright"), root = path.join(__dirname, ".."), file = "assets/search-guides/cards/gigs.jpg";
const logo = `data:image/png;base64,${fs.readFileSync(path.join(root, "assets/danzstak-logo.png")).toString("base64")}`;
const html = `<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:#0b0b0c;color:#ededea;font-family:Arial,Helvetica,sans-serif}
.g{position:absolute;inset:0;background:repeating-linear-gradient(90deg,#17171b 0 2px,transparent 2px 120px),repeating-linear-gradient(0deg,#17171b 0 2px,transparent 2px 120px)}
main{position:absolute;inset:0;padding:60px;display:flex;flex-direction:column;justify-content:space-between}header{display:flex;align-items:center;gap:32px;font:700 34px Arial;letter-spacing:1px}img{width:96px;height:96px;object-fit:contain}
h1{font:900 118px/1 Arial;letter-spacing:-0.03em;text-transform:uppercase}h1 span{color:#ff5a1f}p{border-top:6px dashed #ff5a1f;padding-top:34px;font:700 38px/1.25 Arial}</style><div class="g"></div><main><header><img src="${logo}" alt="">DanzStak</header><h1>Open calls for<br><span>bands and DJs</span></h1><p>Festivals and venues that want acts. Free to look.</p></main>`;
(async () => { const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } }); await page.setContent(html); await page.screenshot({ path: path.join(root, file), type: "jpeg", quality: 84 }); await browser.close(); console.log(file); })().catch(error => { console.error(error); process.exit(1); });
