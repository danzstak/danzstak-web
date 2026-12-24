"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = process.env.DANZSTAK_PROFILE_ORIGIN || "http://127.0.0.1:8035";
const output = path.resolve(process.env.DANZSTAK_VISUAL_OUTPUT || "docs/screenshots/pwa-v795-profile-interactions");
const widths = [320, 360, 375, 390, 414, 430, 768, 1024, 1366];
const ownerId = "11111111-1111-4111-8111-111111111111";
const postId = "33333333-3333-4333-8333-333333333333";
const commentId = "55555555-5555-4555-8555-555555555555";
fs.mkdirSync(output, { recursive: true });

const profile = {
  memberId: ownerId,
  name: "Eroticon",
  handle: "eroticon",
  bio: "Independent electronic punk from San Francisco.",
  location: "San Francisco, California",
  work: "Artist · Producer · Live act",
  website: "https://danzstak.com",
  picture: `${origin}/__test-profile-portrait.svg`,
  cover: `${origin}/assets/danzstak-share-fb-v2.jpg`,
  isOwner: true,
  cloudProfile: true,
  canPostToProfile: true,
  profilePostPermission: "owner"
};

const posts = [{
  postId,
  userId: ownerId,
  authorName: profile.name,
  authorPicture: profile.picture,
  content: "This profile post proves that familiar interactions are connected to DanzStak.",
  createdAt: "2026-11-10T18:30:00.000Z",
  audience: "public",
  isOwner: true,
  mediaType: "image",
  mediaUrl: `${origin}/assets/danzstak-share-fb-v2.jpg`,
  viewCount: 42
}, {
  // Someone else's post on this wall: no Edit or Delete for it (only Remove from my profile).
  postId: "44444444-4444-4444-8444-444444444444",
  userId: "22222222-2222-4222-8222-222222222222",
  profileOwnerMemberId: ownerId,
  canRemoveFromProfile: true,
  authorName: "Venue Booker",
  content: "See you at the show.",
  createdAt: "2026-11-09T18:30:00.000Z",
  audience: "public",
  isOwner: false
}];

// The API route records each write asynchronously, after the click has resolved: wait until it arrives instead of
// reading the list right after the click (that raced under load).
async function awaitWrite(page, writes, count, label) {
  for (let attempt = 0; attempt < 100 && writes.length < count; attempt += 1) await page.waitForTimeout(50);
  assert.ok(writes.length >= count, `${label} never reached the API`);
}

const engagement = {
  reactionCounts: { Like: 2, Fire: 1 },
  myReaction: "",
  comments: [
    {
      commentId,
      authorMemberId: "22222222-2222-4222-8222-222222222222",
      authorName: "Venue Booker",
      authorPicture: "",
      content: "This press photo looks strong.",
      createdAt: "2026-11-10T19:00:00.000Z",
      reactionCounts: { Like: 1 },
      reactionTotal: 1,
      canDelete: false
    },
    {
      commentId: "66666666-6666-4666-8666-666666666666",
      parentCommentId: commentId,
      replyToName: "Venue Booker",
      authorMemberId: ownerId,
      authorName: "Eroticon",
      authorPicture: profile.picture,
      content: "Thank you — the EPK is ready too.",
      createdAt: "2026-11-10T19:05:00.000Z",
      reactionCounts: {},
      reactionTotal: 0,
      canEdit: true,
      canDelete: true
    }
  ]
};

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 900 : 950 }, serviceWorkers: "block", reducedMotion: "reduce" });
      const page = await context.newPage();
      const errors = [];
      const reactionWrites = [];
      const commentWrites = [];
      const postWrites = [];
      const editWrites = [];
      const postEdits = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${origin}/__test-profile-portrait.svg`, route => route.fulfill({
        status: 200,
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><rect width="360" height="360" fill="#1769e0"/><circle cx="180" cy="150" r="80" fill="#f4c8a4"/><path d="M55 360c20-105 70-150 125-150s105 45 125 150" fill="#101722"/></svg>'
      }));
      await page.route("https://api.danzstak.com/**", async route => {
        const request = route.request();
        const url = new URL(request.url());
        const method = request.method();
        let body = {};
        let status = 200;
        if (url.pathname === "/auth/session") body = { authenticated: true, user: { sub: ownerId, email: "artist@danzstak.invalid" } };
        else if (url.pathname === "/profiles") body = { profile };
        else if (url.pathname === "/secure-posts" && method === "GET") body = { posts };
        else if (url.pathname === "/secure-posts" && method === "POST") { postWrites.push(request.postDataJSON()); body = { post: posts[0] }; }
        else if (url.pathname.startsWith("/secure-posts/") && ["PATCH", "DELETE"].includes(method)) { postEdits.push({ method, path: url.pathname, body: request.postDataJSON() }); body = { ok: true }; }
        else if (url.pathname === "/engagement") body = engagement;
        else if (url.pathname === "/reactions" && method === "POST") { reactionWrites.push(request.postDataJSON()); body = { ok: true }; }
        else if (url.pathname === "/comments" && method === "POST") {
          const submitted = request.postDataJSON();
          commentWrites.push(submitted);
          body = { comment: { ...engagement.comments[0], commentId: crypto.randomUUID(), content: submitted.content, parentCommentId: submitted.parentCommentId || "" } };
        }
        else if (url.pathname.startsWith("/comments/") && method === "PATCH") { editWrites.push({ path: url.pathname, postId: url.searchParams.get("postId"), body: request.postDataJSON() }); body = { comment: { content: request.postDataJSON().content, editedAt: new Date().toISOString() } }; }
        else if (url.pathname === "/groups") body = { groups: [] };
        else if (url.pathname === "/groups/membership") body = { groupIds: [] };
        else if (url.pathname === "/marketplace/shop") { status = 404; body = { error: "No shop" }; }
        else if (url.pathname === "/profile-video") { status = 404; body = {}; }
        else body = {};
        await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
      });

      await page.goto(`${origin}/profile.html#posts`, { waitUntil: "domcontentloaded" });
      const card = page.locator(`.profile-post-card[data-post-id="${postId}"]`);
      await card.locator(".profile-post-engagement").waitFor();
      await card.locator(".profile-comment-reply").waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      const geometry = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector)?.getBoundingClientRect();
        const tabs = rect(".profile-tabs");
        const composer = rect(".profile-wall-composer");
        const createAvatar = rect(".profile-create-avatar");
        const createInput = rect(".profile-create-opener");
        const shortcuts = rect(".profile-create-shortcuts");
        const actions = rect(".profile-post-actions");
        const rootAvatar = rect(".profile-comment-avatar-standard");
        const replyAvatar = rect(".profile-comment-avatar-reply");
        const root = rect(".profile-comment:not(.profile-comment-reply)");
        const reply = rect(".profile-comment-reply");
        const bubbleStyle = getComputedStyle(document.querySelector(".profile-comment-bubble"));
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          tabs: tabs && { height: tabs.height, labels: [...document.querySelectorAll(".profile-tabs button")].map(button => button.textContent.trim()) },
          composerEdges: composer && [composer.left, composer.right],
          composerMargins: composer && [getComputedStyle(document.querySelector(".profile-wall-composer")).marginTop, getComputedStyle(document.querySelector(".profile-wall-composer")).marginBottom],
          createAvatar: createAvatar && [createAvatar.width, createAvatar.height],
          createInput: createInput && [createInput.height, getComputedStyle(document.querySelector(".profile-create-opener")).borderRadius],
          shortcutsHeight: shortcuts?.height,
          shortcutLabels: [...document.querySelectorAll(".profile-create-shortcut")].map(item => item.getAttribute("aria-label") || ""),
          actionsHeight: actions?.height,
          actionTargets: [...document.querySelectorAll(".profile-post-actions button")].map(button => button.getBoundingClientRect().height),
          rootAvatar: rootAvatar && [rootAvatar.width, rootAvatar.height],
          replyAvatar: replyAvatar && [replyAvatar.width, replyAvatar.height],
          replyIndent: root && reply ? reply.left - root.left : null,
          bubbleRadius: bubbleStyle.borderRadius,
          bubblePadding: bubbleStyle.padding,
          // Owner 6 Dec: "Make the space tighter between comments and replies scoot the dates up a bit".
          dateGap: (() => { const c = document.querySelector(".profile-comment:not(.profile-comment-reply)"), b = c?.querySelector(".profile-comment-bubble")?.getBoundingClientRect(), d = c?.querySelector(".profile-comment-actions time, .profile-comment-actions .profile-comment-time, .profile-comment-actions span")?.getBoundingClientRect(); return b && d ? d.top - b.bottom : null; })(),
          rows: [...document.querySelectorAll(".profile-comment")].map(c => { const b = c.querySelector(".profile-comment-bubble").getBoundingClientRect(), a = c.querySelector(".profile-comment-actions"), t = a.querySelector("time").getBoundingClientRect(); return { dateGap: Math.round(t.top - b.bottom), row: Math.round(a.getBoundingClientRect().height), kids: [...a.children].map(x => `${x.tagName}.${x.className}:${Math.round(x.getBoundingClientRect().top)}/${Math.round(x.getBoundingClientRect().height)}`).join(" "), small: [...a.querySelectorAll("button")].filter(x => { const r = x.getBoundingClientRect(); return r.height > 30 && (r.height < 38 || r.width < 38); }).length }; }),
          nextGap: (() => { const c = document.querySelector(".profile-comment:not(.profile-comment-reply)"), a = c?.querySelector(".profile-comment-actions"), r = document.querySelector(".profile-comment-reply .profile-comment-bubble"); if (!a || !r) return null; const d = a.querySelector("time, span")?.getBoundingClientRect() || a.getBoundingClientRect(); return r.getBoundingClientRect().top - d.bottom; })()
        };
      });

      // Owner 2026-12-08 ("posts that I can not edit or delete"): your own post has Edit and Delete, 44px; someone
      // else's post on your wall has neither.
      // Owner 24 Dec ("Facebook is tight and danzstak has a garbage can taking up space"): they sit in the ⋯ menu at the
      // post's top right, not in a row of their own under the post.
      assert.equal(await card.locator(":scope > .profile-post-tools").count(), 0, `${width}px the pencil and bin still take a row under the post`);
      const moreBox = await card.locator(".profile-post-header .profile-post-more").boundingBox();
      assert.ok(moreBox && moreBox.width >= 44 && moreBox.height >= 44, `${width}px the ⋯ button is missing or under 44px: ${JSON.stringify(moreBox)}`);
      assert.equal(await card.locator(".profile-post-header .profile-post-tools").isHidden(), true, `${width}px the post menu starts closed`);
      await card.locator(".profile-post-more").click();
      for (const name of ["profile-post-edit", "profile-post-delete"]) {
        const box = await card.locator(`.${name}`).boundingBox();
        assert.ok(box && box.width >= 44 && box.height >= 44, `${width}px ${name} missing or under 44px: ${JSON.stringify(box)}`);
        assert.ok((await card.locator(`.${name}`).innerText()).trim().length > 0, `${width}px ${name} has its word in the menu`);
      }
      await card.locator(".profile-post-more").click();
      assert.equal(await card.locator(".profile-post-header .profile-post-tools").isHidden(), true, `${width}px a second tap on ⋯ closes the menu`);
      assert.equal(await page.locator('.profile-post-card[data-post-id="44444444-4444-4444-8444-444444444444"] :is(.profile-post-edit, .profile-post-delete)').count(), 0, `${width}px someone else's post got Edit or Delete`);
      assert.equal(errors.length, 0, `${width}px Profile errors: ${errors.join(" | ")}`);
      assert.equal(geometry.overflow, false, `${width}px Profile interactions overflow horizontally`);
      assert.equal(Math.round(geometry.tabs.height), 60, `${width}px profile tabs are not the kit pill row (44px pills, 8px above and below)`);
      assert.deepEqual(geometry.tabs.labels, ["Posts", "About", "Friends", "Photos", "Videos", "More"]);
      // Fix-it 18 (owner 2026-11-17, assets/profile-polish.css): on a phone the composer is part of one continuous wall,
      // edge to edge with no gaps; wider screens keep the 8px rhythm.
      if (width <= 560) {
        assert.deepEqual(geometry.composerMargins, ["0px", "0px"], `${width}px profile composer must sit flush in the wall`);
        assert.ok(Math.abs(geometry.composerEdges[0]) <= 1 && Math.abs(geometry.composerEdges[1] - width) <= 1, `${width}px profile composer is not edge to edge: ${JSON.stringify(geometry.composerEdges)}`);
      } else assert.deepEqual(geometry.composerMargins, ["8px", "8px"]);
      assert.deepEqual(geometry.createAvatar.map(Math.round), [36, 36]);
      assert.equal(Math.round(geometry.createInput[0]), 44, `${width}px composer opener is not the 44px button-system target`); // 16-C (owner 2026-11-17)
      assert.equal(geometry.createInput[1], "20px");
      assert.equal(Math.round(geometry.shortcutsHeight), 44); // owner 12 Dec: beside the field, icon + word, as in Mix
      assert.deepEqual(geometry.shortcutLabels, ["Add a photo or video", "Add an event"]); // icon buttons (owner 2026-11-16) keep accessible names
      assert.equal(await page.locator(".profile-post-counters").count(), 0, `${width}px the "0 comments" line is back under the post`);
      assert.equal(Math.round(geometry.actionsHeight), 44);
      assert.ok(geometry.actionTargets.every(height => Math.round(height) === 44), `${width}px post action targets are not 44px`);
      assert.deepEqual(geometry.rootAvatar.map(Math.round), [32, 32]);
      assert.deepEqual(geometry.replyAvatar.map(Math.round), [24, 24]);
      assert.ok(Math.abs(geometry.replyIndent - 40) <= 1, `${width}px nested reply indent is ${geometry.replyIndent}px`);
      for (const row of geometry.rows) {
        assert.ok(row.dateGap <= 6, `${width}px the date sits ${row.dateGap}px under its comment (owner 6 Dec: "scoot the dates up")`);
        assert.ok(row.row <= 28, `${width}px a comment's date row is ${row.row}px tall ${row.kids} (the icons keep their tap area without growing the row)`);
        assert.equal(row.small, 0, `${width}px a Reply, Edit or Delete icon lost its tap area`);
      }
      assert.ok(geometry.nextGap <= 10, `${width}px ${geometry.nextGap}px between a comment's date and the reply under it (owner 6 Dec: "Make the space tighter")`);
      assert.equal(geometry.bubbleRadius, "18px");
      assert.ok(["9px 12px", "12px"].includes(geometry.bubblePadding), `${width}px comment bubble padding is ${geometry.bubblePadding}`);

      if (width === 390) {
        await page.screenshot({ path: path.join(output, "profile-comments-390.png"), fullPage: true });
        const reactionCount = reactionWrites.length;
        await card.locator(".profile-post-like").click();
        await awaitWrite(page, reactionWrites, reactionCount + 1, `${width}px Like`);
        assert.deepEqual(reactionWrites.at(-1), { postId, reaction: "Like" });
        // Edit your own reply (owner 2026-12-02: "needs to be an edit button on replies and comments"): the pencil shows
        // on your own words only, a centre tap opens them in place, Save sends PATCH and the reply reads "Edited".
        await page.waitForLoadState("networkidle").catch(() => {}); // the Like above reloads the comments
        await page.waitForTimeout(300);
        assert.equal(await card.locator(".profile-comment .comment-edit-button").count(), 1, `${width}px the pencil on your own reply only`);
        const pencil = card.locator(".profile-comment-reply .comment-edit-button");
        await pencil.scrollIntoViewIfNeeded();
        const pencilBox = await pencil.boundingBox();
        assert.ok(pencilBox.width >= 44 && pencilBox.height >= 44, `${width}px edit button is 44px`);
        await page.mouse.click(pencilBox.x + pencilBox.width / 2, pencilBox.y + pencilBox.height / 2);
        const editor = card.locator(".comment-edit-input");
        assert.equal(await editor.inputValue(), "Thank you — the EPK is ready too.");
        await editor.fill("Thank you — the EPK and the rider are ready.");
        await card.locator(".comment-edit-save").click();
        await awaitWrite(page, editWrites, 1, `${width}px edit`);
        assert.deepEqual(editWrites[0], { path: "/comments/66666666-6666-4666-8666-666666666666", postId, body: { content: "Thank you — the EPK and the rider are ready." } });
        await page.waitForFunction(() => document.querySelector(".profile-comment-reply .profile-comment-bubble p")?.textContent === "Thank you — the EPK and the rider are ready.");
        assert.equal(await card.locator(".profile-comment-reply .comment-edited").count(), 1, `${width}px marked Edited`);
        assert.equal(await card.locator(".comment-edit-form").count(), 0, `${width}px the editor closes`);
        await card.locator(".profile-post-comment").click();
        const input = card.locator(".profile-comment-input");
        await input.fill("A new top-level comment");
        const commentCount = commentWrites.length;
        await card.locator(".profile-comment-send").click();
        await awaitWrite(page, commentWrites, commentCount + 1, `${width}px comment`);
        assert.deepEqual(commentWrites.at(-1), { postId, content: "A new top-level comment" });
        await card.locator(".profile-comment:not(.profile-comment-reply)").getByRole("button", { name: "Reply" }).click();
        await input.fill("A nested reply");
        await card.locator(".profile-comment-send").click();
        await awaitWrite(page, commentWrites, commentCount + 2, `${width}px reply`);
        assert.deepEqual(commentWrites.at(-1), { postId, content: "A nested reply", parentCommentId: commentId });
        await card.locator(".profile-post-share").click();
        await page.locator(".ds-sheet.is-open .post-share").waitFor();
        await page.locator(".ds-sheet.is-open .ds-sheet__close, .ds-sheet.is-open [data-sheet-close]").first().click();
        await page.locator(".profile-create-opener").click();
        await page.locator(".profile-create-form textarea").fill("A working profile post");
        await page.locator(".profile-wall-certify input").check();
        const postCount = postWrites.length;
        await page.locator('.profile-create-form button[type="submit"]').click();
        await awaitWrite(page, postWrites, postCount + 1, `${width}px profile post`);
        assert.equal(postWrites.at(-1).content, "A working profile post");
        assert.equal(postWrites.at(-1).originalContentCertified, true);
        assert.equal(postWrites.at(-1).audience, "public");
        // Edit and Delete your own post (centre taps).
        const tap = async locator => { await locator.evaluate(el => el.scrollIntoView({ block: "center" })); await page.waitForTimeout(100); const b = await locator.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
        await page.waitForLoadState("networkidle").catch(() => {}); // the new post above reloads the list
        await page.waitForTimeout(400);
        await tap(card.locator(".profile-post-more"));
        await tap(card.locator(".profile-post-edit"));
        const postEditor = card.locator(".profile-post-editor textarea");
        assert.equal(await postEditor.inputValue(), posts[0].content, `${width}px the editor starts with the post's words`);
        await postEditor.fill("Edited on my profile.");
        await tap(card.locator(".profile-post-editor .primary"));
        await awaitWrite(page, postEdits, 1, `${width}px post edit`);
        assert.deepEqual(postEdits[0], { method: "PATCH", path: `/secure-posts/${postId}`, body: { content: "Edited on my profile.", location: "" } });
        await page.waitForFunction(id => document.querySelector(`.profile-post-card[data-post-id="${id}"] .profile-post-content`)?.textContent === "Edited on my profile.", postId);
        assert.equal(await card.locator(".profile-post-editor").isHidden(), true, `${width}px the post editor closes`);
        await tap(card.locator(".profile-post-more"));
        await tap(card.locator(".profile-post-delete"));
        const everywhere = page.getByRole("button", { name: "Delete everywhere" });
        await everywhere.waitFor();
        await tap(everywhere);
        await awaitWrite(page, postEdits, 2, `${width}px post delete`);
        assert.deepEqual(postEdits[1], { method: "DELETE", path: `/secure-posts/${postId}`, body: { mode: "delete_everywhere" } });
        await card.waitFor({ state: "detached" });
        await page.locator('[data-profile-tab="Photos"]').click();
        // Owner 2026-11-22 ("not a lot of loose images… a few albums"): the tab opens on album covers; "All photos" holds
        // every photo.
        await page.locator(".profile-albums .profile-album-tile", { hasText: "All photos" }).click();
        // Photos is a media-only 3-column grid of square tiles (plan 5a2, owner 2026-11-18), not post cards.
        const photoTile = page.locator(".profile-photo-grid .profile-photo-tile").first();
        await photoTile.locator("img").waitFor();
        const tileBox = await photoTile.boundingBox();
        assert.ok(tileBox && Math.abs(tileBox.width - tileBox.height) <= 1 && Math.abs(tileBox.width - width / 3) <= 4, `${width}px Photos tile is not a square third of the screen: ${JSON.stringify(tileBox)}`);
        // Owner 2026-11-16: Featured, Memories and Media are gone; Friends is a top tab; More only appears for a Shop.
        assert.equal(await page.locator('[data-profile-tab="More"]').isHidden(), true);
        await page.locator('[data-profile-tab="Friends"]').click();
      }

      await page.screenshot({ path: path.join(output, `profile-interactions-${width}.png`), fullPage: width >= 700 });
      await context.close();
    }
    console.log(`Profile interaction checks passed at ${widths.join(", ")}px.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
