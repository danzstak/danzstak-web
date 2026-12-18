"use strict";
// DANZSTAK-Sigmund-Audit (infrastructure/sigmund-finder/template.yaml; finder.md Part 8, connectors aws-audit and backups).
// Owner 17 Dec 2026, Code's list: "Role DANZSTAK-Sigmund-Audit is read only: never GetSecretValue, the only write is
// s3:PutObject on reports/*." Only the finder's own role can take it, and the finder's role reads the owner's two
// read-only keys (GitHub, Stripe) and nothing more for it. The morning rule calls the finder with its own event.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const t = fs.readFileSync("infrastructure/sigmund-finder/template.yaml", "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF

const start = t.indexOf("\n  AuditRole:\n"), end = t.indexOf("\n  FinderFunction:\n");
assert.ok(start > 0 && end > start, "the audit role is in the finder's stack");
const role = t.slice(start, end);
assert.match(role, /RoleName: DANZSTAK-Sigmund-Audit\n/);
assert.match(role, /MaxSessionDuration: 3600/);

// Trust: the finder's own role, and nothing else.
const trust = role.split("AssumeRolePolicyDocument:")[1].split("Policies:")[0];
assert.match(trust, /Principal: \{ AWS: !GetAtt FinderRole\.Arn \}\n\s+Action: sts:AssumeRole\n/);
assert.equal((trust.match(/Principal:/g) || []).length, 1, "one principal");
assert.ok(!/Service:|Federated|\*/.test(trust), "no service, no federation, no wildcard");

// The statements, by Sid.
const statements = Object.fromEntries(role.split("- Sid: ").slice(1).map(block => [block.split("\n")[0].trim(), block]));
const actionsOf = block => [...(block.match(/Action: \[([^\]]*)\]/)?.[1] || "").matchAll(/'([^']+)'/g)].map(match => match[1]);
const allowed = Object.entries(statements).filter(([, block]) => /Effect: Allow/.test(block)).flatMap(([, block]) => actionsOf(block));
assert.deepEqual(allowed.sort(), [
  "backup:ListBackupJobs", "backup:ListCopyJobs",
  "cloudtrail:DescribeTrails", "cloudtrail:GetTrailStatus", "cloudtrail:LookupEvents",
  "cognito-idp:ListUsersInGroup",
  "dynamodb:Query",
  "ec2:DescribeSecurityGroups",
  "iam:GetPolicy", "iam:GetPolicyVersion", "iam:GetRole", "iam:GetRolePolicy", "iam:ListAccessKeys", "iam:ListAttachedRolePolicies", "iam:ListRolePolicies", "iam:ListRoles", "iam:ListUsers",
  "lambda:GetFunctionConfiguration", "lambda:ListFunctions",
  "logs:DescribeLogGroups", "logs:GetQueryResults", "logs:StartQuery",
  "s3:GetAccountPublicAccessBlock", "s3:GetBucketPolicyStatus", "s3:GetBucketPublicAccessBlock", "s3:ListAllMyBuckets", "s3:PutObject",
  "secretsmanager:ListSecrets",
  "ses:GetEmailIdentity", "ses:ListEmailIdentities"
].sort(), "read-only actions, exactly these, plus the one write");
const writes = allowed.filter(action => !/^[a-z0-9-]+:(List|Get|Describe|Lookup|Query|StartQuery)/.test(action));
assert.deepEqual(writes, ["s3:PutObject"], "the only write is the day's report");
assert.match(statements.TheReport, /Action: \['s3:PutObject'\]\n\s+Resource: !Sub 'arn:aws:s3:::\$\{CodeBucket\}\/reports\/\*'\n/, "and only under reports/ in his private bucket");
assert.ok(!allowed.some(action => /\*/.test(action)), "no wildcard action");
assert.ok(!/GetSecretValue/.test(Object.entries(statements).filter(([, block]) => /Effect: Allow/.test(block)).map(([, block]) => block).join("")), "never allowed a secret's value");
assert.match(statements.NeverSecretValues, /Effect: Deny\n\s+Action: \['secretsmanager:GetSecretValue', 'secretsmanager:BatchGetSecretValue'\]\n\s+Resource: '\*'/, "and denied it outright");
assert.ok(!/iam:(Create|Put|Attach|Detach|Delete|Update|PassRole|Tag)|sts:AssumeRole'|kms:|ssm:/.test(role.split("Policies:")[1]), "no IAM change, no other role, no KMS or parameters");
// Narrow where it can be: the owner group in the member pool, the admin log's lines, the log groups it queries.
assert.match(statements.OwnerGroup, /Resource: !Sub 'arn:aws:cognito-idp:us-east-1:\$\{AWS::AccountId\}:userpool\/\$\{UserPoolId\}'/);
assert.match(statements.AdminLog, /table\/DANZSTAK-Tours'\n\s+Condition:\n\s+ForAllValues:StringEquals:\n\s+dynamodb:LeadingKeys: \['ops-log'\]/, "only the admin log's partition");
assert.match(statements.LogQueries, /log-group:\/aws\/lambda\/\*'\n\s+- !Sub 'arn:aws:logs:\*:\$\{AWS::AccountId\}:log-group:\/aws\/apigateway\/DANZSTAK-Auth-HTTP-API\*'/);

// The finder's role: take this role by name (no reference loop) and read the two owner keys, nothing else new.
const finderRole = t.slice(t.indexOf("\n  FinderRole:\n"), start);
assert.match(finderRole, /- Sid: TakeAuditRole\n\s+Effect: Allow\n\s+Action: \['sts:AssumeRole'\]\n\s+Resource: !Sub 'arn:aws:iam::\$\{AWS::AccountId\}:role\/DANZSTAK-Sigmund-Audit'\n/);
assert.match(finderRole, /- Sid: WatchKeys\n\s+Effect: Allow\n\s+Action: \['secretsmanager:GetSecretValue'\]\n\s+Resource:\n\s+- !Sub 'arn:aws:secretsmanager:\$\{AWS::Region\}:\$\{AWS::AccountId\}:secret:danzstak\/github\/sigmund-watch-\*'\n\s+- !Sub 'arn:aws:secretsmanager:\$\{AWS::Region\}:\$\{AWS::AccountId\}:secret:danzstak\/stripe\/sigmund-read-\*'\n/);
assert.ok(!/!GetAtt AuditRole/.test(finderRole), "the finder's role names the audit role, never references it (the trust would loop)");

// The function is told the role and the pool; the morning rule sends the security event at 7:20 a.m. Pacific.
assert.match(t, /AUDIT_ROLE_ARN: !GetAtt AuditRole\.Arn\n\s+USER_POOL_ID: !Ref UserPoolId\n/);
const rule = t.slice(t.indexOf("\n  SecuritySchedule:\n"));
assert.match(rule, /Name: DANZSTAK-Sigmund-Security\n/);
assert.match(rule, /ScheduleExpression: cron\(20 15 \? \* \* \*\)\n/, "15:20 UTC, 7:20 a.m. San Francisco time in winter, after the night runs and before 9 a.m.");
assert.match(rule, /Input: '\{"source":"danzstak\.security-check"\}'/);
assert.match(rule, /SecuritySchedulePermission:\n\s+Type: AWS::Lambda::Permission\n[\s\S]*SourceArn: !GetAtt SecuritySchedule\.Arn/);

// No account number and no private contacts bucket name in the stack.
assert.ok(!/\b\d{12}\b/.test(t), "no account number");

console.log("DANZSTAK-Sigmund-Audit: read only, never a secret's value, its one write reports/, taken only by the finder; the 7:20 a.m. rule sends the security event.");
