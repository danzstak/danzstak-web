"use strict";
// Help (owner 2026-11-29: "need a knowledge base on how danzstak works each product and the way it functions", for
// members). Opens help.html signed out at 320/360/390/430px with touch, in English and Italian, and checks:
// - every topic is listed and a centre tap on a topic row opens it (elementFromPoint hits the row);
// - a centre tap on a question opens its answer inside the screen; "not open yet" notes are marked;
// - searching finds answers by a word in the answer, and an unknown word says nothing was found;
// - Back leaves the topic for the list; a link to one answer (help.html#topic-question) opens it;
// - the Share icon shares the live #products link, or copies it and says so in the member's language;
// - nothing overflows sideways, no page errors, and the Italian page shows Italian questions.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/help");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

async function centreTap(page, selector) {
  const target = page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box && box.width > 0 && box.height >= 44, `${selector} is drawn and at least 44px tall`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const hit = await page.evaluate(([px, py, sel]) => Boolean(document.elementFromPoint(px, py)?.closest(sel)), [x, y, selector]);
  assert.ok(hit, `the centre of ${selector} reaches it`);
  await page.touchscreen.tap(x, y);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  try {
    for (const lang of ["en-US", "it-IT"]) {
      for (const [width, height] of [[320, 700], [360, 800], [390, 844], [430, 932]]) {
        const name = `${lang} ${width}px`;
        const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: lang, serviceWorkers: "block" });
        await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
        const page = await context.newPage(), errors = [], outside = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.route("**/*", route => {
          const url = new URL(route.request().url());
          if (url.origin === "https://www.rampify.dev") return route.abort(); // the Rampify tracker (owner 19 Dec), the one allowed outside host
          if (url.origin !== base) { outside.push(url.href); return route.abort(); }
          const file = path.join(process.cwd(), decodeURIComponent(url.pathname));
          if (!file.startsWith(process.cwd()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
          return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
        });
        try {
          const italian = lang === "it-IT";
          await page.goto(`${base}/help.html`, { waitUntil: "domcontentloaded" });
          await page.waitForSelector(".help-topic", { timeout: 15000 });
          await page.evaluate(() => document.fonts?.ready);
          assert.equal(await page.locator(".help-topic").count(), 14, "every topic is listed");
          // Owner 2026-12-01: "How DanzStak works" (every product and its all-in price) is the first topic.
          assert.equal(await page.locator(".help-topic").first().getAttribute("href"), "#products", "How DanzStak works comes first");
          assert.equal(await page.evaluate(() => document.documentElement.lang), italian ? "it" : "en");
          await page.screenshot({ path: path.join(output, `topics-${italian ? "it" : "en"}-${width}.png`), fullPage: true });

          // How DanzStak works: every product's price sits on its row, inside the screen and readable without opening it.
          await centreTap(page, '.help-topic[href="#products"]');
          await page.waitForSelector("#helpTopic:not([hidden]) #products-aiEpk", { timeout: 5000 });
          const rows = await page.evaluate(() => [...document.querySelectorAll("#helpArticles .help-q > summary")].map(row => {
            const box = row.getBoundingClientRect(), price = row.querySelector(".help-price"), text = row.querySelector(".help-q__text");
            const p = price && price.getBoundingClientRect(), t = text.getBoundingClientRect();
            return { id: row.parentElement.id, price: price ? price.querySelector(".help-price__usd").textContent : "", euros: price && price.querySelector(".help-price__eur") ? price.querySelector(".help-price__eur").textContent : "", inside: Boolean(p) && p.left >= box.left && p.right <= box.right, apart: Boolean(p) && t.right <= p.left + 0.5 };
          }));
          assert.equal(rows.length, 25, "every product is listed (Post a gig and The Signal since 26 Dec)");
          for (const row of rows) {
            // Royalties has none: it isn't on every account, and public words never say which (owner 1 Jan 2027).
            if (row.id === "products-royalties") { assert.equal(row.price, "", `${row.id} names no price`); continue; }
            assert.ok(row.price, `${row.id} shows its price`);
            assert.ok(row.inside && row.apart, `${row.id}: the price sits inside the row, beside the question`);
          }
          assert.equal(rows.find(row => row.id === "products-email").price, "$3.65", "a booking email reads $3.65 all-in");
          // Owner 2026-12-01 "and prices in euros" → "as a guide only": it/fr/es show about how much in euros under each
          // dollar price, with one line saying it is a guide at a dated rate; English shows dollars only.
          if (italian) {
            assert.match(rows.find(row => row.id === "products-email").euros, /^≈ \d+,\d{2} €$/, "the booking email shows its euro guide");
            assert.equal(rows.find(row => row.id === "products-epk").euros, "", "a free product has no euro guide");
            assert.match(await page.locator(".help-euro-note").textContent(), /dollari[\s\S]*indicativi[\s\S]*2026/, "the euro note says dollars are charged and euros are a guide, with the date");
          } else {
            assert.ok(rows.every(row => !row.euros), "English shows no euros");
            assert.equal(await page.locator(".help-euro-note").count(), 0);
          }
          await centreTap(page, "#products-packs > summary");
          await page.waitForSelector("#products-packs[open]", { timeout: 3000 });
          assert.ok(await page.locator("#products-packs .help-soon strong").isVisible(), "a product not on sale yet says so");
          assert.equal(await page.locator("#products-packs .help-answer").evaluate(node => /\$\d|\d \$/.test(node.textContent)), true, "the pack prices are in the answer");
          await page.screenshot({ path: path.join(output, `products-${italian ? "it" : "en"}-${width}.png`) });
          await page.evaluate(() => scrollTo(0, 0));
          await centreTap(page, "#helpBack");
          await page.waitForSelector("#helpTopics:not([hidden])", { timeout: 5000 });

          // Share (owner 2026-12-01: "make a dope share for how to use danzstak with a link to that page"): a centre tap on
          // the bar's Share icon hands the phone's share sheet the live #products link; with no share sheet the link is
          // copied and a translated line says so, inside the screen.
          await page.evaluate(() => { window.__shared = null; navigator.share = data => { window.__shared = data; return Promise.resolve(); }; });
          await centreTap(page, "#helpShare");
          const shared = await page.waitForFunction(() => window.__shared, null, { timeout: 3000 }).then(handle => handle.jsonValue());
          const link = `https://danzstak.com/${italian ? "help-it" : "help"}.html#products`;
          assert.equal(shared.url, link, "the share links to How DanzStak works, in the member's language");
          assert.equal(shared.title, italian ? "Come funziona DanzStak" : "How DanzStak works");
          if (italian) assert.doesNotMatch(await page.locator("#helpShare").getAttribute("aria-label"), /^Share/, "the Share button is named in Italian");
          await page.evaluate(() => { delete navigator.share; Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); Object.defineProperty(navigator, "clipboard", { value: { writeText: text => { window.__copied = text; return Promise.resolve(); } }, configurable: true }); });
          await centreTap(page, "#helpShare");
          await page.waitForSelector("#helpShareStatus:not([hidden])", { timeout: 3000 });
          const status = await page.locator("#helpShareStatus").evaluate(node => { const box = node.getBoundingClientRect(); return { text: node.textContent, copied: window.__copied, inside: box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, oneLine: box.height < 50 }; });
          assert.ok(status.inside && status.oneLine, "the line sits inside the screen on one line");
          if (status.copied) {
            assert.equal(status.copied, link, "the copied link is How DanzStak works");
            assert.match(status.text, italian ? /copiato/ : /copied/, "the line says the link was copied, in the member's language");
          } else assert.equal(status.text, link.replace("https://", ""), "without a clipboard the line shows the link to copy");
          await page.screenshot({ path: path.join(output, `share-${italian ? "it" : "en"}-${width}.png`) });

          // A topic, then a question.
          await centreTap(page, '.help-topic[href="#epk"]');
          await page.waitForSelector("#helpTopic:not([hidden]) .help-q", { timeout: 5000 });
          assert.ok(await page.locator("#helpTopics").isHidden(), "the topic takes the screen");
          await centreTap(page, "#epk-verifyAct > summary");
          await page.waitForSelector("#epk-verifyAct[open]", { timeout: 3000 });
          const answer = await page.locator("#epk-verifyAct .help-answer").boundingBox();
          assert.ok(answer && answer.y < height && answer.height > 40, "the answer opens inside the screen");
          const firstQuestion = await page.locator("#epk-whatEpk > summary .help-q__text").textContent();
          if (italian) assert.notEqual(firstQuestion, "What is an EPK?", "the question is in Italian");
          else assert.equal(firstQuestion, "What is an EPK?");
          await centreTap(page, "#epk-aiEpk > summary");
          await page.waitForSelector("#epk-aiEpk[open]", { timeout: 3000 });
          // Payments are real from 21 Dec (STRIPE-LIVE), so the AI answer no longer says it isn't open.
          assert.equal(await page.locator("#epk-aiEpk .help-soon").count(), 0, "the AI EPK answer has no 'not open yet' mark");
          await page.screenshot({ path: path.join(output, `topic-${italian ? "it" : "en"}-${width}.png`) });

          // Back to the list.
          await page.evaluate(() => scrollTo(0, 0));
          await centreTap(page, "#helpBack");
          await page.waitForSelector("#helpTopics:not([hidden])", { timeout: 5000 });

          // Search: a word that is only in answers, then nonsense.
          await page.locator("#helpSearch").fill(italian ? "Stripe" : "refund");
          await page.waitForSelector("#helpResults:not([hidden]) .help-q", { timeout: 3000 });
          assert.ok(await page.locator("#helpResultList .help-q").count() >= 2, "search finds answers");
          assert.ok(await page.locator("#helpResultList .help-q__topic").first().isVisible(), "each result names its topic");
          await page.locator("#helpSearch").fill("zzqqxx");
          await page.waitForFunction(() => document.querySelectorAll("#helpResultList .help-q").length === 0, null, { timeout: 3000 });
          assert.ok((await page.locator("#helpResultsTitle").textContent()).length > 10, "an empty search says so");
          await page.locator("#helpSearch").fill("");
          await page.waitForSelector("#helpTopics:not([hidden])", { timeout: 3000 });

          // The Italian page (what an Italian share links to) is the same Help.
          await page.goto(`${base}/help-it.html#products`, { waitUntil: "domcontentloaded" });
          await page.waitForSelector("#helpTopic:not([hidden]) #products-aiEpk", { timeout: 15000 });

          // A link straight to one answer.
          await page.goto(`${base}/help.html#money-refund`, { waitUntil: "domcontentloaded" });
          await page.waitForSelector("#money-refund[open]", { timeout: 15000 });

          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "nothing overflows sideways");
          assert.deepEqual(errors, [], "no page errors");
          assert.deepEqual(outside, [], "Help loads nothing from outside the app");
          console.log(`PASS ${name}`);
        } catch (error) { failures.push(`${name}: ${error.message}`); console.error(`FAIL ${name}: ${error.message}`); }
        await context.close();
      }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("help page: ok");
})();
