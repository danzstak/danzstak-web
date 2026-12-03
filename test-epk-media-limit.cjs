"use strict";
// Owner 2026-12-02 ("lost images"): the server kept the first 40 EPK files and silently dropped the rest; an AI build alone
// adds up to 60 pictures plus covers. Now an EPK holds up to 150 files and more is refused with a plain line, never cut.
// Also the big numbers: one short figure each ("4 states; 8 countries" broke the band).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const clean = index.slice(index.indexOf("function cleanEpk("), index.indexOf("const look = new Set([\"techno\""));
  assert.doesNotMatch(clean, /data\.media\.slice\(0, 40\)|list\(rawMedia, 40/, "files are never cut at 40");
  assert.match(index, /const EPK_MEDIA_MAX = 150;/);
  assert.match(clean, /if \(Array\.isArray\(data\.media\) && data\.media\.length > EPK_MEDIA_MAX\) return null;/, "more than the limit is refused, not cut");
  assert.match(index, /An EPK holds up to \$\{EPK_MEDIA_MAX\} files\. Remove some in Press files, then save\./, "the member is told why");
  const { shortFigure } = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);
  for (const good of ["15+", "650+", "2.5M", "40%", "$3k", "1,200", "12"]) assert.equal(shortFigure(good), true, good);
  for (const bad of ["4 states; 8 countries", "lots", "25 years", "", "12345678901"]) assert.equal(shortFigure(bad), false, bad);
  const imp = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-import.mjs")).href);
  const kit = imp.cleanImport({ stats: [{ value: "15+", label: "Years touring" }, { value: "4 states; 8 countries", label: "Studio locations" }] });
  assert.deepEqual(kit.stats, [{ value: "15+", label: "Years touring" }], "imports keep only short figures");
  const booker = fs.readFileSync("assets/epk-booker.js", "utf8");
  assert.match(booker, /number\.dataset\.size = item\.value\.length > 9 \? "long" : item\.value\.length > 5 \? "mid" : "";/, "a longer figure gets smaller type");
  assert.doesNotMatch(fs.readFileSync("assets/epk-booker.css", "utf8"), /\.epk-numbers dd\{[^}]*overflow-wrap:anywhere/, "a figure is never split mid-word");
  console.log("EPK media limit and short figures: ok");
})().catch(error => { console.error(error); process.exit(1); });
