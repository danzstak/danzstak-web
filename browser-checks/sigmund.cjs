"use strict";
// Ask Sigmund (spec 51 part 1; owner 2026-12-07: "it could just be sigmunds face and opens to a text box saying ask
// sigmund"). On Mix, the profile and a tool page (the EPK builder) at 320/360/390/430 (touch), 1280 and 1920, English
// and Italian, with the API answered by fixtures:
// - his face sits in the top bar right of the search, 44px, inside the screen, overlapping nothing, and the bar doesn't
//   spill sideways;
// - a centre tap opens the panel to a text box that says "Ask Sigmund" (Italian "Chiedi a Sigmund");
// - a question gets the answer and its sources as links; the ✕, Esc and (on phones) a swipe down close it;
// - a visitor who isn't signed in to Sigmund gets "Sign up free to ask Sigmund", a green 44px link;
// - SIGMUND-DOCS part 1: no paperclip while his docs connector is off; on, a 44px paperclip beside the box at 320-1280,
//   a centre tap opens the file chooser, a PDF and a photo go up with the signed upload and come back answered, a music
//   file is refused in words.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/sigmund");
// Signed uploads go to the media bucket's own host, the one the pages' connect-src already allows.
const MEDIA_HOST = new URL(fs.readFileSync("epk.html", "utf8").match(/connect-src[^;"]*?(https:\/\/[a-z0-9-]+\.s3\.[a-z0-9-]+\.amazonaws\.com)/)[1]).hostname;
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ANSWER = { confidence: "checked", answer: "Send a short, personal email to the booker with your EPK link, two shows you've played and the dates you want.\n\nFollow up once after a week.", sources: [{ title: "How do I pitch a club?", url: "https://danzstak.com/help.html#booking-pitch", kind: "help" }, { title: "Club Example: booking", url: "https://club.example/booking", kind: "web" }],
  cards: [{ kind: "club", title: "Proven Hall With A Very Long Name That Must Not Spill Out Of The Card", subtitle: "San Francisco", url: "https://proven.example/" }, { kind: "shop", title: "Latch-On 12 inch vinyl", subtitle: "Eroticon · $25.00", url: "https://danzstak.com/product.html?id=11111111-1111-4111-8111-111111111111", picture: "https://review.danzstak.test/assets/sigmund-face.jpg" }], asksLeftToday: 29 };

async function centreTap(page, selector) {
  const target = page.locator(selector).first();
  const box = await target.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `${selector} is at least 44px (${JSON.stringify(box)})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await page.evaluate(([px, py, sel]) => Boolean(document.elementFromPoint(px, py)?.closest(sel)), [x, y, selector]), `the centre of ${selector} reaches it`);
  if (page.viewportSize().width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

async function open(browser, { file, width, lang, signedOut = false, memory = null, docs = null }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 760 : 900 }, isMobile: touch, hasTouch: touch, locale: lang, serviceWorkers: "block" });
  await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
  const page = await context.newPage(), errors = [], asked = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "api.danzstak.com") {
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
      // Signed out: the page's own refresh fails too, so its 401 stays a 401.
      if (signedOut && url.pathname === "/auth/refresh") return route.fulfill({ status: 401, headers: cors, body: '{"error":"Authentication required."}' });
      if (memory && url.pathname === "/sigmund/forget") { const sent = JSON.parse(route.request().postData() || "{}"); memory.forgets.push(sent); if (sent.all) { memory.notes = []; memory.history = []; } else memory.notes = memory.notes.filter(n => n.id !== sent.note); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ notes: memory.notes }) }); }
      if (memory && url.pathname === "/sigmund") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30, memory: true, history: memory.history, notes: memory.notes }) });
      if (docs && url.pathname === "/sigmund") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30, files: { perQuestion: 3, perDay: 10, maxBytes: 10485760, maxImageBytes: 5242880, maxPages: 10, leftToday: 10, types: ["application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain", "text/markdown", "text/csv"] } }) });
      if (docs && url.pathname === "/sigmund/upload") { const sent = JSON.parse(route.request().postData() || "{}"); docs.signed.push(sent); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ uploads: sent.files.map((file, n) => ({ key: `users/${"a".repeat(24)}/sigmund/00000000-0000-4000-8000-00000000000${n + 1}.${file.type === "application/pdf" ? "pdf" : "png"}`, url: `https://${MEDIA_HOST}/users/sigmund-upload-${n + 1}?signed` })) }) }); }
      if (docs && url.pathname === "/sigmund/chat") { const sent = JSON.parse(route.request().postData() || "{}"); asked.push(sent); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ answer: "It's a performance offer: a guarantee versus a door split.\n\nThese are suggestions, not legal advice. Have a music lawyer check it before you sign.", sources: [], confidence: "checked", asksLeftToday: 29 }) }); }
      if (url.pathname === "/sigmund") return route.fulfill(signedOut ? { status: 401, headers: cors, body: '{"error":"Authentication required."}' } : { status: 200, headers: cors, body: JSON.stringify({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30 }) });
      if (url.pathname === "/sigmund/chat") { asked.push(JSON.parse(route.request().postData() || "{}")); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(ANSWER) }); }
      return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(url.pathname === "/auth/session" ? { authenticated: true, user: { email: "a@example.test" } } : url.pathname === "/profiles" ? { profile: { memberId: "m1", name: "Night Shift", handle: "nightshift", isOwner: true, cloudProfile: true } } : url.pathname === "/secure-posts" ? { posts: [] } : url.pathname === "/stories" ? { stories: [], reels: [] } : {}) });
    }
    if (docs && url.hostname === MEDIA_HOST) {
      const cors = { "access-control-allow-origin": base, "access-control-allow-methods": "PUT", "access-control-allow-headers": "content-type" };
      if (route.request().method() === "PUT") docs.put.push({ path: url.pathname, type: route.request().headers()["content-type"], bytes: (route.request().postDataBuffer() || Buffer.alloc(0)).length });
      return route.fulfill({ status: 200, headers: cors, body: "" });
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".sigmund-button", { state: "visible", timeout: 15000 });
  await page.waitForTimeout(400);
  return { context, page, errors, asked };
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const file of ["feed.html", "profile.html", "epk.html"]) {
      for (const width of [320, 360, 390, 430, 1280, 1920]) {
        const lang = width === 390 || width === 1280 ? "it-IT" : "en-US", italian = lang.startsWith("it");
        const { context, page, errors, asked } = await open(browser, { file, width, lang });
        const where = `${file} ${width}px ${lang}`;
        // In the bar, right of the search, overlapping nothing, inside the screen.
        const layout = await page.evaluate(() => {
          const button = document.querySelector(".sigmund-button"), bar = button.closest("header"), box = button.getBoundingClientRect();
          const search = bar.querySelector("input.search, .profile-header-search, .ds-top-search-button");
          const overlaps = [...bar.querySelectorAll("a, button, input, form")].filter(node => node !== button && !button.contains(node) && !node.contains(button) && getComputedStyle(node).display !== "none" && node.getClientRects().length)
            .map(node => ({ node, r: node.getBoundingClientRect() })).filter(({ r }) => r.width && r.height && r.left < box.right - 1 && r.right > box.left + 1 && r.top < box.bottom - 1 && r.bottom > box.top + 1).map(({ node }) => node.className || node.tagName);
          const s = search?.getBoundingClientRect();
          // On phones he takes the top bar's SYNC spot at the far right (owner 7 Dec); the bar's SYNC is hidden there.
          const lastIcon = [...bar.querySelectorAll("a, button")].filter(node => getComputedStyle(node).display !== "none" && node.getClientRects().length && !node.closest("dialog"))
            .sort((a, b) => a.getBoundingClientRect().right - b.getBoundingClientRect().right).pop();
          const topSync = [...bar.querySelectorAll(".ds-app-bar-sync")].some(node => getComputedStyle(node).display !== "none");
          return { last: lastIcon === button, topSync, inBar: Boolean(bar), right: box.right, left: box.left, width: box.width, height: box.height, overlaps, afterSearch: s ? box.left >= s.right - 1 : null, spills: document.documentElement.scrollWidth > innerWidth, label: button.getAttribute("aria-label"), text: button.textContent.trim() };
        });
        assert.ok(layout.inBar, `${where}: in the top bar`);
        assert.ok(layout.width >= 44 && layout.height >= 44, `${where}: 44px`);
        assert.ok(layout.left >= 0 && layout.right <= width, `${where}: inside the screen (${layout.left}-${layout.right})`);
        assert.deepEqual(layout.overlaps, [], `${where}: overlaps nothing`);
        assert.notEqual(layout.afterSearch, false, `${where}: right of the search`);
        if (width <= 700) {
          assert.ok(layout.last, `${where}: at the far right, in SYNC's spot`);
          assert.equal(layout.topSync, false, `${where}: the top bar's SYNC steps aside (SYNC stays in the bottom tabs)`);
        }
        assert.equal(layout.spills, false, `${where}: no sideways scroll`);
        assert.equal(layout.text, "", `${where}: just his face`);
        assert.equal(layout.label, italian ? "Chiedi a Sigmund" : "Ask Sigmund");
        if (width === 320 || width === 1280) await page.screenshot({ path: path.join(output, `bar-${file.replace(".html", "")}-${width}.png`), clip: { x: 0, y: 0, width, height: 70 } });
        // Opens to the text box that says Ask Sigmund.
        await centreTap(page, ".sigmund-button");
        await page.waitForSelector(".sigmund-panel[open]");
        await page.waitForFunction(() => document.querySelector(".sigmund-panel").getAnimations().length === 0);
        const box = page.locator("#sigmundInput");
        assert.equal(await box.getAttribute("placeholder"), italian ? "Chiedi a Sigmund" : "Ask Sigmund", `${where}: the text box says Ask Sigmund`);
        const panel = await page.locator(".sigmund-panel").boundingBox();
        if (width < 701) assert.ok(panel.width >= width - 1 && panel.x <= 1, `${where}: the whole screen on a phone`);
        else assert.ok(panel.width <= 440 && panel.x + panel.width >= width - 1, `${where}: beside the page on a computer`);
        const input = await box.boundingBox();
        assert.ok(input.y + input.height <= (await page.viewportSize()).height, `${where}: the text box is on screen`);
        // A question gets the answer with its sources.
        await box.fill(italian ? "Come propongo la band a un club?" : "How do I pitch a club?");
        await centreTap(page, ".sigmund-send");
        await page.waitForSelector(".sigmund-sources a");
        assert.equal(asked.length, 1); assert.equal(asked[0].language, italian ? "it" : "en"); assert.ok(typeof asked[0].timeZone === "string" && asked[0].timeZone.length > 0, `${where}: the phone's time zone goes with the question`);
        assert.equal(await page.locator(".sigmund-sources a").count(), 2);
        assert.equal(await page.locator(".sigmund-sure").count(), 0, `${where}: a checked answer carries no unsure line`);
        assert.equal(await page.locator(".sigmund-sources a").first().getAttribute("href"), "https://danzstak.com/help.html#booking-pitch");
        assert.match(await page.locator(".sigmund-status").textContent(), italian ? /29 domande/ : /29 questions left today/);
        // Part 2: the DanzStak listings he named, as cards: 44px+, inside the panel, DanzStak's own pages open here.
        assert.equal(await page.locator(".sigmund-card").count(), 2, `${where}: two cards`);
        assert.equal(await page.locator(".sigmund-cards .sigmund-sources-title").textContent(), italian ? "Su DanzStak" : "On DanzStak");
        assert.equal(await page.locator(".sigmund-card-kind").first().textContent(), italian ? "Locale" : "Club");
        const cards = await page.evaluate(() => [...document.querySelectorAll(".sigmund-card")].map(node => { const r = node.getBoundingClientRect(), p = node.closest(".sigmund-msg").getBoundingClientRect(); return { h: r.height, inside: r.left >= p.left - 1 && r.right <= p.right + 1, href: node.getAttribute("href"), target: node.target, img: Boolean(node.querySelector("img")) }; }));
        for (const card of cards) { assert.ok(card.h >= 44, `${where}: card 44px`); assert.ok(card.inside, `${where}: card inside the answer`); }
        assert.equal(cards[0].href, "https://proven.example/"); assert.equal(cards[0].target, "_blank");
        assert.equal(cards[1].href, "/product.html?id=11111111-1111-4111-8111-111111111111"); assert.equal(cards[1].target, ""); assert.ok(cards[1].img);
        const linkBox = await page.locator(".sigmund-sources a").first().boundingBox();
        assert.ok(linkBox.height >= 44, `${where}: source links are 44px`);
        if (width === 360 || width === 1280) await page.screenshot({ path: path.join(output, `${file.replace(".html", "")}-${width}-${italian ? "it" : "en"}.png`) });
        // Close: ✕ on every width; Esc on a computer; a swipe down on a phone.
        await centreTap(page, ".sigmund-close-x");
        await page.waitForSelector(".sigmund-panel:not([open])", { state: "attached" });
        await centreTap(page, ".sigmund-button"); await page.waitForSelector(".sigmund-panel[open]");
        assert.equal(await page.locator(".sigmund-msg").count(), 2, `${where}: the conversation is kept in this tab`);
        if (width < 900) {
          const head = await page.locator(".sigmund-head").boundingBox(), x = head.x + head.width / 3, y = head.y + head.height / 2;
          await page.evaluate(([px, py]) => {
            const target = document.elementFromPoint(px, py), touch = (cy) => new Touch({ identifier: 1, target, clientX: px, clientY: cy });
            target.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [touch(py)], changedTouches: [touch(py)] }));
            target.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [touch(py + 120)] }));
          }, [x, y]);
        } else await page.keyboard.press("Escape");
        await page.waitForSelector(".sigmund-panel:not([open])", { state: "attached" });
        assert.deepEqual(errors.filter(message => /sigmund/i.test(message)), [], `${where}: no Sigmund errors`);
        await context.close();
      }
    }
    // Signed out to Sigmund: the teaser and a green Sign up link.
    for (const lang of ["en-US", "it-IT"]) {
      const { context, page } = await open(browser, { file: "epk.html", width: 360, lang, signedOut: true });
      await centreTap(page, ".sigmund-button");
      await page.waitForSelector(".sigmund-join");
      assert.equal(await page.locator(".sigmund-join").textContent(), lang === "it-IT" ? "Iscriviti gratis per chiedere a Sigmund" : "Sign up free to ask Sigmund");
      assert.equal(await page.locator("#sigmundInput").isDisabled(), true);
      const join = await page.locator(".sigmund-join").boundingBox(); assert.ok(join.height >= 44);
      assert.equal(await page.locator(".sigmund-join").evaluate(node => getComputedStyle(node).backgroundColor), "rgb(21, 128, 61)");
      await context.close();
    }
    // Part 3, his memory: the kept chat comes back, the notebook shows the notes, one is forgotten, then everything (two taps).
    for (const lang of ["en-US", "it-IT"]) for (const width of [320, 390, 430]) {
      const italian = lang === "it-IT", where = `memory ${width} ${lang}`;
      const memory = { forgets: [], history: [{ role: "member", text: "How do royalties work?" }, { role: "sigmund", confidence: "guess", text: "Royalties come from copies and plays.", sources: [{ kind: "web", title: "Guide", url: "https://pro.example/guide" }] }], notes: [{ id: "aaaaaaaaaaaa", text: "Plays bass in Night Shift" }, { id: "bbbbbbbbbbbb", text: "Working on a debut EP with a very long note that has to wrap inside the row" }] };
      const { context, page, errors } = await open(browser, { file: "epk.html", width, lang, memory });
      await centreTap(page, ".sigmund-button"); await page.waitForSelector(".sigmund-panel[open]");
      await page.waitForFunction(() => document.querySelector(".sigmund-panel").getAnimations().length === 0);
      await page.waitForFunction(() => document.querySelectorAll(".sigmund-msg").length === 2);
      assert.match(await page.locator(".sigmund-msg").first().textContent(), /royalties/, `${where}: the kept chat is back`);
      // No Dunning-Kruger (Part 21): a guess says so under his words, in the member's language.
      assert.match(await page.locator(".sigmund-msg-sigmund .sigmund-sure-guess").textContent(), /guess|ipotesi|supposition|suposición/i, `${where}: a guess is marked as one`);
      await centreTap(page, ".sigmund-memory-button");
      await page.waitForSelector(".sigmund-memory");
      assert.equal(await page.locator(".sigmund-memory-title").textContent(), italian ? "Cosa ricorda Sigmund" : "What Sigmund remembers");
      assert.equal(await page.locator(".sigmund-note-row").count(), 2);
      assert.equal(await page.locator(".sigmund-form").isVisible(), false, `${where}: the text box steps aside`);
      const spill = await page.evaluate(() => [...document.querySelectorAll(".sigmund-note-row")].some(row => row.scrollWidth > row.clientWidth + 1) || document.documentElement.scrollWidth > innerWidth);
      assert.equal(spill, false, `${where}: notes wrap inside their rows`);
      if (width === 390) await page.screenshot({ path: path.join(output, `memory-${width}-${italian ? "it" : "en"}.png`) });
      await centreTap(page, ".sigmund-note-forget");
      await page.waitForFunction(() => document.querySelectorAll(".sigmund-note-row").length === 1);
      assert.equal(memory.forgets[0].note, "aaaaaaaaaaaa");
      await centreTap(page, ".sigmund-forget-all");
      assert.equal(memory.forgets.length, 1, `${where}: one tap doesn't forget everything`);
      assert.equal(await page.locator(".sigmund-forget-all").textContent(), italian ? "Tocca di nuovo per dimenticare tutto" : "Tap again to forget everything");
      await centreTap(page, ".sigmund-forget-all");
      await page.waitForFunction(() => !document.querySelector(".sigmund-memory") && document.querySelectorAll(".sigmund-msg").length === 0);
      assert.equal(memory.forgets[1].all, true);
      assert.equal(await page.locator(".sigmund-form").isVisible(), true, `${where}: back to an empty chat`);
      assert.deepEqual(errors.filter(message => /sigmund/i.test(message)), [], `${where}: no Sigmund errors`);
      await context.close();
    }
    // SIGMUND-DOCS part 1: off by default (every fixture above has no files in his state): no paperclip.
    {
      const { context, page } = await open(browser, { file: "epk.html", width: 390, lang: "en-US" });
      await centreTap(page, ".sigmund-button"); await page.waitForSelector(".sigmund-panel[open]");
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".sigmund-attach").isVisible(), false, "no paperclip while his docs connector is off");
      await context.close();
    }
    const PDF = Buffer.from("%PDF-1.7\n1 0 obj << /Type /Pages /Count 1 >> endobj\n2 0 obj << /Type /Page /Parent 1 0 R >> endobj\n%%EOF", "latin1");
    const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    for (const [width, lang] of [[320, "en-US"], [360, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
      const italian = lang === "it-IT", where = `docs ${width} ${lang}`, docs = { signed: [], put: [] };
      const { context, page, errors, asked } = await open(browser, { file: "epk.html", width, lang, docs });
      await centreTap(page, ".sigmund-button"); await page.waitForSelector(".sigmund-panel[open]");
      await page.waitForFunction(() => document.querySelector(".sigmund-panel").getAnimations().length === 0);
      await page.waitForSelector(".sigmund-attach", { state: "visible" });
      // Beside the box, 44px, inside the panel, the box still wide enough to type in.
      const row = await page.evaluate(() => {
        const clip = document.querySelector(".sigmund-attach").getBoundingClientRect(), box = document.querySelector("#sigmundInput").getBoundingClientRect(), panel = document.querySelector(".sigmund-panel").getBoundingClientRect();
        return { w: clip.width, h: clip.height, left: clip.right <= box.left + 1, inside: clip.left >= panel.left - 1 && clip.right <= panel.right + 1, box: box.width, label: document.querySelector(".sigmund-attach").getAttribute("aria-label") };
      });
      assert.ok(row.w >= 44 && row.h >= 44, `${where}: the paperclip is 44px`);
      assert.ok(row.left && row.inside, `${where}: beside the box, inside the panel`);
      assert.ok(row.box >= 150, `${where}: the box keeps room to type (${row.box}px)`);
      assert.equal(row.label, italian ? "Allega un file" : "Attach a file");
      // A centre tap opens the file chooser; a music file is refused in words.
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), centreTap(page, ".sigmund-attach")]);
      assert.equal(chooser.isMultiple(), true);
      await chooser.setFiles([{ name: "track.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("ID3") }]);
      await page.waitForFunction(() => /music|musicali/.test(document.querySelector(".sigmund-status").textContent));
      assert.equal(await page.locator(".sigmund-chip").count(), 0, `${where}: no chip for a music file`);
      // A PDF and a photo: two chips, then the question carries them.
      await page.locator(".sigmund-file").setInputFiles([{ name: "offer.pdf", mimeType: "application/pdf", buffer: PDF }, { name: "rider.png", mimeType: "image/png", buffer: PNG }]);
      await page.waitForFunction(() => document.querySelectorAll(".sigmund-chip").length === 2);
      const chips = await page.evaluate(() => [...document.querySelectorAll(".sigmund-chip")].map(chip => { const r = chip.getBoundingClientRect(), p = document.querySelector(".sigmund-panel").getBoundingClientRect(); return { h: r.height, inside: r.left >= p.left - 1 && r.right <= p.right + 1 }; }));
      for (const chip of chips) { assert.ok(chip.h >= 44, `${where}: a chip's remove button is 44px`); assert.ok(chip.inside, `${where}: chips inside the panel`); }
      if (width === 320 || width === 1280) await page.screenshot({ path: path.join(output, `docs-${width}.png`) });
      await page.locator("#sigmundInput").fill(italian ? "È una buona offerta?" : "Is this a good offer?");
      await centreTap(page, ".sigmund-send");
      await page.waitForFunction(() => /not legal advice/.test([...document.querySelectorAll(".sigmund-msg-sigmund .sigmund-text")].map(node => node.textContent).join(" ")));
      assert.deepEqual(docs.signed[0].files.map(file => file.type), ["application/pdf", "image/png"], `${where}: both files signed`);
      assert.deepEqual(docs.put.map(put => put.type), ["application/pdf", "image/png"], `${where}: both files uploaded`);
      assert.ok(docs.put.every(put => put.bytes > 0), `${where}: with their bytes`);
      assert.equal(asked.length, 1); assert.equal(asked[0].files.length, 2, `${where}: the question carries the two keys`);
      assert.ok(asked[0].files.every(key => /^users\/a{24}\/sigmund\//.test(key)), `${where}: the member's own folder`);
      assert.equal(await page.locator(".sigmund-chip").count(), 0, `${where}: the chips clear once sent`);
      assert.deepEqual(errors.filter(message => /sigmund/i.test(message)), [], `${where}: no Sigmund errors`);
      await context.close();
    }
    console.log("PASS Ask Sigmund: his face right of the search, opens to Ask Sigmund, answers with sources, closes, signed-out teaser, remembers and forgets, attaches files");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
