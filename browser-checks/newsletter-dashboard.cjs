"use strict";
// NEWS-DASHBOARD (task 45): Newsletters page at 320/360/390/430 with touch, English and Italian.
// - "Your newsletters": each sent newsletter, newest first, with Sent, Opened, Taps, Unsubscribed, Bounced, Spam reports,
//   "In Mix" when it is; "Taps on each link" opens on a centre tap and lists each link with its count;
// - a label sees the newsletters sent to the artist's list (the request carries for=);
// - nothing sent yet: one line; counts only, never an address; 44px targets; no sideways scroll; no page errors.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const artist = "22222222-2222-4222-8222-222222222222", label = "44444444-4444-4444-8444-444444444444";
const WORDS = {
  en: { title: "Your newsletters", sent: "Sent to", opened: "Opened", taps: "Taps", unsub: "Unsubscribed", bounced: "Bounced", spam: "Spam reports", more: "Taps on each link", mix: "In Mix", empty: "Your sent newsletters show here, with how many opened them and tapped their links.", of: "120 of 124", sentTitle: "Newsletters sent" },
  it: { title: "Le tue newsletter", sent: "Inviata a", opened: "Aperte", taps: "Tocchi", unsub: "Disiscritti", bounced: "Respinte", spam: "Segnalate come spam", more: "Tocchi su ogni link", mix: "Nel Mix", empty: "Qui trovi le newsletter inviate, con quanti le hanno aperte e hanno toccato i link.", of: "120 su 124", sentTitle: "Newsletter inviate" }
};
const newsletters = [
  { id: "n2", subject: "Latch-On is out on vinyl Friday", issue: 4, createdAt: "2026-12-08T10:00:00Z", status: "sent", total: 124, sent: 120, bounced: 2, complained: 0, mix: true, opens: 61, unsubs: 1, tapped: 19, taps: [{ kind: "track", label: "Latch-On", count: 12 }, { kind: "button", label: "Get tickets", count: 5 }, { kind: "epk", label: "", count: 2 }] },
  { id: "n1", subject: "Tour dates", issue: 3, createdAt: "2026-12-01T10:00:00Z", status: "sent", total: 100, sent: 100, bounced: 0, complained: 1, mix: false, opens: 40, unsubs: 0, tapped: 0, taps: [] }
];

async function open(browser, { width, locale, who, empty = false }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage(), errors = [], calls = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname;
    const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
    const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
    calls.push(p + url.search);
    if (p === "/fans/senders") return reply(who === "artist" ? { artist: true, senders: [], sendsFor: [], freeArtists: 3, maxSenders: 5 } : { artist: false, senders: [], sendsFor: [{ artistId: artist, act: "Eroticon" }], freeArtists: 3, maxSenders: 5 });
    if (p === "/fans/newsletter/history") return reply({ newsletters: empty ? [] : newsletters });
    if (p === "/fans/newsletter") return reply({ fans: 124, last: null, nextAt: "2026-12-10T10:00:00Z", perDay: 2000, templates: [] });
    if (p === "/fans/count") return reply({ fans: 124, thisWeek: 3 });
    return reply({});
  });
  await page.goto(`${base}/newsletters.html`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, calls };
}
const centreTap = async (page, locator, what) => {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox(); assert.ok(box && box.height >= 44, `${what} is 44px (${box && box.height})`);
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("summary,button,a")?.textContent?.trim(), [box.x + box.width / 2, box.y + box.height / 2]);
  assert.ok(hit, `${what}: the centre hits it`);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
};

(async () => {
  const browser = await launch(), shots = path.resolve("docs/screenshots/newsletters"); fs.mkdirSync(shots, { recursive: true });
  try {
    for (const width of [320, 360, 390, 430]) for (const [lang, locale] of [["en", "en-US"], ["it", "it-IT"]]) {
      const w = WORDS[lang], where = `${width}px ${lang}`;
      let { context, page, errors, calls } = await open(browser, { width, locale, who: "artist" });
      const block = page.locator(".news__history");
      await block.locator(".news__past").first().waitFor({ timeout: 20000 });
      assert.equal((await block.locator(".news__title").textContent()).trim(), w.title, `${where}: title`);
      assert.equal(await block.locator(".news__past").count(), 2, `${where}: both newsletters`);
      const first = block.locator(".news__past").first();
      assert.equal((await first.locator(".news__past-subject").innerText()).trim(), "Latch-On is out on vinyl Friday", `${where}: newest first`);
      assert.equal((await first.locator(".news__past-tag").innerText()).trim().toLowerCase(), w.mix.toLowerCase(), `${where}: In Mix`);
      const stats = await first.locator(".news__stat").evaluateAll(nodes => nodes.map(node => [node.querySelector("dt").textContent, node.querySelector("dd").textContent]));
      assert.deepEqual(stats, [[w.sent, w.of], [w.opened, "61"], [w.taps, "19"], [w.unsub, "1"], [w.bounced, "2"], [w.spam, "0"]], `${where}: the counts`);
      assert.equal(await block.locator(".news__past").nth(1).locator(".news__taps").count(), 0, `${where}: no tap list with no links`);
      const summary = first.locator(".news__taps summary");
      assert.equal((await summary.innerText()).trim(), w.more, `${where}: the tap list's name`);
      await centreTap(page, summary, `${where} Taps on each link`);
      await page.waitForFunction(() => document.querySelector(".news__taps")?.open);
      const taps = await first.locator(".news__tap").evaluateAll(nodes => nodes.map(node => [node.querySelector(".news__tap-label")?.textContent || "", node.querySelector(".news__tap-count").textContent, Math.round(node.getBoundingClientRect().height)]));
      assert.deepEqual(taps.map(([l, c]) => [l, c]), [["Latch-On", "12"], ["Get tickets", "5"], ["", "2"]], `${where}: each link and its count`);
      assert.ok(taps.every(([, , h]) => h >= 44), `${where}: tap rows 44px`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, `${where}: sideways scroll ${overflow}px`);
      assert.ok(!/@example|@/.test(await block.innerText()), `${where}: no address`);
      if (width === 390) await block.screenshot({ path: path.join(shots, `dashboard-${width}-${lang}.png`) });
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();

      ({ context, page, errors } = await open(browser, { width, locale, who: "artist", empty: true }));
      await page.waitForFunction(text => document.querySelector(".news__history .news__note")?.textContent === text, w.empty);
      await context.close();

      ({ context, page, errors, calls } = await open(browser, { width, locale, who: "label" }));
      await page.locator(".news__card .news__history .news__past").first().waitFor({ timeout: 20000 });
      assert.equal((await page.locator(".news__card .news__history .news__title").textContent()).trim(), w.sentTitle, `${where}: a label sees the artist's newsletters`);
      assert.ok(calls.includes(`/fans/newsletter/history?for=${artist}`), `${where}: asked for the artist's list`);
      assert.deepEqual(errors, [], `${where}: no page errors (label)`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Newsletter dashboard: ok (320-430, en + it: each newsletter's counts, In Mix, taps on each link at a centre tap, a label's view, empty state, no address, no sideways scroll).");
})().catch(error => { console.error(error); process.exitCode = 1; });
