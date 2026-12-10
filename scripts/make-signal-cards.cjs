"use strict";
// The Signal's drawn pictures (spec 58): the 1200x630 card every Signal link falls back to (front page, and any story
// with no picture of its own) and each issue's 1080x1350 cover for its link preview (danzstak.com/signal/issue/N).
// Drawn from the mock-up's cover: Signal red, the mast mark, the wordmark, the issue line and the cover lines.
// Rerun after changing the look or for a new issue's cover:
//   node scripts/make-signal-cards.cjs card
//   node scripts/make-signal-cards.cjs issue 1 "December 2026" "This is The Signal" "Independent music news, from the people who make it." "Eroticon: Seven Judges" "What's new on DanzStak"
// Then add the issue's cover to DRAWN_COVERS in infrastructure/auth-api/signal-issues.mjs.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const font = name => fs.readFileSync(path.join(root, "assets/fonts", name)).toString("base64");
const mark = fs.readFileSync(path.join(root, "assets/signal/the-signal-mark.png")).toString("base64");
const escape = value => String(value || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
const MAST = '<svg viewBox="-30 -8 180 208" style="display:inline-block;height:.8em;width:auto;margin:0 -.04em;vertical-align:-.02em"><path d="M44 200 L50 70 H70 L76 200 Z" fill="currentColor"/><circle cx="60" cy="48" r="17" fill="DOT"/><path d="M31 20a40 40 0 0 0 0 56M89 20a40 40 0 0 1 0 56" stroke="DOT" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M10 2a66 66 0 0 0 0 92M110 2a66 66 0 0 1 0 92" stroke="DOT" stroke-width="12" fill="none" stroke-linecap="round" opacity=".55"/></svg>';
const wordmark = dot => `The S${MAST.replaceAll("DOT", dot)}gnal<span style="color:${dot}">.</span>`;
const fonts = `@font-face{font-family:D;src:url(data:font/woff2;base64,${font("anton.woff2")})}@font-face{font-family:L;src:url(data:font/woff2;base64,${font("oswald.woff2")});font-weight:200 700}@font-face{font-family:S;src:url(data:font/woff2;base64,${font("source-serif-4.woff2")});font-weight:200 900}`;

function card() {
  return { file: "assets/signal/the-signal-card.jpg", width: 1200, height: 630, html: `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}
*{margin:0;box-sizing:border-box}html,body{width:1200px;height:630px;overflow:hidden;background:#fff;color:#0b0b0c}
.bar{position:absolute;left:0;right:0;top:0;height:18px;background:#e10600}
.mark{position:absolute;right:56px;top:96px;width:200px;height:200px;background:#e10600 url(data:image/png;base64,${mark}) center/contain no-repeat}
.wm{position:absolute;left:56px;top:120px;white-space:nowrap;font:400 150px/.82 D;text-transform:uppercase;letter-spacing:-.01em}
.rule{position:absolute;left:56px;right:56px;top:420px;height:6px;background:#0b0b0c}
.by{position:absolute;left:56px;top:452px;font:600 30px/1 L;letter-spacing:.3em;text-transform:uppercase}
.u{position:absolute;left:56px;bottom:44px;font:600 26px/1 L;letter-spacing:.14em;text-transform:uppercase;color:#e10600}
</style></head><body><div class="bar"></div><div class="wm">${wordmark("#e10600")}</div><div class="mark"></div><div class="rule"></div>
<p class="by">by DanzStak · independent music, monthly</p><p class="u">danzstak.com/signal</p></body></html>` };
}

function issue([number, month, headline, deck, line2, line3]) {
  const n = String(Number(number)).padStart(2, "0");
  return { file: `assets/signal/issue-${n}-cover.jpg`, width: 1080, height: 1350, html: `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}
*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1350px;overflow:hidden;background:#e10600;color:#fff}
.mark{position:absolute;left:205px;top:330px;width:670px;height:670px;background:url(data:image/png;base64,${mark}) center/contain no-repeat;opacity:.95}
.mt{position:absolute;left:40px;top:40px;white-space:nowrap;font:400 196px/.8 D;text-transform:uppercase;letter-spacing:-.01em}
.mi{position:absolute;left:48px;right:48px;top:230px;display:flex;justify-content:space-between;font:600 26px/1 L;letter-spacing:.2em;text-transform:uppercase}
.side{position:absolute;right:40px;top:520px;width:380px;text-align:right;font:600 32px/1.1 L;letter-spacing:.04em;text-transform:uppercase}
.side b{display:block;color:#0b0b0c;font:400 60px/1 D}.side div{margin-bottom:30px}
.cl{position:absolute;left:0;right:0;bottom:0;padding:44px 48px 52px;background:linear-gradient(transparent,rgba(0,0,0,.55))}
.k{display:inline-block;background:#0b0b0c;font:700 28px/1 L;letter-spacing:.14em;text-transform:uppercase;padding:12px 16px}
h2{font:400 150px/.86 D;text-transform:uppercase;margin:22px 0 14px}
p{font:italic 500 38px/1.25 S;max-width:900px}
</style></head><body><div class="mark"></div><div class="mt">${wordmark("#fff")}</div>
<div class="mi"><span>Issue ${n}</span><span>${escape(month)}</span><span>danzstak.com/signal</span></div>
<div class="side">${line2 ? `<div><b>02</b>${escape(line2)}</div>` : ""}${line3 ? `<div><b>03</b>${escape(line3)}</div>` : ""}</div>
<div class="cl"><span class="k">Cover story</span><h2>${escape(headline)}</h2><p>${escape(deck)}</p></div></body></html>` };
}

(async () => {
  const [what, ...rest] = process.argv.slice(2);
  const job = what === "issue" ? issue(rest) : card();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: job.width, height: job.height }, deviceScaleFactor: 1 });
  await page.setContent(job.html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, job.file), type: "jpeg", quality: 86 });
  await browser.close();
  console.log(job.file);
})().catch(error => { console.error(error); process.exit(1); });
