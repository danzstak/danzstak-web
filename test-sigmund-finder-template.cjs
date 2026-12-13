"use strict";
// DANZSTAK-Sigmund-Finder's template (infrastructure/sigmund-finder/template.yaml): created switched off, one run at a
// time, 15 minutes at most, dry run by default, no way to send mail, no account number or private bucket name.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const t = fs.readFileSync("infrastructure/sigmund-finder/template.yaml", "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF
assert.match(t, /ScheduleExpression: rate\(3 hours\)/);
assert.match(t, /State: DISABLED/, "the schedule is created switched off");
assert.ok(!/State: ENABLED/.test(t));
assert.match(t, /ReservedConcurrentExecutions: 1/, "one run at a time");
assert.match(t, /Timeout: 900/);
assert.match(t, /Default: '1'\n    AllowedValues: \['1', '0'\]/, "dry run unless the owner says otherwise");
assert.match(t, /Handler: sigmund-finder-lambda\.handler/);
assert.ok(!/\bses:|sesv2|SendEmail|SendRawEmail/i.test(t), "no SES permission");
assert.ok(!/"\*"|'\*'|Action: \*|Resource: \*/.test(t), "no wildcard action or resource");
assert.match(t, /dynamodb:LeadingKeys: \['ops#sigmund', 'sigmund#\*', 'ops#assets', 'ops#day#\*'\]/, "only its own records in the sessions table");
assert.ok(!/s3:PutObject'\]\n\s+Resource: !Sub 'arn:aws:s3:::\$\{ContactsBucket\}\/contacts\/(outlets|assets)\.json/.test(t));
assert.match(t, /contacts\/sigmund-found\.json/);
assert.ok(!/\b\d{12}\b/.test(t), "no account number");
assert.ok(!/danzstak-mailer-queue/.test(t), "the private contacts bucket is a parameter");
assert.ok(!/claude-sonnet|sonnet/i.test(t.split("HaikuJudge")[1] || ""), "Bedrock only for Haiku (Sonnet goes through the Anthropic API key)");
console.log("test-sigmund-finder-template: all checks passed");
