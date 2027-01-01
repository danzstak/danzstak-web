"use strict";
// Friends and Following in columns on wider screens (owner 2026-12-12, his Friends screen on a 1920px desktop: "yoiu could
// make this 2 or 3 columns as users grow"). Phones keep one column; 1024px gives 2, 1440px and wider 3; each friend sits
// on a light card in the grid, rows read left to right in DOM order, the ⋯ stays 44px and works on a centre tap, nothing
// runs off the side. Serves the repository's own files; nothing reaches the web.
// Run: node browser-checks/friends-columns.cjs   (DANZSTAK_BROWSER_CHANNEL=bundled uses Playwright's own Chromium)
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const output = path.resolve("docs/screenshots/friends-columns");
fs.mkdirSync(output, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ME = id(1);
const people = Array.from({ length: 13 }, (_, i) => ({ memberId: id(i + 10), name: `Member ${String.fromCharCode(65 + i)}`, handle: `member${i}`, picture: "" }));
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const cases = [{ width: 320, cols: 1 }, { width: 390, cols: 1 }, { width: 900, cols: 2 }, { width: 1024, cols: 2 }, { width: 1440, cols: 3 }, { width: 1920, cols: 3 }];
// Owner 2026-12-29 (his Friends screen at 1920px, sent requests in one long column): "you can make the 3 rows for all
// sections of this page". Requests received, requests sent and Things in common use the same grid as the lists.
const incoming = people.slice(0, 3).map((p, i) => ({ ...p, email: `in${i}@example.com` }));
const outgoing = people.slice(3, 10);
const common = Array.from({ length: 6 }, (_, i) => ({ kind: i % 2 ? "tribe" : "place", label: `Place ${i}`, friends: people.slice(i, i + 2), others: 0 }));

async function columns(page, list) {
  return page.evaluate(selector => {
    const rows = [...document.querySelectorAll(`${selector} > .ds-row`)].filter(row => row.offsetParent).map(row => row.getBoundingClientRect());
    return { count: rows.length, cols: new Set(rows.map(r => Math.round(r.x))).size, rowsInOrder: rows.every((r, i) => i === 0 || r.y > rows[i - 1].y - 1 && (r.y > rows[i - 1].y + 1 || r.x > rows[i - 1].x)), overflow: document.documentElement.scrollWidth > innerWidth };
  }, list);
}

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const { width, cols } of cases) {
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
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
        if (url.pathname === "/friends/of") return route.fulfill(json({ isOwner: !url.searchParams.get("member"), listVisible: true, count: people.length, friends: people, common }));
        if (url.pathname === "/friends") return route.fulfill(json({ friends: people, incoming, outgoing }));
        if (url.pathname === "/follows") return route.fulfill(json({ followingList: people, followersList: [] }));
        return route.fulfill(json({}));
      });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${baseUrl}/friends.html`, { waitUntil: "domcontentloaded" });
      await page.locator("#friendsList > .ds-row").nth(people.length - 1).waitFor();

      const friends = await columns(page, "#friendsList");
      assert.equal(friends.count, people.length, `${width}px: every friend listed`);
      assert.equal(friends.cols, cols, `${width}px: Friends in ${cols} column(s), got ${friends.cols}`);
      assert.ok(friends.rowsInOrder, `${width}px: friends read left to right, row by row`);
      assert.equal(friends.overflow, false, `${width}px: nothing runs off the side`);
      if (cols > 1) {
        const card = await page.locator("#friendsList > .ds-row").first().evaluate(row => { const s = getComputedStyle(row), b = getComputedStyle(row, "::before"); return { radius: parseFloat(s.borderTopLeftRadius), border: parseFloat(s.borderTopWidth), divider: b.display }; });
        assert.ok(card.radius >= 4 && card.border >= 1, `${width}px: each friend on a card (4px corners in the magazine look, 12px+ in the others)`);
        assert.equal(card.divider, "none", `${width}px: no full-width divider lines in the grid`);
      }
      // Requests: each group is a grid like the lists, and each request's button sits at the right of the name, not under it.
      const sent = await columns(page, "#friendsRequests .friends-requests-list:last-of-type");
      assert.equal(sent.count, outgoing.length, `${width}px: every sent request listed`);
      assert.equal(sent.cols, cols, `${width}px: Requests sent in ${cols} column(s), got ${sent.cols}`);
      assert.ok(sent.rowsInOrder && !sent.overflow, `${width}px: requests read row by row, nothing off the side`);
      const got = await columns(page, "#friendsRequests .friends-requests-list:first-of-type");
      assert.equal(got.cols, Math.min(cols, incoming.length), `${width}px: Friend requests in ${Math.min(cols, incoming.length)} column(s), got ${got.cols}`);
      for (const selector of ["#friendsRequests .friends-requests-list:last-of-type > .ds-row", "#friendsRequests .friends-requests-list:first-of-type > .ds-row"]) {
        const beside = await page.locator(selector).first().evaluate(row => {
          const name = row.querySelector(".ds-row__name").getBoundingClientRect(), actions = row.querySelector(".ds-row__actions").getBoundingClientRect(), card = row.getBoundingClientRect();
          const buttons = [...row.querySelectorAll(".ds-row__actions .ds-btn")].map(b => b.getBoundingClientRect());
          return { right: actions.left >= name.right - 1, sameLine: actions.top < name.bottom && actions.bottom > name.top, inside: actions.right <= card.right + 1, tall: buttons.every(b => b.height >= 44) };
        });
        assert.ok(beside.right && beside.sameLine, `${width}px: the request's button sits beside the name (${selector})`);
        assert.ok(beside.inside && beside.tall, `${width}px: request buttons stay inside the card and 44px tall`);
      }

      // The ⋯ keeps its 44px and opens the sheet on a centre tap.
      const more = page.locator("#friendsList > .ds-row").nth(Math.min(cols, people.length) - 1).locator(".ds-row__more");
      await more.scrollIntoViewIfNeeded();
      const box = await more.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, `${width}px: ⋯ is 44px`);
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      assert.ok(await more.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `${width}px: nothing covers the ⋯`);
      await page.screenshot({ path: path.join(output, `friends-${width}.png`) });
      await page.mouse.click(x, y);
      await page.locator(".ds-sheet.is-open").waitFor();
      await page.keyboard.press("Escape");

      await page.locator("#tab-following").click();
      await page.locator("#followingList > .ds-row").nth(people.length - 1).waitFor();
      const following = await columns(page, "#followingList");
      assert.equal(following.cols, cols, `${width}px: Following in ${cols} column(s), got ${following.cols}`);
      assert.equal(following.overflow, false);
      await page.screenshot({ path: path.join(output, `following-${width}.png`) });

      // Things in common shows on someone else's Friends screen.
      await page.goto(`${baseUrl}/friends.html?member=${id(99)}#common`, { waitUntil: "domcontentloaded" });
      await page.locator("#commonList > .ds-row").nth(common.length - 1).waitFor();
      const shared = await columns(page, "#commonList");
      assert.equal(shared.cols, cols, `${width}px: Things in common in ${cols} column(s), got ${shared.cols}`);
      assert.equal(shared.overflow, false);
      assert.deepEqual(errors, [], `${width}px: no page errors`);
      await context.close();
    }
    console.log("Friends columns: 1 on phones, 2 at 900-1024px, 3 at 1440px and up for requests received and sent, Friends, Following and Things in common; request buttons beside the name; cards with no dividers, ⋯ 44px and tappable.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
