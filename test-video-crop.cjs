"use strict";
// Video framing (owner 2026-12-02: a Google collage video with black above and below "should be cropped … to maintain
// the look"). The server keeps a video post's picture box only in its one safe shape, set once by the author's phone.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const { cleanMediaCrop } = await import("./infrastructure/auth-api/media-crop.mjs");
  assert.equal(cleanMediaCrop("none"), "none");
  assert.equal(cleanMediaCrop("0,0.3437,1,0.3188"), "0,0.3437,1,0.3188", "a wide picture in a tall video");
  assert.equal(cleanMediaCrop("0.1,0,0.8,1"), "0.1,0,0.8,1", "bars at the sides");
  for (const bad of ["", null, undefined, "0,0,1", "0,0,1,1,1", "0,0.5,1,0.6", "0,0,0.1,1", "-0.1,0,1,1", "0,0,1.2,1", "0,0,1,0.12345", "a,b,c,d", "0, 0, 1, 1", { x: 0 }])
    assert.equal(cleanMediaCrop(bad), undefined, `refused: ${JSON.stringify(bad)}`);

  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /import \{ cleanMediaCrop \} from "\.\/media-crop\.mjs"/);
  assert.match(index, /mediaCrop: cleanMediaCrop\(item\.mediaCrop\?\.S\)/, "posts carry their box");
  assert.match(index, /if \(found\.Item\.mediaCrop\?\.S\) return \{ statusCode: 200, headers, body: JSON\.stringify\(\{ updated: false \}\) \}/, "set once");
  assert.match(index, /found\.Item\.mediaType\?\.S !== "video" \|\| found\.Item\.sharedPostId\?\.S \|\| crop === undefined/, "videos of the author's own posts only");

  // The browser half agrees with the server on what a box may be.
  global.window = global; global.location = { href: "https://danzstak.com/" }; global.document = { querySelectorAll: () => [] }; global.addEventListener = () => {};
  require("./assets/video-crop.js");
  const { parse } = global.danzstakVideoCrop;
  assert.deepEqual(parse("0,0.3437,1,0.3188"), { x: 0, y: 0.3437, w: 1, h: 0.3188 });
  for (const bad of ["none", "", "0,0.5,1,0.6", "0,0,0.1,1", "0,0,1,1"]) assert.equal(parse(bad), null, `browser refuses ${bad}`);

  for (const page of ["feed.html", "profile.html"]) {
    const html = fs.readFileSync(page, "utf8");
    assert.ok(html.indexOf("assets/video-crop.js") > 0 && html.indexOf("assets/video-crop.js") < html.indexOf("assets/media-fit.js"), `${page} loads video-crop.js before media-fit.js`);
  }
  assert.match(fs.readFileSync("service-worker.js", "utf8"), /"\/assets\/video-crop\.js"/);
  // Mix loads the bar finder before the script that uses it (22 Dec 2026: on some loads it came too late and nothing was trimmed).
  { const mix = require("node:fs").readFileSync("feed.html", "utf8"); require("node:assert/strict").ok(mix.indexOf("assets/photo-trim.js") < mix.indexOf("assets/post-poster.js"), "photo-trim.js loads first"); }
  console.log("video crop tests passed");
})().catch(error => { console.error(error); process.exit(1); });
