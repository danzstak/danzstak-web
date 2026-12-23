"use strict";
// Owner 23 Dec 2026: "sigmiund needs to be a pr genius as well". His answers and his drafts carry the same publicist's craft.
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");

(async () => {
  const S = await import(pathToFileURL(path.resolve("infrastructure/auth-api/sigmund.mjs")).href);
  const craft = S.PR_CRAFT.join(" ");
  for (const [what, pattern] of Object.entries({
    "the angle comes first": /not news by itself/, "each desk its own angle": /local paper .* genre zine .* trade outlet .* radio/,
    "a short pitch with one ask": /150 words.*one clear ask/, "lead times": /three months.*three to four weeks/,
    "one follow-up, a no ends it": /Follow up once.*A no ends it/, "bad press": /answer once, short and honest/, "nothing faked": /Never buy a review, fake a quote/
  })) assert.match(craft, pattern, what);
  const rules = S.SIGMUND_RULES || S.RULES;
  if (rules) assert.ok([].concat(rules).join("\n").includes(craft), "his answers use it");
  else assert.ok(require("node:fs").readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").includes('What a good publicist knows: " + PR_CRAFT.join(" ")'), "his answers use it");
  assert.ok(S.DRAFT_TASKS.press_release.includes(S.PR_CRAFT[0]), "a press release leads with the angle");
  assert.match(S.DRAFT_TASKS.press_release, /\[quote from the artist\]/, "and still never makes up a quote");
  for (const n of [1, 2, 3, 4]) assert.ok(S.DRAFT_TASKS.promo_plan.includes(S.PR_CRAFT[n]), `promo plan, line ${n}`);
  assert.match(S.DRAFT_TASKS.promo_plan, /Never name a specific outlet/, "a plan still names no outlet");
  console.log("Sigmund the publicist: angle, pitch, timing, follow-up, interviews and bad press, in his answers and his drafts.");
})().catch(error => { console.error(error); process.exit(1); });
