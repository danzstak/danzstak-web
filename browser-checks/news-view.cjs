"use strict";
// NEWS-MIX (owner 9 Dec 2026: "add publish newsletter to the mix as well"): news.html shows a newsletter its writer put
// in Mix. At 320/360/390/430/1280px, in English and Italian: the newsletter shows in full (the frame grows to its height,
// no scroll inside it), its links open in a new tab, it carries no unsubscribe link, nothing scrolls sideways; a member
// gets "Back to Mix", a visitor the Join bar; a newsletter taken off Mix shows one line; no page errors.
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const artist = "44444444-4444-4444-8444-444444444444", id = "mixnews0001";

(async () => {
  const D = await import("../infrastructure/auth-api/newsletter-design.mjs");
  const html = D.newsletterHtml({ act: "Night Circuit", subject: "New record out Friday", text: "Latch-On is out now.\n\n- 300 copies\n- Vinyl only\n\nSee you at the shop.", preheader: "Vinyl only", images: [{ url: `${baseUrl}/assets/danzstak-share-card.jpg`, caption: "The sleeve" }], tracks: [{ title: "Latch-On", url: "https://nightcircuit.bandcamp.com/track/latch-on" }], button: { label: "Get the record", url: "https://nightcircuit.bandcamp.com/" }, issue: 3, language: "it", web: true, look: "poster" });
  const browser = await launch(), failures = [];
  try {
    for (const [width, locale, member] of [[320, "en-US", false], [360, "it-IT", true], [390, "en-US", true], [430, "it-IT", false], [1280, "en-US", false]]) {
      const label = `${width}px ${locale}${member ? " member" : ""}`, fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      const context = await browser.newContext({ viewport: { width, height: 800 }, locale, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const url = new URL(route.request().url()), p = url.pathname, cors = { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" };
        if (p === "/auth/session") return route.fulfill({ status: member ? 200 : 401, contentType: "application/json", headers: cors, body: JSON.stringify(member ? { authenticated: true } : { authenticated: false }) });
        if (p === "/signup/status") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ open: true, left: 100 }) });
        if (p === `/fans/view/${artist}/${id}`) return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ news: { artistId: artist, id, act: "Night Circuit", subject: "New record out Friday", issue: 3, html } }) });
        if (p.startsWith("/fans/view/")) return route.fulfill({ status: 404, contentType: "application/json", headers: cors, body: JSON.stringify({ error: "This newsletter isn't public." }) });
        return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: "{}" });
      });
      await page.goto(`${baseUrl}/news.html?a=${artist}&n=${id}`, { waitUntil: "domcontentloaded" });
      await page.locator("#nvFrame:not([hidden])").waitFor({ timeout: 15000 });
      await page.waitForTimeout(800);
      const shown = await page.evaluate(() => {
        const frame = document.getElementById("nvFrame"), doc = frame.contentDocument;
        return {
          title: document.title, text: doc.body.textContent, frameH: frame.getBoundingClientRect().height, docH: doc.documentElement.scrollHeight,
          links: [...doc.querySelectorAll("a[href]")].map(a => a.target), unsub: /fans\/u\//.test(doc.documentElement.outerHTML),
          overflow: document.documentElement.scrollWidth - innerWidth, back: document.getElementById("nvBack").textContent, backH: document.getElementById("nvBack").getBoundingClientRect().height,
          join: Boolean(document.querySelector(".ds-join-go"))
        };
      });
      fail(/New record out Friday/.test(shown.text) && /Latch-On is out now/.test(shown.text) && /Get the record/.test(shown.text), `the newsletter shows in full: ${shown.text.slice(0, 120)}`);
      fail(shown.frameH >= shown.docH, `the frame holds the whole newsletter (${shown.frameH} < ${shown.docH})`);
      fail(shown.links.length > 0 && shown.links.every(target => target === "_blank"), `links open in a new tab: ${shown.links}`);
      fail(!shown.unsub, "no unsubscribe link on the web copy");
      fail(shown.overflow <= 0, `sideways scroll ${shown.overflow}px`);
      fail(/Night Circuit: New record out Friday/.test(shown.title), `the tab names the act and subject: ${shown.title}`);
      fail(shown.backH >= 44, `the top link is 44px (${shown.backH})`);
      if (member) fail(/Back to Mix|Torna al Mix/.test(shown.back), `a member gets Back to Mix: ${shown.back}`);
      else fail(shown.join, "a visitor gets the Join bar");
      if (locale === "it-IT") fail(member ? shown.back === "Torna al Mix" : true, `Italian words: ${shown.back}`);
      fail(errors.length === 0, `page errors: ${errors.join(" | ")}`);
      if (process.env.DANZSTAK_SCREENSHOTS && width === 390) { const out = path.resolve("docs/screenshots/news-view"); fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, "news-390.png"), fullPage: true }); }
      // Taken off Mix: one line.
      await page.goto(`${baseUrl}/news.html?a=${artist}&n=gonenews01`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => !document.getElementById("nvStatus").hidden && !/…/.test(document.getElementById("nvStatus").textContent));
      const gone = await page.locator("#nvStatus").textContent();
      fail(/isn't public|non è pubblica/.test(gone) && await page.locator("#nvFrame").isHidden(), `a newsletter taken off Mix shows one line: ${gone}`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("Newsletter page: ok (320-1280px, en + it: shown in full, links open in a new tab, no unsubscribe link, Back to Mix or the Join bar, taken off Mix shows one line).");
})().catch(error => { console.error(error); process.exitCode = 1; });
