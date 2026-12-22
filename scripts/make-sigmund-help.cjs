#!/usr/bin/env node
"use strict";
// Sigmund's help.search (spec 51 part 1): the Auth API ships only its .mjs files, so the Help answers that ship with the
// app (assets/help-content.<language>.js) are copied into infrastructure/auth-api/sigmund-help.mjs as plain text.
// Run after any change to a help-content file:  node scripts/make-sigmund-help.cjs
// test-sigmund-help.cjs fails when the copy is out of date.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const LANGUAGES = ["en", "it", "fr", "es"];
const OUT = path.join(ROOT, "infrastructure", "auth-api", "sigmund-help.mjs");

function blockText(block) {
  if (typeof block === "string") return block;
  if (!block || typeof block !== "object") return "";
  if (Array.isArray(block.steps)) return block.steps.map((step, index) => `${index + 1}. ${step}`).join(" ");
  if (Array.isArray(block.list)) return block.list.map(item => `- ${item}`).join(" ");
  if (block.soon) return `(Not open yet) ${block.soon}`;
  if (block.price) return `Price: ${block.price}${block.alt ? ` (${block.alt})` : ""}.`;
  return "";
}

function load(language) {
  const file = path.join(ROOT, "assets", `help-content.${language}.js`);
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file });
  const help = sandbox.window.danzstakHelp?.[language];
  if (!help || !Array.isArray(help.sections)) throw new Error(`No Help sections in ${file}`);
  return help.sections.flatMap(section => (section.articles || []).map(article => ({
    id: `${section.id}-${article.id}`,
    topic: String(section.title || ""),
    q: String(article.q || ""),
    a: (article.a || []).map(blockText).filter(Boolean).join(" ").replace(/\s+/g, " ").trim()
  })));
}

function build() {
  const help = Object.fromEntries(LANGUAGES.map(language => [language, load(language)]));
  return [
    "// Made by scripts/make-sigmund-help.cjs from assets/help-content.<language>.js. Do not edit by hand.",
    "// Sigmund's help.search reads it (sigmund.mjs); the links are help.html#<id>.",
    `export const SIGMUND_HELP = Object.freeze(${JSON.stringify(help)});`,
    ""
  ].join("\n");
}

if (require.main === module) {
  fs.writeFileSync(OUT, build());
  console.log(`Wrote ${path.relative(ROOT, OUT)}`);
}
module.exports = { build, OUT };
