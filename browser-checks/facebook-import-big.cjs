"use strict";
// Import from Facebook with a big download (owner 2026-12-04: "Make I begger and able to select up to 500 meg", "Some
// accounts are gonna be much bigger than 2.5 gb"). At 320/390/430 and 1280:
// - the file box asks for files, not the camera, takes a zip whose name lost ".zip", and several at once;
// - many shared posts are answered with one tap, and the button says why it is grey (owner 2026-12-23: 67 shared posts left
//   Import selected grey with no reason); one video over 100 MB is left out and the rest still imports;
// - a download in two parts (the posts in one, the photo in the other) is read by each zip's table of contents: no part
//   is read whole (File.arrayBuffer is never called), the post is found with its photo, Preview shows it;
// - importing the post uploads the photo's own bytes, read from the zip only then;
// - parts with only photos say so, and that the posts are usually in the smallest .zip.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const fflate = require("../assets/vendor/fflate-0.8.3.js");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const jpeg = fs.readFileSync(path.join(root, "assets/danzstak-how-it-works-card.jpg"));
const enc = value => new TextEncoder().encode(JSON.stringify(value));
const postsPart = Buffer.from(fflate.zipSync({
  "your_facebook_activity/posts/your_posts__check_ins__photos_and_videos_1.json": enc([{ timestamp: 1700000000, data: [{ post: "Live at the Kilowatt" }], attachments: [{ data: [{ media: { uri: "your_facebook_activity/posts/media/a/kilowatt.jpg" } }] }] }]),
  "your_facebook_activity/messages/inbox/x/message_1.json": enc({ messages: [{ content: "private" }] })
}));
const mediaPart = Buffer.from(fflate.zipSync({ "your_facebook_activity/posts/media/a/kilowatt.jpg": [new Uint8Array(jpeg), { level: 0 }] }));
const photosOnly = Buffer.from(fflate.zipSync({ "your_facebook_activity/posts/media/b/one.jpg": new Uint8Array(jpeg) }));
const shared = Array.from({ length: 30 }, (_, i) => ({ timestamp: 1700000100 + i, data: [{ post: `Shared ${i}` }], attachments: [{ data: [{ external_context: { url: `https://example.com/${i}`, name: "Example" } }] }] }));
const sharedPart = Buffer.from(fflate.zipSync({ "posts/your_posts_1.json": enc([{ timestamp: 1700000000, data: [{ post: "Check out @[1000:2048:Danny] he on TV." }] }, { timestamp: 1700000050, data: [{ post: "My own words" }] }, ...shared]) }));
const onePart = Buffer.from(fflate.zipSync({ "posts/your_posts_2.json": enc([{ timestamp: 1600000000, data: [{ post: "Just words" }] }]) }));
const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="assets/facebook-import.css"><button id="open" onclick="openDanzStakFacebookImport(this)">Import</button><script src="assets/facebook-import.js"></script>`;

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const width of [320, 390, 430, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block" });
      const uploads = [], posted = [];
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.origin === baseUrl && url.pathname === "/") return route.fulfill({ status: 200, contentType: "text/html", body: page });
        if (url.origin === baseUrl && url.pathname === "/upload") { uploads.push(route.request().postDataBuffer()?.length || 0); return route.fulfill({ status: 200, body: "" }); }
        if (url.origin === baseUrl) { const file = path.join(root, url.pathname); if (file.startsWith(root) && fs.existsSync(file)) return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); return route.fulfill({ status: 404, body: "" }); }
        if (url.hostname === "api.danzstak.com") {
          if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST" } });
          if (url.pathname === "/stories") return route.fulfill(json({ uploadUrl: baseUrl + "/upload", mediaKey: "users/me/a.jpg" }));
          const body = JSON.parse(route.request().postData() || "{}");
          if (url.pathname === "/secure-posts" && !body.importCheckOnly) posted.push(body);
          if (url.pathname === "/secure-posts") return route.fulfill(json(body.importCheckOnly ? { exists: false } : { postId: "p1" }));
          return route.fulfill(json({}));
        }
        return route.abort();
      });
      await context.addInitScript(() => { window.__wholeReads = 0; const original = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = function () { if (this instanceof File) window.__wholeReads++; return original.call(this); }; });
      const tab = await context.newPage();
      const errors = []; tab.on("pageerror", error => errors.push(error.message));
      await tab.goto(baseUrl + "/");
      await tab.click("#open");
      const input = tab.locator(".facebook-import-dialog input[type=file]");
      // Owner 2026-12-23: "It gives the wrong file type choice" (Android offered the camera and the sound recorder). Naming file
      // types, with none of them a picture, video or sound, opens the phone's files. octet-stream keeps a zip that lost ".zip".
      const accept = (await input.getAttribute("accept") || "").split(",");
      for (const type of [".zip", ".json", "application/zip", "application/json", "application/octet-stream"]) assert.ok(accept.includes(type), `the picker takes ${type}`);
      assert.ok(!accept.some(type => /^(image|video|audio)\/|\*/.test(type)), "nothing that offers the camera or the recorder");
      assert.equal(await input.evaluate(el => el.multiple), true, "several parts can be picked at once");
      // Owner 2026-12-23: "file must be smaller than 2gb". The tip sits right under the picker, on screen, and in the instructions.
      const hint = tab.locator(".facebook-import-hint");
      assert.match(await hint.textContent(), /smaller than 2 GB/, "the 2 GB tip is shown before a file is picked");
      const tip = await hint.boundingBox(); assert.ok(tip && tip.x >= 0 && tip.x + tip.width <= width + 0.5, `the tip fits the screen at ${width}px`);
      // Two parts, the second without ".zip" in its name.
      await input.setInputFiles([{ name: "facebook-part-1.zip", mimeType: "application/zip", buffer: postsPart }, { name: "facebook-part-2", mimeType: "application/octet-stream", buffer: mediaPart }]);
      await tab.waitForFunction(() => /Found 1 /.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 15000 });
      assert.equal(await tab.evaluate(() => window.__wholeReads), 0, "no part is read whole");
      const row = tab.locator(".facebook-import-item").first();
      await row.locator("summary").click();
      assert.match(await row.textContent(), /kilowatt\.jpg/, "the post found its photo in the other part");
      await row.locator("button", { hasText: "Preview media" }).click();
      await tab.waitForFunction(() => { const img = document.querySelector(".facebook-import-item img"); return img && img.complete && img.naturalWidth > 0; }, null, { timeout: 10000 });
      await row.locator("input[type=checkbox]").first().check();
      await tab.locator("[data-cert]").check();
      await tab.locator("[data-import]").click();
      await tab.waitForFunction(() => /Finished\. 1 posts imported/.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 15000 });
      assert.deepEqual(uploads, [jpeg.length], "the photo's own bytes were uploaded");
      const box = await tab.locator(".facebook-import-dialog").boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1, "the dialog fits the screen");
      await tab.screenshot({ path: path.join(root, `docs/screenshots/facebook-import-big-${width}.png`) });
      // Many shared posts: grey with a reason, one tap includes them all, and a tagged friend reads as a name.
      posted.length = 0;
      await input.setInputFiles([{ name: "facebook-shared.zip", mimeType: "application/zip", buffer: sharedPart }]);
      await tab.waitForFunction(() => /Found 32 /.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 15000 });
      const go = tab.locator("[data-import]"), why = tab.locator(".facebook-import-why"), bulk = tab.locator("[data-all-shared]");
      assert.match(await tab.locator(".facebook-import-items").textContent(), /Check out Danny he on TV/, "a tag reads as the friend's name");
      await tab.locator("[data-all]").click(); await tab.locator("[data-cert]").check();
      assert.equal(await go.isDisabled(), true); assert.match(await why.textContent(), /shared from somewhere else/, "the grey button says why");
      await why.scrollIntoViewIfNeeded();
      const target = await tab.locator("[data-bulk-shared] label").boundingBox();
      assert.ok(target.height >= 44 && target.x >= 0 && target.x + target.width <= width + 0.5, "one big tap target, on screen");
      await tab.screenshot({ path: path.join(root, `docs/screenshots/facebook-import-shared-${width}.png`) });
      await tab.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
      assert.equal(await bulk.isChecked(), true); assert.equal(await go.isDisabled(), false, "one tap unlocks Import"); assert.equal(await why.isVisible(), false);
      await tab.locator("[data-drop-shared]").click();
      assert.match(await tab.locator("[data-count]").textContent(), /^2 posts selected$/, "leaving them out keeps the member's own posts");
      await tab.locator("[data-all]").click(); if (!(await bulk.isChecked())) await bulk.check();
      await go.click();
      await tab.waitForFunction(() => /Finished\. 32 posts imported/.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 20000 });
      assert.equal(posted.length, 32); assert.ok(posted.every(body => body.audience === "private" && body.originalContentCertified === true));
      assert.equal(posted.filter(body => /Shared source: https:\/\/example\.com\//.test(body.content)).length, 30, "every shared post keeps its source link");
      // A video over the 100 MB upload limit is left out; the post after it still imports. A file of 2 GB or more is refused.
      await tab.evaluate(() => { const core = window.DanzStakFacebookImport, normalize = core.normalize; core.normalize = entries => { const out = normalize(entries); for (const file of out.media) file.bytes = { file: file.bytes.file, entry: { ...file.bytes.entry, originalSize: 101 * 1024 * 1024 } }; return out; }; });
      const uploadsBefore = uploads.length;
      await input.setInputFiles([{ name: "a.zip", mimeType: "application/zip", buffer: postsPart }, { name: "b.zip", mimeType: "application/zip", buffer: mediaPart }, { name: "c.zip", mimeType: "application/zip", buffer: onePart }]);
      await tab.waitForFunction(() => /Found 2 /.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 15000 });
      await tab.locator("[data-all]").click(); await tab.locator("[data-cert]").check(); await go.click();
      await tab.waitForFunction(() => /Finished\. 1 posts imported.* 1 left out/.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 15000 });
      assert.equal(uploads.length, uploadsBefore, "the oversize video is never uploaded");
      await tab.evaluate(() => { const real = Object.getOwnPropertyDescriptor(Blob.prototype, "size"); window.__size = real; Object.defineProperty(File.prototype, "size", { configurable: true, get() { return 2 * 1024 ** 3; } }); });
      await input.setInputFiles([{ name: "huge.zip", mimeType: "application/zip", buffer: photosOnly }]);
      await tab.waitForFunction(() => /must be smaller than 2 GB/.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 5000 });
      await tab.evaluate(() => { delete File.prototype.size; });
      // Two parts with only photos.
      await input.setInputFiles([{ name: "a.zip", mimeType: "application/zip", buffer: photosOnly }, { name: "b.zip", mimeType: "application/zip", buffer: photosOnly }]);
      await tab.waitForFunction(() => /no posts/.test(document.querySelector(".facebook-import-status")?.textContent || ""), null, { timeout: 15000 });
      assert.match(await tab.locator(".facebook-import-status").textContent(), /smallest one/);
      assert.deepEqual(errors, []);
      console.log(`ok ${width}px`);
      await context.close();
    }
    console.log("facebook-import-big: all checks passed");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
