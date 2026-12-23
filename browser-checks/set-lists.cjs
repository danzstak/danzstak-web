"use strict";
// Track lists for royalties: from the reminder's link to a submitted list, member and non-member, a Dutch show and one elsewhere.
// Run with a local server: DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/set-lists.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright");
const fflate = require("../assets/vendor/fflate-0.8.3.js"), core = require("../assets/set-list-core.js"), fillSource = fs.readFileSync(`${__dirname}/../extensions/sigmund/fill.js`, "utf8");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const gig = { gig: "venue:osm-1|2026-12-19", date: "2026-12-19", venue: "Paradiso", address: "Amsterdam, Netherlands", city: "Amsterdam", country: "NL" };
const old = { id: "sl_0000000000000001", status: "submitted", revision: "r0", submittedAt: "2026-11-02T10:00:00Z", event: "Warehouse night with a very long name that has to fit on a phone", date: "2026-11-01", venue: "Tresor", city: "Berlin", country: "DE", performer: "DJ Test", act: "dj", gig: "", society: "", tracks: [{ title: "Song One", artist: "Another Act", writers: "Ana Rossi", spotify: "" }, { title: "Song Two", artist: "Someone Else", writers: "", spotify: "" }] };
const WORDS = JSON.parse(fs.readFileSync(`${__dirname}/../assets/set-lists.js`, "utf8").match(/WORDS = (\{.*\});/)[1]);
(async () => {
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  try {
    for (const [width, lang, scheme] of [[320, "en", "light"], [360, "it", "dark"], [390, "en", "light"], [430, "es", "light"], [1280, "fr", "light"]]) {
      const t = (text, values = {}) => String(WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all), soc = { society: "BumaStemra", portal: "MijnBumaStemra", section: "Live" };
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, hasTouch: width < 600, serviceWorkers: "block", acceptDownloads: true }), page = await context.newPage(), errors = [], sent = []; page.on("pageerror", error => errors.push(error.message)); page.on("dialog", dialog => dialog.accept());
      await context.addInitScript(code => localStorage.setItem("danzstak_language", code), lang);
      let lists = [old], songs = [], turn = 0;
      await page.route("https://api.danzstak.com/**", async route => {
        const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, request = route.request();
        const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
        if (request.method() !== "POST") return reply({ lists, gigs: lists.some(list => list.gig === gig.gig) ? [] : [gig], reminders: true, performer: "DJ Test", songs });
        const data = request.postDataJSON(); sent.push(data); turn += 1;
        if (data.op === "save") { const list = { ...data.list, id: data.id || "sl_0000000000000002", status: "draft", revision: `r${turn}`, updatedAt: "" }; lists = [list, ...lists.filter(item => item.id !== list.id)]; return reply({ list }); }
        if (data.op === "status") { const list = { ...lists.find(item => item.id === data.id), status: data.status, revision: `r${turn}`, ...(data.status === "submitted" ? { submittedAt: "2026-12-20T12:00:00Z" } : {}) }; lists = [list, ...lists.filter(item => item.id !== list.id)]; return reply({ list }); }
        if (data.op === "songs") { const before = songs.length; songs = data.clear ? [] : data.remove ? songs.filter(song => song.title !== data.remove.title) : [...songs, ...data.add.filter(song => !songs.some(have => have.title === song.title))].sort((a, b) => a.title.localeCompare(b.title)); return reply({ songs, added: Math.max(0, songs.length - before) }); }
        return reply({ reminders: data.on });
      });
      const button = name => page.getByRole("button", { name, exact: true }), lines = page.locator("button.set-line");
      const looks = async where => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where}: nothing is cut at ${width}px`);
        const small = await page.locator(".set-lists button, .set-lists a, .set-lists input:not([type=file]):not([type=checkbox]), .set-lists select, .ds-appbar a").evaluateAll(nodes => nodes.filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).map(node => node.textContent || node.type)); assert.deepEqual(small, [], `${where}: 44px targets at ${width}px`);
        const tiny = await page.locator(".set-lists input:not([type=checkbox]):not([type=file]), .set-lists select, .set-lists textarea").evaluateAll(nodes => nodes.filter(node => parseFloat(getComputedStyle(node).fontSize) < 16).length); assert.equal(tiny, 0, `${where}: a phone doesn't zoom into a field`);
        if (width === 390 || width === 360) await page.screenshot({ path: `docs/screenshots/set-lists-${where}-${width}.png`, fullPage: true, style: ".ds-appbar,.set-foot{position:static!important}.set-say{display:none}" });
      };
      // The reminder's link opens that gig's list with the show filled in.
      await page.goto(`${base}/setlists.html?gig=${encodeURIComponent(gig.gig)}`, { waitUntil: "domcontentloaded" });
      await button(t("Edit the show")).click(); await page.getByLabel(t("City"), { exact: true }).waitFor();
      assert.deepEqual(await Promise.all(["Event name", "Date", "Venue", "City"].map(name => page.getByLabel(t(name), { exact: true }).inputValue())), ["Paradiso", "2026-12-19", "Paradiso", "Amsterdam"]);
      assert.equal(await page.locator(".set-field select").inputValue(), "NL"); assert.equal(await page.getByLabel(t("Performer (DJ, band or act name)"), { exact: true }).inputValue(), "DJ Test");
      // Back returns to the lists.
      await page.locator("#setBack").click(); await page.getByRole("heading", { name: t("What did you play?") }).waitFor(); await looks("home");
      await button(t("Add track list")).click();
      // Copy a past list, then paste one more line.
      await button(t("Past list")).click(); await page.locator(".set-slot .set-row--open").first().click(); assert.equal(await lines.count(), 2);
      await button(t("Type or paste")).click(); await page.locator(".set-slot textarea").fill("Third Act - Song Three"); await button(t("Add these tracks")).click(); assert.equal(await lines.count(), 3);
      // The file off the decks: a playlist, a library with several nights, and an audio file that is refused.
      const give = (name, text, mimeType = "application/octet-stream") => page.locator(".set-drop input").setInputFiles({ name, mimeType, buffer: Buffer.from(text) });
      await give("night.m3u8", "#EXTM3U\n#EXTINF:361,Fourth Act - Song Four\n/Users/me/Private folder/04.mp3\n"); await lines.nth(3).getByText("Song Four").waitFor(); await give("song.mp3", "ID3"); await page.getByText(t("That's an audio file. DanzStak takes the list, never the music.")).waitFor();
      await give("rekordbox.xml", '<?xml version="1.0"?><DJ_PLAYLISTS Version="1.0.0"><COLLECTION><TRACK TrackID="1" Name="Song Five" Artist="Fifth Act" Label="Test Label" AverageBpm="128.00" Tonality="8A"/></COLLECTION><PLAYLISTS><NODE Type="0" Name="ROOT"><NODE Name="Friday" Type="1"><TRACK Key="1"/></NODE><NODE Name="Saturday" Type="1"><TRACK Key="1"/></NODE></NODE></PLAYLISTS></DJ_PLAYLISTS>');
      await page.getByRole("heading", { name: t("Which one did you play?") }).waitFor(); await looks("nights"); await page.locator(".set-nights .set-row--open", { hasText: "Saturday" }).click(); assert.equal(await lines.count(), 5); assert.equal(await page.locator(".set-nights").count(), 0);
      await lines.nth(4).click(); await page.getByText("Test Label · 128 BPM · 8A").waitFor(); await looks("edit"); await button(t("Remove track")).click(); await lines.nth(3).click(); await button(t("Remove track")).click(); assert.equal(await lines.count(), 3);
      await button(t("It's ready")).click(); await page.getByRole("heading", { name: t("Submit to {society}", soc) }).waitFor();
      const saved = sent.find(entry => entry.op === "save").list; assert.doesNotMatch(JSON.stringify(sent), /Private folder/, "folder names stay on the device"); assert.equal(saved.gig, gig.gig); assert.equal(saved.society, "bumastemra"); assert.ok(!("member" in saved), "whether you are a member stays on this device");
      // Non-member, then member.
      const plain = page.getByText(t("You can still submit. You need a free {portal} account. It does not make you a {society} member.", soc));
      assert.equal(await plain.count(), 0); await button(t("No")).click(); await plain.waitFor(); await looks("review"); await button(t("Yes")).click(); assert.equal(await plain.count(), 0);
      await page.getByText(t("{count} tracks have no writers. You can still submit: add them if you know them.", { count: 2 })).waitFor();
      const portal = page.getByRole("link", { name: t("Open {portal}", soc) }); assert.equal(await portal.getAttribute("href"), core.SOCIETIES.bumastemra.portal); assert.equal(await portal.getAttribute("rel"), "noopener noreferrer");
      // The Excel file opens and holds the tracks; downloading marks the list Exported.
      const [file] = await Promise.all([page.waitForEvent("download"), button(t("Download Excel")).click()]);
      const inside = fflate.strFromU8(fflate.unzipSync(new Uint8Array(fs.readFileSync(await file.path())))["xl/worksheets/sheet2.xml"]); assert.match(inside, /Rechthebbenden/); assert.match(inside, /Song Three/); assert.match(file.suggestedFilename(), /^BumaStemra-2026-12-19-Paradiso\.xlsx$/);
      await page.getByText(t("If {portal} doesn't take the file, enter the works one by one and copy from it.", soc)).waitFor();
      await page.locator(".set-pill--exported").waitFor();
      // Submitted only after the second, plain question.
      await button(t("I submitted it")).click(); assert.ok(!sent.some(entry => entry.status === "submitted")); await button(t("Not yet")).click(); await button(t("I submitted it")).click(); await button(t("Yes, I submitted it")).click();
      await page.locator(".set-pill--submitted").waitFor(); assert.equal(sent.at(-1).confirmed, true); assert.equal(await page.locator(".set-society .ds-btn").count(), 0);
      // A show in Germany: no society suggested, the list can still be downloaded.
      await page.locator("#setBack").click(); await page.locator(".set-open", { hasText: "Tresor" }).click(); await button(t("Reopen")).click(); await button(t("It's ready")).click(); await page.getByRole("heading", { name: t("Society"), exact: true }).waitFor();
      assert.doesNotMatch(await page.locator("main").innerText(), /Buma/); assert.equal(await button(t("Download Excel")).count(), 1);
      // A show in the United States: BMI, with the start time and address it asks for, and no promise to non-members.
      const us = { society: "BMI", portal: "BMI Live" }, time = page.getByLabel(t("Start time"), { exact: true });
      await button(t("Edit")).click(); await button(t("Edit the show")).click(); await page.getByLabel(t("City"), { exact: true }).waitFor(); assert.equal(await time.isVisible(), false); await page.locator(".set-field select").selectOption("US"); await time.fill("21:30"); await page.getByLabel(t("End time"), { exact: true }).fill("23:00"); await page.getByLabel(t("Venue address"), { exact: true }).fill("1 Test St, San Francisco, CA"); await looks("edit-us");
      await button(t("It's ready")).click(); await page.getByRole("heading", { name: t("Submit to {society}", us) }).waitFor(); const bmiList = sent.findLast(entry => entry.op === "save").list; assert.deepEqual([bmiList.society, bmiList.time], ["bmi", "21:30"]);
      await button(t("No")).click(); await page.getByText(t("You can't submit in {portal} without being a {society} songwriter. Report the show to your own society instead.", us)).waitFor(); await page.getByText(t("BMI doesn't say whether DJ sets count. BMI Live is for songwriters performing. Ask BMI before you submit.")).waitFor(); await page.locator(".set-more", { hasText: t("BMI Live is for public shows. BMI's list of what doesn't count includes livestreams, weddings and birthday parties, private house concerts, religious services, state and county fairs, and street shows without a city permit.") }).waitFor(); await looks("review-us");
      assert.equal(await page.getByRole("link", { name: t("Open {portal}", us) }).getAttribute("href"), core.SOCIETIES.bmi.portal); assert.doesNotMatch(await page.locator("main").innerText(), /Buma/);
      const [usFile] = await Promise.all([page.waitForEvent("download"), button(t("Download Excel")).click()]); assert.match(usFile.suggestedFilename(), /^BMI-Live-2026-11-01-Tresor\.xlsx$/);
      // The file is read to its end before the window closes: Edge can stop when a window closes under a download.
      const usSheet = fflate.strFromU8(fflate.unzipSync(new Uint8Array(fs.readFileSync(await usFile.path())))["xl/worksheets/sheet1.xml"]); assert.match(usSheet, /BMI Work #/); assert.match(usSheet, /21:30/); await page.locator(".set-pill--exported").waitFor();
      // My songs: BMI's catalog file (made-up songs, its columns) saved once, then picked for a show and put in BMI's order.
      await page.locator("#setBack").click(); await page.locator(".set-row--open", { hasText: t("My songs") }).click(); await page.getByRole("heading", { name: t("My songs"), exact: true }).waitFor();
      const rowsOf = Array.from({ length: 74 }, (_, n) => `${1000 + n},${n ? `SONG NUMBER ${String(n).padStart(2, "0")}` : "DON T WAIT FOR THE LAST TRAIN HOME"},W," ",ROSSI ANA MS,100.00,009,"BMI     ",01/01/2025,WORKS REGISTRATION,T${n}`), catalog = `TitleNumber,Title,WtrPubIndicator,PubType,Participant,Share,IPNameNumber,CurrentAffliation,RegistrationDate,RegistrationOrigin,ISWCNumber\r\n${rowsOf.join("\r\n")}\r\n`;
      await page.locator(".set-file input").setInputFiles({ name: "CatalogExport.csv", mimeType: "text/csv", buffer: Buffer.from(catalog) }); await page.getByRole("heading", { name: t("{count} songs", { count: 74 }) }).waitFor(); assert.equal(await page.locator(".set-song--pick").count(), 74); assert.deepEqual(Object.keys(sent.at(-1).add[0]).sort(), ["title", "work", "writers"]);
      await page.getByLabel(t("Find a song"), { exact: true }).fill("don't wait"); assert.equal(await page.locator(".set-songs li").count(), 1); await page.getByLabel(t("Find a song"), { exact: true }).fill("");
      // Tick on, tick off, and straight from there to a set list.
      const goSet = button(t("Make a set list")); assert.equal(await goSet.isDisabled(), true); const seven = button("SONG NUMBER 07"); await seven.click(); await seven.click(); assert.equal(await seven.getAttribute("aria-pressed"), "false"); assert.equal(await goSet.isDisabled(), true);
      await button(t("Tick all")).click(); await page.getByRole("heading", { name: t("{count} ticked", { count: 74 }) }).waitFor(); await button(t("Clear all")).click(); await seven.click(); await button("SONG NUMBER 08").click(); await looks("songs"); await goSet.click(); assert.equal(await lines.count(), 2); await lines.first().getByText("SONG NUMBER 07").waitFor();
      await page.locator("#setBack").click(); await page.locator(".set-open", { hasText: "Tresor" }).click(); await button(t("Edit")).click(); await lines.first().waitFor();
      await button(t("My songs")).click(); assert.equal(await page.locator(".set-picker + .set-actions .ds-btn--go").isDisabled(), true);
      await button("SONG NUMBER 07").click(); await page.getByLabel(t("Find a song"), { exact: true }).fill("dont wait"); const pick = button("DON T WAIT FOR THE LAST TRAIN HOME"); await pick.click(); assert.equal(await pick.getAttribute("aria-pressed"), "true"); await looks("pick");
      await button(t("Add {count} songs", { count: 2 })).click(); assert.equal(await lines.count(), 4); await button(t("It's ready")).click(); await page.getByRole("heading", { name: t("Tick these in Catalog") }).waitFor();
      assert.deepEqual(await page.locator(".set-ticks").first().locator("strong").allInnerTexts(), ["DON T WAIT FOR THE LAST TRAIN HOME", "SONG NUMBER 07"]); assert.deepEqual(await page.locator(".set-ticks").last().locator("strong").allInnerTexts(), ["Song One", "Song Two"]); assert.equal(await page.locator(".set-sleeve").count(), 0); await button(t("Copy")).waitFor(); assert.equal(await page.locator(".set-order h3").count(), 4); await page.locator(".set-order .set-song", { hasText: "Band/Performer" }).getByText("DJ Test").waitFor(); await looks("order");
      // With a gig or a draft waiting, the ticked songs ask which show it was.
      lists = [{ ...lists[0], id: "sl_0000000000000009", status: "draft", event: "Draft night", venue: "Draft Hall", tracks: [{ title: "Song One", artist: "Another Act", writers: "", spotify: "" }] }]; await page.goto(`${base}/setlists.html`); await page.locator(".set-row--open", { hasText: t("My songs") }).click(); await button("SONG NUMBER 09").click(); await button(t("Make a set list")).click();
      await page.getByRole("heading", { name: t("Which show was it?") }).waitFor(); assert.equal(await page.locator(".set-open").count(), 2, "the gig and the draft"); await looks("which"); await page.locator(".set-open", { hasText: "Draft Hall" }).click(); assert.deepEqual(await lines.locator("strong").allInnerTexts(), ["Song One", "SONG NUMBER 09"]);
      assert.deepEqual(errors, []); await context.close();
    }

    // Installed app: with no connection the page still opens and says so in plain words, with a way to try again.
    const app = await browser.newContext({ viewport: { width: 390, height: 844 } }), shell = await app.newPage(); await app.route("https://api.danzstak.com/**", route => route.abort());
    await shell.goto(`${base}/setlists.html`); await shell.evaluate(async () => { await navigator.serviceWorker.register("/service-worker.js"); await navigator.serviceWorker.ready; }); await shell.reload(); await app.setOffline(true); await shell.reload({ waitUntil: "domcontentloaded" });
    await shell.getByRole("button", { name: "Try again" }).waitFor(); assert.ok(await shell.locator(".ds-appbar").evaluate(node => getComputedStyle(node).display !== "block"), "its styles come from the phone too"); await app.close();

    // The extension's filling engine on a made-up form (BumaStemra's own is switched off).
    const page = await browser.newPage(); await page.setContent(`<form onsubmit="window.sent=true;return false"><input id="v"><input id="p" value="typed by me"><div id="rows"><div class="row"><input class="t"><input class="a"></div></div><button type="button" id="more" onclick="document.getElementById('rows').insertAdjacentHTML('beforeend','&lt;div class=row>&lt;input class=t>&lt;input class=a>&lt;/div>')">+</button><button id="go">Submit</button></form>`);
    await page.addScriptTag({ content: fillSource });
    const run = (over = {}, before = "") => page.evaluate(async ([over, before]) => { if (before) document.body.insertAdjacentHTML("beforeend", before); return await sigmundFill.fill(document, { enabled: true, termsReadOn: "2026-01-01", formSeenOn: "2026-01-01", show: { venue: "#v", performer: "#p" }, row: ".row", track: { title: ".t", artist: ".a" }, addRow: "#more", ...over }, { venue: "Hall", performer: "DJ", tracks: [{ title: "A", artist: "B" }, { title: "C", artist: "D" }] }); }, [over, before]);
    assert.equal((await run({ enabled: false })).reason, "off"); assert.equal((await run({ termsReadOn: "" })).reason, "off"); assert.equal(await page.locator("#v").inputValue(), "");
    const done = await run(); assert.equal(done.filled, 5); assert.deepEqual(done.missed, ["performer"], "what the member typed is kept"); assert.equal(await page.locator(".row").nth(1).locator(".a").inputValue(), "D"); assert.equal(await page.evaluate(() => window.sent), undefined, "never submitted");
    assert.equal((await run({ addRow: "#go" })).ok, true); assert.equal(await page.evaluate(() => window.sent), undefined); assert.equal((await run({}, '<input type="password">')).reason, "sign-in");
    console.log("PASS Track lists: prefilled from the reminder, copied, pasted, exported, submitted by the member; the extension never submits");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
