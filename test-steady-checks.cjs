"use strict";
// scripts/steady.cjs: the two steps that made browser checks fail on pull requests that hadn't touched them (owner, 2 Jan 2027: "Fix the three
// checks"). A page that freezes once is opened again and the log says so; a page that always hangs, or fails any other way, still fails. A tap
// still needs its 44px, and it is Playwright's own click, which waits for the control to stop moving.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), { tap, load } = require("./scripts/steady.cjs");
const slow = () => Object.assign(new Error("page.goto: Timeout 15000ms exceeded.\nCall log:"), { name: "TimeoutError" });
const opens = (...results) => { let tries = 0; return { go: async () => { const result = results[tries++]; if (result instanceof Error) throw result; return result; }, tries: () => tries }; };
const control = (height, steps = []) => ({ steps, evaluate: async fn => { steps.push("measure"); return fn({ scrollIntoView: how => steps.push(how.block), getBoundingClientRect: () => ({ height }) }); }, textContent: async () => " Line up my run ", click: async () => { steps.push("click"); } });
(async () => {
  const said = [], warn = console.warn; console.warn = text => said.push(text);
  try {
    const fine = opens("page"); assert.equal(await load(fine.go), "page"); assert.equal(fine.tries(), 1); assert.deepEqual(said, [], "a page that loads is opened once, and nothing is said");
    const once = opens(slow(), "page"); assert.equal(await load(once.go), "page"); assert.equal(once.tries(), 2); assert.deepEqual(said, ["The page didn't load in time, trying once more: page.goto: Timeout 15000ms exceeded."], "a second try is never silent");
    const always = opens(slow(), slow(), "page"); await assert.rejects(load(always.go), { name: "TimeoutError" }); assert.equal(always.tries(), 2, "a page that hangs twice fails");
    const broken = opens(new Error("net::ERR_CONNECTION_REFUSED"), "page"); await assert.rejects(load(broken.go), /REFUSED/); assert.equal(broken.tries(), 1, "any other failure is a failure at once");
  } finally { console.warn = warn; }
  const good = control(44); await tap(good); assert.deepEqual(good.steps, ["measure", "center", "click"]);
  const small = control(43.2); await assert.rejects(tap(small), /44px to tap: "Line up my run" is 43\.2px high/); assert.ok(!small.steps.includes("click"), "a control that is too small is not tapped");
  await tap(control(43.95), 43.9);
  const source = file => fs.readFileSync(path.join(__dirname, file), "utf8");
  for (const name of ["signal-chart", "stage-sigmund"]) { const check = source(`browser-checks/${name}.cjs`); assert.ok(check.includes("scripts/steady.cjs"), `${name} uses the steady steps`); assert.doesNotMatch(check, /mouse\.click/, `${name} doesn't click a spot it measured earlier`); assert.doesNotMatch(check, /(?<!load\(\(\) => )page\.(?:goto|reload)\(/, `${name} opens every page through load()`); }
  const route = source("browser-checks/booking-route-dates.cjs"); assert.doesNotMatch(route, /boundingBox/, "booking-route-dates measures in one go, never one control at a time while the card is drawn again");
  const log = source("scripts/check-diagnostics.cjs"); assert.match(log, /section\("Site files that never arrived:", stuck\)/, "a failed check names what a frozen page was waiting for");
  console.log("Steady checks passed: one more try for a page that freezes, never for one that is broken; 44px and a click that waits for the control to stop.");
})().catch(error => { console.error(error); process.exitCode = 1; });
