"use strict";
// DANZSTAK-Backups (infrastructure/backup/template.yaml, docs/BACKUPS.md): a nightly backup of every DynamoDB table
// except the three short-lived call tables, at 12:30 a.m. San Francisco time (outside Sigmund's 2-6 a.m. night run),
// kept 35 days and copied to us-east-1, in a vault that refuses early deletes, with a monthly restore test.
// Buckets named at deploy time (the media bucket first, owner 14 Dec: "save everything") ride the same plan.
// The template never reads or writes table items, never deletes a table and holds no account number or bucket name.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const t = fs.readFileSync("infrastructure/backup/template.yaml", "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF

assert.ok(!/\b\d{12}\b/.test(t), "no account number: the stack fills it in");
assert.match(t, /AllowedValues: \[primary, copy\]/, "one file, deployed as the copy vault (us-east-1) and the primary (us-west-1)");

// When and how long
assert.match(t, /ScheduleExpression: cron\(30 0 \* \* \? \*\)\n\s+ScheduleExpressionTimezone: America\/Los_Angeles/, "nightly at 12:30 a.m. San Francisco time");
for (const [, h] of t.matchAll(/ScheduleExpression: cron\(\d+ (\d+) \* \* \? \*\)/g)) assert.ok(Number(h) < 2 || Number(h) >= 7, "never inside Sigmund's 2-6 a.m. night run");
assert.match(t, /RetentionDays:\n\s+Type: Number\n\s+Default: 35\n\s+MinValue: 7\n\s+MaxValue: 35/, "kept 35 days, never longer (the purge window owed to deleted data)");
assert.equal((t.match(/DeleteAfterDays: !Ref RetentionDays/g) || []).length, 4, "both plans' nightly backups and their copies all expire");
assert.equal((t.match(/DeleteAfterDays:/g) || []).length, 4, "no other keep time anywhere");
assert.match(t, /CopyActions:\n\s+- DestinationBackupVaultArn: !Ref CopyVaultArn/, "every night is copied to the other region");

// What
assert.match(t, /table\/\*\n\s+NotResources:/, "every table, so a new table is backed up from its first night");
for (const table of ["DANZSTAK-CallSignals", "DANZSTAK-Presence", "DanzStak-CallInvites"]) assert.match(t, new RegExp(`table/${table}\\n`), `${table} is left out (rings and presence last minutes)`);
// Buckets (owner 14 Dec: "save everything"): only the ones named at deploy time, and no bucket name in the repo.
assert.match(t, /S3BucketArns:\n\s+Type: CommaDelimitedList\n\s+Default: ""/, "the bucket list is a deploy-time value, empty by default");
assert.ok(!/s3:::[a-z0-9]/.test(t) && !/call-signaling-mediabucket|mailer-queue|sigmund-private|support-mail-|marketing-assets-|booking-replies-/i.test(t), "no bucket name in the template");
assert.match(t, /HasBuckets: !Not \[!Equals \[!Join \["", !Ref S3BucketArns\], ""\]\]\n\s+BacksUpBuckets: !And \[!Condition IsPrimary, !Condition HasBuckets\]/);
assert.match(t, /BucketSelection:\n\s+Type: AWS::Backup::BackupSelection\n\s+Condition: BacksUpBuckets\n\s+Properties:\n\s+BackupPlanId: !Ref NightlyPlan\n\s+BackupSelection:\n\s+SelectionName: danzstak-buckets\n\s+IamRoleArn: !GetAtt BackupRole\.Arn\n\s+Resources: !Ref S3BucketArns/, "the named buckets ride the same nightly plan: 35 days, copied to us-east-1");
// us-east-1's own buckets (support mail received there, marketing assets): a small plan in that region, same time and keep,
// the role the us-west-1 stack made, and a copy back to us-west-1 when that vault is given.
assert.match(t, /CopyRegionBuckets: !And \[!Not \[!Condition IsPrimary\], !Condition HasBuckets\]/);
const east = t.split("EastBucketPlan:\n")[1].split("\n\n")[0];
assert.match(east, /Condition: CopyRegionBuckets/);
assert.match(east, /ScheduleExpression: cron\(30 0 \* \* \? \*\)\n\s+ScheduleExpressionTimezone: America\/Los_Angeles/, "the same 12:30 a.m. San Francisco time");
assert.equal((east.match(/DeleteAfterDays: !Ref RetentionDays/g) || []).length, 2, "kept 35 days, the copy too");
assert.match(east, /CopyActions: !If\n\s+- CopyRegionSendsBack\n\s+- - DestinationBackupVaultArn: !Ref CopyVaultArn/, "copied to the other region");
assert.match(t, /EastBucketSelection:\n\s+Type: AWS::Backup::BackupSelection\n\s+Condition: CopyRegionBuckets\n\s+Properties:\n\s+BackupPlanId: !Ref EastBucketPlan\n\s+BackupSelection:\n\s+SelectionName: danzstak-buckets\n\s+IamRoleArn: !Sub arn:\$\{AWS::Partition\}:iam::\$\{AWS::AccountId\}:role\/DanzStak-Backup\n\s+Resources: !Ref S3BucketArns/);
assert.ok(!/EastBucket[\s\S]*Type: AWS::IAM::/.test(t.split("EastBucketPlan:")[1].split("RestoreTest:")[0]), "no second role in us-east-1");

// The vault
assert.match(t, /Effect: Deny\n\s+Principal: \{ AWS: "\*" \}\n\s+Action:\n\s+- backup:DeleteRecoveryPoint\n\s+- backup:UpdateRecoveryPointLifecycle/, "nobody deletes a backup early or shortens its life");
assert.match(t, /Type: AWS::Backup::BackupVault\n\s+DeletionPolicy: Retain/, "deleting the stack keeps the vault");

// The role: AWS's own backup and restore policies only, for the backup service only
const role = t.split("BackupRole:\n")[1].split("\n\n")[0];
assert.match(role, /Principal: \{ Service: backup\.amazonaws\.com \}/);
assert.deepEqual(role.match(/iam::aws:policy\/\S+/g), ["iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup", "iam::aws:policy/service-role/AWSBackupServiceRolePolicyForRestores", "iam::aws:policy/AWSBackupServiceRolePolicyForS3Backup", "iam::aws:policy/AWSBackupServiceRolePolicyForS3Restore"]);
assert.ok(!/^\s+Policies:/m.test(role), "no hand-written permissions");
assert.ok(!/dynamodb:(DeleteTable|DeleteItem|PutItem|UpdateItem|Scan|Query|GetItem)/.test(t), "never touches table items, never deletes a table");

// The monthly restore test
assert.match(t, /Type: AWS::Backup::RestoreTestingPlan/);
assert.match(t, /cron\(0 11 2 \* \? \*\)\n\s+ScheduleExpressionTimezone: America\/Los_Angeles/, "2nd of the month, 11 a.m. San Francisco time");
assert.match(t, /ProtectedResourceArns:\n\s+- !Sub .*table\/DANZSTAK-VenueDirectory\n/, "one table, restored into a temporary copy");

// The guide says the same
const doc = fs.readFileSync("docs/BACKUPS.md", "utf8");
for (const line of ["12:30 a.m. San Francisco time", "35 days", "us-east-1", "Never restore over a live table", "point-in-time", "save everything", "make sure that users items dont get deleted unless that user deletes the items", "delete everywhere means delete thier shit. its gone", "never the live one", "never copy back a file or row its member deleted"]) assert.ok(doc.includes(line), `docs/BACKUPS.md says "${line}"`);
assert.ok(!/call-signaling-mediabucket|mailer-queue|sigmund-private|support-mail-|marketing-assets-|booking-replies-/i.test(doc), "no bucket name in the guide");
assert.ok(!/\b\d{12}\b/.test(doc), "no account number in the guide");
console.log("backup template: nightly 12:30 a.m. SF, 35 days, copy to us-east-1, call tables out, buckets named at deploy, no early deletes, monthly restore test");
