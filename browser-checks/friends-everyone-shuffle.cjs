"use strict";
// Everyone on DanzStak in a new order on every visit (owner 2026-12-02, his Friends screen with the list in name order:
// "These should jumble up so they are never in the same order. Mix up all the users on danzstak every new time someone
// hits this page"). Five visits on one phone: every member listed once each time, the count right, and no visit shows the
// order of the visit before. 390px. Serves the repository's own files; nothing reaches the web.
// Run: node browser-checks/friends-everyone-shuffle.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ME = id(1);
const names = ["Craig B", "DanzStak", "Gabe", "Hodinsky15", "Mary", "Scolex", "Ana Riot", "Bo Static"];
const users = names.map((name, index) => ({ memberId: id(index + 10), name, handle: name.toLowerCase().replace(/\W+/g, ""), friendStatus: "none" }));
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", isMobile: true, hasTouch: true });
    await context.route(`${baseUrl}/**`, route => {
      const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await context.route("https://api.danzstak.com/**", route => {
      const request = route.request(), url = new URL(request.url());
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" } });
      if (url.pathname === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: ME } }));
      if (url.pathname === "/profiles") return route.fulfill(json({ memberId: ME, isOwner: true, name: "Eroticon", handle: "eroticon" }));
      if (url.pathname === "/friends/of") return route.fulfill(json({ isOwner: true, listVisible: true, count: 0, friends: [], common: [] }));
      if (url.pathname === "/people") return route.fulfill(json({ users }));
      return route.fulfill(json({}));
    });
    const orders = [];
    for (let visit = 0; visit < 5; visit++) {
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${baseUrl}/friends.html`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.querySelectorAll("#friendsEveryoneList > *").length === 8, null, { timeout: 15000 });
      const shown = await page.$$eval("#friendsEveryoneList > *", rows => rows.map(row => row.textContent.replace(/\s+/g, " ").trim()));
      const order = names.map(name => shown.findIndex(text => text.includes(`${name}@`)));
      assert.ok(order.every(index => index >= 0) && new Set(order).size === 8, `visit ${visit + 1}: every member once (${shown.join(" | ")})`);
      assert.match(await page.locator("#friendsEveryoneTitle").innerText(), /· 8$/);
      const key = shown.map(text => names.find(name => text.includes(`${name}@`))).join(",");
      if (orders.length) assert.notEqual(key, orders.at(-1), `visit ${visit + 1} shows the same order as the visit before`);
      orders.push(key);
      assert.deepEqual(errors, []);
      await page.close();
    }
    assert.ok(new Set(orders).size >= 4, `the order changes visit to visit (${new Set(orders).size} different in 5)`);
    assert.ok(orders.some(order => order !== names.join(",")), "not stuck in name order");
    await context.close();
    console.log(`Everyone on DanzStak shuffle: 5 visits, every member once each time, never the order of the visit before (${new Set(orders).size} different orders), 390px.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
