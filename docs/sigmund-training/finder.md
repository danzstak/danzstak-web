# Sigmund finds the assets: the finder

**Owner, 12 Dec 2026, through the Duet chat:** "Code takes over Sigmund's training and the press-send build, with Sigmund as the sidekick, so that within a week Sigmund can do this work itself. Keep it going every 3 hours."

The same message set the limits:
- "Send nothing to outlets until Shawn says yes to the exact release, sender and list. Merges still wait on his go-ahead."
- "A named person's address is flagged, not stored, until the lawyer's OK."

This file is the finder's spec. It continues spec 53 Part 1b ("Sigmund finds the outlets") and the asset rules in CLAUDE.md section 4 (Claude maintains the assets database; never a blind bulk write).

## What the finder does

Every 3 hours, one run:
1. It reads the kill switch, the brain, the day's spend and the suppression list. If any one is missing, it stops before any search and writes why in the run log.
2. It makes up to 60 web searches, split by lane, from the brain's search templates and city list. The radio lane also makes up to 6 station-directory lookups (see Sources).
3. For each result, it opens the place's **own** site, never a listing, a social profile or a paid list.
4. It judges the site: first by rules (parked, hijacked, no date, stale), then with Haiku, and with Sonnet only when Haiku is unsure.
5. For a site judged OK, it checks the desk contact with the four-part test.
6. It saves the place as a candidate row with its source page and the date. A verified desk address goes only to the private contact store.
7. A place judged OK points to its scene: the promoters on its calendar, the shop that sells its tickets, the station that plays its DJs. With the time left, it reads up to 30 of those **links** a run, each on its own site and judged like a search result (see Sources). This is the link crawl the managing session runs by hand.
8. With the time left, it checks up to 40 rows already in the directory that nobody has checked yet: the **verify pass**, the same work the managing session's Day Verifier does by hand (see below).

Nothing the finder does sends anything to anyone.

## Where it lives

| Piece | Where | State |
|---|---|---|
| Core | `infrastructure/auth-api/sigmund-finder.mjs`, tested by `test-sigmund-finder.cjs` | part 1; link pointers run 4 |
| Lambda and adapters | `infrastructure/auth-api/sigmund-finder-lambda.mjs`, tested by `test-sigmund-finder-lambda.cjs` | part 2 |
| Template | `infrastructure/sigmund-finder/template.yaml`, tested by `test-sigmund-finder-template.cjs` | part 2 |
| Lambda | `DANZSTAK-Sigmund-Finder`: Node 22, 900 s, reserved concurrency 1 | part 2 |
| Schedule | EventBridge rule, `rate(3 hours)`, **created DISABLED** | part 2 |
| Kill switch | `finderEnabled` on the `ops#sigmund` record in DANZSTAK-Sessions (missing = off) | part 2 |
| Brain | private bucket `danzstak-sigmund-private`, prefix `finder/` (cities, lanes, search templates, each lane's cursor). Never in this repo. Without it, the run stops with `NO_BRAIN`. | part 3 |
| Ledger | one item per host, `sigmund#seen:<host>` in DANZSTAK-Sessions, with the judge's code and `recheckAfter`. Kept apart from the directory table, so directory scans and totals never see it. | part 2 |
| Run log | `sigmund#run#<ISO time>`: counts only, never an address or page text | part 2 |
| Dry run | `DRY_RUN=1` until the owner says otherwise | part 2 |

The Lambda's role gets **no SES permission**. It can read the brain prefix, read and write the ledger and run log, add directory rows, read the directory in pages, write a verdict on a row that has none (the verdict fields only), write the private contact store, read the suppression list, call Bedrock for the two judge models, and read the Brave key. Nothing else.

## Lanes, cities and caps

| Lane | Share of a run's searches | Saved as |
|---|---|---|
| Clubs | 35% | `club` |
| Outlets (magazines, blogs, zines, papers) | 35% | `outlet` |
| Radio | 20% | `radio` |
| Record shops | 5% | `record_shop` |
| Crews and collectives | 5% | `promoter` |

- The lanes are taken in turn (club, outlet, radio, record shop, crew, club…), so a run that stops early has still touched every lane.
- Cities: **Berlin and Paris first**, then the brain's own order. **Never an Italian city first.**
- Each lane keeps a cursor in the brain, so the next run starts where the last one stopped.

| Cap | Per run | Per day |
|---|---|---|
| Brave searches | 60 | 400 |
| Station-directory lookups (radio lane) | 6, up to 20 stations each | |
| Directory rows checked (verify pass) | 40 | |
| Link pointers read (from places judged OK) | 30, at most 5 from one page | |
| Page fetches | 400 | |
| Haiku calls | 300 | |
| Sonnet calls | 20 | |
| Time | 15 minutes, less a 1-minute margin so the run log is always written | |
| Spend (estimate) | | US$3 |

A refused cap ends the run cleanly, with `CAP` or `TIME` in the run log. Real calls are made in a dry run too, so the day's spend is always kept.

## Sources

- **Brave web search** (`braveSearch` in `ai-epk.mjs`): pointers only.
- **radio-browser.info** (`radioBrowser` in `sigmund-finder-lambda.mjs`), a public community directory of stations: pointers only, for the radio lane.
  - One lookup follows each radio search, at most 6 a run, from its own cap (never a Brave search). Each lookup is one country and one tag: the brain's `lanes.radio.stationTags` and each city's two-letter `cc`, in city order (Paris first). Up to 20 stations, most played first, broken ones left out.
  - Germany, Austria, Switzerland and Liechtenstein are not looked up: nothing there can be written to before the lawyer's OK. The Brave searches still cover those cities.
  - Only each station's homepage is used. The station is then read and judged on its own site like any search result. A lookup has no city, so the town comes from the station's own site.
  - The lookups keep their place as `cursor_radio_stations` in the settings, read back as `lanes.radio.stationCursor`.
  - It sends the User-Agent `DanzStakSigmund/1.0 (+https://danzstak.com)`, as the directory asks. `RADIO_BROWSER_HOST` may name another of its API servers (`*.api.radio-browser.info` only).
- **Links on a place judged OK** (run 4): pointers only, like a search result.
  - Up to 5 links from one page, to other sites only: never the same site, a platform, or a service that is never a place (site builders, ticket sellers, payment, mail lists, maps, link shorteners).
  - One hop: a place found through a link adds no links of its own.
  - A link names no lane, so the judge says which lane's kind the site is (club, outlet, radio, record shop or crew), from the site itself. A site that is none of them is `OFF_TOPIC`.
  - Nothing is taken from the page that linked it. Its town is only a hint for the judge and for the Germany/Austria hold: a place linked from a place in Germany, Austria, Switzerland or Liechtenstein is held (`dach-held`) whatever its own domain says.
  - A link already in the directory, seen lately or a platform costs nothing from the links cap; only a link that is read counts.
- **Directories as pointers only.** A directory can name a place; everything saved comes from the place's own site.
  - thevinylmap: at most 3 city pages a run.
  - recordstores.love: not read; don't use it.
  - globalmedialist: music outlet names only.
  - media.datainfo.ai: lookup only.
- **Never:** Duotrope, The Grinder, Indie Bible, or any other paid or members-only list (owner's rule). The owner's Indie Bible lists never enter the repo, S3, the database or logs.
- Page reads go through `safeFetchPage` (`ai-epk.mjs`): public addresses only, robots.txt respected, timeouts and size limits. A site that answers 403 or 429 is left alone; the finder never gets past a bot block.
- A page that redirects to another site is not read.

## The judge

Rules run first, with no model call:

| Code | When |
|---|---|
| `PLATFORM` | social, streaming, ticketing, listing, encyclopaedia or paid-list site |
| `PARKED` | "domain for sale" and similar on a short page |
| `HIJACKED` | three or more casino, slot, pharmacy or loan words |
| `NO_DATE` | no date anywhere on the page |
| `STALE` | the newest date is more than 183 days old |

Then Haiku answers with one code and the facts it read (name, city, country, genres, contact page). Sonnet is asked only when Haiku says it isn't sure; if Sonnet isn't sure either, the site is `NO_INTAKE`, not `OK`.

| Code | Meaning |
|---|---|
| `OK` | the right kind of place, active, takes music |
| `OFF_TOPIC` | not this lane |
| `MAINSTREAM` | a major outlet or chain outside the scene |
| `NO_INTAKE` | doesn't take pitches or bookings (or nobody could tell) |
| `REFUSES` | says it takes no unsolicited mail |
| `DUPLICATE` | already in the directory under any kind |
| `BAD_NAME` | no usable name on the site |
| `PERSON` | a person's own site, not an organisation: flagged, never saved |
| `NOT_CREW` | the crews lane found something that isn't a crew |

Each code sets when the host is looked at again (`RECHECK_DAYS` in the module): 30 days for `OK`, up to a year for `PLATFORM` and `DUPLICATE`.

## The four-part contact test

The same test the managing session uses by hand. An address is **verified** only when all four hold:
1. It is a desk (booking@, events@, editor@, press@ for an outlet, info@…) on the site's own domain, read on the site that day.
2. Its domain takes mail (MX).
3. It isn't on the suppression list.
4. It isn't a person's address or a free-mail address.

Which words count as a desk depends on the kind (press@ is an outlet's desk, never a club's booking contact). A word counts whole or with a separator after it: `hi@` is a desk, `hilda@` is a person.

Verdicts: `verified`, `maybe-person`, `free-mail`, `no-mx`, `held` (the MX check failed), `suppressed`, `none-on-site`, `dach-held`.

- Only a **verified** address is kept, and only in the private contact store (`contacts/outlets.json` or `contacts/assets.json` in the private mailer bucket). It never goes on a directory row (`contactEmail` on rows is superseded), in a log, in the run log or in a message.
- A **person's** address and a **free-mail** address are never kept; `maybe-person` is counted as flagged for the lawyer's review.
- **Germany and Austria** (and Switzerland, as the sends do in practice): the row may be saved with `coldEmailBlocked`, but no address is read or kept until the lawyer says yes (`dach-held`). The country comes from the city searched, the judge or the site's domain.

## What a saved row holds

`venueKey` (`<kind>:<host>`), kind, name, website, the own page it came from, city, country, genres, `contactVerdict`, `contactCheckedAt`, `contactCheckedBy: sigmund-finder`, `contactFoundOn` (when verified), `coldEmailBlocked` (when held), when it was first found, and `firstFoundVia: link:<host>` when a link from another place's site led to it. A new row raises that kind's total (`ops#assets`), and a verified one raises its verified count.

Every row is a **candidate**. Outlets are invited only by the owner, through the Signal's opt-in invitation, and only after he says yes to the exact release, sender and list.

## Counts as of 13 Dec 2026

The 1,521 figure was an older, looser count. The real figures are the private contact store and the four-part test: 2,682 contacts pass it.

## Build order

One PR at a time on `claude/sigmund-*` branches. **Never merged without the owner's go-ahead**, and the deploy that switches the finder on waits for him too.
1. **This PR:** the spec, the core with injected adapters, offline tests, the queue row.
2. The Lambda and its adapters: Brave, `safeFetchPage`, the Bedrock judge, MX lookup, the SES suppression-list read, DynamoDB and S3. Also the EventBridge rule (DISABLED), the kill switch, the IAM role without SES, and the deploy script. First runs use `DRY_RUN=1`.
3. The brain files (cities, lanes, templates) in the private bucket.

### Notes for part 2 (found while building part 1)

- **Setup needs the owner once.** The GitHub deploy role can only change the Auth API, call-signaling and Story-cleanup functions, their roles, and rules named `DANZSTAK-Call-Signaling-*` (`infrastructure/github-deploy/bootstrap.yaml`). The new function, its role and the `DANZSTAK-Sigmund-Finder` rule therefore need either one CloudShell run by the owner (as the account eraser's schedule had) or a bootstrap update that he runs. Part 2 gives him the exact commands.
- **Code bundle.** The finder needs the same helpers as the Auth API (`ai-epk.mjs`, `promoter-contact.mjs`, `link-preview.mjs`), so it ships as the Auth API's folder with its own handler file.
- **Sonnet.** Only Haiku 4.5 is enabled on this account's Bedrock (CLAUDE.md, D0-4). Haiku runs on Bedrock. The "unsure" second opinion goes to Sonnet through the Anthropic API, with the existing `danzstak/ai/anthropic-key` secret (`anthropicLlm` / `routedLlm` in `ai-epk.mjs`), until AWS opens Sonnet on Bedrock.
- **Brave key.** Read from `danzstak/ai/brave-search-key` (the Auth API's `BRAVE_SEARCH_SECRET_NAME`), through a managed policy for that one secret.
- **No SES permission, so no SES call.** The suppression list is read from a private snapshot (`contacts/suppressed.json` in the mailer bucket), written by whoever sends. If the snapshot is missing or older than 2 days, the run stops with `NO_SUPPRESSION_LIST`.
- **One writer at a time.** The private contact store is also written by the managing session's scripts. The finder writes its contacts to its own file (`contacts/sigmund-found.json`), and the managing session merges that file after checking it, so two writers never overwrite each other.
 Then the owner switches it on, and the managing session reads the first run logs before turning dry run off.

## Part 2: what it adds

- `sigmund-finder-lambda.mjs` builds the real adapters:
  - Brave search.
  - A raw page reader: the AI EPK's SSRF guard, https only, robots.txt for `DanzStakSigmund` and `*`, 403/429 left alone, and the HTML kept so `mailto:` links can be read.
  - The judge: Haiku on Bedrock, Sonnet through the Anthropic API.
  - MX lookups.
  - Storage, in DynamoDB and S3.
- It runs only on a schedule, or on the owner's own test event `{"source":"danzstak.manual"}`. A web request starts nothing.
- New directory rows are written with "only if new", so an existing row is never overwritten.
- Counters are written the way the Auth API writes them (`ops#assets`, then today's `ops#day#` record).
- Station lookups for the radio lane (run 2): `radioBrowser`, with its own cap of 6 a run. See Sources.
- The verify pass (run 3), after the searches unless the run is out of time:
  - It lists directory rows with **no `contactVerdict`** and a website, never `meta-*`, rejected or lodging rows: up to 40 a run, read in pages of 500 (at most 8 pages) from where the last pass stopped (`verifyFrom` on `ops#sigmund`). At the end of the table it starts again from the top.
  - Rows these come from: places the Auth API's club search and the owner's admin tools add without a check, and anything the managing session inserts unchecked.
  - A social or listing website, a kind it doesn't check (lodging), and Germany, Austria, Switzerland or Liechtenstein (by the site's domain, the row's country or its `regions`) are skipped and stay unchecked. Nothing is read there.
  - Each row is read on its own site (`https://<host>/`, then the one contact page it links to) with the same four-part test. No search and no model call.
  - A site that can't be read (down, 403/429, a redirect to another site), or a desk whose MX lookup failed (not "no MX"), gets **no verdict**, so a later pass reads it again.
  - The verdict is written only where there is none: the write is conditional, and the function's IAM lets it update only `contactVerdict`, `contactCheckedAt`, `contactCheckedBy` (`sigmund-verifier`) and `contactFoundOn`. Another check that got there first keeps its verdict.
  - A verified desk goes to the finder's own contacts file, as for a new place, and only the kind's verified count moves (the row was already in the total).
  - The run log counts the rows read, the verdicts and what was skipped. Never an address.
- Link pointers (run 4), after the searches and before the verify pass, unless the run is out of time:
  - Each page judged OK gives up to 5 links to other places' sites (see Sources); up to 30 are read a run.
  - Each is handled like a search result: the ledger, the directory and the platform list first, then its own home page, the judge (lane `link`, which answers with the kind), the four-part test and an "only if new" row.
  - The run log counts the links found, read and saved (`links`), never a host or an address.
  - While building this, the run budget turned out to keep only the caps it listed by name: the verify pass's 40 rows held because the list was trimmed first. The budget now keeps every cap it is given.
- Verified contacts go to the finder's own file, `contacts/sigmund-found.json`. The managing session checks that file and merges it into its stores, so there is only ever one writer per file.
  - The merge script lives in the private bucket, not in this repo, at `tools/assets/aws_merge_sigmund.py`. Before it merges an entry, it checks each one again:
    - the row says verified and was checked by Sigmund;
    - the address is a desk on the place's own domain, never a person or free-mail;
    - it is not suppressed;
    - the place is not in Germany, Austria, Switzerland or Liechtenstein;
    - the store has no verified entry for it yet.
  - A refused entry stays in the finder's file with its reason and without the address. A merged one leaves the file. It runs dry first.
- Before each run the managing session keeps two private snapshots current:
  - `contacts/suppressed.json`: the SES suppression list. Older than 2 days, the run stops.
  - `contacts/known-hosts.json`: hosts already in the directory under old keys.
  - Both are written by `tools/assets/aws_sigmund_inputs.py` (private bucket), which runs dry first. While the finder is on, it runs at least once a day.
- The template creates the role (no SES, only its own records in the sessions table), the function (900 s, one at a time, `DRY_RUN=1`) and the schedule, **DISABLED**.

## Switching it on (owner only, when he says go)

The GitHub deploy role can't create this function (see the notes above), so it is one CloudShell run. Each step waits for the one before it.

1. **CloudShell**, put the code where the template reads it:
   ```bash
   cd ~/danzstak-web && git pull -q && (cd infrastructure/auth-api && zip -qr /tmp/sigmund-finder.zip *.mjs)
   KEY=deploy/sigmund-finder-$(git rev-parse --short HEAD).zip && aws s3 cp /tmp/sigmund-finder.zip s3://danzstak-sigmund-private/$KEY
   ```
2. **CloudShell**, create the stack (switched off, dry run):
   ```bash
   CONTACTS=$(aws s3api list-buckets --query "Buckets[?starts_with(Name,'danzstak-mailer-queue')].Name" --output text)
   aws cloudformation deploy --region us-west-1 --stack-name DANZSTAK-Sigmund-Finder --template-file infrastructure/sigmund-finder/template.yaml --capabilities CAPABILITY_NAMED_IAM --parameter-overrides CodeKey=$KEY ContactsBucket=$CONTACTS
   ```
3. **CloudShell**, turn the kill switch on:
   ```bash
   aws dynamodb update-item --region us-west-1 --table-name DANZSTAK-Sessions --key '{"sessionId":{"S":"ops#sigmund"}}' --update-expression "SET finderEnabled = :on" --expression-attribute-values '{":on":{"BOOL":true}}'
   ```
4. **CloudShell**, one dry run by hand. The managing session reads its run log before anything else:
   ```bash
   aws lambda invoke --region us-west-1 --function-name DANZSTAK-Sigmund-Finder --cli-binary-format raw-in-base64-out --payload '{"source":"danzstak.manual"}' /tmp/finder-out.json && cat /tmp/finder-out.json
   ```
5. **CloudShell**, every 3 hours from then on, still in a dry run:
   ```bash
   aws events enable-rule --region us-west-1 --name DANZSTAK-Sigmund-Finder
   ```
6. Only after the managing session has read the dry-run logs and says they are clean, the owner runs step 2 again with `DryRun=0` added to `--parameter-overrides`.

**To stop it at any time**, either command works:
- `aws events disable-rule --region us-west-1 --name DANZSTAK-Sigmund-Finder`
- set `finderEnabled` to false: step 3 with `{"BOOL":false}`.
