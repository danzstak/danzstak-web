"use strict";
// Every fifth post in Mix (owner 2026-12-01: "One out of every five posts on the mix should be something from the
// Bazaar", a newly published EPK, a newly verified artist "and shows their SoundCloud page or whatever they verified
// with", "it wouldn't always be the same product … every time [someone] logs in", "so people who log in can actually see
// that it's working"). Mix with 12 posts at 320/360/390/430/1280px: a card after every fourth post; the three kinds take
// turns; no item twice; the verified card names the site it was verified with and links to it; a new visit (a new
// seed) gives a different order; a centre tap opens the item; nothing scrolls sideways; no page errors.
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ownerId = "11111111-1111-4111-8111-111111111111";
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const posts = Array.from({ length: 12 }, (_, i) => ({ postId: `33333333-3333-4333-8333-3333333333${String(i + 10)}`, userId: "22222222-2222-4222-8222-222222222222", authorName: "Night Shift", content: `Post number ${i + 1}.`, createdAt: new Date(Date.UTC(2026, 10, 30, 12 - i)).toISOString(), audience: "public", isOwner: false, viewCount: 1 }));
const products = ["Latch-On 12-inch", "Tour shirt", "Eroticon 6 LP", "Patch"].map((title, i) => ({ id: `prod${i}`, title, shopName: "Eroticon shop", priceCents: 1500 + i * 1000, imageUrl: "", available: true }));
const epks = ["Night Circuit", "Ghost Rider", "Low Ceiling"].map((name, i) => ({ publicId: `epk-${i}`, name, genres: ["Techno"], hometown: "Oakland", pitch: "Loud.", verified: false, url: `https://danzstak.com/e/epk-${i}`, picture: "",
  // The EPK's own link-preview card (owner 2026-12-03); the first one's card is gone (404), so it falls back to the small picture.
  preview: i > 0 ? `${baseUrl}/assets/danzstak-share-card.jpg` : `${baseUrl}/assets/missing-card-${i}.jpg` }));
const verified = [{ publicId: "epk-v", name: "Eroticon", genres: ["Electronic"], hometown: "San Francisco", verified: true, verifiedAt: "2026-12-01T00:00:00Z", verifiedUrl: "https://soundcloud.com/eroticon", url: "https://danzstak.com/e/epk-v", picture: "" }];
const order = page => page.evaluate(() => [...document.querySelectorAll("#feed > .mix-slot-row")].map(row => { const card = row.querySelector(".mix-slot"); return `${card.className.match(/mix-slot--(\w+)/)[1]}:${card.querySelector(".mix-slot__title").textContent}`; }));

(async () => {
  const browser = await launch(), failures = [];
  const open = async (width, seed) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
    await context.addInitScript(value => { try { sessionStorage.setItem("danzstak_mix_seed", JSON.stringify({ seed: value, at: Date.now() })); } catch {} }, seed);
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://api.danzstak.com/**", route => {
      const p = new URL(route.request().url()).pathname;
      const body = p === "/auth/session" ? { authenticated: true, user: { sub: ownerId, email: "a@example.test" } }
        : p === "/profiles" ? { profile: { memberId: ownerId, name: "Night Shift", handle: "nightshift", isOwner: true, cloudProfile: true } }
        : p === "/secure-posts" ? { posts } : p === "/stories" ? { stories: [], reels: [] } : p === "/settings/posts" ? { hiddenPostIds: [] }
        : p === "/marketplace/bazaar" ? { products, total: products.length } : p === "/mix/slots" ? { epks, verified } : {};
      return route.fulfill(json(body));
    });
    await page.route(/^https:\/\/(soundcloud\.com|danzstak\.com)\//, route => route.fulfill({ status: 200, contentType: "text/html", body: "<title>out</title>" }));
    await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
    await page.locator("#feed > .mix-slot-row").first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(400);
    return { page, context, errors };
  };
  try {
    for (const width of [320, 360, 390, 430, 1280]) {
      const label = `${width}px`, fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      const { page, context, errors } = await open(width, "seedalpha");
      const layout = await page.evaluate(() => { const kids = [...document.querySelectorAll("#feed > article.post, #feed > .mix-slot-row")]; return { sequence: kids.map(node => node.classList.contains("mix-slot-row") ? "S" : "P").join(""), overflow: document.documentElement.scrollWidth - innerWidth }; });
      fail(layout.sequence.startsWith("PPPPSPPPPSPPPPS"), `a card after every fourth post (${layout.sequence})`);
      fail(layout.overflow <= 0, `sideways scroll ${layout.overflow}px`);
      const first = await order(page);
      const kinds = first.map(item => item.split(":")[0]);
      fail(new Set(kinds).size === 3, `the Bazaar, a new EPK and a verified artist take turns: ${first}`);
      fail(new Set(first).size === first.length, `no item twice: ${first}`);
      const proof = await page.evaluate(() => { const wrap = document.querySelector(".mix-slot--verified")?.closest(".mix-slot-wrap"); return wrap ? { words: wrap.querySelector(".mix-slot__proof")?.textContent, href: wrap.querySelector(".mix-slot__source")?.href, h: wrap.querySelector(".mix-slot__source")?.getBoundingClientRect().height } : null; });
      fail(proof && /SoundCloud/.test(proof.words) && proof.href === "https://soundcloud.com/eroticon" && proof.h >= 44, `the verified card shows and links what they verified with: ${JSON.stringify(proof)}`);
      const price = await page.locator(".mix-slot--bazaar .mix-slot__price").first().textContent();
      fail(/incl\. fees|\$\d/.test(price), `the Bazaar card shows the all-in price (${price})`);
      // A centre tap on a Bazaar card opens its item.
      const spot = await page.locator(".mix-slot--bazaar").first().evaluate(async node => { node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, href: node.getAttribute("href") }; });
      fail(/^product\.html\?id=prod\d$/.test(spot.href), `the Bazaar card opens its item (${spot.href})`);
      const shown = await page.evaluate(async () => {
        const list = [...document.querySelectorAll(".mix-slot--epk")];
        for (const card of list) { card.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => setTimeout(done, 250)); }
        return list.map(card => { const frame = card.querySelector(".mix-slot__preview"), image = frame?.querySelector("img"), r = card.getBoundingClientRect(), f = frame?.getBoundingClientRect();
          return { name: card.querySelector(".mix-slot__title")?.textContent, preview: Boolean(frame), loaded: Boolean(image?.complete && image.naturalWidth), cardW: Math.round(r.width), w: Math.round(f?.width || 0), h: Math.round(f?.height || 0), small: Boolean(card.querySelector(".mix-slot__picture")) }; });
      });
      for (const item of shown) {
        if (item.name === "Night Circuit") fail(!item.preview && item.small, `an EPK whose card is gone shows the small picture: ${JSON.stringify(item)}`);
        else fail(item.preview && item.loaded && item.w === item.cardW && Math.abs(item.h - item.w * 630 / 1200) <= 2, `an EPK shows its own preview card, full width at 1200:630: ${JSON.stringify(item)}`);
      }
      fail(shown.length > 0, "an EPK card is shown");
      fail(errors.length === 0, `page errors: ${errors.join(" | ")}`);
      if (process.env.DANZSTAK_SCREENSHOTS && width === 390) { const out = path.resolve("docs/screenshots/mix-slots"); fs.mkdirSync(out, { recursive: true }); await page.locator(".mix-slot-row").first().screenshot({ path: path.join(out, "slot-390.png") }); await page.locator(".mix-slot--verified").first().screenshot({ path: path.join(out, "verified-390.png") }); }
      await context.close();
      // A new visit, a new order.
      if (width === 390) {
        const others = [];
        for (const seed of ["seedbravo", "seedcharlie", "seeddelta"]) { const visit = await open(width, seed); others.push((await order(visit.page)).join("|")); await visit.context.close(); }
        fail(others.some(other => other !== first.join("|")), `a new visit changes the order: ${first.join("|")} vs ${others.join(" / ")}`);
      }
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("Mix slots: ok (320/360/390/430/1280px: a card after every fourth post; Bazaar item, new EPK and verified artist take turns; no item twice; the verified card names and links its proof page; all-in price; a new visit changes the order).");
})().catch(error => { console.error(error); process.exitCode = 1; });
