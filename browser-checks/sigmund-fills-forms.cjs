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
  // A long form as Jotform and Google Forms draw them: pages, round buttons and tick boxes (native, hidden behind their own
  // labels, or drawn by the site), a photo box behind a drop area, and Submit on the last page only.
  "https://festival.example/long": `<style>.pg{display:none}.pg.on{display:block}.sr{position:absolute;opacity:0;width:1px;height:1px}</style><form id="long" onsubmit="window.sent=1;return false">
    <div class="pg on" id="g1"><label>Band name <input id="a"></label><fieldset><legend>Genre (choose up to 2)</legend><label><input type="checkbox" name="g" id="g-rock">Rock</label><label><input type="checkbox" name="g" id="g-house">House</label><label><input type="checkbox" name="g" id="g-techno">Techno</label></fieldset>
      <fieldset><legend>Do you have a drummer?</legend><label><input type="radio" name="dr" id="dr-y">Yes</label><label><input type="radio" name="dr">No</label></fieldset><label>Favourite colour <input id="fav"></label><button type="button" onclick="turn(2)">Next</button></div>
    <div class="pg" id="g2"><label>Main genre <select id="sel"><option value="">Please select</option><option>Rock</option><option>House</option></select></label>
      <div role="listitem"><div role="heading">Style of music</div><div role="radiogroup"><div role="radio" aria-checked="false" aria-label="Rock" class="r">Rock</div><div role="radio" aria-checked="false" aria-label="House" class="r" id="r-house">House</div></div></div>
      <fieldset><legend>Type of act</legend><input class="sr" type="radio" name="ty" id="ty-b"><label for="ty-b">Band</label><input class="sr" type="radio" name="ty" id="ty-d"><label for="ty-d">DJ</label></fieldset>
      <div>Press photo <input type="file" class="sr" id="ph" accept="image/jpeg"></div><label>Photo ID <input type="file" id="pid"></label><button type="button" onclick="turn(3)">Next</button></div>
    <div class="pg" id="g3"><label>Email <input id="e" type="email"></label><label><input type="checkbox" id="ok"> I agree to the terms</label><button id="send">Submit</button></div></form>
    <script>window.turn=n=>{if(n===2&&!document.getElementById("dr-y").checked)return;setTimeout(()=>{for(const p of document.querySelectorAll(".pg"))p.classList.toggle("on",p.id==="g"+n)},150)};for(const r of document.querySelectorAll(".r"))r.onclick=()=>setTimeout(()=>{for(const o of document.querySelectorAll(".r"))o.setAttribute("aria-checked",String(o===r))},20)</script>`,
  // The same Next, where only the member may press: a submit button, a card box, words that say pressing it is agreeing, a hidden second meaning.
  ...Object.fromEntries(Object.entries({ submit: "<button>Next</button>", card: '<label>Card number <input></label><button type="button">Next</button>', agree: '<p>By clicking Next, you agree to our terms.</p><button type="button">Next</button>', secret: '<button type="button" aria-label="Submit application">Next</button>', two: '<button type="button">Next</button><button type="button">Next</button>', send: '<button type="button">Send</button>', link: '<a role="button" href="https://club.example/pay">Next</a>' }).map(([name, end]) => [`https://club.example/next-${name}`, `<form onclick="if(event.target.closest('button,a'))window.clicks=1" onsubmit="window.sent=1;return false"><label>Band name <input id="a"></label>${end}</form>`])),
  // A form that draws each page afresh.
  "https://festival.example/redraw": `<form id="rd"></form><script>window.draw=n=>{document.getElementById("rd").innerHTML=n===1?'<label>Band name <input id="a"></label><label>Colour <input></label><button type="button" onclick="draw(2)">Next</button>':'<label>Email <input id="b" type="email"></label><button>Submit</button>'};draw(1)</script>`,
  // As Kosmos Festival's Google form asks it (read 26 Dec 2026): one question with a write-in beside "Other", a fee, a link and two long boxes.
  "https://festival.example/kosmos": `<form onsubmit="window.sent=1;return false"><div role="listitem"><div role="heading" id="kh">Type of performance</div><div role="radiogroup" aria-labelledby="kh">${["DJ", "Live act", "Other:"].map((name, at) => `<label><div role="radio" aria-checked="false" aria-label="${name}" class="r" id="k${at}">${name}</div></label>`).join("")}<input type="text" id="kw" aria-label="Other response"></div></div>
    ${[["Artist/Project Name", "input", "ka"], ["Fee/payment request", "textarea", "kf"], ["Link to streamable music", "textarea", "kl"], ["Any other musical projects?", "textarea", "km"], ["Any other info you would like to tell us?", "textarea", "ko"]].map(([name, tag, id]) => `<div role="listitem"><div role="heading" id="h${id}">${name}</div><${tag} id="${id}" aria-labelledby="h${id}"></${tag}></div>`).join("").replaceAll("</input>", "")}<button>Submit</button></form><script>for(const r of document.querySelectorAll(".r"))r.onclick=()=>{for(const o of document.querySelectorAll(".r"))o.setAttribute("aria-checked",String(o===r))}</script>`,
  // A distributor's single, a made-up copy with the boxes TuneCore asks for (the order from two real releases, 30 Dec 2026): his release sheet goes in, files, terms and the last button stay.
  "https://web.tunecore.com/singles/new": `<form id="one" onsubmit="window.sent=1;return false"><label>Release Title * <input id="rt"></label><label>Main Artist Name * <input id="ra"></label><label>Language <select id="rl"><option value="">Choose</option><option>English</option><option>Italian</option></select></label><label>Primary Genre <select id="rg"><option value="">Choose</option><option>Electronic</option></select></label>
    <label>Label Name <input id="rb"></label><label>Release Date <input id="rd" type="date"></label><fieldset><legend>Previously released?</legend><label><input type="radio" name="pr" id="py">Yes</label><label><input type="radio" name="pr" id="pn">No</label></fieldset><label>Songwriter Name <input id="sw"></label><fieldset><legend>Is this a cover song?</legend><label><input type="radio" name="cv">Yes</label><label><input type="radio" name="cv" id="cn">No</label></fieldset>
    <label>Audio File <input id="au" type="file"></label><label><input type="checkbox" id="tm"> I agree to the terms</label><label>Card number <input id="cd"></label><button id="send">Release Music</button></form>`,
  "https://club.example/login": `<form><label>Email <input id="e" type="email"></label><label>Password <input type="password"></label><button>Sign in</button></form>`,
  "https://club.example/none": "<p>No form here.</p>", "https://club.example/frame": `<iframe src="https://forms.example/x"></iframe>`, "https://www.einpresswire.com/submit": `<form><label>Title <input id="t"></label></form>`
};
const JPEG = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z", PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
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
      const agreed = Number(/VERSION = (\d+)/.exec(fs.readFileSync(path.join(folder, "agreed.js"), "utf8"))[1]); // the text this extension asks a yes to
      const facts = require(path.join(folder, "facts.js")), held = { act: facts.act(kit, "https://danzstak.com/e/night-shift"), release: facts.release(story), photos: facts.photos([{ name: "Live at the Crocodile", type: "image/jpeg", data: JPEG }, { name: "Logo", type: "image/png", data: PNG }]) };
      let injected = 0;
      async function popup(address, keep = held, language = "en-US", filled = false) {
        if (form.url() !== address) await form.goto(address);
        const page = await context.newPage(); await page.setViewportSize({ width, height: 600 }); page.on("pageerror", error => errors.push(error.message));
        await page.exposeFunction("inPage", async (files, source, args) => { for (const file of files) { injected += 1; await form.evaluate(fs.readFileSync(path.join(folder, file), "utf8")); } return source ? await form.evaluate(`(${source})(...${JSON.stringify(args)})`) : null; });
        await page.addInitScript(([keep, address, language, agreed]) => {
          Object.defineProperty(navigator, "language", { get: () => language });
          const kept = JSON.parse(sessionStorage.getItem("kept") || JSON.stringify(keep));
          window.chrome = { ...(keep.full ? { sidePanel: { setOptions: async () => {}, open: async () => {} } } : {}), management: { getSelf: async () => ({ installType: "normal" }) }, runtime: { sendMessage: async () => ({}), getManifest: () => ({ version: "2.8.0", permissions: [] }), requestUpdateCheck: async () => ({ status: "no_update" }) }, storage: { onChanged: { addListener() {} }, local: { get: async () => ({ agreed }) }, session: { get: async () => kept, set: async more => { Object.assign(kept, more); sessionStorage.setItem("kept", JSON.stringify(kept)); }, remove: async keys => { for (const key of [keys].flat()) delete kept[key]; sessionStorage.setItem("kept", JSON.stringify(kept)); } } }, tabs: { query: async () => [{ id: 1, url: address }] }, scripting: { executeScript: async ({ files = [], func, args = [] }) => [{ result: await window.inPage(files, func ? String(func) : "", args) }] } };
        }, [keep, address, language, agreed]);
        await page.goto("https://ext.example/popup.html"); await page.locator("#talk h1").waitFor();
        // He opens to his chat (27 Dec 2026); the form is under it. A form he already filled opens by itself, so only a folded one is tapped.
        if (filled) { await page.locator("#form .rows").first().waitFor(); return page; } // it must show without a tap
        await page.waitForTimeout(150); if (!await page.locator("details.tools").evaluate(node => node.open)) await page.locator("details.tools > summary").click();
        await page.locator("#form h1, #form p").first().waitFor(); return page;
      }
      const value = id => form.locator(`#${id}`).inputValue(), untouched = async () => { assert.equal(await form.evaluate(() => window.sent), undefined, "never submitted"); assert.equal(await form.evaluate(() => window.clicks), undefined, "never clicked"); };

      // A release (owner, 30 Dec 2026: "no switch it on for tunecore"): fetched on a tap, filled on a tap, and never in the store's copy.
      const sheet = { form: { id: "tunecore" }, rows: [["Release Title", "Glass Teeth"], ["Main Artist Name", "Rust Choir"], ["Language", "English"], ["Primary Genre", "Electronic"], ["Label Name", "Rust Choir"], ["Release Date", "2027-03-05"], ["Previously Released", "No"], ["Songwriter", "Ana Rossi"], ["Cover song", "No"]].map(([label, value]) => ({ part: "Release Details", label, value })) };
      const shop = "https://web.tunecore.com/singles/new"; let release = await popup(shop, { full: true }); await release.evaluate(sheet => { sigmundDesk.open = async () => {}; sigmundDesk.close = () => {}; sigmundDesk.ask = async ask => ask.music === "tunecore" ? { status: 200, data: sheet } : null; }, sheet);
      assert.equal(await value("rt"), ""); await Promise.all([release.waitForEvent("load"), release.getByRole("button", { name: "Get my release" }).click()]); await release.waitForTimeout(150); if (!await release.locator("details.tools").evaluate(node => node.open)) await release.locator("details.tools > summary").click();
      const go = release.getByRole("button", { name: "Fill with Glass Teeth" }); assert.ok((await go.boundingBox()).height >= 44); await go.click(); await release.getByText("Filled in (9)").waitFor();
      assert.deepEqual(await Promise.all(["rt", "ra", "rl", "rg", "rb", "rd", "sw", "cd"].map(value)), ["Glass Teeth", "Rust Choir", "English", "Electronic", "Rust Choir", "2027-03-05", "Ana Rossi", ""]);
      assert.deepEqual(await form.evaluate(() => ["pn", "cn", "py", "tm"].map(id => document.getElementById(id).checked)), [true, true, false, false]); assert.equal(await form.evaluate(() => window.sent), undefined, "Release Music stays the band's");
      assert.ok(await release.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.SHOTS) await release.screenshot({ path: path.join(process.env.SHOTS, "release-fill.png"), fullPage: true }); await release.close(); await form.goto("about:blank");
      const store = await popup(shop, held); assert.equal(await store.getByRole("button", { name: "Get my release" }).count(), 0, "not in the store's copy"); await store.close(); injected = 0;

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
      await page.close(); page = await popup("https://festival.example/apply", held, "en-US", true); await page.getByText("Filled in (9)").waitFor();
      await form.locator("#b").fill("Somebody else"); await page.getByRole("button", { name: "Undo all" }).click(); await page.getByText("Undone.").waitFor();
      assert.deepEqual(await Promise.all(APPLY.map(value)), ["", "Somebody else", "", "", "", "", "", "", ""]); assert.equal(await value("d"), "my own number"); assert.equal(await form.locator("#a").evaluate(node => node.style.outline), ""); await untouched(); await page.close();

      // A press site, with the release.
      page = await popup("https://press.example/submit"); await page.getByRole("button", { name: /Fill with this release/ }).click(); await page.getByText("Filled in (5)").waitFor();
      assert.deepEqual(await Promise.all(["t", "s", "r", "y", "e", "co"].map(value)), [story.headline, story.deck, story.body, "Seattle", kit.bookingEmail, ""]); await untouched(); await page.close();

      page = await popup("https://festival.example/split"); await page.getByRole("button", { name: "Fill with Night Shift" }).click(); await page.getByText("Filled in (1)").waitFor();
      assert.deepEqual(await Promise.all(["a", "b", "c", "d", "e", "f"].map(value)), ["Night Shift", "", "", "", "", ""]); await page.close();

      // A form in pages: the member turns them, and page one keeps its answers when Fill is tapped on page two.
      const turn = to => form.evaluate(to => { for (const id of ["p0", "p1", "p2"]) document.getElementById(id).style.display = id === to ? "" : "none"; }, to), fill = () => page.getByRole("button", { name: "Fill with Night Shift" }).click();
      // One question is one line, and the long boxes he could write say so: never the fee or a link.
      const kosmos = async actType => { page = await popup("https://festival.example/kosmos", { ...held, act: { ...held.act, actType } }); await page.getByRole("button", { name: "Fill with Night Shift" }).click(); await page.getByText("You fill this in").waitFor(); return page.locator("li:has(> .row.yours)").evaluateAll(rows => rows.map(row => [row.querySelector("b").textContent, row.querySelector("button:not(.row)")?.textContent || ""])); };
      const WRITE = "Write it with Sigmund", rest = [["Fee/payment request", ""], ["Link to streamable music", ""], ["Any other musical projects?", WRITE], ["Any other info you would like to tell us?", WRITE]], left = await kosmos("hybrid");
      assert.deepEqual(left.filter(([name]) => name !== "Link to streamable music"), rest.filter(([name]) => name !== "Link to streamable music")); assert.deepEqual(await form.locator(".r").evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-checked"))), ["false", "false", "true"]); assert.equal(await value("kw"), "Live (hybrid: live and DJ)"); await untouched();
      await page.getByRole("button", { name: "Undo all" }).click(); await page.waitForTimeout(300); assert.equal(await value("kw"), "", "the write-in is taken back"); await page.close(); await form.goto("about:blank");
      assert.ok(!(await kosmos("dj")).some(([name]) => /performance|DJ|Live act|Other/.test(name))); assert.deepEqual(await form.locator(".r").evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-checked"))), ["true", "false", "false"]); assert.equal(await value("kw"), ""); await untouched(); await page.close();

      page = await popup("https://festival.example/pages"); await fill(); await page.getByText("Go to its next page yourself").waitFor();
      await turn("p1"); await fill(); await page.getByText("Filled in (2)").waitFor(); await turn("p2"); await fill(); await page.getByText("Filled in (3)").waitFor();
      assert.deepEqual(await Promise.all(["a", "b", "c"].map(value)), ["Night Shift", kit.bookingEmail, "House, Techno"]); await page.getByRole("button", { name: "Undo all" }).click(); await page.getByText("Undone.").waitFor(); assert.deepEqual(await Promise.all(["a", "b", "c"].map(value)), ["", "", ""]); await page.close();

      // A long form: he answers the choices the EPK holds, turns the page when told to, and never reaches for Submit.
      const on = id => form.locator(`#${id}`).isChecked(), next = () => page.getByRole("button", { name: "Next page" }).click(), mine = () => page.locator(".row.yours b").allTextContents();
      page = await popup("https://festival.example/long"); await fill(); await page.getByText("Filled in (2)").waitFor();
      assert.deepEqual([await on("g-rock"), await on("g-house"), await on("g-techno"), await on("dr-y")], [false, true, true, false]); assert.deepEqual(await mine(), ["Do you have a drummer?", "Favourite colour"]);
      await next(); await page.getByText("The form stayed on this page").waitFor({ timeout: 8000 }); assert.equal(await form.locator("#g1").isVisible(), true);
      await form.locator("#dr-y").check(); await next(); await page.getByText("Filled in (4)").waitFor({ timeout: 8000 });
      assert.equal(await value("sel"), "House"); assert.equal(await form.locator("#r-house").getAttribute("aria-checked"), "true"); assert.deepEqual([await on("ty-b"), await on("ty-d")], [false, false], "an EPK that doesn't say is no answer");
      assert.deepEqual(await mine(), ["Favourite colour", "Type of act", "Press photo", "Photo ID"], "the drummer question is answered and off the list"); assert.equal(await page.getByText("On an earlier page").count(), 3);
      assert.equal(await page.locator(".photo").count(), 1, "a JPEG box takes the JPEG, and an ID box takes nothing"); assert.equal(await form.evaluate(() => document.getElementById("ph").files.length), 0);
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, "popup-long.png"), fullPage: true });
      await page.locator(".photo").click(); await page.getByText("Photo added").waitFor(); assert.deepEqual(await form.evaluate(() => [document.getElementById("ph").files[0].name, document.getElementById("ph").files[0].type, document.getElementById("pid").files.length]), ["Live at the Crocodile.jpg", "image/jpeg", 0]);
      await fill(); await page.getByText("Filled in (5)").waitFor(); assert.equal(await form.evaluate(() => document.getElementById("ph").files.length), 1, "Fill again keeps the photo");
      await next(); await page.getByText("Filled in (6)").waitFor({ timeout: 8000 }); assert.equal(await page.getByRole("button", { name: "Next page" }).count(), 0); assert.deepEqual(await mine(), ["Favourite colour", "Type of act", "Photo ID", "I agree to the terms"]); await page.getByText("then press Submit yourself").waitFor();
      assert.equal(await on("ok"), false); assert.equal(await form.evaluate(() => window.sent), undefined, "never submitted");
      assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll("button,a,summary")].filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).length]), [true, 0], "fits, 44px");
      // Undo across pages; a round button the site drew itself can't be taken back, and he says so.
      await page.getByRole("button", { name: "Undo all" }).click(); await page.getByText("can't undo these").waitFor(); await page.getByText("Filled in (1)").waitFor();
      assert.deepEqual([await value("a"), await value("sel"), await value("e"), await on("g-house"), await on("g-techno"), await on("dr-y"), await form.evaluate(() => document.getElementById("ph").files.length)], ["", "", "", false, false, true, 0]); await page.close();

      // Where only the member goes on.
      for (const name of ["submit", "card", "agree", "secret", "two", "send", "link"]) { page = await popup(`https://club.example/next-${name}`); await fill(); await page.getByText("Filled in (1)").waitFor(); assert.equal(await page.getByRole("button", { name: "Next page" }).count(), 0, name); assert.deepEqual(await form.evaluate(() => [window.sent, window.clicks]), [undefined, undefined], name); await page.close(); }
      // A page drawn afresh: page one stays on the list, and going back finds his own words again.
      page = await popup("https://festival.example/redraw"); await fill(); await page.getByText("Filled in (1)").waitFor(); await next(); await page.getByText("Filled in (2)").waitFor({ timeout: 8000 }); assert.deepEqual(await mine(), ["Colour"]);
      await form.evaluate(name => { window.draw(1); document.getElementById("a").value = name; }, kit.artistName); await fill(); await page.getByText("Filled in (2)").waitFor(); assert.deepEqual(await mine(), ["Colour"]); await page.getByRole("button", { name: "Undo all" }).click(); await page.getByText("can't undo these").waitFor(); assert.equal(await value("a"), ""); await page.close();

      // Where he stops, and says why.
      for (const [address, text] of [["https://club.example/login", "asks for a password"], ["https://club.example/none", "found no form"], ["https://club.example/frame", "another site's frame"]]) { page = await popup(address); await page.getByRole("button", { name: "Fill with Night Shift" }).click(); await page.getByText(text).waitFor(); await page.close(); }
      injected = 0; page = await popup("https://www.einpresswire.com/submit"); await page.getByText("terms don't allow filling").waitFor(); assert.equal(await page.getByRole("button", { name: /^Fill with/ }).count(), 0); assert.ok(await page.getByRole("button", { name: /^Headline/ }).isVisible(), "copy buttons instead"); assert.equal(injected, 0);
      await page.getByRole("button", { name: "Forget my act and release" }).click(); await page.getByRole("link", { name: "Open my EPK" }).waitFor(); assert.deepEqual(await page.evaluate(() => Object.keys(JSON.parse(sessionStorage.getItem("kept")))), [], "photos are forgotten too"); await page.close();
      page = await popup("https://festival.example/apply", held, "it-IT"); await page.getByRole("button", { name: "Compila con Night Shift" }).waitFor(); await page.close();
      assert.deepEqual(errors, []); await context.close();
    }

    // DanzStak's side: the button is there only with the extension, and hands over the saved EPK or the story.
    for (const width of [320, 390, 1280]) for (const extension of [true, false]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" }), page = await context.newPage();
      await context.route("https://api.danzstak.com/**", route => { const at = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": "https://danzstak.com", "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }; const data = at === "/epk" ? { kit: { ...kit, media: [{ key: "epk/x/1.jpg", id: "1", role: "press-photo", name: "Live", public: true, contentType: "image/jpeg", url: "https://danzstak.com/one.jpg" }, { key: "epk/x/2.png", id: "2", role: "logo", name: "Logo", public: true, contentType: "image/png", url: "https://danzstak.com/two.png" }, { key: "epk/x/3.pdf", id: "3", role: "tech-rider", name: "Rider", public: true, contentType: "application/pdf", url: "https://danzstak.com/r.pdf" }] }, epkId: "main", publicId: "", published: false } : at === "/signal/mine" ? { stories: [story], act: "Night Shift" } : at.startsWith("/signal/") ? { stories: [], issues: [], newsletters: [], videos: [] } : {}; return route.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify(data) }); });
      await context.route(/^https:\/\/(?!api\.danzstak\.com)/, route => { const url = new URL(route.request().url()), file = path.join(root, decodeURIComponent(url.pathname)); return url.hostname === "danzstak.com" && file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: "" }); });
      await context.route(/danzstak\.com\/(one\.jpg|two\.png)$/, route => { const jpg = route.request().url().endsWith("jpg"); return route.fulfill({ contentType: jpg ? "image/jpeg" : "image/png", body: Buffer.from(jpg ? JPEG : PNG, "base64") }); });
      await context.addInitScript(on => { if (on) { const set = () => { document.documentElement.dataset.sigmundExtension = "3"; }; if (document.documentElement) set(); else new MutationObserver((_, watch) => { if (document.documentElement) { watch.disconnect(); set(); } }).observe(document, { childList: true }); } window.handed = []; window.addEventListener("message", event => { if (on && /^danzstak:(act|release)$/.test(event.data?.type)) { window.handed.push(event.data); const answer = [{ ok: false, reason: "consent" }, { ok: true, reason: "" }][window.handed.length - 1]; if (answer) window.postMessage({ type: "danzstak:sigmund-answer", ...answer }, location.origin); } }); }, extension);
      for (const [address, type, ready] of [["https://danzstak.com/epk.html", "danzstak:act", "#artistName"], ["https://danzstak.com/signal.html", "danzstak:release", ".signal-mine__row"]]) {
        await page.goto(address); await page.locator(ready).first().waitFor({ state: "attached" });
        if (address.includes("epk")) await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true);
        const button = page.locator("[data-sigmund-send]");
        if (!extension) { assert.equal(await button.count(), 0, `${address} without the extension`); continue; }
        await button.waitFor({ state: "attached" }); await button.evaluate(node => { for (let up = node.parentElement; up; up = up.parentElement) { if (up.tagName === "DETAILS") up.open = true; } }); await button.scrollIntoViewIfNeeded();
        const box = await button.boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1, `${address} ${width}: ${JSON.stringify(box)}`);
        if (address.includes("epk")) {
          const choose = page.getByRole("button", { name: "Choose photos" }); await choose.click(); const tiles = page.locator(".sigmund-photos label"); assert.equal(await tiles.count(), 2, "pictures only"); assert.equal(await page.locator(".sigmund-photos :checked").count(), 0, "none picked for the member");
          await tiles.first().click(); assert.equal(await page.locator(".sigmund-photos :checked").count(), 1); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `photos fit ${width}`); const size = await choose.boundingBox(); assert.ok(size.height >= 44);
          if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `epk-photos-${width}.png`) });
        }
        await button.click(); await page.waitForFunction(() => window.handed.length > 0); const [message] = await page.evaluate(() => window.handed);
        assert.equal(message.type, type); assert.equal(message.kit?.artistName || message.story?.headline, type === "danzstak:act" ? "Night Shift" : story.headline); if (type === "danzstak:act") assert.deepEqual(message.photos, [{ name: "Live", type: "image/jpeg", data: JPEG }]); await page.getByText("Sigmund asks you first.").first().waitFor(); await button.click(); await page.getByText("Sigmund's extension has it.").first().waitFor();
        await button.click(); await page.getByText("The extension didn't answer. Reload this page and try again.").first().waitFor(); assert.equal(await button.isEnabled(), true);
      }
      await context.close();
    }
    console.log("PASS Sigmund's extension: fills what he knows, leaves secrets, hidden boxes and the member's words, presses nothing, undoes it all; DanzStak hands over the EPK and the story");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
