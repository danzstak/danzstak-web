#!/usr/bin/env node
"use strict";
// Builds the Chrome Web Store zip of Sigmund's extension: only the files it runs, manifest.json at the top.
//   node scripts/build-sigmund-extension.cjs            -> dist/sigmund-extension-<version>.zip
// The same files always give the same zip. Nothing is uploaded: the owner does that in the store's dashboard.
const crypto = require("node:crypto"), fs = require("node:fs"), path = require("node:path");
const FILES = ["manifest.json", "agreed.js", "background.js", "list.js", "facts.js", "handoff.js", "opener.js", "consent.js", "welcome.html", "popup.html", "popup.css", "popup.js", "popup-form.js", "popup-gig.js", "popup-page.js", "popup-press.js", "popup-message.js", "popup-pagebox.js", "pagebox.js", "readpost.js", "chat.js", "gig.js", "mypage.js", "press.js", "adapters.js", "sites.js", "match.js", "form.js", "works.js", "desk.js", "panel.html", "panel.js", "posts.html", "posts.js", "icons/logo.png", "icons/16.png", "icons/32.png", "icons/48.png", "icons/128.png"];
function build() {
  const { zipSync } = require("../assets/vendor/fflate-0.8.3.js"), folder = path.join(__dirname, "..", "extensions", "sigmund"), { version } = JSON.parse(fs.readFileSync(path.join(folder, "manifest.json"), "utf8"));
  const zip = Buffer.from(zipSync(Object.fromEntries(FILES.map(file => [file, new Uint8Array(fs.readFileSync(path.join(folder, file)))])), { level: 9, mtime: new Date(2026, 0, 1) }));
  const out = path.join(__dirname, "..", "dist", `sigmund-extension-${version}.zip`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, zip);
  return { out, bytes: zip.length, sha256: crypto.createHash("sha256").update(zip).digest("hex") };
}
module.exports = { FILES, build };
if (require.main === module) { const { out, bytes, sha256 } = build(); console.log(`${out}\n${FILES.length} files, ${bytes} bytes, sha256 ${sha256}`); }
