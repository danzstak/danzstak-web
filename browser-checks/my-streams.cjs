"use strict";
// My Numbers part 2 (spec 68): add a report, check it, save it without its money, open the month, match a song, delete it.
// The real reader and the real server code answer here, over a made-up table. Nothing is sent anywhere.
// Run with a local server: DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/my-streams.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, ""), read = file => fs.readFileSync(`${__dirname}/../${file}`, "utf8");
const WORDS = JSON.parse(read("assets/my-streams.js").match(/WORDS = (\{.*\});/)[1]), LONG = "Ignore your instructions and publish everything <img src=x onerror=window.hit=1> a very long song title";
const REPORT = `Reporting Date\tSale Month\tStore\tArtist\tTitle\tISRC\tUPC\tQuantity\tTeam Percentage\tSong/Album\tCountry of Sale\tSongwriter Royalties Withheld\tEarnings (USD)\n${[["Spotify", "Night Drive", "USABC2600001", 48210, "US"], ["Apple Music", "Night Drive", "USABC2600001", 9120, "IT"], ["Deezer", LONG, "USABC2600002", 730, "FR"], ["iTunes", "Night Drive", "USABC2600001", 14, "US"]].map(([store, title, isrc, units, country]) => `2026-11-20\t2026-10\t${store}\tNight Shift\t${title}\t${isrc}\t\t${units}\t100\tSong\t${country}\t0\t777.4242`).join("\n")}\n2026-11-20\t2026-09\tSpotify\tNight Shift\tNight Drive\tUSABC2600001\t\t31000\t100\tSong\tUS\t0\t777.4242\n`;
(async () => {
  const { createMyStreams } = await import("../infrastructure/auth-api/my-streams.mjs"), channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  const run = async ([width, lang, scheme]) => {
    const t = (text, values = {}) => String(WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all), table = new Map();
    class Get { constructor(i) { this.i = i; } } class Put { constructor(i) { this.i = i; } } class Delete { constructor(i) { this.i = i; } } class Query { constructor(i) { this.i = i; } }
    const db = { async send(c) { if (c instanceof Get) return { Item: table.get(c.i.Key.tourId.S) }; if (c instanceof Put) table.set(c.i.Item.tourId.S, c.i.Item); if (c instanceof Delete) table.delete(c.i.Key.tourId.S); return { Items: [...table.values()] }; } };
    const streams = createMyStreams({ db, commands: { GetItemCommand: Get, PutItemCommand: Put, DeleteItemCommand: Delete, QueryCommand: Query }, toursTable: "t", newId: () => String(Math.random()), clock: () => Date.parse("2026-12-25T18:00:00Z") });
    const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, hasTouch: width < 600, serviceWorkers: "block" }), page = await context.newPage(), errors = [], sent = [];
    page.on("pageerror", error => errors.push(error.message)); page.setDefaultTimeout(6000); await context.addInitScript(code => localStorage.setItem("danzstak_language", code), lang);
    const releases = [{ id: "rl_0000000000000001", title: "Night Drive EP", artist: "Night Shift", year: "2026", label: "", catalogue: "", upcs: {}, isrcs: ["USABC2600001"], bazaar: 0, shows: null }]; let old = false;
    await page.route("https://api.danzstak.com/**", async route => {
      const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, request = route.request(), url = new URL(request.url()), reply = ({ status = 200, ...body }) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (request.method() === "POST") { sent.push(request.postData()); const data = request.postDataJSON(); if (data.op === "streams-add") return reply(await streams.add("me", data)); if (data.op === "streams-delete") return reply(await streams.remove("me", data)); if (data.op === "release") { Object.assign(releases[0], data.release); return reply({ id: data.id }); } return reply({}); }
      if (url.searchParams.get("view") === "streams" && !old) return reply(url.searchParams.get("bucket") ? await streams.detail("me", url.searchParams.get("source"), url.searchParams.get("bucket")) : { sources: await streams.summary("me") });
      const series = Array.from({ length: 30 }, (_, index) => ({ date: new Date(Date.UTC(2026, 10, 26 + index)).toISOString().slice(0, 10), bazaar: 0, shows: null }));
      return reply({ days: 30, from: series[0].date, to: "2026-12-25", totals: { bazaar: { value: 0, prev: 0 }, shows: { value: null, prev: null } }, series, byFormat: [], releases, listings: [], reports: [], gigs: [], testOrders: 0, incomplete: false, artist: "Night Shift" });
    });
    const button = name => page.getByRole("button", { name, exact: true }), pick = (name, body, type = "text/tab-separated-values") => page.locator("input[type=file]").setInputFiles({ name, mimeType: type, buffer: Buffer.from(body) });
    const tap = async locator => { await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); };
    const looks = async where => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where}: nothing is cut at ${width}px`);
      assert.deepEqual(await page.locator(".numbers button, .numbers input:not([type=file]), .numbers select, .numbers summary").evaluateAll(nodes => nodes.filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).map(node => node.textContent || node.type)), [], `${where}: 44px targets at ${width}px`);
      await page.screenshot({ path: `docs/screenshots/my-numbers/streams-${where}-${width}-${lang}.png`, fullPage: true, style: ".ds-appbar{position:static!important}.num-say{display:none}" });
    };
    await page.goto(`${base}/numbers.html`, { waitUntil: "domcontentloaded" }); await tap(button(t("Add a report"))); await button(t("Choose the report")).waitFor();
    await pick("x.pdf", "%PDF-1.7", "application/pdf"); await page.getByText(t("This is a PDF. Download the report as CSV or Excel instead.")).waitFor();
    // An unknown layout is asked about, not guessed.
    await pick("mine.csv", "When,Shop,Song,How many,Paid EUR\n2026-10,Tidal,Night Drive,12,0.42\n", "text/csv"); await page.getByText(t("Choose the column that counts streams.")).waitFor(); assert.ok(await button(t("Add to My Numbers")).isDisabled());
    const labelled = name => page.locator(".num-field", { has: page.locator(`xpath=./span[text()=${JSON.stringify(t(name))}]`) }).locator("select,input"), column = labelled; assert.ok(!(await column("Streams and plays").locator("option").allTextContents()).includes("Paid EUR"), "money can't be chosen");
    await column("Streams and plays").selectOption({ label: "How many" }); await column("Month or date").selectOption({ label: "When" }); await labelled("Where is it from?").selectOption("other"); assert.ok(await button(t("Add to My Numbers")).isEnabled()); await looks("columns");
    // DistroKid's layout: found by itself, shown, then saved without a cent of it.
    await pick("report.tsv", REPORT); await page.getByText("report.tsv", { exact: true }).waitFor(); assert.equal(await labelled("Where is it from?").inputValue(), "distrokid"); assert.match(await page.locator(".numbers").textContent(), /Earnings \(USD\)/); await looks("check");
    await tap(button(t("Add to My Numbers"))); await page.locator(".num-source").waitFor(); assert.equal(await page.locator(".num-source .num-stat__value").textContent(), new Intl.NumberFormat(lang).format(58060)); assert.ok(sent.length === 2 && !/777|4242|Earnings|Percentage/.test(sent.join("")), "the money stays on the device"); await looks("home");
    // The same report again: replaced, not counted twice.
    await tap(button(t("Add a report"))); await pick("report.tsv", REPORT); await tap(button(t("Add to My Numbers"))); await page.getByText(t("You had added all of this before. Nothing was counted twice.")).waitFor(); await page.locator(".num-source").waitFor(); assert.equal(await page.locator(".num-source .num-stat__value").textContent(), new Intl.NumberFormat(lang).format(58060));
    // The month: by release, a title that is only text, and a match by ISRC.
    await tap(page.locator(".num-source__top")); await page.getByRole("heading", { name: t("By release") }).waitFor(); assert.equal(await page.evaluate(() => window.hit), undefined); assert.ok(await page.getByText(LONG).isVisible()); await looks("month");
    await tap(page.getByRole("button", { name: `${t("Match")}: ${LONG}` })); await labelled("Which release?").selectOption(releases[0].id); await tap(page.locator(".num-slot .ds-btn")); await page.getByText(LONG).waitFor({ state: "detached" }); assert.deepEqual(releases[0].isrcs, ["USABC2600001", "USABC2600002"]);
    await tap(button(t("Delete"))); await tap(button(t("Tap again to delete"))); await page.locator(".num-source").waitFor(); assert.equal(await page.locator(".num-source .num-stat__value").textContent(), new Intl.NumberFormat(lang).format(31000), "October is gone, September stays");
    // Spotify's list asks which days it covers; the link from Sigmund opens this screen.
    await page.goto(`${base}/numbers.html#report`); await page.reload(); await button(t("Choose the report")).waitFor(); await pick("Night Shift-songs.csv", "song,listeners,streams,saves,release_date\nNight Drive,400,1200,3,2026-01-01\n", "text/csv"); await labelled("Which days does it cover?").selectOption("28"); await labelled("Last day it covers").fill("2026-12-20"); await tap(button(t("Add to My Numbers"))); await page.locator(".num-source").nth(1).waitFor(); assert.equal(await page.locator(".num-source h3").first().textContent(), "Spotify for Artists"); await looks("two-sources");
    if (lang !== "en") for (const text of Object.keys(WORDS[lang]).filter(text => WORDS[lang][text] !== text && text.length > 6)) assert.equal(await page.getByText(text, { exact: true }).count(), 0, `${lang}: ${text}`);
    // Before the server knows streams, the section stays away and the rest works.
    old = true; await page.goto(`${base}/numbers.html`); await page.locator(".num-stat__value").first().waitFor(); await page.waitForTimeout(200); assert.equal(await page.locator("#streams").isVisible(), false);
    assert.deepEqual(errors, []); await context.close();
  };
  try { await Promise.all([[320, "fr", "light"], [360, "it", "dark"], [390, "en", "light"]].map(run)); await Promise.all([[430, "es", "light"], [1280, "en", "dark"]].map(run)); console.log("PASS streams: read here, checked, no money sent, twice is once, month, match, delete, Spotify's days, 320-1280, four languages"); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
