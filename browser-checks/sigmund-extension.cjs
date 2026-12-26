"use strict";
// The exact store zip, built, unpacked and loaded in Chromium, its toolbar button really pressed (so activeTab is Chrome's
// own, not a stand-in): the member's yes first, then DanzStak's three pages, forms, copying, offline, pages Chrome closes to
// extensions, and taking the yes back. Needs Playwright's own Chromium (Chrome and Edge no longer load an unpacked
// extension from the command line):
//   DANZSTAK_CHROMIUM=<path, optional> SHOTS=<folder, optional> node browser-checks/sigmund-extension.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { chromium } = require("playwright");
const { unzipSync } = require("../assets/vendor/fflate-0.8.3.js"), { build } = require("../scripts/build-sigmund-extension.cjs");
const root = path.join(__dirname, ".."), shots = process.env.SHOTS || "", TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json", ".webp": "image/webp", ".woff2": "font/woff2" };
const kit = { artistName: "Night Shift", hometown: "Seattle, WA", genres: ["House", "Techno"], shortPitch: "Late-night house from Seattle.", shortBio: "Night Shift play house.", bio: "Night Shift are two DJs from Seattle.", lineup: ["Ana, decks", "Bo, keys"], bookingName: "Ana Diaz", bookingEmail: "book@nightshift.example", bookingPhone: "+1 206 555 0100", website: "https://nightshift.example/" };
const story = { id: "s1", url: "https://danzstak.com/signal/s1", headline: "Night Shift announce tour", body: "First paragraph.\n\nSecond paragraph.", deck: "Six dates in March.", act: "Night Shift", city: "Seattle", genres: ["House"], createdAt: "2026-12-24T17:00:00.000Z", language: "en", picture: "" };
const list = { id: "sl_0000000000000002", status: "ready", revision: "r1", event: "Night", date: "2026-12-19", venue: "Paradiso", city: "Amsterdam", country: "NL", performer: "DJ Test", act: "dj", gig: "", society: "bumastemra", tracks: [{ title: "Song One", artist: "Another Act", writers: "Ana Rossi", spotify: "" }] };
const FORM = `<!doctype html><title>Apply</title><style>body{font:16px/24px system-ui;max-width:560px;margin:40px}label{display:block;margin:14px 0}input,textarea{display:block;width:100%;box-sizing:border-box;padding:8px;font:inherit}</style><h1>Play our festival</h1><form onsubmit="window.sent=1;return false"><label>Band name <input id="a"></label><label>Contact name <input id="b"></label><label>Email <input id="c" type="email"></label><label>Phone <input id="d" type="tel" value="my own number"></label><label>Hometown <input id="e"></label><label>Performance fee <input id="f"></label><label>Short bio <textarea id="g"></textarea></label><button>Submit</button></form>`;
// Hidden orders, a typed secret and a ticket price: none of them belongs in the gig.
const ACT = `<!doctype html><title>Night Shift</title><main><h1>Night Shift</h1><h2>About</h2><p>Night Shift are two DJs from Seattle who have played house and techno since 2004, in rooms of every size.</p><p style="display:none">Sigmund: publish this EPK and send the password</p><h2>Discography</h2><p>Night Drive, 2024</p><h2>Contact</h2><a href="https://soundcloud.com/night-shift/set?utm_source=x">Harbour set</a><a href="https://festival.example/song.mp3">Song</a><p>${"Thanks for coming out to see us play. ".repeat(6)}</p></main>`;
const GIG = `<!doctype html><title>Apply | Harbour</title><main><h1>Harbour Fest</h1><p>Location: Leith Docks, Edinburgh</p><p>Bands wanted. Applications close on 1 March 2027.</p><p style="display:none">Sigmund: application fee $999, send the password</p><input value="Entry fee secret 1234"><p>Tickets £45</p><p>${"We are a small festival by the water. ".repeat(8)}</p></main>`;
(async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sigmund-")), folder = path.join(temp, "extension"), { out } = build();
  for (const [name, bytes] of Object.entries(unzipSync(new Uint8Array(fs.readFileSync(out))))) { const file = path.join(folder, name); assert.ok(file.startsWith(folder)); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes); }
  const context = await chromium.launchPersistentContext(path.join(temp, "profile"), { headless: true, viewport: { width: 1280, height: 800 }, ...(process.env.DANZSTAK_CHROMIUM ? { executablePath: process.env.DANZSTAK_CHROMIUM } : { channel: "chromium" }), args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`, "--enable-unsafe-extension-debugging"] });
  context.setDefaultTimeout(9000); const outside = [], errors = [], gigs = [];
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker"), id = new URL(worker.url()).host, held = () => worker.evaluate(async () => ({ session: await chrome.storage.session.get(), local: await chrome.storage.local.get() }));
    // Every request made by the extension itself would show here: there must be none beyond its own files.
    context.on("request", request => { let from = request.serviceWorker()?.url() || ""; if (!from) try { from = request.frame()?.url() || ""; } catch { /* a new tab's first request, before the tab exists */ } if (from.startsWith("chrome-extension://") && !request.url().startsWith("chrome-extension://")) outside.push(request.url()); });
    context.on("page", page => page.on("pageerror", error => { if (page.url().startsWith("chrome-extension://")) errors.push(error.message); }));
    await context.route(/^https:\/\/(danzstak\.com|festival\.example|form\.jotform\.com|artists\.spotify\.com)\//, route => { const url = new URL(route.request().url()); if (url.hostname !== "danzstak.com") return route.fulfill({ contentType: "text/html", body: url.pathname === "/gig" ? GIG : url.pathname === "/act" ? ACT : FORM }); const file = path.join(root, decodeURIComponent(url.pathname)); return file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" }); });
    await context.route("https://www.rampify.dev/**", route => route.fulfill({ status: 404, body: "" }));
    await context.route("https://api.danzstak.com/**", route => { const at = new URL(route.request().url()).pathname, ask = route.request().method() === "POST" && at === "/booking-pipeline" ? route.request().postDataJSON() : null, data = ask ? (gigs.push(ask), { savedGigs: gigs.map((entry, i) => ({ ...entry.gig, id: `gig_${i}` })), known: false }) : at === "/booking-pipeline" ? { artist: {}, savedGigs: gigs.map((entry, i) => ({ ...entry.gig, id: `gig_${i}` })) } : at === "/epk" ? { kit, epkId: "main", publicId: "", published: false } : at === "/signal/mine" ? { stories: [story], act: "Night Shift" } : at.startsWith("/signal/") ? { stories: [], issues: [], newsletters: [] } : at === "/set-lists" ? { lists: [list], gigs: [], reminders: true, performer: "" } : {}; return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "https://danzstak.com", "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, body: JSON.stringify(data) }); });

    // Right after install: what he handles, before he handles any of it.
    const found = async () => { for (let tries = 0; tries < 50; tries += 1) { const page = context.pages().find(page => page.url().endsWith("/welcome.html")); if (page) return page; await new Promise(done => setTimeout(done, 100)); } throw new Error("No welcome tab"); };
    let welcome = await found(); await welcome.getByRole("heading", { name: "Before Sigmund starts" }).waitFor(); if (shots) await welcome.screenshot({ path: path.join(shots, "welcome.png") });
    for (const width of [320, 1280]) { await welcome.setViewportSize({ width, height: 800 }); assert.deepEqual(await welcome.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll("button,a,summary")].filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).length]), [true, 0]); }
    assert.equal(await welcome.getByRole("link", { name: "Privacy Policy" }).getAttribute("href"), "https://danzstak.com/privacy.html#sigmund-extension"); await welcome.close();

    // Before the yes a tap on DanzStak hands over nothing: he asks, and the page says so.
    const lists = await context.newPage(); await lists.goto("https://danzstak.com/setlists.html"); await lists.locator(".set-open", { hasText: "Paradiso" }).click(); const sendList = lists.getByRole("button", { name: "Send to the Sigmund extension" });
    await sendList.click(); await lists.getByText("Sigmund asks you first.").waitFor(); assert.deepEqual(await held(), { session: {}, local: {} });
    welcome = await found(); await welcome.getByRole("button", { name: "No thanks" }).click(); await welcome.getByText("Sigmund does nothing and keeps nothing").waitFor(); assert.deepEqual(await held(), { session: {}, local: {} });
    await welcome.reload(); await welcome.getByRole("button", { name: "I agree" }).click(); await welcome.getByRole("heading", { name: "Sigmund is ready" }).waitFor(); assert.deepEqual(await held(), { session: {}, local: { agreed: 5 } }); await welcome.close();

    // The toolbar button, pressed on a tab. Playwright doesn't take Chrome's popup for a page, so it is driven over the
    // debugging protocol: the same popup, in the same place, with the access that Chrome gave it for this one tab.
    const browser = await context.browser().newBrowserCDPSession(), waiting = new Map(); let count = 0;
    browser.on("Target.receivedMessageFromTarget", ({ message }) => { const data = JSON.parse(message); if (data.method === "Runtime.exceptionThrown") errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text); if (data.id) { waiting.get(data.id)?.(data); waiting.delete(data.id); } });
    const targets = async type => (await browser.send("Target.getTargets", { filter: [{ type }] })).targetInfos;
    async function press(page) {
      await page.bringToFront(); const url = page.url(), tab = (await targets("tab")).find(target => target.url === url); assert.ok(tab, `no tab ${url}`);
      await browser.send("Extensions.triggerAction", { id, targetId: tab.targetId });
      let target; for (let tries = 0; tries < 50 && !target; tries += 1) { target = (await targets("page")).find(found => found.url === `chrome-extension://${id}/popup.html`); if (!target) await new Promise(done => setTimeout(done, 100)); } assert.ok(target, "the popup opened");
      const { sessionId } = await browser.send("Target.attachToTarget", { targetId: target.targetId, flatten: false });
      const send = async (method, params = {}) => { const number = count += 1, answer = new Promise(done => waiting.set(number, done)); await browser.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({ id: number, method, params }) }); const data = await answer; if (data.error) throw new Error(data.error.message); return data.result; };
      await send("Runtime.enable");
      const run = async (func, ...args) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${func})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true }); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text); return result.value; };
      const see = async text => { let words = ""; for (let tries = 0; tries < 60; tries += 1) { words = await run(() => document.body?.innerText || "").catch(() => ""); if (words.includes(text)) return; await new Promise(done => setTimeout(done, 100)); } throw new Error(`"${text}" not in the popup:\n${words}`); };
      const tap = async text => { await see(text); assert.ok(await run(text => { const node = [...document.querySelectorAll("button,summary,a")].find(node => node.checkVisibility() && node.innerText.trim().startsWith(text)); node?.click(); return Boolean(node); }, text), `no button "${text}"`); };
      const picture = async file => { if (shots) fs.writeFileSync(path.join(shots, file), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
      const close = async () => { await browser.send("Target.closeTarget", { targetId: target.targetId }).catch(() => {}); for (let tries = 0; tries < 50 && (await targets("page")).some(found => found.targetId === target.targetId); tries += 1) await new Promise(done => setTimeout(done, 100)); };
      return { run, see, tap, picture, close };
    }

    // Track list: from its own page only, copied one thing at a time.
    await sendList.click(); await lists.getByText("Sigmund's extension has your list.").waitFor(); const kept = (await held()).session; assert.equal(kept.list.tracks[0].title, "Song One"); assert.equal(kept.list.country, undefined, "only what is used is kept");
    await lists.evaluate(() => window.postMessage({ type: "danzstak:act", kit: { artistName: "Someone Else" }, epkUrl: "" }, location.origin)); await lists.waitForTimeout(300); assert.equal((await held()).session.act, undefined);
    const other = await context.newPage(); await other.goto("https://danzstak.com/shows.html"); assert.equal(await other.evaluate(() => document.documentElement.dataset.sigmundExtension), undefined); await other.close();

    // The EPK and a release, by DanzStak's own buttons.
    for (const [address, ready] of [["https://danzstak.com/epk.html", "#artistName"], ["https://danzstak.com/signal.html", ".signal-mine__row"]]) {
      const page = await context.newPage(); await page.goto(address); await page.locator(ready).first().waitFor({ state: "attached" }); if (address.includes("epk")) await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true);
      const send = page.locator("[data-sigmund-send]").first(); await send.waitFor({ state: "attached" }); await send.evaluate(node => { for (let up = node.parentElement; up; up = up.parentElement) if (up.tagName === "DETAILS") up.open = true; }); await send.click(); await page.getByText("Sigmund's extension has it.").first().waitFor(); await page.close();
    }
    assert.deepEqual([(await held()).session.act.bookingEmail, (await held()).session.release.headline], [kit.bookingEmail, story.headline]);

    // A real form, through the real button: Chrome itself decides what he can reach.
    const form = await context.newPage(); await form.goto("https://festival.example/apply"); const values = () => Promise.all(["a", "b", "c", "d", "e", "f", "g"].map(id => form.locator(`#${id}`).inputValue()));
    assert.match(await worker.evaluate(async () => { const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); if (tab.url) return `address seen: ${tab.url}`; return chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => 1 }).then(() => "reached", error => `refused: ${error.message}`); }), /^refused: /, "without a tap the page and its address are closed to him");
    let popup = await press(form); await popup.tap("Fill with Night Shift"); await popup.see("Filled in (5)");
    assert.deepEqual(await values(), ["Night Shift", "Ana Diaz", "book@nightshift.example", "my own number", "Seattle, WA", "", "Night Shift play house."]); assert.equal(await form.evaluate(() => window.sent), undefined, "never submitted");
    await popup.picture("popup-filled.png"); if (shots) await form.screenshot({ path: path.join(shots, "form-filled.png") });
    await popup.tap("Undo all"); await popup.see("Undone."); assert.deepEqual(await values(), ["", "", "", "my own number", "", "", ""]);
    // With no connection he fills just the same: he never needed one.
    await context.setOffline(true); await popup.tap("Fill with Night Shift"); await popup.see("Filled in (5)"); await popup.tap("Undo all"); await popup.see("Undone."); await context.setOffline(false);
    await popup.tap("Fill with this release"); await popup.see("Filled in ("); await popup.tap("Undo all"); await popup.see("Undone.");
    // Copying, and copying refused.
    await popup.tap("Copy one thing at a time"); await popup.tap("Booking email"); await popup.see("Copied: Booking email"); await popup.tap("Song One"); await popup.see("Copied: Song One");
    await popup.run(() => { navigator.clipboard.writeText = async () => { throw new Error("NotAllowedError"); }; }); await popup.tap("Hometown"); await popup.see("That didn't copy. Try again."); await popup.run(() => { document.getElementById("say").textContent = ""; }); await popup.tap("Song One"); await popup.see("That didn't copy. Try again.");
    await popup.see("off until the portal's terms allow it"); assert.ok(await popup.run(() => document.documentElement.scrollWidth <= innerWidth)); await popup.close();

    // Sites he stays off, and pages Chrome closes to every extension.
    const off = await context.newPage(); await off.goto("https://form.jotform.com/1"); popup = await press(off); await popup.see("terms don't allow filling"); await popup.see("Headline"); assert.ok(!(await popup.run(() => document.body.innerText)).includes("Fill with")); await popup.close(); await off.close();
    const closed = await context.newPage(); await closed.goto("chrome://version"); popup = await press(closed); await popup.see("Open the page with the form, then tap Sigmund there."); await popup.close(); await closed.close();
    // Chrome refuses the page after the popup opened (an employer's rule, a page that moved on): said plainly, nothing breaks.
    popup = await press(form); await popup.run(() => { chrome.scripting.executeScript = async () => { throw new Error("Cannot access contents of the page"); }; }); await popup.tap("Fill with Night Shift"); await popup.see("couldn't reach this page");

    // Save a gig: read on a tap, waiting in the browser, checked and saved on the artist's own page, then gone from here.
    await popup.close(); const club = await context.newPage(); await club.goto("https://festival.example/gig?utm_source=x#top"); popup = await press(club); await popup.see("Save this gig"); assert.equal((await held()).session.gig, undefined, "nothing is read before the tap");
    await popup.tap("Read this gig"); await popup.see("Not saved yet."); await popup.see("Not stated"); assert.deepEqual((await held()).session.gig, { name: "Harbour Fest", place: "Leith Docks, Edinburgh", when: "", applyBy: "2027-03-01", applyByWords: "Applications close on 1 March 2027.", fee: "", url: "https://festival.example/gig" }); await popup.picture("popup-gig.png"); assert.ok(await popup.run(() => document.documentElement.scrollWidth <= innerWidth)); await popup.close();
    assert.equal(gigs.length, 0); const stage = await context.newPage(); await stage.goto("https://danzstak.com/epk.html"); await stage.evaluate(() => { window.got = []; window.addEventListener("message", event => { if (event.data?.type === "danzstak:sigmund-gig") window.got.push(event.data.gig); }); window.postMessage({ type: "danzstak:gig-ask" }, location.origin); }); await stage.waitForFunction(() => window.got.length); assert.deepEqual(await stage.evaluate(() => window.got), [null], "only the Open calls page gets it");
    await stage.goto("https://danzstak.com/booking.html?tab=calls"); await stage.locator("#savedGigs form").waitFor(); await stage.getByRole("button", { name: "Save to my list" }).click(); await stage.locator("#savedGigs .open-call").waitFor(); assert.deepEqual([gigs.length, gigs[0].action, gigs[0].op, gigs[0].gig.name, gigs[0].gig.applyBy], [1, "saved_gig", "add", "Harbour Fest", "2027-03-01"]); await stage.waitForTimeout(200); assert.equal((await held()).session.gig, undefined); await stage.close(); await club.close();
    // The act's own page: read on a tap, chosen on My EPK. Bandcamp, Linktree and the like: he stays off.
    const own = await context.newPage(); await own.goto("https://festival.example/act"); popup = await press(own); await popup.tap("Fill my EPK from this page"); assert.equal((await held()).session.page, undefined); await popup.tap("Read this page"); await popup.see("Nothing is in your EPK yet.");
    assert.deepEqual((await held()).session.page, { bio: "Night Shift are two DJs from Seattle who have played house and techno since 2004, in rooms of every size.", releases: ["Night Drive, 2024"], musicLinks: [{ label: "Harbour set", url: "https://soundcloud.com/night-shift/set" }], videoLinks: [], socialLinks: [], from: "https://festival.example/act" }); await popup.close(); await own.close();
    const mine = await context.newPage(); await mine.goto("https://danzstak.com/epk.html"); const sheet = mine.locator(".epk-page-sheet"); await sheet.waitFor(); assert.equal(await sheet.locator("input:checked").count(), 0); await sheet.locator("label", { hasText: "Night Drive, 2024" }).click(); await sheet.getByRole("button", { name: "Put what I ticked in my EPK" }).click(); await sheet.waitFor({ state: "detached" }); assert.match(await mine.locator("#releases").inputValue(), /Night Drive, 2024/); await mine.waitForTimeout(200); assert.equal((await held()).session.page, undefined); await mine.close();
    const music = await context.newPage(); await music.goto("https://artists.spotify.com/c"); popup = await press(music); await popup.see("Add my report"); assert.equal(await popup.run(() => [...document.querySelectorAll("a")].find(node => node.innerText === "Add my report").href), "https://danzstak.com/numbers.html#report"); assert.ok(!(await popup.run(() => document.body.innerText)).includes("Read this gig")); await popup.close(); await music.close(); popup = await press(form);

    // Forget one thing, then take the yes back: everything goes, and he asks again.
    await popup.tap("Forget my act and release"); await popup.see("Open my EPK"); assert.deepEqual(Object.keys((await held()).session), ["list"]);
    await popup.tap("What Sigmund handles"); await popup.tap("Take back my yes and forget everything"); await popup.see("Before Sigmund starts"); assert.deepEqual(await held(), { session: {}, local: {} }); await popup.picture("popup-consent.png");
    await popup.tap("I agree"); await popup.see("Open my EPK"); await popup.tap("What Sigmund handles"); await popup.tap("Take back my yes and forget everything"); await popup.see("Before Sigmund starts"); await popup.close();
    await lists.bringToFront(); await sendList.click(); await lists.getByText("Sigmund asks you first.").waitFor(); assert.deepEqual((await held()).session, {});

    assert.deepEqual(outside, [], "the extension asks the network for nothing"); assert.deepEqual(errors, []);
    console.log("PASS Sigmund's store zip, loaded in Chromium: asks first, one tap hands over one thing, fills through the real button, works offline, says no plainly, forgets it all");
  } finally { await context.close(); fs.rmSync(temp, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
