"use strict";
// Owner 2026-11-30: his shared video post showed the general DanzStak card on Facebook ("thats not the post"). A video
// had no picture to show. Checks, in Mix at 360/390px, with a real (recorded) video:
// - your own video post without a poster: the page takes one frame from the video, uploads it as a JPEG that is not
//   black, and saves it on the post (PATCH /secure-posts/<id> {posterKey}) without showing or asking anything;
// - someone else's video, and your own video that already has a poster, are left alone;
// - when the server refuses (an older server), the uploaded picture is given back (discard) and nothing breaks.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", CDN = "https://dk7kawr758jtd.cloudfront.net";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const me = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222";
const MINE = "d8c2ccd4-c069-4619-ab10-1e149fe051a4", THEIRS = "523da8a3-6a25-44e4-9891-6b799eb3b48e", DONE = "7a1f0c52-9d3e-4b7a-8a55-0c1d2e3f4a5b";
const KEY = "users/0123456789abcdef01234567/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg";
const at = minutes => new Date(Date.now() - minutes * 6e4).toISOString();
const posts = [
  { postId: MINE, userId: me, authorName: "Eroticon", content: "The cartoon", createdAt: at(60), audience: "public", isOwner: true, mediaType: "video", mediaUrl: `${CDN}/mine.webm`, posterUrl: "" },
  { postId: THEIRS, userId: other, authorName: "Bo", content: "Their clip", createdAt: at(90), audience: "public", isOwner: false, mediaType: "video", mediaUrl: `${CDN}/theirs.webm`, posterUrl: "" },
  { postId: DONE, userId: me, authorName: "Eroticon", content: "Has one", createdAt: at(120), audience: "public", isOwner: true, mediaType: "video", mediaUrl: `${CDN}/done.webm`, posterUrl: `${CDN}/done.jpg` }
];
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

(async () => {
  const browser = await launch();
  const failures = [];
  try {
    // A real, short video: an orange canvas recorded in the browser itself (no file in the repo).
    const maker = await browser.newPage();
    const clip = Buffer.from(await maker.evaluate(async () => {
      const canvas = document.createElement("canvas"); canvas.width = 320; canvas.height = 568;
      const context = canvas.getContext("2d");
      const paint = () => { context.fillStyle = "#ff5a1f"; context.fillRect(0, 0, 320, 568); context.fillStyle = "#0b0b0c"; context.fillRect(0, 0, 320, 4 + Math.random() * 4); };
      paint();
      const timer = setInterval(paint, 40);
      const recorder = new MediaRecorder(canvas.captureStream(25), { mimeType: "video/webm" }), parts = [];
      recorder.ondataavailable = event => parts.push(event.data);
      const stopped = new Promise(resolve => { recorder.onstop = resolve; });
      recorder.start(); await new Promise(resolve => setTimeout(resolve, 1200)); recorder.stop(); await stopped; clearInterval(timer);
      const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
      let text = ""; for (const byte of bytes) text += String.fromCharCode(byte);
      return btoa(text);
    }), "base64");
    await maker.close();
    assert.ok(clip.length > 1000, "the test video was recorded");

    for (const [width, height, serverSays] of [[360, 800, "updated"], [390, 844, "old-server"]]) {
      const name = `${width}px ${serverSays}`;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: "en-US", serviceWorkers: "block" });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const seen = { tickets: 0, puts: [], patches: [], discards: [], videos: [] };
      await page.route(`${base}/**`, route => {
        const url = new URL(route.request().url());
        const file = path.join(process.cwd(), decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
        if (!file.startsWith(process.cwd()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      await page.route(`${CDN}/**`, route => {
        const url = new URL(route.request().url());
        if (url.pathname === "/upload") { seen.puts.push(route.request().postDataBuffer()); return route.fulfill({ status: 200, headers: { "access-control-allow-origin": base }, body: "" }); }
        if (url.pathname.endsWith(".webm")) { seen.videos.push(url.pathname); return route.fulfill({ status: 200, contentType: "video/webm", headers: { "access-control-allow-origin": base, "accept-ranges": "none" }, body: clip }); }
        return route.fulfill({ status: 404, body: "" });
      });
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), p = new URL(request.url()).pathname;
        const reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
        if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me, email: "me@danzstak.invalid" } });
        if (p === "/profiles" || p === "/profile") return reply({ profile: { memberId: me, name: "Eroticon", username: "eroticon", handle: "eroticon", isOwner: true, cloudProfile: true } });
        if (p === "/secure-posts" && request.method() === "GET") return reply({ posts });
        if (p.startsWith("/secure-posts/") && request.method() === "PATCH") {
          seen.patches.push({ id: p.split("/").pop(), body: request.postDataJSON() });
          return serverSays === "updated" ? reply({ updated: true }) : reply({ error: "No supported post changes were provided." }, 400);
        }
        if (p === "/stories" && request.method() === "POST") {
          const body = request.postDataJSON();
          if (body.action === "discard") { seen.discards.push(body.mediaKey); return reply({}); }
          if (body.contentType === "image/jpeg" && body.purpose === "post") { seen.tickets++; return reply({ uploadUrl: `${CDN}/upload`, mediaKey: KEY, mediaType: "image" }); }
          return reply({});
        }
        if (p === "/stories") return reply({ stories: [], reels: [], dailyTakeCount: 0 });
        if (p === "/engagement") return reply({ reactionCounts: {}, comments: [] });
        if (p === "/settings/posts") return reply({ hiddenPostIds: [] });
        return reply({});
      });
      try {
        await page.goto(`${base}/feed.html?view=feed`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector(`#post-${MINE}`, { timeout: 20000 });
        const deadline = Date.now() + 25000;
        while (!["posterKey", "mediaCrop"].every(key => seen.patches.some(patch => key in patch.body)) && Date.now() < deadline) await page.waitForTimeout(250);
        await page.waitForTimeout(1500);
        // Video framing (owner 2026-12-02): each of your own videos is also checked for bars once ({ mediaCrop }); the poster
        // is its own change, saved once, for your own video without one.
        const posters = seen.patches.filter(patch => "posterKey" in patch.body), framing = seen.patches.filter(patch => "mediaCrop" in patch.body);
        assert.equal(posters.length, 1, `one poster is saved: your own video without one (${JSON.stringify(seen.patches)})`);
        assert.deepEqual(posters[0], { id: MINE, body: { posterKey: KEY } });
        assert.ok(framing.length >= 1 && framing.every(patch => posts.some(post => post.postId === patch.id && post.isOwner === true && post.mediaType === "video")), `only your own videos are framed (${JSON.stringify(framing)})`);
        assert.equal(seen.patches.length, posters.length + framing.length, "nothing else is changed");
        assert.equal(seen.tickets, 1); assert.equal(seen.puts.length, 1);
        const jpeg = seen.puts[0];
        assert.ok(jpeg.length > 500 && jpeg[0] === 0xff && jpeg[1] === 0xd8, "the upload is a JPEG");
        // The frame is the video's own picture: orange in the middle, the video's shape.
        const pixel = await page.evaluate(async base64 => {
          const image = new Image(); image.src = "data:image/jpeg;base64," + base64; await image.decode();
          const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          const context = canvas.getContext("2d"); context.drawImage(image, 0, 0);
          return { width: image.naturalWidth, height: image.naturalHeight, rgb: [...context.getImageData(image.naturalWidth >> 1, image.naturalHeight >> 1, 1, 1).data].slice(0, 3) };
        }, jpeg.toString("base64"));
        assert.deepEqual([pixel.width, pixel.height], [320, 568], "the frame keeps the video's shape");
        assert.ok(pixel.rgb[0] > 200 && pixel.rgb[1] > 50 && pixel.rgb[1] < 140 && pixel.rgb[2] < 90, `the frame shows the video, not black (${pixel.rgb})`);
        assert.deepEqual(seen.discards, serverSays === "updated" ? [] : [KEY], serverSays === "updated" ? "a saved poster is kept" : "a refused poster is given back");
        assert.equal(await page.locator(".ds-sheet, dialog[open]").count(), 0, "nothing is shown or asked");
        assert.deepEqual(errors, [], "no page errors");
        console.log(`ok ${name}`);
      } catch (error) { failures.push(`${name}: ${error.message}`); console.error(`FAIL ${name}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("post-video-poster: ok");
})().catch(error => { console.error(error); process.exit(1); });
