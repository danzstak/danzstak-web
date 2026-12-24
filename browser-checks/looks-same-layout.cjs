"use strict";
// Owner 2026-12-23, with Mix in Zine and a profile in Studio beside Backstage: "Only 1 is correct … all the other templates
// are off a bit". A look changes colours, type and corners, never where things sit: every part of Mix and of a profile has
// Backstage's own left edge and width in all four looks, nothing runs off the screen and no words are cut off.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "https://review.danzstak.test", out = path.resolve("docs/screenshots/danzstak-looks"), me = "11111111-1111-4111-8111-111111111111";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
const post = (n, more = {}) => ({ postId: `3333333${n}-3333-4333-8333-333333333333`, userId: me, authorMemberId: me, authorName: "Night Shift", content: "Welcome to DanzStak! Connect with people, share your original photos, music videos and ideas, and build your scene.", createdAt: new Date(Date.now() - 7200e3 * n).toISOString(), audience: "public", isOwner: true, ...more });
const posts = [post(1), post(2, { imageUrl: `${base}/assets/danzstak-share-card.jpg`, mediaUrl: `${base}/assets/danzstak-share-card.jpg`, mediaType: "image/jpeg" })];
const PARTS = { mix: ["header.topbar", ".create-post, #composer, .composer", ".mix-founding", ".post", ".post-actions", ".ds-mobile-nav"], profile: [".profile-app-header", ".profile-progress", ".profile-wall-composer", ".profile-post-card, .profile-post", ".profile-post-card img, .profile-post img", ".ds-mobile-nav"] };
const LOOKS = ["backstage", "afterhours", "zine", "studio"];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true }), failures = [];
  const measure = async (width, locale, look, screen) => {
    const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: width < 700, hasTouch: true, locale, serviceWorkers: "block" }), page = await context.newPage();
    await page.route(`${base}/**`, route => { const file = path.join(process.cwd(), decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(process.cwd()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
    await page.route("https://www.rampify.dev/**", route => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), p = new URL(request.url()).pathname, reply = body => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me } });
      if (p === "/profiles") return reply({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "Punk", language: "en" } });
      if (p === "/secure-posts") return reply({ posts });
      if (p === "/founding") return reply({ show: true, gift: true, card: true, epk: true, profile: true, founding: true });
      return reply({});
    });
    await page.addInitScript(look => { try { localStorage.setItem("danzstak_look", look); localStorage.setItem("danzstak_device_prompt_seen", "1"); } catch { /* private mode */ } }, look);
    await page.goto(`${base}/${screen === "mix" ? "feed" : "profile"}.html`, { waitUntil: "domcontentloaded" });
    await page.locator(screen === "mix" ? ".post" : ".profile-post-card, .profile-post").first().waitFor({ state: "visible", timeout: 20000 });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900);
    const got = await page.evaluate(parts => ({ look: document.documentElement.dataset.look || "backstage",
      rects: Object.fromEntries(parts.map(part => { const node = [...document.querySelectorAll(part)].find(n => n.checkVisibility()); if (!node) return [part, null]; const r = node.getBoundingClientRect(); return [part, { x: Math.round(r.left), w: Math.round(r.width) }]; })),
      off: [...document.querySelectorAll("header *, .post, .post *, .mix-founding, .mix-founding *, .profile-post-card *, .profile-post *, .profile-wall-composer *, .create-post *")].filter(n => n.checkVisibility() && !n.closest("svg, [class*=menu], .stories, .story-row, [class*=scroll]")).filter(n => { const r = n.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(n => `${n.tagName}.${n.className}`.slice(0, 60)).slice(0, 5),
      // Edge to edge on a phone (owner: "it should go edge to edge").
      edge: innerWidth > 700 ? [] : [".post", ".mix-founding", ".profile-post-card, .profile-post", ".profile-progress"].filter(part => { const n = [...document.querySelectorAll(part)].find(x => x.checkVisibility()); if (!n) return false; const r = n.getBoundingClientRect(); return Math.abs(r.left) > 1 || Math.abs(r.right - innerWidth) > 1; }),
      faint: (() => { const rgb = v => (v.match(/[\d.]+/g) || []).map(Number), lum = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
        return [...document.querySelectorAll(".ds-mobile-nav a, .composer-media-word, .post-actions button, .post-avatar, .mix-founding__title, .mix-founding__text, .profile-progress__note")].filter(n => n.checkVisibility()).map(n => { let bg = null; for (let p = n; p && !bg; p = p.parentElement) { const s = getComputedStyle(p), c = rgb(s.backgroundColor), g = s.backgroundImage.includes("linear-gradient") ? rgb(s.backgroundImage.split("gradient(")[1].replace(/^[\d.]+deg,/, "")) : []; if (g.length >= 3) bg = g.slice(0, 3); else if (c.length === 3 || c[3] > .7) bg = c.slice(0, 3); } const a = lum(rgb(getComputedStyle(n).color).slice(0, 3)), b = lum(bg || [255, 255, 255]); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), n]; }).filter(([ratio]) => ratio < 3).map(([ratio, n]) => `${n.className || n.tagName} ${ratio.toFixed(1)}`).slice(0, 6); })(),
      noIcon: [...document.querySelectorAll("header input.search")].filter(n => innerWidth <= 700 && n.checkVisibility() && getComputedStyle(n).backgroundImage === "none").length,
      cut: [...document.querySelectorAll("header input[placeholder], main textarea[placeholder], .profile-create-opener")].filter(n => n.checkVisibility() && n.getBoundingClientRect().width > 110).filter(n => { const words = n.placeholder || n.textContent.trim(); if (!words) return false; const s = getComputedStyle(n), c = document.createElement("canvas").getContext("2d"); c.font = n.placeholder ? getComputedStyle(n, "::placeholder").font : s.font; const room = n.getBoundingClientRect().width - parseFloat(s.paddingLeft); return n.placeholder ? c.measureText(words).width > room + 1 : n.scrollWidth > n.clientWidth + 1; }).map(n => n.placeholder || n.textContent.trim()) }), PARTS[screen]);
    await page.screenshot({ path: path.join(out, `layout-${screen}-${look}-${width}.png`), animations: "disabled" });
    await context.close(); return got;
  };
  try {
    for (const [width, locale] of (process.env.WIDTHS ? process.env.WIDTHS.split(",").map(w => [+w, "en-US"]) : [[320, "en-US"], [360, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]])) await Promise.all(["mix", "profile"].map(async screen => {
      const all = await Promise.all(LOOKS.map(look => measure(width, locale, look, screen))), right = all[0];
      all.forEach((got, i) => { const label = `${width}px ${screen} ${LOOKS[i]}`;
        if (got.look !== LOOKS[i]) failures.push(`${label}: the page wears ${got.look}`);
        for (const [part, r] of Object.entries(got.rects)) { const want = right.rects[part]; if (!want !== !r || (r && (Math.abs(r.x - want.x) > 1 || Math.abs(r.w - want.w) > 1))) failures.push(`${label}: ${part} sits at ${JSON.stringify(r)}, Backstage has ${JSON.stringify(want)}`); }
        if (got.off.length) failures.push(`${label}: off the screen: ${got.off.join(", ")}`); if (got.edge.length) failures.push(`${label}: not edge to edge: ${got.edge.join(", ")}`); if (got.faint.length) failures.push(`${label}: hard to see: ${got.faint.join(", ")}`); if (got.noIcon) failures.push(`${label}: the search icon is gone`); if (got.cut.length) failures.push(`${label}: words cut off: ${got.cut.join(" | ")}`); });
      if (process.env.SHOW) console.log(width, screen, JSON.stringify(right.rects));
    }));
  } finally { await browser.close(); }
  if (failures.length) { console.error(`${failures.length} problem(s)\n- ${failures.join("\n- ")}`); process.exit(1); }
  console.log("Looks: all four share Backstage's layout on Mix and the profile at 320-1280px (en, it); nothing off the screen, no words cut off.");
})().catch(error => { console.error(error); process.exit(1); });
