"use strict";
// Import from Facebook with a big download (owner 2026-12-04: "Make I begger and able to select up to 500 meg", "Some
// accounts are gonna be much bigger than 2.5 gb"). At 320/390/430 and 1280:
// - the file box takes any file and several at once (a phone's picker can drop ".zip"; Facebook splits big downloads);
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
const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="assets/facebook-import.css"><button id="open" onclick="openDanzStakFacebookImport(this)">Import</button><script src="assets/facebook-import.js"></script>`;

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  try {
    for (const width of [320, 390, 430, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block" });
      const uploads = [];
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.origin === baseUrl && url.pathname === "/") return route.fulfill({ status: 200, contentType: "text/html", body: page });
        if (url.origin === baseUrl && url.pathname === "/upload") { uploads.push(route.request().postDataBuffer()?.length || 0); return route.fulfill({ status: 200, body: "" }); }
        if (url.origin === baseUrl) { const file = path.join(root, url.pathname); if (file.startsWith(root) && fs.existsSync(file)) return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); return route.fulfill({ status: 404, body: "" }); }
        if (url.hostname === "api.danzstak.com") {
          if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST" } });
          if (url.pathname === "/stories") return route.fulfill(json({ uploadUrl: baseUrl + "/upload", mediaKey: "users/me/a.jpg" }));
          const body = JSON.parse(route.request().postData() || "{}");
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
      assert.equal(await input.getAttribute("accept"), null, "the picker shows every file");
      assert.equal(await input.evaluate(el => el.multiple), true, "several parts can be picked at once");
      // Owner 2026-12-08: "make the suggestion to have 500 meg or less". The tip sits right under the picker, on screen.
      const hint = tab.locator(".facebook-import-hint");
      assert.match(await hint.textContent(), /500 MB or less/, "the 500 MB tip is shown before a file is picked");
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
