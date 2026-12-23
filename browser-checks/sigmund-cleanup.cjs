"use strict";
// "Clean up my profile" typed to Sigmund (owner 23 Dec 2026). From Mix he opens the member's own profile and suggests: what is
// missing, the exact copies (one tap clears them) and posts to let go (Keep, Just me, Delete, then one confirm). Nothing is
// deleted before the member's tap. API mocked. 320/360/390/430 and 1280 px, English and Italian, every tap on the centre.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8188").replace(/\/$/, ""), output = path.resolve("docs/screenshots/sigmund-cleanup");
const widths = (process.env.WIDTHS || "320,360,390,430,1280").split(",").map(Number), langs = (process.env.LANGS || "en,it").split(",");
const me = "11111111-1111-4111-8111-111111111111", media = "https://dk7kawr758jtd.cloudfront.net";
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE" }, body: JSON.stringify(body) });
const face = fs.readFileSync("assets/sigmund-face.jpg"), other = fs.readFileSync("assets/danzstak-uk-card.jpg");
const id = n => `22222222-2222-4222-8222-${String(n).padStart(12, "0")}`;
const post = (n, content, more = {}) => ({ postId: id(n), userId: me, isOwner: true, authorName: "Night Shift", content, createdAt: "2024-03-01T12:00:00.000Z", audience: "public", mediaType: "", mediaUrl: "", moreMediaUrls: [], shareCount: 0, taggedUsers: [], editHistory: [], ...more });
const photo = (n, words, file) => post(n, words, { mediaType: "image", mediaUrl: `${media}/${file}-${n}.jpg` });
const POSTS = () => [photo(1, "Live at the club", "face"), photo(2, "Live at the club", "face"), photo(3, "Live at the club", "other"), post(4, "New LP is out"), post(5, "New LP is out"), post(6, "New LP is out"), post(7, "My mom is in the hospital"), post(8, "Shared source: https://example.com/a"), post(9, "Tonight! Doors at 8"), post(10, "We're writing the next record")];
const SAY = {
  en: { ask: "clean up my profile", found: /Here's what I'd do/, clear: /Delete 3 copies/, sure: /Delete 1, make 1 Just me/, done: /Your profile is cleaned up|Here's what/, needs: ["a profile picture", "a cover", "a bio", "your home town", "a link"] },
  it: { ask: "Pulisci il mio profilo", found: /Ecco cosa farei/, clear: /Elimina 3 copie/, sure: /Elimino 1, rendo 1/, done: /in ordine|Ecco cosa/, needs: ["una foto profilo", "una copertina", "una bio", "la tua città", "un link"] }
};
async function tap(locator, label) {
  await locator.scrollIntoViewIfNeeded(); const box = await locator.boundingBox();
  assert.ok(box && box.width >= 43.5 && box.height >= 43.5, `${label}: at least 44px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
  const at = [box.x + box.width / 2, box.y + box.height / 2];
  assert.equal(await locator.evaluate((el, [x, y]) => { const hit = document.elementFromPoint(x, y); return el.contains(hit) ? "" : hit?.className || hit?.tagName || "off screen"; }, at), "", `${label}: nothing covers the centre`);
  await locator.page().mouse.click(...at);
}
(async () => {
  fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true });
  for (const lang of langs) for (const width of widths) {
    const label = `${width}px ${lang}`, w = SAY[lang], deleted = [], patched = [], asked = [], errors = []; let posts = POSTS();
    const ctx = await browser.newContext({ locale: lang === "it" ? "it-IT" : "en-US", viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, deviceScaleFactor: 2, reducedMotion: "reduce" }), page = await ctx.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route(`${media}/**`, route => route.fulfill({ status: 200, contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" }, body: route.request().url().includes("other") ? other : face }));
    await page.route("https://api.danzstak.com/**", route => {
      const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
      if (method === "OPTIONS") return route.fulfill({ ...json({}), status: 204, body: "" });
      if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: me, email: "me@danzstak.test" } }));
      if (p === "/profiles") return route.fulfill(json({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", bio: "", location: "", website: "" } }));
      if (p === "/secure-posts") return route.fulfill(json({ posts }));
      if (p === "/engagement") return route.fulfill(json({ reactionCounts: url.searchParams.get("postId") === id(5) ? { Like: 2 } : {}, myReaction: "", comments: [] }));
      if (p.startsWith("/secure-posts/")) { const which = p.split("/").pop(), body = JSON.parse(request.postData() || "{}"); if (method === "DELETE") { deleted.push([which, body.mode]); posts = posts.filter(item => item.postId !== which); } else patched.push([which, body]); return route.fulfill(json({ deleted: true })); }
      if (p === "/sigmund") return route.fulfill(json({ enabled: true, available: true, dailyAsks: 30, asksLeftToday: 30 }));
      if (p === "/sigmund/chat") { asked.push(request.postData()); return route.fulfill(json({})); }
      return route.fulfill(json({}));
    });
    // Typed to Sigmund on Mix: he goes to the member's profile and starts there. It isn't one of the day's questions.
    await page.goto(`${baseUrl}/feed.html`, { waitUntil: "domcontentloaded" });
    await tap(page.locator(".sigmund-button"), "Sigmund"); await page.locator(".sigmund-panel[open]").waitFor();
    const box = page.locator(".sigmund-panel textarea").first(); await box.fill(w.ask); await tap(page.locator(".sigmund-panel .sigmund-send"), `${label} send`);
    await page.waitForURL(/profile\.html/, { timeout: 15000 });
    await page.waitForFunction(source => new RegExp(source).test(document.querySelector(".sigmund-work-now")?.textContent || ""), w.found.source, { timeout: 20000 });
    assert.equal(asked.filter(body => /question/.test(body || "")).length, 0, `${label}: no question used`);
    assert.equal(new URL(page.url()).searchParams.has("sigmund"), false, `${label}: a reload doesn't start him again`);
    assert.deepEqual(await page.locator(".sigmund-cleanup-needs li").allTextContents(), w.needs, `${label}: what the profile misses`);
    const copies = page.locator('[data-part="copies"]'), letgo = page.locator('[data-part="letgo"]');
    // 2 of the 3 photos match; of three same posts the liked one stays.
    assert.deepEqual((await copies.locator("li").evaluateAll(nodes => nodes.map(node => node.dataset.post))).sort(), [id(2), id(4), id(6)], `${label}: exact copies only`);
    assert.deepEqual(await letgo.locator("li").evaluateAll(nodes => nodes.map(node => [node.dataset.post, node.querySelector("[aria-pressed=true]").dataset.act])), [[id(7), "private"], [id(8), "delete"], [id(9), "delete"]], `${label}: posts he'd let go`);
    assert.deepEqual(await letgo.locator("li").first().locator("button").allInnerTexts(), lang === "it" ? ["Tieni", "Solo io", "Elimina"] : ["Keep", "Just me", "Delete"], `${label}: words, not icons`);
    assert.equal(deleted.length + patched.length, 0, `${label}: nothing done before a tap`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll(".sigmund-work-body")].some(node => node.scrollWidth > node.clientWidth + 1)), false, `${label}: no sideways scroll`);
    if ([360, 1280].includes(width)) await page.screenshot({ path: path.join(output, `1-suggests-${lang}-${width}.png`), animations: "disabled" });
    const clear = copies.locator(".sigmund-cleanup-delete"); assert.match(await clear.textContent(), w.clear); await tap(clear, `${label} clear the copies`);
    await copies.waitFor({ state: "detached" });
    assert.deepEqual(deleted.map(([which, mode]) => `${which} ${mode}`).sort(), [2, 4, 6].map(n => `${id(n)} delete_everywhere`), `${label}: one tap, only the copies`);
    // Keep one, then one confirm for the rest.
    await tap(letgo.locator(`[data-post="${id(9)}"] [data-act="keep"]`), `${label} keep`);
    const go = letgo.locator(":scope > .ds-btn-primary"); await tap(go, `${label} do it`);
    assert.match(await letgo.locator(".epk-ai-status").textContent(), w.sure, `${label}: he says how many first`); assert.equal(deleted.length, 3);
    assert.equal(await letgo.locator(".epk-ai-status").evaluate(node => { const box = node.getBoundingClientRect(), mid = [box.x + 10, box.bottom - 4]; return node.contains(document.elementFromPoint(...mid)); }), true, `${label}: the whole line shows`);
    if ([360, 1280].includes(width)) await page.screenshot({ path: path.join(output, `2-confirm-${lang}-${width}.png`), animations: "disabled" });
    await tap(go, `${label} confirm`); await letgo.waitFor({ state: "detached" });
    assert.deepEqual(deleted.slice(3), [[id(8), "delete_everywhere"]]); assert.deepEqual(patched, [[id(7), { audience: "private" }]], `${label}: private life is made Just me, not deleted`);
    // Again: the kept post is not brought up.
    await page.goto(`${baseUrl}/profile.html?sigmund=cleanup`, { waitUntil: "domcontentloaded" }); await page.locator('[data-part="missing"]').waitFor();
    assert.equal(await page.locator(`.sigmund-cleanup [data-post="${id(9)}"]`).count(), 0, `${label}: kept once, never suggested again`);
    assert.deepEqual(errors, [], `${label}: page errors`); await ctx.close(); console.log(`ok ${label}`);
  }
  await browser.close(); console.log("Sigmund cleans up a profile: browser checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
