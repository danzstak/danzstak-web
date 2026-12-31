"use strict";
// GROWTH part 2 (owner 2026-12-06): "Made with DanzStak · build your EPK free" at the foot of every public EPK (→ ?src=epk,
// in the visitor's language) and of every booking pitch email (→ ?src=pitch), after the artist's words, never inside them.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");

(async () => {
  const { pitchFooter, madeWithPitchLine, MADE_WITH_PITCH_LINK } = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/made-with.mjs")).href);
  assert.equal(MADE_WITH_PITCH_LINK, "https://danzstak.com/?src=pitch");
  const footer = pitchFooter({ artistName: "Eroticon", venueName: "Club X", verified: true });
  assert.ok(footer.startsWith("Sent by Eroticon using DanzStak Tour Manager.\nVerified artist on DanzStak.\nVenue: Club X\n"), "the existing footer is unchanged");
  assert.ok(footer.endsWith(`\n\n${madeWithPitchLine()}`), "the line comes last, after DanzStak's footer");
  assert.match(madeWithPitchLine(), /^Made with DanzStak · build your EPK free: https:\/\/danzstak\.com\/\?src=pitch$/);
  assert.doesNotMatch(pitchFooter({ artistName: "A", venueName: "B" }), /Verified artist/);

  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /import \{ pitchFooter, replyFooter \} from "\.\/made-with\.mjs";/);
  const send = index.slice(index.indexOf("sendBookingEmail: async"), index.indexOf("sendBookingReply: async"));
  assert.match(send, /Data: `\$\{message\}\\n\\n\$\{pitchFooter\(\{ artistName, venueName, verified, language \}\)\}`/, "the pitch email is the artist's words, then the footer");
  const reply = index.slice(index.indexOf("sendBookingReply: async"), index.indexOf("sendBookingReply: async") + 1500);
  assert.doesNotMatch(reply, /pitchFooter|src=pitch/, "replies in a thread carry no extra line");

  const js = read("assets/made-with.js"), html = read("epk.html"), epk = read("assets/epk.js"), sw = read("service-worker.js");
  for (const words of ["Made with DanzStak", "build your EPK free", "Fatto con DanzStak", "crea il tuo EPK gratis", "Fait avec DanzStak", "crée ton EPK gratuitement", "Hecho con DanzStak", "crea tu EPK gratis"]) assert.ok(js.includes(words), `words: ${words}`);
  assert.match(js, /\/\?src=\$\{encodeURIComponent\(source\)\}/);
  assert.match(js, /after\.after\(line\)/, "the line goes after the EPK, never inside it");
  assert.match(html, /assets\/made-with\.js\?v=\d+/); assert.match(html, /assets\/made-with\.css\?v=\d+/);
  assert.ok(html.indexOf("made-with.js") < html.indexOf("assets/epk.js"), "loaded before the EPK script");
  assert.match(epk, /if \(!versionId\) window\.danzstakMadeWith\?\.add\(preview, "epk"\)/);
  assert.ok(!read("assets/epk-8x10.js").includes("made-with"), "never in the 8x10");
  for (const file of ["/assets/made-with.js", "/assets/made-with.css"]) assert.ok(sw.includes(`"${file}"`), `offline list: ${file}`);
  assert.ok(read(".github/workflows/review.yml").includes("epk-made-with.cjs"), "browser check runs in CI");
  console.log("Made with DanzStak: pitch footer line with src=pitch, EPK foot line in four languages with src=epk, wired and offline.");
})().catch(error => { console.error(error); process.exit(1); });
