"use strict";
// Clean up my profile (owner 23 Dec 2026, his phone). API mocked. "Fix my profile" typed on another page and the row in Edit profile
// both open the list; every suggestion shows its post; Remove asks first; Make public changes only who sees it; when nothing is
// left, Share my profile opens DanzStak's Share sheet. Then the AI profile's daily limit, said once.
// 320/360/390/430 and 1280 px, English and Italian, every tap on the centre. Run as browser-checks/sigmund-fixes-profile.cjs is.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/profile-check"), widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const me = "11111111-1111-4111-8111-111111111111", id = n => `aaaaaaaa-0000-4000-8000-00000000000${n}`, ago = days => new Date(Date.now() - days * 86400000).toISOString();
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" }, body: JSON.stringify(body) });
const picture = colour => `https://dk7kawr758jtd.cloudfront.net/${colour}.svg`;
const SAY = { en: { ask: "Can you fix my profile", clean: /looks good/, missing: ["Cover photo", "Home town"], limit: /The next one opens in/ }, it: { ask: "Ripulisci il mio profilo", clean: /va bene/, missing: ["Copertina", "Città"], limit: /10 h/ }, fr: { ask: "nettoie mon profil", clean: /./, missing: [], limit: /10 h/ }, es: { ask: "limpia mi perfil", clean: /./, missing: [], limit: /10 h/ } };
const PROFILE = { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "Fast punk from Oakland", story: "We started in 2018.", location: "", work: "Band", website: "https://nightshift.example", picture: picture("face") };
const post = (n, content, days, extra = {}) => ({ postId: id(n), userId: me, isOwner: true, authorName: "Night Shift", audience: "public", content, createdAt: ago(days), moreMediaUrls: [], taggedUsers: [], editHistory: [], ...extra });
const POSTS = () => [post(1, "New 12-inch is out now", 3, { mediaType: "image", mediaUrl: picture("record"), mediaKey: "a" }), post(2, "New 12-inch is out now", 2, { mediaType: "image", mediaUrl: picture("record"), mediaKey: "b" }), post(3, "Playing Saturday night, doors at 10", 4, { audience: "friends", mediaType: "video", mediaUrl: picture("clip"), posterUrl: picture("stage"), mediaKey: "c" }), post(4, "Studio day, new track coming", 1), post(5, "My daughter at her first concert", 5, { audience: "private" })];

async function tap(locator, label) {
  await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `${label}: at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.equal(await locator.evaluate((el, [px, py]) => { const hit = document.elementFromPoint(px, py); return el.contains(hit) ? "" : hit?.className || hit?.tagName || "off screen"; }, [x, y]), "", `${label}: nothing covers the centre`);
  await locator.page().mouse.click(x, y);
}
(async () => {
  fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  async function open(width, lang, { posts = POSTS(), fails = false, spent = false, dark = false } = {}) {
    const ctx = await browser.newContext({ locale: lang === "it" ? "it-IT" : "en-US", colorScheme: dark ? "dark" : "light", viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, deviceScaleFactor: 2, reducedMotion: "reduce" });
    await ctx.addInitScript(code => { localStorage.setItem("danzstakLanguage", code); localStorage.setItem("danzstak_language", code); }, lang);
    const page = await ctx.newPage(); page.setDefaultTimeout(9000); const state = { errors: [], changes: [], asked: [], fail: false };
    page.on("pageerror", error => state.errors.push(error.message));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://dk7kawr758jtd.cloudfront.net/**", route => { const name = route.request().url().split("/").pop(), fill = { "record.svg": "#d85a30", "stage.svg": "#534ab7", "face.svg": "#0f6e56" }[name] || "#444"; return route.fulfill({ status: 200, contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${fill}"/><circle cx="200" cy="150" r="80" fill="#fff"/></svg>` }); });
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
      if (method === "OPTIONS") return route.fulfill({ ...json({}), status: 204, body: "" });
      const body = request.postData() ? JSON.parse(request.postData()) : {};
      if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
      if (p === "/profiles" && method === "GET") return route.fulfill(json({ profile: PROFILE }));
      if (p === "/secure-posts" && method === "GET") return route.fulfill(fails ? json({ error: "x" }, 503) : json({ posts }));
      if (p.startsWith("/secure-posts/")) { if (state.fail) return route.fulfill(json({ error: "x" }, 500)); state.changes.push({ method, id: p.split("/").pop(), ...body }); return route.fulfill(json({ updated: true, deleted: true })); }
      if (p === "/engagement") return route.fulfill(json({ reactionCounts: url.searchParams.get("postId") === id(1) ? { Like: 5, Fire: 1 } : {}, myReaction: "", comments: url.searchParams.get("postId") === id(4) ? [{ commentId: "c1", authorName: "Bo", content: "When does it drop?", createdAt: ago(0.5), isOwner: false, myReaction: "", reactionCounts: {} }] : [] }));
      if (p === "/link-preview") { const link = url.searchParams.get("url"); return route.fulfill(/down/.test(link) ? json({ error: "x" }, 503) : /blank/.test(link) ? json({ error: "No preview for that link." }, 422) : json({ preview: { url: link, title: "x", host: "x.example", image: picture("stage") } })); }
      if (p === "/profile/ai") return route.fulfill(json({ available: true, owned: true, sigmundBuilds: true, priceCents: 500, feeCents: 130, totalCents: 630, draftsLeftToday: spent ? 0 : 3, nextDraftAt: spent ? new Date(Date.now() + 36420000).toISOString() : "", disclaimer: "x", roles: [] }));
      if (p === "/sigmund") return route.fulfill(json({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30, memory: true, notes: [], history: [] }));
      if (p === "/sigmund/chat") { state.asked.push(body); return route.fulfill(json({ answer: "x", sources: [], cards: [], asksLeftToday: 29 })); }
      return route.fulfill(json({}));
    });
    return { ctx, page, state };
  }
  const now = page => page.locator(".sigmund-work-now"), says = async (page, words, label) => { await page.waitForFunction(source => new RegExp(source).test(document.querySelector(".sigmund-work-now")?.textContent || ""), words.source).catch(async () => { throw new Error(`${label}: he said "${await now(page).textContent({ timeout: 500 }).catch(() => "nothing")}"`); }); };
  const cards = page => page.locator(".sigmund-check-card:not(.is-done)");
  for (const lang of langs) for (const width of widths) {
    const w = SAY[lang], label = `${width}px ${lang}`, snap = [360, 1280].includes(width), shot = (page, name) => snap ? page.screenshot({ path: path.join(output, `${name}-${lang}-${width}.png`), animations: "disabled" }) : null;
    { // Typed on another page, then every suggestion to the end.
      const { ctx, page, state } = await open(width, lang);
      await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" }); await tap(page.locator(".sigmund-button"), `${label} Sigmund`); await page.locator(".sigmund-panel[open]").waitFor(); await page.locator(".sigmund-panel textarea").first().fill(w.ask); await tap(page.locator(".sigmund-send"), `${label} Send`);
      await cards(page).first().waitFor({ timeout: 20000 }); assert.match(page.url(), /profile\.html/); assert.equal(state.asked.length, 0, `${label}: free, no question used`);
      assert.equal(await cards(page).count(), 4, `${label}: double, reply, missing, public`); assert.match(await now(page).textContent(), /4/);
      const text = await page.locator(".sigmund-check").textContent(); assert.ok(!text.includes("daughter"), `${label}: private life is never offered`); for (const part of w.missing) assert.ok(text.includes(part), `${label}: ${part}`);
      const double = cards(page).nth(0), both = double.locator(".sigmund-check-post"); assert.equal(await both.count(), 2); assert.match(await both.first().textContent(), /6/, `${label}: likes on the copy`);
      await page.waitForFunction(() => [...document.querySelectorAll(".sigmund-check-media img")].every(img => img.complete && img.naturalWidth)); assert.equal(await page.locator(".sigmund-check-media").count(), 3, `${label}: a picture for each photo and the video's frame`);
      const [one, two] = [await both.nth(0).boundingBox(), await both.nth(1).boundingBox()]; assert.ok(Math.abs(one.y - two.y) < 1 && two.x >= one.x + one.width, `${label}: side by side`);
      await shot(page, "1-list"); if (snap) { await cards(page).nth(3).scrollIntoViewIfNeeded(); await shot(page, "2-list-end"); }
      // Remove asks first; Cancel changes nothing; a failure says so and keeps the card.
      await tap(double.locator("button").nth(1), `${label} Remove`); await page.locator(".danzstak-confirm-dialog[open]").waitFor(); await shot(page, "3-remove"); assert.deepEqual(state.changes, []);
      await tap(page.locator(".danzstak-confirm-dialog button").first(), `${label} Cancel`); await page.locator(".danzstak-confirm-dialog").waitFor({ state: "detached" }); assert.deepEqual(state.changes, []); assert.equal(await both.count(), 2);
      state.fail = true; await tap(double.locator("button").nth(1), `${label} Remove again`); await tap(page.locator(".danzstak-confirm-dialog button").nth(1), `${label} Remove from here`); await double.locator(".sigmund-check-wrong").waitFor(); assert.equal(await both.count(), 2);
      state.fail = false; await tap(double.locator("button").nth(1), `${label} Remove, third`); await tap(page.locator(".danzstak-confirm-dialog button").nth(1), `${label} Remove from here, again`);
      await page.waitForFunction(() => document.querySelectorAll(".sigmund-check-card.is-done").length === 1); assert.deepEqual(state.changes, [{ method: "DELETE", id: id(2), mode: "remove_here" }]);
      await tap(page.locator(".sigmund-check-card").nth(3).locator(".sigmund-check-go"), `${label} Make public`); await page.waitForFunction(() => document.querySelectorAll(".sigmund-check-card.is-done").length === 2); assert.deepEqual(state.changes[1], { method: "PATCH", id: id(3), audience: "public" }, "only who sees it");
      assert.equal(await page.locator(".sigmund-check-share").count(), 0, `${label}: not while something is left`);
      while (await cards(page).count()) await tap(cards(page).first().locator(".sigmund-check-plain").last(), `${label} Not now`);
      await says(page, w.clean, label); await page.locator(".sigmund-check-share").scrollIntoViewIfNeeded(); await shot(page, "4-share");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${label}: no sideways scroll`); assert.equal(await page.locator(".sigmund-check").evaluate(el => el.scrollWidth > el.clientWidth + 1), false, `${label}: nothing wider than the list`);
      await tap(page.locator(".sigmund-check-share .sigmund-check-go"), `${label} Share`); await page.locator(".profile-share-dialog[open]").waitFor();
      // The page once reloaded a moment after a change and took the sheet away: it stays, and the wall already shows the change.
      await page.waitForTimeout(900); assert.equal(await page.locator(".profile-share-dialog[open]").count(), 1, `${label}: the Share sheet stays open after a change`); assert.equal(await page.locator(`.profile-post-card[data-post-id="${id(2)}"]`).count(), 0, `${label}: the removed copy is off the wall`);
      // Every social the post sheet has, on a computer too, each sending the link the field holds, none cut off (24 Dec 2026).
      const apps = page.locator(".profile-share-dialog .post-share__app"), field = page.locator(".profile-share-dialog input[type=url]"); assert.equal(await apps.count(), 10, `${label}: every app`);
      await page.waitForFunction(() => !document.querySelector(".profile-share-toggle input")?.disabled);
      for (const [index, app] of ["Facebook", "WhatsApp", "X", "Threads", "Bluesky", "Telegram", "Reddit", "Mastodon"].entries()) { const node = apps.nth(index + 1), href = await node.getAttribute("href"); assert.equal(await node.locator(".post-share__app-name").textContent(), app); assert.ok(href.startsWith("https://") && href.includes(encodeURIComponent(await field.inputValue())), `${label}: ${app} sends the profile link (${href})`); }
      await field.evaluate(node => { node.value = "https://danzstak.com/@nightshift"; node.dispatchEvent(new Event("change")); }); assert.ok((await apps.nth(1).getAttribute("href")).includes(encodeURIComponent("https://danzstak.com/@nightshift")), `${label}: follows the link when it changes`);
      const cut = await page.locator(".profile-share-dialog").evaluate(box => { const edge = box.getBoundingClientRect(); return [...box.querySelectorAll(".post-share__app")].filter(node => { const r = node.getBoundingClientRect(); return r.left < edge.left || r.right > edge.right || r.width < 44 || r.height < 44; }).length; }); assert.equal(cut, 0, `${label}: every app in sight, 44px or more`);
      for (const place of [0, -1]) { const r = await page.locator(".profile-share-actions button").nth(place).evaluate(node => { const box = node.getBoundingClientRect(); return { w: Math.round(box.width), h: Math.round(box.height), html: node.outerHTML.slice(0, 200) }; }); assert.ok(r.w === r.h && r.w >= 44, `${label}: Copy and Close are round (${r.w}x${r.h} ${r.html})`); }
      const corner = await page.locator(".profile-share-dialog").evaluate(box => { box.scrollTop = 0; const edge = box.getBoundingClientRect(), row = [...box.querySelectorAll(".profile-share-actions button")], shut = row.pop().getBoundingClientRect(); return shut.top - edge.top < 24 && edge.right - shut.right < 24 && row.every(node => Math.abs(node.getBoundingClientRect().bottom - row[0].getBoundingClientRect().bottom) < 14); }); assert.ok(corner, `${label}: Close in the corner, the rest on one row`);
      await apps.first().scrollIntoViewIfNeeded(); await shot(page, "5-share-sheet");
      assert.equal(state.changes.length, 2); assert.deepEqual(state.errors, [], `${label}: page errors`); await ctx.close();
    }
    { // The row in Edit profile; a tap on a preview opens that post, and Back brings the list back.
      const { ctx, page, state } = await open(width, lang, { dark: true });
      await page.goto(`${baseUrl}/profile.html?edit=1`, { waitUntil: "load" }); const row = page.locator("#profileCheckRow");
      if (!await row.isVisible().catch(() => false)) await page.evaluate(() => window.danzstakProfileAi.openEditor()); await row.waitFor(); await shot(page, "6-row"); await tap(row, `${label} row`); await cards(page).first().waitFor(); await shot(page, "7-list-dark"); assert.deepEqual(state.errors, []);
      await page.goto(`${baseUrl}/profile.html?sigmund=check`, { waitUntil: "load" }); await cards(page).first().waitFor(); await tap(page.locator(".sigmund-check-post").first(), `${label} preview`); await page.waitForURL(url => url.pathname === "/feed.html" && url.hash === `#post-${id(1)}`);
      await page.goBack({ waitUntil: "load" }); await cards(page).first().waitFor({ timeout: 15000 }); await ctx.close();
    }
    { // An imported wall: every copy in one tap, then the posts with no picture, each ticked by the member (owner 24 Dec 2026).
      const share = (n, words, days, link) => post(n, `${words}\n\nShared source: https://x.example/${link}`, days, { importSource: "facebook" }), long = n => `bbbbbbbb-0000-4000-8000-0000000000${n}`;
      const wall = [...[10, 11, 12, 13].map(n => ({ ...share(1, "Happy New Year", 20, "ny"), postId: long(n) })), { ...share(1, "Shared source", 9, "a"), postId: long(20) }, { ...share(1, "Hear this one", 9, "a"), postId: long(21) }, { ...share(1, "Shared source", 7, "b"), postId: long(22) }, { ...share(1, "New profile is up", 7, "b"), postId: long(23) },
        { ...share(1, "Look at this", 5, "blank"), postId: long(30) }, { ...share(1, "Site is asleep", 5, "down"), postId: long(31) }, { ...post(1, "Have a great day bud", 4, { importSource: "facebook" }), postId: long(32) }, { ...post(1, "Written right here", 1), postId: long(33) }];
      const { ctx, page, state } = await open(width, lang, { posts: wall }); await page.goto(`${baseUrl}/profile.html?sigmund=check`, { waitUntil: "load" }); await cards(page).first().waitFor({ timeout: 20000 });
      const sweep = cards(page).first(), go = sweep.locator(".is-remove"); assert.match(await go.textContent(), /5/, `${label}: five copies`); await shot(page, "9-sweep");
      const many = page.locator(".sigmund-check-card", { has: page.locator(".sigmund-check-more") }); assert.equal(await many.count(), 1); await tap(many.locator("summary"), `${label} See the others`); await many.locator(".sigmund-check-more .sigmund-check-post").first().waitFor(); assert.equal(await many.locator(".sigmund-check-more .sigmund-check-post").count(), 3); await shot(page, "10-many");
      const none = page.locator(".sigmund-check-card", { has: page.locator(".sigmund-check-picks") }), rows = none.locator(".sigmund-check-picks > li"); assert.equal(await rows.count(), 2, `${label}: a blank link and only words; never a link that couldn't be checked, or what was written here`);
      assert.equal(await none.locator(".is-remove").isDisabled(), true, `${label}: nothing is ticked for them`); assert.equal(await none.locator("input:checked").count(), 0);
      await tap(go, `${label} Remove copies`); await page.locator(".danzstak-confirm-dialog[open]").waitFor(); assert.match(await page.locator(".danzstak-confirm-dialog").textContent(), /5/); await shot(page, "11-ask"); assert.deepEqual(state.changes, [], `${label}: asks first`);
      await tap(page.locator(".danzstak-confirm-dialog button").first(), `${label} Cancel`); await page.locator(".danzstak-confirm-dialog").waitFor({ state: "detached" }); assert.deepEqual(state.changes, []);
      state.fail = true; await tap(go, `${label} Remove copies, failing`); await tap(page.locator(".danzstak-confirm-dialog button").nth(1), `${label} yes`); await sweep.locator(".sigmund-check-wrong").waitFor(); assert.deepEqual(state.changes, []); state.fail = false;
      await tap(go, `${label} Remove copies again`); await tap(page.locator(".danzstak-confirm-dialog button").nth(1), `${label} yes`); await page.waitForFunction(() => document.querySelectorAll(".sigmund-check-card.is-done").length === 4);
      assert.deepEqual(state.changes.map(item => item.id).sort(), [11, 12, 13, 20, 22].map(long), `${label}: the copies, never the member's own words`); assert.ok(state.changes.every(item => item.method === "DELETE" && item.mode === "remove_here"));
      await tap(rows.first().locator("label"), `${label} tick`); await shot(page, "12-no-picture"); await tap(none.locator(".is-remove"), `${label} Remove ticked`); await tap(page.locator(".danzstak-confirm-dialog button").nth(1), `${label} yes`);
      await page.waitForFunction(() => document.querySelectorAll(".sigmund-check-picks > li").length === 1); assert.equal(state.changes.length, 6); assert.equal(state.changes[5].id, long(32), `${label}: only the ticked one`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${label}: no sideways scroll`); assert.equal(await page.locator(".sigmund-check").evaluate(el => el.scrollWidth > el.clientWidth + 1), false); assert.deepEqual(state.errors, []); await ctx.close();
    }
    { // The posts don't come: he says so, nothing changes.
      const { ctx, page, state } = await open(width, lang, { fails: true }); await page.goto(`${baseUrl}/profile.html?sigmund=check`, { waitUntil: "load" }); await page.locator(".sigmund-check > .sigmund-check-go").waitFor(); assert.equal(await cards(page).count(), 0); assert.deepEqual(state.changes, []); await ctx.close();
    }
    { // No AI draft left (his screenshot, 11:30 p.m.): said once, readable, and the button waits.
      const { ctx, page } = await open(width, lang, { spent: true, dark: true }); await page.goto(`${baseUrl}/profile.html?sigmund=drive`, { waitUntil: "load" }); const go = page.locator(".sigmund-work .epk-ai-form button[type=submit]"); await go.waitFor(); assert.equal(await go.isDisabled(), true, `${label}: the draft button waits`);
      const lines = await page.locator(".sigmund-work .epk-ai-form p").allTextContents(); assert.equal(lines.filter(line => w.limit.test(line)).length, 1, `${label}: the limit is said once (${lines.join(" | ")})`); 
      const read = await page.locator(".sigmund-work .epk-ai-social .ds-btn-tonal").first().evaluate(node => { // "Add my Facebook download" on his dark panel
        const nums = value => value.match(/[\d.]+/g).map(Number), over = (top, under) => { const a = top[3] ?? 1; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)); }, layers = []; for (let at = node; at; at = at.parentElement) layers.push(nums(getComputedStyle(at).backgroundColor));
        const ground = layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255]), light = rgb => { const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, a = light(nums(getComputedStyle(node).color)), b = light(ground); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
      assert.ok(read >= 4.5, `${label}: Add my Facebook download reads (${read.toFixed(1)}:1)`); if (snap) { await go.scrollIntoViewIfNeeded(); await shot(page, "8-limit"); } await ctx.close();
    }
    console.log(`${label} ok`);
  }
  await browser.close(); console.log("Clean up my profile: previews, one tap each, Remove asks first, private life left alone, then Share, at every width in English and Italian.");
})().catch(error => { console.error(error); process.exit(1); });
