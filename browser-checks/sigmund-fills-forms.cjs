"use strict";
// Owner 24 Dec 2026: "Gonna need Sigmund the browser ext to fill out forms", "And pr sites as well". The extension's own
// popup and form code on made-up club, festival and press pages: what he knows goes in, secrets, hidden boxes and the
// member's own words are left alone, nothing is ever pressed, Undo puts it all back. Then DanzStak's own buttons.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(process.env.DANZSTAK_SITE_ROOT || path.join(__dirname, "..")), folder = path.join(root, "extensions", "sigmund"), channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json" };
const kit = { artistName: "Night Shift", hometown: "Seattle, WA", genres: ["House", "Techno"], shortPitch: "Late-night house from Seattle.", shortBio: "Night Shift play house.", bio: "Night Shift are two DJs from Seattle. ".repeat(20).trim(), lineup: ["Ana, decks", "Bo, keys"], musicLinks: [{ label: "Spotify", url: "https://open.spotify.com/artist/1" }], socialLinks: [{ label: "Instagram", url: "https://www.instagram.com/nightshift" }], bookingName: "Ana Diaz", bookingEmail: "book@nightshift.example", bookingPhone: "+1 555 0100", website: "https://nightshift.example/" };
const story = { id: "s1", url: "https://danzstak.com/signal/s1", headline: "Night Shift announce tour", body: "First paragraph.\n\nSecond paragraph.", deck: "Six dates in March.", act: "Night Shift", city: "Seattle", genres: ["House"], createdAt: "2026-12-24T17:00:00.000Z", language: "en", picture: "" };
const PAGES = {
  "https://festival.example/apply": `<form id="news" onsubmit="window.sent=1;return false"><label>Email <input id="newsletter" type="email"></label><button>Join</button></form>
    <form id="apply" onsubmit="window.sent=1;return false" onclick="window.clicks=(window.clicks||0)+1">
    <label for="a">Band name *</label><input id="a" required><label>Contact name <input id="b"></label><label>Email <input id="c" type="email"></label><label>Phone <input id="d" type="tel" value="my own number"></label>
    <table><tr><td>Hometown</td><td><input id="e"></td></tr></table><span id="gl">Genre</span><input id="f" aria-labelledby="gl"><label for="g">Short bio</label><textarea id="g"></textarea><label for="h">Biography (max 50 words)</label><textarea id="h"></textarea><label>Artist bio <textarea id="h2" maxlength="10"></textarea></label>
    <label>EPK link <input id="i" type="url"></label><label>Instagram <input id="j"></label><label>Stage plot <select id="k"><option value="">Choose</option><option>Yes</option></select></label><label><input id="l" type="checkbox"> I agree to the terms</label>
    <label>Performance fee <input id="m"></label><label>Tax ID <input id="n"></label><label>Signature <input id="o"></label><label>Photo <input id="p" type="file"></label><label>Favourite colour <input id="q"></label><label>Name <input id="cc" autocomplete="cc-name"></label>
    <div style="position:absolute;left:-9999px"><label>Phone <input id="z1"></label></div><div style="opacity:0"><label>Phone <input id="z2"></label></div><div style="height:0;overflow:hidden"><label>Email <input id="z3"></label></div><label style="display:none">Phone <input id="z4"></label><input id="z5" type="hidden" name="phone"><div aria-hidden="true"><label>Phone <input id="z6"></label></div>
    <button id="send">Submit</button></form>`,
  "https://press.example/submit": `<form onsubmit="window.sent=1;return false"><label>Title <input id="t"></label><label>Summary <textarea id="s"></textarea></label><label>Press release body <textarea id="r"></textarea></label><label>City <input id="y"></label><label>Contact email <input id="e" type="email"></label><label>Company name <input id="co"></label><button>Publish</button></form>`,
  // As a real festival's Jotform asks it (read 24 Dec 2026): a phone in two boxes, and a mailing address.
  "https://festival.example/split": `<form><label>Performer/Group Name* as it should appear on the schedule <input id="a"></label><label>Phone Number* Area Code <input id="b" type="tel"></label><label>Phone Number <input id="c" type="tel"></label><label>Street Address <input id="d"></label><label>City <input id="e"></label><label>Postal / Zip Code <input id="f"></label></form>`,
  "https://festival.example/pages": `<form><p id="p0">Welcome</p><div id="p1" style="display:none"><label>Band name <input id="a"></label><label>Email <input id="b" type="email"></label></div><div id="p2" style="display:none"><label>Genre <input id="c"></label></div></form>`,
  "https://club.example/login": `<form><label>Email <input id="e" type="email"></label><label>Password <input type="password"></label><button>Sign in</button></form>`,
  "https://club.example/none": "<p>No form here.</p>", "https://club.example/frame": `<iframe src="https://forms.example/x"></iframe>`, "https://www.einpresswire.com/submit": `<form><label>Title <input id="t"></label></form>`
};
const APPLY = ["a", "b", "c", "e", "f", "g", "h", "i", "j"];

(async () => {
  const browser = await chromium.launch(channel === "bundled" ? {} : { channel });
  try {
    for (const width of [400]) { // Chrome sizes the popup to its own 360px plus the scroll bar
      const context = await browser.newContext({ serviceWorkers: "block" }), form = await context.newPage(), errors = [];
      form.on("pageerror", error => errors.push(error.message));
      await context.route("**/*", async route => {
        const url = route.request().url();
        if (PAGES[url]) return route.fulfill({ contentType: "text/html", body: `<!doctype html><title>x</title>${PAGES[url]}` });
        const file = url.startsWith("https://ext.example/") ? path.join(folder, path.basename(new URL(url).pathname)) : "";
        return file && fs.existsSync(file) ? route.fulfill({ contentType: TYPES[path.extname(file)], body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" });
      });
      const facts = require(path.join(folder, "facts.js")), held = { act: facts.act(kit, "https://danzstak.com/e/night-shift"), release: facts.release(story) };
      let injected = 0;
      async function popup(address, keep = held, language = "en-US") {
        if (form.url() !== address) await form.goto(address);
        const page = await context.newPage(); await page.setViewportSize({ width, height: 600 }); page.on("pageerror", error => errors.push(error.message));
        await page.exposeFunction("inPage", async (files, source, args) => { for (const file of files) { injected += 1; await form.evaluate(fs.readFileSync(path.join(folder, file), "utf8")); } return source ? await form.evaluate(`(${source})(...${JSON.stringify(args)})`) : null; });
        await page.addInitScript(([keep, address, language]) => {
          Object.defineProperty(navigator, "language", { get: () => language });
          const kept = JSON.parse(sessionStorage.getItem("kept") || JSON.stringify(keep));
          window.chrome = { storage: { local: { get: async () => ({ agreed: 1 }) }, session: { get: async () => kept, remove: async keys => { for (const key of [keys].flat()) delete kept[key]; sessionStorage.setItem("kept", JSON.stringify(kept)); } } }, tabs: { query: async () => [{ id: 1, url: address }] }, scripting: { executeScript: async ({ files = [], func, args = [] }) => [{ result: await window.inPage(files, func ? String(func) : "", args) }] } };
        }, [keep, address, language]);
        await page.goto("https://ext.example/popup.html"); await page.locator("#form h1, #form p").first().waitFor(); return page;
      }
      const value = id => form.locator(`#${id}`).inputValue(), untouched = async () => { assert.equal(await form.evaluate(() => window.sent), undefined, "never submitted"); assert.equal(await form.evaluate(() => window.clicks), undefined, "never clicked"); };

      let page = await popup("https://festival.example/apply");
      assert.equal(injected, 0, "nothing runs in the page before the tap"); assert.equal(await value("a"), "");
      await page.getByRole("button", { name: "Fill with Night Shift" }).click(); await page.getByText("Filled in (9)").waitFor();
      assert.deepEqual(await Promise.all(APPLY.map(value)), ["Night Shift", "Ana Diaz", "book@nightshift.example", "Seattle, WA", "House, Techno", kit.shortBio, kit.shortBio, "https://danzstak.com/e/night-shift", "https://www.instagram.com/nightshift"]);
      assert.equal(await value("d"), "my own number", "the member's words stay");
      for (const id of ["newsletter", "h2", "k", "m", "n", "o", "p", "q", "cc", "z1", "z2", "z3", "z4", "z5", "z6"]) assert.equal(await value(id), "", id);
      assert.equal(await form.locator("#l").isChecked(), false); await untouched();
      const yours = await page.locator(".row.yours b").allTextContents(); assert.deepEqual(yours, ["Artist bio", "Stage plot", "I agree to the terms", "Performance fee", "Tax ID", "Signature", "Photo", "Favourite colour", "Name"]);
      assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll("button,a,summary")].filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).length]), [true, 0], "fits, 44px");
      await page.locator(".row.yours", { hasText: "Favourite colour" }).click(); await form.waitForFunction(() => document.activeElement?.id === "q"); await untouched();

      // Opened again: the same list. Undo takes back only what he typed.
      await page.close(); page = await popup("https://festival.example/apply"); await page.getByText("Filled in (9)").waitFor();
      await form.locator("#b").fill("Somebody else"); await page.getByRole("button", { name: "Undo all" }).click(); await page.getByText("Undone.").waitFor();
      assert.deepEqual(await Promise.all(APPLY.map(value)), ["", "Somebody else", "", "", "", "", "", "", ""]); assert.equal(await value("d"), "my own number"); assert.equal(await form.locator("#a").evaluate(node => node.style.outline), ""); await untouched(); await page.close();

      // A press site, with the release.
      page = await popup("https://press.example/submit"); await page.getByRole("button", { name: /Fill with this release/ }).click(); await page.getByText("Filled in (5)").waitFor();
      assert.deepEqual(await Promise.all(["t", "s", "r", "y", "e", "co"].map(value)), [story.headline, story.deck, story.body, "Seattle", kit.bookingEmail, ""]); await untouched(); await page.close();

      page = await popup("https://festival.example/split"); await page.getByRole("button", { name: "Fill with Night Shift" }).click(); await page.getByText("Filled in (1)").waitFor();
      assert.deepEqual(await Promise.all(["a", "b", "c", "d", "e", "f"].map(value)), ["Night Shift", "", "", "", "", ""]); await page.close();

      // A form in pages: the member turns them, and page one keeps its answers when Fill is tapped on page two.
      const turn = to => form.evaluate(to => { for (const id of ["p0", "p1", "p2"]) document.getElementById(id).style.display = id === to ? "" : "none"; }, to), fill = () => page.getByRole("button", { name: "Fill with Night Shift" }).click();
      page = await popup("https://festival.example/pages"); await fill(); await page.getByText("Go to its next page yourself").waitFor();
      await turn("p1"); await fill(); await page.getByText("Filled in (2)").waitFor(); await turn("p2"); await fill(); await page.getByText("Filled in (3)").waitFor();
      assert.deepEqual(await Promise.all(["a", "b", "c"].map(value)), ["Night Shift", kit.bookingEmail, "House, Techno"]); await page.getByRole("button", { name: "Undo all" }).click(); await page.getByText("Undone.").waitFor(); assert.deepEqual(await Promise.all(["a", "b", "c"].map(value)), ["", "", ""]); await page.close();

      // Where he stops, and says why.
      for (const [address, text] of [["https://club.example/login", "asks for a password"], ["https://club.example/none", "found no form"], ["https://club.example/frame", "another site's frame"]]) { page = await popup(address); await page.getByRole("button", { name: "Fill with Night Shift" }).click(); await page.getByText(text).waitFor(); await page.close(); }
      injected = 0; page = await popup("https://www.einpresswire.com/submit"); await page.getByText("terms don't allow filling").waitFor(); assert.equal(await page.getByRole("button", { name: /^Fill with/ }).count(), 0); assert.ok(await page.getByRole("button", { name: /^Headline/ }).isVisible(), "copy buttons instead"); assert.equal(injected, 0);
      await page.getByRole("button", { name: "Forget my act and release" }).click(); await page.getByRole("link", { name: "Open my EPK" }).waitFor(); await page.close();
      page = await popup("https://festival.example/apply", held, "it-IT"); await page.getByRole("button", { name: "Compila con Night Shift" }).waitFor(); await page.close();
      assert.deepEqual(errors, []); await context.close();
    }

    // DanzStak's side: the button is there only with the extension, and hands over the saved EPK or the story.
    for (const width of [320, 390, 1280]) for (const extension of [true, false]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" }), page = await context.newPage();
      await context.route("https://api.danzstak.com/**", route => { const at = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": "https://danzstak.com", "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }; const data = at === "/epk" ? { kit, epkId: "main", publicId: "", published: false } : at === "/signal/mine" ? { stories: [story], act: "Night Shift" } : at.startsWith("/signal/") ? { stories: [], issues: [], newsletters: [], videos: [] } : {}; return route.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify(data) }); });
      await context.route(/^https:\/\/(?!api\.danzstak\.com)/, route => { const url = new URL(route.request().url()), file = path.join(root, decodeURIComponent(url.pathname)); return url.hostname === "danzstak.com" && file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" }); });
      await context.addInitScript(on => { if (on) { const set = () => { document.documentElement.dataset.sigmundExtension = "3"; }; if (document.documentElement) set(); else new MutationObserver((_, watch) => { if (document.documentElement) { watch.disconnect(); set(); } }).observe(document, { childList: true }); } window.handed = []; window.addEventListener("message", event => { if (on && /^danzstak:(act|release)$/.test(event.data?.type)) { window.handed.push(event.data); const answer = [{ ok: false, reason: "consent" }, { ok: true, reason: "" }][window.handed.length - 1]; if (answer) window.postMessage({ type: "danzstak:sigmund-answer", ...answer }, location.origin); } }); }, extension);
      for (const [address, type, ready] of [["https://danzstak.com/epk.html", "danzstak:act", "#artistName"], ["https://danzstak.com/signal.html", "danzstak:release", ".signal-mine__row"]]) {
        await page.goto(address); await page.locator(ready).first().waitFor({ state: "attached" });
        if (address.includes("epk")) await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true);
        const button = page.locator("[data-sigmund-send]");
        if (!extension) { assert.equal(await button.count(), 0, `${address} without the extension`); continue; }
        await button.waitFor({ state: "attached" }); await button.evaluate(node => { for (let up = node.parentElement; up; up = up.parentElement) { if (up.tagName === "DETAILS") up.open = true; } }); await button.scrollIntoViewIfNeeded();
        const box = await button.boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1, `${address} ${width}: ${JSON.stringify(box)}`);
        await button.click(); await page.waitForFunction(() => window.handed.length > 0); const [message] = await page.evaluate(() => window.handed);
        assert.equal(message.type, type); assert.equal(message.kit?.artistName || message.story?.headline, type === "danzstak:act" ? "Night Shift" : story.headline); await page.getByText("Sigmund asks you first.").first().waitFor(); await button.click(); await page.getByText("Sigmund's extension has it.").first().waitFor();
        await button.click(); await page.getByText("The extension didn't answer. Reload this page and try again.").first().waitFor(); assert.equal(await button.isEnabled(), true);
      }
      await context.close();
    }
    console.log("PASS Sigmund's extension: fills what he knows, leaves secrets, hidden boxes and the member's words, presses nothing, undoes it all; DanzStak hands over the EPK and the story");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
