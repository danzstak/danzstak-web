"use strict";
// The owner's own answers as lessons: both answer prompts carry them, nobody is named, and the owner's point and the teacher's addition stay apart.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const { OWNER_LESSONS, ownerKnowledge } = await import("./infrastructure/auth-api/sigmund-owner-lessons.mjs"), code = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8"), text = ownerKnowledge();
  assert.equal(new Set(OWNER_LESSONS.map(lesson => lesson.id)).size, OWNER_LESSONS.length);
  for (const { id, say, plus } of OWNER_LESSONS) { assert.ok(id && say && plus !== ""); assert.ok(text.includes(say) && (!plus || text.includes(plus)), id); }
  assert.equal((code.match(/\$\{ownerKnowledge\(\)\}/g) || []).length, 2, "with and without files");
  assert.match(text, /a law, an official page or the member's own contract still wins/); assert.match(text, /Never say who taught you/);
  assert.doesNotMatch(text, /shawn|the owner/i); assert.doesNotMatch(text, /@|\+?\d{7,}/);
  assert.ok(text.length < 6000, "read with every question, so it stays short: past this, pick the lessons by question");
  console.log("PASS the owner's lessons: in both prompts, unnamed, short, the two voices apart");
})().catch(error => { console.error(error); process.exitCode = 1; });
