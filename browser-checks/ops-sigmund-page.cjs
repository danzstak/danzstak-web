"use strict";
// Admin → Sigmund → DanzStak's Facebook Page (docs/tasks/86-sigmund-runs-the-page.md). At 320/360/390/430 (touch) and 1280, English and
// Italian (what waits for a yes: French and Spanish too), fixtures only: closed on load; not connected; a post to look at; one tap gives him the Page; what he put up, Take it down in two taps; the
// comments that wait, Done; Pause; why he stopped; hidden for anyone who isn't an owner; 44px, nothing off the screen, no page errors.
// Edge can measure a 44px button as 43.99995: compare to the hundredth of a pixel.
const hundredth = value => Math.round(value * 100) / 100;
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const atRest = require("./at-rest.cjs");
const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ops-sigmund-page");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const SENT = "Riverside Fest in Leeds is looking for bands from the UK. It's free to apply, and the last day is 10 February.", item = (id, reply = false) => ({ id, reply, text: `${SENT} ${id}`, at: "2026-12-26T20:00:00Z", url: `https://www.facebook.com/${id}` });
const OFF = { page: { name: "DanzStak" }, on: false, started: false, done: [], waiting: [] };

async function open(browser, { width, lang, start, status = 200 }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  let state = start;
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" };
    const reply = (data, code = 200) => route.fulfill({ status: code, headers: cors, body: JSON.stringify(data) });
    if (url.hostname === "api.danzstak.com") {
      if (request.method() === "OPTIONS") return reply({});
      if (url.pathname === "/ops/me") return reply({ owner: true });
      if (url.pathname === "/ops/sigmund" && request.method() === "POST") {
        const body = JSON.parse(request.postData() || "{}"); posts.push(body);
        const { example, ...now } = state; state = now;
        if (body.action === "page-try") state = { ...state, example: SENT };
        if (body.action === "page-on") state = { ...state, on: true, started: true, problem: undefined, done: [1, 2, 3, 4, 5, 6].map(n => item(`500_${n}`, n % 2 === 0)), planned: [{ id: "500_71", text: "An old one, planned before he ran the Page.", at: "2027-01-01T09:36:00Z" }], waiting: [{ id: "w1", url: "https://www.facebook.com/500/posts/1?comment_id=1", at: "2026-12-27T20:00:00Z" }, { id: "w2", url: "https://evil.example/", at: "2026-12-27T21:00:00Z" }] };
        if (body.action === "page-drop") state = { ...state, planned: state.planned.filter(one => one.id !== body.id) };
        if (body.action === "page-ok" && body.text === "Too late") return reply({ error: "That comment is gone or already answered.", code: "COMMENT_GONE" }, 409);
        if (["page-ok", "page-skip"].includes(body.action)) state = { ...state, drafts: state.drafts.filter(one => one.id !== body.id) };
        if (body.action === "page-off") state = { ...state, on: false };
        if (body.action === "page-remove") state = { ...state, done: state.done.filter(one => one.id !== body.id) };
        if (body.action === "page-done") state = { ...state, waiting: state.waiting.filter(one => one.id !== body.id) };
        return reply(state);
      }
      if (url.pathname === "/ops/sigmund") return url.searchParams.get("view") === "page" ? reply(state, status) : reply({ enabled: false, switchedAt: "", connectors: [], tasks: [], today: { searches: 0, usd: 0 }, caps: { brave: 400, usd: 15 } });
      return reply({ authenticated: false, error: "Authentication required." }, 401);
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/ops.html#sigmund`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts };
}
async function centreTap(page, locator, touch) {
  const handle = await locator.elementHandle();
  await atRest(handle);
  const at = await handle.evaluate(node => { node.scrollIntoView({ block: "center" }); const r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, ok: Boolean(hit && (hit === node || node.contains(hit))) }; });
  assert.ok(at.ok, "its centre reaches it"); assert.ok(hundredth(at.w) >= 44 && hundredth(at.h) >= 44, `44px: ${at.w}x${at.h}`);
  if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
}
const settle = async (page, test) => { for (let tries = 0; tries < 60; tries += 1) { if (await test()) return true; await page.waitForTimeout(50); } return false; };

async function one(browser, width, lang) {
  const label = `${width}px ${lang}`, touch = width < 900, say = (en, italian) => lang === "it" ? italian : en;
  const wide = async (page, where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: ${where} stays on the screen`);
  const none = await open(browser, { width, lang, start: { ...OFF, page: null } });
  await none.page.waitForSelector("#opsSigPage:not([hidden])"); assert.equal(await none.page.textContent("#opsSigPageSummary"), say("Not connected", "Non collegata"));
  assert.equal(await none.page.locator("#opsSigPageBox a").getAttribute("href"), "/social-pages.html"); assert.equal(await none.page.locator("#opsSigPageBox button").count(), 0); await none.context.close();

  const { context, page, errors, posts } = await open(browser, { width, lang, start: OFF });
  await page.waitForSelector("#opsSigPage:not([hidden])");
  assert.equal(await page.textContent("#opsSigPageTitle"), say("DanzStak's Facebook Page", "La Pagina Facebook di DanzStak")); assert.equal(await page.isVisible("#opsSigPageBody"), false, `${label}: closed on load`);
  await centreTap(page, page.locator("#opsSigPageToggle"), touch); assert.equal(await page.isVisible("#opsSigPageBody"), true);
  const box = page.locator("#opsSigPageBox"), tapOn = name => centreTap(page, box.getByRole("button", { name, exact: true }).first(), touch), shows = async text => assert.ok(await settle(page, async () => (await box.textContent()).includes(text)), `${label}: ${text}`), shot = async name => { if ([320, 390, 1280].includes(width)) await page.locator("#opsSigPage").screenshot({ path: path.join(output, `${name}-${width}-${lang}.png`) }); };
  await tapOn(say("Show me a post first", "Prima mostrami un post")); await shows(say("It isn't on Facebook", "Non è su Facebook")); await shows("Riverside Fest"); await wide(page, "the example"); await shot("first");
  await tapOn(say("Make this Sigmund's Page", "Affida la Pagina a Sigmund")); await shows(say("Waiting for you: 2", "In attesa di te: 2")); await wide(page, "his work"); await shot("on");
  assert.equal(await page.textContent("#opsSigPageSummary"), say("On · Waiting for you: 2", "Attivo · In attesa di te: 2"));
  for (const href of await box.locator("a").evaluateAll(all => all.map(one => one.href))) assert.match(href, /^https:\/\/www\.facebook\.com\//, `${label}: only Facebook opens`);
  for (const node of await box.locator("a, button").all()) assert.ok(hundredth((await node.boundingBox()).height) >= 44, `${label}: 44px`);
  await shows(say("Still planned on this Page: 1", "Ancora in programma su questa Pagina: 1")); await tapOn(say("Take it off", "Toglilo")); await page.waitForTimeout(80); assert.ok(!posts.some(post => post.action === "page-drop"), `${label}: one tap takes nothing off`); await tapOn(say("Tap again. It's gone for good", "Tocca di nuovo. Sparisce per sempre")); assert.ok(await settle(page, async () => !(await box.textContent()).includes("An old one")));
  const rows = () => box.locator(".ops-sig__out-subject").count(); assert.equal(await rows(), 5); await tapOn(say("Show all", "Mostra tutto")); assert.ok(await settle(page, async () => await rows() === 6));
  const had = posts.length; await tapOn(say("Take it down", "Rimuovi")); await page.waitForTimeout(80); assert.equal(posts.length, had, `${label}: one tap takes nothing down`); await wide(page, "the second-tap words");
  await tapOn(say("Tap again to take it down", "Tocca di nuovo per rimuovere")); assert.ok(await settle(page, async () => await rows() === 5));
  await tapOn(say("Done", "Fatto")); await shows(say("Waiting for you: 1", "In attesa di te: 1")); await tapOn(say("Pause", "Pausa")); await shows(say("Start again", "Riavvia"));
  assert.deepEqual(posts, [{ action: "page-try" }, { action: "page-on" }, { action: "page-drop", id: "500_71" }, { action: "page-remove", id: "500_1" }, { action: "page-done", id: "w1" }, { action: "page-off" }]);
  assert.deepEqual(errors, [], label); await context.close();

  const stopped = await open(browser, { width, lang, start: { ...OFF, on: true, started: true, problem: "connect" } }); await stopped.page.waitForSelector("#opsSigPage:not([hidden])");
  assert.match(await stopped.page.textContent("#opsSigPageBox"), lang === "it" ? /collega di nuovo Facebook/ : /connect Facebook again/); await stopped.context.close();

  const other = await open(browser, { width, lang, start: {}, status: 403 }); await other.page.waitForTimeout(300);
  assert.equal(await other.page.isVisible("#opsSigPage"), false, `${label}: hidden for anyone else`); await other.context.close();
  console.log(`ok ${label}`);
}

// What waits for the owner's yes: read, changed, sent with one tap, left out; the reason stands next to the button when it can't go.
const YES = { en: ["Ready for your yes: 3", "Put it up", "Send the answer", "Don't use it", "gone or already answered"], it: ["Pronti per il tuo sì: 3", "Pubblicalo", "Invia la risposta", "Non usarlo", "non c'è più"], fr: ["Prêts pour votre oui : 3", "Le publier", "Envoyer la réponse", "Ne pas l'utiliser", "n'existe plus"], es: ["Listos para tu sí: 3", "Publicarlo", "Enviar la respuesta", "No usarlo", "ya no está"] };
async function waits(browser, width, lang) {
  const label = `${width}px ${lang} drafts`, touch = width < 900, [head, put, send, skip, gone] = YES[lang], at = "2027-01-01T18:00:00Z";
  const drafts = [{ id: "d1", reply: false, text: SENT, at }, { id: "d2", reply: true, text: "Free, right here: https://danzstak.com/gigs.html?src=facebook", comment: "How do I see the open calls? <b>x</b> averyveryveryveryveryveryveryveryverylongwordwithoutanyspaceinit", url: "https://www.facebook.com/500/posts/1?comment_id=1", at }, { id: "d3", reply: true, text: "Yes, many take DJs.", comment: "", url: "https://evil.example/", at }];
  const { context, page, errors, posts } = await open(browser, { width, lang, start: { ...OFF, on: true, started: true, drafts } }); await page.waitForSelector("#opsSigPage:not([hidden])");
  assert.ok((await page.textContent("#opsSigPageSummary")).includes(head), `${label}: told while closed`); await centreTap(page, page.locator("#opsSigPageToggle"), touch);
  const box = page.locator("#opsSigPageBox"), named = name => box.getByRole("button", { name, exact: true }), left = async n => assert.ok(await settle(page, async () => await box.locator("textarea").count() === n), `${label}: ${n} left`);
  await left(3); assert.equal(await box.locator("b").count(), 0); assert.ok((await box.textContent()).includes("<b>x</b>"), "their words stay words"); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: stays on the screen`);
  for (const node of await box.locator("a, button, textarea").all()) assert.ok(hundredth((await node.boundingBox()).height) >= 44, `${label}: 44px`); assert.equal(await box.locator("textarea").first().evaluate(node => getComputedStyle(node).fontSize), "16px");
  for (const href of await box.locator("a").evaluateAll(all => all.map(one => one.href))) assert.match(href, /^https:\/\/www\.facebook\.com\//);
  if (width === 390) await page.locator("#opsSigPage").screenshot({ path: path.join(output, `yes-${width}-${lang}.png`) });
  await box.locator("textarea").nth(1).fill("Too late"); await centreTap(page, named(send).first(), touch); assert.ok(await settle(page, async () => (await box.textContent()).includes(gone)), `${label}: says why`); await left(3);
  await box.locator("textarea").nth(1).fill("My own words"); await centreTap(page, named(send).first(), touch); await left(2); await centreTap(page, named(put), touch); await left(1); await centreTap(page, named(skip), touch); await left(0);
  assert.deepEqual(posts, [{ action: "page-ok", id: "d2", text: "Too late" }, { action: "page-ok", id: "d2", text: "My own words" }, { action: "page-ok", id: "d1", text: SENT }, { action: "page-skip", id: "d3" }]); assert.deepEqual(errors, [], label); await context.close(); console.log(`ok ${label}`);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  // The two parts side by side: each waits mostly for the page, not for the machine.
  try {
    await Promise.all([
      (async () => { for (const width of [320, 360, 390, 430, 1280]) await Promise.all(["en", "it"].map(lang => one(browser, width, lang))); })(),
      ...Object.keys(YES).map(async lang => { for (const width of [320, 360, 390, 430, 1280]) await waits(browser, width, lang); })
    ]);
  }
  finally { await browser.close(); }
  console.log("DanzStak's Facebook Page in Admin: ok (320/360/390/430/1280, English and Italian)");
})().catch(error => { console.error(error); process.exit(1); });
