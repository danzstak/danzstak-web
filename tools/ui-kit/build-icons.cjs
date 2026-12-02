#!/usr/bin/env node
"use strict";
// Builds assets/icons.svg: for each icon named in icons.json, two <symbol>s from @phosphor-icons/core (MIT): #name (the
// regular weight) and #name-fill (the filled weight, for an active tab or a pressed button). Owner 2026-12-02: "The site
// really needs better icons and emojis", then chose Phosphor. Phosphor draws with filled shapes, so each symbol says
// fill="currentColor" stroke="none" and wins over .ds-icon's outline settings; the icon takes the text colour.
//   node build-icons.cjs <output.svg>
const fs = require("node:fs");
const path = require("node:path");
const out = process.argv[2];
if (!out) { console.error("usage: node build-icons.cjs <output.svg>"); process.exit(2); }
const { icons: names, phosphor } = require("./icons.json");
// The package doesn't export its package.json: walk up from its entry to the folder that holds it.
let base = path.dirname(require.resolve("@phosphor-icons/core"));
while (!fs.existsSync(path.join(base, "package.json")) || JSON.parse(fs.readFileSync(path.join(base, "package.json"), "utf8")).name !== "@phosphor-icons/core") base = path.dirname(base);
const version = JSON.parse(fs.readFileSync(path.join(base, "package.json"), "utf8")).version;
const file = (weight, name) => path.join(base, "assets", weight, weight === "regular" ? `${name}.svg` : `${name}-${weight}.svg`);
const missing = names.filter(name => !phosphor[name] || !fs.existsSync(file("regular", phosphor[name])) || !fs.existsSync(file("fill", phosphor[name])));
if (missing.length) { console.error(`No Phosphor ${version} match for: ${missing.join(", ")}`); process.exit(1); }
const inner = svg => svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/<!--[\s\S]*?-->/g, "").replace(/\s*\n\s*/g, "").trim();
const symbol = (id, weight, name) => `<symbol id="${id}" viewBox="0 0 256 256" fill="currentColor" stroke="none">${inner(fs.readFileSync(file(weight, name), "utf8"))}</symbol>`;
const symbols = names.flatMap(name => [symbol(name, "regular", phosphor[name]), symbol(`${name}-fill`, "fill", phosphor[name])]);
const header = `<!-- Phosphor icons ${version} (MIT licence: assets/vendor/phosphor-LICENSE.txt). Built by tools/ui-kit/build-icons.cjs; do not edit. -->`;
fs.writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${header}\n${symbols.join("\n")}\n</svg>\n`);
const licence = path.join(base, "LICENSE");
if (fs.existsSync(licence)) fs.copyFileSync(licence, path.join(path.dirname(out), "vendor", "phosphor-LICENSE.txt"));
console.log(`icons.svg: ${names.length} icons x 2 weights from @phosphor-icons/core ${version}`);
