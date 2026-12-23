"use strict";
// The link preview for Sigmund's open page: his face, not the logo (owner 2026-12-23: "people recognize faces").
// node scripts/make-sigmund-card.cjs [face picture]: writes assets/danzstak-sigmund-card.jpg, 1200x630.
const fs = require("node:fs"), { chromium } = require("playwright");
const data = (file, type) => `data:image/${type};base64,${fs.readFileSync(file).toString("base64")}`;
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } }), face = process.argv[2] || "assets/sigmund-face.jpg";
  await page.setContent(`<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#0b0b0c;color:#ededea;font-family:Arial,Helvetica,sans-serif;display:flex;align-items:center;gap:56px;padding:0 64px}
    .f{width:430px;height:430px;border-radius:50%;border:10px solid #ff5a1f;object-fit:cover;flex:none}h1{margin:0;font-size:104px;line-height:.98;letter-spacing:-.03em;text-transform:uppercase;font-weight:900}
    p{margin:26px 0 0;font-size:38px;line-height:1.25}b{color:#ff5a1f}.d{height:58px;margin-top:34px;display:block}</style>
    <img class="f" src="${data(face, /png$/i.test(face) ? "png" : "jpeg")}"><div><h1>He knows the biz.</h1><p>Let <b>Sigmund</b> roast your press kit.</p><img class="d" src="${data("assets/danzstak-logo.png", "png")}"></div>`);
  await page.screenshot({ path: "assets/danzstak-sigmund-card.jpg", type: "jpeg", quality: 88 }); await browser.close();
})();
