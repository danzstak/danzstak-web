"use strict";
// Every DynamoDB table the Auth API's code reads or writes must be granted to its role in aws-deploy-auth-api.ps1, with
// the action the code uses (owner 19 Dec 2026, after deploy run 159: the outreach unsubscribe page answered 500 because
// the role could not GetItem on DANZSTAK-Sigmund). Offline: it reads infrastructure/auth-api/*.mjs (only the modules
// index.mjs reaches) and the deploy script's policy statements, and fails naming the table, the action and the module.
//   - Each request literal { TableName: …, … } gives its action by its own keys: KeyConditionExpression → Query,
//     UpdateExpression → UpdateItem, Item → PutItem, inside Put:/Update:/Delete:/ConditionCheck: of a transaction →
//     PutItem/UpdateItem/DeleteItem/ConditionCheckItem, a Key alone → GetItem (DeleteItem inside new DeleteItemCommand),
//     FilterExpression or Select alone → Scan; BatchGetItem's RequestItems → BatchGetItem.
//   - A table name is followed to where it is set: a string, process.env.X || "name", an imported constant, or the
//     option a factory in index.mjs passes.
// What it can't see: a partition condition (dynamodb:LeadingKeys) on a grant. Modules with one test their own
// partitions (test-sigmund-outreach.cjs for "outreach").
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const apiDir = path.join(__dirname, "infrastructure", "auth-api");
const read = file => fs.readFileSync(path.join(apiDir, file), "utf8");

// The modules the Auth API runs: index.mjs and everything it imports.
const modules = new Set();
for (const queue = ["index.mjs"]; queue.length;) {
  const file = queue.pop();
  if (modules.has(file) || !fs.existsSync(path.join(apiDir, file))) continue;
  modules.add(file);
  for (const [, next] of read(file).matchAll(/(?:from\s+|import\(\s*)"\.\/([\w.-]+\.mjs)"/g)) queue.push(next);
}
const source = new Map([...modules].map(file => [file, read(file)]));

// Balanced text from an opening bracket.
function balanced(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") { const end = text.indexOf(c, i + 1); if (end > 0) { i = end; continue; } }
    if ("({[".includes(c)) depth++;
    else if (")}]".includes(c) && --depth === 0) return text.slice(start, i + 1);
  }
  return text.slice(start);
}

// Where a table name comes from.
const unresolved = [];
function resolve(expr, file, seen = new Set()) {
  const key = `${file}:${expr}`;
  if (seen.has(key)) return [];
  seen.add(key);
  const literal = expr.match(/^["'`]([\w.-]+)["'`]$/);
  if (literal) return [literal[1]];
  const env = expr.match(/^process\.env\.\w+\s*\|\|\s*["']([\w.-]+)["']$/);
  if (env) return [env[1]];
  const text = source.get(file);
  const name = expr.replace(/^(?:options|opts|config|deps|tables|env|process\.env)\./, "");
  if (!/^\w+$/.test(name)) return [];
  // const name = …;  let name = …;
  const declared = text.match(new RegExp(`(?:^|[\\s;,(])(?:export\\s+)?(?:const|let|var)\\s+${name}\\s*=\\s*([^;\\n]+?)\\s*[;\\n]`, "m"));
  if (declared && declared[1] && !/^\{/.test(declared[1])) return resolve(declared[1].trim(), file, seen);
  // imported from another module
  const imported = [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*"\.\/([\w.-]+\.mjs)"/g)].find(([, names]) => names.split(",").some(part => part.trim().split(/\s+as\s+/).pop() === name));
  if (imported) {
    const original = imported[1].split(",").map(part => part.trim().split(/\s+as\s+/)).find(parts => parts[parts.length - 1] === name)[0];
    if (source.has(imported[2])) return resolve(original, imported[2], seen);
  }
  // an option the caller passes: find the calls of this module's exports in the other modules
  const found = [];
  const exportsOf = [...text.matchAll(/export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)\s*=/g)].map(m => m[1] || m[2]);
  for (const [caller, callerText] of source) {
    if (caller === file) continue;
    const importLine = [...callerText.matchAll(/import\s*\{([^}]*)\}\s*from\s*"\.\/([\w.-]+\.mjs)"/g)].find(m => m[2] === file);
    if (!importLine) continue;
    const names = importLine[1].split(",").map(part => part.trim().split(/\s+as\s+/)).filter(parts => exportsOf.includes(parts[0])).map(parts => parts[parts.length - 1]);
    for (const fn of names) for (const call of callerText.matchAll(new RegExp(`\\b${fn}\\s*\\(`, "g"))) {
      const args = balanced(callerText, call.index + call[0].length - 1);
      const passed = args.match(new RegExp(`\\b${name}\\s*:\\s*([\\w.]+|"[\\w.-]+")`)) || (new RegExp(`[{,]\\s*${name}\\s*[,}]`).test(args) ? [null, name] : null);
      if (passed) found.push(...resolve(passed[1], caller, seen));
    }
  }
  // a default in a destructured option list: ({ memoryTable = MEMORY_TABLE, … })
  const fallback = text.match(new RegExp(`[{,]\\s*${name}\\s*=\\s*([\\w.]+|"[\\w.-]+")\\s*[,}]`));
  if (fallback) found.push(...resolve(fallback[1], file, seen));
  return [...new Set(found)];
}

// Each request literal and its action.
const TRANSACT = { Put: "PutItem", Update: "UpdateItem", Delete: "DeleteItem", ConditionCheck: "ConditionCheckItem" };
const uses = [];
for (const [file, text] of source) {
  for (const match of text.matchAll(/TableName\s*:\s*([\w.]+|"[\w.-]+")/g)) {
    const open = text.lastIndexOf("{", match.index);
    const literal = balanced(text, open);
    const before = text.slice(Math.max(0, open - 40), open);
    const prefix = before.match(/\b(Put|Update|Delete|ConditionCheck)\s*:\s*$/);
    const command = text.slice(Math.max(0, open - 40), open).match(/new (\w+)Command\(\s*$/);
    let action;
    if (prefix) action = TRANSACT[prefix[1]];
    else if (/\bKeyConditionExpression\b/.test(literal)) action = "Query";
    else if (/\bUpdateExpression\b/.test(literal)) action = "UpdateItem";
    else if (/\bItem\s*:/.test(literal)) action = "PutItem";
    else if (command && /^(DeleteItem|GetItem|Scan|Query)$/.test(command[1])) action = command[1];
    else if (/\bKey\s*:/.test(literal)) action = "GetItem";
    else if (/\b(FilterExpression|Select|ProjectionExpression)\b/.test(literal)) action = "Scan";
    else continue; // a plain { TableName } handed on; the literal that uses it is counted where it is built
    const tables = resolve(match[1], file);
    if (!tables.length) unresolved.push(`${file}: ${match[1]}`);
    for (const table of tables) uses.push({ file, action, table });
  }
  for (const match of text.matchAll(/new BatchGetItemCommand\(/g)) {
    const args = balanced(text, match.index + match[0].length - 1);
    for (const [, expr] of args.matchAll(/\[\s*([\w.]+)\s*\]\s*:/g)) {
      const tables = resolve(expr, file);
      if (!tables.length) unresolved.push(`${file}: ${expr}`);
      for (const table of tables) uses.push({ file, action: "BatchGetItem", table });
    }
  }
}
assert.ok(uses.length > 300, `the scan found only ${uses.length} table uses (did a pattern stop matching?)`);
assert.ok(uses.some(use => use.table === "DANZSTAK-Sigmund" && use.action === "GetItem" && use.file === "sigmund-outreach.mjs"), "the scan must find sigmund-outreach.mjs's GetItem on DANZSTAK-Sigmund (deploy run 159)");
// A table passed down a helper's plain parameter isn't followed (counted in the last line).
assert.ok(uses.some(use => use.table === "DANZSTAK-Sigmund" && use.action === "DeleteItem" && use.file === "sigmund-outreach.mjs"), "the scan must find the outreach put-back's delete (19 Dec 2026)");

// What the deploy script grants: each Allow statement's actions on its tables.
const script = fs.readFileSync(path.join(__dirname, "aws-deploy-auth-api.ps1"), "utf8");
const variables = new Map([...script.matchAll(/^\s*\$(\w+)\s*=\s*"([\w.-]+)"/gm)].map(([, name, value]) => [name, value]));
const granted = new Set();
for (const block of script.split(/@\{\s*\r?\n\s*Sid\s*=\s*/).slice(1)) {
  const statement = balanced("{" + block, 0);
  if (!/Effect\s*=\s*"Allow"/.test(statement)) continue;
  const actions = [...statement.matchAll(/"dynamodb:(\w+)"/g)].map(m => m[1]);
  for (const [, table] of statement.matchAll(/:table\/(\$\w+|\$\(\$\w+\)|[\w.-]+)/g)) {
    const name = table.startsWith("$") ? variables.get(table.replace(/[$()]/g, "")) : table;
    for (const action of actions) granted.add(`${name} ${action}`);
  }
}
// Table lists in a variable, granted with ForEach: $eraserTables = @("A", "B") … table/$_
const lists = new Map([...script.matchAll(/^\s*\$(\w+)\s*=\s*@\(([^)]*)\)/gm)].map(([, name, body]) => [name, [...body.matchAll(/"([\w.-]+)"/g)].map(m => m[1])]));
for (const block of script.split(/@\{\s*\r?\n\s*Sid\s*=\s*/).slice(1)) {
  const statement = balanced("{" + block, 0);
  const list = statement.match(/@\(\$(\w+)\s*\|\s*ForEach-Object\s*\{[^}]*table\/\$_/);
  if (!list || !/Effect\s*=\s*"Allow"/.test(statement)) continue;
  const actions = [...statement.matchAll(/"dynamodb:(\w+)"/g)].map(m => m[1]);
  for (const table of lists.get(list[1]) || []) for (const action of actions) granted.add(`${table} ${action}`);
}
// CloudFormation policies on the Auth API role (infrastructure/*/template.yaml, Roles: [!Ref AuthRoleName]).
const infraDir = path.join(__dirname, "infrastructure");
for (const stack of fs.readdirSync(infraDir)) {
  const file = path.join(infraDir, stack, "template.yaml");
  if (!fs.existsSync(file)) continue;
  const yaml = fs.readFileSync(file, "utf8");
  const logicalTables = new Map([...yaml.matchAll(/^  (\w+):\s*\n\s+Type: AWS::DynamoDB::Table[\s\S]*?TableName:\s*"?([\w.-]+)"?/gm)].map(([, logical, name]) => [logical, name]));
  for (const policy of yaml.split(/\n  (?=\w+:\s*\n\s+Type: AWS::IAM::Policy)/).slice(1)) {
    const body = policy.split(/\n  \w+:\s*\n\s+Type: /)[0];
    if (!/Roles:\s*\[\s*!Ref AuthRoleName\s*\]/.test(body)) continue;
    for (const statement of body.split(/\n\s+- (?=Effect|Sid)/).slice(1)) {
      if (!/Effect:\s*Allow/.test(statement)) continue;
      const actions = [...statement.matchAll(/dynamodb:(\w+)/g)].map(m => m[1]);
      const tables = [...statement.matchAll(/!GetAtt\s+(\w+)\.Arn|table\/([\w.-]+)/g)].map(m => m[1] ? logicalTables.get(m[1]) : m[2]).filter(Boolean);
      for (const table of tables) for (const action of actions) granted.add(`${table} ${action}`);
    }
  }
}
assert.ok(granted.size > 50, "the deploy script's grants weren't read (did its layout change?)");

const missing = new Map();
for (const { file, action, table } of uses) {
  if (granted.has(`${table} ${action}`) || granted.has(`${table} *`)) continue;
  const key = `${table} dynamodb:${action}`;
  missing.set(key, new Set([...(missing.get(key) || []), file]));
}
const report = [...missing].map(([key, files]) => `${key} (${[...files].join(", ")})`);
assert.deepEqual(report, [], `aws-deploy-auth-api.ps1 must grant: ${report.join("; ")}`);
const tables = new Set(uses.map(use => use.table));
console.log(`Every table the Auth API uses is granted with the action its code uses: ${uses.length} uses on ${tables.size} tables (${unresolved.length} passed through a helper's plain parameter are not followed).`);
