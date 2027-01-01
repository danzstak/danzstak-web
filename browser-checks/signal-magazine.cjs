"use strict";
// The Signal as a monthly magazine (spec 58; replaces signal-page.cjs). At 320/360/390/430 (touch) and 1280, English
// and Italian:
// - nothing is wider than the screen; the cover keeps its 8.5:11 shape; the contents list the issue, cover first;
// - the section nav is sticky, every item is 44px, and centre taps switch sections (Tours narrows the News list);
// - every story row shows a picture, never a bare letter; the Watch band hides when no story has a video and plays
//   the provider's player only after a tap;
// - the platform spots show no prices (owner 16 Dec: "no prices in ads"), the gig list first;
//   the distribution box never shows an outlet count; Around the scene links out in a new tab;
// - text on the page reaches 4.5:1 contrast;
// - the writer still works: Publish your story → write → Preview (every word) → Publish sends exactly what was typed;
// - a story's own picture (owner 11 Dec): Add a picture on the form shows in the preview and is sent; Change picture on
//   Your stories uploads and puts it on that story;
//   Take down needs two taps; a member with no name is sent to Edit profile;
// - the article page has the logo circle and the drop cap; the back issue page draws its cover and contents.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const output = path.resolve("docs/screenshots/signal");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const BUCKET = "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com";
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const spots = JSON.parse(fs.readFileSync("assets/signal-spots.json", "utf8"));

const story = (id, extra) => ({ id, url: `https://danzstak.com/signal/${id}`, genres: [], language: "en", city: "San Francisco", byline: "", photo: "", logo: "", link: "", issue: 1, picture: `https://api.danzstak.com/share/signal/${id}/photo?v=1`, ...extra });
const letter = story("0mxgs0szb-31f097f6", { act: "The Signal", byline: "signal", kind: "news", headline: "This is The Signal: independent music news, from the people who make it", deck: "The Signal is DanzStak's own music news outlet, and it starts today.", summary: "The Signal is DanzStak's own music news outlet, and it starts today. It is built on a simple idea.", createdAt: "2026-12-09T23:45:52.823Z", photo: "https://api.danzstak.com/share/signal/0mxgs0szb-31f097f6/photo?v=1" });
const update = story("0mxgrzion-ae5577ed", { act: "DanzStak", byline: "danzstak", kind: "news", headline: "What's new on DanzStak: The Signal, newsletters for everyone, and Ask Sigmund", deck: "Here is what changed on DanzStak this week, and how to use it.", summary: "Here is what changed on DanzStak this week, and how to use it.", points: ["The Signal is open.", "Newsletters are for everyone now.", "Ask Sigmund."], createdAt: "2026-12-09T23:44:52.823Z" });
const release = story("0mxgry8dz-e964574b", { act: "Eroticon", kind: "release", genres: ["Techno", "Electro"], headline: "Eroticon announces Seven Judges, out in February", deck: "Eroticon has a new record coming.", summary: "Eroticon has a new record coming. Seven Judges lands in February.", createdAt: "2026-12-09T23:43:52.823Z", photo: "https://api.danzstak.com/share/signal/0mxgry8dz-e964574b/photo?v=1" });
const tour = story("0mxgr0000-aaaaaaaa", { act: "Le Gatte Nere", kind: "tour", language: "it", city: "Bologna", genres: ["Punk"], headline: "Le Gatte Nere in tour in Italia a gennaio", deck: "Dieci date tra Bologna, Milano e Roma.", summary: "Dieci date.", createdAt: "2026-12-08T10:00:00Z", link: "https://www.youtube.com/watch?v=abcdefghijk" });
// A full issue (owner 20 Dec: "more like SPIN"): ten stories, so the lead, Just in, three top stories and section blocks show.
const extra = [
  story("0mxgq1111-bbbbbbb1", { act: "Night Ferry", kind: "release", headline: "Night Ferry share Harbour Lights, a new single", deck: "The first taste of their spring record.", createdAt: "2026-12-07T10:00:00Z" }),
  story("0mxgq2222-bbbbbbb2", { act: "Velvet Static", kind: "release", headline: "Velvet Static press their debut on vinyl", deck: "Two colours, one pressing.", createdAt: "2026-12-06T10:00:00Z" }),
  story("0mxgq3333-bbbbbbb3", { act: "Club Mirage", kind: "news", headline: "Club Mirage opens its doors to live bands on Sundays", deck: "A new night for new acts.", createdAt: "2026-12-05T10:00:00Z" }),
  story("0mxgq4444-bbbbbbb4", { act: "Sleeping Dragon", kind: "signing", headline: "Sleeping Dragon signs two new acts", deck: "The label grows.", createdAt: "2026-12-04T10:00:00Z" }),
  story("0mxgq5555-bbbbbbb5", { act: "The Low Hums", kind: "tour", headline: "The Low Hums add West Coast dates", deck: "Six cities in March.", createdAt: "2026-12-03T10:00:00Z" }),
  story("0mxgq6666-bbbbbbb6", { act: "Kite Club", kind: "release", headline: "Kite Club return with a live album", deck: "Recorded in one night.", createdAt: "2026-12-02T10:00:00Z" })
];
const issueFor = (withVideo, full = false, number = 1) => {
  const list = [...(withVideo ? [letter, update, release, tour] : [letter, update, release, { ...tour, link: "" }]), ...(full ? extra : [])];
  return { issue: { number, month: number === 1 ? "2026-12" : `2027-${String(number - 1).padStart(2, "0")}`, open: true, closes: "2026-12-31" }, next: { number: 2, month: "2027-01", closes: "2026-12-31" }, cover: letter, editorId: letter.id, contents: list, stories: list, counts: {}, members: 2,
    scene: [{ outlet: "Mixmag", site: "https://mixmag.net", headline: "France grants electronic music heritage status", link: "https://mixmag.net/read/france", at: "2026-12-09T08:00:00Z", picture: "https://cdn.mixmag.test/france.jpg" }, { outlet: "Kerrang!", site: "https://www.kerrang.com", headline: "A row with no picture", link: "https://www.kerrang.com/x", at: "2026-12-08T08:00:00Z", picture: "" }, ...Array.from({ length: 10 }, (_, i) => ({ outlet: `Outlet ${i}`, site: `https://outlet${i}.test`, headline: `Around the scene headline number ${i} from a news outlet`, link: `https://outlet${i}.test/music/${i}`, at: "2026-12-07T08:00:00Z", picture: i % 2 ? "" : `https://cdn.outlet${i}.test/p.jpg` }))] };
};
const newsletters = [{ act: "Eroticon", subject: "January dates are in", preheader: "Berlin, Paris, Bologna", picture: "", url: "https://danzstak.com/news.html?a=x&n=y", createdAt: "2026-12-08T00:00:00Z" }];

// NEWS-VIDEOS: ten music news videos from four channels (the route answers newest first).
const newsVideos = Array.from({ length: 10 }, (_, i) => ({ id: `newsvid${String(i).padStart(4, "0")}`, title: `Music news video ${i + 1}`, channelId: `UC${String(i % 4).repeat(22)}`, channel: ["Gear Desk", "Scene Wire", "Money Talk", "Studio Hour"][i % 4], kind: ["gear", "news", "business", "making"][i % 4], region: "", tags: [], at: `2026-12-${String(10 - (i % 9)).padStart(2, "0")}T10:00:00Z` }));

async function open(browser, width, locale, who, { video = true, news = true, past = false, full = false, number = 1, query = "" } = {}) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 760 : 900 }, locale, hasTouch: touch, isMobile: touch, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  const errors = [], posted = [], providers = [], joined = [], changed = [], uploads = [];
  page.on("pageerror", error => errors.push(error.message));
  const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
  let mine = who === "writer" ? [{ id: "0000000a0-dddddddd", url: "https://danzstak.com/signal/0000000a0-dddddddd", headline: "Eroticon signs to Sleeping Dragon", language: "en", createdAt: "2026-12-01T10:00:00Z", genres: [], kind: "signing", act: "Eroticon" }] : [];
  await page.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname === "i.ytimg.com") return route.fulfill({ status: 200, contentType: "image/png", body: fs.readFileSync("assets/signal/the-signal-mark.png") });
    if (url.hostname === "cdn.mixmag.test") return route.fulfill({ status: 200, contentType: "image/png", body: fs.readFileSync("assets/signal/the-signal-mark.png") });
    if (/youtube-nocookie\.com|www\.youtube\.com|player\.vimeo\.com/.test(url.hostname)) { providers.push(url.href); return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>player</title>" }); }
    if (url.hostname === "api.danzstak.com") {
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET,POST,DELETE", "access-control-allow-headers": "content-type" } });
      if (url.pathname === "/signal/issue/current") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(issueFor(video, full, number)) });
      if (url.pathname === "/signal/videos") return news ? route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ videos: newsVideos }) }) : route.abort();
      if (url.pathname === "/signal/issues") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ issues: [...(past ? [{ number: 0, month: "2026-11", open: false, url: "https://danzstak.com/signal/issue/0", stories: 2, cover: { headline: "November", picture: "" }, drawnCover: "" }] : []), { number: 1, month: "2026-12", open: true, url: "https://danzstak.com/signal/issue/1", stories: 4, cover: { headline: letter.headline, picture: letter.picture }, drawnCover: "" }] }) });
      if (url.pathname === "/signal/stories" && request.method() === "GET") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ stories: [], newsletters }) });
      if (url.pathname === "/signup/status") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ open: true, cap: 250, left: 218 }) });
      if (url.pathname === "/fans/join") { joined.push(JSON.parse(request.postData())); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ joined: true }) }); }
      if (url.pathname === "/signal/mine") {
        if (who === "out") return route.fulfill({ status: 401, headers: cors, body: JSON.stringify({ error: "Sign in first." }) });
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ stories: mine, act: who === "writer" ? "Eroticon" : "", photo: who === "writer" ? `${base}/assets/signal/the-signal-mark.png` : "", hasEpk: who === "writer", perDay: 3, editor: false }) });
      }
      if (url.pathname === "/signal/stories" && request.method() === "POST") {
        posted.push(JSON.parse(request.postData()));
        return route.fulfill({ status: 201, headers: cors, body: JSON.stringify({ story: { id: "0000000c0-eeeeeeee", url: `${base}/published-story` } }) });
      }
      // A story's own picture: the upload ticket (the same one newsletters use), then the change on a published story.
      if (url.pathname === "/stories" && request.method() === "POST") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ uploadUrl: `${BUCKET}/upload-${uploads.length}`, mediaKey: `epk/aaa/0f8fad5b-d9cb-469f-a165-70867728950${uploads.length}.jpg` }) });
      if (url.pathname.startsWith("/signal/stories/") && request.method() === "POST") { changed.push({ id: url.pathname.split("/").pop(), ...JSON.parse(request.postData()) }); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ story: { id: url.pathname.split("/").pop(), picture: "https://api.danzstak.com/share/signal/x/photo?v=2" } }) }); }
      if (url.pathname.startsWith("/signal/stories/") && request.method() === "DELETE") { mine = []; return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ removed: url.pathname.split("/").pop() }) }); }
      if (url.pathname.startsWith("/share/signal/0mxgs0szb")) return route.fulfill({ status: 200, contentType: "image/png", body: fs.readFileSync("assets/signal/the-signal-mark.png") });
      if (url.pathname.startsWith("/share/signal/0mxgrzion")) return route.fulfill({ status: 200, contentType: "image/png", body: fs.readFileSync("assets/danzstak-d-icon.png") });
      if (url.pathname.startsWith("/share/signal/")) return route.fulfill({ status: 200, contentType: "image/jpeg", body: fs.readFileSync("assets/signal/the-signal-issue-01-poster.jpg") });
      return route.abort();
    }
    if (url.origin === BUCKET && request.method() === "PUT") { uploads.push(url.pathname); return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, body: "" }); }
    if (url.origin === BUCKET && request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "PUT", "access-control-allow-headers": "content-type" } });
    if (url.origin === base && url.pathname === "/published-story") return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>story</title><p>story</p>" });
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/signal.html${query}`, { waitUntil: "networkidle" });
  return { context, page, errors, posted, providers, joined, changed, uploads };
}

async function tapCentre(page, locator, width, what) {
  await locator.scrollIntoViewIfNeeded();
  // Wait until the target stops moving (late sections, fonts, a sticky bar) so the tap lands where it was measured.
  let box = await locator.boundingBox();
  for (let tries = 0; tries < 20; tries += 1) {
    await page.waitForTimeout(100);
    const again = await locator.boundingBox();
    if (box && again && Math.abs(again.x - box.x) < 0.5 && Math.abs(again.y - box.y) < 0.5) break;
    box = again;
  }
  assert.ok(box && box.height >= 44, `${what} is at least 44px tall (${box?.height})`);
  assert.ok(box.x >= -0.5 && box.x + box.width <= width + 0.5, `${what} is inside the screen`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const handle = await locator.elementHandle();
  assert.ok(await page.evaluate(([px, py, node]) => { const hit = document.elementFromPoint(px, py); return hit === node || node.contains(hit); }, [x, y, handle]), `${what}: its centre reaches it`);
  if (width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
// Every visible text element outside the cover (which sits on a photo) reaches 4.5:1 against the background behind it.
const contrastFailures = page => page.evaluate(() => {
  const rgb = value => { const m = value.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(",").map(Number); return { r, g, b, a }; };
  const lum = ({ r, g, b }) => { const c = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const background = node => { for (let at = node; at; at = at.parentElement) { const bg = rgb(getComputedStyle(at).backgroundColor); if (bg && bg.a > 0.5) return bg; } return { r: 255, g: 255, b: 255 }; };
  const out = [];
  for (const node of document.querySelectorAll("body *")) {
    if (node.closest(".sg-mag, .sg-vid, .sg-iss__c, svg, [hidden]") || !node.childNodes.length) continue;
    const own = [...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim());
    if (!own) continue;
    const box = node.getBoundingClientRect(); if (!box.width || !box.height) continue;
    const style = getComputedStyle(node); if (style.visibility === "hidden" || Number(style.opacity) < 0.5) continue;
    const fg = rgb(style.color), bg = background(node);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 4.5) out.push(`${node.className || node.tagName} "${node.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)}`);
  }
  return out;
});

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    // The magazine layout with a full issue: lead, Just in (the newest five, numbered), three top stories, then a block
    // for each section with a big story and a list. Every story shows once; See all opens that section.
    for (const width of [320, 360, 390, 430, 1280]) for (const locale of ["en-GB", "it-IT"]) {
      const italian = locale.startsWith("it"), where = `${width}px ${locale} full issue`;
      const { context, page, errors } = await open(browser, width, locale, "out", { full: true });
      await page.waitForSelector("#signalList.sg-river--mag .sg-block");
      assert.equal(await sideways(page), false, `${where}: nothing sideways`);
      assert.equal(await page.locator("#signalList .sg-row").count(), 10, `${where}: every story once`);
      assert.equal(await page.locator("#signalList > .sg-row--lead").count(), 1, `${where}: one lead`);
      assert.equal(await page.locator("#signalList > .sg-row:first-child").getAttribute("class"), "sg-row sg-row--lead", `${where}: the lead comes first`);
      assert.equal(await page.locator("#signalList .sg-topgrid > .sg-row").count(), 3, `${where}: three top stories`);
      assert.equal(await page.locator("#sgJustInTitle").textContent(), italian ? "Appena arrivate" : "Just in");
      assert.deepEqual(await page.locator(".sg-justin__n").allTextContents(), ["01", "02", "03", "04", "05"], `${where}: Just in is numbered`);
      assert.equal(await page.locator(".sg-justin__t").first().textContent(), letter.headline, `${where}: Just in starts with the newest`);
      const blocks = await page.locator(".sg-block__h").allTextContents();
      assert.deepEqual(blocks, italian ? ["Nuova musica", "Notizie", "Contratto", "Tour"] : ["New Music", "News", "Signing", "Tours"], `${where}: a block for each section with stories, in order`);
      assert.equal(await page.locator(".sg-block .sg-row--big").count(), 4, `${where}: one big story a block`);
      for (const link of await page.locator(".sg-justin__link").all()) { const box = await link.boundingBox(); assert.ok(box.height >= 44, `${where}: a Just in line is 44px tall`); }
      if (width >= 1000) {
        const [lead, side, top] = await Promise.all(["#signalList > .sg-row--lead", ".sg-justin", ".sg-topgrid"].map(selector => page.locator(selector).boundingBox()));
        assert.ok(side.x > lead.x + lead.width && Math.abs(side.y - lead.y) < 40, `${where}: Just in sits beside the lead`);
        assert.ok(top.y > lead.y + lead.height - 1 && top.x + top.width <= side.x, `${where}: the top stories sit under the lead`);
      } else {
        const [lead, side] = await Promise.all(["#signalList > .sg-row--lead", ".sg-justin"].map(selector => page.locator(selector).boundingBox()));
        assert.ok(side.y >= lead.y + lead.height - 1, `${where}: Just in sits under the lead on a smaller screen`);
      }
      if ((width === 390 || width === 1280) && !italian) await page.screenshot({ path: path.join(output, `signal-magazine-full-${width}.png`), fullPage: true });
      await tapCentre(page, page.locator(".sg-block--tour .sg-block__all"), width, `${where}: See all under Tours`);
      await page.waitForFunction(() => !document.getElementById("signalList").classList.contains("sg-river--mag"));
      assert.deepEqual(await page.locator("#signalList .sg-row__h").allTextContents(), [tour.headline, extra[4].headline], `${where}: See all opens Tours`);
      assert.equal(await page.locator(".sg-nav__item.on").getAttribute("data-go"), "tour", `${where}: the nav follows`);
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
    for (const width of [320, 360, 390, 430, 1280]) for (const locale of ["en-GB", "it-IT"]) {
      const italian = locale.startsWith("it"), where = `${width}px ${locale}`;
      // A visitor (signed out).
      {
        const { context, page, errors, providers } = await open(browser, width, locale, "out");
        await page.waitForSelector("#signalList .sg-row");
        await page.waitForSelector("#sgSpots2 .sg-spot");
        assert.equal(await sideways(page), false, `${where}: nothing sideways`);
        const mag = await page.locator("#sgMag").boundingBox();
        assert.ok(Math.abs(mag.width / mag.height - 8.5 / 11) < 0.01, `${where}: the cover keeps 8.5:11 (${(mag.width / mag.height).toFixed(3)})`);
        if (width >= 900) assert.ok(mag.width <= 520.5, `${where}: the cover is at most 520px wide`);
        assert.equal(await page.locator("#sgMagHeadline").textContent(), "This is The Signal", `${where}: the cover line is the headline before its colon`);
        assert.equal(await page.locator("#sgMagSide .sg-mag__line").count(), 2, `${where}: two cover lines, never the cover story again`);
        // Owner 20 Dec ("The lay out is whacked", a 360px phone): with the real long cover line and deck, the cover lines,
        // the cover story and the issue line never overlap and nothing runs off the cover.
        const crowded = await page.evaluate(() => {
          const h = document.getElementById("sgMagHeadline"), d = document.getElementById("sgMagDeck");
          const was = [h.textContent, h.className, d.textContent];
          h.textContent = "DanzStak launches The Signal, a music news outlet and press wire"; h.classList.add("sg-mag__h--long");
          d.textContent = "DanzStak has launched The Signal, a music news section where the people behind the music publish the news themselves.";
          const box = node => node.getBoundingClientRect();
          const mag = box(document.getElementById("sgMag")), side = document.getElementById("sgMagSide"), cl = box(document.querySelector(".sg-mag__cl"));
          const mi = [...document.querySelectorAll(".sg-mag__mi > span")].map(box), mt = box(document.querySelector(".sg-mag__mt"));
          const shown = getComputedStyle(side).display !== "none", s = box(side);
          const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const out = r => r.left < mag.left - 1 || r.right > mag.right + 1 || r.top < mag.top - 1 || r.bottom > mag.bottom + 1;
          const found = {
            sideOverStory: shown && hit(s, cl), sideOffCover: shown && out(s), storyOffCover: out(cl), issueLineOff: mi.some(out),
            storyOverIssueLine: mi.some(r => hit(r, cl)), storyOverMasthead: hit(mt, cl), sideOverIssueLine: shown && mi.some(r => hit(r, s))
          };
          h.textContent = was[0]; h.className = was[1]; d.textContent = was[2];
          return Object.entries(found).filter(([, bad]) => bad).map(([name]) => name);
        });
        assert.deepEqual(crowded, [], `${where}: the cover is laid out cleanly with a long cover line: ${crowded.join(", ")}`);
        assert.equal(await page.locator("#sgToc li").count(), 4, `${where}: the contents list the issue`);
        assert.equal(await page.locator("#sgToc .sg-toc__h").first().textContent(), letter.headline, `${where}: the cover first`);
        assert.equal(await page.locator("#sgToc .sg-toc__n").first().textContent(), "01");
        assert.equal(await page.locator("html").getAttribute("lang"), italian ? "it" : "en");
        assert.equal(await page.locator(".sg-nav__item").first().textContent(), italian ? "Questo numero" : "This issue", `${where}: the nav in the visitor's language`);
        // Every story row has a picture, never a letter.
        const rows = page.locator("#signalList .sg-row");
        assert.equal(await rows.count(), 4);
        assert.equal(await page.locator("#signalList .sg-row img.sg-row__pic").count(), 4, `${where}: a picture on every story`);
        // Spots: the knowledge base's prices; the gig list first.
        assert.equal(await page.locator(".sg-spot").count(), 8, `${where}: eight platform spots for a visitor`);
        // No prices in ads (owner 16 Dec): no amount on any spot or in the distribution box.
        assert.doesNotMatch((await page.locator(".sg-spot").allTextContents()).join(" "), /[$€£]\s?\d|\d\s?[$€£]|\d+(?:[.,]\d+)?\s?%/, `${where}: no price on any spot`);
        assert.equal(await page.locator(".sg-spot__price").count(), 0, `${where}: no price line`); assert.equal(await page.locator(".sg-spot__logo[alt=DanzStak]").count(), 8, `${where}: the logo on every ad`);
        assert.match(await page.locator(".sg-spot__name").first().textContent(), italian ? /^Chi cerca band e DJ adesso\?$/ : /^Who wants bands and DJs now\?$/, `${where}: the gig list first`);
        assert.doesNotMatch(await page.locator("#sgDist").textContent(), /[$€£]\s?\d/, `${where}: no price in the distribution box`);
        assert.doesNotMatch(await page.locator("#sgDist").textContent(), /\d+\+/, `${where}: never a made-up outlet count`);
        // Owner 11 Dec: the distribution box sits near the bottom, right above Contact, then the footer.
        const order = await page.evaluate(() => {
          const dist = document.getElementById("distribution"), contact = document.getElementById("contact"), foot = document.querySelector(".sg-foot");
          let next = dist.nextElementSibling; while (next && next.hidden) next = next.nextElementSibling;
          const box = dist.getBoundingClientRect();
          return { next: next && next.id, beforeFoot: Boolean(dist.compareDocumentPosition(foot) & Node.DOCUMENT_POSITION_FOLLOWING), afterLetter: Boolean(document.getElementById("sgLede1").compareDocumentPosition(dist) & Node.DOCUMENT_POSITION_FOLLOWING), wide: box.width, inside: box.left >= 0 && box.right <= innerWidth + 0.5 };
        });
        assert.equal(order.next, "contact", `${where}: distribution sits right above Contact`);
        assert.ok(order.beforeFoot && order.afterLetter, `${where}: distribution is near the bottom, before the footer`);
        assert.ok(order.inside && order.wide > 0, `${where}: distribution box inside the screen`);
        // The update's own short list.
        assert.equal(await page.locator("#sgWeekList li").count(), 3, `${where}: This week on the platform`);
        // Around the scene.
        // Around the scene: photo cards (owner 11 Dec: "get the previews to the articles"); the whole card opens the outlet in a
        // new tab; the article's own picture, no referrer sent; a row with no picture gets a poster of the outlet's name.
        const cards = page.locator(".sg-scard");
        assert.equal(await cards.count(), 12, `${where}: one card per row`);
        // A full page of news (owner 1 Jan 2027: "fill it up to look like a real online zine"): from the tenth card, a small
        // picture beside the headline on a phone; no card ever wider than the page.
        assert.equal(await cards.nth(9).evaluate(node => node.classList.contains("sg-scard--small")), true, `${where}: the tenth card is a small one`);
        if (width < 560) { const small = await cards.nth(9).locator(".sg-scard__frame").boundingBox(); assert.ok(small.width <= 120, `${where}: small picture beside the headline`); }
        for (let n = 0; n < 12; n += 1) { const box = await cards.nth(n).boundingBox(); assert.ok(box.x >= -1 && box.x + box.width <= width + 1, `${where}: card ${n} stays on the page`); }
        assert.equal(await cards.first().getAttribute("target"), "_blank"); assert.equal(await cards.first().getAttribute("rel"), "noopener");
        assert.equal(await cards.first().getAttribute("href"), "https://mixmag.net/read/france");
        assert.equal(await cards.first().locator(".sg-scard__pic").getAttribute("src"), "https://cdn.mixmag.test/france.jpg", `${where}: the article's own picture`);
        assert.equal(await cards.first().locator(".sg-scard__pic").evaluate(img => img.referrerPolicy), "no-referrer");
        assert.equal(await cards.nth(1).locator(".sg-scard__pic").count(), 0, `${where}: no picture, no broken image`);
        assert.match(await cards.nth(1).locator(".sg-scard__poster").textContent(), /Kerrang!/, `${where}: the poster names the outlet`);
        const lead = await cards.first().boundingBox(), second = await cards.nth(1).boundingBox();
        assert.ok(lead.width >= second.width - 1, `${where}: the lead card is the largest`);
        // Watch: one video, nothing loaded before the tap; its picture is the video's own frame, never The Signal's card
        // (owner 11 Dec: "The videos should have the preview", "Not the signals placeholder").
        assert.equal(await page.locator("#sgVids .sg-vid__pic").first().getAttribute("src"), "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg", `${where}: the video's own frame`);
        assert.equal(await page.locator("#sgWatch").isVisible(), true, `${where}: Watch shows a story's video`);
        assert.equal(providers.length, 0, `${where}: nothing loads from the provider before the tap`);
        await tapCentre(page, page.locator(".sg-vid").first(), width, `${where}: the video tile`);
        await page.waitForSelector(".sg-vid__frame");
        assert.match(await page.locator(".sg-vid__frame").getAttribute("src"), /^https:\/\/www\.youtube\.com\/embed\/abcdefghijk\?autoplay=1&playsinline=1&rel=0$/);
        // Music news videos: 8 at first, mixed so two in a row never share a channel, More shows the rest; a centre tap plays
        // YouTube's own player with captions in the visitor's language. Nothing from YouTube's player loads before the tap.
        assert.equal(await page.locator("#sgNewsVidsTitle").isVisible(), true, `${where}: the music news heading shows`);
        assert.equal(await page.locator("#sgNewsVids .sg-vid--news").count(), 8, `${where}: eight news videos at first`);
        const channels = await page.locator("#sgNewsVids .sg-vid__meta").allTextContents();
        assert.ok(channels.every((text, i) => i === 0 || text.split(" · ")[0] !== channels[i - 1].split(" · ")[0]), `${where}: never the same channel twice in a row (${channels})`);
        assert.ok(!providers.some(href => href.includes("/embed/newsvid")), `${where}: no news video player before the tap`);
        const more = page.locator("#sgMoreVids");
        assert.ok((await more.boundingBox()).height >= 44, `${where}: More videos is 44px`);
        await tapCentre(page, more, width, `${where}: More videos`);
        await page.waitForFunction(() => document.querySelectorAll("#sgNewsVids .sg-vid--news").length === 10, null, { timeout: 5000 }).catch(() => {});
        const afterMore = await page.evaluate(() => { const b = document.getElementById("sgMoreVids"), r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { count: document.querySelectorAll("#sgNewsVids .sg-vid--news").length, hidden: b.hidden, top: Math.round(r.top), scrollY: Math.round(scrollY), hit: hit ? `${hit.tagName}#${hit.id}.${[...hit.classList].join(".")}` : null }; });
        assert.equal(afterMore.count, 10, `${where}: More shows the rest (${JSON.stringify(afterMore)})`);
        assert.equal(await more.isHidden(), true, `${where}: More hides when all are shown`);
        await tapCentre(page, page.locator("#sgNewsVids button.sg-vid--news").first(), width, `${where}: a news video`);
        await page.waitForSelector("#sgNewsVids .sg-vid__frame");
        assert.match(await page.locator("#sgNewsVids .sg-vid__frame").getAttribute("src"), new RegExp(`^https://www\\.youtube\\.com/embed/newsvid\\d{4}\\?.*cc_lang_pref=${italian ? "it" : "en"}`), `${where}: the news video plays with captions in the visitor's language`);
        assert.equal(await sideways(page), false, `${where}: nothing sideways with the news videos`);
        // Sharing (owner 11 Dec: "make it public and easy to share"): the share bar under the issue line, each link 44px and
        // opening that site's own share page with The Signal's address; a Share button on every story.
        const shareLinks = await page.locator("#sgShare a").evaluateAll(links => links.map(link => link.href));
        assert.ok(shareLinks.some(href => href.startsWith("https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fdanzstak.com%2Fsignal")), `${where}: Facebook share`);
        assert.ok(shareLinks.some(href => href.startsWith("https://x.com/intent/post?url=")) && shareLinks.some(href => href.startsWith("https://wa.me/?text=")) && shareLinks.some(href => href.startsWith("mailto:?subject=")), `${where}: X, WhatsApp and email`);
        for (const item of await page.locator("#sgShare .sg-sharebar__a:visible").all()) assert.ok((await item.boundingBox()).height >= 44, `${where}: share buttons are 44px`);
        assert.equal(await page.locator("#signalList .sg-row__share").count(), 4, `${where}: a Share button on every story`);
        assert.equal(await page.locator("#signalList .sg-row__share").first().textContent(), italian ? "Condividi" : "Share");
        // The copy path: a browser with its own Share sheet (Edge on Windows) would open that instead, so take it away here.
        await page.evaluate(() => { try { delete Navigator.prototype.share; } catch {} });
        await tapCentre(page, page.locator("#signalList .sg-row__share").first(), width, `${where}: a story's Share`);
        await page.waitForFunction(() => /copied|copiato/i.test(document.querySelector("#signalList .sg-row__share")?.textContent || ""), null, { timeout: 3000 });
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), letter.url, `${where}: the story's own link is copied`);
        // Nav: sticky with 44px items; centre taps switch sections.
        for (const item of await page.locator(".sg-nav__item:visible").all()) assert.ok((await item.boundingBox()).height >= 44, `${where}: nav items are 44px`);
        const tours = page.locator('.sg-nav__item[data-go="tour"]');
        await tours.scrollIntoViewIfNeeded();
        await tapCentre(page, tours, width, `${where}: Tours`);
        assert.deepEqual(await page.locator("#signalList .sg-row__h").allTextContents(), [tour.headline], `${where}: Tours narrows the News list`);
        assert.equal(await tours.getAttribute("aria-current"), "true");
        const navTop = await page.locator("#signalSections").evaluate(node => node.getBoundingClientRect().top);
        assert.ok(Math.abs(navTop) < 1, `${where}: the nav sticks to the top (${navTop})`);
        await tapCentre(page, page.locator('.sg-nav__item[data-go="news"]'), width, `${where}: News`);
        assert.equal(await page.locator("#signalList .sg-row").count(), 4, `${where}: News shows the whole issue`);
        await tapCentre(page, page.locator('.sg-nav__item[data-go="issue"]'), width, `${where}: This issue`);
        assert.ok(Math.abs(await page.evaluate(() => document.getElementById("sgTop").getBoundingClientRect().top) - (await page.locator("#signalSections").boundingBox()).height) < 12, `${where}: This issue goes to the cover`);
        // Newsletters and back issues.
        assert.equal(await page.locator("#sgNewsletters .sg-row").count(), 1);
        // Owner 11 Dec: "There wont be any back issues yet": with only this issue, no Back issues section and no tab.
        assert.equal(await page.locator("#back").isHidden(), true, `${where}: no Back issues section before an issue has closed`);
        assert.equal(await page.locator('.sg-nav__item[data-go="back"]').isHidden(), true, `${where}: no Back issues tab yet`);
        assert.equal(await page.locator("#signalJoin").isVisible(), true, `${where}: a visitor sees the join link`);
        assert.equal(await sideways(page), false, `${where}: still nothing sideways`);
        // Owner 11 Dec: "Every tile gets a preview": no tile without a picture, the tile's words over it.
        const bare = await page.evaluate(() => [...document.querySelectorAll(".sg-spot, .sg-row__link, .sg-scard")].filter(tile => tile.offsetHeight && !tile.querySelector("img")).map(tile => tile.className));
        assert.deepEqual(bare, [], `${where}: every tile has a picture`);
        assert.equal(await page.locator(".sg-spot .sg-spot__art .sg-spot__name").count(), await page.locator(".sg-spot").count(), `${where}: each spot's name sits over its picture`);
        // Owner 11 Dec ("the sizing where it says December"): the issue and month line is never cut off.
        assert.equal(await page.locator(".sg-util>:first-child").evaluate(node => node.scrollWidth <= node.clientWidth + 1 && node.getBoundingClientRect().right <= document.querySelector(".sg-util__go").getBoundingClientRect().left), true, `${where}: the issue and month show whole`);
        const low = await contrastFailures(page);
        assert.deepEqual(low, [], `${where}: contrast 4.5:1`);
        if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `signal-${width}-${locale.slice(0, 2)}.png`), fullPage: true });
        assert.deepEqual(errors, [], `${where}: no page errors`);
        await context.close();
      }
      // A member, no story with a video: the Watch band hides; every spot; Get on the list joins DanzStak News.
      if (width === 360 || width === 1280) {
        const { context, page, errors, joined } = await open(browser, width, locale, "writer", { video: false, news: false, past: true });
        await page.waitForSelector("#sgSpots1 .sg-spot");
        assert.equal(await page.locator("#sgWatch").isHidden(), true, `${where}: no video, no Watch band`);
        // Once an issue has closed, Back issues shows it, linking to its own page, and never this issue.
        await page.waitForSelector("#back:not([hidden]) .sg-iss");
        assert.equal(await page.locator("#sgShelf .sg-iss").count(), 1, `${where}: only the closed issue`);
        assert.equal(await page.locator("#sgShelf .sg-iss").getAttribute("href"), "https://danzstak.com/signal/issue/0");
        assert.equal(await page.locator('.sg-nav__item[data-go="back"]').isVisible(), true, `${where}: the Back issues tab shows`);
        assert.equal(await page.locator(".sg-spot").count(), 8, `${where}: the same spots for a member`);
        await tapCentre(page, page.locator("#sgDistJoin"), width, `${where}: Get on the list`);
        await page.waitForSelector("#sgDistNote:not([hidden])");
        assert.deepEqual(joined, [{ member: "danzstak", language: italian ? "it" : "en" }], `${where}: joins DanzStak News`);
        assert.deepEqual(errors, []);
        await context.close();
      }
      // Writer.
      if (width !== 1280 || !italian) {
        const { context, page, errors, posted, changed, uploads } = await open(browser, width, locale, "writer");
        await page.waitForSelector("#signalMine:not([hidden]) .signal-mine__row");
        // Your stories: Change picture (44px) uploads the member's own picture and puts it on that story.
        const change = page.locator(".signal-mine__change").first();
        assert.ok((await change.boundingBox()).height >= 44, `${where}: Change picture is 44px`);
        assert.equal(await change.textContent(), italian ? "Cambia immagine" : "Change picture");
        await page.locator(".signal-mine__row input[type=file]").first().setInputFiles("assets/signal/the-signal-issue-01-poster.jpg");
        await page.waitForFunction(() => /changed|cambiata/i.test(document.querySelector("#signalStatus")?.textContent || ""), null, { timeout: 5000 }).catch(async error => { throw new Error(`${where}: status "${await page.locator("#signalStatus").textContent()}", uploads ${uploads.length}, changed ${changed.length}`); });
        assert.deepEqual(changed, [{ id: "0000000a0-dddddddd", pictureKey: "epk/aaa/0f8fad5b-d9cb-469f-a165-708677289500.jpg" }], `${where}: the story's picture is the upload`);
        assert.ok(await page.locator(".signal-mine__pic").first().evaluate(img => img.src.startsWith("blob:")), `${where}: the new picture shows in Your stories`);
        await tapCentre(page, page.locator("#signalWriteTop"), width, `${where}: Publish your story`);
        await page.waitForSelector("#signalWrite:not([hidden])");
        await page.locator("#signalHeadline").fill("Short");
        await page.locator("#signalBody").fill("Eroticon releases the Latch-On EP on 14 January on Sleeping Dragon Records.");
        await tapCentre(page, page.locator("#signalPreviewButton"), width, `${where}: Preview`);
        assert.equal(await page.locator("#signalError").isVisible(), true, `${where}: a short headline is refused on the page`);
        await tapCentre(page, page.locator(".signal-kind", { hasText: italian ? "Tour e concerti" : "Tour and shows" }), width, `${where}: Tour pill`);
        await page.locator("#signalHeadline").fill("Eroticon announces a January tour");
        await page.locator("#signalLink").fill("https://eroticon.bandcamp.com");
        // The story's own picture: Add a picture (44px), then the preview shows it instead of the EPK photo.
        assert.ok((await page.locator("#signalPictureAdd").boundingBox()).height >= 44, `${where}: Add a picture is 44px`);
        await page.locator("#signalPictureFile").setInputFiles("assets/signal/the-signal-issue-01-poster.jpg");
        await page.waitForSelector("#signalPictureThumb:not([hidden])");
        assert.equal(await page.locator("#signalPictureAdd").textContent(), italian ? "Cambia immagine" : "Change picture");
        await tapCentre(page, page.locator("#signalPreviewButton"), width, `${where}: Preview`);
        assert.ok(await page.locator("#signalPreviewCard .signal-photo img").evaluate(img => img.src.startsWith("blob:")), `${where}: the preview shows the story's own picture`);
        assert.equal(await page.locator("#signalPreview").isVisible(), true, `${where}: the preview shows`);
        assert.match(await page.locator("#signalPreviewCard").textContent(), /Eroticon announces a January tour[\s\S]*Latch-On EP/, `${where}: every word in the preview`);
        assert.equal(await page.locator("#signalPreviewCard .signal-body p").first().evaluate(node => getComputedStyle(node, "::first-letter").float), "left", `${where}: the drop cap`);
        assert.equal(await sideways(page), false, `${where}: preview, nothing sideways`);
        if (width === 390) await page.screenshot({ path: path.join(output, `signal-preview-${locale.slice(0, 2)}.png`), fullPage: true });
        await Promise.all([page.waitForURL(`${base}/published-story`), tapCentre(page, page.locator("#signalPublish"), width, `${where}: Publish`)]);
        assert.deepEqual(posted, [{ kind: "tour", headline: "Eroticon announces a January tour", city: "", body: "Eroticon releases the Latch-On EP on 14 January on Sleeping Dragon Records.", link: "https://eroticon.bandcamp.com", language: italian ? "it" : "en", pictureKey: "epk/aaa/0f8fad5b-d9cb-469f-a165-708677289501.jpg" }], `${where}: exactly what was typed`);
        assert.deepEqual(errors, [], `${where}: no page errors (writer)`);
        await context.close();
      }
    }
    {
      // Owner 11 Dec (live screenshot: an empty pink cover while the issue didn't load): the cover is never an empty box.
      const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await context.newPage();
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.origin !== base) return route.abort();
        const local = path.join(process.cwd(), url.pathname === "/" ? "signal.html" : url.pathname.split("?")[0]);
        return fs.existsSync(local) ? route.fulfill({ status: 200, contentType: types[path.extname(local)] || "text/plain", body: fs.readFileSync(local) }) : route.fulfill({ status: 404, body: "" });
      });
      await page.goto(`${base}/signal.html`, { waitUntil: "networkidle" });
      const poster = page.locator(".sg-mag__poster");
      assert.equal(await poster.isVisible(), true, "issue didn't load: the printed Issue 1 cover shows");
      assert.ok(await poster.evaluate(img => img.naturalWidth) > 0, "issue didn't load: the cover picture loaded");
      await context.close();
    }
    {
      const { context, page, errors } = await open(browser, 390, "en-GB", "writer");
      const button = page.locator(".signal-mine__row .signal-mine__down");
      await page.waitForSelector(".signal-mine__row");
      await tapCentre(page, button, 390, "Take down");
      assert.equal(await button.textContent(), "Tap again to take it down");
      await tapCentre(page, button, 390, "Take down again");
      await page.waitForFunction(() => !document.querySelector(".signal-mine__row"));
      assert.deepEqual(errors, []);
      await context.close();
    }
    {
      const { context, page, errors } = await open(browser, 360, "it-IT", "noname");
      await page.waitForSelector("#signalWrite:not([hidden])");
      assert.match(await page.locator("#signalWriteNote").textContent(), /scegli il tuo nome/);
      assert.equal(await page.locator("#signalWriteNote a").getAttribute("href"), "/profile.html");
      assert.deepEqual(errors, []);
      await context.close();
    }
    // The article page and the back issue page the server draws.
    const S = await import("../infrastructure/auth-api/signal.mjs");
    const item = { id: { S: "0mxgry8dz-e964574b" }, act: { S: "Eroticon" }, headline: { S: "Eroticon announces Seven Judges, out in February" }, body: { S: "Eroticon has a new record coming. Seven Judges lands in February on Sleeping Dragon Records.\n\nEroticon has been making machine music since 1988." }, city: { S: "San Francisco" }, kind: { S: "release" }, language: { S: "en" }, link: { S: "" }, epkId: { S: "eroticon-epk1" }, genres: { S: "[\"Techno\",\"Electro\"]" }, photoKey: { S: "epk/x/photo.jpg" }, logoKey: { S: "epk/x/logo.png" }, createdAt: { S: "2026-12-09T23:43:52.823Z" }, updatedAt: { S: "2026-12-09T23:43:52.823Z" } };
    const one = S.publicStory(item);
    const pages = {
      "/signal/article": S.articlePage(one, { cover: one.id, editor: "", month: "2026-12", more: [letter, update, one] }).body,
      "/signal/issue/1": S.issuePage({ issue: { number: 1, month: "2026-12", open: true }, cover: letter, editorId: letter.id, contents: [letter, update, release] }, "it").body
    };
    for (const width of [320, 360, 390, 430, 1280]) {
      const touch = width < 900;
      const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      const page = await context.newPage();
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (pages[url.pathname]) return route.fulfill({ status: 200, contentType: "text/html", body: pages[url.pathname].replaceAll("https://danzstak.com/assets/", `${base}/assets/`) });
        if (url.hostname === "api.danzstak.com") return route.fulfill({ status: 200, contentType: "image/png", body: pixel });
        if (url.origin === base) { const local = path.join(process.cwd(), url.pathname.split("?")[0]); return fs.existsSync(local) ? route.fulfill({ status: 200, contentType: types[path.extname(local)] || "text/plain", body: fs.readFileSync(local) }) : route.fulfill({ status: 404, body: "" }); }
        return route.abort();
      });
      await page.goto(`${base}/signal/article`, { waitUntil: "networkidle" });
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(255, 255, 255)", `${width}px: the magazine stylesheet loads`);
      assert.equal(await sideways(page), false, `${width}px: the article, nothing sideways`);
      const logo = await page.locator(".sg-art__logo").evaluate(node => ({ w: node.getBoundingClientRect().width, radius: getComputedStyle(node).borderRadius }));
      assert.equal(Math.round(logo.w), 56, `${width}px: the logo circle is 56px`); assert.equal(logo.radius, "50%");
      assert.equal(await page.locator(".signal-body p").first().evaluate(node => getComputedStyle(node, "::first-letter").float), "left", `${width}px: the drop cap`);
      assert.match(await page.locator(".sg-art__kicker").textContent(), /^Cover story · Release/, `${width}px: the cover kicker`);
      assert.equal(await page.locator(".sg-more__row").count(), 2, `${width}px: More from Issue 1`);
      for (const link of await page.locator(".signal-links a, .sg-foot a, .sg-util a").all()) assert.ok((await link.boundingBox()).height >= 44, `${width}px: links are 44px`);
      assert.deepEqual(await contrastFailures(page), [], `${width}px: article contrast`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `signal-article-${width}.png`), fullPage: true });
      await page.goto(`${base}/signal/issue/1`, { waitUntil: "networkidle" });
      assert.equal(await sideways(page), false, `${width}px: the back issue, nothing sideways`);
      const cover = await page.locator(".sg-mag").boundingBox();
      assert.ok(Math.abs(cover.width / cover.height - 8.5 / 11) < 0.01, `${width}px: the back issue's cover keeps 8.5:11`);
      assert.equal(await page.locator(".sg-toc__list li").count(), 3);
      assert.match(await page.locator(".sg-toc .sg-h").textContent(), /In questo numero/);
      if (width === 390) await page.screenshot({ path: path.join(output, `signal-issue-${width}.png`), fullPage: true });
      await context.close();
    }

    // A new look each issue (owner 1 Jan 2027: "the signal needs to change it up each issue"): Issue 1 keeps the house
    // look, Issue 2 is cut and paste (owner: "use that for the issue 2"), Issue 3 riot, Issue 4 cut and paste again; ?look= previews one. Each look keeps everything
    // inside the screen and every word at 4.5:1.
    for (const [number, query, want] of [[1, "", undefined], [2, "", "cutpaste"], [3, "", "riot"], [4, "", "cutpaste"], [1, "?look=riot", "riot"], [2, "?look=house", undefined]]) {
      const { context, page } = await open(browser, 390, "en-US", "out", { full: true, number, query });
      assert.equal(await page.evaluate(() => document.documentElement.dataset.sgLook), want, `Issue ${number}${query}: look ${want || "house"}`);
      // A DanzStak or Signal cover story with its own photo fills the cover with it, never the small mark (owner 1 Jan 2027).
      assert.equal(await page.locator("#sgMag").evaluate(node => node.classList.contains("sg-mag--mark")), false, "a cover photo fills the cover");
      assert.equal(await page.locator("#sgMagSide").isVisible(), false, "no cover lines over a cover photo");
      await context.close();
    }
    for (const look of ["riot", "cutpaste"]) {
      for (const width of [320, 390, 1280]) {
        const { context, page, errors } = await open(browser, width, "en-US", "out", { full: true, number: look === "cutpaste" ? 2 : 3 });
        assert.equal(await page.evaluate(() => document.documentElement.dataset.sgLook), look);
        assert.deepEqual(errors, [], `${look} ${width}px: no script errors`);
        assert.equal(await sideways(page), false, `${look} ${width}px: nothing sideways`);
        assert.deepEqual(await contrastFailures(page), [], `${look} ${width}px: contrast`);
        for (const item of await page.locator(".sg-nav__item:visible").all()) assert.ok((await item.boundingBox()).height >= 44, `${look} ${width}px: nav items are 44px`);
        if (width !== 320) await page.screenshot({ path: path.join(output, `signal-look-${look}-${width}.png`), fullPage: true });
        // Cut and paste is the owner's layout (owner 1 Jan 2027: "3rd layout", "no white border", "fill the placeholder"):
        // an unframed cover, every other story once as a card with its own picture (never a stand-in logo), and the
        // story lists only when a section is picked.
        if (look === "cutpaste") {
          const stories = issueFor(true, true, 2).contents;
          assert.equal(await page.locator(".sg-mag").evaluate(node => getComputedStyle(node).borderTopWidth), "0px", `${width}px: no frame on the cover`);
          assert.equal(await page.locator(".sg-scard").first().evaluate(node => getComputedStyle(node).paddingTop), "0px", `${width}px: no frame on the headline cards`);
          assert.equal(await page.locator(".sg-toc__list li:visible").count(), stories.length - 1, `${width}px: every other story is a card`);
          assert.equal(await page.locator(".sg-toc__pic").count(), stories.filter(story => story.photo || story.video || story.logo).length, `${width}px: only a story's own picture`);
          assert.equal(await page.locator("#sgNews").isVisible(), false, `${width}px: each story once on the front page`);
          assert.equal(await page.locator(".sg-stamp").isVisible(), true, `${width}px: the stamp`);
          await tapCentre(page, page.locator('.sg-nav__item[data-go="news"]'), width, "News");
          assert.equal(await page.locator("#sgNews").isVisible(), true, `${width}px: a picked section shows its stories`);
        }
        await context.close();
      }
    }
    // The cover's wordmark stays inside the cover (it was cut off on a computer, 1 Jan 2027).
    for (const width of [320, 390, 900, 1280]) {
      const { context, page } = await open(browser, width, "en-US", "out", { full: true });
      const word = await page.locator(".sg-mag__mt .sg-wm").boundingBox(), cover = await page.locator(".sg-mag").boundingBox();
      assert.ok(word.x >= cover.x - 0.5 && word.x + word.width <= cover.x + cover.width + 0.5, `${width}px: THE SIGNAL. fits the cover (${Math.round(word.width)} in ${Math.round(cover.width)})`);
      await context.close();
    }
    console.log("The Signal magazine checks passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
