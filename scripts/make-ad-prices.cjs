#!/usr/bin/env node
"use strict";
// The founding ad prices on danzstak.com/advertise.html come from docs/KNOWLEDGE-BASE.md (the "Ad prices" row), never
// typed by hand (spec 59). This writes assets/ad-prices.js from that row. Run it after the owner changes a price:
//   node scripts/make-ad-prices.cjs          # write the file
//   node scripts/make-ad-prices.cjs --check  # exit 1 when the file doesn't match the knowledge base (used by test-ads.cjs)
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const OUT = path.join(root, "assets", "ad-prices.js");
// The knowledge base's words for each space → the space's key (the same keys as the server's ad places).
const NAMES = [
  [/^The Signal front page$/i, "signal-front"],
  [/^The Signal articles$/i, "signal-article"],
  [/^The Signal monthly email$/i, "signal-email"],
  [/^Bazaar banner$/i, "bazaar-banner"],
  [/^Bazaar Sponsored tile, one crate$/i, "bazaar-tile"],
  [/^a member's Sponsored tile for their own shop$/i, "member-tile"]
];

function readRates(markdown) {
  const row = markdown.split(/\r?\n/).find(line => /^\|\s*Ad prices\b/.test(line));
  if (!row) throw new Error("No \"Ad prices\" row in docs/KNOWLEDGE-BASE.md");
  const cell = row.split("|")[2] || "";
  const rates = [];
  for (const part of cell.split(" · ")) {
    const found = part.trim().match(/^(.*?)\s+\$(\d+(?:\.\d{1,2})?)( a week)?\s+\(\$(\d+(?:\.\d{2})?)(?: all-in)?\)/);
    if (!found) continue;
    const key = NAMES.find(([name]) => name.test(found[1].trim()))?.[1];
    if (!key) throw new Error(`Unknown ad space in the knowledge base: ${found[1]}`);
    rates.push({ key, baseCents: Math.round(Number(found[2]) * 100), allInCents: Math.round(Number(found[4]) * 100), per: found[3] ? "week" : "month" });
  }
  if (rates.length !== NAMES.length) throw new Error(`Expected ${NAMES.length} ad prices, found ${rates.length}`);
  return rates;
}

function fileFor(rates) {
  return `"use strict";\n// Made by scripts/make-ad-prices.cjs from docs/KNOWLEDGE-BASE.md ("Ad prices"). Don't edit by hand: change the\n// knowledge base and run the script. Founding rates, flat per space, buyer fee on top; not on sale yet (spec 59).\nwindow.danzstakAdPrices = Object.freeze(${JSON.stringify(rates.map(rate => Object.freeze(rate)), null, 0).replace(/},{/g, "},\n  {").replace(/^\[/, "[\n  ").replace(/\]$/, "\n]")}.map(Object.freeze));\n`;
}

const rates = readRates(fs.readFileSync(path.join(root, "docs", "KNOWLEDGE-BASE.md"), "utf8"));
const text = fileFor(rates);
if (require.main === module) {
  if (process.argv.includes("--check")) {
    // Windows checkouts turn line endings into CRLF: compare the words, not the line endings.
    const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
    if (now !== text) { console.error("assets/ad-prices.js doesn't match docs/KNOWLEDGE-BASE.md: run node scripts/make-ad-prices.cjs"); process.exit(1); }
  } else { fs.writeFileSync(OUT, text); console.log(`Wrote assets/ad-prices.js (${rates.length} prices)`); }
}
module.exports = { readRates, fileFor, rates };
