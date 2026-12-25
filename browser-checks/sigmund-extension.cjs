"use strict";
// The real extension, loaded in Chromium: the list goes from the page to its popup, and nothing else gets in.
// Needs Playwright's own Chromium (Chrome and Edge no longer load an unpacked extension from the command line):
//   DANZSTAK_CHROMIUM=<path, optional> node browser-checks/sigmund-extension.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { chromium } = require("playwright");
const folder = path.join(__dirname, "..", "extensions", "sigmund"), root = path.join(__dirname, "..");
(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sigmund-")), context = await chromium.launchPersistentContext(profile, { headless: true, ...(process.env.DANZSTAK_CHROMIUM ? { executablePath: process.env.DANZSTAK_CHROMIUM } : { channel: "chromium" }), args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`] });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker"), id = new URL(worker.url()).host;
    const list = { id: "sl_0000000000000002", status: "ready", revision: "r1", event: "Night", date: "2026-12-19", venue: "Paradiso", city: "Amsterdam", country: "NL", performer: "DJ Test", act: "dj", gig: "", society: "bumastemra", tracks: [{ title: "Song One", artist: "Another Act", writers: "Ana Rossi", spotify: "" }] };
    await context.route("https://danzstak.com/**", route => { const file = path.join(root, new URL(route.request().url()).pathname); return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: "" }); });
    await context.route("https://api.danzstak.com/**", route => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "https://danzstak.com", "access-control-allow-credentials": "true" }, body: JSON.stringify({ lists: [list], gigs: [], reminders: true, performer: "" }) }));
    const page = await context.newPage(); await page.goto("https://danzstak.com/setlists.html"); await page.locator(".set-open", { hasText: "Paradiso" }).click();
    await page.getByRole("button", { name: "Send to the Sigmund extension" }).click();
    const popup = await context.newPage(); await popup.waitForTimeout(500); await popup.goto(`chrome-extension://${id}/popup.html`);
    await popup.getByRole("button", { name: "Song One" }).waitFor(); assert.match(await popup.locator("main").innerText(), /off until the portal's terms allow it/);
    assert.equal(await popup.getByRole("link", { name: "Open MijnBumaStemra" }).getAttribute("href"), "https://mijn.bumastemra.nl"); await popup.setViewportSize({ width: 360, height: 640 }); await popup.screenshot({ path: "docs/screenshots/sigmund-extension-popup.png" });
    assert.ok(await popup.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    // Another DanzStak page can't hand it a list.
    await popup.getByRole("button", { name: "Forget this list" }).click(); await popup.getByText("No track list here yet").waitFor();
    const other = await context.newPage(); await other.goto("https://danzstak.com/shows.html"); assert.equal(await other.evaluate(() => document.documentElement.dataset.sigmundExtension), undefined); await other.evaluate(list => window.postMessage({ type: "danzstak:track-list", list }, location.origin), list); await other.waitForTimeout(300);
    await popup.reload(); await popup.getByText("No track list here yet").waitFor();
    // An act comes only from My EPK: the track lists page can't hand one over (docs/tasks/67-sigmund-browser.md).
    await page.evaluate(() => window.postMessage({ type: "danzstak:act", kit: { artistName: "Someone Else" }, epkUrl: "" }, location.origin)); await page.waitForTimeout(300); assert.equal((await worker.evaluate(() => chrome.storage.session.get("act"))).act, undefined);
    console.log("PASS Sigmund's extension: one list, handed over by a tap, from the track lists page only");
  } finally { await context.close(); fs.rmSync(profile, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
