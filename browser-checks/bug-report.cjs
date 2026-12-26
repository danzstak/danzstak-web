"use strict";
// Tell us what's broken (G7). Opens Mix's Menu at 320/360/390/430 (touch) and 1280, English and Italian, with the API
// answered by fixtures, and checks:
// - the Menu row is there, 44px, in the member's language, and a centre tap opens the kit sheet;
// - Send waits for a part and at least 10 characters;
// - what reaches /support-tickets: category "technical", a "Broken: <part> · …" subject, the member's words, then the
//   details (part, page without its query string, app version, device, language, screen), never the query string's token;
// - the thanks line after a ticket, the 10-minute line after a 429, no sideways scroll, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const root = path.resolve(".");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/bug-report");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const L = {
  "en-US": { row: "Tell us what's broken", part: "SYNC", thanks: "Thanks! We got it.", again: "You sent one a moment ago. Try again in 10 minutes." },
  "it-IT": { row: "Dicci cosa non va", part: "SYNC", thanks: "Grazie! L'abbiamo ricevuta.", again: "Ne hai appena mandata una. Riprova tra 10 minuti." }
};

// Waits until no CSS transition moves the element or anything around it: the kit sheet slides up after it is attached and
// a tapped kit button springs back from scale(.97), so a box read mid-move can sit off the screen or under 44px.
async function stopped(locator) {
  await locator.evaluate(node => new Promise(resolve => {
    const until = Date.now() + 5000;
    const moving = () => document.getAnimations().some(a => a instanceof CSSTransition && a.playState === "running" && a.effect?.target?.contains(node));
    const check = () => (moving() && Date.now() < until ? requestAnimationFrame(check) : resolve());
    check();
  }));
}

async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  await stopped(locator);
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, `${label}: at least 44px tall (${box && box.height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `${label}: nothing covers its centre`);
  if (page.viewportSize().width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch(), failures = [];
  try {
    for (const lang of ["en-US", "it-IT"]) for (const width of [320, 360, 390, 430, 1280]) {
      if (lang === "it-IT" && ![360, 1280].includes(width)) continue;
      const name = `${lang} ${width}px`, touch = width < 900, words = L[lang];
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: touch, hasTouch: touch, locale: lang, serviceWorkers: "block" });
      await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
      const page = await context.newPage(), errors = [], tickets = [];
      let busy = width === 430; // 430px: the server says one was sent in the last 10 minutes
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.hostname === "api.danzstak.com") {
          const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
          if (url.pathname === "/support-tickets" && route.request().method() === "POST") {
            tickets.push(JSON.parse(route.request().postData() || "{}"));
            if (busy) { busy = false; return route.fulfill({ status: 429, headers: cors, body: '{"error":"A support request was already submitted recently."}' }); }
            return route.fulfill({ status: 201, headers: cors, body: '{"ticketId":"abcdef0123456789abcdef01","emailed":true}' });
          }
          return route.fulfill({ status: 200, headers: cors, body: "{}" });
        }
        if (url.origin !== base) return route.fulfill({ status: 404, body: "" });
        const file = path.join(root, decodeURIComponent(url.pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      try {
        // The phone tab bar's Menu tab opens feed.html?view=feed&menu=1 (app-tabs.js); the token checks the query never travels.
        await page.goto(`${base}/feed.html?view=feed${touch ? "&menu=1" : ""}&token=secret123`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => window.danzstakBugReport && window.danzstakSheet, null, { timeout: 15000 });
        // Since 26 Dec 2026 the row sits in the Menu's "Help & legal" group (owner: "bundle"): open it the way a member does.
        const group = page.locator("details.menu-group:has(#menuBugReport) > summary");
        await group.scrollIntoViewIfNeeded();
        await centreTap(page, group, `${name} Help & legal group`);
        await page.waitForFunction(() => { const row = document.getElementById("menuBugReport"); return row && row.getBoundingClientRect().height > 0; }, null, { timeout: 10000 });
        const row = page.locator("#menuBugReport");
        await page.waitForFunction(text => document.querySelector("#menuBugReport .menu-label")?.textContent.trim() === text, words.row, { timeout: 10000 });
        await centreTap(page, row, `${name} Menu row`);
        await page.locator(".ds-sheet.is-open .bug-report").waitFor({ timeout: 5000 }); // is-open starts the slide (two frames after the sheet is attached)
        assert.equal(await page.locator(".ds-sheet__title").last().textContent(), words.row, `${name}: sheet title`);
        const send = page.locator(".bug-report button[type=submit]");
        assert.equal(await send.isDisabled(), true, `${name}: Send waits for a part and words`);
        await centreTap(page, page.locator(`.bug-report__part[data-part="sync"]`), `${name} SYNC chip`);
        assert.equal(await page.locator(`.bug-report__part[data-part="sync"]`).getAttribute("aria-checked"), "true");
        await page.locator(".bug-report textarea").fill("short");
        assert.equal(await send.isDisabled(), true, `${name}: under 10 characters stays off`);
        await page.locator(".bug-report textarea").fill("The call screen shows a letter instead of her photo.");
        assert.equal(await send.isDisabled(), false, `${name}: Send on`);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 0, `${name}: no sideways scroll (${overflow}px)`);
        // The words and the label never overlap (the kit's floating label once sat on them).
        const overlap = await page.evaluate(() => { const a = document.querySelector(".bug-report__field .bug-report__label").getBoundingClientRect(), b = document.querySelector(".bug-report__text").getBoundingClientRect(); return a.bottom > b.top + 1; });
        assert.equal(overlap, false, `${name}: the label sits above the box`);
        await page.waitForTimeout(400); // let the sheet finish sliding in before the picture
        if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `bug-report-${lang.slice(0, 2)}-${width}.png`) });
        await centreTap(page, send, `${name} Send`);
        if (width === 430) {
          await page.waitForFunction(text => document.querySelector(".bug-report__status")?.textContent === text, words.again, { timeout: 5000 });
          await centreTap(page, send, `${name} Send again`);
        }
        await page.waitForFunction(text => document.querySelector(".bug-report__done")?.textContent === text, words.thanks, { timeout: 5000 });
        const ticket = tickets.at(-1);
        assert.equal(ticket.category, "technical");
        assert.match(ticket.subject, /^Broken: SYNC · The call screen shows a letter/);
        assert.ok(ticket.subject.length <= 120);
        assert.match(ticket.message, /^The call screen shows a letter instead of her photo\.\n\n--- Sent with Tell us what's broken ---\nPart: SYNC\nPage: \/feed\.html\nApp: [^\n]+\nDevice: [^\n]+\nLanguage: [a-z]{2}[^\n]*\nScreen: \d+x\d+$/, `${name}: the ticket's details (${JSON.stringify(ticket.message)})`);
        assert.ok(!/secret123|token=/.test(ticket.message), `${name}: no query string or token in the ticket`);
        assert.ok(ticket.message.length >= 20 && ticket.message.length <= 5000, `${name}: within the route's 20-5,000 characters`);
        assert.deepEqual(errors, [], `${name}: no page errors`);
      } catch (error) { failures.push(`${name}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("PASS browser-checks/bug-report.cjs (Menu row, sheet, Send rules, the ticket's details without the query string, thanks and the 10-minute line; 320/360/390/430/1280, en+it, centre taps).");
})();
