// The Booking Agent is now The Stage (owner 2026-12-17: "Yes just call it the stage", "Get on stage"),
// and DanzStak and Sigmund are never called an agent or an agency ("dont use the word agency", "or agent").
// Sigmund connects artists to clubs; the artists do their own booking.
// This fails if the old product name comes back on any page, dictionary, Help text, guide or Sigmund's copy.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const skipDirs = new Set(["node_modules", "docs", "instructions", "browser-checks", "scripts", "tools", ".git", ".github"]);
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name)); continue; }
    if (/^test-.*\.cjs$/.test(entry.name)) continue;
    if (/\.(html|js|mjs|json)$/.test(entry.name)) files.push(path.join(dir, entry.name));
  }
})(root);

// The old name in every language it was ever written in. A band's own agent (the EPK's team section) is not matched:
// those lines say "Agent |" or "Booking agent" as a role, never the product name with a capital A in a sentence.
const oldNames = [/Booking Agent\b/, /\bagent de booking\b/i, /\bagente de contrataci[oó]n\b/i, /\bagente de booking\b/i, /\bBooking-Agent\b/];
// Headlines that really went out under the old words, kept word for word only so Sigmund can recognise a pickup that
// prints them (press-results.mjs PRESS_RELEASES, data/press/*-sent.json). They are records of what was sent, not copy,
// and nothing shows them to a member. Only these exact strings pass; the old name anywhere else still fails.
const sentHeadlines = ["DanzStak Opens Sigmund, Its Booking Agent Tool and Music Business Assistant, to Other AI Apps"];
const problems = [];
for (const file of files) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((raw, index) => {
    let line = raw.replace(/(^|[^:"'\\])\/\/.*$/, "$1"); // code comments may quote the owner's old words
    for (const headline of sentHeadlines) line = line.split(headline).join("");
    for (const pattern of oldNames) if (pattern.test(line)) problems.push(`${path.relative(root, file)}:${index + 1} ${pattern}`);
  });
}
assert.deepStrictEqual(problems, [], `The Booking Agent is The Stage now; old name found:\n${problems.join("\n")}`);

// The Stage reads in each member's language.
const i18n = fs.readFileSync(path.join(root, "assets/i18n.js"), "utf8");
const music = fs.readFileSync(path.join(root, "assets/i18n-music.js"), "utf8");
for (const [word, label] of [["Il Palco", "Italian"], ["La Scène", "French"], ["El Escenario", "Spanish"]]) {
  assert.ok(i18n.includes(`"The Stage":"${word}"`), `${label}: The Stage must read ${word} in the menu`);
  assert.ok(music.includes(`"The Stage": "${word}"`), `${label}: The Stage must read ${word} in Music HQ`);
}
for (const [word, label] of [["Sali sul palco", "Italian"], ["Monte sur scène", "French"], ["Sube al escenario", "Spanish"]]) {
  assert.ok(i18n.includes(`"Get on stage":"${word}"`), `${label}: Get on stage must read ${word}`);
}
const booking = fs.readFileSync(path.join(root, "booking.html"), "utf8");
assert.match(booking, /<title>The Stage \| DanzStak<\/title>/, "the page is titled The Stage");
assert.match(booking, /<p class="eyebrow">The Stage · Get on stage<\/p>/, "the page says Get on stage");

// Sigmund never calls himself or DanzStak an agent; he connects artists to clubs and they book.
const sigmund = fs.readFileSync(path.join(root, "infrastructure/auth-api/sigmund.mjs"), "utf8");
assert.ok(!/best booking agent/i.test(sigmund), "Sigmund's rules must not make him a booking agent");
assert.match(sigmund, /Never call yourself or DanzStak an agent or an agency/, "Sigmund's rules say he is never an agent");

console.log(`No-agent words check passed: ${files.length} files, The Stage in en/it/fr/es.`);
