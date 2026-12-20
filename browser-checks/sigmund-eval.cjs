"use strict";
// Admin → Sigmund → The listing test (finder.md Part 24; infrastructure/auth-api/sigmund-eval.mjs). At 320/360/390/430
// (touch) and 1280, English and Italian, with the API answered by fixtures:
// - the card sits right after Backlinks, with its title, note and Run the test (44px, its centre reaches it);
// - one tap sends nothing; the second asks for the questions, then each question in turn with the run's date, one
//   quiet retry for a failed one, then save; the line says how many were answered and names the ones that weren't;
// - nothing overflows sideways, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/sigmund-eval");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
async function open(browser, { width, lang }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  let gets = 0;
  const tries = {};
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), address = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
    const reply = (data, status = 200) => route.fulfill({ status, headers: cors, body: JSON.stringify(data) });
    if (address.hostname === "api.danzstak.com") {
      if (address.pathname === "/ops/sigmund/eval") {
        if (request.method() === "GET") { gets += 1; return reply({ ids: [1, 2, 3], pass: 50, date: "2026-12-19" }); }
        const body = JSON.parse(request.postData() || "{}");
        posts.push(body);
        if (body.action === "save") return reply({ saved: "sigmund-eval/2026-12-19.json", date: "2026-12-19", answered: 2, missing: [3] });
        tries[body.id] = (tries[body.id] || 0) + 1;
        if (body.id === 3 || (body.id === 2 && tries[2] === 1)) return reply({ error: "That didn't work." }, 502);
        return reply({ id: body.id, date: "2026-12-19", answered: true });
      }
      if (address.pathname === "/sigmund/outreach") return reply({ on: false, drafts: [], counts: {}, totals: {}, brake: "", caps: {}, today: {}, rules: {} });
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
  return { context, page, errors, posts, gets: () => gets };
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
      const { context, page, errors, posts, gets } = await open(browser, { width, lang });
      await page.waitForSelector("#opsSigEval:not([hidden])");
      assert.ok(await page.evaluate(() => { const order = [...document.querySelectorAll("#opsSigmund > *")].map(node => node.id); return order.indexOf("opsSigEval") === order.indexOf("opsSigOut") + 1; }), `${label}: right after Backlinks`);
      assert.equal(await page.$eval("#opsSigEvalTitle", node => node.textContent), it ? "Il test delle risposte" : "The listing test");
      assert.match(await page.$eval("#opsSigEvalNote", node => node.textContent), it ? /50 su 55 per 7 volte di fila è la sufficienza/ : /50 of 55 on 7 runs in a row is a pass/);
      const run = "#opsSigEvalRun";
      assert.equal(await page.$eval(run, node => node.textContent), it ? "Avvia il test" : "Run the test");
      assert.ok(await page.$eval(run, node => { const r = node.getBoundingClientRect(); return r.height >= 44 && r.width >= 44; }), `${label}: Run the test is 44px`);
      // One tap sends nothing.
      await centreTap(page, run, touch);
      assert.equal(await page.$eval(run, node => node.textContent), it ? "Tocca di nuovo per avviare il test" : "Tap again to run the test");
      await page.waitForTimeout(150);
      assert.equal(gets() + posts.length, 0, `${label}: one tap sends nothing`);
      await centreTap(page, run, touch);
      await page.waitForFunction(() => /Saved|Salvato/.test(document.getElementById("opsSigEvalState").textContent));
      assert.deepEqual(posts.map(body => [body.action, body.id ?? null, body.date]), [["question", 1, "2026-12-19"], ["question", 2, "2026-12-19"], ["question", 2, "2026-12-19"], ["question", 3, "2026-12-19"], ["question", 3, "2026-12-19"], ["save", null, "2026-12-19"]], `${label}: each question in turn, one retry, then save`);
      assert.equal(await page.$eval("#opsSigEvalState", node => node.textContent), it ? "Salvato: 2 di 3 con risposta. Ora li valuta Claude. Senza risposta: 3." : "Saved: 2 of 3 answered. Claude grades them next. Not answered: 3.");
      assert.equal(await page.$eval(run, node => node.disabled), false, `${label}: ready to run again`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no sideways scroll`);
      if (width === 320 || width === 390 || width === 1280) await (await page.$("#opsSigEval")).screenshot({ path: path.join(output, `card-${width}-${lang}.png`) });
      assert.deepEqual(errors, [], `${label}: no page errors`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Admin → Sigmund → The listing test: 320–1280, en+it: after Backlinks, 44px, second tap runs, one retry, saved line names the missing.");
})().catch(error => { console.error(error); process.exit(1); });
