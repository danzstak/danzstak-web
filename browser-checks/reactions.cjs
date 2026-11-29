"use strict";
// UIKIT screen 5 part 2 (docs/tasks/39a-icons-and-reactions.md; owner 2026-11-29 "Drop Dislike, keep Save"). Mix at
// 320/360/390/430px, touch, in English and Italian:
// - the post's row is Like · Comment · Share · Save with the reaction summary at the right end; no thumbs-down on the
//   post (a comment keeps its own); every button is 44px tall and a centre tap reaches it; nothing leaves the post;
// - a short tap on Like only likes (no pill) and a second tap takes it off;
// - a long press opens the pill above Like with the seven reactions, all inside the screen, in the member's language;
// - sliding the finger to Hug and lifting picks Hug: the request says Hug and Like shows Hug's name ("Abbraccio");
// - the summary shows the top reactions as overlapping badges plus the total, and opens who reacted, by reaction;
// - with reduced motion the reactions don't animate.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/reactions");
const me = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222";
const POST = "33333333-3333-4333-8333-333333333333";
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const words = {
  "en-US": { pill: "Choose a reaction", hint: "Tap to select", hug: "Hug", sheet: "Reactions", love: "Love" },
  "it-IT": { pill: "Scegli una reazione", hint: "Tocca per scegliere", hug: "Abbraccio", sheet: "Reazioni", love: "Love" }
};

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  try {
    for (const lang of ["en-US", "it-IT"]) {
      for (const [width, height] of [[320, 700], [360, 800], [390, 844], [430, 932]]) {
        const name = `${lang} ${width}px`, say = words[lang];
        const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: lang, serviceWorkers: "block", reducedMotion: width === 430 ? "reduce" : "no-preference" });
        await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
        const page = await context.newPage(), errors = [], sent = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.route(`${base}/**`, route => {
          const url = new URL(route.request().url());
          const file = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
          if (!file.startsWith(process.cwd()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
          return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
        });
        let mine = "";
        const fixture = (p, request) => {
          if (p === "/auth/session") return { authenticated: true, user: { sub: me, email: "me@danzstak.invalid" } };
          if (p === "/profiles" || p === "/profile") return { profile: { memberId: me, name: "Night Shift", username: "nightshift", handle: "nightshift", isOwner: true, cloudProfile: true } };
          if (p === "/secure-posts") return { posts: [{ postId: POST, userId: other, authorMemberId: other, authorName: "Tour Friend", content: "Doors at 8", createdAt: new Date(Date.now() - 72e5).toISOString(), audience: "public", isOwner: false }] };
          if (p === "/engagement") {
            const counts = { Like: 3, Love: 2, Haha: 1 };
            if (mine) counts[mine] = (counts[mine] || 0) + 1;
            return { reactionCounts: counts, myReaction: mine, reactors: [{ memberId: other, name: "Ana", reaction: "Like" }, { memberId: other, name: "Bo", reaction: "Love" }, { memberId: other, name: "Cy", reaction: "Haha" }],
              comments: [{ commentId: "1764400000000#44444444-4444-4444-8444-444444444444", content: "See you there", authorName: "Ana", authorMemberId: other, createdAt: new Date(Date.now() - 36e5).toISOString(), reactionCounts: {}, myReaction: "" }] };
          }
          if (p === "/reactions") { const body = JSON.parse(request.postData() || "{}"); if (!body.commentId) { mine = body.reaction; sent.push(body.reaction); } return { reaction: body.reaction }; }
          if (p === "/settings/posts") return { hiddenPostIds: [] };
          if (p === "/stories") return { stories: [], reels: [], dailyTakeCount: 0 };
          return {};
        };
        const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
        await page.route("https://api.danzstak.com/**", route => {
          const request = route.request();
          if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
          return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(fixture(new URL(request.url()).pathname, request)) });
        });
        const check = (ok, message) => { if (!ok) failures.push(`${name}: ${message}`); };
        try {
          await page.goto(`${base}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
          const row = `#post-${POST} .post-actions`;
          await page.waitForSelector(`${row} .ds-react-summary:not([hidden])`, { timeout: 20000 });
          await page.waitForSelector(`${row} .saveBtn`, { timeout: 10000 });
          await page.locator(row).scrollIntoViewIfNeeded();
          await page.waitForTimeout(400);
          const layout = await page.evaluate(selector => {
            const actions = document.querySelector(selector), post = actions.closest(".post"), p = post.getBoundingClientRect();
            const buttons = [...actions.children].filter(node => node.tagName === "BUTTON" && !node.hidden);
            return {
              order: buttons.map(node => node.className.split(" ")[0]),
              small: buttons.filter(node => node.getBoundingClientRect().height < 44).map(node => node.className),
              outside: buttons.filter(node => node.getBoundingClientRect().right > p.right + 0.5 || node.getBoundingClientRect().left < p.left - 0.5).map(node => node.className),
              taps: buttons.map(node => { const r = node.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return hit && node.contains(hit); }),
              dislike: Boolean(post.querySelector(".post-actions .dislikeBtn")),
              commentDislike: Boolean(post.querySelector(".comment-dislike")),
              badges: actions.querySelectorAll(".ds-react-summary .ds-react").length,
              overlap: (() => { const b = [...actions.querySelectorAll(".ds-react-summary .ds-react")].map(n => n.getBoundingClientRect()); return b.length > 1 && b[1].left < b[0].right; })(),
              total: actions.querySelector(".ds-react-summary__count")?.textContent
            };
          }, row);
          check(JSON.stringify(layout.order) === JSON.stringify(["likeBtn", "commentBtn", "shareBtn", "saveBtn", "ds-react-summary"]), `row order ${JSON.stringify(layout.order)}`);
          check(!layout.dislike, "the post still has a thumbs-down");
          check(layout.commentDislike, "the comment lost its thumbs-down");
          check(!layout.small.length, `buttons under 44px: ${layout.small}`);
          check(!layout.outside.length, `buttons outside the post: ${layout.outside}`);
          check(layout.taps.every(Boolean), `a centre tap misses a button: ${JSON.stringify(layout.taps)}`);
          check(layout.badges === 3 && layout.overlap, `summary badges ${layout.badges}, overlapping ${layout.overlap}`);
          check(layout.total === "6", `summary total ${layout.total}`);

          const like = page.locator(`${row} .likeBtn`);
          const box = await like.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
          // A short tap likes, and a second takes it off; no pill.
          await page.touchscreen.tap(x, y);
          await page.waitForTimeout(300);
          check(sent.at(-1) === "Like", `short tap sent ${sent.at(-1)}`);
          check(!(await page.$(".ds-react-pick")), "a short tap opened the pill");
          await page.touchscreen.tap(x, y);
          await page.waitForTimeout(300);
          check(sent.at(-1) === "", `second tap sent ${JSON.stringify(sent.at(-1))}`);

          // A long press opens the pill; slide to Hug and lift.
          const cdp = await context.newCDPSession(page);
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          await page.waitForTimeout(650);
          const pill = await page.evaluate(() => {
            const node = document.querySelector(".ds-react-pick"); if (!node) return null;
            const r = node.getBoundingClientRect(), likeBox = document.querySelector(".post .likeBtn").getBoundingClientRect();
            const items = [...node.querySelectorAll(".ds-react-pick__item")];
            return { kinds: items.map(item => item.dataset.kind), inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0, above: r.bottom <= likeBox.top + 1,
              label: node.getAttribute("aria-label"), hint: node.querySelector(".ds-react-pick__hint")?.textContent,
              animation: getComputedStyle(items[0]).animationName,
              hug: (() => { const h = items.find(item => item.dataset.kind === "Hug").getBoundingClientRect(); return [h.left + h.width / 2, h.top + h.height / 2]; })() };
          });
          check(Boolean(pill), "a long press didn't open the pill");
          if (pill) {
            check(JSON.stringify(pill.kinds) === JSON.stringify(["Like", "Love", "Hug", "Haha", "Wow", "Sad", "Angry"]), `pill kinds ${pill.kinds}`);
            check(pill.inside, "the pill leaves the screen");
            check(pill.above, "the pill isn't above Like");
            check(pill.label === say.pill && pill.hint === say.hint, `pill words "${pill.label}" / "${pill.hint}"`);
            check(width === 430 ? pill.animation === "none" : pill.animation !== "none", `animation ${pill.animation} (reduced motion: ${width === 430})`);
            if (width === 360 || width === 390) await page.screenshot({ path: path.join(output, `${lang.slice(0, 2)}-pill-${width}.png`) });
            await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: pill.hug[0], y: pill.hug[1] }] });
            await page.waitForTimeout(150);
          }
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await page.waitForTimeout(600);
          check(sent.at(-1) === "Hug", `slide to Hug sent ${JSON.stringify(sent.at(-1))}`);
          const after = await like.evaluate(button => ({ reaction: button.dataset.reaction, word: button.querySelector(".ds-post-action__word")?.textContent, pill: Boolean(document.querySelector(".ds-react-pick")), focus: button.matches(":focus-visible") }));
          check(after.reaction === "Hug" && after.word === say.hug, `Like shows ${JSON.stringify(after)}`);
          check(!after.pill, "the pill stayed open after the pick");
          check(!after.focus, "a finger's pick left a focus ring on Like");
          const fits = await page.evaluate(selector => { const a = document.querySelector(selector), p = a.closest(".post").getBoundingClientRect(); return [...a.children].filter(n => !n.hidden).every(n => { const r = n.getBoundingClientRect(); return r.right <= Math.min(p.right, innerWidth) + 0.5 && r.left >= p.left - 0.5; }); }, row);
          check(fits, "after the pick a button leaves the post or the screen");
          if (width === 360 || width === 390) await page.locator(`#post-${POST}`).screenshot({ path: path.join(output, `${lang.slice(0, 2)}-row-${width}.png`) });

          // The summary opens who reacted, grouped by reaction.
          const summary = await page.locator(`${row} .ds-react-summary`).boundingBox();
          await page.touchscreen.tap(summary.x + summary.width / 2, summary.y + summary.height / 2);
          await page.waitForSelector(".ds-sheet .ds-reactors", { timeout: 5000 });
          const sheet = await page.evaluate(() => ({ title: document.querySelector(".ds-sheet .ds-sheet__title")?.textContent, groups: [...document.querySelectorAll(".ds-reactors__group")].map(g => [g.querySelector(".ds-reactors__title span:not(.ds-reactors__count)")?.textContent, [...g.querySelectorAll(".ds-reactors__person")].map(p => p.textContent)]) }));
          check(sheet.title === say.sheet, `sheet title ${sheet.title}`);
          check(sheet.groups.length === 3 && sheet.groups[0][1][0] === "Ana", `sheet groups ${JSON.stringify(sheet.groups)}`);
          if (width === 390) await page.screenshot({ path: path.join(output, `${lang.slice(0, 2)}-who-${width}.png`) });
          await page.keyboard.press("Escape");
          if (errors.length) failures.push(`${name}: page errors ${errors.join(" | ")}`);
        } catch (error) { failures.push(`${name}: ${error.message.split("\n")[0]}`); }
        await context.close();
      }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("Reaction checks passed at 320/360/390/430px in English and Italian: Like · Comment · Share · Save + summary, no post thumbs-down, short tap likes, long press opens the seven reactions above Like inside the screen, slide-and-lift picks Hug, summary opens who reacted, no animation under reduced motion.");
})();
