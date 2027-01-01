"use strict";
// Catalog upload (owner 29 Dec 2026: "I should be able to upload my catalog", "Pdf", "I am multiple artists on bmi", "It should make all the
// artists I am and separate the works", "that is my main artist"): a BMI CSV and a PDF become the member's artists, each with its songs,
// the main artist first; more files merge; nothing is saved until Add. Then BMI's own export (a made-up one: P and W rows, TitleNumber,
// IPNameNumber, titles in capitals without apostrophes): one writer, all under the main artist, titles tidied and editable, works moved to a
// new artist, the publisher offered. In English and Italian, 320 to 430px. Nothing real is sent.
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_LOCAL_URL || process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, ""), WORDS = JSON.parse(fs.readFileSync(`${__dirname}/../assets/royalties.js`, "utf8").replace(/\r\n/g, "\n").match(/WORDS = (\{.*\});/)[1]);
const bmi = ["Title,BMI Work #,Participant Name,Role,IPI/CAE #,Share %",
  "NIGHT DRIVE,1001,EROTICON,CA,00123456789,50.00%", ",,LEE BO,C,,50.00%", ",,DOCK SONGS LLC,E,,100.00%",
  "SLOW SLOWER,1002,EROTICON,CA,00123456789,100%", "RED ROOM,1003,EROTICON,CA,00123456789,100%",
  "MOON TIDE,1004,DJ PALMA,CA,00222222222,100", "HARBOUR,1005,DJ PALMA,CA,00222222222,60", ",,EROTICON,CA,00123456789,40"].join("\r\n");
const second = "Title,Participant Name,Share %\nRED ROOM,EROTICON,100\nSUN DIAL,EROTICON,100\n", exported = fs.readFileSync(`${__dirname}/../tests/fixtures/bmi-catalog-synthetic.csv`);
(async () => {
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  // A PDF of the same kind of list, printed by the browser itself.
  const maker = await browser.newPage(); await maker.setContent(`<style>td,th{padding:3px 8px;font:11px Arial;text-align:left}</style><h1>Title Catalog</h1><table><tr><th>Title</th><th>BMI Work #</th><th>Participant Name</th><th>Share %</th></tr><tr><td>PDF SONG</td><td>2001</td><td>EROTICON</td><td>100%</td></tr><tr><td>OTHER PDF SONG</td><td>2002</td><td>DJ PALMA</td><td>100%</td></tr></table>`);
  const pdf = await maker.pdf({ format: "Letter" }); await maker.close();
  const open = async (width, lang, me, shot) => {
    const t = (text, values = {}) => { if (lang !== "en") assert.ok(WORDS[lang][text], `${lang}: ${text}`); return (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all); };
    const context = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: shot ? 2 : 1 }), page = await context.newPage(), errors = [], sent = [], pdfLoads = [];
    let kept = { answers: { wrote: "yes", role: "both", us: "yes", pro: "bmi", admin: "no", way: "self" }, me: { first: "", last: "", stage: "", label: "", publisher: "", ipi: "", publisherIpi: "", ...me }, songs: [], revision: "r0" };
    page.on("pageerror", error => errors.push(error.message)); page.setDefaultTimeout(15000);
    page.on("request", request => { if (/pdf-text\.js/.test(request.url())) pdfLoads.push(request.url()); });
    await context.addInitScript(code => localStorage.setItem("danzstak_language", code), lang);
    await page.route(url => !url.href.startsWith(base), route => {
      const request = route.request(), url = new URL(request.url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" };
      if (url.host !== "api.danzstak.com") return route.abort(); if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (url.pathname !== "/set-lists") return route.fulfill({ status: 404, headers, json: {} });
      const body = request.method() === "POST" ? request.postDataJSON() : null; if (!body) return route.fulfill({ status: 200, headers, json: { lists: [], gigs: [], songs: [], royalties: kept } });
      sent.push(body); if (body.revision !== kept.revision) return route.fulfill({ status: 409, headers, json: { error: "x" } });
      kept = { ...body.sheet, revision: `r${sent.length}` }; return route.fulfill({ status: 200, headers, json: { royalties: kept } });
    });
    const main = page.locator("#royMain"), tap = async target => { await target.first().scrollIntoViewIfNeeded(); await target.first().click(); };
    const fits = async what => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${lang}: ${what} fits`);
    const acts = () => main.locator("section[data-act]").evaluateAll(nodes => nodes.map(node => node.dataset.act));
    const titled = name => page.waitForFunction(text => [...document.querySelectorAll("#royMain .roy-work input[type=text]")].some(input => input.value === text), name);
    await page.goto(`${base}/royalties.html`); await tap(main.getByRole("button", { name: new RegExp(`^${t("Your songs")}`) }));
    return { t, context, page, main, errors, sent, pdfLoads, kept: () => kept, tap, fits, acts, titled };
  };
  const run = async ([width, lang]) => {
    const { t, context, page, main, errors, sent, pdfLoads, kept: sheet, tap, fits, acts, titled } = await open(width, lang, { ipi: "00123456789" }, false);
    // The upload is on Your songs, with words on where the file comes from; the picker takes several files, CSV, Excel and PDF.
    await main.getByRole("heading", { name: t("Upload your catalog") }).waitFor(); const input = main.locator('input[type="file"]'); assert.equal(await input.getAttribute("multiple"), ""); assert.match(await input.getAttribute("accept"), /\.csv.*\.xlsx.*\.pdf/);
    const box = await main.locator(".roy-file").first().boundingBox(); assert.ok(box.height >= 44, "a tap target"); await fits("Your songs");
    await input.setInputFiles([{ name: "bmi.csv", mimeType: "text/csv", buffer: Buffer.from(bmi) }]);
    // The preview: his names (his IPI ticks Eroticon; nothing else of his is known, so the rest of the list is covered by a guess he can change).
    await main.getByRole("heading", { name: t("Which names are you?") }).waitFor(); assert.equal(sent.length, 0, "nothing saved before Add"); assert.equal(pdfLoads.length, 0, "the PDF reader only for a PDF");
    assert.deepEqual(await acts(), ["Eroticon", "Dj Palma"]); await main.locator('section[data-act="Eroticon"]').getByText(t("Main artist"), { exact: true }).waitFor();
    assert.equal(await main.locator('label.num-switch:has-text("Lee Bo") input').isChecked(), false, "a co-writer isn't him"); assert.equal(await main.locator('label.num-switch:has-text("Eroticon") input').isChecked(), true);
    await fits("preview");
    // Rename one act, make it the main one, then put Eroticon back first.
    const rename = main.locator('section[data-act="Dj Palma"]').getByLabel(t("Artist name")); await rename.fill("DJ Palma"); await rename.press("Tab"); await main.locator('section[data-act="DJ Palma"]').waitFor();
    await tap(main.locator('section[data-act="DJ Palma"]').getByRole("button", { name: t("Make this the main artist") })); assert.deepEqual(await acts(), ["DJ Palma", "Eroticon"]);
    await tap(main.locator('section[data-act="Eroticon"]').getByRole("button", { name: t("Make this the main artist") })); assert.deepEqual(await acts(), ["Eroticon", "DJ Palma"]);
    // Another file (a song already in the list, a new one), then a PDF: all one list.
    await main.locator('input[type="file"]').setInputFiles([{ name: "more.csv", mimeType: "text/csv", buffer: Buffer.from(second) }]); await titled("Sun Dial");
    await main.locator('input[type="file"]').setInputFiles([{ name: "catalog.pdf", mimeType: "application/pdf", buffer: pdf }]); await titled("Other Pdf Song"); assert.equal(pdfLoads.length, 1);
    assert.match(await main.locator(".num-note").first().innerText(), /bmi\.csv, more\.csv, catalog\.pdf/);
    await tap(main.getByRole("button", { name: t("Add {n} songs", { n: 8 }) })); await page.locator("#roySay").getByText(t("Added {n} songs.", { n: 8 })).waitFor();
    let kept = sheet(); assert.equal(sent.length, 1); assert.deepEqual(kept.songs.map(song => [song.title, song.artist]), [["Night Drive", "Eroticon"], ["Slow Slower", "Eroticon"], ["Red Room", "Eroticon"], ["Moon Tide", "DJ Palma"], ["Harbour", "DJ Palma"], ["Sun Dial", "Eroticon"], ["Pdf Song", "Eroticon"], ["Other Pdf Song", "DJ Palma"]]);
    assert.deepEqual(kept.songs[0].writers.map(writer => [writer.last, writer.share, writer.me]), [["Eroticon", 50, true], ["Bo", 50, false]].map(([last, share, me]) => [last === "Bo" ? "Lee" : last, share, me]), "the publisher is left out; he is marked");
    assert.equal(kept.me.stage, "Eroticon, DJ Palma", "his artists in Your details, the main one first");
    // Your songs, split by artist: a chip each with counts, the main artist first; a chip shows one artist.
    const chips = await main.locator(".roy-acts .num-pill").allInnerTexts(); assert.deepEqual(chips, [t("All ({n})", { n: 8 }), "Eroticon (5)", "DJ Palma (3)"]);
    assert.deepEqual(await main.locator("section h2").allTextContents().then(list => list.slice(0, 2)), ["Eroticon", "DJ Palma"]);
    await tap(main.getByRole("button", { name: "DJ Palma (3)" })); assert.equal(await main.getByRole("button", { name: "DJ Palma (3)" }).getAttribute("aria-pressed"), "true"); assert.equal(await main.locator(".num-row--open").count(), 3); await fits("Your songs by artist");
    // A file it can't use says so in plain words, and nothing changes.
    await main.locator('input[type="file"]').last().setInputFiles([{ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("nothing,useful\n1,2\n") }]); await page.locator("#roySay").getByText(t("No songs found in there. Download your catalog from BMI (or your society) as CSV or PDF and try again."), { exact: false }).waitFor(); assert.equal(sent.length, 1);
    assert.deepEqual(errors, []); await context.close();
  };
  // BMI's catalog export (owner's real file, 29 Dec 2026, here made up): his main artist is Eroticon; one writer, his, on every work.
  const exportRun = async ([width, lang]) => {
    const shot = Boolean(process.env.CATALOG_SHOT) && width === 360 && lang === "en";
    const { t, context, page, main, errors, sent, kept: sheet, tap, fits, acts, titled } = await open(width, lang, { stage: "Eroticon" }, shot);
    await main.locator('input[type="file"]').setInputFiles([{ name: "CatalogExport.csv", mimeType: "text/csv", buffer: exported }]);
    await main.getByRole("heading", { name: t("Which names are you?") }).waitFor(); assert.equal(sent.length, 0);
    // Him: the only writer in the file is ticked; the publisher (P rows) is no name of his; every work is the main artist's, remixes too.
    assert.deepEqual(await main.locator("label.num-switch").allInnerTexts().then(list => list.map(text => text.split(" · ")[0])), ["Quillon Arden James"]);
    assert.equal(await main.locator("label.num-switch input").isChecked(), true); assert.deepEqual(await acts(), ["Eroticon"]);
    await titled("Baby Don't Stop"); await titled("Really It's Like That"); await titled("Neon City Zoran Vale Remix"); await titled("System EXE");
    await main.getByText(t("Every song in the file has the publisher {name}.", { name: "Mapleford Digital Music" })).waitFor(); await fits("BMI export preview");
    const works = main.locator('section[data-act="Eroticon"] .roy-work'); assert.equal(await works.count(), 10);
    const tick = await works.first().locator('input[type="checkbox"]').boundingBox(); assert.ok(tick.width >= 24 && tick.height >= 24, "a pick box big enough to tap");
    // He corrects a title, makes a new artist and moves two works to it.
    await works.nth(4).locator('input[type="text"]').fill("System.exe");
    await works.nth(2).locator('input[type="checkbox"]').check(); await works.nth(3).locator('input[type="checkbox"]').check();
    await main.locator(".roy-move").getByText(t("{n} picked", { n: 2 })).waitFor();
    if (shot) await page.screenshot({ path: process.env.CATALOG_SHOT, fullPage: true });
    await main.locator(".roy-move").getByLabel(t("New artist")).fill("Night Alias"); await tap(main.locator(".roy-move").getByRole("button", { name: t("+ New artist") }));
    assert.deepEqual(await acts(), ["Eroticon", "Night Alias"]); assert.equal(await main.locator('section[data-act="Night Alias"] .roy-work').count(), 2);
    // And one back, with Move to.
    await main.locator('section[data-act="Night Alias"] .roy-work input[type="checkbox"]').first().check(); await tap(main.locator(".roy-move").getByRole("button", { name: t("Move to {name}", { name: "Eroticon" }) }));
    assert.equal(await main.locator('section[data-act="Night Alias"] .roy-work').count(), 1);
    await tap(main.getByRole("button", { name: t("Use it as my publisher") })); await main.getByText(t("{name} will be saved as your publisher.", { name: "Mapleford Digital Music" })).waitFor();
    await tap(main.getByRole("button", { name: t("Add {n} songs", { n: 10 }) })); await page.locator("#roySay").getByText(t("Added {n} songs.", { n: 10 })).waitFor();
    let kept = sheet(); assert.equal(sent.length, 1);
    assert.deepEqual(kept.songs.filter(song => song.artist !== "Eroticon").map(song => [song.title, song.artist]), [["We Can't Sleep", "Night Alias"]]);
    assert.ok(kept.songs.some(song => song.title === "System.exe"), "his corrected title is saved");
    assert.ok(kept.songs.every(song => song.writers.length === 1 && song.writers[0].me && song.writers[0].share === 100 && song.writers[0].role === "CA" && song.writers[0].ipi === "00987654321"), "one writer, him, 100%, the IPI with its zeros");
    assert.deepEqual([kept.me.stage, kept.me.publisher, kept.me.publisherIpi], ["Eroticon, Night Alias", "Mapleford Digital Music", "00111222333"]);
    // Your songs: every song ready; pick songs and move them to another artist there too.
    assert.equal(await main.locator(".num-row--open").filter({ hasText: t("Ready") }).count(), 10);
    await tap(main.getByRole("button", { name: t("Move songs to another artist") }));
    await main.locator('label.roy-pick:has-text("Baby Don\'t Stop") input').check(); await main.locator('label.roy-pick:has-text("Neon City") input').first().check();
    await tap(main.locator(".roy-move").getByRole("button", { name: t("Move to {name}", { name: "Night Alias" }) })); await page.locator("#roySay").getByText(t("Moved {n} songs to {name}.", { n: 2, name: "Night Alias" })).waitFor();
    kept = sheet(); assert.equal(sent.length, 2); assert.equal(kept.songs.filter(song => song.artist === "Night Alias").length, 3);
    assert.deepEqual(await main.locator(".roy-acts .num-pill").allInnerTexts(), [t("All ({n})", { n: 10 }), "Eroticon (7)", "Night Alias (3)"]); await fits("Your songs after a move");
    assert.deepEqual(errors, []); await context.close();
  };
  try { await Promise.all([[360, "en"], [320, "it"], [430, "en"]].flatMap(size => [run(size), exportRun(size)])); console.log("PASS royalties catalog: BMI CSV, BMI's own export and PDF split into his artists, main artist first, works moved between artists, saved on Add"); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
