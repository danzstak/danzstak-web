#!/usr/bin/env node
// The one-time copy into Sigmund's own table, the middle step (docs/sigmund-training/finder.md, Part 3).
// The managing session reads the sources from AWS into a private file (hosts, kinds, verdicts and dates only), runs
//   node scripts/sigmund-memory-copy.mjs <sources.json> <items.json>
// and writes items.json to the table with its own script, dry run first, only where the table has no item for a key.
// Every item is made and checked by his memory's own code (infrastructure/auth-api/sigmund-memory-copy.mjs). Prints
// counts only.
import fs from "node:fs";
import { copyItems } from "../infrastructure/auth-api/sigmund-memory-copy.mjs";

const [, , from, to] = process.argv;
if (!from || !to) { process.stderr.write("usage: node scripts/sigmund-memory-copy.mjs <sources.json> <items.json>\n"); process.exit(2); }
const sources = JSON.parse(fs.readFileSync(from, "utf8"));
const { items, counts, at } = copyItems({ rows: sources.rows || [], seen: sources.seen || [] });
fs.writeFileSync(to, JSON.stringify({ at, items }), { mode: 0o600 });
process.stdout.write(`${JSON.stringify({ at, items: items.length, ...counts })}\n`);
