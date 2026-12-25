"use strict";
// Link previews for "How DanzStak works" (owner 2026-12-01: "make a dope share for how to use danzstak with a link to
// that page", then "will it translate" → "yes"). One card and one page per language:
//   help.html     + assets/danzstak-how-it-works-card.jpg      (English)
//   help-it.html  + assets/danzstak-how-it-works-card-it.jpg   (Italian), and the same for fr and es.
// A crawler gets one fixed set of tags per address, so each language has its own address. The pages are help.html
// with only <html lang> and the link-preview block changed; the visitor still reads Help in their own language.
// Prices and the title come from assets/help-content.<code>.js, which test-help.cjs keeps equal to
// docs/KNOWLEDGE-BASE.md, so a card never shows a price the app doesn't charge. Rerun after a price or text change:
//   node scripts/make-help-share-card.cjs           (cards and pages)
//   node scripts/make-help-share-card.cjs --pages   (pages only, no browser)
// The title, sticker and price row sit inside the middle of the card, the part a square crop still shows.
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const SITE = "https://danzstak.com";
// The products on the card, in this order: what an artist meets first.
const PICKS = ["epk", "aiEpk", "email", "sync", "bazaar"];
const WORDS = {
  en: { sticker: "The field manual", labels: ["EPK builder", "AI EPK", "Booking email", "SYNC calls", "Bazaar fee"],
    foot: "Every product · every price · no surprises",
    description: "Every DanzStak product and its all-in price: the free EPK builder, AI EPK, booking emails, SYNC calls, Tribes, the Bazaar and your data." },
  it: { sticker: "Istruzioni per l'uso", labels: ["Generatore EPK", "EPK con AI", "Email di booking", "Chiamate SYNC", "Commissione Bazaar"],
    foot: "Ogni prodotto · ogni prezzo · nessuna sorpresa",
    description: "Ogni prodotto DanzStak con il suo prezzo tutto compreso: il generatore di EPK gratuito, l'EPK con AI, le email di booking, le chiamate SYNC, le Tribes, il Bazaar e i tuoi dati." },
  fr: { sticker: "Mode d'emploi", labels: ["Créateur d'EPK", "EPK par IA", "E-mail de booking", "Appels SYNC", "Frais Bazaar"],
    foot: "Chaque produit · chaque prix · aucune surprise",
    description: "Chaque produit DanzStak et son prix tout compris : le créateur d'EPK gratuit, l'EPK par IA, les e-mails de booking, les appels SYNC, les Tribes, le Bazaar et vos données." },
  es: { sticker: "Manual de uso", labels: ["Creador de EPK", "EPK con IA", "Email de booking", "Llamadas SYNC", "Comisión Bazaar"],
    foot: "Cada producto · cada precio · sin sorpresas",
    description: "Cada producto de DanzStak con su precio final: el creador de EPK gratis, el EPK con IA, los emails de booking, las llamadas SYNC, las Tribes, el Bazaar y tus datos." },
};
const LANGS = Object.keys(WORDS);
// The title and description Google shows, one per language (owner's search work, 25 Dec 2026: each Help page said
// "Help | DanzStak" in English).
const SEARCH = {
  en: ["DanzStak Help: EPKs, Getting Booked, Shops, SYNC and Fees", "How DanzStak works: your EPK, getting booked, fan newsletters, SYNC messages and calls, Mix, Tribes, events, shops, every fee and how to download your data."],
  it: ["Aiuto DanzStak: EPK, concerti, negozi, SYNC e costi", "Come funziona DanzStak: il tuo EPK, trovare date, newsletter per i fan, messaggi e chiamate SYNC, Mix, Tribes, eventi, negozi, tutti i costi e i tuoi dati."],
  fr: ["Aide DanzStak : EPK, concerts, boutiques, SYNC et frais", "Comment marche DanzStak : votre EPK, trouver des dates, newsletters pour les fans, messages et appels SYNC, Mix, Tribes, boutiques, tous les frais et vos données."],
  es: ["Ayuda de DanzStak: EPK, conciertos, tiendas, SYNC y precios", "Cómo funciona DanzStak: tu EPK, conseguir fechas, newsletters para tus fans, mensajes y llamadas SYNC, Mix, Tribes, eventos, tiendas, todos los precios y tus datos."],
};
const search = (page, code) => page.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(SEARCH[code][0])}</title>`).replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(SEARCH[code][1])}">`);
const euro = require("../assets/help-euro.js");
const pageFile = code => (code === "en" ? "help.html" : `help-${code}.html`);
const cardFile = code => (code === "en" ? "danzstak-how-it-works-card.jpg" : `danzstak-how-it-works-card-${code}.jpg`);
const esc = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function content(code) {
  const window = {};
  new Function("window", fs.readFileSync(path.join(root, "assets", `help-content.${code}.js`), "utf8"))(window);
  const products = window.danzstakHelp[code].sections.find(section => section.id === "products");
  const rows = PICKS.map((id, i) => {
    const article = products.articles.find(item => item.id === id);
    const price = article && (article.a.find(block => block && block.price) || {}).price;
    if (!price) throw new Error(`${code}: no price for ${id} in help-content.${code}.js`);
    return { label: WORDS[code].labels[i], price, euros: code === "en" ? "" : euro.guide(price) };
  });
  return { title: products.title, rows };
}

// The link-preview block of each page, between two marker comments. No og:url, so a shared #products link keeps its
// topic and lands on the "How DanzStak works" list. The canonical tag (owner 12 Dec: Google should keep danzstak.com, not
// a copy elsewhere) names that same #products link: Google drops the "#", and a site that reads canonical as the link
// keeps the topic.
function block(code) {
  const { title, rows } = content(code), words = WORDS[code], image = `${SITE}/assets/${cardFile(code)}`;
  const alt = `${title}: ${rows.map(row => `${row.label} ${row.price}${row.euros ? ` (${row.euros})` : ""}`).join(", ")}`;
  return [
    "  <!-- link-preview: drawn by scripts/make-help-share-card.cjs, do not edit by hand -->",
    `  <link rel="canonical" href="${SITE}/${pageFile(code)}#products">`,
    '  <meta property="og:type" content="website">',
    '  <meta property="og:site_name" content="DanzStak">',
    `  <meta property="og:locale" content="${{ en: "en_US", it: "it_IT", fr: "fr_FR", es: "es_ES" }[code]}">`,
    `  <meta property="og:title" content="${esc(title)}">`,
    `  <meta property="og:description" content="${esc(words.description)}">`,
    `  <meta property="og:image" content="${image}">`,
    `  <meta property="og:image:secure_url" content="${image}">`,
    '  <meta property="og:image:type" content="image/jpeg">',
    '  <meta property="og:image:width" content="1200">',
    '  <meta property="og:image:height" content="630">',
    `  <meta property="og:image:alt" content="${esc(alt)}">`,
    '  <meta name="twitter:card" content="summary_large_image">',
    `  <meta name="twitter:title" content="${esc(title)}">`,
    `  <meta name="twitter:image" content="${image}">`,
    "  <!-- /link-preview -->",
  ].join("\n");
}

const BLOCK = /  <!-- link-preview:[\s\S]*?<!-- \/link-preview -->/;
function writePages() {
  const english = fs.readFileSync(path.join(root, "help.html"), "utf8");
  if (!BLOCK.test(english)) throw new Error("help.html has no link-preview block");
  for (const code of LANGS) {
    let page = search(english, code).replace(BLOCK, () => block(code)).replace(/<html lang="[a-z]+">/, `<html lang="${code}">`);
    if (code !== "en") page = page.replace("<!doctype html>\n", `<!doctype html>\n<!-- ${pageFile(code)}: help.html with the ${code} link preview. Made by scripts/make-help-share-card.cjs from help.html: change help.html, then rerun it. -->\n`);
    fs.writeFileSync(path.join(root, pageFile(code)), page);
    console.log(`Wrote ${pageFile(code)}`);
  }
}

function dataUrl(file, type) {
  return `data:${type};base64,${fs.readFileSync(path.join(root, "assets", file)).toString("base64")}`;
}

function html(code) {
  const { title, rows } = content(code), words = WORDS[code];
  const split = title.lastIndexOf(" ");
  const lines = [title.slice(0, split), title.slice(split + 1)];
  const free = new RegExp(`^(${["Free", "Gratis", "Gratuit"].join("|")})$`, "i");
  return `<!doctype html><html lang="${code}"><head><meta charset="utf-8"><style>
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
  letter-spacing:.22em;text-transform:uppercase;padding:9px 16px 8px;box-shadow:4px 4px 0 #ededea}
h1{margin-top:20px;text-align:center;font-weight:900;font-stretch:118%;font-size:86px;line-height:.9;letter-spacing:-.01em;
  text-transform:uppercase;transform:skewX(-7deg);text-shadow:6px 6px 0 #ff5a1f,12px 12px 0 rgba(255,90,31,.25);white-space:nowrap}
h1 span{display:block}
.row{margin-top:34px;display:flex;gap:14px;justify-content:center}
.stub{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:150px;padding:13px 16px 12px;
  background:#ededea;color:#0b0b0c;border-radius:6px;transform:rotate(var(--t,0deg))}
.stub::before,.stub::after{content:"";position:absolute;top:50%;width:16px;height:16px;margin-top:-8px;border-radius:50%;background:#0b0b0c}
.stub::before{left:-8px}.stub::after{right:-8px}
.stub b{font:900 30px/1 Archivo,sans-serif;font-stretch:110%;text-transform:uppercase;white-space:nowrap}
.stub small{font:700 13px/1 Mono,monospace;letter-spacing:.1em;text-transform:uppercase;border-top:2px dashed #0b0b0c;padding-top:7px;white-space:nowrap}
.stub i{font:700 15px/1 Mono,monospace;font-style:normal;margin-top:-1px}
.stub.free{background:#ff5a1f}
.foot{position:absolute;left:0;right:0;bottom:24px;text-align:center;font:700 17px/1 Mono,monospace;letter-spacing:.1em;color:#c9ccd1;text-transform:uppercase}
.foot strong{color:#ff5a1f;text-transform:none}
</style></head><body><div class="card">
<div class="record r1"></div><div class="record r2"></div><div class="grain"></div>
<div class="stack">
  <img class="logo" src="${dataUrl("danzstak-logo.png", "image/png")}" alt="">
  <div class="sticker">${esc(words.sticker)}</div>
  <h1>${lines.map(line => `<span>${esc(line)}</span>`).join("")}</h1>
  <div class="row">${rows.map((row, i) => `<div class="stub${free.test(row.price) ? " free" : ""}" style="--t:${[-2, 1.5, -1, 2, -1.5][i]}deg"><b>${esc(row.price)}</b>${row.euros ? `<i>${esc(row.euros)}</i>` : ""}<small>${esc(row.label)}</small></div>`).join("")}</div>
</div>
<div class="foot"><strong>danzstak.com/${pageFile(code)}</strong> · ${esc(words.foot)}</div>
</div></body></html>`;
}

async function drawCards() {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    for (const code of LANGS) {
      await page.setContent(html(code), { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      // Everything that carries words must fit on the card: a long translation shrinks the title or the stubs, never
      // runs off the edge.
      await page.evaluate(() => {
        const fit = (node, limit) => { let size = parseFloat(getComputedStyle(node).fontSize); while (node.scrollWidth > limit && size > 40) { size -= 2; node.style.fontSize = `${size}px`; } };
        fit(document.querySelector("h1"), 1060);
        const row = document.querySelector(".row");
        let gap = 14, pad = 16;
        while (row.scrollWidth > 1120 && pad > 8) { gap -= 2; pad -= 2; row.style.gap = `${gap}px`; row.querySelectorAll(".stub").forEach(stub => { stub.style.paddingLeft = stub.style.paddingRight = `${pad}px`; stub.style.minWidth = "0"; }); }
      });
      const out = await page.evaluate(() => [...document.querySelectorAll("h1, .row, .foot, .sticker")].filter(node => { const box = node.getBoundingClientRect(); return box.left < 0 || box.right > 1200 || node.scrollWidth > node.clientWidth + 1 && node.matches("h1"); }).map(node => node.className || node.tagName));
      if (out.length) throw new Error(`${code}: ${out.join(", ")} runs off the card`);
      const file = path.join(root, "assets", cardFile(code));
      await page.screenshot({ path: file, type: "jpeg", quality: 88 });
      console.log(`Wrote assets/${cardFile(code)} (${fs.statSync(file).size} bytes)`);
    }
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  (async () => {
    writePages();
    if (!process.argv.includes("--pages")) await drawCards();
  })().catch(error => { console.error(error); process.exitCode = 1; });
}

module.exports = { SEARCH,  LANGS, WORDS, PICKS, pageFile, cardFile, block, content };
