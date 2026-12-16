# DanzStak backups

Owner, 14 Dec 2026: "The nightly AWS Backup plan doesn't exist yet; the newest on-demand backup is from 12 Dec, make a plan", then "make sure you have good back ups". Then the rules for members' things:

- **"save everything"**, and **"make sure that users items dont get deleted unless that user deletes the items"**: nothing a member made is removed by DanzStak on its own. The one exception is Dailies, which vanish after 24 hours by design. Owner 15 Dec, asked whether to keep Dailies: **"no after 24 hours."** A Daily and its picture or video go 24 hours after posting (the scheduled Stories cleanup, the table's time-to-live, and the `stories/` rule as a backstop); only the nightly backups still hold one, locked, until they age out after 35 days, and a restore never brings it back (see Restoring).
- **"delete everywhere means delete thier shit. its gone"**: when a member deletes something, every stored copy goes at once: the live file, its old versions in the bucket and the CDN copy (`infrastructure/auth-api/media-purge.mjs`). Only the nightly backups still hold it, locked, until they age out after 35 days, and a restore never brings it back (see Restoring).

Stack `DANZSTAK-Backups`, from `infrastructure/backup/template.yaml`, checked by `test-backup-template.cjs`. Created on 14 Dec 2026 by the managing session.

## What protects the data today

| Layer | What it covers | How far back | Where |
|---|---|---|---|
| Point-in-time recovery | 28 DynamoDB tables (all but the three call tables) | any second in the last 35 days | us-west-1 |
| **Nightly backup** (new) | the same 28 tables, and any table added later | one copy a night, kept 35 days | vault `danzstak-backups`, us-west-1 |
| **Nightly bucket backup** (new) | the four buckets in us-west-1: members' photos, videos and EPK files (the media bucket), the private contact store, Sigmund's private bucket, and support mail | one copy a night, kept 35 days | vault `danzstak-backups`, us-west-1 |
| **Nightly bucket backup, us-east-1** (new) | the three buckets in us-east-1: support mail received there, marketing assets, and raw booking-reply emails (added 15 Dec) | one copy a night, kept 35 days | vault `danzstak-backups`, us-east-1 |
| **Nightly copy** (new) | each nightly backup, tables and buckets, copied to the other region | kept 35 days | us-west-1's go to us-east-1; us-east-1's go to us-west-1 |
| On-demand "baseline" backups | 27 tables, taken 12 Dec 2026 (San Francisco time) | until someone deletes them | DynamoDB backups, us-west-1 |

- **When:** every night at **12:30 a.m. San Francisco time**, after the day's work and before Sigmund's 2–6 a.m. night run. AWS Backup may start it up to an hour later and has four hours to finish; the tables are about 17.5 MB in all and the buckets a few hundred MB, so it takes minutes. Backups don't slow the tables down.
- **How long:** **35 days**, the same as point-in-time recovery. Not longer, on purpose: data a member deletes must be gone from backups within a set time, and 35 days is that time (`instructions/00c-design-direction-80-20.md`: "disclose exact retention categories and purge schedules").
- **Why a second region:** a copy in us-east-1 survives a problem with us-west-1, and survives a mistake that deletes something in us-west-1.
- **No early deletes:** both vaults refuse `DeleteRecoveryPoint` and `UpdateRecoveryPointLifecycle` from anyone, so a backup can't be deleted or have its life shortened by mistake or by a stolen login; only the 35-day expiry removes it. The account root can lift this by deleting the vault's access policy. Don't, unless the owner asks.
- **Restore test:** on the **2nd of each month at 11 a.m. San Francisco time**, AWS Backup restores the newest backup of `DANZSTAK-VenueDirectory` into a new, temporary table, then deletes the temporary table. A failed test shows on AWS Backup → Restore testing and in the maintenance sweep.
- **Deletion protection:** switched on for all 31 DynamoDB tables in us-west-1 on 14 Dec 2026 (owner: "ook do it make the switch"). A table can't be deleted, by hand or by a stack, until someone switches it off for that one table first; reads, writes and backups work as before. A new table needs it switched on when it's made.
- **Left out on purpose:** `DANZSTAK-CallSignals`, `DANZSTAK-Presence` and `DanzStak-CallInvites` hold rings and presence for a few minutes; a backup of them would be stale before it finished.

## Raw booking-reply emails

Owner 15 Dec 2026, asked "Booking replies: keep the raw emails and back them up?": **"yes"**. The emails venues, shops and stations send to `<token>@reply.danzstak.com` are kept as they arrived, in the private booking-reply bucket (us-east-1, under `incoming/`):

- The 30-day expiry rule is gone (changed 15 Dec, about 5:25 p.m. San Francisco time); the two kept from 15 Nov were saved the day they were due to go.
- Versioning is on, which the nightly backups need. A copy that is deleted keeps its old version for one day, then it goes (rule `PurgeDeletedBookingReplies`), the same as members' media.
- The bucket is in the us-east-1 backup plan, copied each night to us-west-1, kept 35 days.
- `scripts/configure-booking-replies.sh` and `aws-configure-booking-replies.ps1` set the same rules, so a rebuild keeps the emails too.

## Nothing in storage can be made public

Owner 15 Dec 2026, asked "do you want one account-wide setting so nothing in storage can ever be made public?": **"yes"**. On 15 Dec (about 5:22 p.m. San Francisco time) the account's S3 Block Public Access was switched on: no bucket or file anywhere in the account can be given a public policy or a public ACL from now on (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`). Every bucket was checked first: all but one were already private.

- **The fourth switch is on too (16 Dec).** The marketing-assets bucket (us-east-1) held one public picture, `christmas-2026.jpg`, which the owner made public himself on 28 Nov. Asked on 15 Dec "Can I turn on the last storage switch (block all public access to the storage account) and make the christmas-2026.jpg picture private?", he said **"yes to all that"**. On 15 Dec at 10:18 p.m. San Francisco time `RestrictPublicBuckets` was switched on, so all four switches are on for the whole account. An unsigned request for the picture now gets AccessDenied from S3 (checked 10:19 p.m.). The bucket's old public statement is still in its policy but has no effect while the account switch is on. Nothing in this repo linked to the picture.
- The site itself is served by Amplify and the media through CloudFront; neither needs a public bucket.

## Not covered yet (waiting on the owner)

- **Raw support mail** still expires after a year, by a rule older than 14 Dec, left as it is until the owner says.
- **Alerts by email** when a nightly backup fails: not set up. The maintenance sweep and the morning systems check report it instead (below).

## Checks

- The maintenance sweep (the managing session's daily scheduled check) reads AWS Backup's jobs in both regions: each of the 28 tables and each bucket in the two plans needs a completed backup and a completed copy from the night before. A missing or failed one goes to the owner. It also checks that deletion protection is still on for every table.
- When SIGMUND-DAILY's morning systems check is built (`docs/sigmund-training/finder.md` Part 15), it should carry the same line, for example "Backups: 28 of 28 tables and 7 of 7 buckets last night, each copied to the other region" (Claude's proposal, not built).
- `test-backup-template.cjs` keeps the template honest: the time, the 35 days, the copy, the three tables left out, the bucket selection, the vault rule, the restore test, and no account number or bucket name.

## Restoring

**Never restore over a live table.** A restore always makes a new table; check it, then point the app at it or copy the rows back.

1. **A few rows or a mistake in the last 35 days:** DynamoDB → the table → Backups → **Restore to point in time**, pick the second before the mistake, give a new name such as `DANZSTAK-Posts-restored-1215`. Compare, then copy back only the rows you need.
2. **A whole table lost:** AWS Backup → Backup vaults → `danzstak-backups` (us-west-1) → the table's newest recovery point → **Restore** → a new table name. If us-west-1 itself is down, use the same recovery point in the us-east-1 vault.
3. **Member photos and videos:** AWS Backup → the media bucket's recovery point → **Restore** into a **new** bucket, never the live one. Copy back only the files that were lost by mistake.
4. A restore brings back exactly what was there, including rows and files a member has since deleted. Those stay deleted ("delete everywhere means … its gone"): never copy back a file or row its member deleted after the backup's date, and run the account eraser again for any member who was erased after that date before the restored table goes live.
5. Deleting the temporary table or bucket afterwards is fine; the vault keeps the backup.

## Deploying a change

Two stacks with the same name from the same file. The us-west-1 stack:

```bash
aws cloudformation deploy --region us-west-1 --stack-name DANZSTAK-Backups --template-file infrastructure/backup/template.yaml --capabilities CAPABILITY_NAMED_IAM --parameter-overrides Role=primary CopyVaultArn=<VaultArn output of the us-east-1 stack> S3BucketArns=<arn:aws:s3:::bucket,...>
```

The us-east-1 stack, with the buckets that live in us-east-1:

```bash
aws cloudformation deploy --region us-east-1 --stack-name DANZSTAK-Backups --template-file infrastructure/backup/template.yaml --parameter-overrides Role=copy CopyVaultArn=<VaultArn output of the us-west-1 stack> S3BucketArns=<arn:aws:s3:::bucket,...>
```

Bucket lists are given at deploy time so bucket names stay out of the repo. Give them on every deploy of either stack. On a first build from nothing, deploy us-east-1 with `Role=copy` alone (its vault must exist before the us-west-1 plan can copy to it), then us-west-1 (it makes the `DanzStak-Backup` role the us-east-1 plan uses), then us-east-1 again with its buckets.

Both stacks have termination protection on, and the vaults are kept if a stack is deleted.
