"use strict";
// DANZSTAK-Sigmund-Finder's template (infrastructure/sigmund-finder/template.yaml): created switched off, one run at a
// time, 15 minutes at most, dry run by default, no way to send mail, no account number or private bucket name. Sigmund's
// own memory table (DANZSTAK-Sigmund): point-in-time recovery, TTL, retained, and the role reaches only its items.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const whole = fs.readFileSync("infrastructure/sigmund-finder/template.yaml", "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF
// The security check's read-only audit role (DANZSTAK-Sigmund-Audit) has its own test, test-sigmund-audit-policy.cjs: it
// lists by nature ("*"), so the finder's own rules below are checked on the template without it.
const auditStart = whole.indexOf("\n  AuditRole:\n"), auditEnd = whole.indexOf("\n  FinderFunction:\n");
assert.ok(auditStart > 0 && auditEnd > auditStart, "the audit role sits just before the finder function");
const t = whole.slice(0, auditStart) + whole.slice(auditEnd);
assert.match(t, /ScheduleExpression: cron\(0 8-13 \? \* \* \*\)/, "six runs a night, midnight-5 am Pacific (owner 26 Dec)");
assert.match(t, /State: DISABLED/, "the schedule is created switched off");
assert.ok(!/State: ENABLED/.test(t));
assert.match(t, /ReservedConcurrentExecutions: 1/, "one run at a time");
assert.match(t, /Timeout: 900/);
assert.match(t, /Default: '1'\n    AllowedValues: \['1', '0'\]/, "dry run unless the owner says otherwise");
assert.match(t, /Handler: sigmund-finder-lambda\.handler/);
// The one SES permission (the inbox, finder.md Part 8): put an address that asked to be removed on the suppression list,
// in us-east-1 where SES sends. Never a send, a read of the list or a removal. SES takes no resource for this action, so
// its statement is the template's only "*", held to that region.
const suppressBlock = (t.split("- Sid: SuppressOptOuts")[1] || "").split("- Sid:")[0];
assert.match(suppressBlock, /Action: \['ses:PutSuppressedDestination'\]\n\s+Resource: '\*'\n\s+Condition:\n\s+StringEquals:\n\s+aws:RequestedRegion: us-east-1\n/, "only PutSuppressedDestination, only in us-east-1");
const withoutSuppress = t.replace("- Sid: SuppressOptOuts" + suppressBlock, "");
assert.equal((t.match(/\bses:/g) || []).length, 1, "one SES action in the whole template");
assert.ok(!/\bses:|sesv2|SendEmail|SendRawEmail|SendBulk|DeleteSuppressed|GetSuppressed|ListSuppressed/i.test(withoutSuppress), "no other SES permission");
assert.ok(!/"\*"|'\*'|Action: \*|Resource: \*/.test(withoutSuppress), "no wildcard action or resource");
// The inbox's key: that one secret, read-only.
const inboxKey = (t.split("- Sid: InboxKey")[1] || "").split("- Sid:")[0];
assert.match(inboxKey, /Action: \['secretsmanager:GetSecretValue'\]\n\s+Resource: !Sub 'arn:aws:secretsmanager:\$\{AWS::Region\}:\$\{AWS::AccountId\}:secret:danzstak\/zoho\/sigmund-read-\*'\n/, "the inbox reads its one key");
assert.ok(!/support-mail|booking-replies|press\//.test(t), "no read of the mail buckets");
// Part 3b: the ledger (sigmund#seen:<host>) and the run log (sigmund#run#<time>) moved to his own table, so the
// sessions-table keys name only what stays there: the cursors and last run, the owner's tasks, the day's spend and the
// asset counters. No "sigmund#*" any more: that pattern would still reach the old ledger and run log.
assert.match(t, /dynamodb:LeadingKeys: \['ops#sigmund', 'sigmund#tasks', 'sigmund#day#\*', 'ops#assets', 'ops#day#\*'\]/, "only its own records in the sessions table");
assert.ok(!/'sigmund#\*'|sigmund#seen|'sigmund#run/.test(t.split("Sid: OwnOpsRecords")[1].split("- Sid:")[0]), "no way back to the old ledger or run log");
assert.match(t, /MEMORY_TABLE: !Ref SigmundTable/, "the finder is told its own table's name by the stack");
assert.ok(!/s3:PutObject'\]\n\s+Resource: !Sub 'arn:aws:s3:::\$\{ContactsBucket\}\/contacts\/(outlets|assets)\.json/.test(t));
assert.match(t, /contacts\/sigmund-found\.json/);
// The verify pass: read-only scans of the directory, and an update that may touch only the verdict fields.
const verdictBlock = (t.split("Sid: VerdictOnUncheckedRows")[1] || "").split("- Sid:")[0];
assert.match(verdictBlock, /Action: \['dynamodb:UpdateItem'\]/);
assert.match(verdictBlock, /table\/DANZSTAK-VenueDirectory/);
assert.match(verdictBlock, /dynamodb:Attributes: \['venueKey', 'contactVerdict', 'contactCheckedAt', 'contactCheckedBy', 'contactFoundOn'\]/, "the same fields as VERDICT_FIELDS, and never an email field");
assert.match(verdictBlock, /dynamodb:ReturnValues: \['NONE'\]/);
const candidates = (t.split("Sid: DirectoryCandidates")[1] || "").split("- Sid:")[0];
assert.match(candidates, /Action: \['dynamodb:BatchGetItem', 'dynamodb:PutItem', 'dynamodb:Scan'\]/);
assert.ok(!/UpdateItem|DeleteItem/.test(candidates), "no unconditioned update or delete on the directory");
assert.ok(!/DeleteItem/.test(t), "nothing is ever deleted");
assert.ok(!/\b\d{12}\b/.test(t), "no account number");
assert.ok(!/danzstak-mailer-queue/.test(t), "the private contacts bucket is a parameter");
assert.ok(!/claude-sonnet|sonnet/i.test(t.split("HaikuJudge")[1] || ""), "Bedrock only for Haiku (Sonnet goes through the Anthropic API key)");

// Sigmund's own memory table (finder.md Part 3): on demand, pk + sk, point-in-time recovery, TTL on expiresAt, kept
// when the stack is deleted or the table replaced.
const resource = name => (t.split(`\n  ${name}:\n`)[1] || "").split(/\n  [A-Za-z]+:\n/)[0];
const table = resource("SigmundTable");
assert.match(table, /^    Type: AWS::DynamoDB::Table$/m);
assert.match(table, /^    DeletionPolicy: Retain$/m, "deleting the stack never deletes his memory");
assert.match(table, /^    UpdateReplacePolicy: Retain$/m, "replacing the table never deletes his memory");
assert.match(table, /TableName: DANZSTAK-Sigmund\n/);
assert.match(table, /BillingMode: PAY_PER_REQUEST/);
assert.match(table, /AttributeDefinitions:\n        - AttributeName: pk\n          AttributeType: S\n        - AttributeName: sk\n          AttributeType: S\n/);
assert.match(table, /KeySchema:\n        - AttributeName: pk\n          KeyType: HASH\n        - AttributeName: sk\n          KeyType: RANGE\n/);
assert.match(table, /PointInTimeRecoverySpecification:\n        PointInTimeRecoveryEnabled: true/);
assert.match(table, /TimeToLiveSpecification:\n        AttributeName: expiresAt\n        Enabled: true/);
assert.ok(!/GlobalSecondaryIndexes|LocalSecondaryIndexes|StreamSpecification/.test(table), "one key, no index or stream to grant");
assert.equal((t.match(/AWS::DynamoDB::Table/g) || []).length, 1, "the stack makes this one table only");
// The role: this new table for its own items (no Scan, no delete, nothing on the table itself), plus exactly the grants
// it already had. 3b moved the ledger, run log and switch here and took those sessions grants away (above).
const memory = (t.split("Sid: OwnMemoryTable")[1] || "").split("- Sid:")[0];
assert.match(memory, /Effect: Allow\n\s+Action: \['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem', 'dynamodb:Query', 'dynamodb:BatchGetItem'\]\n\s+Resource: !Sub 'arn:aws:dynamodb:\$\{AWS::Region\}:\$\{AWS::AccountId\}:table\/DANZSTAK-Sigmund'\n/, "the table itself, no index");
assert.ok(!/Scan|Delete|CreateTable|UpdateTable|TimeToLive|Backup|Export|Restore|Stream|\/index\//.test(memory), "never a scan, a delete or the table itself");
assert.ok(!/DeleteTable|DeleteItem|dynamodb:\*/.test(t), "nothing is ever deleted, and no wildcard on DynamoDB");
const sids = [...t.matchAll(/- Sid: (\w+)/g)].map(match => match[1]);
assert.equal(sids.length, 17, "the 11 statements it had, the open calls' two (his one list: read and keep it, and hear that it isn't there yet), the inbox's two (its key, and the suppression list) and the security check's two (take the audit role, read the two watch keys)");
assert.equal(new Set(sids).size, sids.length);
// Open calls for bands (sigmund-gigs.mjs): that one file, and the listing only for its name.
const calls = (t.split("- Sid: OpenCalls\n")[1] || "").split("- Sid:")[0], callsMissing = (t.split("- Sid: OpenCallsMissingAnswer")[1] || "").split("- Sid:")[0];
assert.match(calls, /Action: \['s3:GetObject', 's3:PutObject'\]\n\s+Resource: !Sub 'arn:aws:s3:::\$\{CodeBucket\}\/sigmund\/open-calls\.json'\n/);
assert.match(callsMissing, /Action: \['s3:ListBucket'\][\s\S]*s3:prefix: \['sigmund\/open-calls\.json'\]/);
for (const sid of ["TakeAuditRole", "WatchKeys"]) assert.ok(sids.includes(sid), sid);
for (const sid of ["OwnOpsRecords", "OwnMemoryTable", "DirectoryCandidates", "VerdictOnUncheckedRows", "SiteOnRowsWithoutOne", "Brain", "ContactSnapshots", "OwnContactsFile", "OwnContactsFileMissingAnswer", "SearchAndJudgeKeys", "HaikuJudge", "InboxKey", "SuppressOptOuts"]) assert.ok(sids.includes(sid), sid);
const tables = [...t.matchAll(/table\/([A-Za-z-]+)/g)].map(match => match[1]);
assert.deepEqual([...new Set(tables)].sort(), ["DANZSTAK-Sessions", "DANZSTAK-Sigmund", "DANZSTAK-VenueDirectory"], "its own table, the sessions table and the directory: no other table");
assert.equal(tables.filter(name => name === "DANZSTAK-Sigmund").length, 1, "the memory table is reached by one statement");
const statement = sid => (t.split(`Sid: ${sid}`)[1] || "").split("- Sid:")[0];
assert.match(statement("OwnOpsRecords"), /Action: \['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem'\]/, "the sessions grants stay as they are until 3b");
for (const sid of ["DirectoryCandidates", "VerdictOnUncheckedRows", "SiteOnRowsWithoutOne"]) assert.match(statement(sid), /table\/DANZSTAK-VenueDirectory'/);
// The watch (finder.md Part 13) reads two more snapshots, read only: the touched hosts and the owner's names list.
const snapshots = statement("ContactSnapshots");
assert.match(snapshots, /Action: \['s3:GetObject'\]/);
for (const key of ["contacts/touched-hosts.json", "contacts/owner-names.json"]) assert.ok(snapshots.includes(`\${ContactsBucket}/${key}'`), key);
assert.ok(!/(touched-hosts|owner-names)\.json/.test(t.split("Sid: ContactSnapshots")[0] + (t.split("Sid: ContactSnapshots")[1] || "").split("- Sid:").slice(1).join("- Sid:")), "and nothing else may touch them");
console.log("test-sigmund-finder-template: all checks passed");
