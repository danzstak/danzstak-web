# The DanzStak mailer

Sends a card or news email from DanzStak to the owner's own contact list, marked correctly as marketing mail.
Built 2026-11-29 for the Christmas card. Script: `scripts/mailer/mailer.cjs`. Pages: `infrastructure/auth-api/mail-preferences.mjs`.

**The contact list never goes into this repository** (it is public). It stays in the CloudShell folder you run the script from.

## What every message carries
- A one-click unsubscribe header (Gmail and Yahoo require it of bulk senders) and a visible **Unsubscribe** link.
- A **Yes, keep me posted** link. Only a person's own tap on it counts as permission.
- The sender's postal address (US law) and the bulk-mail marking.

## What protects the DanzStak domain
- A separate sending address (`cards@mail.danzstak.com`), so a complaint doesn't touch booking mail.
- Bounces and complaints go on SES's own do-not-send list; SES then refuses those addresses for good.
- Before each batch the script asks SES how many bounced or complained since the last one. It stops above 5% bounces
  or 1 complaint in 1,000 sent, and it waits 30 minutes between batches.
- Anyone who unsubscribed is skipped for every later mailing.
- Europe is left out unless you add `--include-europe` (marketing mail there needs the person's own yes).

## One-time setup (CloudShell)
1. Merge the mailer PR and approve the Auth API deploy run. The unsubscribe pages are part of the Auth API.
2. Set up the sending address in SES (us-east-1): SES console → Identities → Create identity → Domain `mail.danzstak.com`,
   Easy DKIM on. Add the three CNAME records it shows where danzstak.com's DNS lives. Wait until it says Verified.
   Do not create identities for the people you mail: only your own domain is verified.
3. Put the list and the settings in one folder:
   ```bash
   mkdir -p ~/cards && cd ~/cards && cp ~/danzstak-web/scripts/mailer/mailer.config.example.json mailer.config.json && cp ~/danzstak-web/scripts/mailer/christmas-2026.html .
   ```
   Upload `music-list-washed.csv` to `~/cards` (CloudShell → Actions → Upload file, then `mv ~/music-list-washed.csv ~/cards/`).
   `mailer.config.json` already carries DanzStak LLC's published mailing address and "The DanzStak crew" as the signature; change them there if you want. The script refuses to send without both.
4. ```bash
   cd ~/danzstak-web && git pull -q && node scripts/mailer/mailer.cjs setup --list ~/cards/music-list-washed.csv
   ```

## Sending
1. A card to yourself first. Tap both links and look at it on your phone.
   ```bash
   node scripts/mailer/mailer.cjs test --list ~/cards/music-list-washed.csv --to YOUR_ADDRESS
   ```
2. See what a batch would do, without sending:
   ```bash
   node scripts/mailer/mailer.cjs send --list ~/cards/music-list-washed.csv --batch 200 --dry-run
   ```
3. Send the next 200 of tier 1. Run it again after 30 minutes for the next 200.
   ```bash
   node scripts/mailer/mailer.cjs send --list ~/cards/music-list-washed.csv --batch 200
   ```
   Other groups: `--tiers 1-send-first,2-send-next`, or `--category "Venue booking correspondence"`.
4. Counts, and the list with Permission Status filled in:
   ```bash
   node scripts/mailer/mailer.cjs status --list ~/cards/music-list-washed.csv
   ```
   ```bash
   node scripts/mailer/mailer.cjs export --list ~/cards/music-list-washed.csv --out ~/cards/music-list-permissions.csv
   ```

## The send is the last check
A washer or Bouncer can only guess whether a mailbox exists; a real send proves it. `export` adds a **Send Result**
column: Bounced or Complained (never mail again; SES refuses them from then on), Sent, or Delivered once three days pass
with no bounce. Use it only on addresses Bouncer already passed: an unchecked list bounces 7 to 10%, which trips the
brake and hurts the sending address.

## What is stored
One record per contact in `DANZSTAK-Tours` under `mail-contact`, keyed by a token derived from the address with a key
kept in Secrets Manager (`danzstak/mailer/token-key`). The record holds dates only (sent, yes, unsubscribed). No email
address is stored on the server or written to a log.

## Not verified yet
The script was tested with a stand-in for the `aws` command. It has not sent a real message: do step 1 of Sending before any batch.
