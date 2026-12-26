// The landing page on a phone in four languages: its words, and a tap on Sign Up before the box is ticked.
const { chromium } = require("playwright"), http = require("node:http"), fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".avif": "image/avif", ".webp": "image/webp" };
const server = http.createServer((request, response) => {
  const name = decodeURIComponent(request.url.split("?")[0]), file = path.join(__dirname, "..", name === "/" ? "index.html" : name);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { response.writeHead(404).end(); return; }
  response.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
});
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const words = { "en-US": ["Sign Up", "Tick this box first, then tap Sign Up."], "it-IT": ["Iscriviti", "Prima spunta questa casella, poi tocca Iscriviti."], "fr-FR": ["S'inscrire", "Coche d'abord cette case, puis touche S'inscrire."], "es-ES": ["Regístrate", "Marca primero esta casilla y luego toca Regístrate."] };
const english = /Get booked|What it is|Forgot password|Read our|I have read|Required to|Social Networking|What DanzStak is|All rights/;
(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`, browser = await launch();
  try {
    await Promise.all(Object.entries(words).map(async ([locale, [signUp, hint]]) => {
      for (const width of [320, 360, 390, 430]) {
        const context = await browser.newContext({ locale, viewport: { width, height: 800 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
        const page = await context.newPage(), headers = { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, accepted = [];
        await page.route(/^https:/, route => {
          const url = route.request().url();
          if (url.includes("/auth/session")) return route.fulfill({ status: 401, headers, json: {} });
          if (url.includes("/signup/status")) return route.fulfill({ status: 200, headers, json: { open: true, left: 9 } });
          if (url.includes("/auth/legal-acceptance")) { if (route.request().method() === "POST") accepted.push(1); return route.fulfill({ status: 201, headers, json: {} }); }
          if (url.includes("/auth/signup")) return route.fulfill({ status: 200, contentType: "text/html", body: "sign-up form" });
          return route.abort();
        });
        const at = `${locale} ${width}px`;
        await page.goto(origin + "/"); await page.locator("#signupPlaces:not([hidden])").waitFor();
        const button = page.locator("#signupBtn");
        assert.equal((await button.innerText()).trim(), signUp, at);
        if (locale !== "en-US") assert.doesNotMatch(await page.evaluate(() => document.body.innerText), english, `${at}: English left on the page`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${at}: no sideways scroll`);
        // Sign Up is on the first phone screen, above the install buttons and the longer text (25 Dec 2026: it sat 1,100 px down).
        const place = await button.evaluate(node => { const top = q => document.querySelector(q).getBoundingClientRect().top, box = node.getBoundingClientRect(); return { bottom: box.bottom + scrollY, colour: getComputedStyle(node).backgroundColor, tick: top("#legalAgreement") + scrollY, apps: top(".app-downloads") + scrollY, trust: top(".trust-promise") + scrollY }; });
        assert.ok(place.bottom <= 560, `${at}: Sign Up is on the first screen (${Math.round(place.bottom)}px)`);
        assert.ok(place.tick <= 640, `${at}: so is the box to tick (${Math.round(place.tick)}px)`);
        assert.ok(place.apps > place.tick && place.trust > place.tick, `${at}: install buttons and the longer text come after`);
        assert.equal(place.colour, "rgb(21, 128, 61)", `${at}: Sign Up is the green button`);
        const tap = async () => { await button.scrollIntoViewIfNeeded(); const box = await button.boundingBox(); assert.ok(box.height >= 38); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); };
        await tap();
        assert.equal(await page.locator("#legalHint").innerText(), hint, at);
        assert.ok(await page.locator("#legalAgreement").evaluate(node => { const box = node.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }), `${at}: the box is on screen`);
        assert.equal(accepted.length, 0, "nothing is sent before the tick");
        if (process.env.SHOTS && width === 390) await page.screenshot({ path: `${process.env.SHOTS}/${locale}-asked.png` });
        await page.locator("#legalAgreement").check();
        assert.equal(await page.locator(".needs-tick").count(), 0);
        await tap(); await page.waitForURL(/auth\/signup/);
        assert.equal(accepted.length, 1, at);
        await context.close();
      }
    }));
    console.log("Landing sign-up check passed: four languages at 320, 360, 390 and 430px.");
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
