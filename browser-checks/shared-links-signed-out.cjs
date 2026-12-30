"use strict";
// GROWTH part 1 (owner 2026-12-06): shared links work for a visitor who isn't signed in.
// - danzstak.com/p/<id> → post.html: a Public post shows its author, words and photo with the Join bar (320/360/390/430,
//   en/it/fr/es); a video shows its frame and "Join DanzStak to watch"; a post that isn't public says so, with the bar;
//   the bar always says Join (no waitlist, owner 29 Dec 2026); a member goes straight to the post in Mix.
// - An older link (feed.html#post-<id>) opened signed out lands on post.html, not the sign-in page.
// - A shop item, an event and a shop show the bar to a visitor and never to a member; the EPK puts it at the end of
//   the page (its Book bar holds the foot on phones).
// - The Join button is 44px, green, its centre reaches it, it goes to /?src=share; nothing overflows sideways.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/shared-links");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ID = "11111111-2222-4333-8444-555555555555";
const VIDEO = "11111111-2222-4333-8444-666666666666";
const PRIVATE = "11111111-2222-4333-8444-777777777777";
const JPEG = fs.readFileSync("assets/danzstak-christmas-card.jpg");
const JOIN = { en: "Join DanzStak", it: "Unisciti a DanzStak", fr: "Rejoins DanzStak", es: "Únete a DanzStak" };

async function open(browser, { width = 390, locale = "en-US", member = false, full = false, url }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: 780 }, locale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
    if (url.hostname === "api.danzstak.com") {
      const reply = (status, body) => route.fulfill({ status, headers: cors, body: JSON.stringify(body) });
      if (url.pathname === "/auth/session") return member ? reply(200, { authenticated: true, user: { sub: "m" } }) : reply(401, { authenticated: false });
      if (url.pathname === "/signup/status") return reply(200, full ? { open: false, left: 0 } : { open: true, left: 120 });
      if (url.pathname === `/share/post/${ID}/data`) return reply(200, { post: { id: ID, authorName: "Eroticon", text: "Peace & Happiness - Love & Friendliness. See you Friday.", photo: `https://danzstak.com/p/${ID}/card.jpg?v=20261206`, video: false } });
      if (url.pathname === `/share/post/${VIDEO}/data`) return reply(200, { post: { id: VIDEO, authorName: "Eroticon", text: "Live at East Cut", photo: "", video: true } });
      if (url.pathname.startsWith("/share/post/")) return reply(404, { error: "This post isn't public." });
      if (url.pathname.startsWith("/marketplace/bazaar/")) return reply(200, { product: { productId: ID, title: "Latch-On 12-inch", price: 2000, currency: "usd", sellerName: "Eroticon", images: [] } });
      if (url.pathname.startsWith("/marketplace/events/")) return reply(200, { event: { eventId: ID, title: "Techno at East Cut", startsAt: "2026-12-19T04:00:00Z", timezone: "America/Los_Angeles", venueName: "East Cut Park", venueAddress: "San Francisco", tiers: [], status: "published" } });
      if (url.pathname.startsWith("/marketplace/shop/")) return reply(200, { shop: { name: "Eroticon Records", memberId: ID, products: [] } });
      if (url.pathname.startsWith("/epk/public/")) return reply(404, { error: "Not found" });
      return reply(401, { error: "Authentication required" });
    }
    if (url.hostname === "danzstak.com" && url.pathname.endsWith("/card.jpg")) return route.fulfill({ status: 200, contentType: "image/jpeg", body: JPEG });
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors };
}

async function joinButton(page, where, width, language = "en") {
  const go = page.locator(".ds-join-go");
  await go.waitFor({ state: "visible", timeout: 8000 });
  assert.equal((await go.textContent()).trim(), JOIN[language], `${where}: Join words`);
  assert.equal(await go.getAttribute("href"), "/?src=share", `${where}: Join goes to sign-up`);
  await go.scrollIntoViewIfNeeded();
  const box = await go.boundingBox();
  assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 0.5, `${where}: Join is 44px and inside the screen`);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".ds-join-go")).backgroundColor), "rgb(21, 128, 61)", `${where}: green`);
  const hit = await page.evaluate(([x, y]) => { const node = document.elementFromPoint(x, y); return node?.closest(".ds-join-go") ? "" : `${node?.tagName}.${node?.className}#${node?.id} href=${node?.getAttribute?.("href")} in ${node?.parentElement?.tagName}.${node?.parentElement?.className} z=${getComputedStyle(node.closest("nav,header,footer,aside,div") || node).zIndex}`; }, [box.x + box.width / 2, box.y + box.height / 2]);
  assert.equal(hit, "", `${where}: centre reaches Join (covered by ${hit})`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${where}: nothing sideways`);
  assert.ok((await page.locator(".ds-join-bar").boundingBox()).height <= 90, `${where}: the bar stays one slim row`);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430]) for (const [locale, language] of [["en-US", "en"], ["it-IT", "it"], ["fr-FR", "fr"], ["es-ES", "es"]]) {
      const where = `post ${width}px ${language}`;
      const { context, page, errors } = await open(browser, { width, locale, url: `/post.html?id=${ID}` });
      await page.locator("#ppCard").waitFor({ state: "visible" });
      assert.equal(await page.locator("#ppName").textContent(), "Eroticon", `${where}: author`);
      assert.match(await page.locator("#ppText").textContent(), /See you Friday/, `${where}: words`);
      assert.equal(await page.evaluate(() => document.getElementById("ppPhoto").naturalWidth > 0), true, `${where}: photo shows`);
      assert.equal(await page.locator("#ppPlay").isVisible(), false, `${where}: a photo post has no "watch the video" line`);
      await joinButton(page, where, width, language);
      const card = await page.locator("#ppCard").boundingBox(), bar = await page.locator(".ds-join-bar").boundingBox();
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      const last = await page.locator("#ppCard").evaluate(node => node.getBoundingClientRect().bottom);
      assert.ok(last <= (await page.locator(".ds-join-bar").evaluate(node => node.getBoundingClientRect().top)) + 1, `${where}: the bar never covers the end of the post (${card.height}, ${bar.height})`);
      if (width === 390 && (language === "en" || language === "it")) await page.screenshot({ path: path.join(output, `post-390-${language}.png`), fullPage: true });
      assert.deepEqual(errors, [], `${where}: no page errors`);
      await context.close();
    }
    {
      const { context, page } = await open(browser, { url: `/post.html?id=${VIDEO}` });
      await page.locator("#ppPlay").waitFor({ state: "visible" });
      assert.match(await page.locator("#ppPlay").textContent(), /Join DanzStak to watch this video/);
      assert.equal(await page.locator("#ppPlay").getAttribute("href"), "/?src=share");
      await context.close();
    }
    {
      const { context, page } = await open(browser, { url: `/post.html?id=${PRIVATE}` });
      await page.locator("#ppStatus").filter({ hasText: "isn't public" }).waitFor();
      assert.equal(await page.locator("#ppCard").isHidden(), true, "a post that isn't public shows nothing of it");
      await joinButton(page, "private post", 390);
      await context.close();
    }
    {
      const { context, page } = await open(browser, { full: true, url: `/post.html?id=${ID}` });
      // No waitlist (owner 29 Dec 2026): even if the door said full, the bar still says Join.
      await joinButton(page, "door says full", 390);
      await context.close();
    }
    {
      const { context, page } = await open(browser, { member: true, url: `/post.html?id=${ID}` });
      await page.waitForURL(`${base}/feed.html#post-${ID}`, { timeout: 8000 });
      await context.close();
    }
    {
      const { context, page } = await open(browser, { url: `/feed.html#post-${ID}` });
      await page.waitForURL(`${base}/post.html?id=${ID}`, { timeout: 15000 });
      await context.close();
    }
    for (const url of [`/product.html?id=${ID}`, `/event.html?id=${ID}`, `/shop.html?member=${ID}`]) {
      const visitor = await open(browser, { url });
      await joinButton(visitor.page, url, 390);
      assert.equal(await visitor.page.locator(".ds-mobile-nav:visible").count(), 0, `${url}: the members' tab bar gives way to the Join bar`);
      await visitor.context.close();
      const member = await open(browser, { member: true, url });
      await member.page.waitForTimeout(1500);
      assert.equal(await member.page.locator(".ds-join-bar").count(), 0, `${url}: a member never sees the bar`);
      await member.context.close();
    }
    {
      const { context, page } = await open(browser, { url: `/epk.html?id=eroticon` });
      await joinButton(page, "EPK", 390);
      assert.equal(await page.locator(".ds-join-bar").evaluate(node => getComputedStyle(node).position), "static", "EPK: the bar sits at the end of the page");
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Shared links signed out: the post and the Join bar at 320-430 in en/it/fr/es, video, not public, Join even when full, member to Mix, old feed links, shop item, event, shop, EPK.");
})().catch(error => { console.error(error); process.exit(1); });
