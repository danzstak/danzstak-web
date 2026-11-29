# 48. Email verifier (our own Bouncer)

Owner 2026-11-29: "can you make a email verifier as good as bouncer to make emails ready to send". It goes with the
mailer (`scripts/mailer/`, `docs/MAILER.md`) and the 10,312-address music-contact list for the Christmas card.
Later the same checks guard booking pitches (a venue address that will bounce is never sent to).

## What "as good as Bouncer" means, honestly

Bouncer does two kinds of work:
1. **Checks anyone can run** from the address and DNS: syntax, typos, dead domains, disposable and role addresses.
2. **Asking the receiving mail server** whether the mailbox exists (an SMTP conversation that stops before sending),
   from a large pool of well-known servers, plus what it has learned from millions of earlier checks.

Part 1 we can build to Bouncer's level. Part 2 is where Bouncer's edge is:
- **AWS blocks outgoing port 25 on Lambda entirely**, and on EC2 until AWS approves a request. CloudShell can't do it
  either. So part 2 needs its own server (owner decision below).
- Yahoo and many company servers answer "yes" to every address (catch-all), and Microsoft often refuses checks from
  new servers. On those, Bouncer also says "risky" or "unknown"; no checker can do better than the real send.
- A checking server must **never** be a DanzStak sending server or share its IP or domain, or a bad day of checks
  hurts the card and booking mail.

We also have something Bouncer doesn't: **our own send history** (SES's do-not-send list and the mailer's Send Result),
which is proof, not a guess.

## Results (same words as Bouncer, so the owner can compare)

One CSV row per address, the input columns kept, plus:
- **Status:** `deliverable` · `risky` · `undeliverable` · `unknown`
- **Reason:** one of `ok`, `bad_syntax`, `typo` (with **Suggestion**, never changed by itself), `no_domain`,
  `no_mail_server` (no MX and no A, or a null MX), `disposable`, `role` (info@, booking@…), `catch_all`,
  `mailbox_missing`, `mailbox_full`, `server_refused_check`, `bounced_before`, `complained_before`, `duplicate`
- **Score** 0–100 and **Free mail** yes/no.

Rules for music contacts: `booking@`, `info@`, `press@` are how venues, labels and stations are reached, so a role
address is **risky, not undeliverable**, and the mailer still sends to it. `bounced_before` and `complained_before`
are always undeliverable and never mailed again.

## Build, one PR per step

**V1. Checks without port 25** (`scripts/mailer/verify.cjs`, runs in CloudShell next to the mailer, Node built-ins only):
- Parse and normalise (trim, lower-case the domain, Unicode domains to punycode), drop duplicates, practical RFC 5321
  syntax (no quoted local parts, length limits).
- Typo suggestions for the common providers and TLDs (gmial.com → gmail.com, hotmial, yaho, .con, .cmo), by edit
  distance against a fixed list.
- DNS per domain, cached, a few at a time: MX (null MX per RFC 7505 = undeliverable), else A/AAAA fallback; NXDOMAIN or
  SERVFAIL twice → `no_domain` / `unknown`.
- Disposable domains from the open `disposable-email-domains` list (copied into the repo with its licence, refreshed by
  a script, never fetched at run time); role local parts from a fixed list; free-mail providers from a fixed list.
- Our history: SES `list-suppressed-destinations` (us-east-1) and the mailer's own records → `bounced_before` /
  `complained_before`.
- `node scripts/mailer/verify.cjs --list in.csv --out out.csv` prints counts per status; the mailer's `send` refuses
  rows marked undeliverable by default.
- Check `test-mail-verify.cjs`: a fixture list with every reason, DNS answered by a stand-in; no address in any log line.

**V2. Mailbox check** (only after the owner chooses a server, below): a small checker on that server with port 25 open,
its own domain and reverse DNS (never `danzstak.com` or `mail.danzstak.com`), that opens one SMTP conversation per
address and stops after `RCPT TO` (never `DATA`); one connection per receiving domain at a time, slow per-domain rate,
one retry later for greylisting (4xx); a random made-up address on the same domain first to spot catch-all servers;
Yahoo, Microsoft and other providers handled by their known behaviour. The CloudShell script sends it only addresses V1 passed,
over HTTPS with a key, and the checker keeps nothing after it answers.

**V3. Accuracy check:** run V1 (+V2) on a sample the owner already ran through Bouncer and report agreement per status;
after the Christmas send, compare with the real Send Result. Target: undeliverable agrees ≥ 98% with Bouncer, and
addresses we call deliverable bounce under 2% on the real send.

## Owner decision (for V2)

- **A.** An AWS EC2 nano server in its own account area, after asking AWS to open port 25 (a form; AWS can take days or
  refuse). A few dollars a month.
- **B.** One of the owner's own machines (the boxes in the USA/Europe from 24 Nov) with port 25 open at that ISP.
- **C.** No V2: V1 + our send history, and keep Bouncer for the mailbox step on big lists. Cheapest and lowest risk.

Recommendation: **C for the Christmas card** (V1 cuts what Bouncer has to check, Bouncer does the rest once), then A
only if DanzStak mails lists regularly.

## Privacy

Contact lists stay in CloudShell and are ignored by git (as the mailer's are). No address in logs, test fixtures use
`example.com`-style made-up addresses only. Nothing is stored on the server.
