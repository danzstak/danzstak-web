"use strict";
// Owner 2026-12-08: "the 8x10 should load a copy of the orig at a lesser res to load fast", "so its not loading this fat
// image". Each EPK picture can carry a small display copy (displayKey): the page shows it, Download and the 8x10 print use
// the original. The server keeps the copy only when it belongs to the same owner and is a JPEG, signs it as displayUrl,
// and removes it with its picture.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
(async () => {
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const start = index.indexOf("const epkMediaRoles = new Set("), end = index.indexOf("const EPK_DISPLAY_MAX_BYTES");
  assert.ok(start > 0 && end > start);
  const context = { console, structuredClone, URL, cleanTownLook: () => null };
  vm.createContext(context);
  vm.runInContext(`${index.slice(start, end)}; this.cleanEpk = cleanEpk;`, context);
  const owner = "a".repeat(24), id = n => `epk/${owner}/${String(n).repeat(8)}-1111-2222-3333-444444444444.jpg`;
  const other = `epk/${"b".repeat(24)}/11111111-1111-2222-3333-444444444444.jpg`;
  const kit = media => context.cleanEpk({ artistName: "Night Shift", media }, owner);
  const one = kit([{ key: id(1), displayKey: id(2), role: "press-photo", name: "Band", width: 4000, height: 3000 }]).media[0];
  assert.equal(one.displayKey, id(2), "a display copy of the same owner is kept");
  assert.deepEqual([one.width, one.height], [4000, 3000], "the original's size in pixels is kept");
  assert.equal(kit([{ key: id(1), displayKey: other, role: "press-photo", name: "Band" }]).media[0].displayKey, undefined, "another owner's file is never a display copy");
  assert.equal(kit([{ key: id(1), displayKey: id(1), role: "press-photo", name: "Band" }]).media[0].displayKey, undefined, "a picture is not its own copy");
  assert.equal(kit([{ key: id(1), displayKey: id(2).replace(".jpg", ".png"), role: "press-photo", name: "Band" }]).media[0].displayKey, undefined, "the copy is a JPEG");
  assert.equal(kit([{ key: id(1).replace(".jpg", ".pdf"), displayKey: id(2), role: "epk-pdf", name: "Kit" }]).media[0].displayKey, undefined, "only pictures have a copy");
  const odd = kit([{ key: id(1), role: "press-photo", name: "Band", width: -4, height: "3000" }]).media[0];
  assert.equal(odd.width, undefined, "a size that is not a whole number is dropped");

  assert.match(index, /if \(item\.displayKey\) view\.displayUrl = signedMediaUrl\(item\.displayKey, expires\);/, "the copy is signed for the page");
  assert.match(index, /function epkItemKeys\(item\) \{ return \[item\?\.key \|\| "", item\?\.displayKey \|\| ""\]; \}/);
  assert.match(index, /function epkMediaKeysOf\(kit\) \{ return \[\.\.\.new Set\(\(kit\?\.media \|\| \[\]\)\.flatMap\(epkItemKeys\)/, "the copy counts as the EPK's file (kept, and removed with it)");
  assert.equal((index.match(/\(previousKit\.media \|\| \[\]\)\.flatMap\(epkItemKeys\)/g) || []).length, 2, "deleting or replacing a picture removes its copy too");
  assert.match(index, /else delete item\.displayKey;/, "a missing copy is dropped, never fails the save");
  assert.match(fs.readFileSync("infrastructure/auth-api/epk-search.mjs", "utf8"), /photoKey: photo\?\.displayKey \|\| photo\?\.key/, "Mix cards use the small copy");

  const epk = fs.readFileSync("assets/epk.js", "utf8");
  assert.match(epk, /const DISPLAY_LONGEST = 1200;/);
  assert.match(epk, /if \(longest <= 4000 && file\.size <= 10 \* 1024 \* 1024\) return file;/, "originals are kept up to 4000 px for the print");
  assert.match(epk, /const shownOf = item => imageSource\(item\?\.displayUrl \|\| item\?\.url \|\| item\?\.previewUrl\);/, "the page shows the small copy");
  assert.match(epk, /full: imageSource\(item\.url \|\| item\.previewUrl\) \|\| shownOf\(item\)/, "the 8x10 gets the original");
  assert.match(epk, /media: epkMedia\.map\(\(\{url,previewUrl,displayUrl,downloadUrl,\.\.\.item\}\)/, "signed links are never saved into the EPK");
  const sheet = fs.readFileSync("assets/epk-8x10.js", "utf8");
  assert.equal((sheet.match(/loaded\(p\.photo\.full \|\| p\.photo\.src\)/g) || []).length, 2, "the print draws the original photo");
  assert.equal((sheet.match(/loaded\(p\.logo\.full \|\| p\.logo\.src\)/g) || []).length, 2, "and the original logo");
  console.log("EPK display copies: ok");
})().catch(error => { console.error(error); process.exit(1); });
