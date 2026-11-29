# Email verifier: setup and use

The verifier runs **after** the washer (it takes `send.csv`). It asks each domain's mail server whether a mailbox
exists and hangs up before sending anything. The code is in `scripts/mailer/verifier/`; the spec is `docs/tasks/48-email-verifier.md`.

## What it does not do as well as Bouncer

- **No history.** Bouncer has seen millions of sends, so it can score toxicity and spot known complainers and spam
  traps. This verifier can't see any of that. Keep the washer's suppression file, and once you've mailed, the mailer's
  Send Result.
- **Yahoo/AOL and Microsoft.** Yahoo and AOL often answer "yes" to every address. Outlook.com/Hotmail and Microsoft 365
  often refuse a new server, so those addresses come back **risky** or **unknown** much more often than with Bouncer.
- **One server, one IP.** A new IP is rate-limited or blocklisted fast if it asks too much. That is why the caps below
  are low. Bouncer spreads the work over many warmed-up servers.
- **Catch-all domains** (common on band, label and venue domains) can only ever be **risky**. Bouncer has the same limit,
  but it has history to lean on.

## Expected accuracy (estimate, not measured yet)

"Agrees" means the verifier gives the same status as Bouncer when it gets an answer at all.

| Provider | Answers it gets | Agrees with Bouncer | Notes |
|---|---|---|---|
| Gmail and Google Workspace | 90–97% | 95–98% | Gmail answers RCPT honestly. It is 75% of this list. |
| Outlook / Hotmail / Microsoft 365 | 40–70% | 85–95% | Often refuses a new IP. The rest come back unknown. |
| Yahoo / AOL | 30–60% | 70–85% | Often says yes to everything or rate-limits. |
| Other (own servers, Proofpoint, Mimecast, GoDaddy...) | 60–80% | 80–90% | Many are catch-all, many greylist. |

On this list (75% Gmail) that works out to roughly **88–94% agreement overall**. The 500-address comparison decides it.

**How many a day:** start at **300 a day for the first week**, then up to **1,000–1,500 a day** if `doctor` stays clean
and no provider gets stopped. The 7,200 list then takes about a week. The caps are in `verifier.config.json`
(defaults: Gmail 120/hour, Outlook 40, Yahoo 20, every other mail host 30, 1,500/day).

## 1. Rent a server and a domain (ask the owner first)

**Server:** a small VPS where outbound port 25 can be opened, with a fixed IPv4 address and reverse DNS you can set.
The smallest plan is enough (1 vCPU, 1 GB RAM, Ubuntu 24.04).
- **OVHcloud VPS** (smallest plan, a few dollars a month) or **Hetzner Cloud CX22** (about €4 a month). Hetzner
  blocks port 25 on new accounts and opens it on request after the first paid invoice. Policies change, so ask the
  provider's support "is outbound port 25 open, and may I use it for mailbox checks?" before paying.
- Avoid AWS, Google Cloud, Azure, DigitalOcean and Linode for this. They block port 25 by default and often refuse to
  open it for verification.
- Never use a server, IP or domain that sends DanzStak mail.

**Domain:** a new, cheap throwaway domain that is not DanzStak's, for example `yourcheckdomain.net`. Never
`danzstak.com` or any name under it (the script refuses those).

## 2. Set up DNS for the throwaway domain

| Record | Name | Value |
|---|---|---|
| A | `mx1.yourcheckdomain.net` | the server's IPv4 |
| PTR (reverse DNS, in the VPS panel) | the server's IPv4 | `mx1.yourcheckdomain.net` |
| TXT (SPF) | `yourcheckdomain.net` | `v=spf1 ip4:<server IPv4> -all` |
| TXT (DMARC) | `_dmarc.yourcheckdomain.net` | `v=DMARC1; p=reject; rua=mailto:postmaster@yourcheckdomain.net` |
| MX | `yourcheckdomain.net` | a mailbox you read (the registrar's free forwarding works) |

Then make `postmaster@` and `abuse@yourcheckdomain.net` forward to an inbox the owner reads. Mail admins write there
when they don't like the checks.

Optional: a one-line web page at `http://mx1.yourcheckdomain.net` saying what the server does and how to opt out.

## 3. Install and check

```bash
sudo apt update && sudo apt install -y nodejs git    # Node 20 or newer
git clone --depth 1 https://github.com/danzstak/danzstak-web.git
mkdir -p ~/lists ~/verifier-data
cp danzstak-web/scripts/mailer/verifier/verifier.config.example.json ~/verifier.config.json
nano ~/verifier.config.json    # heloHost, mailFrom, postmaster, publicIp
node danzstak-web/scripts/mailer/verifier/verify.cjs doctor --config ~/verifier.config.json
node danzstak-web/scripts/mailer/verifier/verify.cjs doctor --config ~/verifier.config.json --port25 gmail-smtp-in.l.google.com
```

`doctor` checks the A record, reverse DNS, SPF and postmaster MX. With `--port25` it opens one connection to the named
server, says hello and quits. Every line must say PASS before a run.

## 4. Run it

Lists and results go in `~/lists`, never inside the git clone (the script refuses).

```bash
node danzstak-web/scripts/mailer/verifier/verify.cjs run --config ~/verifier.config.json --in ~/lists/send.csv --out ~/lists/verified.csv
```

- It stops by itself when a cap is reached and says when to run it again. The same command picks up where it left off.
  Ctrl-C keeps everything learned so far.
- `--dns-only` looks up domains and contacts no mail server.
- `--retry-unknown` asks again about addresses that came back unknown for a reason that may pass (busy, blocked, stopped).

**Output columns** (added after the input's own): `verify_status` (deliverable / risky / undeliverable / unknown),
`verify_reason`, `accept_all`, `shared_inbox`, `free`, `provider` (Gmail / Outlook / Yahoo / other), `mx`, `score`
(0–100), `smtp_code`, `smtp_reply`, `checked_at`.

| Status | Reasons | Mail it? |
|---|---|---|
| deliverable | mailbox_exists | yes |
| risky | accept_all, mailbox_full | accept_all: people you know only; mailbox_full: no |
| undeliverable | bad_syntax, no_domain, no_mail_server, mailbox_not_found | never |
| unknown | server_refused_check, server_busy, smtp_unreachable, provider_stopped, dns_failed, rejected_unclear | not before a later retry |

## 5. Prove it against Bouncer

```bash
node danzstak-web/scripts/mailer/verifier/verify.cjs sample  --bouncer ~/lists/bouncer.csv --n 500 --out ~/lists/sample-500.csv
node danzstak-web/scripts/mailer/verifier/verify.cjs run     --config ~/verifier.config.json --in ~/lists/sample-500.csv --out ~/lists/verified-500.csv
node danzstak-web/scripts/mailer/verifier/verify.cjs compare --bouncer ~/lists/bouncer.csv --ours ~/lists/verified-500.csv --out ~/lists/compare-500.md
```

The sample keeps Bouncer's mix but takes at least 25 of each status. The table shows, per Bouncer status and provider,
how many the verifier agreed with, plus the two mistakes that cost something: addresses Bouncer called undeliverable
that we'd call deliverable, and good addresses we'd drop.

## Rules it follows

- No `DATA` or `BDAT` command exists in the code, so it can never send a message. Each conversation is EHLO,
  optional STARTTLS, MAIL FROM, RCPT TO, QUIT.
- One connection at a time per provider. A pause between conversations, a few addresses per conversation, hourly
  caps per provider and a daily cap.
- Any 4xx answer doubles the wait (15 min, 30 min, 1 h, up to 6 h). After 3 refusals (blocklisted, 421, policy) that
  provider is left alone for 24 hours.
- Every answer is stored the moment it arrives (`~/verifier-data`), per address and per domain, so nothing is asked twice.
- Unknown stays unknown. Only a real "yes" from a server that says "no" to a made-up address counts as deliverable.
