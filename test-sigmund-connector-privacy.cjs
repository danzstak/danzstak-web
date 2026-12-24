"use strict";
// Privacy Policy, "Sigmund in other AI apps" (owner 24 Dec 2026: "Add the paragraph"): each promise as the code keeps it.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const page = fs.readFileSync("privacy.html", "utf8"), words = page.match(/<h3 id="sigmund-connector">Sigmund in other AI apps<\/h3><p>([^<]+)<\/p>/)?.[1] || "";
  for (const promise of ["We don't save it or link it to you.", "for about four months", "never your question", "a key that changes every day and never store it", "No sign-in is needed"]) assert.ok(words.includes(promise), promise);
  assert.match(page, /Sigmund in other AI apps,? added December 24, 2026/);

  const { createSigmundMcp } = await import("./infrastructure/auth-api/sigmund-mcp.mjs");
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const run = async ({ day = "2026-12-24", keys = new Map(), broken = false } = {}) => {
    const writes = [], logs = [];
    const db = { send: async ({ input }) => {
      const id = input.Key.tourId.S;
      if (id.startsWith("DAYKEY#")) { if (broken) throw Object.assign(new Error("no"), { name: "Throttled" }); if (!keys.has(id)) keys.set(id, input.ExpressionAttributeValues[":new"].S); assert.equal(input.ExpressionAttributeValues[":ttl"].N, String(Date.parse(`${day}T10:00:00Z`) / 1000 + 2 * 86400)); return { Attributes: { dayKey: { S: keys.get(id) } } }; }
      writes.push(input); return {};
    } };
    const mcp = createSigmundMcp({ db, commands: { UpdateItemCommand }, tableName: "t", salt: "s", clock: () => Date.parse(`${day}T10:00:00Z`), ask: async () => ({ status: 200, data: { answer: "Yes.", sources: [], cards: [] } }), log: (message, details) => logs.push([message, details]) });
    const event = { requestContext: { http: { method: "POST", sourceIp: "203.0.113.9" } }, headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "ask_sigmund", arguments: { question: "a very private question" } } }) };
    assert.equal((await mcp.handle(event)).statusCode, 200); await mcp.handle(event);
    const all = JSON.stringify([writes, logs]);
    assert.ok(!all.includes("private question"), "the question is never saved or logged"); assert.ok(!all.includes("203.0.113.9"), "nor the address");
    for (const value of keys.values()) assert.ok(!all.includes(value), "nor the day's key in a log");
    return [...new Set(writes.map(input => input.Key.tourId.S).filter(id => id.startsWith("RATE#")).map(id => id.split("#")[1]))];
  };
  const keys = new Map(), first = await run({ keys }), second = await run({ keys });
  assert.equal(first.length, 1, "one caller, one counter"); assert.deepEqual(first, second, "every copy of the server shares the day's key");
  assert.notDeepEqual(await run({ keys, day: "2026-12-25" }), first, "a new key the next day");
  assert.notDeepEqual(await run(), first, "the key is random, not worked out from the date");
  const alone = await run({ broken: true }); assert.equal(alone.length, 1, "limits still hold when the row can't be read"); assert.notDeepEqual(alone, first);
  console.log("Sigmund connector privacy: ok");
})().catch(error => { console.error(error); process.exit(1); });
