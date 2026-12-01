"use strict";
// Season art (owner 2026-12-01: "There's no difference between Christmas and Valentine's need to make them one with like
// Christmas trees and Santa … and one was like hearts and chocolates", "each of them needs my blood in it"). Every season
// in epk-seasons.js has its own ribbon, pattern and sticker mark (and all but Autumn a scene), all different from each
// other; Christmas has Santa on the decks and Valentine's a heart-shaped record; nothing is loaded from elsewhere.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const css = fs.readFileSync("assets/epk-season-art.css", "utf8"), seasons = require("./assets/epk-seasons.js");
const rule = id => (css.match(new RegExp(`\\.epk-preview\\[data-season="${id}"\\]\\{([^}]*)\\}`)) || [])[1] || "";
const prop = (body, name) => (body.match(new RegExp(`${name}:(url\\("[^"]*"\\)|[^;]+)`)) || [])[1] || "";
const seen = { pattern: new Set(), mark: new Set(), ribbon: new Set(), scene: new Set() };
for (const id of seasons.IDS) {
  const body = rule(id);
  assert.ok(body, `${id}: has its own art`);
  for (const [key, name] of [["pattern", "--season-pattern"], ["mark", "--season-mark-art"], ["ribbon", "--season-ribbon"], ["scene", "--season-scene"]]) {
    const value = prop(body, name);
    if (key === "scene" && id === "autumn") continue; // falling leaves fill Autumn
    assert.ok(value, `${id}: ${name}`);
    assert.ok(!seen[key].has(value), `${id}: ${name} is not another season's`);
    seen[key].add(value);
  }
}
const decoded = id => decodeURIComponent(prop(rule(id), "--season-scene"));
assert.match(decoded("christmas"), /#d42a2a[\s\S]*#f3c9a8[\s\S]*stroke='#111'/, "Christmas: Santa (red suit, face, headphones)");
assert.match(decoded("christmas"), /#2b2b2b[\s\S]*r='11'/, "Christmas: Santa's decks");
assert.match(decoded("valentine"), /#111[\s\S]*#2c2c2c[\s\S]*#e0294a/, "Valentine's: a heart-shaped record (grooves and label)");
assert.doesNotMatch(css, /url\((?!"data:image\/svg\+xml,)/, "inline SVG only: nothing loaded from elsewhere");
assert.doesNotMatch(css, /<script|onload=|href=/i, "no script or links inside the art");
assert.match(css, /prefers-reduced-motion:no-preference/, "the falling pattern moves only when motion is welcome");
assert.match(fs.readFileSync("epk.html", "utf8"), /assets\/epk-season-art\.css\?v=\d+/);
console.log(`EPK season art: ${seasons.IDS.length} seasons, each with its own ribbon, pattern, mark and scene (Santa on the decks, a heart-shaped record), inline SVG only, still with reduced motion.`);
