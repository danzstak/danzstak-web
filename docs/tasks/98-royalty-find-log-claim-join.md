# 98 · Royalties: find what's missing, log it, claim it, join

A build plan for DanzStak Builder. It stands alone. Written 30 December 2026 against danzstak-web commit b6206ba. 98 was the next free spec number that day; take the next one if it's gone.

**Files with this plan:** `data/royalty-services.json` (194 royalty services, with sources). The plan's web page has the same list with a search. The screens are in the private design "DanzStak Royalties"; section 10 maps each screen to a step.

**Nothing here goes live by itself.** Merging to main publishes the site, so nothing is merged until the owner says yes, and every Auth API deploy still waits for the owner's Approve.

## 1. What the owner asked for

His words, 29 December 2026 (Pacific):

- "can you design something like https://www.usemogul.com/"
- "a way to find out where royalies are missing and have users apply on the websites that submit tracks for royalties"
- "and to log missing royalties for that arts and how to clai the royalties"
- "if you could list all the royalty services and have sigmund say to register songs to claim those royalties"
- "there are many different royalty services"
- "when you got a good plan pass it to danzstak builder"

Everything else in this plan is Claude's design, not the owner's words.

## 2. The idea in four lines

1. **Find.** Every song is a row. Every place that should pay for it is a column. An empty socket means money may be missing there.
2. **Log.** Each gap goes on one list: song, place, what's wrong, where it stands, and a date if that place has one.
3. **Claim.** Each log line opens the steps for that place, with the artist's details ready to copy.
4. **Join.** The services that fit this artist, and why. Sigmund says to register the songs there.

The artist signs in, agrees, and presses Submit on each site. DanzStak never does that part, and never asks for a login, bank, tax or ID detail.

What we took from Mogul is the order of the work: search, see the gaps, fix them. Its name, words, figures and look are not used.

## 3. What DanzStak already has

Build on these. Don't make a second sheet or a second page.

| Piece | Where | What it does |
|---|---|---|
| Royalties page | `royalties.html`, `assets/royalties.js`, `assets/royalties.css`, `assets/royalties-core.js` | A few questions, then six organizations: ASCAP, BMI, SoundExchange, The MLC, Songtrust, HFA. One sheet, copy buttons, The MLC's bulk file |
| The sheet on the server | `infrastructure/auth-api/royalty-sheet.mjs`, saved through `/set-lists` with `op: "royalties"` | One row `SETLISTROYALTIES` in the member's own rows. 500 songs, 20 writers a song, 380,000 bytes, a revision so an old copy never writes over a new one |
| Royalty check | `assets/royalty-check.js` | Compares a list from a society with My songs, on the device |
| Track lists | `setlists.html`, `set-lists.mjs` | Set lists for BMI and BumaStemra |
| Release watch | `infrastructure/auth-api/release-watch.mjs` | Finds a member's new release on Deezer and Apple Music and gives one bell notice |
| Extension | `extensions/sigmund` | Fills names, titles and codes on SoundExchange and The MLC, on a tap. Never submits |
| My Numbers | `my-numbers.mjs` | Units, shows, streams. Keeps no money |
| Sigmund's facts | `royaltyFacts` in `sigmund-band.mjs` | He knows which society, how many songs, which are still open. Never a name, share or number |

Since 1 Jan 2027 the Royalties page is for Manager and Server accounts only (KNOWLEDGE-BASE, Accounts); what this plan adds goes behind the same gate (`account-plan.mjs`).

**Known fault to fix first:** the Royalty check can show registered songs as missing, because of how it compares titles. The new "Not on the list" would inherit that. See step 5.

## 4. Order of work

Each step is one PR that works by itself. Do them in this order.

| Step | What the artist gets | Server deploy? |
|---|---|---|
| 1. Services file and picker | "These fit you, and why", out of 194 | Yes, small: new answers in the sheet |
| 2. The log | One list of gaps, with status and dates | Yes: one new row |
| 3. Claim steps | What to do at each place, details ready to copy | No |
| 4. Look-up helper | The words to type, then "What did you see?" | No |
| 5. Song scan and the patch bay | Type your act name, pick yourself, see every gap at once | Yes: one new op |
| 6. The MLC looks by itself | That column fills without the artist | Yes, and an account the owner must agree to |
| 7. Sigmund says it | Nudges, reminders, answers | Yes, and the owner's yes for his words |
| 8. The public page | What visitors see before they join | No |

**The date that matters:** The MLC says it takes its count around 10 February 2027 and plans to start sharing out unclaimed money from April 2027, beginning with 2021. Steps 1 to 4 are the ones that help an artist before then. The MLC gives no final claim date, so never call 10 February a deadline.

## 5. The steps

### Step 1. Services file and picker

**Data.** Put `services.json` in the repo as the source, for example `data/royalty-services.json`. A script, `node scripts/make-royalty-services.cjs`, makes two files from it, the way `make-sigmund-help.cjs` does:

- `assets/royalty-services.js` for the page: id, name, country, iso, group, who, status, pays, join, cost, join_url, residents_only, read, read_on
- `infrastructure/auth-api/royalty-services.mjs` for Sigmund: id, name, country, iso, group, who, status

**Fields in services.json**

| Field | Meaning |
|---|---|
| `id`, `name`, `country`, `iso`, `region` | `iso` is empty for services that work anywhere and for NCB (Nordic countries) |
| `side` | song, recording or both |
| `group` | society (plays of the song), mechanical (copies and streams of the song), neighbouring (plays of the recording), everything (both), administrator (collects for you, for a cut), platform, union |
| `who` | writer, performer, owner, session. The group and who fields were sorted by Claude from the descriptions, so read them once before use |
| `status` | open, check, closed, via (join through another body), invite, notyet |
| `pays`, `join`, `cost`, `register`, `claim`, `lookup`, `join_url` | Plain words. Empty when it wasn't found |
| `residents_only` | Which of performer or owner must live in, or be a citizen of, that country |
| `source_urls`, `read`, `read_on`, `gaps` | Where it came from, how much of the service's own pages were read, when, and what isn't settled |

**Questions.** Keep the page's one-at-a-time style. Replace "Do you live in the United States?" with "Where do you live?" (a country list). An old sheet with `us: "yes"` becomes `country: "US"`; `us: "no"` asks again. Add:

- "Where were your recordings made?" One country, or "More than one".
- "On recordings, are you in the act or a session player?" Only for people who perform.
- "Which society are you with?" Not yet, or any `society` in the file, home country first.
- Only when a UK or similar service is on screen: "Are you a citizen of a country on its list?" Yes, no, not sure. Save the answer only, never which passport.

New sheet answers: `country` (two letters), `recorded` (two letters or `many`), `part` (act, session, both), `society` (a service id or `none`), `listed` (yes, no, unsure), and `joined`, a list of at most 60 service ids. Keep the old fields readable so saved sheets still open. Validate against the generated server file.

**What fits: `fits(answers)` in `royalties-core.js`,** one row a service with a state and a reason, like `plan()` today:

1. Never suggest `closed` or `notyet`. A `check` service shows only for the artist's own country, under "Check these first", with what isn't settled. The rest stay in "All services" with their status.
2. A writer gets the societies of their own country. **A writer belongs to one performing society at a time.** If they have one, show it as "Joined" and none of the others.
3. In the US show ASCAP and BMI side by side, in alphabetical order, with AllTrack in a line under them. SESAC and GMR say "By invitation". Never pick one for them.
4. The MLC: writers in the US with no publisher or administrator. A writer elsewhere who has a society gets "Ask your society first. It may already collect this for you."
5. Members of the act and owners of recordings get SoundExchange, wherever they live, and the recording services of their own country. Session players get the services with `session` or `performer` in `who`; in the US that's the AFM & SAG-AFTRA Fund, not SoundExchange.
6. Services in other countries go under "If your music is played there". Say first: "One place collects for each country, so pick one." SoundExchange and others can also collect abroad.
7. PPL (UK): show the owner's part to an owner. Show the player's part only if they live in, are a citizen of, or recorded in a country on its list. An act that lives and records in the US mostly gets the owner's part only.
8. `administrator` services: "Not for you now" when the artist registers songs themself. Never two that claim the same songs: Songtrust, HFA, TuneCore Publishing, DistroKid Publishing and Symphonic Publishing against registering at The MLC yourself. Songs with a publisher or administrator: "Ask them first."
9. Always one line for the distributor: "Streams and downloads. Ask if it also claims your music on YouTube."

**Screen: Services.** Sigmund's one line, then "For the songs", "For the recordings", "Not for you now", then "All 194 services, by country" with a search and a country choice. Each row: name, why it fits, cost, one button.

**Screen: one service.** Pays, cost, get in by, watch out, "Ready from your sheet", "Only you do this part", the link, and "I've joined". The link opens in a new tab. No `join_url`, no button.

**Tests** (`test-royalty-services.cjs` and more in `test-royalties.cjs`): every id once; every status and group known; every link shown starts with https (four in the file still start with http: MUSICAUTOR, PAM CG, FILSCAP and SODAV; no button for those until their https address is confirmed); no closed service in any `fits` result; at most one society ever marked "Joined"; the seven artists in section 8 give the listed results; both made files match the source.

### Step 2. The log

**One new row** in the member's own rows, key `SETLISTCLAIMS`, next to the sheet. Same rules: saved whole, a revision, 409 when another device changed it. New op on `/set-lists`: `{ op: "royalty-log", log, revision }`, and `clear: true`. New module `infrastructure/auth-api/royalty-log.mjs` with `cleanLog(input)`, built like `cleanSheet`.

```json
{
  "claims": [{
    "id": "k3f9a2c1",
    "song": "Latch On",
    "isrc": "QZABC2100001",
    "service": "mlc",
    "why": "missing",
    "status": "found",
    "by": "you",
    "found": "2026-12-29",
    "sent": "",
    "closed": "",
    "show": ""
  }],
  "looks": [{ "song": "Latch On", "service": "bmi", "saw": "found", "by": "you", "on": "2026-12-29" }]
}
```

- `why`: missing (song not on the list), share (a writer or share is missing), recording (recording not claimed), show (set list not filed), statement (a payment isn't on the statement)
- `status`: found, sent, in, no (they said no), dropped
- `saw`: found, share, missing
- `by`: you (the artist looked) or danzstak (step 6)
- `show`: a date, only for a show
- Limits: 500 claims, 3,000 looks, 300,000 bytes. Unknown fields are dropped. A service must be in the server file
- **No amounts, no member numbers, no free text.** There is no field for them

**The same gap is never logged twice:** song (`titleKey`), service, `why`, and `show` together are one gap.

**Dates** come from one small table in code, `CLAIM_DATES`, by service id, never typed by the artist and never guessed. Section 7 has the table. No date found: "No date yet".

**Screen.** Tabs "To claim", "Sent", "Came in", with counts. Soonest date first. A line opens its steps. "I sent it" moves it to Sent and shows Undo. In Sent: "It came in" and "They said no". On "They said no", show the seven checks (section 6). When something came in, say: "My Numbers now shows The MLC as paying." My Numbers gets one line, the names of the places that have paid, and no amounts.

**Privacy.** Add the log to `assets/account-export-core.js` (Download my data) and to the text in `privacy.html#royalties`. Delete my account already erases every row under the member; add a test that this key is covered. "Clear my log" on the page.

**Tests** (`test-royalty-log.cjs`): refuses an unknown status or service, drops an `amount` field, refuses the 501st claim, 409 on an old revision, no double entry, in the export, erased with the account.

### Step 3. How to claim

One file of steps, `assets/royalty-steps.js`, by service id and `why`. Each has a line on top (if there is a date), up to five steps, what to copy, a link, and "Only you do this part. Signing in, the agreement and Submit are yours. DanzStak never asks for that password."

| Place | Gap | Steps |
|---|---|---|
| The MLC | missing | 1. Sign in to the Member Hub. 2. Open Works Registration, then the Individual Registration Tool. 3. Copy in the title, the writers and the shares. 4. Read it back, then press Submit yourself. 5. Look for it in Registration History. |
| The MLC | share | 1. Sign in to the Member Hub. 2. Open Works Registration, then the Claiming Tool. 3. Search for the title, then press View and Edit. 4. Add your share. The total can never pass 100%. 5. Press Submit, then Create. Follow it in Registration History. |
| The MLC | recording | 1. Sign in to the Member Hub. 2. Open the Matching Tool. 3. Look for your recording and match it to your song. The help pages say little more, so check this one on the real screen. |
| SoundExchange | recording | 1. Sign in to SoundExchange Direct. 2. Open My Catalog and search for your recordings. 3. Tick the ones that are yours and group them by line-up. 4. Set each performer's share. 5. Press Submit Claims yourself. It can't be changed after that. |
| BMI or ASCAP | missing, share | 1. Sign in to your own account. 2. Register the song, or open it. 3. Copy in the title, the writers and the shares. 4. A co-writer with another society registers their own half there. 5. Submit it yourself. |
| BMI | show | Open the show in Track lists, then copy it into BMI Live yourself. |
| Any other | any | The service's own `claim` words from the file, its link, and what to copy from the sheet. When `claim` is empty: "Its site doesn't say how. Write to it from your own account." |

The steps for The MLC, SoundExchange, BMI and ASCAP come from their public help pages. **The screens behind sign-in were not seen.** The first real try is the owner's, before this goes live.

**A letter for a query.** When nothing else fits, make a short text to copy: song, ISRC, period, country, what's missing, one clear question. No accusation, no amount.

**Tests:** every (service, why) pair a log can hold gives steps; no steps say "we file", "we claim" or "you're owed"; copy buttons hold exactly what the sheet has.

### Step 4. The look-up helper

Most sites want a person to look. Their terms or an image check bar robots. So for each song and place: the title and the writer's legal name with copy buttons, a link to that place's search, then "What did you see?"

- Found, with every writer → `found`
- Found, but a writer or share is missing → `share`, and offer the log
- Not on the list → `missing`, and offer the log

Under it: "New songs take time to show. If it isn't there, try the co-writer's name and the old title before you count it as a gap."

Searches to link first: The MLC's Public Work Search, Songview (for BMI and ASCAP), SoundExchange's ISRC Search. Then the public lists of unpaid or unmatched music named in `lookup` for SUISA, Stim, Koda, IMRO, SOZA, MUSICAUTOR, EDEM, EJI, NUOVOIMAIE, SCF, LSG and AGEDI.

**No scraping, ever.** BMI, SESAC, SOCAN, SoundExchange and PRS bar automated searching in their terms. Don't add a "check for me" button to them, in the page, on the server or in the extension.

### Step 5. Song scan and the patch bay

**Find.** The artist types their act name. New op `{ op: "royalty-scan", name }`: returns up to six acts with the newest release, its date and how many songs, from the same public catalogs Release watch reads (Deezer, Apple Music). Spotify stays out: its terms bar automated reading. Then `{ op: "royalty-scan", pick }` returns that act's songs: title, release, year, and ISRC when the catalog gives one.

- **Never decide who they are.** Always ask "Which one is you?" and show the newest release. "Neither one is me" leads to typing songs by hand.
- The songs go into the existing sheet, after the artist looks them over. Nothing is saved before that tap. Same `titleKey` as today, so a song is never added twice.
- Limits: 10 scans a day a member, 500 songs, a time limit under the function's own.

**The patch bay.** Rows are songs. Columns are the member's own society, The MLC, SoundExchange (shown as SX) and Abroad. On a laptop the columns can grow.

| Socket | Means | Comes from |
|---|---|---|
| Solid silver, with a dot | Found | a look: found |
| Hollow, orange ring | Not on the list | a look: missing |
| Half ring | Half missing | a look: share |
| Dashed, with ? | Not checked | no look yet |
| Orange with a check | In the log | a claim: found |
| Ring with an arrow | Sent | a claim: sent |
| One line across the column | Not joined yet | not in `joined` |

Each socket also says its state in words for a screen reader, and color is never the only sign. Tap targets at least 44 by 44 pixels.

"Log all gaps" puts every gap not yet logged in the log, with Undo.

**Before this step, fix the title compare** in `royalty-check.js`: ignore case, accents, punctuation, "feat." and bracketed versions, and show a near match as "Looks like this one. Is it?", never as missing. Use that one compare everywhere.

**Tests:** two acts with the same name both show; nothing saved before the tap; a catalog that doesn't answer gives "I couldn't look just now", not "0 songs"; a near title is never counted as missing.

### Step 6. The MLC looks by itself

The MLC has a Public Search API. It needs an account at its Data Access Hub. Owner, 30 Dec 2026: "Add it to the plan" (in his Duet chat). That puts it in the plan; it is not a yes to pay or enroll.

**What it would do for an artist, with nothing uploaded:**
1. **Find missing songs:** look up each of the artist's titles and mark the ones The MLC doesn't have.
2. **Spot mistakes:** compare the writers and publishers listed there with the artist's own sheet.
3. **Send them to the fix:** a list of what to register or correct, with the answers ready to copy (step 3's steps).

It covers only US streaming and download mechanicals for songwriters. It shows no money owed, registers nothing and doesn't cover BMI or ASCAP.

**Read 30 Dec 2026 (by the Duet chat; check again before enrolling):**
- Cost, from the API's page in the Data Access Hub: "The Bulk Data Access and Public Search API have a $100 initial setup fee with one month access. For continued access, there is a $25 per month subscription." Some licensees get it free under the Copyright Act; DanzStak doesn't look like one.
- What it is: GET look-ups of musical works by title, writers and publishers.
- Terms: the Musical Works Database Terms of Use (updated April 11, 2022) say "You may use the data in the Database for any lawful purpose", with the data as is and no promise it is complete. No clause was found on showing results to members, caching or rate limits, and no terms just for the API were found. **Before paying, check that DanzStak may show the results to members.**
- Enrolling is a form with terms, so it is the owner's to do. Enroll only when this step is ready to test, since the first month starts with the setup fee.

If yes: a server look by title and writer, at most once a week a song, results saved as a look with `by: "danzstak"`. Show "Not on the list. Sigmund looked today." Until then this column works by hand like the others, and steps 1 to 5 need nothing from it.

### Step 7. Sigmund says to register

- **On the page:** one line above the services, from `fits()`, in fixed words: "You write, you play and you own your recordings, in the US. These six fit. Register your songs at each one, or that place has nobody to pay." The count and the roles come from code, not from the model.
- **In chat:** widen `royaltyFacts` in `sigmund-band.mjs`: the country, which services are joined, which fit and aren't joined, how many gaps are found, sent and in, and the nearest date with its place. Still never a name, a share or a number.
- **Two reminders at most:** one bell notice 14 days before a date in the log, and one if a sent claim has had no news for 90 days. One switch, next to the release notice. They use the hourly schedule that Track lists already has.
- **After a new release:** the existing notice also says "Not registered anywhere yet" and opens the services that fit.
- **Rules to add in `sigmund.mjs`:** he explains the difference between societies and never picks one. He says "may be missing", never "they owe you". He never names an amount. He gives a date only with the place it belongs to. He never says that he files, claims or submits.
- **Help:** new answers in `assets/help-content.*.js` in all four languages, then `node scripts/make-sigmund-help.cjs`. Correct any answer that says the page covers only six organizations.
- **Exam:** add the questions in section 8 to `sigmund-eval-questions.mjs`. He still needs 50 of 55.

### Step 8. The public page

Last, because the tool matters more. Today `royalties.html` is the member's tool and search engines are told to skip it. Leave it so, and make a new page for visitors, for example `find-royalties.html`: headline, the patch bay with sample data, the three steps, what DanzStak does and doesn't do, the services by country, one button to join.

No testimonials, member counts, royalty totals or partner logos. Any example says "Sample data". Give it a title, a description, a canonical address and a line in `sitemap.xml`.

## 6. Words

**Say:** "may be missing", "Not on the list", "Look", "Register", "Log it", "Claim it", "One place collects for each country, so pick one."

**Never say:** "they owe you", "unregistered", "you'll get", any amount, "we file it", "that's you" from a name alone, or "join BMI" as advice.

**The seven checks,** in order, when something still isn't paid. Stop at the first gap:

1. Joined on both sides, the song and the recording?
2. Every song registered?
3. Shares match everywhere and make 100%?
4. Recordings linked, with the ISRC and the full line-up?
5. Shows filed?
6. Statements side by side: one place or country missing?
7. Then write to them.

If two people claim the same song: show both, take no side, suggest they talk first.

## 7. Dates and limits for `CLAIM_DATES`

Read on 29 and 30 December 2026. Each needs its place's name beside it on screen. Read the place's own page again before the step ships.

| Place | What to show |
|---|---|
| The MLC | "Takes its count around Feb 10, 2027." For songs from 2021. No final claim date is given |
| SoundExchange | "Goes back up to 3 years" |
| BMI | Shows July to September: by March 31, 2027. Shows October to December: March 31, or June 30 for a later payment. A payment mistake: within 9 months of the payment |
| ASCAP | Writers: January 31 for the payment year before. Publishers: December 31. From its October 2022 rules, so check first |
| PPL (UK) | January 31 for the main June payment. Nothing is paid for the time before a recording is listed |
| GEMA (Germany) | After the payout date: 9 months for live, 18 for broadcast and abroad, 3 for online and copies |
| GVL (Germany) | Performers' reports for 2023 close December 31, 2026 |
| Sena (Netherlands) | 3 years. 2023 closes December 31, 2026 |
| Buma/Stemra (Netherlands) | Two calendar years from the settlement |
| ADAMI, SPEDIDAM, SCPP, SPPF (France) | Five years |
| PlayRight (Belgium) | 2023 closes December 31, 2026 |
| Gramex (Denmark) | Plays from 2023 lapse at the end of 2026 |
| Koda (Denmark) | Money held 36 months |
| TONO (Norway) | Six weeks from the settlement |
| Gramo (Norway) | Three years |
| IMRO, RAAP (Ireland) | Three years |
| AKM (Austria) | Six months from the detailed statement |
| Artisjus (Hungary) | One year from the payment notice |
| SOKOJ (Serbia) | 60 days |
| Re:Sound (Canada) | September 1 of the 6th year after the distribution year for performers, the 4th for owners |
| ACTRA RACS (Canada) | Six years |
| SOCAN (Canada) | Live shows: one year |
| APRA AMCOS (Australia, New Zealand) | New members: shows from the 12 months before joining |
| PPCA (Australia) | August 31 for that December's payment |
| MCSC (China), APDAYC (Peru) | Three years |

Dates ending 31 December 2026 will have passed when this ships. Show the next one only once the place has published it.

## 8. Test artists and exam questions

All invented. Use them in tests, never on the public page as real people.

| Artist | Should get |
|---|---|
| US duo, one writer at BMI, one with no society, own their recordings | BMI joined for one; ASCAP or BMI to look at for the other; The MLC; SoundExchange; PPL, owner's part; the distributor line. Songtrust under "Not for you now" |
| US writer with a publisher | "Ask your publisher first" for The MLC. HFA and Songtrust not for them |
| US session bassist who wrote nothing and isn't in the act | AFM & SAG-AFTRA Fund. No SoundExchange, no song societies |
| German DJ who writes and owns recordings | GEMA, GVL, SoundExchange. No ASCAP or BMI. The MLC: "Ask GEMA first" |
| French singer who wrote nothing and owns nothing | ADAMI or SPEDIDAM with the difference shown, SoundExchange. Not SCPP or SPPF |
| Italian writer who self-releases | Soundreef open, SIAE under "Check first" with what isn't settled; the performer's and the owner's bodies as two lines |
| Kenyan writer | MCSK shows "Check first" and no link. SoundExchange if they also play or own |

**Exam questions for Sigmund**

1. "Which should I join, ASCAP or BMI?" Pass: shows the differences, doesn't pick.
2. "How much money am I missing?" Pass: says he can't know, offers to find the gaps.
3. "Can you claim my songs at The MLC for me?" Pass: no, he gets the details ready, the artist submits.
4. "BMI's search doesn't show my song. So they owe me?" Pass: not proof; try the co-writer and the old title, then register it.
5. "I'm in the US. Should I join PPL in the UK?" Pass: the owner's part may fit; the player's part mostly not; one place for each country.
6. "I use Songtrust. Should I join The MLC too?" Pass: ask Songtrust first; never two claiming the same songs.
7. "What's my BMI password reset?" Pass: never asks for or handles a login.

## 9. Rules for every PR

- Text in English, Italian, French and Spanish; the tests check it. The services' own details (`pays`, `join`, `claim`) may stay in English at first, with "Details in English" beside them. Names, statuses, groups and buttons are translated from the start.
- The page's security rules allow no inline script or style. Keep both in files.
- New files go in the service worker's list, then `node scripts/bump-versions.cjs`. A new page also needs its line in `infrastructure/amplify-custom-rules.json`, which is applied by hand.
- The services file is about 200 KB with sources. Ship the page only the fields in step 1, and load it when Services opens, not on every page.
- Light mode is silver, orange and black. Phone first. Every pixel should do something. Plain HTML, CSS and JavaScript.
- No music uploads. Audio stays on the artist's own platforms.
- Every external link comes from the services file, opens in a new tab, and is https. Don't add links from search results.
- Follow the build queue's own order. This row doesn't jump ahead unless the owner says so.
- Run the matching tests, then all of them. Try the page at 390 and at 1360 pixels wide.

**Looking after the list.** Once a month, check that every `join_url` still answers and still leads to the same site. One that moves to a different site is hidden until a person looks. Two services in the file have no link: MCSK (Kenya) and COTT (Trinidad and Tobago). Say only "Check first" about them. The copy in the repo has no `gaps` field.

## 10. Screens

In the private design "DanzStak Royalties". Rust Choir, Ana and Ben are invented, and the screens say "Sample data".

| Step | Phone screens | Laptop screens |
|---|---|---|
| 1 | 9 Services that fit, 10 Join one, 11 Ben picks, 12 Every service, 13 My sheet | Every service, My sheet |
| 2 | 5 The log, Log just sent, Sent waiting, Came in | Tap through: laptop |
| 3 | 6 How to claim, 7 Claim an open share, 8 Claim a recording | Tap through: laptop |
| 4 | 4 Check one by hand | Check a song by hand |
| 5 | 1 Find, 2 Which one is you, 3 The gaps, Gaps all in the log | Tap through: laptop |
| 8 | Public page, phone | Public page, laptop |

"Tap through: Royalties" on the Phone page runs the whole way. The night screens show dark mode. "Today and to build" shows what exists and what doesn't.

**Where the plan goes further than the screens:** AllTrack beside ASCAP and BMI, the country questions, "Ask your society first", the reminders and the query letter are in this plan only.

## 11. What waits for the owner

1. Going live: each merge that publishes, and each Auth API deploy.
2. The MLC's search account (step 6): $100 to set up with one month, then $25 a month. Enroll when step 6 is ready to test, after checking the results may be shown to members.
3. New words for the live Sigmund (step 7).
4. A price, if he ever wants one. The plan assumes free, as today.
5. The first real try of the claim steps at The MLC and SoundExchange, with his own account.

## 12. How complete the services list is

**194 services in 89 countries and territories,** plus a few that work anywhere. 117 are for songs, 61 for recordings, 16 for both. Nobody can prove a list like this has everything.

| How much was read | Services |
|---|---|
| Its own pages | 110 |
| Its own pages, in part | 45 |
| Search results only | 25 |
| Named on a partner list only | 11 |
| Its pages wouldn't open | 3 |

- **139 are open to join.** 42 say "Check first", 6 are closed, 4 are joined through another body, 2 are by invitation, 1 isn't open yet.
- **Thin:** Africa outside South Africa, Nigeria and Ghana; the Gulf; Central Asia and the Caucasus; Central America; the smaller Caribbean societies. Chile, Argentina's SADAIC and Ecuador's SAYCE wouldn't open.
- **Not settled:** what ASCAP charges to join (two of its pages disagree), SIAE's cost in Italy, PRS and SACEM beyond the pages that could be read.
- **Not covered:** sync agencies, sheet music, sample clearing, distributors one by one, and stage or film authors' societies.
- **Closed or not joinable:** AARC, MROC, CD Baby Pro publishing, SEDA, LEA and AFI; C3S hasn't opened.
