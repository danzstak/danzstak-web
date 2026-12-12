"use strict";
// Every fifth post in Mix (owner 2026-12-01: "One out of every five posts on the mix should be something from the
// Bazaar", a newly published EPK, a newly verified artist "and shows their SoundCloud page or whatever they verified
// with", "it wouldn't always be the same product … every time [someone] logs in", "so people who log in can actually see
// that it's working"). Mix with 12 posts at 320/360/390/430/1280px: a card after every fourth post; the three kinds take
// turns; no item twice; the verified card names the site it was verified with and links to it; a new visit (a new
// seed) gives a different order; a centre tap opens the item; nothing scrolls sideways; no page errors.
// Owner 9 Dec 2026: newsletters join the rotation, and "Shuffling the 3 products 20% of posts": still one card after
// every fourth post, each drawn at random from Bazaar, EPK (new or verified) and newsletter, never the same kind twice in
// a row while another has something; the newsletter card opens news.html.
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const ownerId = "11111111-1111-4111-8111-111111111111";
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const posts = Array.from({ length: 40 }, (_, i) => ({ postId: `33333333-3333-4333-8333-3333333333${String(i + 10)}`, userId: "22222222-2222-4222-8222-222222222222", authorName: "Night Shift", content: `Post number ${i + 1}.`, createdAt: new Date(Date.UTC(2026, 10, 30, 12 - i)).toISOString(), audience: "public", isOwner: false, viewCount: 1 }));
const products = ["Latch-On 12-inch", "Tour shirt", "Eroticon 6 LP", "Patch"].map((title, i) => ({ id: `prod${i}`, title, shopName: "Eroticon shop", priceCents: 1500 + i * 1000, imageUrl: "", available: true }));
// Owner 2026-12-04 ("You can do better"): a new EPK is a poster. Night Circuit has a photo and a logo; Ghost Rider only its
// link-preview card; Low Ceiling's photo is gone (404), so its preview card shows; Dead Air has only a logo.
const epks = [
  { name: "Night Circuit", photo: `${baseUrl}/assets/danzstak-how-it-works-card.jpg`, logo: `${baseUrl}/assets/danzstak-logo.png`, preview: `${baseUrl}/assets/danzstak-share-card.jpg`, pitch: "Night Circuit: loud techno from Oakland." },
  { name: "Ghost Rider", preview: `${baseUrl}/assets/danzstak-share-card.jpg` },
  { name: "Low Ceiling", photo: `${baseUrl}/assets/missing-photo.jpg`, preview: `${baseUrl}/assets/danzstak-share-card.jpg` },
  { name: "Dead Air", logo: `${baseUrl}/assets/danzstak-logo.png` }
].map((epk, i) => ({ publicId: `epk-${i}`, genres: ["Techno"], hometown: "Oakland", pitch: "Loud.", verified: false, url: `https://danzstak.com/e/epk-${i}`, picture: "", photo: "", logo: "", preview: "", ...epk }));
const verified = [{ publicId: "epk-v", name: "Eroticon", genres: ["Electronic"], hometown: "San Francisco", verified: true, verifiedAt: "2026-12-01T00:00:00Z", verifiedUrl: "https://soundcloud.com/eroticon", url: "https://danzstak.com/e/epk-v", picture: "", photo: "", preview: "", logo: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#fff"/><text x="300" y="190" font-size="140" text-anchor="middle">EROTICON</text></svg>') }];
const news = [
  { artistId: "44444444-4444-4444-8444-444444444444", id: "mixnews0001", act: "Night Circuit", subject: "New record out Friday", preheader: "Vinyl only, 300 copies", picture: `${baseUrl}/assets/danzstak-share-card.jpg` },
  { artistId: "55555555-5555-4555-8555-555555555555", id: "mixnews0002", act: "Dead Air", subject: "Tour dates", preheader: "", picture: "" }
];
const videos = [
  { id: "aaaaaaaaaa1", title: "Studio tour: building a techno live rig", channelId: "UCaaaaaaaaaaaaaaaaaaaaaa", channel: "Gear Desk", kind: "gear", at: "2026-12-10T10:00:00Z" },
  { id: "bbbbbbbbbb2", title: "Festival season news roundup", channelId: "UCbbbbbbbbbbbbbbbbbbbbbb", channel: "Scene Wire", kind: "news", at: "2026-12-10T09:00:00Z" },
  { id: "cccccccccc3", title: "How royalties reach the band", channelId: "UCcccccccccccccccccccccc", channel: "Money Talk", kind: "business", at: "2026-12-09T09:00:00Z" }
];
const kindOf = kind => kind === "verified" ? "epk" : kind;
const order = page => page.evaluate(() => [...document.querySelectorAll("#feed > .mix-slot-row")].map(row => { const card = row.querySelector(".mix-slot"); return `${card.className.match(/mix-slot--(\w+)/)[1]}:${card.dataset.name || card.querySelector(".mix-slot__title").textContent}`; }));

(async () => {
  const browser = await launch(), failures = [];
  const open = async (width, seed) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760 });
    await context.addInitScript(value => { try { sessionStorage.setItem("danzstak_mix_seed", JSON.stringify({ seed: value, at: Date.now() })); } catch {} }, seed);
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const said = [];
    await page.route("https://api.danzstak.com/**", route => {
      const url = new URL(route.request().url()), p = url.pathname;
      // Owner 11 Dec ("Make it so users can comment on the news video"): a news video's comments live under "nv-" + its id.
      if (p === "/comments" && route.request().method() === "POST") { const sent = JSON.parse(route.request().postData() || "{}"); said.push(sent); return route.fulfill({ ...json({ comment: { commentId: `${Date.now()}#11111111-1111-4111-8111-111111111111`, authorMemberId: ownerId, content: sent.content, createdAt: new Date().toISOString(), authorName: "Night Shift", isOwner: true, canEdit: true, canDelete: true } }), status: 201 }); }
      if (p === "/engagement") { const id = url.searchParams.get("postId") || "", base = /^nv-/.test(id) ? [{ commentId: "1765400000000#22222222-2222-4222-8222-222222222222", authorMemberId: "22222222-2222-4222-8222-222222222222", authorName: "Scene Fan", content: "Great interview.", createdAt: "2026-12-11T10:00:00Z", reactionCounts: {} }, { commentId: "1765400000001#33333333-3333-4333-8333-333333333333", authorMemberId: "22222222-2222-4222-8222-222222222222", authorName: "Scene Fan", content: "Techno forever.", createdAt: "2026-12-11T10:05:00Z", reactionCounts: {} }] : []; return route.fulfill(json({ reactionCounts: {}, myReaction: "", comments: [...base, ...said.filter(item => item.postId === id).map((item, i) => ({ commentId: `176540000010${i}#44444444-4444-4444-8444-44444444444${i}`, authorMemberId: ownerId, authorName: "Night Shift", content: item.content, createdAt: new Date().toISOString(), isOwner: true, canEdit: true, canDelete: true, reactionCounts: {} }))] })); }
      const body = p === "/auth/session" ? { authenticated: true, user: { sub: ownerId, email: "a@example.test" } }
        : p === "/profiles" ? { profile: { memberId: ownerId, name: "Night Shift", handle: "nightshift", isOwner: true, cloudProfile: true } }
        : p === "/secure-posts" ? { posts } : p === "/stories" ? { stories: [], reels: [] } : p === "/settings/posts" ? { hiddenPostIds: [] }
        : p === "/marketplace/bazaar" ? { products, total: products.length } : p === "/mix/slots" ? { epks, verified, news, videos } : {};
      return route.fulfill(json(body));
    });
    await page.route(/^https:\/\/(i\.ytimg\.com|www\.youtube\.com)\//, route => route.request().resourceType() === "image" ? route.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#333"/></svg>' }) : route.fulfill({ status: 200, contentType: "text/html", body: "<title>player</title>" }));
    await page.route(/^https:\/\/(soundcloud\.com|danzstak\.com)\//, route => route.fulfill({ status: 200, contentType: "text/html", body: "<title>out</title>" }));
    await page.goto(`${baseUrl}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
    await page.locator("#feed > .mix-slot-row").first().waitFor({ timeout: 20000 });
    // Mix shows more posts as the member scrolls: bring in enough for every kind to have taken a few slots.
    // Every post is loaded before measuring, so no later load redraws the cards under the check.
    for (let tries = 0, seen = -1, still = 0; tries < 20 && still < 2; tries += 1) { await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(500); const count = await page.locator("#feed > article.post").count(); still = count === seen ? still + 1 : 0; seen = count; }
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(400);
    return { page, context, errors, said };
  };
  try {
    for (const width of [320, 360, 390, 430, 1280]) {
      const label = `${width}px`, fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      const { page, context, errors, said } = await open(width, "seedalpha");
      const layout = await page.evaluate(() => { const kids = [...document.querySelectorAll("#feed > article.post, #feed > .mix-slot-row")]; return { sequence: kids.map(node => node.classList.contains("mix-slot-row") ? "S" : "P").join(""), overflow: document.documentElement.scrollWidth - innerWidth }; });
      fail(layout.sequence.startsWith("PPPPSPPPPSPPPPS"), `a card after every fourth post (${layout.sequence})`);
      fail(layout.overflow <= 0, `sideways scroll ${layout.overflow}px`);
      const first = await order(page);
      const kinds = first.map(item => item.split(":")[0]);
      const groups = kinds.map(kindOf);
      fail(["bazaar", "epk", "news", "video"].every(kind => groups.includes(kind)), `Bazaar, EPK, newsletter and music news video all take slots: ${first}`);
      // NEWS-VIDEOS: a music news video in Mix; a centre tap plays it in YouTube's own player, captions in the member's language.
      const vid = await page.locator(".mix-slot--video").first().evaluate(async node => { node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => setTimeout(done, 300)); const tile = node.querySelector(".mix-video__tile"), r = tile.getBoundingClientRect(), c = node.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const before = { w: Math.round(r.width), h: Math.round(r.height), cardW: Math.round(c.width), onTile: Boolean(hit?.closest(".mix-video__tile")), kicker: node.querySelector(".mix-slot__kicker")?.textContent, channel: node.querySelector(".mix-slot__meta")?.textContent }; hit?.closest(".mix-video__tile")?.click(); await new Promise(done => setTimeout(done, 200)); const frame = node.querySelector("iframe.mix-video__frame"); return { ...before, src: frame?.src || "", fh: frame ? Math.round(frame.getBoundingClientRect().height) : 0 }; });
      fail(vid.onTile && vid.w === vid.cardW && Math.abs(vid.h - vid.w * 9 / 16) <= 2 && /^Music news video · /.test(vid.kicker) && vid.channel && /^https:\/\/www\.youtube\.com\/embed\/[\w-]{11}\?.*cc_lang_pref=en/.test(vid.src) && Math.abs(vid.fh - vid.h) <= 2, `the video card is a full-width 16:9 tile whose centre tap plays YouTube's player in place: ${JSON.stringify(vid)}`);
      // Owner 12 Dec ("UNISON throughout"): every post and every card in Mix shows the same space above its first mark
      // and under its last, about 13px, within 1px.
      await page.evaluate(require("fs").readFileSync(require("path").join(__dirname, "ink-gaps.js"), "utf8"));
      const unison = await page.evaluate(() => [...document.querySelectorAll("#feed > .mix-slot-row, #feed > article.post")].filter(row => row.getBoundingClientRect().height).map(row => { row.scrollIntoView({ block: "center" }); return { kind: row.classList.contains("post") ? "post" : (row.querySelector(".mix-slot").className.match(/mix-slot--(\w+)/) || [])[1], ...window.__ink(row) }; }));
      for (const gap of unison) fail(Math.abs(gap.top - gap.bottom) <= 1 && gap.top >= 11 && gap.bottom <= 15, `the ${gap.kind} card at ${width}px has the same space top and bottom: ${JSON.stringify(gap)}`);
      // Owner 12 Dec ("Match the top of the container to the bottom"): card edge to video = action icons to card edge.
      const gaps = await page.evaluate(() => { const row = document.querySelector(".mix-slot-row:has(.mix-slot--video)"), r = row.getBoundingClientRect(), t = row.querySelector(".mix-video__tile, .mix-video__frame").getBoundingClientRect(), i = row.querySelector(".mix-video__act svg").getBoundingClientRect(); return { top: Math.round(t.top - r.top), bottom: Math.round(r.bottom - i.bottom) }; });
      fail(Math.abs(gaps.top - gaps.bottom) <= 1, `the news video card has the same space above the video and under its icons: ${JSON.stringify(gaps)}`);
      // Owner 11 Dec ("keeps playing when you scroll away"): scrolled out of view, the player goes and its picture comes back.
      await page.evaluate(async () => { scrollTo(0, 0); await new Promise(done => setTimeout(done, 600)); });
      const gone = await page.evaluate(() => ({ frames: document.querySelectorAll(".mix-video__frame").length, tile: Boolean(document.querySelector(".mix-slot--video .mix-video__tile")) }));
      fail(gone.frames === 0 && gone.tile, `a playing video scrolled away stops and shows its picture again: ${JSON.stringify(gone)}`);
      // Owner 11 Dec ("Both videos can play at the same time"): a news video quiets member videos, and a member video with sound stops it.
      const shared = await page.locator(".mix-slot--video").first().evaluate(async node => {
        let told = null; addEventListener("danzstak:outside-player", event => { told = event.detail?.playing; }, { once: true });
        node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => setTimeout(done, 300));
        node.querySelector(".mix-video__tile")?.click(); await new Promise(done => setTimeout(done, 200));
        const playingNow = Boolean(node.querySelector(".mix-video__frame"));
        dispatchEvent(new CustomEvent("danzstak:feed-sound")); await new Promise(done => setTimeout(done, 100));
        return { told, playingNow, stopped: !node.querySelector(".mix-video__frame") && Boolean(node.querySelector(".mix-video__tile")) };
      });
      fail(shared.told === true && shared.playingNow && shared.stopped, `one sound at a time between news videos and member videos: ${JSON.stringify(shared)}`);
      // Comments on the news video: a 44px Comment button with the count; a centre tap opens the video at the top and the
      // comments sheet under it; a comment goes to "nv-" + the video's id; closing the sheet removes the layer.
      const talk = await page.locator(".mix-slot--video").first().evaluate(async node => {
        node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => setTimeout(done, 500));
        const button = node.querySelector(".mix-video__comment"), r = button.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const before = { h: Math.round(r.height), count: node.querySelector(".mix-video__count")?.textContent, onButton: hit?.closest(".mix-video__comment") === button, label: button.getAttribute("aria-label"), icon: button.querySelector("use")?.getAttribute("href") || "", tileKept: !node.querySelector(".mix-video__tile").classList.contains("ds-icon-button") };
        hit?.closest(".mix-video__comment")?.click(); await new Promise(done => setTimeout(done, 700));
        const layer = document.querySelector(".mix-video-layer"), frame = layer?.querySelector("iframe"), sheet = document.querySelector(".ds-comment-sheet.is-open"), input = sheet?.querySelector(".ds-cs-input");
        const f = frame?.getBoundingClientRect(), s = sheet?.getBoundingClientRect(), i = input?.getBoundingClientRect();
        return { ...before, layer: Boolean(layer), src: frame?.src || "", frameTop: f ? f.bottom <= innerHeight * 0.42 : false, sheetBelow: s && f ? s.top >= f.bottom - 2 : false, rows: sheet?.querySelectorAll(".ds-cs-row").length || 0, inputSeen: i ? i.bottom <= innerHeight && i.height > 0 : false };
      });
      fail(talk.h >= 44 && talk.onButton && /#message-circle$/.test(talk.icon) && talk.tileKept && talk.count === "2" && talk.layer && /youtube\.com\/embed\/[\w-]{11}/.test(talk.src) && talk.frameTop && talk.sheetBelow && talk.rows === 2 && talk.inputSeen, `the news video's Comment button opens the video above its comments: ${JSON.stringify(talk)}`);
      await page.locator(".ds-cs-input").fill("Hawtin is right.");
      await page.locator(".ds-cs-send").click();
      await page.waitForFunction(() => [...document.querySelectorAll(".ds-cs-text")].some(node => node.textContent === "Hawtin is right."), null, { timeout: 5000 }).catch(() => {});
      const posted = await page.evaluate(() => document.querySelectorAll(".ds-comment-sheet .ds-cs-row").length);
      fail(said.length === 1 && /^nv-[\w-]{11}$/.test(said[0].postId) && said[0].content === "Hawtin is right." && posted === 3, `a comment posts to the video and shows: ${JSON.stringify({ said, posted })}`);
      await page.locator(".ds-cs-close").click(); await page.waitForTimeout(500);
      const shut = await page.evaluate(() => ({ layer: Boolean(document.querySelector(".mix-video-layer")), sheet: Boolean(document.querySelector(".ds-comment-sheet")), count: document.querySelector(".mix-slot--video .mix-video__count")?.textContent, scroll: getComputedStyle(document.documentElement).overflow }));
      fail(!shut.layer && !shut.sheet && shut.count === "3" && shut.scroll !== "hidden", `closing the comments closes the video and updates the count: ${JSON.stringify(shut)}`);
      const vidChannels = await page.evaluate(() => [...document.querySelectorAll(".mix-slot--video .mix-slot__meta")].map(n => n.textContent));
      fail(vidChannels.every((c, i) => i === 0 || c !== vidChannels[i - 1]), `two video slots in a row never from the same channel: ${vidChannels}`);
      fail(groups.slice(0, 6).every((kind, i) => i === 0 || kind !== groups[i - 1]), `never the same kind twice in a row while others have cards: ${groups}`);
      const letter = await page.locator(".mix-slot--news").first().evaluate(async node => { node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => setTimeout(done, 300)); const r = node.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const img = node.querySelector("img"); return { href: node.getAttribute("href"), title: node.querySelector(".mix-slot__title")?.textContent, kicker: node.querySelector(".mix-slot__kicker")?.textContent, tap: hit?.closest("a") === node, h: Math.round(r.height), picture: !img || (img.complete && img.naturalWidth > 0) }; });
      fail(/^news\.html\?a=[a-f0-9-]{36}&n=mixnews000\d$/.test(letter.href) && letter.kicker === "Newsletter" && letter.tap && letter.h >= 44 && letter.picture && /New record out Friday|Tour dates/.test(letter.title), `the newsletter card shows its subject and opens news.html: ${JSON.stringify(letter)}`);
      fail(new Set(first).size === first.length, `no item twice: ${first}`);
      const proof = await page.evaluate(() => { const wrap = document.querySelector(".mix-slot--verified")?.closest(".mix-slot-wrap"); return wrap ? { words: wrap.querySelector(".mix-verified__proof")?.textContent, href: wrap.querySelector(".mix-slot__source")?.href, h: wrap.querySelector(".mix-slot__source")?.getBoundingClientRect().height } : null; });
      // Owner 2026-12-09: the verified card's logo was cut off in a small square and the SoundCloud link sat over the town.
      const verifiedCard = page.locator(".mix-slot--verified").first();
      await verifiedCard.evaluate(node => node.scrollIntoView({ block: "center" }));
      await page.waitForFunction(() => { const logo = document.querySelector(".mix-slot--verified .mix-epk__logo"); return logo && logo.complete && logo.naturalWidth > 0; }, null, { timeout: 10000 }).catch(() => {});
      const fit = await page.evaluate(() => { const card = document.querySelector(".mix-slot--verified"), logo = card?.querySelector(".mix-epk__logo"), poster = card?.querySelector(".mix-epk__poster"), wrap = card?.closest(".mix-slot-wrap"), link = wrap?.querySelector(".mix-slot__source"); if (!logo || !poster || !link) return null; const l = logo.getBoundingClientRect(), p = poster.getBoundingClientRect(), c = card.getBoundingClientRect(), s = link.getBoundingClientRect(); return { inside: l.left >= p.left - 1 && l.right <= p.right + 1 && l.top >= p.top - 1 && l.bottom <= p.bottom + 1, ratio: Math.abs(l.width / l.height - logo.naturalWidth / logo.naturalHeight), wide: p.width / c.width, below: s.top >= c.bottom - 1, sticker: card.querySelector(".mix-epk__sticker")?.textContent }; });
      fail(fit && fit.inside && fit.ratio < 0.05 && fit.wide > 0.95 && fit.below && /Verified/.test(fit.sticker), `the verified card shows the whole logo on a full-width poster, the proof under it: ${JSON.stringify(fit)}`);
      fail(proof && /SoundCloud/.test(proof.words) && proof.href === "https://soundcloud.com/eroticon" && proof.h >= 44, `the verified card shows and links what they verified with: ${JSON.stringify(proof)}`);
      const price = await page.locator(".mix-slot--bazaar .mix-slot__price").first().textContent();
      fail(/incl\. fees|\$\d/.test(price), `the Bazaar card shows the all-in price (${price})`);
      // A centre tap on a Bazaar card opens its item.
      const spot = await page.locator(".mix-slot--bazaar").first().evaluate(async node => { node.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, href: node.getAttribute("href") }; });
      fail(/^product\.html\?id=prod\d$/.test(spot.href), `the Bazaar card opens its item (${spot.href})`);
      const shown = await page.evaluate(async () => {
        const list = [...document.querySelectorAll(".mix-slot--epk")];
        for (const card of list) { card.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(done => setTimeout(done, 300)); }
        return list.map(card => { const poster = card.querySelector(".mix-epk__poster"), image = poster?.querySelector(":scope > img"), logo = card.querySelector(".mix-epk__logo"), go = card.querySelector(".mix-epk__go"), r = card.getBoundingClientRect(), p = poster.getBoundingClientRect(), g = go.getBoundingClientRect();
          go.scrollIntoView({ block: "center", behavior: "instant" }); const gb = go.getBoundingClientRect(), hit = document.elementFromPoint(gb.left + gb.width / 2, gb.top + gb.height / 2);
          const wide = [...card.querySelectorAll("*")].some(node => { const b = node.getBoundingClientRect(); return b.width && (b.left < r.left - 1 || b.right > r.right + 1); });
          return { name: card.dataset.name, kind: (poster.className.match(/is-(\w+)/) || [])[1], loaded: Boolean(image?.complete && image.naturalWidth), logo: Boolean(logo?.complete && logo.naturalWidth), nameShown: Boolean(card.querySelector(".mix-epk__words .mix-epk__name")), cardW: Math.round(r.width), w: Math.round(p.width), h: Math.round(p.height), goH: Math.round(g.height), goBg: getComputedStyle(go).backgroundColor, tap: hit?.closest("a") === card, pitch: card.querySelector(".mix-epk__pitch")?.textContent || "", sticker: Boolean(poster.querySelector(".mix-epk__sticker")), wide }; });
      });
      const ratio = { photo: width > 700 ? 11 / 16 : 5 / 4, preview: 630 / 1200, logo: 11 / 16, name: 11 / 16 };
      const expect = { "Night Circuit": "photo", "Ghost Rider": "preview", "Low Ceiling": "preview", "Dead Air": "logo" };
      for (const item of shown) {
        fail(item.kind === expect[item.name], `${item.name} is a ${expect[item.name]} poster: ${JSON.stringify(item)}`);
        fail(item.w === item.cardW && Math.abs(item.h - item.w * ratio[item.kind]) <= 2, `${item.name}: the poster is full width at its shape: ${JSON.stringify(item)}`);
        fail(item.sticker && item.goH >= 44 && item.goBg === "rgb(21, 128, 61)" && item.tap && !item.wide, `${item.name}: sticker, a green 44px Open EPK that opens the EPK, nothing wider than the card: ${JSON.stringify(item)}`);
        if (item.kind !== "logo") fail(item.loaded, `${item.name}: its picture loads: ${JSON.stringify(item)}`);
        if (item.kind === "preview") fail(!item.nameShown && !item.logo, `${item.name}: the preview card already carries the name, so it isn't said twice: ${JSON.stringify(item)}`);
        if (item.name === "Night Circuit") fail(item.logo && !item.nameShown && item.pitch === "Loud techno from Oakland.", `the photo poster carries the logo, and the pitch drops the act's name in front: ${JSON.stringify(item)}`);
        if (item.name === "Dead Air") fail(item.logo, `the logo poster shows the logo: ${JSON.stringify(item)}`);
      }
      fail(shown.length > 0, "an EPK card is shown");
      fail(errors.length === 0, `page errors: ${errors.join(" | ")}`);
      if (process.env.DANZSTAK_SCREENSHOTS && width === 390) { const out = path.resolve("docs/screenshots/mix-slots"); fs.mkdirSync(out, { recursive: true }); await page.locator(".mix-slot-row").first().screenshot({ path: path.join(out, "slot-390.png") }); await page.locator(".mix-slot--verified").first().screenshot({ path: path.join(out, "verified-390.png") }); for (const card of await page.locator(".mix-slot--epk").all()) { await card.scrollIntoViewIfNeeded(); await card.screenshot({ path: path.join(out, `epk-${(await card.getAttribute("data-name")).toLowerCase().replace(/\W+/g, "-")}-390.png`) }); } }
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
  console.log("Mix slots: ok (320/360/390/430/1280px: a card after every fourth post; Bazaar, EPK, newsletter and music news video shuffled, never the same kind twice in a row; the newsletter card opens news.html; a video plays in place on a centre tap; no item twice; the verified card names and links its proof page; all-in price; a new visit changes the order).");
})().catch(error => { console.error(error); process.exitCode = 1; });
