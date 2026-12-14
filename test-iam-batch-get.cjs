"use strict";
// 2026-11-30: every club search logged "Venue signals unavailable: AccessDeniedException". venueSignals() reads the
// tours table with BatchGetItem, and the Auth API role had GetItem and Query there but not BatchGetItem, so the
// freshness signals (closed clubs, clubs that reply) were silently missing from every search.
// A batch read must never ship without its permission: this finds every table the Auth API reads with BatchGetItem
// and fails unless aws-deploy-auth-api.ps1 grants dynamodb:BatchGetItem on it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const apiDir = path.join(root, "infrastructure", "auth-api");
const read = file => fs.readFileSync(file, "utf8");
const index = read(path.join(apiDir, "index.mjs"));

const constants = new Map();
for (const [, name, value] of index.matchAll(/^const (\w+) = (?:process\.env\.\w+ \|\| )?"([\w.-]+)";/gm)) constants.set(name, value);

// Files in this folder that run as their own function, under their own role, and the template that grants it. Their
// batch reads are checked against that template instead of the Auth API's deploy script.
const OWN_ROLE = new Map([
  ["sigmund-finder-lambda.mjs", { template: "infrastructure/sigmund-finder/template.yaml", tables: { directory: "DANZSTAK-VenueDirectory" } }],
  ["sigmund-memory-table.mjs", { template: "infrastructure/sigmund-finder/template.yaml", tables: { tableName: "DANZSTAK-Sigmund" } }]
]);
for (const [file, own] of OWN_ROLE) {
  const source = read(path.join(apiDir, file)), template = read(path.join(root, own.template));
  for (const match of source.matchAll(/new BatchGetItemCommand\(/g)) {
    const table = source.slice(match.index, match.index + 400).match(/RequestItems\s*:\s*\{\s*\[(\w+)\]/);
    assert.ok(table && own.tables[table[1]], `${file}: a BatchGetItemCommand whose table this test can't read.`);
    const statement = template.split(/\n\s+- Sid: /).find(block => /'dynamodb:BatchGetItem'/.test(block) && block.includes(`table/${own.tables[table[1]]}'`));
    assert.ok(statement, `${own.template} must grant dynamodb:BatchGetItem on ${own.tables[table[1]]} (${file})`);
  }
}

const needed = new Map();
let commands = 0;
for (const file of fs.readdirSync(apiDir).filter(name => name.endsWith(".mjs") && !OWN_ROLE.has(name))) {
  const source = read(path.join(apiDir, file));
  for (const match of source.matchAll(/new BatchGetItemCommand\(/g)) {
    commands += 1;
    const call = source.slice(match.index, match.index + 400);
    const table = call.match(/RequestItems\s*:\s*\{\s*\[(\w+)\]/);
    assert.ok(table, `${file}: a BatchGetItemCommand whose table this test can't read; write it as RequestItems: { [someTable]: … }.`);
    assert.ok(constants.has(table[1]), `${file}: BatchGetItem table "${table[1]}" is not a table constant in index.mjs; teach this test where it comes from.`);
    const name = constants.get(table[1]);
    needed.set(name, [...(needed.get(name) || []), file]);
  }
}
assert.ok(commands >= 4 && needed.has("DANZSTAK-Tours"), "The scan must find the batch reads, the tours table among them (did the pattern stop matching?).");

const script = read(path.join(root, "aws-deploy-auth-api.ps1"));
const variables = new Map([...script.matchAll(/^\$(\w+) = "([\w.-]+)"/gm)].map(([, name, value]) => [name, value]));
const granted = new Set();
for (const block of script.split(/@\{\s*\r?\n\s*Sid = /).slice(1)) {
  const statement = block.slice(0, block.search(/\r?\n\s*\}/) + 1 || undefined);
  if (!/"dynamodb:BatchGetItem"/.test(statement)) continue;
  for (const [, table] of statement.matchAll(/table\/(\$\w+|[\w.-]+)/g)) granted.add(table.startsWith("$") ? variables.get(table.slice(1)) : table);
}

const missing = [...needed].filter(([table]) => !granted.has(table)).map(([table, files]) => `${table} (${[...new Set(files)].join(", ")})`);
assert.deepEqual(missing, [], `aws-deploy-auth-api.ps1 must grant dynamodb:BatchGetItem on: ${missing.join("; ")}`);
console.log(`Every table the Auth API batch-reads has dynamodb:BatchGetItem in the deploy script: ${[...needed.keys()].sort().join(", ")}.`);
