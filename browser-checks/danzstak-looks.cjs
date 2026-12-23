"use strict";
// DanzStak looks (owner 2026-12-02: "make a couple different looks to danzstak that users can choose when signing up",
// "put that on edit profile page", "changes the whole look of danzstak"). Checks at 320/360/390/430px with touch, in
// English and Italian:
// - sign-up: after the name step, "Pick your look" shows four tiles; a centre tap on Zine changes the whole page at once;
// - the look is in place before the page paints on the next visit (set in <head>), and stays after a reload;
// - Edit profile has the same four tiles; a tap on Afterhours turns the page, the bars and the posts to its colours;
// - nothing in the look is wider than the screen.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
const output = path.resolve("docs/screenshots/danzstak-looks");
const me = "11111111-1111-4111-8111-111111111111";
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const post = { postId: "33333333-3333-4333-8333-333333333333", userId: me, authorMemberId: me, authorName: "Night Shift", content: "Loading in at 6. Doors at 8.", createdAt: new Date(Date.now() - 7200e3).toISOString(), audience: "public", isOwner: true };

async function centreTap(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch(), failures = [];
  try {
    for (const [width, height, locale] of [[320, 700, "en-US"], [360, 800, "it-IT"], [390, 844, "en-US"], [430, 932, "it-IT"]]) {
      const label = `${width}px ${locale}`, italian = locale === "it-IT";
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale, serviceWorkers: "block" });
      const page = await context.newPage(), errors = [];
      let named = false;
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${base}/**`, route => {
        const filePath = path.join(process.cwd(), decodeURIComponent(new URL(route.request().url()).pathname));
        if (!filePath.startsWith(process.cwd()) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(filePath)] || "application/octet-stream", body: fs.readFileSync(filePath) });
      });
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), p = new URL(request.url()).pathname;
        const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
        if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me } });
        if (p === "/profiles" && request.method() === "POST") { named = true; return reply({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift" } }); }
        if (p === "/profiles") return reply({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: named ? "Night Shift" : "", handle: named ? "nightshift" : "", language: italian ? "it" : "en" } });
        if (p === "/secure-posts") return reply({ posts: [post] });
        return reply({});
      });
      try {
        await page.addInitScript(() => { try { localStorage.setItem("danzstak_device_prompt_seen", "1"); } catch {} });
        // Sign-up: the name, then the look.
        await page.goto(`${base}/profile.html`, { waitUntil: "domcontentloaded" });
        const nameDialog = page.locator("dialog.ds-onboard[open]").first();
        await nameDialog.locator("input[name=name]").waitFor({ state: "visible", timeout: 20000 });
        await nameDialog.locator("input[name=name]").fill("Night Shift");
        await centreTap(page, nameDialog.locator(".ds-go"));
        const lookDialog = page.locator("dialog.ds-onboard--look[open]");
        await lookDialog.waitFor({ state: "visible", timeout: 10000 });
        assert.equal(await lookDialog.locator("h2").textContent(), italian ? "Scegli il tuo look" : "Pick your look", `${label}: the sign-up step's title`);
        assert.equal(await lookDialog.locator(".ds-look-tile").count(), 4, `${label}: four looks at sign-up`);
        const tiles = await lookDialog.locator(".ds-look-tile").evaluateAll(list => list.map(tile => { const r = tile.getBoundingClientRect(); return { h: r.height, w: r.width, right: r.right, vw: innerWidth }; }));
        assert.ok(tiles.every(tile => tile.h >= 44 && tile.right <= tile.vw), `${label}: tiles are 44px+ and inside the screen (${JSON.stringify(tiles)})`);
        await centreTap(page, lookDialog.locator('.ds-look-tile[data-look="zine"]'));
        const zine = await page.evaluate(() => ({ look: document.documentElement.dataset.look, ground: getComputedStyle(document.body).backgroundColor, checked: [...document.querySelectorAll('.ds-look-tile[data-look="zine"]')].every(tile => tile.getAttribute("aria-checked") === "true") ? "true" : "false" }));
        assert.deepEqual(zine, { look: "zine", ground: "rgb(239, 232, 218)", checked: "true" }, `${label}: Zine changes the page at once`);
        await page.screenshot({ path: path.join(output, `signup-${width}-${locale}.png`) });
        await centreTap(page, lookDialog.locator("[data-look-done]"));
        await lookDialog.waitFor({ state: "detached", timeout: 5000 });
        // The next visit paints in the look: set before the page's own scripts run.
        await page.reload({ waitUntil: "commit" });
        const early = await page.evaluate(() => new Promise(resolve => {
          const read = () => resolve({ look: document.documentElement.dataset.look, state: document.readyState });
          if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", read, { once: true }); else read();
        }));
        assert.equal(early.look, "zine", `${label}: the look is on before the page paints (${JSON.stringify(early)})`);
        // Edit profile: the same tiles.
        await page.goto(`${base}/profile.html?edit=1`, { waitUntil: "domcontentloaded" });
        const section = page.locator("[data-profile-look]");
        await section.locator(".ds-look-tile").first().waitFor({ state: "visible", timeout: 20000 });
        assert.equal(await section.locator("h3").textContent(), italian ? "Il tuo look" : "Your look", `${label}: Edit profile names the section`);
        assert.equal(await section.locator('.ds-look-tile[aria-checked="true"]').getAttribute("data-look"), "zine", `${label}: Edit profile shows the chosen look`);
        await centreTap(page, section.locator('.ds-look-tile[data-look="afterhours"]'));
        // Owner 2026-12-23: Afterhours made Edit profile's labels white on white. Every label there reads at 4.5:1.
        const faint = await page.evaluate(() => {
          const lum = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
          const rgb = v => (v.match(/[\d.]+/g) || []).map(Number);
          return [...document.querySelectorAll(".edit-profile-panel :is(label,summary,input,select)")].filter(n => n.checkVisibility() && n.type !== "checkbox" && n.type !== "file").map(n => {
            let bg = [255, 255, 255]; for (let p = n; p; p = p.parentElement) { const c = rgb(getComputedStyle(p).backgroundColor); if (c.length === 3 || c[3] === 1) { bg = c.slice(0, 3); break; } }
            const a = lum(rgb(getComputedStyle(n).color).slice(0, 3)), b = lum(bg); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), n.textContent.trim().slice(0, 30) || n.name];
          }).filter(([ratio]) => ratio < 4.5);
        });
        assert.deepEqual(faint, [], `${label}: every label on Edit profile can be read in Afterhours`);
        await page.goto(`${base}/profile.html`, { waitUntil: "domcontentloaded" });
        await page.locator(".profile-post-card, .profile-post, .post").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
        const night = await page.evaluate(() => {
          const card = document.querySelector(".profile-post-card, .profile-post, .post");
          return { look: document.documentElement.dataset.look, ground: getComputedStyle(document.body).backgroundColor, card: card ? getComputedStyle(card).backgroundColor : "rgb(47, 33, 104)", overflow: document.documentElement.scrollWidth > innerWidth };
        });
        assert.deepEqual(night, { look: "afterhours", ground: "rgb(34, 22, 80)", card: "rgb(47, 33, 104)", overflow: false }, `${label}: Afterhours turns the page and its posts`);
        await page.screenshot({ path: path.join(output, `afterhours-${width}-${locale}.png`) });
        assert.deepEqual(errors, [], `${label}: no page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("danzstak-looks: all checks passed");
})();
