"use strict";
// Found live 2026-12-23: Sigmund said "couldn't open that page" for every press kit made on DanzStak, because the page is
// drawn in the browser. He reads the published kit itself; private and unpublished kits, emails and phones never reach him.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const E = await import("./infrastructure/auth-api/epk-words.mjs");
  for (const [url, id] of [["https://danzstak.com/e/eroticon-epk2", "eroticon-epk2"], ["https://www.danzstak.com/e/abc/", "abc"], ["https://danzstak.com/epk.html?id=abc-1", "abc-1"], ["https://danzstak.com/e/abc#token=" + "a".repeat(64), ""], ["https://danzstak.com/epk.html?share=abc", ""], ["https://danzstak.com.evil.example/e/abc", ""], ["https://danzstak.com/feed.html", ""], ["https://band.example/e/abc", ""], ["nope", ""]]) assert.equal(E.danzstakEpkId(url), id, url);
  const kit = { artistName: "Night Shift", hometown: "Oakland", shortPitch: "Fast punk.", bio: "Since 2019. Write to us@band.example.", releases: ["Signal Lost, LP, 2024"], musicLinks: [{ label: "Signal Lost", url: "https://nightshift.bandcamp.com/album/x" }], media: [{ role: "press-photo", url: "https://cdn.example/secret-signed" }], bookingName: "Ana", bookingEmail: "ana@band.example", bookingPhone: "+15550000" };
  const text = E.epkWords(kit);
  assert.match(text, /Night Shift[\s\S]*Fast punk[\s\S]*Signal Lost, LP, 2024[\s\S]*nightshift\.bandcamp\.com[\s\S]*1 press photo[\s\S]*a name, an email, a phone/);
  assert.doesNotMatch(text, /@band|5550000|secret-signed/, "no email, phone or signed link"); assert.match(text, /Not on this kit: press quotes/);
  const asked = [], read = E.withDanzstakEpks(async url => { asked.push(url); return { ok: true, text: "web" }; }, async id => id === "night-shift" ? kit : null);
  assert.match((await read("https://danzstak.com/e/night-shift")).text, /Night Shift/); assert.equal((await read("https://danzstak.com/e/not-published")).ok, false);
  assert.equal((await read("https://band.example/epk")).text, "web"); assert.deepEqual(asked, ["https://band.example/epk"], "only other sites are opened as pages");
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /readPage: withDanzstakEpks\(safeFetchPage\([^)]*\), publishedKit\)/);
  console.log("Sigmund reads press kits made on DanzStak: the published words, never a private kit, an email, a phone or a signed link.");
})().catch(error => { console.error(error); process.exit(1); });
