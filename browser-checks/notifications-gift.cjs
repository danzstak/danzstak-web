"use strict";
// Owner 2026-12-07: "i tried to send translation credit to mary and she never recieved them". The 30 minutes reached her
// account, but nothing told her. A gift from Admin → Give credits now shows in the bell: "Gift from DanzStak: 30 min of
// live translation", the DanzStak logo as the picture, a tap goes where it is used (SYNC for minutes, the EPK builder for
// an AI EPK). Mix's Notifications at 320/360/390/430px in English and Italian; the row is a 44px+ tap target, centre tapped.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111";
const gifts = [
  { type: "gift", product: "translationMinutes", quantity: 30, name: "DanzStak", memberId: "", picture: "", preview: "", createdAt: new Date(Date.now() - 3600e3).toISOString(), unread: true },
  { type: "gift", product: "aiEpk", quantity: 1, name: "DanzStak", memberId: "", picture: "", preview: "", createdAt: new Date(Date.now() - 7200e3).toISOString(), unread: true }
];
// Sigmund's own to-dos and news for an owner (sigmund-surroundings.mjs): his face, the server's words, and the tap opens the thing itself.
const RUN = "https://github.com/danzstak/danzstak-web/actions/runs/52172567151", SHOP = "https://chromewebstore.google.com/detail/sigmund-by-danzstak/ceoclppblknajicldpimkajbgdodogon";
const his = [["sigmund_todo", "Update #298 waits for your Approve in GitHub.", RUN, RUN], ["sigmund_news", "I'm in the Chrome store now: version 2.7.0.", SHOP, SHOP], ["sigmund_todo", "Members' reports waiting for you: 2.", "ops.html#reports", "ops.html#reports"], ["sigmund_todo", "<b>x</b>", "https://evil.test/", "ops.html"]];
gifts.push(...his.map(([type, title, place]) => ({ type, title, place, name: "Sigmund", memberId: "", picture: "", preview: "", createdAt: new Date(Date.now() - 9000e3).toISOString(), unread: true })));
const want = {
  "en-US": ["Gift from DanzStak: 30 min of live translation", "Gift from DanzStak: AI EPK × 1"],
  "it-IT": ["Regalo da DanzStak: 30 min di traduzione dal vivo", "Regalo da DanzStak: AI EPK × 1"]
};
(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const [locale, lines] of Object.entries(want)) for (const width of [320, 360, 390, 430]) {
      if (locale === "it-IT" && width !== 390) continue;
      const label = `${locale} ${width}px`;
      const context = await browser.newContext({ viewport: { width, height: 844 }, locale, serviceWorkers: "block", hasTouch: true });
      await context.addInitScript(() => { try { localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {} });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true" };
        const body = p === "/auth/session" ? { authenticated: true, user: { sub: me, email: "me@example.test" } }
          : p === "/profiles" ? { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true, cloudProfile: true } }
          : p === "/notifications" ? { notifications: [] } : p === "/engagement-notifications" ? { notifications: gifts }
          : p === "/secure-posts" ? { posts: [] } : p === "/stories" ? { stories: [], reels: [] } : {};
        return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      });
      await page.goto(`${base}/feed.html#notifications`, { waitUntil: "domcontentloaded" });
      try { await page.waitForSelector('.notification-row[data-kind="gift"]', { timeout: 20000 }); }
      catch { failures.push(`${label}: no gift row in Notifications`); await context.close(); continue; }
      const rows = await page.$$eval('.notification-row[data-kind="gift"]', nodes => nodes.map(node => {
        const box = node.getBoundingClientRect(), target = node.querySelector(".ds-row__target");
        return { text: node.querySelector(".ds-row__text")?.textContent.trim(), href: target?.getAttribute("href") || "", height: box.height, right: box.right, img: node.querySelector("img")?.getAttribute("src") || "", badge: !!node.querySelector("[class*='badge']") };
      }));
      if (rows.length !== 2) failures.push(`${label}: ${rows.length} gift rows, expected 2`);
      lines.forEach((line, index) => { if (rows[index]?.text !== line) failures.push(`${label}: row ${index + 1} reads "${rows[index]?.text}", expected "${line}"`); });
      if (rows[0] && !/messages\.html$/.test(rows[0].href)) failures.push(`${label}: minutes open "${rows[0].href}", expected SYNC`);
      if (rows[1] && !/epk\.html$/.test(rows[1].href)) failures.push(`${label}: AI EPK opens "${rows[1].href}", expected the EPK builder`);
      for (const row of rows) {
        if (row.height < 44) failures.push(`${label}: gift row ${row.height}px tall, under 44`);
        if (row.right > width + 0.5) failures.push(`${label}: gift row runs past the screen (${row.right}px)`);
        if (!/danzstak-logo/.test(row.img)) failures.push(`${label}: the gift row's picture is "${row.img}", not the DanzStak logo`);
      }
      // His notes lie in one folder, closed until tapped (30 Dec 2026).
      await page.locator('.notification-row[data-kind="folder"] .ds-row__target').click();
      const own = await page.$$eval('.notification-row[data-kind^="sigmund_"]', nodes => nodes.map(node => ({ text: node.querySelector(".ds-row__text")?.textContent.trim(), href: node.querySelector(".ds-row__target")?.getAttribute("href") || "", img: node.querySelector("img")?.getAttribute("src") || "", height: node.getBoundingClientRect().height, right: node.getBoundingClientRect().right })));
      if (own.length !== his.length) failures.push(`${label}: ${own.length} rows from Sigmund, expected ${his.length}`);
      for (const [, title, , opens] of his) { const row = own.find(item => item.text === `Sigmund: ${title}`); if (!row) failures.push(`${label}: no row "Sigmund: ${title}"`); else if (row.href !== opens || !/sigmund-face/.test(row.img) || row.height < 44 || row.right > width + 0.5) failures.push(`${label}: Sigmund's row is ${JSON.stringify(row)}`); }
      if (width === 390 && locale === "en-US") {
        await page.screenshot({ path: "docs/screenshots/notifications-gift-390.png" }).catch(() => {});
        // Centre tap on the first row's text goes to SYNC.
        const box = await page.$eval('.notification-row[data-kind="gift"] .ds-row__text', node => { const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        await Promise.all([page.waitForURL(/messages\.html/, { timeout: 10000 }).catch(() => failures.push(`${label}: centre tap on the gift did not open SYNC`)), page.touchscreen.tap(box.x, box.y)]);
      }
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("Notifications gift: ok (320-430px, English and Italian; the DanzStak logo, 44px rows, a centre tap opens SYNC).");
})().catch(error => { console.error(error); process.exitCode = 1; });
