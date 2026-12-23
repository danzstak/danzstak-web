"use strict";
// Owner 2026-12-23 ("Text color is off", a photo of his phone): Sigmund's answer was dark words on a dark bubble. His panel sits
// on every page and each page has its own colours for plain text, so this reads what is really drawn: every word in his panel,
// on each kind of page, in the four looks, day and night, at least 4.5:1 against what is behind it.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const PAGES = (process.env.PAGES || "feed.html,booking.html,store.html?manage=1").split(",");
const LOOKS = ["backstage", "afterhours", "zine", "studio"];
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ANSWER = { confidence: "guess", answer: "Open your profile, tap Edit, fill in your name.\n\nThen tap Save.", sources: [{ title: "How do I edit my profile?", url: "https://danzstak.com/help.html" }], cards: [{ kind: "club", title: "Proven Hall", subtitle: "San Francisco", url: "https://proven.example/" }], asksLeftToday: 27 };

function read() {
  const parse = value => { const m = String(value).match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] === undefined ? 1 : m[3] }; };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const light = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const behind = node => { const layers = []; for (let at = node; at; at = at.parentElement) { const c = parse(getComputedStyle(at).backgroundColor); if (c.a) layers.push(c); if (c.a === 1) break; } return layers.reverse().reduce((under, top) => over(top, under), { r: 255, g: 255, b: 255, a: 1 }); };
  const panel = document.querySelector(".sigmund-panel"), bad = []; let words = 0;
  const check = (node, colour, text) => { const under = behind(node), c = over(parse(colour), under), a = light(c), b = light(under), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); words += 1; if (ratio < 4.5) bad.push(`${ratio.toFixed(1)} "${text.slice(0, 30)}" .${node.className} ${colour}`); };
  const walk = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const node = walk.currentNode.parentElement, text = walk.currentNode.textContent.trim(), box = node.getBoundingClientRect(); if (text && box.width > 1 && box.height > 1 && getComputedStyle(node).visibility === "visible") check(node, getComputedStyle(node).color, text); }
  for (const field of panel.querySelectorAll("textarea")) { check(field, getComputedStyle(field).color, "typed words"); check(field, getComputedStyle(field, "::placeholder").color, field.placeholder); }
  return { words, bad };
}

(async () => {
  const browser = await launch(), failures = []; let seen = 0;
  const one = async (file, look, scheme) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, colorScheme: scheme, serviceWorkers: "block" });
    try {
      await context.addInitScript(id => { try { localStorage.setItem("danzstak_look", id); } catch {} }, look);
      const page = await context.newPage();
      await page.route("https://api.danzstak.com/**", route => {
        const at = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": new URL(base).origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" };
        const body = at === "/sigmund" ? { enabled: true, available: true, dailyAsks: 30, asksLeftToday: 28 } : at === "/sigmund/chat" ? ANSWER : at === "/auth/session" ? { authenticated: true, user: { email: "a@example.test" } } : {};
        return route.fulfill({ status: 200, headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
      await page.locator(".sigmund-button").first().waitFor({ state: "attached", timeout: 15000 });
      await page.waitForFunction(() => typeof window.danzstakSigmund?.open === "function" || document.querySelector(".sigmund-button"), null, { timeout: 15000 });
      await page.locator(".sigmund-button").first().evaluate(button => button.click());
      const box = page.locator(".sigmund-form textarea"); await box.waitFor({ state: "visible", timeout: 10000 });
      await box.fill("how far is reno from oakland"); await page.locator(".sigmund-send").evaluate(button => button.click());
      await page.locator(".sigmund-sources a").first().waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(300);
      const result = await page.evaluate(read); seen += result.words;
      assert.ok(result.words >= 8, `${file} ${look} ${scheme}: only ${result.words} words read`);
      if (result.bad.length) failures.push(`${file} · ${look} · ${scheme}: ${result.bad.join("; ")}`);
      if (process.env.SHOT && file.startsWith("feed") && look === "afterhours") await page.screenshot({ path: `${process.env.SHOT}-${scheme}.png` });
    } finally { await context.close(); }
  };
  const jobs = PAGES.flatMap(file => LOOKS.flatMap(look => ["dark", "light"].map(scheme => [file, look, scheme])));
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) { const job = jobs.shift(); await one(...job).catch(error => failures.push(`${job.join(" · ")}: ${error.message.split("\n")[0]}`)); } }));
  await browser.close();
  assert.deepEqual(failures, [], `Sigmund can't be read:\n${failures.join("\n")}`);
  console.log(`Sigmund reads at 4.5:1 or better: ${seen} pieces of text on ${PAGES.length} pages, 4 looks, day and night.`);
})().catch(error => { console.error(error); process.exit(1); });
