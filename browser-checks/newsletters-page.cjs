"use strict";
// NEWS part 3: newsletters.html at 320/360/390/430 with touch, English and Italian.
// - an artist sees their own writer, the accounts that can send for them, takes one off on the second tap, and adds
//   one by @username (a bad @username is refused on the page, the server's refusal is shown);
// - a label sees the artists that added it, writes to one in that artist's name (the send carries `for`), and stops
//   sending for an artist on the second tap;
// - nobody yet: one line and a link to make an EPK; signed out: Log In;
// - the Menu has a Newsletters row; 44px targets, centre taps, readable, no sideways scroll, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".webp": "image/webp" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const output = path.resolve("docs/screenshots/newsletters");
const artistA = "22222222-2222-4222-8222-222222222222", artistB = "33333333-3333-4333-8333-333333333333", label = "44444444-4444-4444-8444-444444444444";
const WORDS = {
  en: { title: "Newsletters", own: "Your list", who: "Who can send for you", takeOff: "Take off", again: "Tap again to take off", add: "Add", bad: "Type their @username.", forTitle: "Artists you send for", writeFor: "Write to Eroticon's fans", stop: "Stop sending for Eroticon", stopAgain: "Tap again to stop", empty: "When an artist adds your @username, you can write to their fans here.", login: "Log In", sendTo: "Send to 3 fans", sendAgain: "Tap again to send to 3", nobody: "Nobody on DanzStak has that @username.", by: "Sent by Sleeping Dragon Records." },
  it: { title: "Newsletter", own: "La tua lista", who: "Chi può inviare per te", takeOff: "Togli", again: "Tocca di nuovo per togliere", add: "Aggiungi", bad: "Scrivi il suo @nomeutente.", forTitle: "Artisti per cui invii", writeFor: "Scrivi ai fan di Eroticon", stop: "Smetti di inviare per Eroticon", stopAgain: "Tocca di nuovo per smettere", empty: "Quando un artista aggiunge il tuo @nomeutente, puoi scrivere ai suoi fan da qui.", login: "Accedi", sendTo: "Invia a 3 fan", sendAgain: "Tocca di nuovo per inviare a 3", nobody: "Nessuno su DanzStak ha quel @nomeutente.", by: "Inviata da Sleeping Dragon Records." }
};

async function open(browser, { width, locale, who }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage(), errors = [], calls = [];
  const state = { senders: [{ userId: label, name: "Sleeping Dragon Records", handle: "sleepingdragon", addedAt: "2026-12-08T10:00:00Z" }], sendsFor: [{ artistId: artistA, act: "Eroticon", addedAt: "x" }, { artistId: artistB, act: "Def Nettle", addedAt: "x" }] };
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
    const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET,POST", "access-control-allow-headers": "content-type" };
    const reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
    const body = request.postData() ? JSON.parse(request.postData()) : null;
    calls.push({ method, path: p, query: url.search, body });
    if (who === "out") return reply({ error: "Sign in first." }, 401);
    const view = () => who === "artist" ? { artist: true, senders: state.senders, sendsFor: [], freeArtists: 3, maxSenders: 5 } : who === "label" ? { artist: false, senders: [], sendsFor: state.sendsFor, freeArtists: 3, maxSenders: 5 } : { artist: false, senders: [], sendsFor: [], freeArtists: 3, maxSenders: 5 };
    if (p === "/fans/senders" && method === "GET") return reply(view());
    if (p === "/fans/senders" && method === "POST") {
      if (body.add === "nobody") return reply({ error: "Nobody on DanzStak has that @username." }, 404);
      if (body.add) state.senders = [...state.senders, { userId: "55555555-5555-4555-8555-555555555555", name: "Night Agency", handle: body.add, addedAt: "x" }];
      if (body.remove) state.senders = state.senders.filter(s => s.userId !== body.remove);
      if (body.leave) state.sendsFor = state.sendsFor.filter(a => a.artistId !== body.leave);
      return reply(view());
    }
    if (p === "/fans/newsletter" && method === "GET") {
      const forId = url.searchParams.get("for");
      return reply({ fans: 3, last: who === "artist" ? { id: "x", subject: "s", status: "sent", total: 3, sent: 3, bounced: 0, complained: 0, byName: "Sleeping Dragon Records" } : null, nextAt: "", perDay: 2000, ...(forId ? { act: forId === artistA ? "Eroticon" : "Def Nettle" } : {}) });
    }
    if (p === "/fans/newsletter" && method === "POST" && body.action === "signoff") return reply({ signoff: body.signoff });
    if (p === "/fans/newsletter" && method === "POST") return reply({ last: { id: "y", subject: body.subject, status: "sent", total: 3, sent: 3, bounced: 0, complained: 0 }, nextAt: "2026-12-09T10:00:00Z" });
    return reply({});
  });
  await page.goto(`${base}/newsletters.html`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, calls };
}

async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  // The kit's press scale (0.97) can still be running from the tap before, so the size is read from layout.
  const height = await locator.evaluate(node => node.offsetHeight);
  assert.ok(box && height >= 44, `${label}: 44px target (${height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `${label}: nothing covers its centre`);
  await page.touchscreen.tap(x, y);
}
const luminance = rgb => { const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const nums = c => (String(c).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
async function readable(locator, label) {
  const [fg, bg] = await locator.evaluate(node => { let n = node, back = "rgba(0, 0, 0, 0)"; while (n && /rgba\(0, 0, 0, 0\)|transparent/.test(back)) { back = getComputedStyle(n).backgroundColor; n = n.parentElement; } return [getComputedStyle(node).color, back]; });
  assert.ok(ratio(nums(fg), nums(bg)) >= 4.5, `${label}: readable (${fg} on ${bg})`);
}
async function noOverflow(page, label) { const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(over <= 0, `${label}: no sideways scroll (${over}px)`); }

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const [lang, locale] of [["en", "en-US"], ["it", "it-IT"]]) {
      const w = WORDS[lang];
      for (const width of [320, 360, 390, 430]) {
        const tag = `${width} ${lang}`;
        // The artist.
        {
          const { context, page, errors, calls } = await open(browser, { width, locale, who: "artist" });
          await page.getByRole("heading", { name: w.who }).waitFor();
          assert.equal((await page.locator("#newsTitle").textContent()).trim(), w.title, `${tag}: title`);
          await page.getByRole("heading", { name: w.own }).waitFor();
          await page.locator(".news__writer .ds-fan-news-last", { hasText: w.by }).waitFor();
          assert.equal(await page.locator(".news__row").count(), 1);
          // The sign-off (owner: "every newsletter from eroticon says Peace & Happiness - Love & Friendliness").
          {
            const field = page.locator("#dsFanNewsSignoff");
            await field.fill("Peace & Happiness - Love & Friendliness");
            const box = await field.boundingBox(); assert.ok(box.height >= 44, `${tag}: sign-off field 44px (${box.height})`);
            const save = page.getByRole("button", { name: lang === "it" ? "Salva la firma" : "Save sign-off" });
            assert.ok((await save.boundingBox()).height >= 44, `${tag}: Save sign-off 44px`);
            await centreTap(page, save, `${tag} Save sign-off`);
            await page.locator(".ds-fan-news-signoff .ds-fan-join-status", { hasText: lang === "it" ? "Firma salvata" : "Sign-off saved" }).waitFor();
            const posted = calls.find(c => c.method === "POST" && c.path === "/fans/newsletter" && c.body?.action === "signoff");
            assert.ok(posted && posted.body.signoff.includes("Love & Friendliness"), `${tag}: sign-off saved to the server`);
            await noOverflow(page, `${tag} sign-off`);
          }
          await readable(page.locator(".news__name").first(), `${tag} sender name`);
          await readable(page.locator(".news__note").first(), `${tag} note`);
          const takeOff = page.getByRole("button", { name: w.takeOff });
          await centreTap(page, takeOff, `${tag} Take off`);
          await page.getByRole("button", { name: w.again }).waitFor();
          assert.equal(calls.filter(c => c.method === "POST" && c.body?.action !== "signoff").length, 0, `${tag}: one tap doesn't take off`);
          await centreTap(page, page.getByRole("button", { name: w.again }), `${tag} Take off again`);
          await page.locator(".news__row").first().waitFor({ state: "detached" });
          const input = page.locator("#newsAddHandle");
          await input.fill("a b");
          await centreTap(page, page.getByRole("button", { name: w.add, exact: true }), `${tag} Add`);
          await page.locator("#newsStatus", { hasText: w.bad }).waitFor();
          await input.fill("@nobody");
          await centreTap(page, page.getByRole("button", { name: w.add, exact: true }), `${tag} Add nobody`);
          await page.locator("#newsStatus", { hasText: w.nobody }).waitFor();
          await page.locator("#newsAddHandle").fill("@nightagency");
          await centreTap(page, page.getByRole("button", { name: w.add, exact: true }), `${tag} Add agency`);
          await page.locator(".news__handle", { hasText: "@nightagency" }).waitFor();
          assert.ok(calls.some(c => c.body?.add === "nightagency"), `${tag}: the @ is taken off before it goes`);
          await noOverflow(page, `${tag} artist`);
          if (width === 390) await page.screenshot({ path: path.join(output, `artist-${width}-${lang}.png`), fullPage: true });
          assert.deepEqual(errors, [], `${tag}: no page errors`);
          await context.close();
        }
        // A label.
        {
          const { context, page, errors, calls } = await open(browser, { width, locale, who: "label" });
          await page.getByRole("heading", { name: w.forTitle }).waitFor();
          assert.equal(await page.locator(".news__card").count(), 2, `${tag}: both artists`);
          const write = page.getByRole("button", { name: w.writeFor });
          await centreTap(page, write, `${tag} Write for`);
          const card = page.locator(".news__card").first();
          await card.locator("input[id^=dsFanNewsSubject]").fill("New record");
          await card.locator("textarea").fill("Out Friday.");
          await centreTap(page, card.getByRole("button", { name: w.sendTo }), `${tag} Send`);
          await centreTap(page, card.getByRole("button", { name: w.sendAgain }), `${tag} Send again`);
          await card.locator(".ds-fan-news-last").first().waitFor();
          const sent = calls.find(c => c.method === "POST" && c.path === "/fans/newsletter");
          assert.equal(sent?.body?.for, artistA, `${tag}: sent in Eroticon's name`);
          assert.ok(calls.some(c => c.path === "/fans/newsletter" && c.query.includes(artistB)), `${tag}: each artist's own count`);
          await centreTap(page, page.getByRole("button", { name: w.stop }), `${tag} Stop`);
          await centreTap(page, page.getByRole("button", { name: w.stopAgain }), `${tag} Stop again`);
          await page.waitForFunction(() => document.querySelectorAll(".news__card").length === 1);
          assert.ok(calls.some(c => c.body?.leave === artistA), `${tag}: leaves Eroticon`);
          await noOverflow(page, `${tag} label`);
          if (width === 390) await page.screenshot({ path: path.join(output, `label-${width}-${lang}.png`), fullPage: true });
          assert.deepEqual(errors, [], `${tag}: no page errors`);
          await context.close();
        }
        // Nobody yet, and signed out.
        for (const who of ["none", "out"]) {
          const { context, page, errors } = await open(browser, { width, locale, who });
          if (who === "none") {
            await page.locator(".news__note", { hasText: w.empty }).waitFor();
            const link = page.locator('a[href="epk.html"]'); const box = await link.boundingBox();
            assert.ok(box.height >= 44, `${tag}: EPK link 44px`);
          } else {
            const login = page.locator("#newsSignIn"); await login.waitFor();
            assert.equal((await login.textContent()).trim(), w.login);
            assert.ok((await login.boundingBox()).height >= 44, `${tag}: Log In 44px`);
          }
          await noOverflow(page, `${tag} ${who}`);
          assert.deepEqual(errors, [], `${tag}: no page errors`);
          await context.close();
        }
      }
    }
    assert.ok(fs.readFileSync("feed.html", "utf8").includes('href="newsletters.html" id="menuNewsLink"'), "Menu row");
    // Owner 27 Dec 2026: "The signal and newsletters should go together and name it press": the Menu row sits under
    // Press, with The Signal. The HQ dashboard still lists it with the other tools (owner 9 Dec).
    { const feed = fs.readFileSync("feed.html", "utf8"), press = feed.indexOf("Press · for everybody"), account = feed.indexOf(">Account<"), row = feed.indexOf('id="menuNewsLink"');
      assert.ok(press > 0 && row > press && row < account, "Newsletters is in the Press section of the Menu");
      assert.ok(fs.readFileSync("assets/artist-hq.js", "utf8").includes('["Newsletters", "newsletters.html"]'), "Newsletters is a Music HQ tool"); }
    console.log("Newsletters page passed at 320/360/390/430 in English and Italian.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
