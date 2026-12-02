"use strict";
// The artist's own EPK for booking (owner 2026-12-02: "Users also should be able to upload their own epk to use in the
// booking agent"): a PDF they upload or an https link to an EPK elsewhere stands in for the photo, bio, music and live
// checks; the name, a booking contact and publishing still count, so every club still gets its own tracked DanzStak link.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const { epkGate } = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/booking-pipeline.mjs")).href);
  const { cleanEpk } = await import("./infrastructure/auth-api/index.mjs");
  const gate = (kit, published = true) => epkGate({ plan: { S: JSON.stringify(kit) }, published: { BOOL: published } });
  const bare = { artistName: "Night Shift", bookingEmail: "book@example.com" };
  assert.deepEqual(gate(bare).missing.length > 0, true, "a bare kit isn't ready");
  const pdf = { ...bare, media: [{ role: "epk-pdf", public: true, key: "x" }] };
  assert.deepEqual(gate(pdf).missing, [], "an uploaded EPK PDF covers photo, bio, music and live");
  assert.deepEqual(gate({ ...bare, ownEpkUrl: "https://nightshift.bandzoogle.com/epk" }).missing, [], "so does a link to an EPK elsewhere");
  assert.ok(gate({ ...bare, ownEpkUrl: "http://insecure.example" }).missing.length > 0, "only https links");
  assert.ok(gate({ ...bare, media: [{ role: "epk-pdf", public: false }] }).missing.length > 0, "a private PDF doesn't count");
  assert.ok(gate({ artistName: "Night Shift", ownEpkUrl: "https://x.example/epk" }).missing.length > 0, "a booking contact still counts");
  assert.equal(gate(pdf, false).published, false, "publishing still counts");
  // The server keeps an https link only, and the new file kind.
  assert.equal(cleanEpk({ artistName: "A", ownEpkUrl: "https://x.example/epk" }).ownEpkUrl, "https://x.example/epk");
  assert.equal(cleanEpk({ artistName: "A", ownEpkUrl: "javascript:alert(1)" }).ownEpkUrl, "");
  const server = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(server, /const epkMediaRoles = new Set\(\[[^\]]*"epk-pdf"/);
  // The builder offers it first: upload slot (PDF) and the link field.
  const page = fs.readFileSync("epk.html", "utf8");
  assert.match(page, /data-rider-slot="epk-pdf"[^]*?accept="application\/pdf"/);
  assert.match(page, /id="ownEpkUrl" type="url"/);
  console.log("Own EPK for booking: an uploaded PDF or an https link to an EPK elsewhere stands in for photo, bio, music and live; name, contact and publishing still count; https only.");
})().catch(error => { console.error(error); process.exit(1); });
