"use strict";
// The link-preview picture for The Signal (owner 2026-12-10, with Facebook showing DanzStak's general card for
// danzstak.com/signal.html: "Need to have the signal logo here", "Didn't Claude put the logos in the Claude.md").
// Made from The Signal's own logo, assets/signal/the-signal-logo-red.png (white on Signal red, spec 58), centred on a
// 1200x630 red card so a square crop still shows the mast. Used by signal.html and by an article with no photo.
// Rerun after the logo changes: node scripts/make-signal-card.cjs
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const logo = fs.readFileSync(path.join(root, "assets/signal/the-signal-logo-red.png")).toString("base64");
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0}html,body{width:1200px;height:630px;background:#e10600;overflow:hidden;display:grid;place-items:center}
img{width:1200px;height:420px;display:block}
</style></head><body><img src="data:image/png;base64,${logo}" alt=""></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({ path: path.join(root, "assets/signal-share-card.jpg"), type: "jpeg", quality: 90 });
  await browser.close();
  console.log("assets/signal-share-card.jpg");
})().catch(error => { console.error(error); process.exit(1); });
