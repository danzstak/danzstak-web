"use strict";
// Admin → Sigmund → Backlinks (SIGMUND-BACKLINKS step 1; infrastructure/auth-api/sigmund-outreach.mjs). At
// 320/360/390/430 (touch) and 1280, English and Italian, with the API answered by fixtures:
// - the folder sits right after Connectors, closed on load, with the number waiting; a centre tap opens it and the
//   open state is kept;
// - each draft shows its way, site, why (with the page), the to-address with the page it came from, the subject and
//   the full text before its Yes and No; both are 44px and their centres reach them;
// - Yes sends yes for that draft with a request id; No sends no; a refusal shows its reason in the page's language;
//   an old sign-in asks to sign in again; with the switch off the page says so;
// - the counts line, nothing overflows sideways, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/sigmund-outreach");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const RULES = { suppressed: "That address asked not to be emailed, or bounced.", capped: "Today's emails of this kind are sent. Say yes again tomorrow.", off: "Outreach mail is switched off. Allow it under Connectors." };
const draft = (id, fields) => ({ id, way: "missing-link", host: "musicblog.com", page: "https://musicblog.com/news/a-very-long-article-address-about-danzstak-and-artists", reason: "Mentions DanzStak with no link.", to: "editor@musicblog.com", toPage: "https://musicblog.com/contact", subject: "A link to DanzStak", body: "Hi,\n\nThanks for writing about DanzStak. Would you add a link to https://danzstak.com where you name it?\n\nThanks", lang: "en", status: "draft", createdAt: "2026-12-18T19:00:00.000Z", ...fields });

async function open(browser, { width, lang, on = true }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  let drafts = [draft("mjx1a2b3c-0000000a"), draft("mjx1a2b3c-0000000b", { way: "roundup", host: "djguide.com", to: "tips@djguide.com", subject: "For your list", reason: "A list of tools for DJs." }), draft("mjx1a2b3c-0000000c", { host: "old.com", status: "sent", sentAt: "2026-12-17T18:00:00.000Z" })];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), address = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
    const reply = (data, status = 200) => route.fulfill({ status, headers: cors, body: JSON.stringify(data) });
    if (address.hostname === "api.danzstak.com") {
      if (address.pathname === "/sigmund/outreach") {
        if (request.method() === "GET") return reply({ on, drafts, counts: { submitted: 0, live: 0, asked: 1, added: 0, declined: 0 }, totals: { sent: 1 }, brake: "", caps: { "missing-link": 2, roundup: 2 }, today: { "missing-link": 1, roundup: 0 }, rules: RULES });
        const body = JSON.parse(request.postData() || "{}");
        posts.push(body);
        if (body.action === "no") { drafts = drafts.map(d => d.id === body.id ? { ...d, status: "no" } : d); return reply({ draft: { status: "no" } }); }
        if (body.id === "mjx1a2b3c-0000000b") return reply({ rule: "capped", words: RULES.capped }, 409);
        if (posts.filter(p => p.action === "yes").length === 1) return reply({ error: "Sign in again to do this.", reauthenticationRequired: true }, 403);
        drafts = drafts.map(d => d.id === body.id ? { ...d, status: "sent", sentAt: "2026-12-18T20:00:00.000Z" } : d);
        return reply({ draft: { status: "sent" } });
      }
      if (address.pathname === "/sigmund/art") return reply({ on: false, sizes: {}, pictures: [], made: [], model: "", caps: { dayCents: 100, monthCents: 1000 }, spend: { dayCents: 0, monthCents: 0 }, label: "Made with AI" });
      if (address.pathname === "/ops/sigmund") return reply({ enabled: false, switchedAt: "", connectors: [], tasks: [], today: { searches: 0, usd: 0 }, caps: { brave: 400, usd: 3 } });
      if (address.pathname === "/ops/me") return reply({ owner: true });
      return reply({ authenticated: false, error: "Authentication required." }, 401);
    }
    if (address.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(address.pathname === "/" ? "/index.html" : address.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/ops.html#sigmund`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts };
}

async function centreTap(page, selector, touch) {
  const box = await page.$eval(selector, element => { element.scrollIntoView({ block: "center" }); const r = element.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const hit = await page.evaluate(({ x, y, selector }) => { const target = document.elementFromPoint(x, y); return Boolean(target && target.closest(selector)); }, { ...box, selector });
  assert.ok(hit, `${selector}: its centre reaches it`);
  if (touch) await page.touchscreen.tap(box.x, box.y); else await page.mouse.click(box.x, box.y);
}
const settle = async (page, posts, test) => { for (let tries = 0; tries < 50 && !posts.some(test); tries += 1) await page.waitForTimeout(100); return posts.find(test); };

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const lang of ["en", "it"]) {
      const label = `${width}px ${lang}`, touch = width < 900, it = lang === "it";
      const { context, page, errors, posts } = await open(browser, { width, lang });
      await page.waitForSelector("#opsSigOut:not([hidden])");
      assert.ok(await page.evaluate(() => { const order = [...document.querySelectorAll("#opsSigmund > *")].map(node => node.id); return order.indexOf("opsSigOut") === order.indexOf("opsSigConnectors") + 1; }), `${label}: right after Connectors (Saved media moved up under the image maker in #1332)`);
      assert.deepEqual(await page.$eval("#opsSigOutToggle", toggle => [toggle.getAttribute("aria-expanded"), document.getElementById("opsSigOutBody").hidden]), ["false", true], `${label}: closed on load`);
      assert.equal(await page.$eval("#opsSigOutTitle", node => node.textContent), it ? "Backlink" : "Backlinks");
      assert.equal(await page.$eval("#opsSigOutSummary", node => node.textContent), it ? "2 in attesa" : "2 waiting");
      assert.ok(await page.$eval("#opsSigOutToggle", toggle => toggle.getBoundingClientRect().height >= 44), `${label}: the folder's row is 44px`);
      await centreTap(page, "#opsSigOutToggle", touch);
      assert.equal(await page.$eval("#opsSigOutBody", body => body.hidden), false, `${label}: a centre tap opens it`);
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_ops_backlinks_open")), "1");
      assert.equal(await page.$eval("#opsSigOutCounts", node => node.textContent), it ? "Inviati 0 · attivi 0 · chiesti 1 · aggiunti 0 · rifiutati 0" : "Submitted 0 · live 0 · asked 1 · added 0 · declined 0");
      assert.equal(await page.$eval("#opsSigOutState", node => node.textContent), it ? "La posta per i contatti è attiva. Oggi: 1 di 2 richieste di link, 0 di 2 proposte." : "Outreach mail is on. Today: 1 of 2 link asks, 0 of 2 roundup pitches.");
      // The full text before Yes, with where everything came from.
      const first = "#opsSigOutList .ops-sig__out-item:nth-child(1)";
      const text = await page.$eval(first, row => row.textContent);
      for (const piece of ["musicblog.com", "editor@musicblog.com", "musicblog.com/contact", "A link to DanzStak", "Would you add a link to https://danzstak.com where you name it?"]) assert.ok(text.includes(piece), `${label}: shows ${piece}`);
      assert.match(text, it ? /^Link mancante · musicblog\.com · Bozza/ : /^Missing link · musicblog\.com · Draft/);
      assert.ok(await page.$eval(`${first} .ops-sig__out-body`, body => body.compareDocumentPosition(body.parentElement.querySelector(".ops-sig__out-actions")) & Node.DOCUMENT_POSITION_FOLLOWING), `${label}: the text comes before the buttons`);
      assert.equal(await page.$$eval("#opsSigOutList .ops-sig__out-item:nth-child(3) button", buttons => buttons.length), 0, `${label}: a sent one has no Yes`);
      const small = await page.$$eval("#opsSigOut button", nodes => nodes.filter(node => node.getClientRects().length && (node.getBoundingClientRect().height < 44 || node.getBoundingClientRect().width < 44)).map(node => node.textContent));
      assert.deepEqual(small, [], `${label}: every button is 44px`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no sideways scroll`);
      if (width === 320 || width === 390 || width === 1280) await (await page.$("#opsSigOut")).screenshot({ path: path.join(output, `folder-${width}-${lang}.png`) });
      // Yes with an old sign-in: asks to sign in again, nothing else.
      const yes = `${first} .ds-btn--go`;
      assert.equal(await page.$eval(yes, button => button.textContent), it ? "Sì, invia" : "Yes, send it");
      await centreTap(page, yes, touch);
      const sent = await settle(page, posts, body => body.action === "yes");
      assert.ok(sent && sent.id === "mjx1a2b3c-0000000a" && /^[A-Za-z0-9_-]{8,64}$/.test(sent.requestId), `${label}: yes for that draft, with a request id`);
      await page.waitForFunction(() => /Sign in again|Accedi di nuovo/.test(document.querySelector("#opsSigOutList .ops-sig__out-item .ops-give__status").textContent));
      assert.equal(await page.$eval("#opsSigOutList .ops-sig__out-item", row => /Sent|Inviata/.test(row.textContent)), false, `${label}: nothing sent without a fresh sign-in`);
      // Yes again: it goes, and the list shows it sent.
      await centreTap(page, yes, touch);
      await page.waitForFunction(() => /Sent|Inviata/.test(document.querySelector("#opsSigOutList .ops-sig__out-item").textContent) && !document.querySelector("#opsSigOutList .ops-sig__out-item:nth-child(1) .ds-btn--go"));
      assert.equal(posts.filter(body => body.action === "yes").length, 2);
      // The roundup is capped today: the reason, in the page's language.
      const second = "#opsSigOutList .ops-sig__out-item:nth-child(2)";
      await centreTap(page, `${second} .ds-btn--go`, touch);
      await page.waitForFunction(sel => /Not sent|Non inviata/.test(document.querySelector(`${sel} .ops-give__status`).textContent), second);
      assert.equal(await page.$eval(`${second} .ops-give__status`, node => node.textContent), it ? "Non inviata: Le email di oggi di questo tipo sono partite. Di' di nuovo sì domani." : "Not sent: Today's emails of this kind are sent. Say yes again tomorrow.");
      // No: sends no, and the draft shows it.
      await centreTap(page, `${second} .ds-btn--quiet`, touch);
      const no = await settle(page, posts, body => body.action === "no");
      assert.equal(no.id, "mjx1a2b3c-0000000b");
      await page.waitForFunction(sel => /Said no|Detto no/.test(document.querySelector(sel).textContent), second);
      assert.deepEqual(errors, [], `${label}: no page errors`);
      await context.close();
    }
    // The switch off: the page says so.
    for (const lang of ["en", "it"]) {
      const { context, page, errors } = await open(browser, { width: 390, lang, on: false });
      await page.waitForSelector("#opsSigOut:not([hidden])");
      await page.waitForFunction(() => document.getElementById("opsSigOutState").textContent.length > 0);
      assert.equal(await page.$eval("#opsSigOutState", node => node.textContent), lang === "it" ? "La posta per i contatti è spenta. Attivala in Connettori per inviare." : "Outreach mail is off. Allow it under Connectors to send.");
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Admin → Sigmund → Backlinks: 320–1280, en+it: folder, full text before Yes, 44px Yes/No, sign-in again, capped, No, switch off.");
})().catch(error => { console.error(error); process.exit(1); });
