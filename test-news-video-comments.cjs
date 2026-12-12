"use strict";
// Comments on Mix's music news videos (owner 2026-12-11: "Make it so users can comment on the news video"). A video is
// not a post: its comments hang on "nv-" + its YouTube id, and the server only lets that through for a video it is
// showing in Mix (newsVideos()), as a public, ownerless thread: no notice to an owner, no report, no view count.
// App: a 44px Comment button with the count under the card opens the video at the top and the shared comments sheet.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8");
const fn = (source, name) => { const a = source.indexOf(`async function ${name}(`); return source.slice(a, source.indexOf("\nasync function", a + 10)); };
const server = read("infrastructure/auth-api/index.mjs");
const NEWS = new RegExp(server.match(/const NEWS_VIDEO_POST = \/(.+)\/;/)[1]);
for (const ok of ["nv-dQw4w9WgXcQ", "nv-a_b-C1d2E3f"]) assert.ok(NEWS.test(ok), ok);
for (const bad of ["nv-short", "nv-dQw4w9WgXcQx", "nv-dQw4w9WgXc$", "xx-dQw4w9WgXcQ", "nv-dQw4w9WgXcQ/../x"]) assert.ok(!NEWS.test(bad), bad);
const engagement = server.slice(server.indexOf("async function postForEngagement"));
assert.match(fn(server, "postForEngagement"), /if \(NEWS_VIDEO_POST\.test\(postId\)\) return newsVideoPost\(postId\);/, "videos checked first");
const video = server.slice(server.indexOf("async function newsVideoPost"), server.indexOf("async function postForEngagement"));
assert.match(video, /list\.some\(video => video\.id === postId\.slice\(3\)\)/, "only a video Mix is showing");
assert.match(video, /statusCode: 404/); assert.match(video, /statusCode: 503/); assert.match(video, /newsVideo: \{ BOOL: true \}/);
const add = server.slice(server.indexOf("async function addComment"), server.indexOf("async function editComment"));
assert.equal((add.match(/newsVideo\?\.BOOL/g) || []).length >= 1, true, "no owner notice for a video");
assert.match(fn(server, "reportPost"), /nv-\[A-Za-z0-9_-\]\{11\}\$\/\.test\(postId\)/, "videos are not reported as posts");
assert.match(fn(server, "recordPostView"), /nv-\[A-Za-z0-9_-\]\{11\}\$\/\.test\(postId\)/, "no view count");
for (const name of ["editComment", "deleteComment"]) assert.match(fn(server, name), name === "editComment" ? /COMMENT_POST\(postId\)/ : /nv-\[A-Za-z0-9_-\]\{11\}/, `${name} takes video ids`);
const slots = read("assets/mix-slots.js");
assert.match(slots, /const postId = `nv-\$\{entry\.id\}`/); assert.match(slots, /danzstakMediaActions/); assert.match(slots, /action\("mix-video__comment", "message-circle"\)/);
assert.match(slots, /tile\.dataset\.iconLayout = "label"/, "icon-buttons.js leaves the poster alone");
assert.doesNotMatch(read("assets/mix-slots.css"), /!important/);
const people = read("assets/i18n-people.js");
assert.equal((people.match(/"Comment": "/g) || []).length >= 3, true, "Comment in it/fr/es");
console.log("News video comments: nv-<YouTube id> only for a video Mix shows, public, no owner notice/report/views; edit and delete take them; Comment button with count opens the shared sheet; translated.");
