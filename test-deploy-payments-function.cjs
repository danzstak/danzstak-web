// Every Auth API deploy also puts the same code on the payments function, and never touches its settings.
//
// DANZSTAK-TourManager-Stripe-Test runs the Auth API code (handler index.handler). API Gateway sends it both Stripe
// webhooks, booking-credit and contact-unlock checkout and POST /tour-manager/emails/send. deploy.yml only updated
// DANZSTAK-Auth-API, so on 14 Dec 2026 the payments function still ran 11 Dec code: the 13 Dec booking-email changes
// never reached venues. Its settings (Stripe keys, the live switch) stay a CloudShell job.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

// Windows runners check files out with CRLF line endings: read both files with plain \n.
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const script = read("aws-deploy-auth-api.ps1");
const name = "DANZSTAK-TourManager-Stripe-Test";

// 1. The script names the payments function once and uploads the same bundle to it, inside Invoke-Change (dry runs plan it).
const named = script.match(/^\s*\$PaymentsFunctionName\s*=\s*"([^"]+)"\s*$/m);
assert.ok(named, "the script names the payments function in $PaymentsFunctionName");
assert.equal(named[1], name, "the payments function is DANZSTAK-TourManager-Stripe-Test");
const uploads = [...script.matchAll(/aws lambda update-function-code `\s*--region \$Region `\s*--function-name (\$\w+) `\s*--zip-file "fileb:\/\/\$Bundle"/g)];
assert.deepEqual(uploads.map(match => match[1]).sort(), ["$FunctionName", "$PaymentsFunctionName"], "the Auth API and the payments function get the same $Bundle");
const upload = uploads.find(match => match[1] === "$PaymentsFunctionName").index;
const change = script.lastIndexOf('Invoke-Change "Upload the same code to the payments function', upload);
assert.ok(change > 0 && !script.slice(change, upload).includes("\n  }\n"), "the payments upload sits inside its own Invoke-Change");
assert.ok(upload > script.indexOf("--function-name $FunctionName `\n      --zip-file"), "the payments function is updated after the Auth API code");

// 2. Code only: nothing in the script changes the payments function's settings.
for (const line of script.split("\n")) {
  if (!line.includes("$PaymentsFunctionName")) continue;
  assert.doesNotMatch(line, /update-function-configuration|--environment|put-function-concurrency|--memory-size|--timeout/, `the payments function's settings are never changed: ${line.trim()}`);
}

// 3. After the upload it checks the function finished and runs the very same code as the Auth API.
const block = script.slice(change, script.indexOf("\n  }\n", upload) + 4);
assert.match(block, /aws lambda wait function-updated --region \$Region --function-name \$PaymentsFunctionName/, "the run waits for the payments function to finish updating");
assert.match(block, /\$paymentsAfter\.LastUpdateStatus -ne "Successful"/, "a failed payments update fails the run");
assert.match(block, /\$paymentsAfter\.CodeSha256 -ne \$configuration\.CodeSha256/, "both functions must end with the same code");

// 4. A role that can't reach it yet says so and goes on: the Auth API deploy is never blocked by it.
const readAt = script.indexOf("$paymentsJson = aws lambda get-function-configuration --region $Region --function-name $PaymentsFunctionName");
assert.ok(readAt > 0 && readAt < change, "the script reads the payments function before changing it");
const quiet = script.lastIndexOf('$ErrorActionPreference = "SilentlyContinue"', readAt);
assert.ok(quiet > 0 && script.slice(quiet, readAt).split("\n").length <= 2, "a denied read doesn't throw (errors are quiet just for the read)");
const skip = script.slice(readAt, change);
assert.match(skip, /^[^\n]*2>\$null\n\s*\$paymentsReadExit = \$LASTEXITCODE\n\s*\$ErrorActionPreference = \$previousErrorPreference/, "the read's exit code is kept and errors throw again right after");
assert.match(skip, /::warning::SKIP {2}Payments function code/, "a denied read is a visible warning, and the code stays as it is");
assert.match(skip, /\.Handler -ne "index\.handler"[^\n]*throw/, "a payments function with another handler is left alone");

// 5. The deploy role may read it and upload code, and nothing more.
const boundary = read("infrastructure/github-deploy/bootstrap.yaml");
const statement = boundary.match(/- Sid: PaymentsFunctionCode\n\s+Effect: Allow\n\s+Action: \[([^\]]+)\]\n\s+Resource:\n((?:\s+- !Sub [^\n]+\n)+)/);
assert.ok(statement, "bootstrap.yaml has the PaymentsFunctionCode statement");
assert.deepEqual(statement[1].split(",").map(action => action.trim().replace(/'/g, "")).sort(), ["lambda:GetFunction", "lambda:GetFunctionConfiguration", "lambda:UpdateFunctionCode"], "code only: read and upload, no settings");
assert.deepEqual(statement[2].trim().split("\n").map(line => line.trim()), [`- !Sub 'arn:aws:lambda:\${AWS::Region}:\${AWS::AccountId}:function:${name}'`], "only the payments function");
const appFunctions = boundary.match(/- Sid: AppFunctions[\s\S]*?(?=\n\s+- Sid:)/)[0];
assert.ok(!appFunctions.includes(name), "the payments function is not in AppFunctions (which may change settings)");

console.log("Payments function deploy checks passed: every Auth API deploy uploads the same code to DANZSTAK-TourManager-Stripe-Test (planned in dry runs, checked by code hash), never changes its settings, warns and goes on if the role can't reach it, and the deploy role may only read it and upload code.");
