"use strict";
// Download my data (owner 2026-12-02: "yes" to the explanation, the EPK in the download and the photos and videos as
// real files). The pure pieces: which links are your media, their names in the zip, the swap, the zip itself.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const core = require("./assets/account-export-core.js");

const cdn = "https://dk7kawr758jtd.cloudfront.net/users/abc/11111111-1111-4111-8111-111111111111.jpg?Expires=1&Signature=x";
const s3 = "https://bucket.s3.us-west-1.amazonaws.com/epk/abc/press.png?X-Amz-Signature=y";
const video = "https://dk7kawr758jtd.cloudfront.net/users/abc/clip.mp4?Expires=1";
const archive = core.buildAccountArchive({
  profile: { profile: { name: "Night Shift", picture: cdn } },
  posts: { posts: [{ postId: "p1", isOwner: true, mediaUrl: video, posterUrl: cdn }, { postId: "p2", isOwner: false, mediaUrl: "https://dk7kawr758jtd.cloudfront.net/users/other/them.jpg" }] },
  epks: [{ kit: { artistName: "Night Shift", media: [{ url: s3 }], website: "https://nightshift.band/press.png" } }]
}, {}, {});
assert.equal(archive.formatVersion, 2);
assert.equal(archive.epks.length, 1, "the EPKs are in the download");
assert.ok(archive.notIncluded.some(line => /card/.test(line)) && archive.notIncluded.some(line => /other people/.test(line)), "what isn't included is said");
const urls = core.mediaUrls(archive);
assert.deepEqual(urls.sort(), [cdn, s3, video].sort(), "your own media links only (not another member's post, not an outside site)");
for (const bad of ["http://dk7kawr758jtd.cloudfront.net/a.jpg", "https://evil.example/a.jpg", "https://dk7kawr758jtd.cloudfront.net/a.html", "javascript:alert(1)"]) assert.equal(core.isMediaUrl(bad), false, bad);
const names = core.mediaNames([cdn, s3, video, "https://dk7kawr758jtd.cloudfront.net/x/clip.mp4"]);
assert.equal(names.get(cdn), "media/11111111-1111-4111-8111-111111111111.jpg");
assert.equal(names.get(video), "media/clip.mp4");
assert.equal(names.get("https://dk7kawr758jtd.cloudfront.net/x/clip.mp4"), "media/clip-2.mp4", "the same name twice gets -2");
const swapped = core.swapUrls(archive, new Map([[cdn, "media/a.jpg"]]));
assert.equal(swapped.profile.picture, "media/a.jpg");
assert.equal(swapped.posts[0].mediaUrl, video, "a file that wasn't saved keeps its link");
assert.equal(archive.profile.picture, cdn, "the original stays as it was");

// The zip opens with an ordinary unzip, names and contents intact.
const encoder = new TextEncoder();
const files = [["data.json", "{\"ok\":true}"], ["READ ME.txt", "Hello"], ["media/clip.mp4", "\u0000\u0001video"]].map(([name, text]) => { const data = encoder.encode(text); return { name, data, size: data.length, crc: core.crc32(data) }; });
assert.equal(core.crc32(encoder.encode("hello")).toString(16), "3610a686");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "danzstak-zip-")), file = path.join(dir, "out.zip");
fs.writeFileSync(file, Buffer.concat(core.zipParts(files).map(part => Buffer.from(part))));
let unzip = "";
try { unzip = execFileSync("unzip", ["-t", file], { encoding: "utf8" }); } catch (error) { if (error.code !== "ENOENT") throw error; }
if (unzip) { assert.match(unzip, /No errors detected/); assert.equal(execFileSync("unzip", ["-p", file, "READ ME.txt"], { encoding: "utf8" }), "Hello"); }
fs.rmSync(dir, { recursive: true, force: true });

for (const page of ["feed.html", "profile.html"]) assert.match(fs.readFileSync(page, "utf8"), /assets\/data-download-info\.js/, `${page} has the explanation`);
assert.match(fs.readFileSync("service-worker.js", "utf8"), /"\/assets\/data-download-info\.js"/);
console.log("account export zip tests passed");
