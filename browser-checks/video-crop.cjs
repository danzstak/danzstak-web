"use strict";
// Video framing (owner 2026-12-02, a Google Photos collage video with black above and below the picture: "should be
// cropped … danzstak needs to make these edits to maintain the look", "This from Google it needs to be sized").
// - post-poster.js barsOf finds the picture's box in a tall test video with black bars (the picture band, within 2 %);
// - a video with a picture to every edge gets "none";
// - a post video whose post carries the box shows only the picture: its frame takes the picture's shape and the bars
//   fall outside it, at 320/360/390/430px.
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const page_ = `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0">
<div id="feed"><article class="post"><div class="danzstak-media-shell" style="aspect-ratio:var(--fit-ar,1);width:100%;overflow:hidden;background:#000">
<video class="post-media" muted playsinline preload="metadata" style="width:100%;height:100%;display:block"></video></div></article></div>
<script src="/assets/photo-trim.js"></script><script src="/assets/video-crop.js"></script><script src="/assets/media-fit.js"></script><script src="/assets/post-poster.js"></script>`;

// Two short VP9 test videos made once with ffmpeg (browser-checks/fixtures): 360×640 with a 200px picture band at 220px and
// black above and below, and the same size with a picture everywhere. A file plays the same in every browser (a recording
// made in the page did not: Edge's had no seek points).
const fixture = name => fs.readFileSync(path.join(__dirname, "fixtures", name));

(async () => {
  const browser = await launch(), failures = [];
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname);
    if (p === "/check.html") return route.fulfill({ status: 200, contentType: "text/html", body: page_ });
    if (p === "/users/abcdef0123456789abcdef01/clip.webm") return route.fulfill({ status: 200, contentType: "video/webm", headers: { "access-control-allow-origin": "*" }, body: fixture("bars-360x640.webm") });
    if (p === "/fixtures/full.webm") return route.fulfill({ status: 200, contentType: "video/webm", headers: { "access-control-allow-origin": "*" }, body: fixture("full-360x640.webm") });
    const file = path.join(process.cwd(), p);
    if (!file.startsWith(process.cwd()) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: p.endsWith(".js") ? "text/javascript" : "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://api.danzstak.com/**", route => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: "{}" }));
  try {
    await page.goto(`${base}/check.html`);
    const found = await page.evaluate(async () => ({ banded: await window.danzstakPostPoster.barsOf("/users/abcdef0123456789abcdef01/clip.webm"), full: await window.danzstakPostPoster.barsOf("/fixtures/full.webm") }));
    const box = found.banded.split(",").map(Number);
    assert.equal(box.length, 4, `the bars are found (${found.banded})`);
    assert.ok(Math.abs(box[0]) < 0.02 && Math.abs(box[1] - 220 / 640) < 0.02 && Math.abs(box[2] - 1) < 0.02 && Math.abs(box[3] - 200 / 640) < 0.02, `the picture's box (${found.banded})`);
    assert.equal(found.full, "none", "a picture to every edge is left whole");
    console.log(`ok bars found: ${found.banded}`);
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${base}/check.html`);
      const seen = await page.evaluate(async crop => {
        window.danzstakVideoCrop.learn([{ mediaType: "video", mediaKey: "users/abcdef0123456789abcdef01/clip.webm", mediaCrop: crop }]);
        const video = document.querySelector("video");
        video.src = "/users/abcdef0123456789abcdef01/clip.webm";
        await new Promise(r => video.readyState >= 1 ? r() : video.addEventListener("loadedmetadata", r, { once: true }));
        await new Promise(r => setTimeout(r, 100));
        const frame = video.parentElement.getBoundingClientRect();
        return { ratio: frame.width / frame.height, fit: getComputedStyle(video).objectFit, position: getComputedStyle(video).objectPosition, crop: video.dataset.crop };
      }, found.banded);
      assert.ok(Math.abs(seen.ratio - 360 / 200) < 0.08 && seen.fit === "cover" && seen.crop, `${width}px: the frame takes the picture's shape (${JSON.stringify(seen)})`);
      console.log(`ok ${width}px framed ${seen.ratio.toFixed(3)} ${seen.position}`);
    }
    assert.deepEqual(errors, [], "no page errors");
  } catch (error) { failures.push(error.message); }
  await browser.close();
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("video-crop: all checks passed");
})();
