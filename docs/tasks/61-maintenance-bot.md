# 61. The maintenance bot: keeps DanzStak working and secure

Owner, 13 Dec 2026: "gonna need a maintenance bot to keep everything in line", "a bot to make sure everything is working as it should", "and runs security for the site".

Queue row **MAINT-BOT**. Code builds it (wiring and rigging); Claude, the managing session, reads what it finds and keeps the queue and the owner's list straight. The owner names it if he wants a name; until then it is "the maintenance bot".

## What it is

One bot on DanzStak's own AWS. On a schedule it checks every part of the site, does the few safe things on the list in Part 4, and tells the owner the rest. It reads in one place the checks that already run separately, and adds what nobody checks yet.

Already running (it reads these, it does not replace them):
- `live-check.yml`: the live service worker is main's, link previews read like a crawler, public browser checks. It opens "Live check failing" on a failure.
- `daily-production-health.yml`: production checks without charges, email or member data.
- The seven CloudWatch alarms in `infrastructure/monitoring/app-alarms.json`: API 5xx rate, Auth API errors, call-signaling errors, Lambda throttles, SMS failures, sign-up surge, doors full. Plus the mail alarms.
- The deploy run's smoke checks, Sigmund's run log, the asset counters.

What nobody watches today (found on 13 Dec):
- Whether GitHub's own security scanning (secret scanning, push protection, Dependabot) stays on. All four are free for a public repository. See the owner's steps at the end.
- The "Live check failing" issue (#837) has been open since 30 Nov, though every live check since has passed. The workflow opens and comments on the issue but never closes it, so a real failure looks the same as an old one.
- The checks run on GitHub's schedule, which is best effort. On 13 Dec, live-check runs were up to about 2 h 50 min apart, against a 30-minute schedule. The daily health check ran many hours after its 11:17 UTC slot. Nothing says when a check has stopped running.
- The other blind spots: certificates, mail authentication records, spend, the asset counters drifting from the table, and whether every job still runs.

## Rules (the bot never bends these)

- **Read-only, except the list in Part 4.** It never deploys, merges, changes IAM, DNS or the Zoho MX, deletes member data, sends mail to anyone but the owner, touches Stripe live, or locks a member's account.
- **It may pull a brake, never release one.** It can switch a job off when the job breaks its own limits. It never switches anything on. Turning something back on is the owner's job, as it is for Sigmund.
- **Only DanzStak's own systems.** It never scans, probes or load-tests anyone else's site, and never tries to get past a block.
- **Counts and statuses, never member data.** No emails, phone numbers, messages, tokens or secret values, and no IP address beyond its /24.
- **Security findings stay private.** The repository is public, so a security finding never goes in a GitHub issue, PR, commit, workflow log or chat. It goes to the owner only: the owner-only ops page and the existing alarm topic (email and push). A PR that fixes one says "hardening" until the fix is live.
- **Created switched off**, like Sigmund: the schedule is DISABLED and the kill switch `ops#maint` `enabled` is false until the owner turns it on.
- **No code at run time.** It never installs a package or loads code it fetched (as in Sigmund Part 7). New checks come through a reviewed PR.

## Part 1: Is everything working (health)

| Area | What it checks | How often | Amber / red |
|---|---|---|---|
| Site | The last live-check run, read from GitHub's public API (the repository is public, so it needs no token) | Every hour | Amber: the last run is older than 2 h. Red: the last run failed. |
| Production checks | The last daily-production-health run | Daily | Amber: older than 26 h. Red: failed. |
| Servers | The state of every CloudWatch alarm; Lambda errors, p95 time and throttles; API 5xx | Every hour | Red: any alarm in ALARM. |
| Same code everywhere | Both Auth API functions run the same code (the payments function fell 12 days behind before 30 Nov) | Every hour | Red: the code hashes differ. |
| Deploys | The last deploy run and its smoke checks | Every hour | Red: the last real run failed, or a smoke check failed. |
| CI on main | The last run of every workflow on main; a check that failed twice in 7 days is listed as flaky (F0) | Every hour | Amber: flaky. Red: main red for more than 1 h. |
| Mail | SES bounce and complaint rates against the brake (5% bounces, the team's own stop at 4%, any complaint); sending still enabled; suppression-list growth; the SPF, DKIM and DMARC records exist; the MX records match last time | Every hour (DNS daily) | Red: over a brake, sending paused, a record missing, or the MX changed. It never changes DNS. |
| Certificates and domains | TLS certificate expiry for danzstak.com, www and api.danzstak.com; the domain's renewal date where AWS holds it | Daily | Amber: 30 days. Red: 14 days. |
| Jobs | Every scheduled job writes a heartbeat `ops#heartbeat#<job>` when it finishes: Sigmund, the newsletter, the day counters, the deploy, this bot | Every hour | Red: a heartbeat older than twice its job's interval (only when that job is switched on). |
| Assets | `ops#assets` counters against a recount of the table; duplicate hosts; rows that bounced; rows not checked in 30 days (handed to Sigmund's verify pass) | Daily | Amber: a counter off by more than 1%. |
| Spend | Google Places, Brave, Bedrock and Anthropic, SMS, SES: the month so far against each budget | Daily | Amber: 80%. Red: 100%. |
| Open issues | "Live check failing" open while the last 3 live checks passed | Hourly | Amber, and the fix in Part 6 step 2 closes it. |

## Part 2: Security

**The repository** (GitHub, on every PR and weekly):
- GitHub's four security settings stay on (the owner's steps below); the sweep reads them daily and goes red if one is off. Dependabot opens PRs for vulnerable packages in `infrastructure/auth-api` and `infrastructure/booking-inbound`, and push protection stops a secret before it reaches GitHub.
- CodeQL code scanning for JavaScript (`codeql.yml`), weekly and on every PR. It is free for a public repository.
- `test-no-secrets.cjs` in the suite. It fails the build on:
  - an AWS access key shape, a private key block, a Stripe secret, restricted or webhook key, or a Google API key shape;
  - a presigned-URL signature;
  - a 12-digit number next to `arn:` or "account".
  It extends the scans that already exist (`test-public-errors.cjs`, `test-deploy-boundary.cjs`); it does not copy them.

**The live site**: a GitHub Actions step, because this cloud session cannot reach danzstak.com. Every public page and the API are checked for:
- `Strict-Transport-Security` of at least a year, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and a frame rule (`frame-ancestors` or `X-Frame-Options`);
- the CSP the pages already promise (`test-feed-csp.cjs` sets the rule; this reads it live);
- session cookies that are `Secure`, `HttpOnly` and `SameSite`;
- no server version banner;
- error bodies with no `arn:`, account number or stack trace (`test-public-errors.cjs`, run live);
- the owner's routes (`/ops/*`) answering 401 or 403 when signed out;
- an unsigned CDN media link answering 403.

**AWS** (read-only, through AWS's own `SecurityAudit` policy):
- IAM: no new user or access key since the last sweep, no access key older than 90 days, the root account has MFA (credential report), the deploy role's boundary is unchanged, and no role newly trusts another account.
- S3: Block Public Access on for the account and every bucket; no bucket policy that allows everyone; the private buckets (the mailer's, Sigmund's) stay private.
- Logs and findings: CloudTrail on; GuardDuty findings counted once the owner turns GuardDuty on.
- Secrets Manager: names and dates only, never a value. A new secret, or a secret past its rotation age, is flagged.
- The HTTP API: throttling set and access logs on (L1).

**Abuse watch** (counts only, from the metrics and access logs):
- failed sign-ins and text-code sends per /24 per hour;
- 401 spikes;
- rate-limit hits;
- the sign-up surge (that alarm already exists);
- an SMS spend spike: someone can use the "Text me a code" step to run up SMS charges.

**What happens on a finding:**
- **Red:** an alarm-topic message to the owner at once.
- **Amber:** listed on the ops page.
- Each finding says what it is, since when, and the fix in plain steps (with the shell named, as the DIRECTIVE's rule 5 asks), and whose job it is: the owner, Code or Claude.

## Part 3: What it does with a finding

- It writes the finding to its own records (`ops#maint#finding#<id>`): area, level, since, last seen, the one-line reason and the fix. When the check passes again, the finding is closed with the time.
- **Health findings, not security ones,** may open or update one GitHub issue per check, as the live check does today, and close it when the check passes.
- **The daily summary:** nothing is sent when everything is green. When something is amber, the ops page shows it. When something is red, the owner gets the alarm message.
- Claude (the managing session) reads the findings each day. It writes the Code queue row, or the owner's list line, so nothing is lost.

## Part 4: The only things it may do by itself

1. **Recount** the `ops#assets` counters from the table when they drift.
2. **Close its own findings**, and the "Live check failing" issue, when the check passes 3 times in a row.
3. **Clear a stale run lock** older than twice its job's time limit (for example Sigmund's).
4. **Pull a brake:** switch Sigmund's finder off when a run breaks its budget or its error limit, or pause a newsletter or campaign send that is over the bounce or complaint brake. The mailer's own brake stays as it is; this is a second one. It never switches anything back on.

Everything else waits for a person.

## Part 5: Where the owner sees it

- Admin → Watch: the health strip (spec 49) gets two rows, **Maintenance** and **Security**. Each is green, amber or red, with the reason in one line.
- A tap opens the findings list: owner only, checked on the server, counts and statuses only.
- On the phone, the strip is the first thing on Watch.

## Part 6: Built in this order (one PR each, Code)

1. **Repo security, no AWS:** `codeql.yml`, `dependabot.yml` (npm for the two `package.json` files, plus GitHub Actions) and `test-no-secrets.cjs`. **Before doors open (24 Dec).** Small.
2. **Live security and the stale issue:** a "Security headers and cookies" step in `live-check.yml`. A failure names only the header, which anyone can read anyway. The issue step now closes "Live check failing" when the check passes. **Before doors open.**
3. **The bot.**
   - `infrastructure/maintenance/template.yaml`: Lambda `DANZSTAK-Maintenance`, an hourly EventBridge rule (the security sweep daily), and a role made of `SecurityAudit`, CloudWatch read, its own ops records, the counters, the Sigmund switch (off only) and publish to the existing alarm topic. Created switched off.
   - Checks: `test-maintenance-bot.cjs`, with fake AWS clients:
     - each check gives green, amber and red;
     - no write outside `ops#maint*`, `ops#heartbeat#*`, the counters and the off switch;
     - no member data in any finding;
     - a brake only ever turns something off.
   - Checks: `test-maintenance-boundary.cjs` parses the template and fails on any `iam:` write, `route53:Change*`, `ses:Send*`, `s3:Delete*` or `dynamodb:DeleteItem`, and on any wildcard write.
4. **Heartbeats** from every job: Sigmund, the newsletter, the day counters, the deploy and this bot.
5. **The ops page rows** (Part 5).
6. **Later:** Stripe test-mode webhook health, which needs a restricted read-only key that the owner makes; GuardDuty findings, once the owner turns GuardDuty on.

## Until it is built

Claude (the managing session) runs the sweep by hand once a day, from what it can read:
- the last live-check, daily-health and deploy runs, and main's CI;
- open PRs' checks;
- the alarms and counters, through the AWS connector when it is signed in.

Counts only. The owner hears about it only when something is red. The first sweep, 13 Dec, about 07:00 UTC:
- the live check passed (the last 6 runs);
- the daily production health check passed (the last 6 runs);
- the last deploy passed;
- issue #837 is stale (above).

## The owner's steps

1. **GitHub, in a browser (about a minute, free):** the repository → **Settings** → **Advanced Security** (on some accounts this page is called **Code security**). Check that these four are on:
   - **Dependabot alerts**
   - **Dependabot security updates**
   - **Secret Protection** (secret scanning)
   - **Push protection**
2. **Later:** deploy the bot, then turn it on: `ops#maint` `enabled`, and the schedule. Both are in the PR's steps.
3. **Optional:** turn on GuardDuty in us-west-1 and us-east-1. Check the price in the console first: it is billed by usage.
