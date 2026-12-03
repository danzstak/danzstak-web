"use strict";
// Owner 2026-12-03: "It goes through the Facebook download but doesn't add anything from Facebook to it". The AI EPK screen
// read the download only for its words; its photos, gig videos and links never reached the EPK. At 320/360/390/430px this
// fails unless, when the AI draft lands in the builder: with the download still in memory, the Facebook sheet opens by
// itself; with it gone (the page reloaded after paying), one 44px button in the builder (centre tap) picks the download
// again and opens the sheet; and Add then puts the post's photo and links in the EPK. Never on a redesign.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const fflate = require("../assets/vendor/fflate-0.8.3.js");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const widths = (process.env.WIDTHS || "320,360,390,430").split(",").map(Number);
const headers = { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" };
const json = body => ({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAACAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//aAAgBAQAAAAE//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oACAEBAAAAEH//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/EH//2Q==", "base64");
const enc = value => new TextEncoder().encode(JSON.stringify(value));
const zip = Buffer.from(fflate.zipSync({
  "your_activity_across_facebook/posts/your_posts__check_ins__photos_and_videos_1.json": enc([
    { timestamp: 1763668800, data: [{ post: "Tonight at the Kilowatt!" }], attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/kilowatt.jpg", title: "Kilowatt" } }] }] },
    { timestamp: 1759312800, data: [{ post: "New EP out https://nightshift.bandcamp.com/album/van-life" }] }
  ]),
  "your_activity_across_facebook/posts/media/a/kilowatt.jpg": new Uint8Array(jpeg)
}));
const draft = { kit: { shortBio: "Night Shift play Oakland punk.", bio: "Night Shift are an Oakland punk band." }, aiFields: ["shortBio", "bio"], sources: {}, checklist: [], look: "", bookingPitch: "" };
const job = kind => ({ id: `job-${kind}`, artistName: "Night Shift", kind, status: "draft_ready", progress: [], alsoFound: [], draft, rewritesLeft: 3, pictures: [] });

async function open(browser, width, { kind = "build", flag = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
  if (flag) await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("danzstak_ai_epk_facebook", "1"); sessionStorage.setItem("seeded", "1"); } } catch {} });
  const page = await ctx.newPage(), state = { errors: [], uploads: 0, facebook: 0 };
  page.on("pageerror", error => state.errors.push(error.message));
  await page.route(`${baseUrl}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  const BUCKET = "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com";
  await page.route(`${BUCKET}/**`, route => route.fulfill({ status: 200, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-headers": "*", "access-control-allow-methods": "PUT" }, body: "" }));
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), p = new URL(request.url()).pathname, body = request.postData() ? JSON.parse(request.postData()) : {};
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...headers, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,DELETE" } });
    if (p === "/auth/session" || p === "/auth/refresh") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
    if (p === "/profiles") return route.fulfill(json({ profile: { isOwner: true, name: "Night Shift", handle: "nightshift" } }));
    if (p === "/epk" && request.method() === "GET") return route.fulfill(json({ kit: { artistName: "Night Shift", shortBio: "", bio: "" }, publicId: "", published: false }));
    if (p === "/epk/ai") return route.fulfill(json({ available: true, searchAvailable: true, priceCents: 500, feeCents: 130, totalCents: 630, owned: true, credits: 0, redesignCredits: 2, job: job(kind), review: { jobId: job(kind).id, pending: draft.aiFields } }));
    if (p === "/epk/facebook") { state.facebook++; return route.fulfill(json({ kit: { notableShows: ["Kilowatt, San Francisco, 2025"] } })); }
    if (p === "/epk/best-photo") return route.fulfill(json({ best: 0, kinds: ["photo"] }));
    if (p === "/stories" && body.purpose) { state.uploads++; const id = `0000000${state.uploads}-1111-4111-8111-111111111111`.slice(-36); return route.fulfill(json({ uploadUrl: `${BUCKET}/epk/owner/${id}.jpg`, mediaKey: `epk/owner/${id}.jpg` })); }
    return route.fulfill(json({}));
  });
  await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true, null, { timeout: 15000 });
  await page.waitForTimeout(500);
  return { ctx, page, state };
}
async function tapCentre(page, selector) {
  const node = page.locator(selector); await node.scrollIntoViewIfNeeded();
  const box = await node.boundingBox(); assert.ok(box, selector); assert.ok(box.height >= 44, `${selector} is ${box.height}px tall`);
  const hit = await node.evaluate((element, [x, y]) => element.contains(document.elementFromPoint(x, y)), [box.x + box.width / 2, box.y + box.height / 2]);
  assert.ok(hit, `${selector}: its centre is covered`);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? {} : { channel: "msedge" });
  try {
    for (const width of widths) {
      // The download was given on the AI screen, then the page reloaded: one button brings the photos and links in.
      let run = await open(browser, width);
      await tapCentre(run.page, ".epk-ai-sheet button:has-text('Open my draft')");
      assert.equal(await run.page.inputValue("#bio"), draft.kit.bio, `${width}: the AI draft is in the builder`);
      const offer = "#epkGuide .epk-ai-facebook button";
      await run.page.locator(offer).waitFor({ timeout: 8000 });
      const overflow = await run.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(overflow <= 0, `${width}: overflow ${overflow}`);
      const [chooser] = await Promise.all([run.page.waitForEvent("filechooser"), tapCentre(run.page, offer)]);
      await chooser.setFiles({ name: "facebook-nightshift.zip", mimeType: "application/zip", buffer: zip });
      const sheet = run.page.locator(".epk-fb-sheet[open]");
      await sheet.waitFor({ state: "visible", timeout: 20000 });
      assert.equal(run.state.facebook, 1, `${width}: the AI picks from the download`);
      assert.equal(await sheet.locator(".epk-fb-photo").count(), 1, `${width}: the post's photo is offered`);
      await sheet.locator(".epk-fb-rights input").check().catch(async () => { await sheet.locator('input[type="checkbox"]').last().check(); });
      await sheet.locator(".epk-fb-add").click();
      await sheet.waitFor({ state: "detached", timeout: 15000 });
      assert.match(await run.page.inputValue("#musicLinks"), /nightshift\.bandcamp\.com\/album\/van-life/, `${width}: the post's link is in Music links`);
      assert.match(await run.page.inputValue("#notableShows"), /Kilowatt/, `${width}: the show the AI found is in`);
      assert.ok(run.state.uploads >= 1, `${width}: the post's photo is uploaded to the EPK`);
      assert.equal(await run.page.locator(".epk-ai-facebook").count(), 0, `${width}: the button goes once used`);
      assert.deepEqual(run.state.errors, [], `${width}: page errors`); await run.ctx.close();

      // A redesign never offers it; no download given, nothing offered.
      for (const [label, options] of [["redesign", { kind: "redesign" }], ["no download", { flag: false }]]) {
        run = await open(browser, width, options);
        await tapCentre(run.page, `.epk-ai-sheet button:has-text('${options.kind === "redesign" ? "Open my redesign" : "Open my draft"}')`);
        await run.page.waitForTimeout(400);
        assert.equal(await run.page.locator(".epk-ai-facebook, .epk-fb-sheet[open]").count(), 0, `${width} ${label}: nothing offered`);
        assert.deepEqual(run.state.errors, [], `${width} ${label}: page errors`); await run.ctx.close();
      }
    }
  } finally { await browser.close(); }
  console.log("EPK AI + Facebook: the AI draft brings the Facebook download's photos and links into the EPK (sheet opens by itself, or one button after a reload), never on a redesign or without a download (320-430px).");
})().catch(error => { console.error(error); process.exit(1); });
