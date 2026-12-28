"use strict";
// Sigmund's work on the band's own phone page (docs/tasks/92-sigmund-window.md; owner 28 Dec 2026, on a page with nothing but Stop: "This is ridiculous"): 320/360/390/430 by touch
// and 1280, four languages. The box, Stop and the next thing are there at once; how many a week, a photo, the post, one Yes, a question, More, a Page that isn't theirs, the
// laptop off, Stop. A pretend week: no Facebook, no model, no server.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), { chromium } = require("playwright");
const base = "https://review.danzstak.test", output = path.resolve("docs/screenshots/sigmund-phone"), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
require(path.resolve("assets/sigmund-server-words.js")); const WORDS = globalThis.sigmundServer.WORDS, pretend = require("../apps/sigmund-server/test/week.cjs"), ago = seconds => new Date(Date.now() - seconds * 1000).toISOString();

async function picture(browser) {
  const page = await browser.newPage(), url = await page.evaluate(() => { const canvas = document.createElement("canvas"); canvas.width = 1200; canvas.height = 800; const pen = canvas.getContext("2d"), sky = pen.createLinearGradient(0, 0, 0, 800); sky.addColorStop(0, "#3a0f3f"); sky.addColorStop(.6, "#c7382f"); sky.addColorStop(1, "#ff9a3c"); pen.fillStyle = sky; pen.fillRect(0, 0, 1200, 800); pen.fillStyle = "#ffe9c4"; for (const x of [220, 600, 980]) { pen.beginPath(); pen.moveTo(x, 60); pen.lineTo(x - 120, 560); pen.lineTo(x + 120, 560); pen.fill(); } pen.fillStyle = "#12060f"; pen.fillRect(0, 540, 1200, 260); return canvas.toDataURL("image/jpeg", .9); });
  await page.close(); return Buffer.from(url.split(",")[1], "base64");
}
async function run(browser, width, lang, good) {
  const say = (key, values = {}) => WORDS[lang][key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ""), label = `${width} ${lang}`, touch = width < 900, errors = [], posts = [], week = pretend(), band = lang === "fr" ? "The Very Long Band Name Collective" : "Wrecking Hymn";
  let state = { state: "on", band, laptop: "BACKSTAGE-LAPTOP-01", at: ago(900), by: "phone", on: true, rev: 4, seenAt: ago(5), closed: false, posts: null, list: [{ kind: "wrote", at: ago(60) }], setup: { step: 9, turn: 9, done: true, seen: true, mode: "ask", runOpen: false, plan: [{ kind: "report", at: "" }] } };
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, hasTouch: touch, isMobile: touch, serviceWorkers: "block", timezoneId: "America/Los_Angeles" }); await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  await context.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, reply = (json, status = 200) => route.fulfill({ status, headers, json });
    if (url.hostname === "api.danzstak.com") {
      if (request.method() === "OPTIONS") return reply({}); if (request.method() !== "POST") return reply(state); const body = JSON.parse(request.postData());
      if (body.action === "work") { const got = await week.work("band", body.job); return reply(got.data, got.status); }
      posts.push(body.action); if (body.action === "stop") state = { ...state, state: "stopped", on: false, by: "phone", rev: 5 }; if (body.action === "start") state = { ...state, state: "on", on: true, rev: 6 }; return reply(state);
    }
    const file = path.join(process.cwd(), decodeURIComponent(url.pathname)); return url.pathname === "/facebook-page.html" ? route.fulfill({ status: 200, contentType: "text/html", body: "Page" }) : url.origin === base && fs.existsSync(file) ? route.fulfill({ status: 200, contentType: types[path.extname(file)], body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" });
  });
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message)); page.on("console", line => { if (line.type() === "error" && !/frame-ancestors/.test(line.text())) errors.push(line.text()); });
  const has = (text, where = "#srvMain") => page.locator(where, { hasText: text }).first().waitFor({ timeout: 12000 }).catch(() => assert.fail(`${label}: ${where} shows "${text}"`)), press = key => { const node = page.getByRole("button", { name: say(key), exact: true }).first(); return touch ? node.tap() : node.click(); }, type = async text => { await page.fill(".dk-box input[type=text]", text); await page.keyboard.press("Enter"); };
  const shot = name => ["en", "fr"].includes(lang) && [320, 390, 1280].includes(width) ? page.screenshot({ path: path.join(output, `${name}-${width}-${lang}.png`) }) : null;
  const fits = async name => assert.deepEqual(await page.evaluate(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push("the page is too wide"); for (const node of document.querySelectorAll("#srvMain button, #srvMain input:not([hidden]), #srvMain textarea")) { const box = node.getBoundingClientRect(); if (!box.width) continue; if (box.height < 43.9 || box.width < 43.9) out.push(`${node.className} ${node.textContent} ${box.width}x${box.height}`); if (node.tagName === "BUTTON" && node.scrollWidth > node.clientWidth + 1) out.push(`cut: ${node.textContent}`); if (box.right > innerWidth + 1 || box.left < -1) out.push(`off the screen: ${node.textContent}`); } return out; }), [], `${label} ${name}`);
  const inView = async (selector, name) => { const box = await page.locator(selector).first().boundingBox(), high = page.viewportSize().height; assert.ok(box && box.y >= 0 && box.y + box.height <= high, `${label}: ${name} is there without scrolling (${JSON.stringify(box)})`); };

  // First view: how he is, Stop, what he asks and the box. No scrolling, no page of only a Stop button.
  await page.goto(`${base}/sigmund-server.html`); await has(say("w_many"), ".dk-lines"); await fits("first view"); await page.evaluate(() => scrollTo(0, 0)); await inView(".dk-stop", "Stop"); await inView(".dk-box", "the box"); assert.equal(await page.getAttribute(".dk-box input[type=text]", "placeholder"), say("w_tell")); await shot("1-first");
  await type("3"); await has(say("w_who"), ".dk-lines"); await press("w_me"); await page.locator(".dk-day").nth(2).waitFor(); await has(week.state.cards[0].topic, ".dk-stage"); await fits("a post to make"); await page.evaluate(() => scrollTo(0, 0)); await inView(".dk-box", "the box with a post to make"); await shot("2-photo");
  await page.setInputFiles(".dk-box input[type=file]", { name: "stage.jpg", mimeType: "image/jpeg", buffer: good }); await has("Who's opening, and when are doors?", ".dk-lines"); await type("Rust Choir. Doors at 8"); await has("Rust Choir open", ".dk-post"); await has(say("w_wrote"), ".dk-lines"); assert.ok(!week.asked.some(one => one.do === "yes"), `${label}: nothing goes out by itself`);
  assert.equal(await page.locator(".dk-photo img.dk-front").evaluate(node => node.decode().then(() => node.naturalWidth > 300, () => false)), true, `${label}: the photo shows`); await fits("the post"); await page.evaluate(() => scrollTo(0, 0)); await shot("3-post");
  // His page asks the server every few seconds: a new list doesn't take the post, or words half typed, off the screen.
  await page.fill(".dk-box input[type=text]", "half a thou"); state = { ...state, seenAt: ago(0), list: [{ kind: "posted", at: ago(1) }, ...state.list] }; await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(300); assert.equal(await page.inputValue(".dk-box input[type=text]"), "half a thou"); await has("Rust Choir open", ".dk-post");
  await press("w_yes"); await has(say("w_waits"), ".dk-post"); assert.equal(week.asked.filter(one => one.do === "yes").length, 1); await type("When do clubs answer?"); await has("Eight of ten clubs", ".dk-lines");
  await press("w_more"); await has(say("d_posted"), ".dk-stage"); await has(say("plan"), ".dk-stage"); await fits("more"); await inView(".dk-more-page h1", "More opens where they look"); await shot("4-more"); await press("remove"); await page.waitForTimeout(100); assert.deepEqual(posts, [], `${label}: one tap removes nothing`); await press("back"); await has("Rust Choir open", ".dk-post");
  // The laptop off: said, and the work goes on, because the week lives on DanzStak.
  state = { ...state, state: "offline", seenAt: ago(900) }; await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.locator(".dk-notes .srv-dot--no").waitFor(); await fits("laptop off"); assert.equal(await page.locator(".dk-box").count(), 1); state = { ...state, state: "on" };
  // Stop takes the work off the page. A Page that isn't theirs is said, with the way to put it right.
  await page.evaluate(() => scrollTo(0, 0)); await press("stop"); await has(say("stopTitle")); assert.equal(await page.locator(".dk").count(), 0); week.state.page = { name: "Another Act", week: true, check: { page: "1" } }; await press("start"); await has(say("w_right", { page: "Another Act" }), ".dk-stage"); await fits("not their Page"); await shot("5-wrong-page"); assert.deepEqual(posts, ["stop", "start"]); await press("w_open"); await page.waitForURL(`${base}/facebook-page.html`);
  assert.deepEqual(errors, [], label); await context.close();
}
(async () => {
  fs.mkdirSync(output, { recursive: true }); const browser = await launch();
  try { const good = await picture(browser); for (const width of [320, 360, 390, 430, 1280]) await Promise.all(["en", "it", "fr", "es"].map(lang => run(browser, width, lang, good))); } finally { await browser.close(); }
  console.log("Sigmund's work on the phone page: ok (320 to 430 by touch and 1280, four languages)");
})().catch(error => { console.error(error); process.exit(1); });
