"use strict";
// Download my data (owner 2026-12-02, with Facebook's export screen: "Did you include some text similar to Facebook here
// about exporting their data what they get and what can't be exported", then "yes" to the EPK in the download and the
// photos and videos as real files). At 320/360/390/430px, English and Italian, Edit profile → Your data:
// - the explanation sits above Download, with "What isn't included" (44px, opens to four lines);
// - a centre tap on Download saves one .zip: data.json (with the EPK), READ ME.txt, and the member's photo and video as
//   files; the links in data.json point to those files; a file that couldn't be fetched is listed in READ ME.txt.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
const me = "11111111-1111-4111-8111-111111111111";
const cdn = "https://dk7kawr758jtd.cloudfront.net";
const photo = `${cdn}/users/abc/22222222-2222-4222-8222-222222222222.jpg?Expires=1&Signature=a`;
const video = `${cdn}/users/abc/33333333-3333-4333-8333-333333333333.mp4?Expires=1&Signature=b`;
const gone = `${cdn}/users/abc/44444444-4444-4444-8444-444444444444.jpg?Expires=1&Signature=c`;
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

// Reads a stored (not squeezed) zip: name → bytes.
function readZip(buffer) {
  const out = new Map();
  let end = buffer.length - 22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end--;
  let at = buffer.readUInt32LE(end + 16);
  for (let i = 0, count = buffer.readUInt16LE(end + 10); i < count; i++) {
    const size = buffer.readUInt32LE(at + 20), nameLength = buffer.readUInt16LE(at + 28), local = buffer.readUInt32LE(at + 42);
    const name = buffer.toString("utf8", at + 46, at + 46 + nameLength), start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    out.set(name, buffer.subarray(start, start + size));
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return out;
}

(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const [width, locale] of [[320, "en-US"], [360, "it-IT"], [390, "en-US"], [430, "it-IT"]]) {
      const label = `${width}px ${locale}`, italian = locale === "it-IT";
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, locale, serviceWorkers: "block", acceptDownloads: true });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${base}/**`, route => {
        const filePath = path.join(process.cwd(), decodeURIComponent(new URL(route.request().url()).pathname));
        if (!filePath.startsWith(process.cwd()) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(filePath)] || "application/octet-stream", body: fs.readFileSync(filePath) });
      });
      await page.route(`${cdn}/**`, route => {
        const url = route.request().url(), headers = { "access-control-allow-origin": "*" };
        if (url === gone) return route.fulfill({ status: 403, headers, body: "" });
        return route.fulfill({ status: 200, headers, contentType: url.includes(".mp4") ? "video/mp4" : "image/jpeg", body: Buffer.from(url.includes(".mp4") ? "VIDEO-BYTES" : "PHOTO-BYTES") });
      });
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), url = new URL(request.url()), p = url.pathname;
        const reply = body => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
        if (p === "/auth/session") return reply({ authenticated: true, user: { sub: me } });
        if (p === "/auth/me") return reply({ sub: me });
        if (p === "/profiles") return reply({ profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", language: italian ? "it" : "en" } });
        if (p === "/secure-posts") return reply({ posts: [{ postId: "55555555-5555-4555-8555-555555555555", isOwner: true, userId: me, authorMemberId: me, authorName: "Night Shift", content: "Load-in at 6", createdAt: "2026-12-01T18:00:00Z", mediaType: "video", mediaUrl: video, posterUrl: photo, moreMediaUrls: [gone] }] });
        if (p === "/epk" && url.searchParams.get("list") === "1") return reply({ epks: [{ epkId: "main", artistName: "Night Shift" }] });
        if (p === "/epk") return reply({ kit: { artistName: "Night Shift", shortBio: "Oakland punk." } });
        return reply({});
      });
      try {
        await page.goto(`${base}/profile.html?edit=1`, { waitUntil: "domcontentloaded" });
        const section = page.locator("[data-profile-data]");
        await section.waitFor({ state: "attached", timeout: 20000 });
        await section.evaluate(node => { node.open = true; });
        const info = section.locator(".data-download-info");
        await info.waitFor({ state: "visible", timeout: 10000 });
        const lead = await info.locator("p").first().textContent();
        assert.match(lead, italian ? /Scarica una copia/ : /Download a copy of everything/, `${label}: the explanation is in the member's language`);
        const order = await section.evaluate(node => { const info = node.querySelector(".data-download-info"), button = node.querySelector("[data-profile-download]"); return Boolean(info.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING); });
        assert.ok(order, `${label}: the explanation sits above Download`);
        const summary = info.locator("summary");
        assert.ok((await summary.boundingBox()).height >= 44, `${label}: "What isn't included" is a 44px target`);
        let box = await summary.boundingBox();
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        assert.equal(await info.locator("li").count(), 4, `${label}: four things aren't included`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: nothing wider than the screen`);
        const button = section.locator("[data-profile-download]");
        await button.scrollIntoViewIfNeeded();
        box = await button.boundingBox();
        const [download] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)]);
        assert.match(download.suggestedFilename(), /^danzstak-account-\d{4}-\d{2}-\d{2}\.zip$/, `${label}: one .zip`);
        const saved = path.join(os.tmpdir(), `danzstak-download-${width}.zip`);
        await download.saveAs(saved);
        const zip = readZip(fs.readFileSync(saved));
        fs.rmSync(saved, { force: true });
        const data = JSON.parse(zip.get("data.json").toString("utf8"));
        assert.equal(zip.get("media/33333333-3333-4333-8333-333333333333.mp4")?.toString(), "VIDEO-BYTES", `${label}: the video is in the zip`);
        assert.equal(zip.get("media/22222222-2222-4222-8222-222222222222.jpg")?.toString(), "PHOTO-BYTES", `${label}: the photo is in the zip`);
        assert.equal(data.posts[0].mediaUrl, "media/33333333-3333-4333-8333-333333333333.mp4", `${label}: data.json points to the file`);
        assert.equal(data.epks[0].kit.artistName, "Night Shift", `${label}: the EPK is in the download`);
        const readme = zip.get("READ ME.txt").toString("utf8");
        assert.match(readme, /44444444-4444-4444-8444-444444444444\.jpg/, `${label}: a file that couldn't be saved is listed`);
        assert.match(readme, italian ? /Non incluso/ : /Not included/, `${label}: READ ME in the member's language`);
        assert.deepEqual(errors, [], `${label}: no page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("data-download: all checks passed");
})();
