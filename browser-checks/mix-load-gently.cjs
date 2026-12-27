"use strict";
// Owner 2026-12-23, his phone: opening his profile (122 posts) sent over a hundred requests in one second and the server turned
// others away, so Sigmund said "isn't available right now". Mix, and a profile with 60 posts: likes, comments and link pictures
// are asked for only near the screen, at most four at once; scrolling brings the ones you stop at, not the ones
// flicked past. And a busy answer (429) for Sigmund is asked again instead of shutting him.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const posts = Array.from({ length: 60 }, (_, i) => ({ postId: `33333333-3333-4333-8333-3333333333${10 + i}`, postKind: "image", visibility: "public", content: `Post number ${i}. ${"Loud night, good room. ".repeat(6)} https://example.com/track-${i}`, authorName: "Ana", authorId: "11111111-1111-4111-8111-111111111111", userId: "11111111-1111-4111-8111-111111111111", createdAt: new Date(Date.now() - i * 3600000).toISOString(), canEdit: false }));
async function one(browser, file) {
  const context = await browser.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const page = await context.newPage(); let previews = 0, asked = 0, open = 0, most = 0, sigmund = 0, firstJob = 0;
  await page.route("https://api.danzstak.com/**", async route => {
    const at = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": new URL(base).origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" };
    if (at === "/engagement") { asked += 1; open += 1; most = Math.max(most, open); await new Promise(done => setTimeout(done, 120)); open -= 1; return route.fulfill({ status: 200, headers, body: '{"reactionCounts":{},"comments":[]}' }); }
    if (at === "/link-preview") previews += 1;
    // His question about a first job (sigmund-first-job.js) is its own: one at most, and never asked again when the server is busy.
    if (at === "/sigmund" && new URL(route.request().url()).searchParams.has("first")) { firstJob += 1; return route.fulfill({ status: 429, headers, body: "{}" }); }
      if (at === "/sigmund") { sigmund += 1; return route.fulfill({ status: sigmund === 1 ? 429 : 200, headers, body: '{"enabled":true,"available":true,"dailyAsks":30,"asksLeftToday":30}' }); }
    const body = at === "/secure-posts" ? { posts } : at === "/auth/session" ? { authenticated: true, user: { email: "a@example.test" } } : at === "/profiles" ? { profile: { memberId: "11111111-1111-4111-8111-111111111111", name: "Ana", handle: "ana", isOwner: true } } : {};
    return route.fulfill({ status: 200, headers, body: JSON.stringify(body) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  await page.getByText("Post number 0.").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2500);
  const drawn = await page.locator(".post, .profile-post-card").count(), first = asked;
  if (process.env.SAY) console.log({ file, drawn, first, most, previews });
  assert.ok(first > 0, "the posts on screen ask for their likes");
  assert.ok(drawn >= 10, `Mix drew ${drawn} posts`);
  assert.ok(first < drawn, `only posts near the screen ask (${first} of ${drawn})`);
  assert.ok(first <= 12, `opening ${file} asked ${first} times`);
  assert.ok(previews <= 12, `opening ${file} asked for ${previews} link pictures`);
  await page.locator(".sigmund-button").first().evaluate(button => button.click());
  await page.waitForFunction(() => { const box = document.querySelector(".sigmund-form textarea"); return box && !box.disabled && box.getBoundingClientRect().width; }, null, { timeout: 8000 });
  for (let i = 0; i < 20 && sigmund < 2; i++) await page.waitForTimeout(150);
  assert.equal(sigmund, 2, "a busy answer is asked once more");
  await page.locator(".sigmund-close").last().evaluate(button => button.click());
  for (let i = 0; i < 12; i++) { await page.evaluate(() => scrollBy(0, 1500)); await page.waitForTimeout(150); }
  await page.waitForTimeout(800);
  assert.ok(asked > first, "scrolling asks for the next posts");
  if (file === "profile.html") assert.ok(asked < drawn, `posts flicked past did not ask (${asked} of ${drawn})`);
  assert.ok(firstJob <= 1, `${file} asked for a first job ${firstJob} times`);
  assert.ok(most <= 4, `at most four at once (${most})`);
  console.log(`${file} loads gently: ${first} asks for ${drawn} posts on opening, ${asked} after scrolling, ${most} at once; Sigmund opens after a busy answer; first job asked ${firstJob}.`);
  await context.close();
}

(async () => {
  const browser = await launch();
  try {
    for (const file of ["feed.html", "profile.html"]) await one(browser, file);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
