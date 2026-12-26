"use strict";
// My Numbers (spec 68): add a release, match a listing, report a gig, read the chart; phones and a computer, four languages.
// Run with a local server: DANZSTAK_BASE_URL=http://127.0.0.1:8132 node browser-checks/my-numbers.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const WORDS = JSON.parse(fs.readFileSync(`${__dirname}/../assets/my-numbers.js`, "utf8").match(/WORDS = (\{.*\});/)[1]);
const LP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1", TEE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", GIG = { gig: "venue:v1|2026-12-19", date: "2026-12-19", venue: "Bottom of the Hill", city: "San Francisco" };
(async () => {
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch({ headless: true, ...(channel === "bundled" ? {} : { channel }) });
  try {
    for (const [width, lang, scheme] of [[320, "fr", "light"], [360, "it", "dark"], [390, "en", "light"], [430, "es", "light"], [1280, "en", "dark"]]) {
      const t = (text, values = {}) => String(WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, hasTouch: width < 600, serviceWorkers: "block" }), page = await context.newPage(), errors = [], sent = [];
      page.on("pageerror", error => errors.push(error.message)); page.on("dialog", dialog => dialog.accept()); await context.addInitScript(code => localStorage.setItem("danzstak_language", code), lang);
      const releases = [], links = {}; let reports = [], refuse = "";
      const view = days => {
        const matched = Boolean(links[LP]?.releaseId), shows = reports.length ? reports[0].lines.reduce((sum, line) => sum + Number(line.units), 0) : null, series = Array.from({ length: days }, (_, index) => ({ date: new Date(Date.UTC(2026, 11, 25) - (days - 1 - index) * 864e5).toISOString().slice(0, 10), bazaar: matched && index % 5 === 1 ? 3 + index % 4 : 0, shows: shows === null ? null : 0 }));
        if (shows !== null) series.find(day => day.date === GIG.date).shows = shows;
        const bazaar = series.reduce((sum, day) => sum + day.bazaar, 0), row = { bazaar, shows };
        return { days, from: series[0].date, to: "2026-12-25", totals: { bazaar: { value: bazaar, prev: matched ? 10 : 0 }, shows: { value: shows, prev: null } }, series, byFormat: matched ? [{ format: "vinyl", ...row }] : [], releases: releases.map(release => ({ ...release, ...row })), listings: [[LP, "Night Drive with a very long name for one record 12\" vinyl"], [TEE, "T-shirt"]].map(([productId, title]) => ({ productId, title, units: matched ? 0 : 9, releaseId: "", format: "", skip: false, ...(links[productId] || { suggested: productId === LP ? releases[0]?.id || "" : "", suggestedFormat: productId === LP ? "vinyl" : "" }) })), reports, gigs: reports.length ? [] : [GIG], testOrders: 1, incomplete: false, artist: "Test Act" };
      };
      await page.route("https://api.danzstak.com/**", async route => {
        const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, request = route.request(), reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
        if (request.url().includes("view=streams")) return reply({ sources: [] }); // my-streams.cjs checks that part
        if (request.url().includes("view=watch")) return reply({}); // and my-watch.cjs this one
        if (request.method() !== "POST") return reply(view(Number(new URL(request.url()).searchParams.get("days"))));
        const data = request.postDataJSON(); sent.push(data); if (refuse) return reply({ error: refuse }, 400);
        if (data.op === "release") { releases.push({ ...data.release, id: "rl_0000000000000001" }); return reply({ id: "rl_0000000000000001" }); }
        if (data.op === "listing") { links[data.productId] = data; return reply({ productId: data.productId }); }
        if (data.op === "report") { reports = [{ ...data.report, lines: data.report.lines.filter(line => line.units).map(line => ({ ...line, units: Number(line.units) })), id: "mr_0000000000000001", revision: "r1" }]; return reply({ id: "mr_0000000000000001" }); }
        return reply({});
      });
      const button = name => page.getByRole("button", { name, exact: true }), field = name => page.getByLabel(t(name), { exact: true }), stat = turn => page.locator(".num-stat__value").nth(turn).textContent();
      // Taps land on the middle of the control, the way a thumb does.
      const tap = async locator => { await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); };
      const looks = async where => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where}: nothing is cut at ${width}px`);
        assert.deepEqual(await page.locator(".numbers button, .numbers a, .numbers input, .numbers select, .numbers summary, .ds-appbar a").evaluateAll(nodes => nodes.filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).map(node => node.textContent || node.type)), [], `${where}: 44px targets at ${width}px`);
        assert.equal(await page.locator(".numbers input, .numbers select, .numbers textarea").evaluateAll(nodes => nodes.filter(node => parseFloat(getComputedStyle(node).fontSize) < 16).length), 0, `${where}: a phone doesn't zoom into a field`);
        if (width !== 430) await page.screenshot({ path: `docs/screenshots/my-numbers/${where}-${width}-${lang}.png`, fullPage: true, style: ".ds-appbar{position:static!important}.num-say{display:none}" });
      };
      await page.goto(`${base}/numbers.html`, { waitUntil: "domcontentloaded" }); await page.getByRole("heading", { name: t("Records sold") }).waitFor();
      assert.equal(await stat(0), "0"); assert.equal(await stat(1), "--", "unknown is never 0"); await looks("start");
      // A release, then the listing it belongs to: a suggestion waits for the member's yes.
      await tap(button(t("Add a release"))); assert.equal(await field("Artist").inputValue(), "Test Act"); await field("Title").fill("Night Drive"); refuse = "Check the year."; await tap(button(t("Save"))); await page.getByText(t("Check the year."), { exact: true }).waitFor(); assert.equal(await field("Title").inputValue(), "Night Drive", "a refused save keeps what was typed"); refuse = "";
      await page.locator("summary").click(); await looks("release"); await tap(button(t("Save")));
      await page.getByText(t("Is this {title}, {format}?", { title: "Night Drive", format: t("Vinyl") })).waitFor(); assert.equal(await stat(0), "0"); await looks("match");
      await tap(page.getByRole("button", { name: new RegExp(`^${t("Yes")}: Night Drive`) })); await page.locator(".num-match").nth(1).waitFor({ state: "detached" }); assert.notEqual(await stat(0), "0");
      assert.deepEqual([sent.at(-1).productId, sent.at(-1).releaseId, sent.at(-1).format], [LP, "rl_0000000000000001", "vinyl"]);
      await tap(page.getByRole("button", { name: `${t("Not a record")}: T-shirt` })); await page.getByText(t("Not records ({n})", { n: "1" })).waitFor();
      // The gig from the calendar, with the record's line already there.
      await tap(page.locator(".num-row--open", { hasText: GIG.venue })); assert.equal(await field("Venue").inputValue(), GIG.venue); assert.equal(await field("Date").inputValue(), GIG.date);
      await field("Units").fill("14"); await looks("report"); await tap(button(t("Save"))); await page.locator(".num-stat__value", { hasText: "14" }).waitFor(); assert.equal(sent.at(-1).report.gig, GIG.gig); assert.equal(sent.at(-1).report.lines[0].units, "14");
      assert.ok(await page.getByText(t("Reported by the artist"), { exact: true }).first().isVisible());
      // The chart reads out one day, by pointer and by keyboard; the periods refetch.
      const chart = page.locator(".num-chart"); await chart.scrollIntoViewIfNeeded(); const box = await chart.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + 60); assert.ok(await page.locator(".num-tip").isVisible()); const tip = await page.locator(".num-tip").boundingBox(); assert.ok(tip.x >= box.x - 1 && tip.x + tip.width <= box.x + box.width + 1, "the readout stays inside");
      await page.mouse.move(0, 0); await chart.focus(); const last = await page.locator(".num-tip").textContent(); await page.keyboard.press("ArrowLeft"); assert.notEqual(await page.locator(".num-tip").textContent(), last); await page.evaluate(() => document.activeElement.blur());
      await page.locator("summary", { hasText: t("See the days") }).click(); assert.ok(await page.locator(".num-table tr").count() > 2); await page.locator("summary", { hasText: t("See the days") }).click(); await looks("sold");
      await tap(button(t("{n} days", { n: 90 }))); await page.waitForFunction(() => document.querySelector(".num-line--a")?.getAttribute("points").split(" ").length === 90);
      // Back leaves a form for the numbers.
      await tap(page.locator(".num-row--open", { hasText: "Night Drive" })); await page.getByRole("heading", { name: t("Bazaar listings for this release") }).waitFor(); await page.goBack(); await page.getByRole("heading", { name: t("Records sold") }).waitFor();
      if (lang !== "en") for (const text of Object.keys(WORDS[lang]).filter(text => WORDS[lang][text] !== text && text.length > 6)) assert.equal(await page.getByText(text, { exact: true }).count(), 0, `${lang}: ${text}`);
      assert.deepEqual(errors, []); await context.close();
    }
    const out = await browser.newContext(), page = await out.newPage(); await page.route("https://api.danzstak.com/**", route => route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: "{}" }));
    await page.goto(`${base}/numbers.html`); assert.match(await page.getByRole("link", { name: "Log In" }).getAttribute("href"), /next=%2Fnumbers\.html$/); await out.close();
    console.log("PASS My Numbers: release, match, gig report, chart by pointer and keyboard, 320-1280, four languages, signed out");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
