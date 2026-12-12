"use strict";
// Follow (owner 2026-11-29: "and have a way to follow"). At 320/360/390/430px with touch, English and Italian:
// - someone else's profile shows a green Follow pill under the action row; a tap on its centre follows (POST
//   /follows), the pill turns into a quiet "Following" and the line beside it reads "1 follower · 2 following";
//   a second tap stops (DELETE) and the count goes back; the counts line opens that member's Following tab;
// - the action row above stays icon buttons only, nothing overflows sideways, the pill and the line are 44px targets;
// - your own profile has no Follow pill, only the counts, which open your own Following tab;
// - the Following tab lists who you follow (each with a "Following" pill that stops with one tap) and who follows you;
// - when the server has no answer yet, the profile shows no pill and no line (never a dead button).
// Run: node scripts/static-server.cjs 8135, then DANZSTAK_BASE_URL=http://127.0.0.1:8135 node browser-checks/follow.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8135").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/follow");
const me = "11111111-1111-4111-8111-111111111111", them = "22222222-2222-4222-8222-222222222222";
const person = (n, name) => ({ memberId: `3333333${n}-3333-4333-8333-333333333333`, name, picture: "", since: "2026-11-29T00:00:00.000Z", isMe: false });
const GO = "rgb(21, 128, 61)";

async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44, `${label} is a 44px target (${box?.height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `nothing covers the centre of ${label}`);
  await page.touchscreen.tap(x, y);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  const runs = [];
  for (const width of [320, 360, 390, 430]) runs.push({ width, lang: "en" });
  runs.push({ width: 320, lang: "it" }, { width: 390, lang: "it" });
  try {
    for (const { width, lang } of runs) {
      const label = `${width}px ${lang}`, italian = lang === "it";
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, locale: italian ? "it-IT" : "en-US", serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage(), errors = [], calls = [];
      page.on("pageerror", error => errors.push(error.message));
      // The stand-in server: I follow two members; the other member has no followers until I follow them.
      const state = { following: false, mine: [person(1, "Night Shift"), person(2, "Dachshund Records")], serverDown: false };
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
        const reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
        if (method === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET,POST,DELETE", "access-control-allow-headers": "content-type" } });
        const visiting = url.searchParams.get("member") === them;
        if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me, email: "a@example.test" } });
        if (p === "/profiles") return reply({ profile: visiting ? { memberId: them, name: "Mara Voss", handle: "maravoss", bio: "", isOwner: false, cloudProfile: true } : { memberId: me, name: "Sam Ortiz", handle: "sam", bio: "", isOwner: true, cloudProfile: true } });
        if (p === "/secure-posts") return reply({ posts: [] });
        if (p === "/friends") return reply({ friends: [], outgoing: [], incoming: [], count: 0 });
        if (p === "/friends/of") return reply({ isOwner: !visiting, friends: [], mutualCount: 0, listVisible: true, count: 0 });
        if (p.startsWith("/follows")) {
          calls.push(`${method} ${p}${url.search}`);
          if (state.serverDown) return reply({ message: "Not Found" }, 404);
          if (method === "POST") { assert.deepEqual(request.postDataJSON(), { memberId: them }); state.following = true; return reply({ memberId: them, isFollowing: true, followers: 1 }); }
          if (method === "DELETE" && p === `/follows/${them}`) { state.following = false; return reply({ memberId: them, isFollowing: false, followers: 0 }); }
          if (method === "DELETE") { state.mine = state.mine.filter(item => `/follows/${item.memberId}` !== p); return reply({ isFollowing: false, followers: 0 }); }
          const lists = url.searchParams.get("lists") === "1";
          if (visiting) return reply({ memberId: them, isOwner: false, followers: state.following ? 1 : 0, following: 2, isFollowing: state.following, followsYou: false, ...(lists ? { followingList: [person(4, "Ines Ruiz")], followersList: [] } : {}) });
          return reply({ memberId: me, isOwner: true, followers: 3, following: state.mine.length, isFollowing: false, followsYou: false, ...(lists ? { followingList: state.mine, followersList: [person(5, "Kemal Arslan"), person(6, "Danny Cole"), person(7, "Jo Park")], listLimit: 200 } : {}) });
        }
        return reply({});
      });
      try {
        // ---- someone else's profile: follow, then stop.
        await page.goto(`${base}/profile.html?member=${them}`, { waitUntil: "domcontentloaded" });
        const pill = page.locator(".profile-actions .profile-follow-action");
        await pill.waitFor({ timeout: 20000 });
        await page.evaluate(() => document.fonts?.ready);
        const icon = () => pill.evaluate(node => node.querySelector("svg use")?.getAttribute("href") || "");
        assert.equal((await pill.innerText()).trim(), "", "Follow is an icon, no words on it");
        assert.match(await icon(), /#radio$/, "a radio: tune in");
        assert.equal(await pill.getAttribute("aria-label"), italian ? "Segui Mara Voss" : "Follow Mara Voss");
        const counts = page.locator(".profile-follow-counts");
        const numbers = () => counts.evaluate(node => [...node.querySelectorAll(".profile-follow-count")].map(part => `${part.dataset.kind}:${part.querySelector("svg use").getAttribute("href").split("#")[1]}:${part.textContent.trim()}`));
        assert.deepEqual(await numbers(), ["followers:headphones:0", "following:radio:2"], "the counts are icons with numbers");
        assert.equal(await counts.getAttribute("aria-label"), italian ? "0 follower · 2 seguiti" : "0 followers · 2 following");
        const layout = async () => page.evaluate(() => {
          const row = document.querySelector(".profile-follow-row").getBoundingClientRect(), actions = document.querySelector(".profile-actions").getBoundingClientRect();
          const pill = document.querySelector(".profile-follow-action").getBoundingClientRect(), pile = document.querySelector(".profile-facepile")?.getBoundingClientRect();
          const controls = [...document.querySelectorAll(".profile-actions > .ds-icon-btn")].filter(node => node.getClientRects().length);
          return { inside: document.querySelector(".profile-actions > .profile-follow-row") !== null, rowFits: row.right <= innerWidth + 0.5 && row.left >= -0.5, w: pill.width, h: pill.height, inRow: pill.top >= actions.top - 1 && pill.bottom <= actions.bottom + 1, rowRight: Math.max(...controls.map(node => node.getBoundingClientRect().right), pile && pile.width ? pile.right : 0), vw: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth, words: controls.map(node => node.textContent.trim()).filter(Boolean), order: controls.map(node => node.dataset.icon) };
        });
        let seen = await layout();
        assert.ok(seen.w === 44 && seen.h === 44 && seen.inRow, `Follow is a 44px icon button in the action row (${seen.w}x${seen.h})`);
        assert.deepEqual(seen.order.slice(0, 2), ["person-add", "follow"], "Follow sits right after Add friend");
        assert.ok(seen.inside && seen.rowFits, `the counts are part of the action row and stay on screen (${JSON.stringify(seen)})`);
        assert.ok(!seen.overflow && seen.rowRight <= seen.vw + 0.5, `nothing runs off the screen (${seen.rowRight} of ${seen.vw})`);
        assert.deepEqual(seen.words, [], "the action row is icon buttons only");
        await page.screenshot({ path: path.join(output, `profile-follow-${lang}-${width}.png`) });

        await centreTap(page, pill, "Follow");
        await page.waitForFunction(() => document.querySelector(".profile-follow-action")?.dataset.state === "following", null, { timeout: 5000 });
        assert.match(await icon(), /#audio-lines$/, "sound bars once you follow");
        assert.equal(await pill.getAttribute("aria-pressed"), "true");
        assert.equal(await pill.evaluate(node => getComputedStyle(node).color), "rgb(255, 90, 31)", "the bars are DanzStak orange");
        assert.equal(await pill.getAttribute("aria-label"), italian ? "Smetti di seguire Mara Voss" : "Stop following Mara Voss");
        assert.deepEqual(await numbers(), ["followers:headphones:1", "following:radio:2"]);
        assert.equal(await page.locator(".app-feedback, [role=status].toast").filter({ hasText: /follow|segui/i }).count(), 0, "no words pop up: the icon is the answer");
        await page.screenshot({ path: path.join(output, `profile-following-${lang}-${width}.png`) });
        await centreTap(page, pill, "Following");
        await page.waitForFunction(() => document.querySelector(".profile-follow-action")?.dataset.state === "none", null, { timeout: 5000 });
        assert.deepEqual(await numbers(), ["followers:headphones:0", "following:radio:2"]);
        assert.deepEqual(calls.filter(call => !call.startsWith("GET")), ["POST /follows", `DELETE /follows/${them}`]);

        // ---- the counts open that member's Following tab.
        await centreTap(page, counts, "the counts line");
        await page.waitForURL(`**/friends.html?member=${them}#following`);
        await page.locator("#followingList .friends-row").first().waitFor({ timeout: 10000 });
        assert.equal(await page.locator("#tab-following").getAttribute("aria-selected"), "true");
        assert.deepEqual(await page.locator("#followingList .ds-row__name").allInnerTexts(), ["Ines Ruiz"]);
        assert.equal(await page.locator("#followingList .friends-following-stop").count(), 0, "no stop buttons on someone else's list");

        // ---- my own profile: counts only.
        await page.goto(`${base}/profile.html`, { waitUntil: "domcontentloaded" });
        const mine = page.locator(".profile-follow-counts");
        await mine.waitFor({ timeout: 20000 });
        assert.equal(await mine.getAttribute("aria-label"), italian ? "3 follower · 2 seguiti" : "3 followers · 2 following");
        assert.deepEqual((await mine.innerText()).trim().split(/\s+/), ["3", "2"], "numbers only beside the icons");
        assert.equal(await page.locator(".profile-follow-action").count(), 0, "nobody follows themselves");
        // Owner 12 Dec: "get five in one row": my buttons, friends and counts share one line from 360px up.
        const line = await page.evaluate(() => { const row = document.querySelector(".profile-actions"), counts = row.querySelector(".profile-follow-row"); const first = [...row.children].find(node => node.getClientRects().length && node !== counts); const a = first.getBoundingClientRect(), b = counts?.getBoundingClientRect(); return { inside: Boolean(counts), same: b ? Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 4 : false, right: b?.right || 0, vw: innerWidth }; });
        assert.ok(line.inside && line.right <= line.vw + 0.5 && (width < 360 || line.same), `my counts share the action row (${JSON.stringify(line)})`);
        await centreTap(page, mine, "my counts line");
        await page.waitForURL("**/friends.html#following");

        // ---- my Following tab: who I follow (stop with one tap), then who follows me.
        await page.locator("#followingList .friends-row").first().waitFor({ timeout: 10000 });
        assert.deepEqual(await page.locator("#followingList .ds-row__name").allInnerTexts(), ["Night Shift", "Dachshund Records"]);
        assert.equal((await page.locator("#followersTitle").innerText()).trim(), "3", "headphones and a number, no word");
        assert.equal(await page.locator("#followersTitle").getAttribute("aria-label"), italian ? "3 follower" : "3 followers");
        assert.match(await page.locator("#followersTitle svg use").getAttribute("href"), /#headphones$/);
        assert.match(await page.locator("#followingStatus svg use").getAttribute("href"), /#radio$/);
        assert.deepEqual(await page.locator("#followersList .ds-row__name").allInnerTexts(), ["Kemal Arslan", "Danny Cole", "Jo Park"]);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "the Following tab doesn't overflow sideways");
        await page.screenshot({ path: path.join(output, `following-tab-${lang}-${width}.png`), fullPage: true });
        const stop = page.locator("#followingList .friends-row").first().locator(".friends-following-stop");
        assert.equal((await stop.innerText()).trim(), "", "an icon, no words");
        assert.equal(await stop.getAttribute("aria-label"), italian ? "Smetti di seguire Night Shift" : "Stop following Night Shift");
        await centreTap(page, stop, "the sound bars on a row");
        await page.waitForFunction(() => document.querySelectorAll("#followingList .friends-row").length === 1, null, { timeout: 5000 });
        assert.deepEqual(await page.locator("#followingList .ds-row__name").allInnerTexts(), ["Dachshund Records"]);

        // ---- before the server knows /follows: nothing is drawn.
        state.serverDown = true;
        await page.goto(`${base}/profile.html?member=${them}`, { waitUntil: "domcontentloaded" });
        await page.locator(".profile-actions .profile-friend-action").waitFor({ timeout: 20000 });
        await page.waitForTimeout(800);
        assert.equal(await page.locator(".profile-follow-action, .profile-follow-counts").count(), 0, "no dead Follow button when the server has no answer");

        assert.deepEqual(errors, [], "no page errors");
        console.log(`PASS ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); console.error(`FAIL ${label}: ${error.message.split("\n")[0]}`); }
      finally { await context.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("follow: ok");
})();
