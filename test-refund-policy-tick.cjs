"use strict";
// Owner 31 Dec 2026: "refund policy comes before the payment", "make users tick the box", "that they have read the refund
// policy", "its need to be the refund policy that users tick". Every purchase pop-up shows the refund policy, and payment
// stays locked until the member ticks that they have read it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("assets/purchase-terms.js", "utf8");
assert.match(js, /textContent: "Refund policy" \}\);/, "the policy has its heading");
assert.match(js, /const nodes = \[policyHeading, list\];/, "the policy comes before the box");
assert.match(js, /checkboxText: "I have read the refund policy\.", okText: "Continue to payment"/, "the box says they read the refund policy");
assert.doesNotMatch(js, /I understand\. Delivery starts now/, "the old box words are gone");
assert.match(js, /disabled: true \}\);/, "Continue to payment starts locked");
assert.match(js, /check\.addEventListener\("change", \(\) => \{ ok\.disabled = !check\.checked; \}\);/, "only the tick unlocks it");
assert.match(js, /ok\.addEventListener\("click", \(\) => \{ if \(!check\.checked\) return;/);
assert.match(js, /href="terms\.html#refunds"/, "the full policy is one tap away");
const i18n = fs.readFileSync("assets/i18n.js", "utf8");
for (const [h, b] of [["Politica di rimborso", "Ho letto la politica di rimborso."], ["Politique de remboursement", "J’ai lu la politique de remboursement."], ["Política de reembolso", "He leído la política de reembolso."]]) {
  assert.ok(i18n.includes(`"Refund policy": "${h}"`) && i18n.includes(`"I have read the refund policy.": "${b}"`), h);
}
console.log("Refund policy: shown before every payment; the member ticks that they read it.");
