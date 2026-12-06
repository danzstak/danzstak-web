"use strict";
// The bumper intro on AI-assisted EPKs (owner 2026-12-03: "a stinger intro to the ai assisted epks"). Only the server
// marks an EPK as AI-assisted, from the account's AI EPK purchase record: the page can never set it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const { cleanEpk } = await import("./infrastructure/auth-api/index.mjs");
  const kit = cleanEpk({ artistName: "Night Shift", aiBuilt: true, bookingEmail: "book@example.com" });
  assert.ok(kit, "a plain kit is kept");
  assert.equal(kit.aiBuilt, undefined, "cleanEpk never takes aiBuilt from the page");
  const source = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/index.mjs"), "utf8");
  const sets = source.match(/kit\.aiBuilt\s*=\s*true/g) || [];
  assert.equal(sets.length, 1, "aiBuilt is set in one place");
  assert.match(source, /AI_EPK#CREDITS[\s\S]{0,200}purchasedBuilds[\s\S]{0,120}kit\.aiBuilt = true/, "only from a bought (or owner-given) AI EPK");
  const player = fs.readFileSync(path.join(__dirname, "assets/epk-stinger.js"), "utf8");
  assert.match(player, /if \(!kit\?\.aiBuilt/, "the page plays it only when the server marked the EPK");
  assert.match(player, /prefers-reduced-motion: reduce/, "never with reduce motion");
  const html = fs.readFileSync(path.join(__dirname, "epk.html"), "utf8"), sw = fs.readFileSync(path.join(__dirname, "service-worker.js"), "utf8");
  for (const file of ["assets/epk-stinger.js", "assets/epk-stinger.css"]) { assert.ok(html.includes(file), `epk.html loads ${file}`); assert.ok(sw.includes(file), `offline list has ${file}`); }
  console.log("test-epk-stinger: ok");
})().catch(error => { console.error(error); process.exit(1); });
