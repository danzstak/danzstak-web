"use strict";
// Picture-book guides (docs/tasks/48-how-to-guides.md; owner 2026-12-13: "the screenshots in the how to book
// yourself", then "make one"). Opens help.html signed out at 320/360/390/430px with touch (and 1280 with a mouse), in
// English and Italian (French and Spanish at 390), and checks:
// - "Show me how" sits above the topics, its row names the guide and its steps in the member's language, and a centre
//   tap on the row opens the guide in place (elementFromPoint hits the row);
// - each page shows its picture at the screenshot's shape, the orange ring inside the picture, the step's own line in
//   the member's language and an "n / 17" count; the arrows are 44px, inside the screen without scrolling, and a
//   centre tap on Next walks every page; Next and Previous go grey at the ends;
// - a sideways swipe on the picture and the arrow keys turn the page; an upward drag does not;
// - Back leaves the guide for the list; a link to the guide (help.html#guide-book-a-show) opens it;
// - nothing overflows sideways, no page errors, nothing loads from outside the app.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/guides");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
global.window = {};
require(path.resolve("assets/guides/book-a-show/steps.js"));
const guide = global.window.danzstakGuides["book-a-show"];

async function centreTap(page, selector, touch) {
  const target = page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `${selector} is drawn and at least 44px`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const hit = await page.evaluate(([px, py, sel]) => Boolean(document.elementFromPoint(px, py)?.closest(sel)), [x, y, selector]);
  assert.ok(hit, `the centre of ${selector} reaches it`);
  if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}
const stepNow = page => page.locator("#helpGuide .guide").getAttribute("data-step").then(Number);

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  const runs = [];
  for (const lang of ["en-US", "it-IT"]) for (const size of [[320, 700], [360, 800], [390, 844], [430, 932], [1280, 900]]) runs.push([lang, size]);
  runs.push(["fr-FR", [390, 844]], ["es-ES", [390, 844]]);
  try {
    for (const [lang, [width, height]] of runs) {
      const code = lang.slice(0, 2), touch = width < 1000, name = `${lang} ${width}px`;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, locale: lang, serviceWorkers: "block" });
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
        await page.goto(`${base}/help.html`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector("#helpGuides:not([hidden]) .help-guide", { timeout: 15000 });
        await page.evaluate(() => document.fonts?.ready);
        // Show me how comes first, above the topics, in the member's language.
        const order = await page.evaluate(() => [...document.querySelectorAll("#helpGuides, #helpTopics")].map(node => node.id));
        assert.deepEqual(order, ["helpGuides", "helpTopics"], "Show me how sits above the topics");
        const row = await page.locator(".help-guide").first().evaluate(node => ({ name: node.querySelector(".ds-row__name").textContent, sub: node.querySelector(".ds-row__sub").textContent, href: node.getAttribute("href") }));
        assert.equal(row.name, guide.title[code], "the row names the guide in the member's language");
        assert.ok(row.sub.startsWith(code === "en" ? "17 steps" : code === "it" ? "17 passi" : code === "fr" ? "17 étapes" : "17 pasos"), `the row counts the steps (${row.sub})`);
        assert.equal(row.href, "#guide-book-a-show");
        if (code !== "en") assert.notEqual(await page.locator("#helpGuidesTitle").textContent(), "Show me how", "the list title is translated");
        await page.screenshot({ path: path.join(output, `help-list-${code}-${width}.png`) });

        await centreTap(page, ".help-guide", touch);
        await page.waitForSelector("#helpGuideView:not([hidden]) .guide[data-step='1']", { timeout: 5000 });
        assert.ok(await page.locator("#helpTopics").isHidden() && await page.locator("#helpGuides").isHidden() && await page.locator(".ds-search").isHidden(), "the guide takes the screen");
        assert.equal(await page.locator("#helpGuideName").textContent(), guide.title[code]);

        const look = async () => page.evaluate(() => {
          // The ring's own box (offsets ignore the start-up pulse, which grows it for a moment).
          const ringNode = document.querySelector(".guide__ring"), shotNode = document.querySelector(".guide__shot");
          const shot = shotNode.getBoundingClientRect(), ring = { left: shot.left + shotNode.clientLeft + ringNode.offsetLeft, top: shot.top + shotNode.clientTop + ringNode.offsetTop };
          ring.right = ring.left + ringNode.offsetWidth; ring.bottom = ring.top + ringNode.offsetHeight;
          const img = document.querySelector(".guide__img"), next = document.querySelector(".guide__next").getBoundingClientRect(), prev = document.querySelector(".guide__prev").getBoundingClientRect();
          return { shot: { w: shot.width, h: shot.height, left: shot.left, right: shot.right }, ring: { left: ring.left, top: ring.top, right: ring.right, bottom: ring.bottom }, shotBox: { left: shot.left, top: shot.top, right: shot.right, bottom: shot.bottom },
            loaded: img.complete && img.naturalWidth === 600, src: img.getAttribute("src"), line: document.querySelector(".guide__line").textContent, count: document.querySelector(".guide__count").textContent,
            nextBottom: next.bottom, nextSize: [next.width, next.height], prevSize: [prev.width, prev.height], nextDisabled: document.querySelector(".guide__next").disabled, prevDisabled: document.querySelector(".guide__prev").disabled, scrollY };
        });
        const first = await look();
        assert.ok(first.nextBottom <= height, `the arrows are on screen without scrolling (${Math.round(first.nextBottom)} of ${height})`);
        assert.ok(first.shot.h >= 300, `the picture is big enough to read (${Math.round(first.shot.h)}px tall)`);
        assert.ok(first.prevDisabled && !first.nextDisabled, "page 1: Previous is grey, Next works");
        for (let step = 1; step <= guide.steps.length; step++) {
          if (step > 1) {
            await centreTap(page, ".guide__next", touch);
            await page.waitForFunction(n => document.querySelector("#helpGuide .guide")?.dataset.step === String(n), step, { timeout: 3000 });
          }
          await page.waitForFunction(() => { const img = document.querySelector(".guide__img"); return img.complete && img.naturalWidth > 0; }, null, { timeout: 5000 });
          const now = await look();
          const expected = guide.steps[step - 1];
          assert.ok(now.loaded, `page ${step}: the picture loads at 600px`);
          assert.ok(now.src.includes(`/book-a-show/${expected.image}?v=`), `page ${step}: its own picture`);
          assert.ok(Math.abs(now.shot.w / now.shot.h - 600 / 1298) < 0.01, `page ${step}: the picture keeps the screenshot's shape (${now.shot.w}x${now.shot.h})`);
          assert.ok(now.ring.left >= now.shotBox.left - 1 && now.ring.right <= now.shotBox.right + 1 && now.ring.top >= now.shotBox.top - 1 && now.ring.bottom <= now.shotBox.bottom + 1, `page ${step}: the ring sits inside the picture`);
          assert.ok(now.line.endsWith(expected.line[code]), `page ${step}: the ${code} line`);
          assert.equal(now.count, `${step} / ${guide.steps.length}`);
          assert.ok(now.shot.left >= 0 && now.shot.right <= width, `page ${step}: the picture is inside the screen`);
          if ([1, 5, 13, 17].includes(step) && (width === 390 || width === 1280)) await page.locator(".guide__img").evaluate(img => img.decode()).then(() => page.screenshot({ path: path.join(output, `step-${String(step).padStart(2, "0")}-${code}-${width}.png`) }));
        }
        const last = await look();
        assert.ok(last.nextDisabled && !last.prevDisabled, "the last page: Next is grey, Previous works");
        assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("guide__prev")), true, "the focus moves to Previous when Next goes grey");

        // The arrow keys, then a swipe on the picture (sideways turns the page, up and down doesn't).
        await page.keyboard.press("ArrowLeft");
        assert.equal(await stepNow(page), guide.steps.length - 1, "← goes back one page");
        await page.keyboard.press("ArrowRight");
        assert.equal(await stepNow(page), guide.steps.length, "→ goes forward one page");
        const shot = await page.locator(".guide__shot").boundingBox();
        const drag = async (dx, dy) => {
          const x = shot.x + shot.width / 2, y = shot.y + shot.height / 2;
          await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 6 }); await page.mouse.up();
        };
        await drag(Math.min(120, shot.width / 2 - 4), 0);
        assert.equal(await stepNow(page), guide.steps.length - 1, "a swipe to the right goes back a page");
        await drag(-Math.min(120, shot.width / 2 - 4), 0);
        assert.equal(await stepNow(page), guide.steps.length, "a swipe to the left goes forward a page");
        await drag(10, -120);
        assert.equal(await stepNow(page), guide.steps.length, "an upward drag doesn't turn the page");

        // Back to the list, and a link straight to the guide.
        await page.evaluate(() => scrollTo(0, 0));
        await centreTap(page, "#helpBack", touch);
        await page.waitForSelector("#helpGuides:not([hidden]) .help-guide", { timeout: 5000 });
        assert.ok(await page.locator("#helpTopics").isVisible() && await page.locator(".ds-search").isVisible(), "Back leaves the guide for the list, with the search");
        await page.goto(`${base}/help.html#guide-book-a-show`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector("#helpGuideView:not([hidden]) .guide[data-step='1']", { timeout: 15000 });

        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "nothing overflows sideways");
        assert.deepEqual(errors, [], "no page errors");
        assert.deepEqual(outside, [], "the guide loads nothing from outside the app");
        console.log(`PASS ${name}`);
      } catch (error) { failures.push(`${name}: ${error.message}`); console.error(`FAIL ${name}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("guide player: ok");
})();
