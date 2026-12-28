"use strict";
// Setting Sigmund up, nine screens, on the phone page and in the laptop's window (docs/tasks/89-sigmund-server-setup.md). The real server module answers over a
// stand-in table and a made-up band; no web, no mail. 320/360/390/430 (touch), 1280, and the window at 900: 44px, nothing off the screen, what is typed stays,
// Stop on every screen, the other end follows, and the end says what was sent and what isn't built yet.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), { chromium } = require("playwright");
const base = "https://review.danzstak.test", output = path.resolve("docs/screenshots/sigmund-server-setup"), BAND = "11111111-1111-4111-8111-111111111111", hundredth = value => Math.round(value * 100) / 100;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
require(path.resolve("assets/sigmund-server-words.js")); const WORDS = globalThis.sigmundServer.WORDS, standIn = require("../apps/sigmund-server/test/stand-in.cjs"), band = require("../apps/sigmund-server/test/band.cjs");
const serve = (route, file) => fs.existsSync(file) && !fs.statSync(file).isDirectory() ? route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" });

async function run(browser, M, { width, lang, phone, full = false, email, kit = false }) {
  const say = (key, values = {}) => WORDS[lang][key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ""), label = `${phone ? "phone" : "laptop"} ${width}px ${lang}`, touch = phone && width < 900, errors = [], notes = [], table = standIn(), main = phone ? "#srvMain" : "#main";
  const week = require("../apps/sigmund-server/test/week.cjs")(), service = M.createSigmundMachine({ work: week.work, store: M.createMachineStore({ db: table.db, commands: table.commands, tableName: "T" }), setup: band({ notes, ...(kit ? { facebook: "", old: true, kit: [{ id: "kit1", name: "Wrecking Hymn", label: "", published: true }] } : {}), ...(email === undefined ? {} : { email }) }), authenticate: async event => event.who || null, isOwner: async () => false, isOpen: () => true, bandName: async () => "", lockdownLevel: async () => 0, corsHeaders: () => ({}), allowedOrigin: () => true });
  const asPhone = async body => { const got = await service.handle({ who: BAND, headers: { origin: "https://danzstak.com" }, body: body && JSON.stringify(body) }, body ? "POST" : "GET", "/machine"); return { status: got.statusCode, data: JSON.parse(got.body) }; };
  const code = (await asPhone({ action: "code" })).data.code, { token } = JSON.parse((await service.handle({ headers: {}, body: JSON.stringify({ code, name: "BACKSTAGE" }) }, "POST", "/machine/pair")).body);
  const asLaptop = async (route, body) => JSON.parse((await service.handle({ headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) }, "POST", route)).body), beat = () => asLaptop("/machine/beat", { version: "0.2.0", boot: "boot-0001" }); await beat();
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 760 }, hasTouch: touch, isMobile: touch, serviceWorkers: "block" }); await context.addInitScript(given => { try { localStorage.setItem("danzstak_language", given); localStorage.setItem("danzstak_server_look", "day"); } catch {} }, lang);
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message)); page.on("console", line => { if (/Content Security Policy/.test(line.text()) && !/frame-ancestors/.test(line.text())) errors.push(line.text()); });
  if (phone) await context.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" };
    if (url.hostname !== "api.danzstak.com") return url.origin === base ? serve(route, path.join(process.cwd(), decodeURIComponent(url.pathname))) : route.abort();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 200, headers, body: "{}" }); const got = await asPhone(request.method() === "POST" ? JSON.parse(request.postData()) : null); return route.fulfill({ status: got.status, headers, body: JSON.stringify(got.data) }).catch(() => {});
  });
  else {
    const shown = now => ({ starts: true, state: now.held ? "held" : now.on ? "on" : "stopped", band: now.band, by: now.by, at: now.at, list: now.list, removed: false, setup: now.setup });
    await context.exposeFunction("app", async (name, given) => { if (name === "work") return week.work(BAND, given.job); if (name === "stop") return shown(await asLaptop("/machine/beat", { stop: true })); if (name === "start") return shown(await asLaptop("/machine/beat", { start: (await beat()).rev })); if (name === "setup") { const now = await asLaptop("/machine/setup", given.answer); return { now: shown(now), problem: now.problem || now.code || "" }; } return shown(await beat()); });
    await context.addInitScript(() => { window.__TAURI__ = { core: { invoke: (name, given) => window.app(name, given) } }; }); const ui = path.resolve("apps/sigmund-server/ui");
    await context.route("**/*", route => { const name = decodeURIComponent(new URL(route.request().url()).pathname); return serve(route, /^\/(fonts\/|sigmund-server|photo-fix)/.test(name) ? path.resolve("assets", `.${name}`) : path.join(ui, name === "/" ? "index.html" : name)); });
  }
  const has = (text, more = "") => page.locator(`${main}${more}`, { hasText: text }).first().waitFor({ timeout: 15000 }).catch(async () => assert.fail(`${label}: shows "${text}", not "${(await page.textContent(main)).slice(0, 300)}"`)), node = name => page.locator(main).getByRole("button", { name, exact: true }), tap = async (name, n = 0) => touch ? node(name).nth(n).tap() : node(name).nth(n).click();
  const fits = async where => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label} ${where}: stays on the screen`);
    for (const one of await page.locator("button:visible, a:visible, input:visible, textarea:visible").all()) { const box = await one.boundingBox(); if (box) assert.ok(hundredth(box.height) >= 44 && hundredth(box.width) >= 44, `${label} ${where}: 44px, ${box.width}x${box.height} ${(await one.textContent()).slice(0, 40)}`); }
    assert.doesNotMatch(await page.innerText(main), /\{|\}|undefined|null|NaN/, `${label} ${where}: every word is there`);
  };
  let screens = 0; const screen = async (step, key, name = `${step}`) => { await has(say(key), " h1"); await fits(`screen ${name}`); if (step) { assert.ok((await page.textContent(main)).includes(say("s_of", { n: step })), `${label}: ${step} of 9`); assert.equal(await node(say("stop")).count(), 1, `${label}: Stop on screen ${name}`); } screens += 1; if (lang === "en" && [320, 390, 900].includes(width) || lang !== "en" && width === 390) await page.screenshot({ path: path.join(output, `${phone ? "phone" : "laptop"}${kit ? "-kit" : ""}-${name}-${width}-${lang}.png`), fullPage: true }); };
  await page.goto(phone ? `${base}/sigmund-server.html` : `${base}/`); await screen(1, "s1h");

  if (full) { // the ways off the straight road
    await tap(say("next")); assert.equal((await asPhone()).data.setup.step, 1, `${label}: nothing typed, nothing sent`); await page.fill(`${main} input`, "Nobody Here"); await tap(say("next")); await screen(2, "s2paste", "2-none"); await page.fill(`${main} input`, "not a link"); await tap(say("s2look")); await has(say("e_LINK"), " [role=alert]"); assert.equal(await page.inputValue(`${main} input`), "not a link", `${label}: what they typed stays`); await tap(say("back"));
    await screen(1, "s1h", "1-again"); await page.fill(`${main} input`, "half a na"); await page.waitForTimeout(phone ? 4600 : 1600); assert.equal(await page.inputValue(`${main} input`), "half a na", `${label}: a look in between wipes nothing`);
    await tap(say("stop")); if (phone) { await has(say("stoppingLine")); await beat(); } await has(say("stopSetup")); await fits("stopped"); await tap(say("start")); await screen(1, "s1h", "1-started");
  }
  await page.fill(`${main} input`, "Wrecking Hymn"); await tap(say("next")); await screen(2, "s2h");
  if (full) { await tap(say("no")); await screen(2, "s2h2", "2-other"); await tap(say("back")); await screen(2, "s2h", "2-back"); }
  await tap(say("yes")); await screen(3, "s3done"); await tap(say("next")); if (kit) { await screen(4, "s4have"); await tap(say("s4use", { name: "Wrecking Hymn" })); } else { await screen(4, "s4none"); await tap(say("s4go")); } await screen(5, "s5h");
  assert.ok(await node(say("next")).isDisabled(), `${label}: an answer for each`); await tap(say("s5yes")); await tap(say("s5no"), 1); await fits("socials answered"); await tap(say("next")); await screen(6, "s6h");
  // The press kit they picked is on the screen, and says so; with a new one, only the web's facts are.
  assert.equal(await page.locator(`${main} .srv-field`, { hasText: say("s6kit") }).count(), kit ? 4 : 0, `${label}: what came from the press kit says so`); if (kit) assert.deepEqual([await page.inputValue(`${main} [name=bio]`), await page.inputValue(`${main} [name=sound]`), await page.inputValue(`${main} [name=email]`)], ["Two people, one very loud room.", "Sludge metal, Doom", "book@wrecking-hymn.example"]);
  assert.equal(await page.inputValue(`${main} [name=town]`), "Oakland, California"); if (full) { await page.fill(`${main} [name=email]`, "nope"); await tap(say("s5yes")); await has(say("e_EMAIL"), " [role=alert]"); assert.equal(await page.inputValue(`${main} [name=email]`), "nope"); } await page.fill(`${main} [name=email]`, "booking@wrecking-hymn.example"); await page.fill(`${main} [name=bio]`, "Two people, one room."); await tap(say("s5yes")); await screen(7, "s7h");
  assert.equal(await page.locator(`${main} a`, { hasText: say("s7connect") }).count(), phone && kit ? 1 : 0, `${label}: Facebook is connected on the phone, and nothing offers Instagram`); await has(say("s7ig")); await tap(say(kit ? "s7skip" : "next")); await screen(8, "s8h"); assert.equal(await page.locator(".srv-mode").first().getAttribute("aria-pressed"), "true", `${label}: Ask me first is already picked`); assert.ok(await page.locator(".srv-mode").nth(1).isDisabled(), `${label}: Run it for me isn't open yet`); await has(say("m_soon"));
  // The other end sees the same screen, and an answer there moves this one.
  const other = (await asPhone()).data.setup; assert.equal(other.step, 8); await asPhone({ action: "setup", do: "back", step: 8, turn: other.turn }); await screen(7, "s7h", "7-from-the-other-end"); await tap(say(kit ? "s7skip" : "next")); await screen(8, "s8h", "8-again"); await tap(say("next")); await screen(9, "s9h");
  await has(say(email === null ? "n_none" : "n_sent", { to: "booking@wrecking-hymn.example" })); assert.equal(notes.length, email === null ? 0 : 1); await has(say("s9soon")); assert.ok(await page.locator(`${main} .srv-list li > span:only-child`).evaluateAll(spans => spans.length > 0 && spans.every(span => span.getBoundingClientRect().width > span.parentElement.clientWidth * .9)), `${label}: a plan line without a date uses the whole row`);
  assert.equal(await page.getByText(say("p_coming"), { exact: true }).count(), kit ? 1 : 0, `${label}: an old record isn't called news`);
  if (email !== null) { await tap(say("n_read")); await has("this isn't the band"); await fits("the note"); await tap(say("s9see")); } await tap(say("s9go")); await has(say(phone ? "c_today" : "w_many")); await fits("set up"); screens += 1; if (lang === "en") await page.screenshot({ path: path.join(output, `${phone ? "phone" : "laptop"}${kit ? "-kit" : ""}-set-up-${width}-en.png`), fullPage: true });
  if (phone) {
    assert.equal(await page.getByRole("button", { name: say("change", { name: say("m_run") }) }).count(), 0, `${label}: no switch to what isn't open`); await page.reload(); await has(say("c_today")); await tap(say("w_more"));
    await tap(say("redo")); assert.equal((await asPhone()).data.setup.step, 9, `${label}: one tap starts nothing over`); await tap(say("redoAgain")); await screen(1, "s1h", "1-over"); await tap(say("next")); await screen(2, "s2h", "2-over"); await page.reload(); await has(say("nextMore", { n: 1 })); await fits("carry on"); await tap(say("carry")); await screen(2, "s2h", "2-carried-on");
  }
  assert.deepEqual(errors, [], label); await context.close(); return screens;
}
(async () => {
  fs.mkdirSync(output, { recursive: true }); const M = await import("../infrastructure/auth-api/sigmund-machine.mjs"), browser = await launch(), langs = ["en", "it", "fr", "es"]; let screens = 0;
  try {
    const all = async jobs => { for (const n of await Promise.all(jobs.map(job => run(browser, M, job)))) screens += n; };
    await all(langs.map(lang => ({ width: 320, lang, phone: true, full: lang === "en" }))); await all(langs.map(lang => ({ width: 390, lang, phone: true })));
    await all([{ width: 360, lang: "it", phone: true, email: null, kit: true }, { width: 430, lang: "fr", phone: true, kit: true }, { width: 1280, lang: "en", phone: true, kit: true }, { width: 320, lang: "es", phone: true, kit: true }, { width: 390, lang: "en", phone: true, kit: true }]); await all(langs.map(lang => ({ width: 900, lang, phone: false, full: lang === "en" })));
  } finally { await browser.close(); }
  console.log(`Setting Sigmund up: ok (${screens} screens; phone page 320/360/390/430/1280, the laptop's window 900, four languages)`);
})().catch(error => { console.error(error); process.exit(1); });
