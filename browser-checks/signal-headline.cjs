"use strict";
// A Signal article's headline never fills the phone (owner 30 Dec 2026: "When the title takes up more than a 3rd of the
// page something is wrong"). The article page drawn by the server, with the site's own CSS and fonts, at 320/360/390/430:
// a short, a long and the longest allowed headline each stay under a third of the screen's height, nothing is wider
// than the screen, and no word is broken in the middle.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");

const types = { ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const output = path.resolve("docs/screenshots/signal");

const headlines = [
  "Eroticon announces Seven Judges, out in February",
  "DanzStak Launches in San Francisco as the All-in-One Toolkit to Get Independent Artists on Stage and in the Press",
  "The Rooms We Lose as 2026 Ends: Bottom of the Hill, Music Hall of Williamsburg and The White Hotel close their doors"
].map(h => h.slice(0, 120));

(async () => {
  const { articlePage } = await import(pathToFileURL(path.resolve("infrastructure/auth-api/signal.mjs")).href);
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430]) {
      for (const [index, headline] of headlines.entries()) {
        const story = { id: "0mxgry8dz-e964574b", url: "https://danzstak.com/signal/0mxgry8dz-e964574b", act: "DanzStak", byline: "danzstak", kind: "news", language: "en", city: "San Francisco", issue: 1, genres: [], headline, deck: "Independent musicians, DJs, and bands now have one career toolkit in DanzStak, launched on December 24.", body: "DanzStak is open.\n\nIt is built for bands.", createdAt: "2026-12-30T18:00:00Z", photo: "", logo: "", link: "", picture: "" };
        const page = articlePage(story, { more: [] });
        const html = typeof page === "string" ? page : page.body;
        const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
        const tab = await context.newPage();
        await tab.route("**/*", route => {
          const url = new URL(route.request().url());
          if (url.pathname === "/signal-check") return route.fulfill({ contentType: "text/html", body: html });
          const file = path.join(process.cwd(), decodeURIComponent(url.pathname));
          if (url.hostname.endsWith("danzstak.com") && file.startsWith(process.cwd()) && fs.existsSync(file) && fs.statSync(file).isFile()) {
            return route.fulfill({ contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
          }
          return route.fulfill({ status: 204, body: "" });
        });
        await tab.goto("https://danzstak.com/signal-check");
        await tab.evaluate(() => document.fonts.ready);
        const box = await tab.evaluate(() => {
          const h = document.querySelector("h1.signal-headline");
          const r = h.getBoundingClientRect();
          return { height: r.height, wide: document.documentElement.scrollWidth, size: getComputedStyle(h).fontSize, broken: h.scrollWidth > h.clientWidth + 1 };
        });
        await tab.screenshot({ path: path.join(output, `headline-${width}-${index}.png`) });
        assert.ok(box.height <= 800 / 3, `${width}px, headline ${index}: ${Math.round(box.height)}px tall at ${box.size}, over a third of the screen`);
        assert.ok(box.wide <= width, `${width}px, headline ${index}: page ${box.wide}px wide`);
        assert.ok(!box.broken, `${width}px, headline ${index}: a word runs out of the headline`);
        await context.close();
      }
    }
    console.log("Signal headline: under a third of the screen at 320-430 for short, long and longest headlines.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
