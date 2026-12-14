"use strict";
// DANZSTAK-Backups (infrastructure/backup/template.yaml, docs/BACKUPS.md): a nightly backup of every DynamoDB table
// except the three short-lived call tables, at 12:30 a.m. San Francisco time (outside Sigmund's 2-6 a.m. night run),
// kept 35 days and copied to us-east-1, in a vault that refuses early deletes, with a monthly restore test.
// The template never reads or writes table items, never deletes a table and holds no account number.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const t = fs.readFileSync("infrastructure/backup/template.yaml", "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF

assert.ok(!/\b\d{12}\b/.test(t), "no account number: the stack fills it in");
assert.match(t, /AllowedValues: \[primary, copy\]/, "one file, deployed as the copy vault (us-east-1) and the primary (us-west-1)");

// When and how long
assert.match(t, /ScheduleExpression: cron\(30 0 \* \* \? \*\)\n\s+ScheduleExpressionTimezone: America\/Los_Angeles/, "nightly at 12:30 a.m. San Francisco time");
const hour = Number(t.match(/ScheduleExpression: cron\(\d+ (\d+) \* \* \? \*\)/)[1]);
assert.ok(hour < 2 || hour >= 7, "never inside Sigmund's 2-6 a.m. night run");
assert.match(t, /RetentionDays:\n\s+Type: Number\n\s+Default: 35\n\s+MinValue: 7\n\s+MaxValue: 35/, "kept 35 days, never longer (the purge window owed to deleted data)");
assert.equal((t.match(/DeleteAfterDays: !Ref RetentionDays/g) || []).length, 2, "the nightly backup and its us-east-1 copy both expire");
assert.match(t, /CopyActions:\n\s+- DestinationBackupVaultArn: !Ref CopyVaultArn/, "every night is copied to the other region");

// What
assert.match(t, /table\/\*\n\s+NotResources:/, "every table, so a new table is backed up from its first night");
for (const table of ["DANZSTAK-CallSignals", "DANZSTAK-Presence", "DanzStak-CallInvites"]) assert.match(t, new RegExp(`table/${table}\\n`), `${table} is left out (rings and presence last minutes)`);
assert.ok(!/s3:::|AWS::S3::/.test(t), "no bucket is backed up until the owner says which (docs/BACKUPS.md)");

// The vault
assert.match(t, /Effect: Deny\n\s+Principal: \{ AWS: "\*" \}\n\s+Action:\n\s+- backup:DeleteRecoveryPoint\n\s+- backup:UpdateRecoveryPointLifecycle/, "nobody deletes a backup early or shortens its life");
assert.match(t, /Type: AWS::Backup::BackupVault\n\s+DeletionPolicy: Retain/, "deleting the stack keeps the vault");

// The role: AWS's own backup and restore policies only, for the backup service only
const role = t.split("BackupRole:\n")[1].split("\n\n")[0];
assert.match(role, /Principal: \{ Service: backup\.amazonaws\.com \}/);
assert.deepEqual(role.match(/policy\/service-role\/\S+/g), ["policy/service-role/AWSBackupServiceRolePolicyForBackup", "policy/service-role/AWSBackupServiceRolePolicyForRestores"]);
assert.ok(!/^\s+Policies:/m.test(role), "no hand-written permissions");
assert.ok(!/dynamodb:(DeleteTable|DeleteItem|PutItem|UpdateItem|Scan|Query|GetItem)/.test(t), "never touches table items, never deletes a table");

// The monthly restore test
assert.match(t, /Type: AWS::Backup::RestoreTestingPlan/);
assert.match(t, /cron\(0 11 2 \* \? \*\)\n\s+ScheduleExpressionTimezone: America\/Los_Angeles/, "2nd of the month, 11 a.m. San Francisco time");
assert.match(t, /ProtectedResourceArns:\n\s+- !Sub .*table\/DANZSTAK-VenueDirectory\n/, "one table, restored into a temporary copy");

// The guide says the same
const doc = fs.readFileSync("docs/BACKUPS.md", "utf8");
for (const line of ["12:30 a.m. San Francisco time", "35 days", "us-east-1", "Never restore over a live table", "point-in-time"]) assert.ok(doc.includes(line), `docs/BACKUPS.md says "${line}"`);
assert.ok(!/\b\d{12}\b/.test(doc), "no account number in the guide");
console.log("backup template: nightly 12:30 a.m. SF, 35 days, copy to us-east-1, call tables out, no early deletes, monthly restore test");
