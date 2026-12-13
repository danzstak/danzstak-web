"use strict";
// Picture-book guides in Help (docs/tasks/48-how-to-guides.md; owner 2026-12-13: "the screenshots in the how to book
// yourself", then "make one"). Checks every guide in assets/guides/<id>/steps.js:
// - each step has its picture (a small WebP of the phone screen), an orange ring inside the picture and one line in
//   en/it/fr/es, translated, with no email address or phone number in it;
// - no picture is left over without a step;
// - the prices the pictures show are still what the code charges (a price change means new pictures);
// - Help loads the player and every guide, lists them under "Show me how" in all four languages, and they work offline.
// The pictures themselves were read by eye before they were added: the addresses on screen are blurred (see the PR).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
const LANGS = ["en", "it", "fr", "es"];

(async () => {
  global.window = {};
  const folder = path.join(__dirname, "assets", "guides");
  const ids = fs.readdirSync(folder).filter(name => fs.statSync(path.join(folder, name)).isDirectory());
  assert.ok(ids.includes("book-a-show"), "the Book a show yourself guide is there");
  for (const id of ids) require(path.join(folder, id, "steps.js"));
  const guides = window.danzstakGuides;
  assert.deepEqual(Object.keys(guides).sort(), [...ids].sort(), "each folder has one guide, named after the folder");

  const ADDRESS = /[\w.+-]+@[\w-]+\.[\w.]+|@/;
  const PHONE = /\+?\d[\d ().-]{7,}\d/;
  for (const id of ids) {
    const guide = guides[id];
    assert.equal(guide.id, id);
    assert.ok(Number.isInteger(guide.version) && guide.version >= 1, `${id}: a picture version for ?v=`);
    assert.match(guide.taken, /^\d{4}-\d{2}-\d{2}$/, `${id}: the day the pictures were taken`);
    assert.ok(require("./tools/ui-kit/icons.json").icons.includes(guide.icon), `${id}: its icon is in the sprite`);
    for (const lang of LANGS) {
      assert.ok(guide.title[lang] && guide.sub[lang], `${id}: title and subtitle in ${lang}`);
      if (lang !== "en") assert.notEqual(guide.title[lang], guide.title.en, `${id}: the title is translated into ${lang}`);
    }
    assert.ok(guide.steps.length >= 3 && guide.steps.length <= 24, `${id}: a picture book, not a slideshow (${guide.steps.length} steps)`);
    const files = fs.readdirSync(path.join(folder, id)).filter(name => name !== "steps.js");
    assert.deepEqual(files.sort(), guide.steps.map(step => step.image).sort(), `${id}: every picture is a step and every step has its picture`);
    guide.steps.forEach((step, index) => {
      const where = `${id} step ${index + 1}`;
      assert.match(step.image, /^\d{2}\.webp$/, `${where}: numbered WebP`);
      const picture = fs.readFileSync(path.join(folder, id, step.image));
      assert.equal(picture.toString("ascii", 0, 4), "RIFF", `${where}: a WebP file`);
      assert.equal(picture.toString("ascii", 8, 12), "WEBP", `${where}: a WebP file`);
      assert.ok(picture.length < 120 * 1024, `${where}: under 120 KB for a slow connection (${picture.length})`);
      // VP8 (lossy) keeps the size at byte 26; the player draws every picture at 600x1298.
      assert.equal(picture.toString("ascii", 12, 16), "VP8 ", `${where}: lossy WebP`);
      assert.deepEqual([picture.readUInt16LE(26) & 0x3fff, picture.readUInt16LE(28) & 0x3fff], [600, 1298], `${where}: 600x1298 like the player expects`);
      const [left, top, width, height] = step.ring;
      assert.equal(step.ring.length, 4, `${where}: the ring is left, top, width, height`);
      assert.ok(width >= 5 && height >= 3, `${where}: the ring is big enough to see`);
      assert.ok(left >= 0 && top >= 0 && left + width <= 100 && top + height <= 100, `${where}: the ring is inside the picture`);
      for (const lang of LANGS) {
        const line = step.line[lang];
        assert.ok(line && line.trim().length >= 10 && line.length <= 170, `${where}: one short line in ${lang}`);
        assert.doesNotMatch(line, ADDRESS, `${where}: no email address in the ${lang} line`);
        assert.doesNotMatch(line, PHONE, `${where}: no phone number in the ${lang} line`);
        if (lang !== "en") assert.notEqual(line, step.line.en, `${where}: translated into ${lang}`);
      }
    });
  }

  // The prices on the pictures of Book a show yourself (the unlock pop-up and the credit sheet) are the code's all-in
  // prices: if one changes, these pictures are out of date.
  const fees = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/fees.mjs")).href);
  const allIn = cents => `$${((cents + fees.percentFeeCents(cents) + fees.smallOrderFeeCents(cents)) / 100).toFixed(2)}`;
  const constant = (file, name) => Number(read(file).match(new RegExp(`${name} = (\\d+)`))[1]);
  const billing = "infrastructure/auth-api/tour-manager-billing.mjs";
  assert.equal(allIn(constant(billing, "BOOKING_CONTACT_UNIT_CENTS")), "$1.80", "book-a-show step 5-6 show a $1.80 contact unlock: take new pictures if it changed");
  assert.equal(allIn(constant(billing, "TOUR_MANAGER_EMAIL_UNIT_CENTS")), "$3.65", "book-a-show step 7 shows Pay $3.65 for one credit: take new pictures if it changed");
  assert.equal(allIn(constant("infrastructure/auth-api/ai-epk.mjs", "AI_EPK_PRICE_CENTS")), "$6.30", "book-a-show step 2 shows Let AI build it $6.30: take new pictures if it changed");

  // ---- Help: the player and each guide load before help.js, the labels are in every language, and offline works.
  for (const code of LANGS) require(`./assets/help-content.${code}.js`);
  const help = window.danzstakHelp;
  for (const code of LANGS) {
    const ui = help[code].ui;
    for (const key of ["showMe", "guideSteps", "guidePrev", "guideNext", "guideStep", "guideNote"]) assert.ok(ui[key], `${code}: ui.${key}`);
    assert.match(ui.guideSteps, /\{n\}/); assert.match(ui.guideStep, /\{n\}[\s\S]*\{total\}/);
    if (code !== "en") for (const key of ["showMe", "guidePrev", "guideNext", "guideNote"]) assert.notEqual(ui[key], help.en.ui[key], `${code}: ui.${key} is translated`);
  }
  assert.ok(!help.en.sections.some(section => section.id === "guide"), "no topic is called guide: #guide-<id> opens a guide");
  const worker = read("service-worker.js");
  for (const page of ["help.html", "help-it.html", "help-fr.html", "help-es.html"]) {
    const html = read(page);
    const at = name => html.indexOf(`<script src="assets/${name}?v=`);
    assert.ok(at("guide-player.js") > 0 && at("guide-player.js") < at("help.js"), `${page}: the player loads before help.js`);
    assert.match(html, /<link rel="stylesheet" href="assets\/guide-player\.css\?v=\d+">/, `${page}: the player's look`);
    for (const id of ids) assert.ok(at(`guides/${id}/steps.js`) > 0 && at(`guides/${id}/steps.js`) < at("help.js"), `${page}: ${id} loads before help.js`);
    assert.match(html, /id="helpGuides"[^>]*hidden/, `${page}: the Show me how list waits for help.js`);
    assert.match(html, /id="helpGuideView"[^>]*aria-labelledby="helpGuideName"[^>]*hidden/);
  }
  for (const file of ["/assets/guide-player.js", "/assets/guide-player.css", ...ids.map(id => `/assets/guides/${id}/steps.js`)]) assert.ok(worker.includes(`"${file}"`), `${file} works offline`);
  const player = read("assets/guide-player.js");
  assert.doesNotMatch(player, /setAttribute\("style"|\.style\s*=|innerHTML/, "no style attribute or HTML strings (CSP: style-src 'self')");
  assert.match(read("assets/help.js"), /sectionId === "guide"/, "Help opens #guide-<id>");
  console.log(`guides: ok (${ids.length} guide${ids.length === 1 ? "" : "s"}, ${ids.reduce((n, id) => n + guides[id].steps.length, 0)} pages, ${LANGS.length} languages)`);
})().catch(error => { console.error(error); process.exit(1); });
