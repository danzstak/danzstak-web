"use strict";
// Owner 12 Dec 2026 ("When you go through and you find a funky button change it"): a profile post's edit button asked
// icon-buttons.js for "pencil", a name it didn't know, so it showed as an empty grey box. Every icon a button asks for
// by name (data-icon, dataset.icon, iconButton(...)) must be one icon-buttons.js draws.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const src = fs.readFileSync("assets/icon-buttons.js", "utf8");
const block = (start, end) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)));
const names = text => [...text.matchAll(/^\s*"?([a-z0-9-]+)"?:/gm), ...text.matchAll(/[,{]\s*"?([a-z0-9-]+)"?:\s*"/g)].map(match => match[1]);
const known = new Set([...names(block("const paths = {", "\n  };")), ...names(block("const SPRITE = {", "\n  };"))]);
assert.ok(known.has("edit") && known.has("plus") && known.has("trash"), "the icon names were read from icon-buttons.js");
assert.match(src, /const known = name => Boolean\(paths\[name\] \|\| SPRITE\[name\]\)/, "a name from the kit's icon file is drawn");
assert.doesNotMatch(src, /!paths\[requested\]/, "no path turns away a kit icon name");
const files = [...fs.readdirSync("assets").filter(file => file.endsWith(".js")).map(file => `assets/${file}`), ...fs.readdirSync(".").filter(file => file.endsWith(".html"))];
const unknown = [];
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  for (const pattern of [/data-icon="([\w-]+)"/g, /dataset\.icon\s*=\s*"([\w-]+)"/g, /iconButton\([^,()]+,\s*"([\w-]+)"/g]) for (const match of text.matchAll(pattern)) if (!known.has(match[1])) unknown.push(`${file}: ${match[1]}`);
}
assert.deepEqual([...new Set(unknown)], [], "every icon name a button asks for is drawn");
console.log(`Icon names: ok (${known.size} names; every data-icon in ${files.length} files is drawn).`);
