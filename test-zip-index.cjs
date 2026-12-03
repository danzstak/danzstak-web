"use strict";
// The zip table-of-contents reader (owner 2026-12-03: "Some Facebook guys will have a lot more than 2.5 GB of data"):
// lists a zip's files from its directory, pulls one file by slicing (deflated and stored), reads zip64 directories,
// skips folders and locked files, and answers null for a file that isn't a whole zip (the caller then streams it).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const fflate = require("./assets/vendor/fflate-0.8.3.js");

const sandbox = { window: {}, TextDecoder, DataView, Uint8Array, WeakMap, Math, Promise };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "assets/zip-index.js"), "utf8"), sandbox);
const zip = sandbox.window.danzstakZipIndex;

// A zip64 archive written by hand: one stored file whose sizes and offset sit in the zip64 extra field.
function zip64(name, data) {
  const n = new TextEncoder().encode(name), crc = 0, parts = [];
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(45, 4); local.writeUInt16LE(0, 8);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(0xffffffff, 18); local.writeUInt32LE(0xffffffff, 22); local.writeUInt16LE(n.length, 26); local.writeUInt16LE(20, 28);
  const localExtra = Buffer.alloc(20); localExtra.writeUInt16LE(1, 0); localExtra.writeUInt16LE(16, 2); localExtra.writeBigUInt64LE(BigInt(data.length), 4); localExtra.writeBigUInt64LE(BigInt(data.length), 12);
  parts.push(local, Buffer.from(n), localExtra, Buffer.from(data));
  const cdOffset = parts.reduce((s, p) => s + p.length, 0);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(45, 4); central.writeUInt16LE(45, 6);
  central.writeUInt32LE(0xffffffff, 20); central.writeUInt32LE(0xffffffff, 24); central.writeUInt16LE(n.length, 28); central.writeUInt16LE(28, 30); central.writeUInt32LE(0xffffffff, 42);
  const extra = Buffer.alloc(28); extra.writeUInt16LE(1, 0); extra.writeUInt16LE(24, 2); extra.writeBigUInt64LE(BigInt(data.length), 4); extra.writeBigUInt64LE(BigInt(data.length), 12); extra.writeBigUInt64LE(0n, 20);
  parts.push(central, Buffer.from(n), extra);
  const cdSize = central.length + n.length + extra.length, eocd64At = cdOffset + cdSize;
  const eocd64 = Buffer.alloc(56); eocd64.writeUInt32LE(0x06064b50, 0); eocd64.writeBigUInt64LE(44n, 4); eocd64.writeBigUInt64LE(1n, 24); eocd64.writeBigUInt64LE(1n, 32); eocd64.writeBigUInt64LE(BigInt(cdSize), 40); eocd64.writeBigUInt64LE(BigInt(cdOffset), 48);
  const locator = Buffer.alloc(20); locator.writeUInt32LE(0x07064b50, 0); locator.writeBigUInt64LE(BigInt(eocd64At), 8); locator.writeUInt32LE(1, 16);
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(0xffff, 8); eocd.writeUInt16LE(0xffff, 10); eocd.writeUInt32LE(0xffffffff, 12); eocd.writeUInt32LE(0xffffffff, 16);
  parts.push(eocd64, locator, eocd);
  return Buffer.concat(parts);
}

(async () => {
  const posts = JSON.stringify([{ data: [{ post: "Tonight at the Kilowatt" }] }]);
  const photo = new Uint8Array(5000).map((_, i) => i % 251);
  const bytes = fflate.zipSync({
    "your_facebook_activity/posts/your_posts_1.json": [fflate.strToU8(posts), { level: 9 }],
    "your_facebook_activity/posts/media/photo.jpg": [photo, { level: 0 }],
    "your_facebook_activity/messages/": new Uint8Array(0),
    "your_facebook_activity/messages/inbox/a.json": fflate.strToU8("{\"private\":true}")
  });
  const file = new Blob([bytes]);
  const entries = await zip.open(file);
  assert.deepEqual(Array.from(entries, e => e.name).sort(), ["your_facebook_activity/messages/inbox/a.json", "your_facebook_activity/posts/media/photo.jpg", "your_facebook_activity/posts/your_posts_1.json"], "files listed, folders left out");
  assert.equal(await zip.open(file), entries, "the directory is read once per file");
  const postEntry = entries.find(e => /your_posts/.test(e.name));
  assert.equal(postEntry.method, 8); assert.equal(postEntry.originalSize, posts.length);
  assert.equal(new TextDecoder().decode(await zip.extract(file, postEntry, fflate.inflateSync)), posts, "a deflated file comes out whole");
  const photoEntry = entries.find(e => /photo/.test(e.name));
  assert.deepEqual(Array.from(await zip.extract(file, photoEntry, fflate.inflateSync)), Array.from(photo), "a stored file comes out whole");

  const big = new Blob([zip64("your_facebook_activity/posts/your_posts_1.json", fflate.strToU8(posts))]);
  const big64 = await zip.open(big);
  assert.equal(big64.length, 1); assert.equal(big64[0].originalSize, posts.length, "zip64 sizes read from the extra field");
  assert.equal(new TextDecoder().decode(await zip.extract(big, big64[0], fflate.inflateSync)), posts, "a zip64 file comes out whole");

  assert.equal(await zip.open(new Blob([bytes.slice(0, bytes.length - 40)])), null, "a cut-off zip answers null (the caller streams it)");
  assert.equal(await zip.open(new Blob([new Uint8Array(100)])), null, "not a zip");

  // epk-facebook.js reads through the index first and falls back to streaming.
  const reader = fs.readFileSync(path.join(__dirname, "assets/epk-facebook.js"), "utf8");
  assert.match(reader, /danzstakZipIndex/); assert.match(reader, /zip-index\.js/);
  assert.match(fs.readFileSync(path.join(__dirname, "service-worker.js"), "utf8"), /assets\/zip-index\.js/, "offline list");
  console.log("Zip index: lists files from the directory (folders out), pulls deflated and stored files by slicing, reads zip64, null for a broken zip; the Facebook reader uses it first.");
})().catch(error => { console.error(error); process.exit(1); });
