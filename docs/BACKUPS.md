# DanzStak backups

Owner, 14 Dec 2026: "The nightly AWS Backup plan doesn't exist yet; the newest on-demand backup is from 12 Dec, make a plan", then "make sure you have good back ups".

Stack `DANZSTAK-Backups`, from `infrastructure/backup/template.yaml`, checked by `test-backup-template.cjs`. Created on 14 Dec 2026 by the managing session.

## What protects the data today

| Layer | What it covers | How far back | Where |
|---|---|---|---|
| Point-in-time recovery | 28 DynamoDB tables (all but the three call tables) | any second in the last 35 days | us-west-1 |
| **Nightly backup** (new) | the same 28 tables, and any table added later | one copy a night, kept 35 days | vault `danzstak-backups`, us-west-1 |
| **Nightly copy** (new) | each nightly backup | kept 35 days | vault `danzstak-backups`, us-east-1 |
| On-demand "baseline" backups | 27 tables, taken 12 Dec 2026 (San Francisco time) | until someone deletes them | DynamoDB backups, us-west-1 |

- **When:** every night at **12:30 a.m. San Francisco time**, after the day's work and before Sigmund's 2–6 a.m. night run. AWS Backup may start it up to an hour later and has four hours to finish; the tables are about 17.5 MB in all, so it takes minutes. Backups don't slow the tables down.
- **How long:** **35 days**, the same as point-in-time recovery. Not longer, on purpose: data a member deletes must be gone from backups within a set time, and 35 days is that time (`instructions/00c-design-direction-80-20.md`: "disclose exact retention categories and purge schedules").
- **Why a second region:** a copy in us-east-1 survives a problem with us-west-1, and survives a mistake that deletes something in us-west-1.
- **No early deletes:** both vaults refuse `DeleteRecoveryPoint` and `UpdateRecoveryPointLifecycle` from anyone, so a backup can't be deleted or have its life shortened by mistake or by a stolen login; only the 35-day expiry removes it. The account root can lift this by deleting the vault's access policy. Don't, unless the owner asks.
- **Restore test:** on the **2nd of each month at 11 a.m. San Francisco time**, AWS Backup restores the newest backup of `DANZSTAK-VenueDirectory` into a new, temporary table, then deletes the temporary table. A failed test shows on AWS Backup → Restore testing and in the maintenance sweep.
- **Left out on purpose:** `DANZSTAK-CallSignals`, `DANZSTAK-Presence` and `DanzStak-CallInvites` hold rings and presence for a few minutes; a backup of them would be stale before it finished.

## Not covered yet (waiting on the owner)

- **S3 buckets.** None is in the nightly plan yet. The private contact bucket holds desk addresses, which the owner keeps in one place only, so copying it into the backup vaults is his call. Member photos and videos follow the Delete everywhere rules, so their backup window is his call too.
- **Deletion protection** on the tables: proposed, not switched on.
- **Alerts by email** when a nightly backup fails: not set up. The maintenance sweep and the morning systems check report it instead (below).

## Checks

- The maintenance sweep (the managing session's daily scheduled check) reads AWS Backup's jobs: each of the 28 tables needs a completed backup and a completed copy from the night before. A missing or failed one goes to the owner.
- When SIGMUND-DAILY's morning systems check is built (`docs/sigmund-training/finder.md` Part 15), it should carry the same line, for example "Backups: 28 of 28 last night, copied to us-east-1" (Claude's proposal, not built).
- `test-backup-template.cjs` keeps the template honest: the time, the 35 days, the copy, the three tables left out, the vault rule, the restore test, and no account number.

## Restoring

**Never restore over a live table.** A restore always makes a new table; check it, then point the app at it or copy the rows back.

1. **A few rows or a mistake in the last 35 days:** DynamoDB → the table → Backups → **Restore to point in time**, pick the second before the mistake, give a new name such as `DANZSTAK-Posts-restored-1215`. Compare, then copy back only the rows you need.
2. **A whole table lost:** AWS Backup → Backup vaults → `danzstak-backups` (us-west-1) → the table's newest recovery point → **Restore** → a new table name. If us-west-1 itself is down, use the same recovery point in the us-east-1 vault.
3. A restore brings back exactly what was there, including rows a member has since asked to delete. Run the account eraser again for any member who was erased after the backup's date before the restored table goes live.
4. Deleting the temporary table afterwards is fine; the vault keeps the backup.

## Deploying a change

Two stacks with the same name from the same file, us-east-1 first (it holds the vault the copies go to):

```bash
aws cloudformation deploy --region us-east-1 --stack-name DANZSTAK-Backups --template-file infrastructure/backup/template.yaml --parameter-overrides Role=copy
```

```bash
aws cloudformation deploy --region us-west-1 --stack-name DANZSTAK-Backups --template-file infrastructure/backup/template.yaml --capabilities CAPABILITY_NAMED_IAM --parameter-overrides Role=primary CopyVaultArn=<VaultArn output of the us-east-1 stack>
```

Both stacks have termination protection on, and the vaults are kept if a stack is deleted.
