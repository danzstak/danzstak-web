"use strict";
// The Signal by DanzStak (spec 53, Part 4): the front page (signal.html) and the article page the server draws.
// At 320/360/390/430 (touch) and 1280, English and Italian:
// - the stories list, newest first, the lead story big, nothing sideways; a genre chip (centre tap) filters;
// - articles and the public newsletters share one river, with a Newsletters tab;
// - signed out: "Artists: join DanzStak to publish"; signed in without an EPK: the line to publish the EPK first;
// - signed in with an EPK: Publish your news → write → Preview (every word shown) → Publish sends exactly what was typed
//   and opens the story; a short headline is refused on the page; Your stories lists them with Take down (two taps);
// - every button and chip is 44px and its centre reaches it; the article page reads at every width.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg" };
const output = path.resolve("docs/screenshots/signal");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

const stories = [
  { id: "0000000b2-aaaaaaaa", url: "https://danzstak.com/signal/0000000b2-aaaaaaaa", act: "Eroticon", headline: "Eroticon drops Latch-On on Sleeping Dragon Records", city: "San Francisco", kind: "release", language: "en", genres: ["Techno", "Industrial"], createdAt: "2026-12-09T10:00:00Z", photo: "https://api.danzstak.com/share/signal/0000000b2-aaaaaaaa/photo?v=1", logo: "https://api.danzstak.com/share/signal/0000000b2-aaaaaaaa/logo?v=1", summary: "San Francisco techno act Eroticon releases the Latch-On EP on 14 January, cut in Berlin." },
  { id: "0000000b1-bbbbbbbb", url: "https://danzstak.com/signal/0000000b1-bbbbbbbb", act: "Le Gatte Nere", headline: "Le Gatte Nere in tour in Italia a gennaio", city: "Bologna", kind: "tour", language: "it", genres: ["Punk"], createdAt: "2026-12-08T10:00:00Z", photo: "", logo: "", summary: "Dieci date tra Bologna, Milano e Roma." },
  { id: "0000000b0-cccccccc", url: "https://danzstak.com/signal/0000000b0-cccccccc", act: "Night Drive", headline: "Night Drive share a live video from Paris", city: "Paris", kind: "video", language: "en", genres: ["Techno"], createdAt: "2026-12-07T10:00:00Z", photo: "https://api.danzstak.com/share/signal/0000000b0-cccccccc/photo?v=1", logo: "", summary: "Filmed at a warehouse show." }
];
const photoData = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#c8102e"/></svg>');
const newsletters = [{ act: "Eroticon", subject: "January dates are in", preheader: "Berlin, Paris, Bologna", picture: "", url: "https://danzstak.com/news.html?a=x&n=y", createdAt: "2026-12-08T00:00:00Z" }];

// The music press, until members publish enough (owner 10 Dec 2026): a link out with the site's own picture or video still.
const wire = [
  { kind: "wire", headline: "Metal band announces a winter tour", url: "https://press.test/metal-tour", source: "Loudwire", site: "loudwire", genres: ["Metal"], photo: `${base}/press-photo.png`, video: false, createdAt: "2026-12-10T08:00:00Z" },
  { kind: "wire", headline: "Watch a new techno video from Berlin", url: "https://press.test/techno-video", source: "Mixmag", site: "mixmag", genres: ["Electronic"], photo: `${base}/press-still.png`, video: true, createdAt: "2026-12-10T09:00:00Z" }
];

async function open(browser, width, locale, who) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 760 : 900 }, locale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [], posted = [];
  page.on("pageerror", error => errors.push(error.message));
  const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
  let mine = who === "writer" ? [{ id: "0000000a0-dddddddd", url: "https://danzstak.com/signal/0000000a0-dddddddd", headline: "Eroticon signs to Sleeping Dragon", language: "en", createdAt: "2026-12-01T10:00:00Z", genres: [], kind: "signing", act: "Eroticon" }] : [];
  await page.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname === "api.danzstak.com") {
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET,POST,DELETE", "access-control-allow-headers": "content-type" } });
      if (url.pathname === "/signal/stories" && request.method() === "GET") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ stories, newsletters, wire }) });
      if (url.pathname === "/signal/mine") {
        if (who === "out") return route.fulfill({ status: 401, headers: cors, body: JSON.stringify({ error: "Sign in first." }) });
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ stories: mine, act: who === "writer" ? "Eroticon" : "", photo: who === "writer" ? photoData : "", hasEpk: who === "writer", perDay: 3 }) });
      }
      if (url.pathname === "/signal/stories" && request.method() === "POST") {
        posted.push(JSON.parse(request.postData()));
        return route.fulfill({ status: 201, headers: cors, body: JSON.stringify({ story: { id: "0000000c0-eeeeeeee", url: `${base}/published-story` } }) });
      }
      if (url.pathname.startsWith("/signal/stories/") && request.method() === "DELETE") { mine = []; return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ removed: url.pathname.split("/").pop() }) }); }
      if (url.pathname.startsWith("/share/signal/")) return route.fulfill({ status: 200, contentType: "image/png", body: pixel });
      return route.abort();
    }
    if (url.origin === base && url.pathname.startsWith("/press-")) return route.fulfill({ status: 200, contentType: "image/png", body: pixel });
    if (url.origin === base && url.pathname === "/published-story") return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>story</title><p>story</p>" });
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/signal.html`, { waitUntil: "networkidle" });
  return { context, page, errors, posted };
}

async function tapCentre(page, locator, width, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, `${what} is at least 44px tall (${box?.height})`);
  assert.ok(box.x >= 0 && box.x + box.width <= width + 0.5, `${what} is inside the screen`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const handle = await locator.elementHandle();
  assert.ok(await page.evaluate(([px, py, node]) => { const hit = document.elementFromPoint(px, py); return hit === node || node.contains(hit); }, [x, y, handle]), `${what}: its centre reaches it`);
  if (width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const locale of ["en-GB", "it-IT"]) {
      const italian = locale.startsWith("it"), where = `${width}px ${locale}`;
      // Signed out.
      {
        const { context, page, errors } = await open(browser, width, locale, "out");
        await page.waitForSelector("#signalList .signal-card");
        assert.equal(await sideways(page), false, `${where}: nothing sideways`);
        const river = [...stories.map(story => ({ headline: story.headline, at: story.createdAt })), ...newsletters.map(item => ({ headline: item.subject, at: item.createdAt }))].sort((a, b) => b.at.localeCompare(a.at)).map(item => item.headline);
        const pressRiver = [...wire].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(item => item.headline);
        assert.deepEqual(await page.locator("#signalList .signal-card__headline").allTextContents(), [...river, ...pressRiver], `${where}: members' articles and newsletters first, newest first, then the music press`);
        // The music press: opens on the site that wrote it, its own picture, a play mark on a video, the site's name.
        const pressCards = page.locator("#signalList .signal-card--press");
        assert.equal(await pressCards.count(), 2, `${where}: two press stories`);
        for (let i = 0; i < 2; i++) {
          const link = pressCards.nth(i).locator(".signal-card__link");
          assert.equal(await link.getAttribute("target"), "_blank", `${where}: a press story opens in a new tab`);
          assert.match(await link.getAttribute("rel"), /noopener/, `${where}: noopener`);
          assert.match(await link.getAttribute("href"), /^https:\/\/press\.test\//, `${where}: links to the site`);
        }
        const video = pressCards.filter({ hasText: "techno video" });
        assert.equal(await video.locator(".signal-card__play").isVisible(), true, `${where}: the video's play mark`);
        assert.match(await video.locator(".signal-kicker").textContent(), /^Mixmag · Video/, `${where}: site and kind`);
        // The picture loads lazily: bring it on screen, then wait for it (CI is slower than a phone).
        const pressPhoto = pressCards.first().locator(".signal-card__photo");
        await pressPhoto.scrollIntoViewIfNeeded();
        await pressPhoto.evaluate(img => img.complete && img.naturalWidth > 0 ? true : new Promise((resolve, reject) => { img.addEventListener("load", () => resolve(true), { once: true }); img.addEventListener("error", () => reject(new Error("press picture failed")), { once: true }); setTimeout(() => reject(new Error("press picture never loaded")), 8000); }));
        assert.ok(await pressPhoto.evaluate(img => img.complete && img.naturalWidth > 0), `${where}: the press picture shows`);
        const pressTab = page.locator(".signal-tab", { hasText: italian ? "Stampa musicale" : "Music press" });
        await tapCentre(page, pressTab, width, `${where}: Music press tab`);
        assert.deepEqual(await page.locator("#signalList .signal-card__headline").allTextContents(), pressRiver, `${where}: the Music press tab`);
        await tapCentre(page, page.locator(".signal-tab").first(), width, `${where}: All news tab after press`);
        assert.equal(await page.locator("#signalList .signal-card--lead").count(), 1, `${where}: one lead story`);
        assert.equal(await page.locator("#signalNews").count(), 0, `${where}: no separate newsletter box`);
        const newsTab = page.locator(".signal-tab", { hasText: italian ? "Newsletter" : "Newsletters" });
        await tapCentre(page, newsTab, width, `${where}: Newsletters tab`);
        assert.deepEqual(await page.locator("#signalList .signal-card__headline").allTextContents(), newsletters.map(item => item.subject), `${where}: the Newsletters tab`);
        await tapCentre(page, page.locator(".signal-tab").first(), width, `${where}: All news tab`);
        assert.equal(await page.locator("#signalJoin").isVisible(), true, `${where}: signed out sees the join link`);
        assert.equal(await page.locator("#signalWriteOpen").isVisible(), false);
        assert.equal(await page.locator("#signalLatest").textContent(), italian ? "Ultime" : "Latest", `${where}: translated`);
        const punk = page.locator(".signal-chip", { hasText: "Punk" });
        await tapCentre(page, punk, width, `${where}: Punk chip`);
        assert.deepEqual(await page.locator("#signalList .signal-card__headline").allTextContents(), [stories[1].headline], `${where}: the genre filter`);
        await tapCentre(page, punk, width, `${where}: Punk chip again`);
        assert.equal(await page.locator("#signalList .signal-card").count(), stories.length + newsletters.length + wire.length, `${where}: a second tap shows all`);
        // RSS (owner 9 Dec: "When I hit the RSS" it opened raw code): a tap stays on the page and says what to do.
        const before = page.url();
        await tapCentre(page, page.locator(".signal-rss"), width, `${where}: RSS feed`);
        assert.equal(page.url(), before, `${where}: RSS tap stays on the page`);
        const rssNote = page.locator("#signalRssNote");
        await rssNote.waitFor({ state: "visible" });
        assert.match(await rssNote.textContent(), italian ? /app di notizie/ : /news reader app/, `${where}: RSS explained in the visitor's language`);
        assert.equal(await sideways(page), false, `${where}: the RSS note fits`);
        if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `signal-${width}-${locale.slice(0, 2)}.png`), fullPage: true });
        assert.deepEqual(errors, [], `${where}: no page errors: ${errors.join(" / ")}`);
        await context.close();
      }
      // Writer.
      if (width !== 1280 || !italian) {
        const { context, page, errors, posted } = await open(browser, width, locale, "writer");
        await page.waitForSelector("#signalMine:not([hidden]) .signal-mine__row");
        await tapCentre(page, page.locator("#signalWriteOpen"), width, `${where}: Publish your news`);
        await page.locator("#signalHeadline").fill("Short");
        await page.locator("#signalBody").fill("Eroticon releases the Latch-On EP on 14 January on Sleeping Dragon Records.");
        await tapCentre(page, page.locator("#signalPreviewButton"), width, `${where}: Preview`);
        assert.equal(await page.locator("#signalError").isVisible(), true, `${where}: a short headline is refused on the page`);
        await tapCentre(page, page.locator(".signal-kind", { hasText: italian ? "Tour e concerti" : "Tour and shows" }), width, `${where}: Tour pill`);
        await page.locator("#signalHeadline").fill("Eroticon announces a January tour");
        await page.locator("#signalLink").fill("https://eroticon.bandcamp.com");
        await tapCentre(page, page.locator("#signalPreviewButton"), width, `${where}: Preview`);
        assert.equal(await page.locator("#signalPreview").isVisible(), true, `${where}: the preview shows`);
        assert.match(await page.locator("#signalPreviewCard").textContent(), /Eroticon announces a January tour[\s\S]*Latch-On EP/, `${where}: every word in the preview`);
        assert.equal(await page.locator("#signalPreviewCard .signal-zine__mast").isVisible(), true, `${where}: the preview is a page of the zine`);
        assert.equal(await page.locator("#signalPreviewCard .signal-headline").count(), 1, `${where}: the article's own headline`);
        assert.equal(await page.locator("#signalPreviewCard .signal-photo img").isVisible(), true, `${where}: the EPK photo in the preview`);
        assert.equal(await page.locator("#signalPreviewCard .signal-body p").first().evaluate(node => getComputedStyle(node, "::first-letter").float), "left", `${where}: the drop cap`);
        assert.equal(await sideways(page), false, `${where}: preview, nothing sideways`);
        if (width === 390) await page.screenshot({ path: path.join(output, `signal-preview-${locale.slice(0, 2)}.png`), fullPage: true });
        await Promise.all([page.waitForURL(`${base}/published-story`), tapCentre(page, page.locator("#signalPublish"), width, `${where}: Publish`)]);
        assert.equal(posted.length, 1);
        assert.deepEqual(posted[0], { kind: "tour", headline: "Eroticon announces a January tour", city: "", body: "Eroticon releases the Latch-On EP on 14 January on Sleeping Dragon Records.", link: "https://eroticon.bandcamp.com", language: italian ? "it" : "en" }, `${where}: exactly what was typed`);
        assert.deepEqual(errors, [], `${where}: no page errors (writer)`);
        await context.close();
      }
    }
    // Take down (two taps) and the no-EPK line.
    {
      const { context, page, errors } = await open(browser, 390, "en-GB", "writer");
      const button = page.locator(".signal-mine__row .signal-button");
      await tapCentre(page, button, 390, "Take down");
      assert.equal(await button.textContent(), "Tap again to take it down");
      await tapCentre(page, button, 390, "Take down again");
      await page.waitForFunction(() => !document.querySelector(".signal-mine__row"));
      assert.equal(await page.locator("#signalStatus").textContent(), "Story taken off The Signal.");
      assert.deepEqual(errors, []);
      await context.close();
    }
    {
      const { context, page, errors } = await open(browser, 360, "it-IT", "noname");
      await page.waitForSelector("#signalWrite:not([hidden])");
      assert.match(await page.locator("#signalWriteNote").textContent(), /scegli il tuo nome/);
      assert.equal(await page.locator("#signalForm").isHidden(), true);
      assert.equal(await page.locator("#signalWriteNote a").getAttribute("href"), "/profile.html");
      assert.deepEqual(errors, []);
      await context.close();
    }
    // The article page the server draws.
    const S = await import("../infrastructure/auth-api/signal.mjs");
    const item = { id: { S: "0000000b2-aaaaaaaa" }, act: { S: "Eroticon" }, headline: { S: "Eroticon drops Latch-On on Sleeping Dragon Records, cut at Dubplates & Mastering in Berlin" }, body: { S: "San Francisco techno act Eroticon releases the Latch-On EP on 14 January.\n\nThe record was cut at Dubplates & Mastering in Berlin and pressed on 180 g vinyl." }, city: { S: "San Francisco" }, kind: { S: "release" }, language: { S: "en" }, link: { S: "https://eroticon.bandcamp.com/album/latch-on" }, epkId: { S: "eroticon-sf" }, genres: { S: "[\"Techno\"]" }, photoKey: { S: "epk/x/photo.jpg" }, logoKey: { S: "epk/x/logo.png" }, createdAt: { S: "2026-12-09T10:00:00Z" }, updatedAt: { S: "2026-12-09T10:00:00Z" } };
    const html = S.articlePage(S.publicStory(item)).body.replaceAll("https://danzstak.com/assets/", `${base}/assets/`);
    for (const width of [320, 360, 390, 430, 1280]) {
      const touch = width < 900;
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      const page = await context.newPage();
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.pathname === "/signal/article") return route.fulfill({ status: 200, contentType: "text/html", body: html });
        if (url.hostname === "api.danzstak.com") return route.fulfill({ status: 200, contentType: "image/png", body: pixel });
        if (url.origin === base) { const local = path.join(process.cwd(), url.pathname); return fs.existsSync(local) ? route.fulfill({ status: 200, contentType: types[path.extname(local)] || "text/plain", body: fs.readFileSync(local) }) : route.fulfill({ status: 404, body: "" }); }
        return route.abort();
      });
      await page.goto(`${base}/signal/article`, { waitUntil: "networkidle" });
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(255, 255, 255)", `${width}px: the magazine stylesheet loads`);
      assert.equal(await sideways(page), false, `${width}px: the article, nothing sideways`);
      for (const link of await page.locator(".signal-links a, .signal-foot a").all()) assert.ok((await link.boundingBox()).height >= 44, `${width}px: links are 44px`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `signal-article-${width}.png`), fullPage: true });
      await context.close();
    }
    console.log("The Signal page checks passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
