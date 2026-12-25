"use strict";
// Every place in the directory reaches Sigmund, the connector and Admin (found 25 Dec 2026: a cap of 20,000 rows hid 6,058
// of 26,058 places, 1,336 of them clubs). Runs the real read from index.mjs against a stand-in table.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const code = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const start = code.indexOf("async function scanAll(request"), end = code.indexOf("async function queryAll(", start);
  assert.ok(start > 0 && end > start, "the scan helpers stand together in index.mjs");
  const make = (rows, warn = () => {}) => {
    const db = { async send({ input }) {
      const mine = rows.filter((_, index) => index % (input.TotalSegments || 1) === (input.Segment || 0));
      const from = input.ExclusiveStartKey || 0, page = mine.slice(from, from + 1700);
      return { Items: page, ...(from + 1700 < mine.length ? { LastEvaluatedKey: from + 1700 } : {}) };
    } };
    class ScanCommand { constructor(input) { this.input = input; } }
    return new Function("db", "ScanCommand", "console", `${code.slice(start, end)}; return { scanAll, scanSegments, DIRECTORY_MAX };`)(db, ScanCommand, { warn });
  };
  const rows = Array.from({ length: 26058 }, (_, id) => ({ id }));
  const { scanSegments, DIRECTORY_MAX } = make(rows);
  const read = await scanSegments({ TableName: "directory" }, DIRECTORY_MAX);
  assert.equal(new Set(read.map(row => row.id)).size, 26058, "every row once, none dropped");
  assert.ok(DIRECTORY_MAX >= 100000, "the cap stays far above the directory");

  // A read that does stop early never does it quietly.
  const said = [];
  const short = make(rows, (...words) => said.push(words));
  assert.equal((await short.scanAll({ TableName: "directory" }, 5000)).length, 5000);
  assert.equal(said.length, 1, "a capped scan is logged");
  assert.deepEqual(said[0][1], { table: "directory", cap: 5000 });

  // No directory read goes back to a small cap.
  const directoryReads = code.split("\n").filter(line => /scanAll\(\{ TableName: venueDirectoryTable/.test(line));
  assert.ok(directoryReads.length >= 5);
  for (const line of directoryReads) assert.ok(/DIRECTORY_MAX\)/.test(line) || /FilterExpression: "(attribute_exists\(tier\)|trusted = :yes)/.test(line), line.trim().slice(0, 120));
  assert.match(code, /const directoryRows = \(\) => sigmundCached\(mcpDirectoryCache, async \(\) => \(await scanSegments\(\{[\s\S]{0,700}?\}, DIRECTORY_MAX\)\)/);

  // The connector's next cursor keeps going past ten thousand results instead of starting again.
  const { findOutlets } = await import("./infrastructure/auth-api/sigmund-mcp.mjs");
  const outlets = Array.from({ length: 10400 }, (_, id) => ({ kind: "outlet", name: `Paper ${String(id).padStart(5, "0")}`, regions: "United States", website: `https://paper${id}.example/` }));
  const cursor = Buffer.from("10200").toString("base64url");
  assert.equal(findOutlets(outlets, { region: "United States", kind: "press", limit: 1, cursor }).results[0].name, "Paper 10200");
  console.log("Directory: every row is read, a capped scan is logged, and the connector pages past ten thousand.");
})().catch(error => { console.error(error); process.exit(1); });
