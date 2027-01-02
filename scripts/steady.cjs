"use strict";
// Two steps that failed browser checks on pull requests that hadn't touched them (owner, 2 Jan 2027: "Fix the three checks").
// Neither lets a broken page pass.
const assert = require("node:assert/strict");

// Tap the middle of a control. Measuring it first and then clicking that spot misses when the page moves in between: on the Pipeline the
// "Saving your private booking workspace…" line goes away and everything below it jumps 44px (stage-sigmund.cjs). Playwright's own click
// waits until the control stops moving, and clicks only when the control, and nothing lying over it, is under the pointer.
async function tap(target, least = 44) {
  const height = await target.evaluate(node => { node.scrollIntoView({ block: "center" }); return node.getBoundingClientRect().height; });
  assert.ok(height >= least, `${least}px to tap: "${((await target.textContent()) || "").trim().slice(0, 60)}" is ${height.toFixed(1)}px high`);
  await target.click();
}

// Open a page. Now and then the browser on GitHub's Windows machine stops in the middle of a page that is fine: four different checks in
// December 2026, one of them without our test server. It says so in the log and tries once more; a page that really hangs fails both times.
async function load(go) {
  try { return await go(); }
  catch (error) {
    if (error?.name !== "TimeoutError") throw error;
    console.warn(`The page didn't load in time, trying once more: ${String(error.message).split("\n")[0]}`);
    return go();
  }
}

module.exports = { tap, load };
