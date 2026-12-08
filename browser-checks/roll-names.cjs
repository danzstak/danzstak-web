"use strict";
// Owner 8 Dec (phone screenshot of The Roll): "Says Danzstak member over the video", "Came from Eroticon and I tagged Bert".
// A video just posted reached The Roll without its maker's name, and every card drew its name twice.
// Real browser, touch, 320/360/390/430px: each Roll card shows its maker's name exactly once and never "DanzStak member".
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = "https://review.danzstak.test";
const me = "11111111-1111-4111-8111-111111111111";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const cors = { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
const at = minutes => new Date(Date.now() - minutes * 60000).toISOString();
const textPost = (id, minutes) => ({ postId: `rollnames-${id}`, userId: me, authorMemberId: me, authorName: "Eroticon", content: `Post ${id}`, createdAt: at(minutes), audience: "public", isOwner: true, reactionCounts: {} });
const videoPost = (id, minutes) => ({ ...textPost(id, minutes), mediaType: "video", mediaKey: `uploads/${id}.webm`, mediaUrl: `${origin}/__video/${id}.webm`, reel: true, mediaRatio: 0.5625 });
// v1 is a video just posted: like the server's reply to a new post, it carries no authorName.
const fresh = videoPost("v1", 1); delete fresh.authorName;
const posts = [textPost("a", 10), fresh, textPost("b", 30), videoPost("v2", 40), textPost("c", 50), textPost("d", 60), textPost("e", 70)];

async function open(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.route(`${origin}/**`, route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/__video/")) return route.fulfill({ status: 404, body: "" });
    let file = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!file.startsWith(process.cwd()) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route(url => !url.href.startsWith(origin) && !url.href.startsWith("https://api.danzstak.com"), route => route.fulfill({ status: 204, body: "" }));
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname;
    const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me, email: "rollnames@danzstak.invalid" } });
    if (p === "/profiles" || p === "/profile") return reply({ profile: { memberId: me, name: "Eroticon", handle: "eroticon", username: "eroticon", isOwner: true, onboarded: true } });
    if (p === "/secure-posts") return reply({ posts });
    if (p === "/stories") return reply({ stories: [], reels: [], dailyTakeCount: 0 });
    if (p === "/engagement") return reply({ reactionCounts: {}, comments: [] });
    return reply({});
  });
  await page.goto(`${origin}/feed.html`, { waitUntil: "load" });
  await page.locator(".reels-rail .reel-card").first().waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(1200);
  return { context, page };
}


(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const width of [320, 360, 390, 430]) {
      const { context, page } = await open(browser, width);
      try {
        await page.waitForFunction(() => document.querySelectorAll(".reels-rail .reel-card").length >= 2, null, { timeout: 15000 });
        await page.waitForTimeout(600);
        const cards = await page.evaluate(() => [...document.querySelectorAll(".reels-rail .reel-card .reel-details")].map(details =>
          [...details.children].filter(el => getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0 && el.textContent.trim()).map(el => el.textContent.trim())));
        console.log(`${width}px`, JSON.stringify(cards));
        cards.forEach((lines, i) => {
          if (lines.some(line => /DanzStak member/.test(line))) failures.push(`${width}px card ${i + 1}: says "DanzStak member"`);
          const named = lines.filter(line => line === "Eroticon").length;
          if (named !== 1) failures.push(`${width}px card ${i + 1}: shows the name ${named} times (${lines.join(" | ")})`);
        });
        if (process.env.DANZSTAK_CAPTURE_DIR) await page.locator(".reels-rail").first().screenshot({ path: path.join(process.env.DANZSTAK_CAPTURE_DIR, `roll-names-${width}.png`) }).catch(() => {});
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("Every Roll card shows its maker's name once, also a video just posted, at 320-430px.");
})().catch(error => { console.error(error); process.exit(1); });
