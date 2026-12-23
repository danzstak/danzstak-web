"use strict";
// Fill the EPK from your own Facebook download (owner 2026-12-02: "i have downloaded my data from facebook i now want to
// scan the data and add things to the epk. users should be able to do this", "its in json format", "the data is on my
// computer"). At 320/390/430 and 1280 (a computer), English and Italian:
// - "Fill from my Facebook download" (44px, centre tap) takes a Facebook .zip in JSON format; it is read in the browser and
//   only the short text goes to /epk/facebook (never the zip);
// - the sheet lists what was found (shows, releases, links, videos, photos from the posts), inside the screen;
// - Add fills the empty boxes, adds new lines to lists without repeating one, keeps the artist's own words, and adds a
//   ticked photo only once "These photos are mine to use" is ticked.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const fflate = require("../assets/vendor/fflate-0.8.3.js");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const ts = iso => Math.floor(Date.parse(iso) / 1000);
// A 2×2 JPEG.
const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAACAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//aAAgBAQAAAAE//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oACAEBAAAAEH//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/EH//2Q==", "base64");
const enc = value => new TextEncoder().encode(JSON.stringify(value));
const zip = Buffer.from(fflate.zipSync({
  "personal_information/profile_information/profile_information.json": enc({ profile_v2: { name: { full_name: "Night Shift" }, intro_bio: { text: "Oakland punk" }, current_city: { name: "Oakland" }, websites: [{ address: "https://www.instagram.com/nightshift_oak/" }, { address: "https://nightshift.example.com" }] } }),
  "your_activity_across_facebook/posts/your_posts__check_ins__photos_and_videos_1.json": enc([
    { timestamp: ts("2026-11-20T20:00:00Z"), data: [{ post: "Tonight at the Kilowatt!" }], attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/kilowatt.jpg", title: "Kilowatt" } }] }] },
    { timestamp: ts("2026-10-01T10:00:00Z"), data: [{ post: "New EP out https://nightshift.bandcamp.com/album/van-life" }] },
    { timestamp: ts("2026-09-20T10:00:00Z"), data: [{ post: "On Beatport now https://www.beatport.com/release/night-drive/4455667" }] },
    { timestamp: ts("2026-08-01T10:00:00Z"), data: [{ post: "Live set https://www.youtube.com/watch?v=abc123" }] },
    { timestamp: ts("2026-07-12T22:00:00Z"), data: [{ post: "East Cut park, SF" }], attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/eastcut.webm", description: "Live at East Cut park" } }] }] },
    { timestamp: ts("2026-05-01T10:00:00Z"), attachments: [{ data: [{ media: { uri: "your_activity_across_facebook/posts/media/a/cake.mp4", description: "Birthday cake" } }] }] }
  ]),
  "your_activity_across_facebook/posts/media/a/eastcut.webm": new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures/full-360x640.webm"))), // a real video, so a frame can be grabbed from it
  "your_activity_across_facebook/posts/media/a/cake.mp4": new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50, 1]),
  "your_activity_across_facebook/events/your_events.json": enc({ your_events_v2: [{ name: "Night Shift live", start_timestamp: ts("2027-03-05T20:00:00Z"), place: { name: "Bimbo's 365" } }] }),
  "your_activity_across_facebook/posts/media/a/kilowatt.jpg": new Uint8Array(jpeg),
  "messages/inbox/someone/message_1.json": enc({ messages: [{ content: "private" }] }),
  "connections/friends/your_friends.json": enc({ friends_v2: [{ name: "A Private Friend", timestamp: ts("2020-01-01T00:00:00Z") }] }),
  "your_activity_across_facebook/groups/renamed_in_2027.json": enc({ group_posts_v2: [{ timestamp: ts("2026-09-10T10:00:00Z"), title: "Night Shift posted in Bay Area Punk", data: [{ post: "Flyer: Friday at Gilman" }] }] })
}));
// Facebook's default format: HTML pages, a date line after each post, links wrapped in l.facebook.com.
const htmlZip = Buffer.from(fflate.zipSync({
  "your_facebook_activity/posts/your_posts__check_ins__photos_and_videos_1.html": new TextEncoder().encode(`<html><head><title>Your posts</title><style>.x{}</style></head><body><div class="_a6-g"><div class="_2pin"><div>Tonight at the Kilowatt &amp; friends!</div></div><div class="_a72d">Nov 20, 2026 8:00:00 pm</div></div><div class="_a6-g"><div class="_2pin"><div>New EP out <a href="https://l.facebook.com/l.php?u=https%3A%2F%2Fnightshift.bandcamp.com%2Falbum%2Fvan-life&amp;h=AT0">nightshift.bandcamp.com</a></div></div><div class="_a72d">Oct 01, 2026 10:00:00 am</div></div></body></html>`),
  "your_facebook_activity/messages/inbox/someone/message_1.html": new TextEncoder().encode("<html><body><div>private words</div><div>Jan 01, 2026 1:00:00 pm</div></body></html>")
}));
const photoZip = Buffer.from(fflate.zipSync({ "your_facebook_activity/posts/media/a/one.jpg": new Uint8Array(jpeg), "your_facebook_activity/posts/media/a/two.jpg": new Uint8Array(jpeg) }));
const answer = { picks: { music: [1], video: [0], files: [0] }, kit: { notableShows: ["Kilowatt, San Francisco - 2026", "Gilman, Berkeley - 2025"], releases: ["Van Life, EP, 2026, self-released", "Old-Tape, tape, 2019"], shortBio: "Oakland punk, three people and one van." } };

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const [width, locale] of [[320, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
      const label = `${width}px ${locale}`;
      const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 860 }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500, locale });
      const page = await ctx.newPage(), errors = [], sent = []; let limited = false, empty = false;
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${baseUrl}/**`, route => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), p = new URL(request.url()).pathname;
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" } });
        if (p === "/auth/session") return route.fulfill(json({ authenticated: true, user: { sub: "11111111-1111-4111-8111-111111111111" } }));
        if (p === "/epk") return route.fulfill(json({ kit: { artistName: "Night Shift", releases: ["Old Tape, cassette, 2019, self-released"], shortPitch: "Our own pitch." }, publicId: "", published: false }));
        if (p === "/epk/facebook") { sent.push(request.postData() || ""); return limited ? route.fulfill({ status: 429, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify({ error: "You can read your Facebook download 10 times a day. Try again tomorrow." }) }) : route.fulfill(json(empty ? { kit: {}, fields: [], picks: { music: [], video: [], files: [] } } : answer)); }
        return route.fulfill(json({}));
      });
      try {
        await page.goto(`${baseUrl}/epk.html`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => window.danzstakEpkBuilderLoaded === true, null, { timeout: 15000 });
        await page.evaluate(() => { window.__pictures = []; window.danzstakEpkBuilder.addPicture = async (file, role, caption) => { if (window.__refuse) { document.getElementById("epkUploadStatus").textContent = "An EPK holds up to 150 files."; return false; } window.__pictures.push({ name: file.name, type: file.type, size: file.size, role, caption }); return true; }; window.__streams = 0; const stream = Blob.prototype.stream; Blob.prototype.stream = function () { window.__streams++; return stream.call(this); }; });
        const button = page.locator("#epkFacebookPick");
        // Owner 2026-12-23: "make that 2gb also for the epk import", "a note in instructions file must be smaller than 2gb".
        assert.match(await page.locator(".epk-fb-limit").innerText(), locale === "it-IT" ? /più piccolo di 2 GB/ : /smaller than 2 GB/, `${label}: the instructions say the limit`);
        assert.match(await page.evaluate(async () => {
          const file = new File(["PK"], "huge.zip", { type: "application/zip" }); Object.defineProperty(file, "size", { value: 2 * 1024 ** 3 });
          let said = ""; const got = await window.danzstakEpkFacebook.scanDownload([file], line => { said = line; }); return got === null ? said : "read it";
        }), locale === "it-IT" ? /più piccolo di 2 GB/ : /smaller than 2 GB/, `${label}: a file of 2 GB is refused, with the reason`);
        await button.waitFor({ state: "visible", timeout: 5000 });
        if (locale === "it-IT") assert.match(await button.innerText(), /Compila dal mio download di Facebook/);
        await button.scrollIntoViewIfNeeded();
        // The page settles as it loads: tap once the button has stopped moving, and only if it is really there.
        let box = null, moves = 0;
        for (let last = ""; ; moves++) { await button.scrollIntoViewIfNeeded(); box = await button.boundingBox(); const at = `${box.x},${box.y}`; if (at === last) break; assert.ok(moves < 40, `${label}: the button never stops moving`); last = at; await page.waitForTimeout(250); }
        assert.ok(box.height >= 44, `${label}: the button is ${box.height}px`);
        assert.equal(await button.evaluate((node, [x, y]) => { const hit = document.elementFromPoint(x, y); return node.contains(hit) ? "" : hit?.outerHTML.slice(0, 120) || "nothing"; }, [box.x + box.width / 2, box.y + box.height / 2]), "", `${label}: nothing covers the button`);
        const [chooser] = await Promise.all([page.waitForEvent("filechooser"), width < 500 ? page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2) : page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)]);
        await chooser.setFiles({ name: "facebook-nightshift-2026-12-02.zip", mimeType: "application/zip", buffer: zip });
        const dialog = page.locator(".epk-fb-sheet[open]");
        await dialog.waitFor({ state: "visible", timeout: 20000 });
        assert.equal(sent.length, 1, `${label}: one read`);
        // Owner 2026-12-03 ("Some Facebook guys will have a lot more than 2.5 GB"): the zip is opened by its table of
        // contents and only the files needed are sliced out; it is never read from start to end.
        assert.equal(await page.evaluate(() => window.__streams), 0, `${label}: the zip was read whole instead of by its table of contents`);
        const digest = JSON.parse(sent[0]).digest;
        assert.match(digest, /Kilowatt/); assert.match(digest, /Night Shift live/);
        assert.doesNotMatch(digest, /private|A Private Friend/i, `${label}: messages and friends are never read`);
        assert.match(digest, /group in Bay Area Punk \| Flyer: Friday at Gilman/, `${label}: a group post is found by what it holds and says which group`);
        assert.match(await page.locator(".epk-fb-status").innerText().catch(() => ""), /^$|%|AI/, `${label}: progress shows as a percentage, then what the AI filled`);
        assert.ok(sent[0].length < 70000, `${label}: only the short text is sent, not the zip`);
        // Owner 2026-12-03 ("Ai should fill that stuff out in build epk"): the AI's picks are in the builder before the sheet
        // opens; nothing to tick for the words and links. The artist's own words stay; a list keeps its lines and gets new ones.
        const ids = ["shortPitch", "shortBio", "releases", "notableShows", "musicLinks", "videoLinks"];
        const now = await page.evaluate(list => Object.fromEntries(list.map(id => [id, document.getElementById(id).value])), ids);
        assert.equal(now.shortPitch, "Our own pitch.", `${label}: the artist's own words stay`);
        assert.equal(now.shortBio, answer.kit.shortBio, `${label}: an empty box is filled by itself`);
        assert.equal(now.releases, "Old Tape, cassette, 2019, self-released\nVan Life, EP, 2026, self-released", `${label}: a list keeps its lines and gets the new one; "Old-Tape" is the same record as "Old Tape" (${JSON.stringify(now.releases)})`);
        assert.equal(now.notableShows, "Kilowatt, San Francisco - 2026\nGilman, Berkeley - 2025", `${label}: the shows go in`);
        assert.equal(now.musicLinks, "Night Drive | https://www.beatport.com/release/night-drive/4455667", `${label}: only the AI's music pick goes in, named from its address`);
        assert.equal(now.musicLinks.split("\n").length, 1, `${label}: only the AI's pick, not every link found (${JSON.stringify(now.musicLinks)})`);
        assert.match(now.videoLinks, /abc123/, `${label}: the AI's video link goes in`);
        // Owner 2026-12-03 ("ai should know the social links from the fb download"): the profile's own Instagram and website.
        assert.equal(await page.inputValue("#socialLinks"), "Instagram | https://instagram.com/nightshift_oak", `${label}: the act's Instagram in Social links`);
        assert.equal(await page.inputValue("#website"), "https://nightshift.example.com/", `${label}: the act's own site is the official website`);
        assert.equal(await dialog.locator(".epk-fb-row, .epk-fb-item input[data-field]").count(), 0, `${label}: no ticks for words and links`);
        const listed = await dialog.locator(".epk-fb-filled li").allInnerTexts();
        assert.equal(listed.length, 7, `${label}: the sheet lists what the AI filled (${listed})`);
        if (locale === "it-IT") assert.match(await dialog.locator(".epk-fb-filled-title").innerText(), /L'AI ha compilato il tuo EPK: 7 sezioni/);
        else assert.match(await dialog.locator(".epk-fb-filled-title").innerText(), /The AI filled in your EPK: 7 sections/);
        assert.match(await page.locator(".epk-fb-status").innerText(), locale === "it-IT" ? /L'AI ha compilato 7 sezioni/ : /The AI filled 7 sections/);
        const undo = dialog.locator(".epk-fb-undo"); const undoBox = await undo.boundingBox();
        assert.ok(undoBox.height >= 44, `${label}: Undo is 44px`);
        // Undo (tried at 390px) puts every box back as it was.
        const undone = width === 390;
        if (undone) {
          await page.touchscreen.tap(undoBox.x + undoBox.width / 2, undoBox.y + undoBox.height / 2);
          const back = await page.evaluate(list => Object.fromEntries(list.map(id => [id, document.getElementById(id).value])), ids);
          assert.deepEqual(back, { shortPitch: "Our own pitch.", shortBio: "", releases: "Old Tape, cassette, 2019, self-released", notableShows: "", musicLinks: "", videoLinks: "" }, `${label}: Undo puts the EPK back (${JSON.stringify(back)})`);
          assert.deepEqual([await page.inputValue("#socialLinks"), await page.inputValue("#website")], ["", ""], `${label}: Undo takes the social links and website out too`);
        }
        assert.equal(await dialog.locator(".epk-fb-photo").count(), 2, `${label}: the post's photo and a frame from the post's video are offered`);
        // Owner 2026-12-03: "You can grab from one of the Facebook videos as well": a frame grabbed on the phone. Owner 2026-12-06
        // ("the images are just post video"): real photos first, frames after them.
        assert.equal(await dialog.locator(".epk-fb-photo.is-frame").count(), 1, `${label}: a frame from the Facebook video`);
        assert.equal(await dialog.locator(".epk-fb-photo").last().evaluate(node => node.classList.contains("is-frame")), true, `${label}: the frame comes after the photo`);
        const fits = await dialog.evaluate(node => { const r = node.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5 && document.documentElement.scrollWidth <= innerWidth; });
        assert.ok(fits, `${label}: the sheet is inside the screen`);
        const sent2 = JSON.parse(sent[0]);
        assert.equal(sent2.music.length, 2, `${label}: the links found go to the AI numbered`);
        // Owner 2026-12-03: "videos … at the east cut park and other gigs playing need to extract some of those". Only the
        // caption and date go to the AI; the AI's gig is ticked, the birthday video isn't; the files stay on the device.
        assert.deepEqual(sent2.files, [{ title: "Live at East Cut park", date: "2026-07-12" }, { title: "Birthday cake", date: "2026-05-01" }], `${label}: video captions and dates sent`);
        assert.doesNotMatch(sent[0], /\.(mp4|webm)/, `${label}: no video file name or bytes sent`);
        const videoRows = dialog.locator(".epk-fb-videos .epk-fb-item");
        assert.equal(await videoRows.count(), 2, `${label}: both videos listed`);
        assert.equal(await videoRows.nth(0).locator("input").isChecked(), true, `${label}: the AI's gig is ticked`);
        assert.equal(await videoRows.nth(1).locator("input").isChecked(), false, `${label}: the birthday video isn't`);
        assert.match(await videoRows.nth(0).innerText(), /Live at East Cut park/);
        assert.ok((await videoRows.nth(0).boundingBox()).height >= 44, `${label}: a video row is 44px`);
        // A photo needs the rights tick.
        await dialog.locator(".epk-fb-photo.is-frame").click();
        await dialog.locator(".epk-fb-add").click();
        assert.match(await dialog.locator(".epk-fb-note").innerText(), locale === "it-IT" ? /Spunta che foto e video/ : /Tick that the photos and videos are yours/);
        await dialog.locator(".epk-fb-rights input").check();
        const add = dialog.locator(".epk-fb-add"), addBox = await add.boundingBox();
        assert.ok(addBox.height >= 44, `${label}: Add is 44px`);
        // Owner 2026-12-03, "Add from Facebook download added nothing": a refused upload says so and why (tried at 320px).
        const refused = width === 320;
        if (refused) await page.evaluate(() => { window.__refuse = true; });
        await add.click();
        await page.waitForFunction(() => !document.querySelector(".epk-fb-sheet"), null, { timeout: 10000 });
        if (refused) {
          const said = await page.locator(".epk-fb-status").innerText();
          assert.match(said, locale === "it-IT" ? /2 foto o video non sono stati aggiunti\. An EPK holds up to 150 files\./ : /2 photos or videos could not be added\. An EPK holds up to 150 files\./, `${label}: a refused upload says so (${said})`);
          assert.doesNotMatch(said, /already has all of that|ha già tutto/, `${label}: never "already has all of that" when uploads failed`);
          console.log(`ok ${label} (refused upload)`); continue;
        }
        assert.match(await page.locator(".epk-fb-status").innerText(), locale === "it-IT" ? /Pubblica per aggiornare il tuo EPK pubblico/ : /Publish to update your public EPK/, `${label}: says Publish updates the public EPK`);
        const values = await page.evaluate(list => Object.fromEntries(list.map(id => [id, document.getElementById(id).value])), ids);
        assert.deepEqual(values, undone ? { shortPitch: "Our own pitch.", shortBio: "", releases: "Old Tape, cassette, 2019, self-released", notableShows: "", musicLinks: "", videoLinks: "" } : now, `${label}: adding the photos and videos changes no words`);
        const pictures = await page.evaluate(() => window.__pictures);
        assert.equal(pictures.length, 2, `${label}: the ticked frame and the ticked video are added (${JSON.stringify(pictures)})`); assert.equal(pictures[0].role, "press-photo"); assert.equal(pictures[0].type, "image/jpeg");
        assert.deepEqual([pictures[1].role, pictures[1].type, pictures[1].caption], ["live-video", "video/webm", "Live at East Cut park"], `${label}: the gig video goes in as a live video, named by its caption`);
        assert.match(await page.locator(".epk-fb-status").innerText(), locale === "it-IT" ? /Aggiunt[oi] da Facebook/ : /Added from Facebook/);
        // A second Add of the same download repeats nothing.
        await page.evaluate(() => window.danzstakEpkFacebook.apply({ releases: ["Van Life, EP, 2026, self-released"] }));
        if (!undone) assert.equal(await page.locator("#releases").inputValue(), values.releases, `${label}: nothing repeated`);
        // Facebook's default HTML download, picked from a phone that dropped ".zip" from the name, is read too; a part with
        // only photos says to pick every part (owner 2026-12-03: "There are many in that Facebook says non found").
        const html = await page.evaluate(async ([htmlZip, photoZip]) => {
          const file = (b64, name) => new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: "application/octet-stream" });
          const lines = [];
          const read = await window.danzstakEpkFacebook.scanDownload([file(htmlZip, "facebook-nightshift-2026-12-03")], line => lines.push(line));
          const photosOnly = []; const none = await window.danzstakEpkFacebook.scanDownload([file(photoZip, "facebook-nightshift-part-3.zip")], line => photosOnly.push(line));
          return { posts: read?.posts || 0, music: (read?.music || []).map(link => link.url), digest: read?.digest || "", none, why: photosOnly.pop() || "" };
        }, [htmlZip.toString("base64"), photoZip.toString("base64")]);
        assert.equal(html.posts, 2, `${label}: the HTML download's posts are read (${JSON.stringify(html)})`);
        assert.deepEqual(html.music, ["https://nightshift.bandcamp.com/album/van-life"], `${label}: a Facebook-wrapped link comes out as the real address`);
        assert.match(html.digest, /2026-11-20 \| timeline \| Tonight at the Kilowatt & friends!/);
        assert.doesNotMatch(html.digest, /private words/, `${label}: HTML messages are never read`);
        assert.equal(html.none, null);
        assert.match(html.why, locale === "it-IT" ? /solo foto e video \(2 file\)/ : /only photos and videos \(2 files\)/, `${label}: says why nothing was found`);
        assert.match(html.why, /your_facebook_activity\/posts/, `${label}: names the folders in the part (${html.why})`);
        assert.match(html.why, locale === "it-IT" ? /file \.zip più piccolo/ : /smallest \.zip/, `${label}: says where the posts usually are`);
        // Owner 2026-12-04, his personal account's part held only photos and videos: "show how many files but I can't
        // select any". The part's photos are offered to tick and add; picking the part with the posts on the next tap
        // reads both parts together.
        if (width === 390 || width === 430) {
          const before = (await page.evaluate(() => window.__pictures.length));
          const pick = page.locator("#epkFacebookPick"); await pick.scrollIntoViewIfNeeded();
          const [chooserM] = await Promise.all([page.waitForEvent("filechooser"), pick.click()]);
          await chooserM.setFiles({ name: "facebook-shawn-part-2.zip", mimeType: "application/zip", buffer: photoZip });
          const sheetM = page.locator(".epk-fb-sheet[open]"); await sheetM.waitFor({ state: "visible", timeout: 20000 });
          assert.equal(await sheetM.locator(".epk-fb-photo").count(), 2, `${label}: a photos-only part offers its photos`);
          assert.match(await sheetM.locator(".hint").first().innerText(), locale === "it-IT" ? /solo foto e video \(2 file\)/ : /only photos and videos \(2 files\)/, `${label}: the sheet says the part has only photos`);
          const tile = sheetM.locator(".epk-fb-photo").first(), tbox = await tile.boundingBox();
          assert.ok(tbox && tbox.x >= 0 && tbox.x + tbox.width <= width, `${label}: the photo is inside the screen`);
          await page.waitForFunction(() => !/picking|scegliendo/i.test(document.querySelector(".epk-fb-sorting")?.textContent || ""), null, { timeout: 10000 });
          if (await tile.getAttribute("aria-pressed") !== "true") await tile.click();
          await sheetM.locator(".epk-fb-rights input").check();
          await sheetM.locator(".epk-fb-add").click();
          await page.waitForFunction(() => !document.querySelector(".epk-fb-sheet"), null, { timeout: 10000 });
          const added = await page.evaluate(n => window.__pictures.slice(n), before);
          assert.ok(added.length >= 1 && added.every(item => item.role === "press-photo" && item.type === "image/jpeg"), `${label}: the ticked photo is added (${JSON.stringify(added)})`);
          const sentBefore = sent.length;
          const [chooserP] = await Promise.all([page.waitForEvent("filechooser"), pick.click()]);
          await chooserP.setFiles({ name: "facebook-shawn-part-1.zip", mimeType: "application/zip", buffer: zip });
          const sheetP = page.locator(".epk-fb-sheet[open]"); await sheetP.waitFor({ state: "visible", timeout: 20000 });
          assert.equal(sent.length, sentBefore + 1, `${label}: the part with posts goes to the AI`);
          await page.evaluate(() => document.querySelector(".epk-fb-sheet")?.remove());
        }
        // Owner 2026-12-04, a Page account read fine, a person's own account gave nothing: the AI is told the
        // act's name, and when it finds nothing the sheet says what it read and for which act.
        assert.match(JSON.parse(sent[0] || "{}").digest || "", /^Act: Night Shift\n/, `${label}: the AI is told which act it reads for`);
        if (width === 390) {
          empty = true;
          await page.locator("#artistName").fill("Eroticon");
          const again = page.locator("#epkFacebookPick"); await again.scrollIntoViewIfNeeded();
          const [chooser3] = await Promise.all([page.waitForEvent("filechooser"), again.click()]);
          await chooser3.setFiles({ name: "facebook-nightshift-2026-12-02.zip", mimeType: "application/zip", buffer: zip });
          const sheet3 = page.locator(".epk-fb-sheet[open]"); await sheet3.waitFor({ state: "visible", timeout: 20000 });
          assert.match(await sheet3.locator(".epk-fb-problem").innerText(), locale === "it-IT" ? /nessuno nomina Eroticon/ : /none of them name Eroticon/, `${label}: the sheet says no post names the act`);
          await sheet3.locator(".epk-fb-sheet__close, [data-close], button[aria-label]").first().click().catch(() => {});
          await page.evaluate(() => document.querySelector(".epk-fb-sheet")?.remove());
          await page.locator("#artistName").fill("Night Shift");
          empty = false;
        }
        // Owner 2026-12-03, "still nothing shows from the fb download": the day's reads were used up and nothing said so.
        // A refused AI read is the first thing the sheet says, and stays in the line under the button.
        if (width === 1280) {
          limited = true;
          const again = page.locator("#epkFacebookPick"); await again.scrollIntoViewIfNeeded();
          const [chooser2] = await Promise.all([page.waitForEvent("filechooser"), again.click()]);
          await chooser2.setFiles({ name: "facebook-nightshift-2026-12-02.zip", mimeType: "application/zip", buffer: zip });
          const sheet2 = page.locator(".epk-fb-sheet[open]"); await sheet2.waitFor({ state: "visible", timeout: 20000 });
          assert.match(await sheet2.locator(".epk-fb-problem").innerText(), /10 times a day/, `${label}: the sheet says the AI was refused`);
          if (await sheet2.locator(".epk-fb-rights input").isVisible()) await sheet2.locator(".epk-fb-rights input").check();
          await sheet2.locator(".epk-fb-add").click();
          await page.waitForFunction(() => !document.querySelector(".epk-fb-sheet"), null, { timeout: 10000 });
          assert.match(await page.locator(".epk-fb-status").innerText(), /10 times a day/, `${label}: the refusal stays in the status line`);
        }
        assert.deepEqual(errors, [], `${label}: page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("epk-facebook: all checks passed");
})();
