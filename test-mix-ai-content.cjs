"use strict";
// "AI content" on Mix posts (owner 31 Dec 2026: "if someone posts a picture that looks ai i want an ai label in the post
// similar to facebook", "see how it says ai content"). The label comes from the photo file's own AI markers or the poster's
// box, never a guess; it leads the line under the name.
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const { aiMarked, aiMarkedMedia, HEAD_BYTES } = await import("./infrastructure/auth-api/ai-media-markers.mjs");
  const jpeg = body => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), Buffer.from(body, "latin1"), Buffer.alloc(2000, 7)]);
  // XMP from an AI tool, and from a phone's AI edit
  assert.equal(aiMarked(jpeg('<x:xmpmeta><rdf:Description Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>')), true, "made with AI");
  assert.equal(aiMarked(jpeg('<Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType>')), true, "a photo with AI parts");
  // C2PA content credentials carry the same words inside their manifest
  assert.equal(aiMarked(jpeg("jumb\0c2pa\0c2pa.actions\0digitalSourceType\0http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia")), true, "content credentials");
  // Stable Diffusion PNG settings
  assert.equal(aiMarked(Buffer.from("\x89PNG\r\n\x1a\n....tEXtparameters\0a dj on stage\nNegative prompt: blurry\nSteps: 30, Sampler: Euler a, CFG scale: 7", "latin1")), true, "Automatic1111");
  assert.equal(aiMarked(Buffer.from('\x89PNG\r\n\x1a\n....tEXtprompt\0{"3": {"inputs": {}, "class_type": "KSampler"}}', "latin1")), true, "ComfyUI");
  // a camera photo, a camera photo with content credentials but no AI, and words in a caption are not marks
  assert.equal(aiMarked(jpeg("Exif\0\0MM\0*Canon EOS R6")), false, "a camera photo");
  assert.equal(aiMarked(jpeg("jumb\0c2pa\0c2pa.actions\0c2pa.created\0digitalSourceType\0http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture")), false, "a camera's own credentials");
  assert.equal(aiMarked(jpeg("<dc:description>Steps from the stage, photo by Ana</dc:description>")), false, "a caption");
  assert.equal(aiMarked(null), false);
  // reading: the start of every file, the end of a large PNG; a read that fails gives no label
  const ranges = [];
  const read = files => async (key, range) => { ranges.push([key, range]); return files[key]?.[range.startsWith("bytes=-") ? "tail" : "head"] ?? null; };
  assert.equal(await aiMarkedMedia("a.jpg", read({ "a.jpg": { head: jpeg("trainedAlgorithmicMedia") } })), true);
  assert.equal(await aiMarkedMedia("b.png", read({ "b.png": { head: Buffer.alloc(HEAD_BYTES), tail: Buffer.from("caBX c2pa trainedAlgorithmicMedia") } })), true, "a large PNG's credentials at its end");
  assert.deepEqual(ranges.at(-1), ["b.png", "bytes=-524288"]);
  assert.equal(await aiMarkedMedia("c.jpg", async () => { throw new Error("gone"); }), false, "a failed read is no label");

  // the server keeps the poster's mark and the file's mark apart and sends either as aiContent
  const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(api, /const aiContent = data\.aiContent === true && !sharedSource;/);
  assert.match(api, /aiDetected = \(await Promise\.all\(\[mediaKey, \.\.\.moreMediaKeys\]\.map\(key => aiMarkedMedia\(key, readMediaRange\)\)\)\)\.some\(Boolean\);/, "every photo of the post is read");
  assert.match(api, /\.\.\.\(aiContent \? \{ aiContent: \{ BOOL: true \} \} : \{\}\),\s*\.\.\.\(aiDetected \? \{ aiDetected: \{ BOOL: true \} \} : \{\}\)/);
  assert.match(api, /aiContent: item\.aiContent\?\.BOOL === true \|\| item\.aiDetected\?\.BOOL === true,/, "the feed gets the label");
  assert.match(api, /Range: range/, "only part of the file is read");

  // the composer sends the poster's box, and the feed shows the label first in the line under the name
  const feed = fs.readFileSync("feed.html", "utf8"), photos = fs.readFileSync("assets/post-photos.js", "utf8");
  assert.match(feed, /\.\.\.\(selectedMedia\?\.aiChoice\?\.value\(\) \? \{ aiContent: true \} : \{\}\)/);
  assert.match(feed, /danzstakPostPhotos\?\.aiLabel\?\.\(article, post\.aiContent === true\)/);
  assert.match(feed, /danzstakPostPhotos\?\.aiLabel\?\.\(feed\.firstElementChild, savedPost\.aiContent === true\)/);
  assert.match(photos, /mark\.className = "post-ai-label ds-post-head__ai"; mark\.textContent = t\("AI content"\);\s*meta\.prepend\(mark\);/);
  assert.match(fs.readFileSync("assets/feed-enhancements.js", "utf8"), /const aiChoice = kind === "image" \? window\.danzstakPostPhotos\?\.aiChoice\?\.\(\) : null;/);
  console.log("Mix AI content: file markers or the poster's box, never a guess; shown first under the name.");
})().catch(error => { console.error(error); process.exit(1); });
