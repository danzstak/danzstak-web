"use strict";
// Draws the link-preview card for danzstak.com/help.html#products (owner 2026-12-01: "make a dope share for how to use
// danzstak with a link to that page"). 1200x630 JPEG, the size Facebook, WhatsApp and Messages show whole.
// Prices come from assets/help-content.en.js, which test-help.cjs keeps equal to docs/KNOWLEDGE-BASE.md, so the card
// can never show a price the app doesn't charge. Rerun after a price changes:
//   node scripts/make-help-share-card.cjs
// The title, sticker and price row sit inside the middle 630px square, the part a square crop still shows.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const OUT = path.join(root, "assets", "danzstak-how-it-works-card.jpg");
// The products on the card, in this order: what an artist meets first.
const PICKS = [["epk", "EPK builder"], ["aiEpk", "AI EPK"], ["email", "Booking email"], ["sync", "SYNC calls"], ["bazaar", "Bazaar fee"]];

function prices() {
  const window = {};
  new Function("window", fs.readFileSync(path.join(root, "assets", "help-content.en.js"), "utf8"))(window);
  const products = window.danzstakHelp.en.sections.find(section => section.id === "products");
  return PICKS.map(([id, label]) => {
    const article = products.articles.find(item => item.id === id);
    const price = article && (article.a.find(block => block && block.price) || {}).price;
    if (!price) throw new Error(`No price for ${id} in help-content.en.js`);
    return { label, price };
  });
}

function dataUrl(file, type) {
  return `data:${type};base64,${fs.readFileSync(path.join(root, "assets", file)).toString("base64")}`;
}

function html(rows) {
  const esc = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url(${dataUrl("fonts/archivo.woff2", "font/woff2")}) format("woff2");font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Mono;src:url(${dataUrl("fonts/jetbrains-mono.woff2", "font/woff2")}) format("woff2");font-weight:100 800}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden;background:#0b0b0c}
.card{position:relative;width:1200px;height:630px;overflow:hidden;color:#ededea;font-family:Archivo,sans-serif;
  background:radial-gradient(60% 75% at 50% 42%,rgba(255,90,31,.30),transparent 70%),
             radial-gradient(40% 50% at 8% 100%,rgba(255,255,255,.07),transparent 70%),#0b0b0c}
.grain{position:absolute;inset:0;opacity:.18;mix-blend-mode:overlay;
  background-image:repeating-radial-gradient(circle at 17% 23%,#fff 0 .6px,transparent .6px 3px),repeating-radial-gradient(circle at 71% 61%,#000 0 .7px,transparent .7px 2.6px)}
.record{position:absolute;border-radius:50%;background:repeating-radial-gradient(circle,#161618 0 2px,#0e0e10 2px 5px);
  box-shadow:0 0 0 2px rgba(255,90,31,.35),0 30px 80px rgba(0,0,0,.7)}
.record::after{content:"";position:absolute;inset:36%;border-radius:50%;background:#ff5a1f;box-shadow:inset 0 0 0 10px #0b0b0c}
.r1{width:520px;height:520px;right:-170px;top:-120px;opacity:.85}
.r2{width:400px;height:400px;left:-190px;bottom:-200px;opacity:.6}
.stack{position:absolute;left:0;right:0;top:34px;display:flex;flex-direction:column;align-items:center}
.logo{height:118px;width:auto;border-radius:10px;filter:drop-shadow(0 6px 24px rgba(255,90,31,.35))}
.sticker{margin-top:10px;transform:rotate(-3deg);background:#ff5a1f;color:#0b0b0c;font:800 19px/1 Mono,monospace;
  letter-spacing:.22em;padding:9px 16px 8px;box-shadow:4px 4px 0 #ededea}
h1{margin-top:20px;text-align:center;font-weight:900;font-stretch:118%;font-size:86px;line-height:.9;letter-spacing:-.01em;
  text-transform:uppercase;transform:skewX(-7deg);text-shadow:6px 6px 0 #ff5a1f,12px 12px 0 rgba(255,90,31,.25)}
h1 span{display:block}
.row{margin-top:34px;display:flex;gap:14px;justify-content:center}
.stub{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:150px;padding:13px 16px 12px;
  background:#ededea;color:#0b0b0c;border-radius:6px;transform:rotate(var(--t,0deg))}
.stub::before,.stub::after{content:"";position:absolute;top:50%;width:16px;height:16px;margin-top:-8px;border-radius:50%;background:#0b0b0c}
.stub::before{left:-8px}.stub::after{right:-8px}
.stub b{font:900 30px/1 Archivo,sans-serif;font-stretch:110%}
.stub small{font:700 13px/1 Mono,monospace;letter-spacing:.12em;text-transform:uppercase;border-top:2px dashed #0b0b0c;padding-top:7px}
.stub.free{background:#ff5a1f}
.foot{position:absolute;left:0;right:0;bottom:24px;text-align:center;font:700 18px/1 Mono,monospace;letter-spacing:.16em;color:#c9ccd1}
.foot strong{color:#ff5a1f}
</style></head><body><div class="card">
<div class="record r1"></div><div class="record r2"></div><div class="grain"></div>
<div class="stack">
  <img class="logo" src="${dataUrl("danzstak-logo.png", "image/png")}" alt="">
  <div class="sticker">THE FIELD MANUAL</div>
  <h1><span>How DanzStak</span><span>works</span></h1>
  <div class="row">${rows.map((row, i) => `<div class="stub${/free/i.test(row.price) ? " free" : ""}" style="--t:${[-2, 1.5, -1, 2, -1.5][i]}deg"><b>${esc(row.price)}</b><small>${esc(row.label)}</small></div>`).join("")}</div>
</div>
<div class="foot"><strong>DANZSTAK.COM/HELP</strong> · EVERY PRODUCT · EVERY PRICE · NO SURPRISES</div>
</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.setContent(html(prices()), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: OUT, type: "jpeg", quality: 88 });
    console.log(`Wrote ${path.relative(root, OUT)} (${fs.statSync(OUT).size} bytes)`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
