#!/usr/bin/env node
"use strict";
// Builds the Chrome Web Store zip of Sigmund's extension: only the files it runs, manifest.json at the top.
//   node scripts/build-sigmund-extension.cjs            -> dist/sigmund-extension-<version>.zip
//   node scripts/build-sigmund-extension.cjs --store    -> dist/sigmund-chrome-store-<version>.zip, the one to upload: without the whole job and the
//     posts beside a Facebook Page, which only DanzStak's own accounts have until the paid version is on sale, and without the permissions for them.
// The same files always give the same zip. Nothing is uploaded: the owner does that in the store's dashboard.
const crypto = require("node:crypto"), fs = require("node:fs"), path = require("node:path");
const FILES = ["manifest.json", "agreed.js", "background.js", "list.js", "facts.js", "handoff.js", "opener.js", "consent.js", "welcome.html", "popup.html", "popup.css", "popup.js", "ask.js", "talk.js", "update.js", "popup-form.js", "popup-gig.js", "popup-page.js", "popup-press.js", "popup-message.js", "popup-pagebox.js", "pagebox.js", "readpost.js", "chat.js", "gig.js", "mypage.js", "press.js", "adapters.js", "sites.js", "match.js", "form.js", "keep.js", "sheet-form.js", "works.js", "hands.js", "desk.js", "panel.html", "panel.js", "drive.html", "drive.js", "posts.html", "posts.js", "icons/logo.png", "icons/16.png", "icons/32.png", "icons/48.png", "icons/128.png"];
const NOT_IN_STORE = ["opener.js", "readpost.js", "sheet-form.js", "works.js", "hands.js", "panel.html", "panel.js", "drive.html", "drive.js", "posts.html", "posts.js", "icons/logo.png"], STORE_FILES = FILES.filter(file => !NOT_IN_STORE.includes(file));
function forStore(file, bytes) {
  if (file === "manifest.json") {
    const manifest = JSON.parse(bytes.toString("utf8")); delete manifest.optional_host_permissions; manifest.permissions = manifest.permissions.filter(name => !["sidePanel", "debugger"].includes(name));
    manifest.content_scripts = manifest.content_scripts.filter(script => !script.js.includes("opener.js"));
    return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
  }
  // Its own number: the store's text is shorter, so members are asked again on the day the jobs come to it.
  if (file === "agreed.js") { const text = bytes.toString("utf8"), changed = text.replace(/VERSION = (\d+)/, "VERSION = 1$1"); if (changed === text) throw new Error("agreed.js has no VERSION"); return Buffer.from(changed); }
  return bytes;
}
// The full copy opens the chat beside the page on a press of his icon (background.js). The manifest's small window would win again after every restart of Chrome, so it isn't named there.
function forFull(file, bytes) { if (file !== "manifest.json") return bytes; const manifest = JSON.parse(bytes.toString("utf8")); delete manifest.action.default_popup; return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`); }
// No key or token ever goes in a zip: every file is read for the shapes the morning security check looks for (sigmund-security.mjs), and one found
// stops the build. It names the file and the kind, never the value; when the shapes can't be read, nothing is built.
function keyShapes() {
  const rules = fs.readFileSync(path.join(__dirname, "..", "infrastructure", "auth-api", "sigmund-security.mjs"), "utf8"), list = rules.match(/export const KEY_PATTERNS = Object\.freeze\((\[[\s\S]*?\n\])\);/);
  const shapes = list ? Function(`return ${list[1]}`)() : []; if (shapes.length < 9) throw new Error("The key shapes couldn't be read, so nothing was built."); return shapes;
}
function noKeys(files) {
  const shapes = keyShapes(), found = Object.entries(files).flatMap(([file, bytes]) => shapes.filter(([, shape]) => shape.test(Buffer.from(bytes).toString("latin1"))).map(([kind]) => `${file} (${kind})`));
  if (found.length) throw new Error(`Not built, a key is in: ${found.join(", ")}`); return files;
}
function build({ store = false } = {}) {
  const { zipSync } = require("../assets/vendor/fflate-0.8.3.js"), folder = path.join(__dirname, "..", "extensions", "sigmund"), { version } = JSON.parse(fs.readFileSync(path.join(folder, "manifest.json"), "utf8"));
  const zip = Buffer.from(zipSync(noKeys(Object.fromEntries((store ? STORE_FILES : FILES).map(file => { const bytes = fs.readFileSync(path.join(folder, file)); return [file, new Uint8Array(store ? forStore(file, bytes) : forFull(file, bytes))]; }))), { level: 9, mtime: new Date(2026, 0, 1) }));
  const out = path.join(__dirname, "..", "dist", `sigmund-${store ? "chrome-store" : "extension"}-${version}.zip`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, zip);
  return { out, bytes: zip.length, sha256: crypto.createHash("sha256").update(zip).digest("hex") };
}
module.exports = { FILES, STORE_FILES, build, noKeys };
if (require.main === module) { const { out, bytes, sha256 } = build({ store: process.argv.includes("--store") }); console.log(`${out}\n${(process.argv.includes("--store") ? STORE_FILES : FILES).length} files, ${bytes} bytes, no keys or tokens in them, sha256 ${sha256}`); }
