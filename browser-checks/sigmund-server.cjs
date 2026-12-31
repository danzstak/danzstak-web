"use strict";
// Sigmund on the band's laptop, run from the phone (docs/tasks/88-sigmund-server-link.md). Fixtures only, no server and no real laptop.
// The phone page at 320/360/390/430 (touch) and 1280, and the app's own window at 900 and 1280, in all four languages: every state, 44px, nothing off the
// screen, Stop and Start send the right thing, removing takes two taps, day and night, no page errors. The real app on real Windows is sigmund-server.yml.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), { chromium } = require("playwright");
const base = "https://review.danzstak.test", output = path.resolve("docs/screenshots/sigmund-server"), hundredth = value => Math.round(value * 100) / 100;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
require(path.resolve("assets/sigmund-server-words.js")); const WORDS = globalThis.sigmundServer.WORDS;
const ago = seconds => new Date(Date.now() - seconds * 1000).toISOString(), list = ["opened", "back", "stop_phone", "start_laptop", "paired"].map((kind, n) => ({ kind, at: ago(600 * (n + 1)) }));
const NONE = { state: "none", band: "The Very Long Band Name Collective", laptop: "", list: [] }, ON = { state: "on", band: NONE.band, laptop: "BACKSTAGE-LAPTOP-01", at: ago(900), by: "phone", on: true, rev: 4, seenAt: ago(5), closed: false, list };
const serve = (route, file) => fs.existsSync(file) && !fs.statSync(file).isDirectory() ? route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" });

async function fits(page, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: stays on the screen`);
  for (const node of await page.locator("button:visible, a:visible, input:visible").all()) { const box = await node.boundingBox(); assert.ok(hundredth(box.height) >= 44 && hundredth(box.width) >= 44, `${label}: 44px, ${box.width}x${box.height}`); }
}
const OWN = "https://sigmund.danzstak.com";
async function phone(browser, width, lang) {
  const say = (key, values = {}) => WORDS[lang][key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ""), label = `phone ${width}px ${lang}`, touch = width < 900, posts = [], errors = []; let state = NONE, status = 200;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, hasTouch: touch, isMobile: touch, serviceWorkers: "block" }); await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const left = []; let waits = [{ id: "500_71", text: "An old post nobody remembered.", at: "2027-01-01T09:36:00.000Z" }];
  await context.route("**/*", route => {
    const request = route.request(), url = new URL(request.url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" }, reply = (data, code = 200) => route.fulfill({ status: code, headers, body: JSON.stringify(data) });
    if (url.hostname === "api.danzstak.com") {
      if (url.pathname === "/sigmund/chat" && request.method() === "POST") { const job = JSON.parse(request.postData()).facebook; left.push(job); if (job.action === "cancel") waits = waits.filter(one => one.id !== job.id); return reply({ coming: waits }); }
      if (request.method() === "OPTIONS") return reply({}); if (status !== 200) return reply({ code: "NO" }, status); if (request.method() !== "POST") return reply(state);
      const body = JSON.parse(request.postData()); posts.push(body);
      if (body.action === "code") return reply({ ...state, code: "K7MP4RWX", until: ago(-600) });
      if (body.action === "stop") state = { ...state, state: "stopping", on: false, by: "phone", at: ago(0), rev: 5 };
      if (body.action === "start") state = { ...state, state: "on", on: true, at: ago(0), rev: 6 };
      if (["posts-back", "posts-leave"].includes(body.action)) state = { ...state, posts: null };
      if (body.action === "remove") state = { ...NONE, list }; return reply(state);
    }
    return url.origin === base ? serve(route, path.join(process.cwd(), decodeURIComponent(url.pathname))) : route.abort();
  });
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message)); page.on("console", line => { if (/Content Security Policy/.test(line.text()) && !/frame-ancestors/.test(line.text())) errors.push(line.text()); });
  const has = async text => page.locator("#srvMain", { hasText: text }).waitFor({ timeout: 12000 }).catch(() => assert.fail(`${label}: shows "${text}"`)), tap = name => { const node = page.getByRole("button", { name, exact: true }); return touch ? node.tap() : node.click(); };
  const shot = name => ["en", "it"].includes(lang) && [320, 390, 1280].includes(width) ? page.screenshot({ path: path.join(output, `phone-${name}-${width}-${lang}.png`), fullPage: true }) : null;
  const next = async (now, text) => { state = now; await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await has(text); await fits(page, `${label} ${text}`); };
  await page.goto(`${base}/sigmund-server.html`); await has(say("newTitle")); await fits(page, label); await shot("new");
  await tap(say("getCode")); await has("K7MP-4RWX"); await fits(page, `${label} code`); await shot("code");
  await next(ON, say("onLine")); await shot("on"); assert.equal(await page.textContent("#srvBand"), say("for", { band: ON.band })); assert.equal(await page.locator(".srv-list li").count(), 5);
  await tap(say("stop")); await has(say("stoppingLine")); await fits(page, `${label} stopping`);
  await next({ ...state, state: "stopped" }, say("stopLine")); await shot("stopped"); await tap(say("start")); await has(say("onLine"));
  await next({ ...ON, state: "checking", seenAt: ago(30) }, say("checkLine")); await shot("checking"); await next({ ...ON, state: "offline", seenAt: ago(900) }, say("offPhone")); await shot("offline"); await next({ ...ON, state: "offline", on: false, seenAt: ago(900) }, say("noAnswer")); assert.equal(await page.getByRole("button", { name: say("getCode"), exact: true }).count(), 1, "a code is right there after a new install"); await shot("no-signal-code"); await tap(say("getCode")); await has("K7MP-4RWX"); await fits(page, `${label} code after a new install`); await shot("no-signal-code-shown"); await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(150); await has("K7MP-4RWX");
  await next({ ...ON, closed: true }, say("closedLine")); await next({ ...ON, state: "held", by: "himself" }, say("heldLine")); await shot("held"); assert.equal(await page.getByRole("button", { name: say("start"), exact: true }).count(), 0, `${label}: only DanzStak lifts it`);
  // One Stop: while his posts are still coming off he doesn't say that nothing goes out; what isn't his is said; started again he asks once.
  const off = { ...ON, state: "stopped", on: false }; await next({ ...off, posts: { held: 0, left: 0, working: true } }, say("postsWait")); assert.equal(await page.locator("#srvMain", { hasText: say("stopLine") }).count(), 0, `${label}: not said before it is true`);
  await next({ ...off, posts: { held: 2, left: 1, working: false } }, say("postsLeft1")); assert.equal(await page.locator("#srvMain", { hasText: say("stopLine") }).count(), 0, `${label}: one still goes up`); await has(say("postsKeptN", { n: 2 })); await shot("posts-off"); await tap(say("leftShow")); await has("An old post nobody remembered."); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, label); await tap(say("leftOff")); assert.deepEqual(left.map(job => job.action), ["coming"], `${label}: one tap takes nothing off`); await tap(say("leftSure")); await has(say("leftNone")); assert.deepEqual(left.at(-1), { action: "cancel", id: "500_71" }); assert.equal(await page.getByRole("button", { name: say("backN"), exact: true }).count(), 0, `${label}: asked only once he is started`);
  await next({ ...ON, rev: 7, posts: { held: 1, left: 0, working: false } }, say("held1")); await tap(say("leave1")); await page.locator("#srvMain", { hasText: say("held1") }).waitFor({ state: "detached" }); await next({ ...ON, rev: 8, posts: { held: 2, left: 0, working: false } }, say("heldN", { n: 2 })); await shot("posts-ask"); await tap(say("backN")); await page.locator("#srvMain", { hasText: say("heldN", { n: 2 }) }).waitFor({ state: "detached" });
  await next({ ...ON, rev: 9 }, say("onLine")); const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor); await tap(say("light")); assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), before, `${label}: day and night`); await shot("other-light");
  await tap(say("remove")); assert.equal(posts.filter(one => one.action === "remove").length, 0, `${label}: one tap removes nothing`); await tap(say("removeAgain")); await has(say("newTitle"));
  assert.deepEqual(posts, [{ action: "code" }, { action: "stop" }, { action: "start", rev: 5 }, { action: "code" }, { action: "posts-leave" }, { action: "posts-back", language: lang }, { action: "remove" }]);
  // His icon: the phone's own steps, once, and nothing about it when he was opened from his icon.
  assert.equal(await page.getByRole("button", { name: say("home"), exact: true }).count(), 0, `${label}: only on a phone he can sit on`);
  const android = await browser.newContext({ viewport: { width, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: "block", userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" }); let code = 200; await android.addInitScript(([name, inside]) => { try { localStorage.setItem("danzstak_language", name); } catch {} const real = matchMedia; window.matchMedia = query => /standalone/.test(query) ? { matches: inside, addEventListener() {} } : real.call(window, query); }, [lang, true]);
  await android.route("**/*", route => { const url = new URL(route.request().url()); if (url.hostname === "api.danzstak.com") return route.fulfill({ status: code, headers: { "access-control-allow-origin": route.request().headers().origin || base, "access-control-allow-credentials": "true" }, json: code === 200 ? ON : {} }); return url.pathname === "/feed.html" ? route.fulfill({ status: 200, contentType: "text/html", body: "chat" }) : [base, OWN].includes(url.origin) ? serve(route, path.join(process.cwd(), url.pathname)) : url.origin === "https://danzstak.com" ? route.fulfill({ status: 200, contentType: "text/html", body: "DanzStak" }) : route.abort(); });
  const held = await android.newPage(); await held.goto(`${base}/sigmund-server.html`); const put = held.getByRole("button", { name: say("home"), exact: true }), go = held.getByRole("link", { name: say("home"), exact: true }); await go.waitFor(); assert.equal(await go.getAttribute("href"), `${OWN}/sigmund-server.html`, `${label}: he is put on the phone from his own address`); await fits(held, `${label} home`); if (["en", "it"].includes(lang) && width === 390) await held.screenshot({ path: path.join(output, `phone-home-${width}-${lang}.png`), fullPage: true });
  await held.goto(`${base}/sigmund-server.html?app=1`); await held.getByRole("button", { name: say("stop"), exact: true }).waitFor(); assert.equal(await go.count(), 0, `${label}: opened from his icon`); code = 403; await held.goto(`${base}/sigmund-server.html?app=1&again`); await held.waitForURL(`${base}/feed.html#ask-sigmund`);
  // His own address, "its own app" (owner, 28 Dec 2026): he is there without DanzStak's back arrow, signs in and comes back there. Opened as the app he doesn't ask to be put on the phone.
  code = 200; await held.goto(`${OWN}/sigmund-server.html?app=1`); await held.getByRole("button", { name: say("stop"), exact: true }).waitFor(); assert.deepEqual([await held.locator("#srvBack").count(), await put.count(), await go.count()], [0, 0, 0], `${label}: his own app`); await fits(held, `${label} own app`); if (lang === "en" && width === 390) await held.screenshot({ path: path.join(output, `phone-own-app-${width}.png`) });
  code = 401; await held.reload(); await held.getByText(say("signIn")).waitFor(); assert.equal(await held.locator("#srvMain a").getAttribute("href"), "https://api.danzstak.com/auth/login?next=%2Fsigmund-app"); await held.goto(`${OWN}/epk.html`); await held.waitForURL("https://danzstak.com/epk.html");
  code = 200; await android.addInitScript(() => { window.matchMedia = () => ({ matches: false, addEventListener() {} }); }); await held.goto(`${OWN}/sigmund-server.html`); await put.waitFor(); await fits(held, `${label} own address`); await put.tap(); await held.getByRole("status").getByText(say("homeMenu")).waitFor(); await fits(held, `${label} own address steps`); await android.close();
  status = 401; await page.reload(); await has(say("signIn")); assert.equal(await page.locator("#srvMain a").getAttribute("href"), "https://api.danzstak.com/auth/login?next=%2Fsigmund-server.html"); await fits(page, `${label} signed out`);
  status = 403; await page.reload(); await has(say("notOpen")); assert.deepEqual(errors, [], label); await context.close();
}
async function laptop(browser, width, lang) {
  const say = key => WORDS[lang][key], label = `laptop ${width}px ${lang}`, errors = [], context = await browser.newContext({ viewport: { width, height: 700 }, serviceWorkers: "block" });
  await context.addInitScript(code => {
    try { localStorage.setItem("danzstak_language", code); } catch {} window.asked = []; window.now = { state: "pair", band: "", by: "", at: "", list: [], removed: false, starts: true }; window.said = "code";
    window.__TAURI__ = { core: { invoke: async (name, given) => { if (name !== "shown") window.asked.push([name, given?.code || ""]); if (name === "pair") return window.said; if (name === "stop") window.now = { ...window.now, state: "stopped", by: "laptop" }; if (name === "start") window.now = { ...window.now, state: "on" }; if (name === "startup") window.now = { ...window.now, starts: true }; return window.now; } } };
  }, lang);
  const ui = path.resolve("apps/sigmund-server/ui"); await context.route("**/*", route => { const name = decodeURIComponent(new URL(route.request().url()).pathname), file = path.join(ui, name === "/" ? "index.html" : name); return serve(route, /^\/(fonts\/|sigmund-server)/.test(name) ? path.resolve("assets", `.${name}`) : file); });
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message)); await page.goto(`${base}/`);
  const has = text => page.locator("#main", { hasText: text }).waitFor({ timeout: 8000 }).catch(() => assert.fail(`${label}: shows "${text}"`)), press = key => page.getByRole("button", { name: say(key), exact: true }).click(), be = async (now, key) => { await page.evaluate(given => { window.now = { ...window.now, ...given }; }, now); await has(say(key)); await fits(page, `${label} ${key}`); };
  const shot = name => ["en", "it"].includes(lang) ? page.screenshot({ path: path.join(output, `laptop-${name}-${width}-${lang}.png`) }) : null;
  await has(say("pairTitle")); await fits(page, label); await page.fill("#code", "k7mp-4rwx"); await shot("pair"); await press("pair"); await has(say("wrong")); assert.equal(await page.inputValue("#code"), "k7mp-4rwx", `${label}: what they typed stays`);
  for (const [answer, key] of [["signal", "noNet"], ["vault", "noVault"], ["closed", "closedNow"]]) { await page.evaluate(value => { window.said = value; }, answer); await press("pair"); await has(say(key)); }
  await be({ state: "on", band: "Demo Band", at: ago(600), list }, "onLine"); await press("stop"); await has(say("stopLaptop")); await shot("stopped"); await press("start"); await has(say("onLine")); await shot("on");
  await be({ starts: false }, "startOff"); await shot("not-at-start"); await press("startOn"); await page.locator("#main", { hasText: say("startOff") }).waitFor({ state: "detached", timeout: 8000 });
  await be({ state: "waiting" }, "waitLine"); await be({ state: "offline" }, "offLaptop"); await shot("offline"); await be({ state: "closed" }, "closedLine"); await be({ state: "held", by: "himself" }, "heldLine"); await shot("held"); assert.equal(await page.locator("#main button").count(), 0, `${label}: only DanzStak lifts it`);
  await be({ state: "pair", band: "", removed: true, list: [] }, "removed"); assert.deepEqual(await page.evaluate(() => window.asked.map(one => one[0])), ["pair", "pair", "pair", "pair", "stop", "start", "startup"]); assert.deepEqual(errors, [], label); await context.close();
}
(async () => {
  fs.mkdirSync(output, { recursive: true }); const browser = await launch(), langs = ["en", "it", "fr", "es"];
  try { for (const width of [320, 360, 390, 430, 1280]) await Promise.all(langs.map(lang => phone(browser, width, lang))); for (const width of [900, 1280]) await Promise.all(langs.map(lang => laptop(browser, width, lang))); }
  finally { await browser.close(); }
  console.log("Sigmund's laptop link: ok (phone page 320/360/390/430/1280, the app's window 900/1280, four languages)");
})().catch(error => { console.error(error); process.exit(1); });
