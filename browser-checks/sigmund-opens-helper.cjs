"use strict";
// The exact store zip in Chromium: typed to Ask Sigmund, one tap, and Chrome's own side panel is open beside the page with the job in it; the
// page alone can't open it. The form's page then opens in the same tab after Start. Without the extension he says so. 320 to 1280px, four languages.
//   DANZSTAK_CHROMIUM=<path, optional> SHOTS=<folder, optional> node browser-checks/sigmund-opens-helper.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { chromium } = require("playwright");
const { unzipSync } = require("../assets/vendor/fflate-0.8.3.js"), { build } = require("../scripts/build-sigmund-extension.cjs"), root = path.join(__dirname, ".."), shots = process.env.SHOTS || "";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json", ".webp": "image/webp", ".woff2": "font/woff2" };
const exe = process.env.DANZSTAK_CHROMIUM ? { executablePath: process.env.DANZSTAK_CHROMIUM } : { channel: "chromium" }, act = { artistName: "Night Shift", genres: ["Techno"], hometown: "Berlin", shortPitch: "Live techno.", bookingName: "Ana", bookingEmail: "ana@example.com" };
const serve = context => context.route(/^https:\/\//, route => {
  const url = new URL(route.request().url()), headers = { "access-control-allow-origin": "https://danzstak.com", "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" };
  if (url.hostname === "api.danzstak.com") return route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers }) : route.fulfill({ headers, json: url.pathname === "/sigmund/chat" ? { answer: "Harbour Fest takes applications on its own page.", confidence: "checked", sources: [{ kind: "web", title: "Harbour Fest: apply", url: "https://www.harbour.example/apply" }], cards: [], form: "https://www.harbour.example/apply", asksLeftToday: 8 } : url.pathname === "/sigmund" ? { enabled: true, available: true, asksLeftToday: 9 } : {} });
  if (url.hostname === "harbour.example") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Harbour Fest</title><h1>Harbour Fest</h1><form><label>Band name <input id=name></label></form>" });
  const file = path.join(root, decodeURIComponent(url.pathname)); return url.hostname === "danzstak.com" && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" });
});
const ready = async (page, lang) => { await page.addInitScript(code => localStorage.setItem("danzstak_language", code), lang); await page.goto("https://danzstak.com/support.html"); await page.waitForFunction(() => window.danzstakSigmund); await page.evaluate(() => window.danzstakSigmund.open()); await page.locator(".sigmund-send:enabled").waitFor(); };
const ask = async (page, text) => { await page.locator("dialog textarea").first().fill(text); await page.locator(".sigmund-send").click(); };
async function withIt() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sigmund-opens-")), folder = path.join(temp, "extension"), { out } = build();
  for (const [name, bytes] of Object.entries(unzipSync(new Uint8Array(fs.readFileSync(out))))) { const file = path.join(folder, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes); }
  // The festival is allowed beforehand: Chrome's own question for a site can't be answered here.
  const own = path.join(folder, "manifest.json"); fs.writeFileSync(own, JSON.stringify({ ...JSON.parse(fs.readFileSync(own, "utf8")), host_permissions: ["https://harbour.example/*", "https://www.harbour.example/*"] }));
  const context = await chromium.launchPersistentContext(path.join(temp, "profile"), { headless: true, viewport: { width: 1000, height: 800 }, locale: "en", ...exe, args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`] }); context.setDefaultTimeout(12000);
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker"); await serve(context); await worker.evaluate(async act => { await chrome.storage.local.set({ agreed: 13 }); await chrome.storage.session.set({ act }); }, act);
    const panels = () => worker.evaluate(async () => (await chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] })).map(at => at.documentUrl.split("/").pop())), until = async (check, what) => { let list; for (let tries = 0; tries < 60; tries += 1) { list = await panels(); if (check(list)) return list; await new Promise(done => setTimeout(done, 100)); } throw new Error(`${what}: ${list}`); };
    // The page by itself, with no tap: Chrome refuses, and the page hears it. (Nothing is run in the page here: Playwright's own calls count as a tap.)
    const alone = await context.newPage(), heard = []; alone.on("console", line => heard.push(line.text())); await alone.addInitScript(() => { window.addEventListener("message", event => { if (event.data?.type === "danzstak:sigmund-opened") console.log(`opened ${event.data.ok}`); }); window.addEventListener("load", () => setTimeout(() => window.postMessage({ type: "danzstak:sigmund-open", job: "posts" }, location.origin), 300)); });
    await alone.goto("https://danzstak.com/privacy.html"); for (let tries = 0; tries < 50 && !heard.some(line => line.startsWith("opened")); tries += 1) await new Promise(done => setTimeout(done, 100)); assert.ok(heard.includes("opened false"), `never by itself: ${heard}`); assert.deepEqual(await panels(), []); await alone.close();

    const page = await context.newPage(); await ready(page, "en"); await ask(page, "open the ext"); const button = page.locator(".sigmund-helper"); await button.waitFor(); assert.deepEqual(await panels(), [], "not before the tap"); if (shots) await page.screenshot({ path: path.join(shots, "helper-button.png") });
    await button.click(); await until(list => list.includes("posts.html"), "the posts panel"); await page.close(); await until(list => !list.length, "closed with its tab");
    const form = await context.newPage(); await ready(form, "en"); await ask(form, "fill in this form https://harbour.example/apply"); await form.locator(".sigmund-helper").click(); const [at] = await until(list => list.some(name => name.startsWith("panel.html")), "the form panel"); assert.match(at, /^panel\.html\?tab=\d+&to=https%3A%2F%2Fharbour\.example%2Fapply$/); assert.match(form.url(), /support\.html/, "nothing moves before Start");
    // The panel itself, driven over the debugging protocol: Playwright doesn't take a side panel for a page.
    const browser = await context.browser().newBrowserCDPSession(), { targetInfos } = await browser.send("Target.getTargets", {}), target = targetInfos.find(info => info.url.includes("panel.html?tab=")), waiting = new Map(); browser.on("Target.receivedMessageFromTarget", ({ message }) => { const data = JSON.parse(message); waiting.get(data.id)?.(data.result); }); const { sessionId } = await browser.send("Target.attachToTarget", { targetId: target.targetId, flatten: false }); let count = 0;
    const run = async expression => { const id = count += 1, answer = new Promise(done => waiting.set(id, done)); await browser.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true, userGesture: true } }) }); return (await answer).result.value; };
    for (let tries = 0; tries < 50 && !(await run("document.body.innerText")).includes("Start"); tries += 1) await new Promise(done => setTimeout(done, 100)); assert.match(await run("document.body.innerText"), /harbour\.example/, "says where he goes");
    await run('[...document.querySelectorAll("button")].find(node => node.textContent === "Start").click()'); await form.waitForURL("https://harbour.example/apply"); await form.waitForFunction(() => document.getElementById("name")?.value === "Night Shift"); assert.ok((await panels()).some(name => name.startsWith("panel.html")), "still beside the form");
  } finally { await context.close(); fs.rmSync(temp, { recursive: true, force: true }); }
}
async function without() {
  const browser = await chromium.launch(exe);
  try {
    await Promise.all([[320, "fr"], [360, "it"], [390, "en"], [430, "es"], [1280, "en"]].map(async ([width, lang]) => {
      const phone = width < 900, context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block", ...(phone ? { isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36" } : {}) }); context.setDefaultTimeout(12000); await serve(context); const page = await context.newPage(); await ready(page, lang);
      await ask(page, "open the ext"); const said = { en: phone ? "works in Chrome on a computer" : "I can't see my browser helper here", it: "funziona con Chrome su un computer", fr: "marche dans Chrome sur un ordinateur", es: "funciona en Chrome en un ordenador" }[lang]; await page.getByText(said).waitFor(); assert.equal(await page.locator(".sigmund-helper").count(), 0);
      // An ordinary answer has no button without the extension; with it, the form he found has one, and says which site.
      const own = "i want to apply to harbour fest"; await ask(page, own); await page.getByText("Harbour Fest: apply").waitFor(); assert.equal(await page.locator(".sigmund-helper").count(), 0);
      await page.evaluate(() => { document.documentElement.dataset.sigmundOpens = "1"; }); await ask(page, own); await page.locator(".sigmund-helper").waitFor(); await page.getByText("harbour.example", { exact: true }).waitFor(); if (shots) await page.screenshot({ path: path.join(shots, `found-${width}-${lang}.png`) }); await page.evaluate(() => document.querySelector(".sigmund-helper").remove());
      // As it looks with the extension: the button is 44px and fits.
      await page.evaluate(() => { document.documentElement.dataset.sigmundOpens = "1"; }); await ask(page, "open the ext"); const go = page.locator(".sigmund-helper"), box = await (await go.waitFor(), go).boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `${width} ${JSON.stringify(box)}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
      if (shots) await page.screenshot({ path: path.join(shots, `helper-${width}-${lang}.png`) }); await context.close();
    }));
  } finally { await browser.close(); }
}
Promise.all([withIt(), without()]).then(() => console.log("PASS Ask Sigmund opens his extension: one real tap, the side panel with the job, the form in the same tab after Start; never by itself; says so where it isn't")).catch(error => { console.error(error); process.exitCode = 1; });
