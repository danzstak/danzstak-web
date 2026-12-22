// No AWS account number in this public repository (owner: "No secrets and no AWS account number in the repo or chat").
//
// Until 15 Dec 2026 the production account number sat in 7 files (47 times): the Auth API deploy script, the Engagement
// template, the support-email and data-recovery scripts and three tests. Scripts now use the account they are signed in
// to (`aws sts get-caller-identity`, `$identity.Account`), templates use ${AWS::AccountId}, and tests use a placeholder.
// This check fails on any 12-digit account in an ARN or an account setting, except AWS's documented example numbers.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const PLACEHOLDERS = new Set(["000000000000", "111122223333", "123456789012"]);
const PATTERNS = [
  /arn:aws[a-z-]*:[a-z0-9-]*:[a-z0-9-]*:(\d{12}):/g, // arn:aws:<service>:<region>:<account>:...
  /\b(?:account|accountid|account_id|aws_account_id)["']?\s*[:=]\s*["']?(\d{12})\b/gi, // Account = "...", AWS_ACCOUNT_ID: ...
  /\$(?:recovery)?account\w*\s+-(?:ne|eq)\s+['"](\d{12})['"]/gi // PowerShell comparisons with a fixed account
];

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
assert.ok(files.length > 100, "git ls-files lists the repository");
const found = [];
let scanned = 0;
for (const file of files) {
  if (/\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|mp3|mp4|webm|pdf|zip)$/i.test(file)) continue;
  let text;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 3_000_000) continue;
    text = fs.readFileSync(file, "utf8");
  } catch { continue; }
  if (text.includes("\0")) continue;
  scanned += 1;
  for (const pattern of PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      if (PLACEHOLDERS.has(match[1])) continue;
      const line = text.slice(0, match.index).split("\n").length;
      found.push(`${file}:${line}`); // never print the number itself
    }
  }
}
assert.deepEqual(found, [], "an AWS account number is written in the repository; use the signed-in account, ${AWS::AccountId} or a placeholder");

// The scripts that used to hold it now read the account they run in.
const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
assert.match(deploy, /\$identity = \$identityJson \| ConvertFrom-Json/, "the deploy script reads the account it is signed in to");
assert.match(fs.readFileSync("aws-configure-support-email.ps1", "utf8"), /\$AccountId = aws sts get-caller-identity --query Account --output text/, "the support-email script reads its account");
for (const file of ["aws-configure-data-recovery.ps1", "test-live-data-recovery.ps1"]) {
  assert.match(fs.readFileSync(file, "utf8"), /get-function-configuration --region \$Region --function-name DANZSTAK-Auth-API[\s\S]*if \(\$productionExit -ne 0\) \{ throw/, `${file} only runs in the account that runs DANZSTAK-Auth-API`);
}

console.log(`Account number checks passed: ${scanned} tracked text files hold no AWS account number (ARNs, account settings or fixed comparisons); scripts use the account they are signed in to.`);
