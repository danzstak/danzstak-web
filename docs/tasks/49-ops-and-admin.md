# 49. Ops dashboard and site admin (OPS)

Owner, 1 Dec 2026: "next up will be to design a dashboard to monitor the site", "so i can admin the site as well".

This replaces F25 in CLAUDE.md and takes in F24's gift codes screen. One page, `ops.html`, for the owner only: **Watch** (is the site healthy, is it growing) and **Admin** (act on members, posts, the waitlist, codes). Phone first; it is the page he opens from the van.

## Who can open it

- Only members in the Cognito group **`danzstak-owner`**. The owner adds himself once (owner step below); nobody else is in it.
- Every `/ops/*` route checks the group **on the server** from the verified token. The page hiding itself is not the check.
  - A member outside the group gets 403 "Not found" (the page doesn't say an admin page exists).
  - A signed-out visitor gets 401.
- Every admin action asks for a fresh sign-in if the last one is older than 15 minutes (the existing `/auth/reauth`).
- Every admin action writes one line to an **admin log** (who, what, which item, when, reason). The log is kept 1 year, can't be edited from the page, and shows as the page's last tab.

## Part 1: Watch (counts only)

Today and the last 7 days, each with a small sparkline, from one route `GET /ops/summary`.

- **Doors:** places taken of 250, people on the waitlist, sign-ups today.
- **People:** members active today and this week, SYNC devices registered.
- **Content:** posts, photos, videos, Dailies, Roll videos; Tribes; events; shop listings; EPKs published.
- **SYNC:** texts sent through Twilio and how many failed, calls placed and answered.
- **Money (Stripe Test Mode until live):** purchases by product with the all-in totals from `docs/KNOWLEDGE-BASE.md`, refunds.
- **Health:**
  - Auth API and call-signaling errors and 5xx rate;
  - slowest p95;
  - SES bounces and complaints, the Christmas card brake state;
  - the last deploy run and its smoke checks;
  - the live check's last result (F26);
  - CDN cache hit rate.
- **Reports:** "tell us what's broken" reports and friendly-error counts by screen.

### Rules for Watch

- **Counts only:** no message text, phone numbers, emails or private posts.
- `/ops/summary` reads counters that are kept as things happen (a counters item per day, updated in the same write as the thing it counts) plus CloudWatch metrics. Opening the page never scans a whole table.
- Missing data shows "--", never 0 dressed as real.

## Part 2: Admin (owner actions)

- **Find a member:** search by name, @username or email.
  - The row shows name, @username, joined date, verified artist names, Tribes they run, open reports against them, and SYNC device count.
  - It never shows the phone number. Messages are never readable here, not even by the owner.
- **Act on a member:**
  - **Pause** (can sign in and read, can't post, message or sell; the member sees one translated line saying so);
  - **Resume**;
  - **Sign out everywhere**;
  - **Remove from DanzStak**: the ACCT eraser once it exists; until then the button is shown greyed with "after Delete my account ships".
  - Each action needs a reason picked from a short list plus an optional note.
- **Posts and media:** open a reported post, photo, video, Tribe post or shop item and **Take it down**. Take-down uses the Delete everywhere path (no copies left in feeds, Tribes, search or caches), tells the author in their language, and lets the author ask for a review once.
- **Reports queue:** the newest first, oldest open at the top in red after 24 h; Close (nothing wrong) or Take down.
- **Waitlist:** emails oldest first, **Let in** (sends the sign-up link, uses a place), Remove.
  - A change to the 250-account limit itself stays an owner decision written in the knowledge base, not a button.
- **Gift codes (F24):** make a batch (product, how many up to 25, expiry, default 60 days), copy or share the links, see each code's state, cancel unused ones.
- **Pinned post:** pin or unpin an official DanzStak post with an end date (F15b), owner posts only.
- **Artist verification reviews:** the existing review list (`/epk/verify/reviews`) moved here.

### Never on this page

- Reading anyone's SYNC messages, call history or phone number.
- Logging in as a member.
- Changing prices or refunding outside Terms 8A.
- Live Stripe keys.

Those stay off, whatever the page grows into.

## Part 6: Our assets (owner 9 Dec 2026: "i should see in the ops page the number of clubs in the dbase and the number of news outlets in the dbase and number of radio stations, and record stores in the dbase. i should see what our assets are as far as business goes. the dbase is the knowledge of the business")

Admin → Watch gets an **Our assets** section above the health strip: what DanzStak knows and owns, as counts. Every tile shows **verified / total** (owner 9 Dec: "all checked and verified real"; spec 54), added today, added this week, removed this week, and a 14-day line of the total. A tile whose total did not grow in 7 days turns amber with the reason (job stopped, cap hit, more cleaned than found).

**The directory (what DanzStak knows):**
- **Clubs** (club directory, kind `club`, no pay-to-play report), split: verified on DanzStak · with a booking email · website only.
- **Pay-to-play** (owner 9 Dec: "keep separate the pay to play"): clubs members reported as pay-to-play, kept apart from Clubs (spec 54).
- **Promoters** (club directory, kind `promoter`).
- **Record stores** (directory kind `record_shop`).
- **Radio stations** (directory kind `radio`), split: college/community · commercial · online · shows.
- **News outlets** (The Signal, spec 53), split by kind: magazines · blogs · regional papers, and by state: candidate · invited · joined.
- **Radio promoters** (spec 53 directory).
- **Places to sleep** (directory kind `lodging`, from the tour planner).

**The business (who and what is on DanzStak):**
- **Members** (of the 250 places, plus the waitlist).
- **Artists with a published EPK**, and how many are verified.
- **Shop items listed** and **shops** in the Bazaar.
- **Fans on artists' lists** (all fan lists together) and **The Signal weekly readers** (once built).
- **Tribes**.

**Rules:**
- **Every finder saves everything it finds (owner 9 Dec: "finders need to save all they find").** No search shows a result it doesn't also save to the directory, with its kind, the way `clubUpsert` saves clubs (deduplicated by name and place; a second sighting updates `lastSeenAt` and fills empty fields, never overwrites; only what the place's own website or the map gives, never a private list). Checked in code on 9 Dec: `POST /venues/search` and the tour planner save clubs and promoters; **these don't save yet and must:**
  - `POST /record-stores/search` (the record shop finder) → kind `record_shop`;
  - the Booking town plan's record shops and radio stations → `record_shop`, `radio`;
  - the tour plan's places to sleep (`budget-rooms.mjs`) → kind `lodging` (hostels, motels, budget inns; its own tile);
  - Sigmund's DanzStak lookups and web answers that name a club, store, station or outlet with its own site → the matching kind, after the same own-site check;
  - The Signal's outlet finder (spec 53 Part 1b) → `outlet`.
  A test calls each finder with a fixture and fails if any shown result is missing from the directory afterwards.
- Counts come from running totals raised where a row is written and lowered where one is deleted (`ops.mjs` daily counters plus one stored total per kind), never a table scan on load. A one-time backfill job counts what already exists (clubs today: about 1,100) and writes the starting totals.
- Each tile opens a plain list (name, town, kind, added on, source) the owner can search and download as CSV, like the existing club CSV. Never a member's private data in any of them.
- Counts only for business tiles: no names of members or fans.
- Translated (en/it/fr/es). Checks: totals move when a row is added or deleted; backfill matches a fixture table; amber after 7 flat days; a non-owner gets 403; no Scan on page load.

### Part 6b: Tight database (owner 13 Dec 2026: "make a tight dbase")

Under **Our assets**, a **Tight database** section counts what makes the directory loose. Each count shows a 14-day line, turns amber when it grew in 7 days, and names the job that cleans it. Read only: the count changes nothing, and the report holds counts only (never a name, an address, an email or a key).

| Count | What it counts | Job that cleans it |
|---|---|---|
| Listed twice | extra rows of one place listed twice, still to mark or for the owner to look at (the doubles' marks, below) | marks for the owner to merge, on the owner's tap |
| Never checked | no contact verdict, split: no website · with a website | Sigmund's find-site and verify passes |
| Closed or dead signs | site down, no mail server, bounced, press bounce, graded dead, checked closed, "maybe closed", Google "closed" (one count a row) | the map check marks closed; the owner decides |
| Addresses not verified | an address on a row whose contact isn't verified, split: to move out · to re-check · blocked (the move-out, below) | move out on the owner's tap; Sigmund re-checks the rest |
| Free-mail addresses | an address at a free-mail or internet-provider domain | moved out with the addresses not verified, on the owner's tap |
| Held: DE, AT, CH, LI | a place in Germany, Austria, Switzerland or Liechtenstein (country, regions code, town or address, or domain ending) that holds an address | held until the lawyer says yes |
| No country | neither `country` nor `regions`; the tile also shows how many the rows' own addresses can fill | the country fill (below), on the owner's tap |
| Social page as website | the "website" is a social, link-page, listing or ticket site | Sigmund finds the own site |
| Checked over 90 days ago | a contact verdict older than 90 days | Sigmund's checks |

- **When:** once a day from the hourly schedule (from 11:00 UTC, between Bazaar payouts and press pickup, at most one try an hour until done; a count that runs out of time keeps nothing), and whenever the owner taps **Count again**. The summary never counts.
- **What it reads:** one parallel read of the directory (four parts), only the fields it counts. Addresses are read only to count free-mail and shared addresses; they never leave the count.
- **What it writes:** the report on `ops#dbhealth` (sessions table) and the nine counts on the day's record (`tight_*`, kept 120 days). Nothing in the directory.
- **Also kept, not shown as tiles:** duplicate groups (to mark, for a look and why, chains in two towns, marked), hosts shared by differently named rows, hosts listed as both outlet and radio, shared addresses, verdicts with no usable contact, old lodging rows, rows with no kind, non-https and sub-page websites.
- **First count (13 Dec, same rules, read only):** 15,386 rows, 5,414 with a verified contact; listed twice 225 (210 groups); never checked 1,262 (1,033 with no website); closed or dead signs 106; addresses not verified 380; free mail 132; held 137 (301 DACH rows in all); no country 5,523; social page as website 167; checked over 90 days ago 0.
- Checks: `test-directory-health.cjs`.

**The country fill (the first fix).** A row with no country and no regions gets the country its own address names plainly, and nothing else:

1. the address ends with a country's name ("…, USA", "…, Italia"; never Georgia or Jersey, which are also places elsewhere);
2. a US state and a ZIP that belongs to it ("IL 62701", "Oklahoma 74119"; "DE 10115" is a Berlin postcode, not Delaware), a Canadian province and its postal code, an Australian state and its postcode, a full UK postcode, an Irish Eircode or Dublin district, a Brazilian CEP;
3. a postcode and a known city in that country's own postcode format ("75011 Paris", "40121 Bologna BO", "1012 AB Amsterdam", "00-950 Warszawa");
4. an address written in Korean or Japanese script, or starting with a Japanese or Taiwanese city.

Never from a town alone (Paris, Texas), a website's ending, a map position or a guess.

- **The tile:** No country shows "From addresses {n}" and a **Fill {n} countries** button (44px). The first tap only asks ("Tap again to fill {n} countries"); the second sends `POST /ops/tight {"action":"fill-countries"}` (owner only, Admin's own origin).
- **What it writes:** on each such row, only `country`, `countrySource: "address"` and `countryCheckedAt`, guarded so a row that gained a country or regions meanwhile is left as it is. Sixteen writes at a time, within 22 seconds; what is left is filled by the next tap. Nothing is removed or overwritten.
- **What comes back:** counts only (filled, changed meanwhile, failed, left, by country), and one counts-only log line. Never a row, a key or an address.
- **Why it matters:** the hold on Germany, Austria, Switzerland and Liechtenstein reads `country` first, so a row the fill marks DE or CH is held by its country, not only by its town's name.
- **Bench (13 Dec, read only, the same rules on the live directory):** of 5,523 rows with no country, 3,631 have an address. The fill can set 2,847 of them: US 2,331, IT 100, GB 92, DE 83, FR 66, NL 32, CA 24, ES 22, BE 21, IE 16, JP 11, CH 10, MX 9, PL 8, NO 5, FI 4, and 13 more across eight countries. By rule: country name 2,278, postcode and city 293, state and ZIP 142, UK postcode 92, Irish postcode 16, local script 15, province 8, Brazilian CEP 2, Australian state 1. The other 784 give only a street, a bare city or a bare state, and are left.
- Checks: `test-country-fill.cjs`, `test-directory-health.cjs`, `browser-checks/ops-page.cjs`.

**The doubles' marks (Part 6c, the second fix).** One place listed twice gets one row that stays; every other row of it is marked with that row's key, for the owner to merge. Nothing is merged, moved or deleted.

Two rows are one place when they are the **same kind** and have:

1. the same name in the same town (a name of at least 4 letters; the town is the part before its first comma, so "Iowa City, IA" is Iowa City); or
2. the same name and the same own site, with no second town among them.

The name is compared without a part in brackets, a part after " - " and a leading "the". A listing or social page is never an own site.

Never joined:

- **A chain or a move:** the same own site and name in two towns ("Keys on Main" in Tacoma and Seattle).
- **Two roles:** a station listed as an outlet and as radio, or a club and a promoter of one name. These are counted apart, as before.

Only a group that nothing contradicts is marked. These are counted **for a look** instead:

- two own sites (`holocene.org` and a ticket reseller's page);
- two different verified addresses;
- two street numbers that share nothing.

**Which row stays,** in this order:

1. the row the group's marks already point to;
2. a verified contact;
3. a row sent the release;
4. an own site;
5. any verdict;
6. a street address;
7. a Google place;
8. the first seen;
9. then by key.

- **The tile:** Listed twice counts what is left to mark plus what needs a look. Its line shows "To mark {n} · For a look {n} · Marked {n}" and a **Mark {n} doubles** button (44px).
  - The first tap only asks ("Tap again to mark {n} doubles").
  - The second sends `POST /ops/tight {"action":"mark-doubles"}` (owner only, Admin's own origin).
- **What it writes:** on each extra row, only `duplicateOf` (the key of the row that stays), `duplicateWhy` (`name-town` or `site-name`) and `duplicateMarkedAt`.
  - Each write is guarded by `attribute_not_exists(duplicateOf)`. The row that stays is never written.
  - Sixteen writes at a time, within 22 seconds. Whatever is left is marked by the next tap.
- **What comes back:** counts only (marked, changed meanwhile, failed, left, to mark, for a look), and one counts-only log line.
- **What reads the mark:** today the daily count, which counts marked rows apart.
  - The owner's merge is a later step.
  - So are Sigmund's passes and the sends skipping marked rows. They need this merged first, so they are not built here.
- **Bench (13 Dec, read only, the same rules on the live directory):** 112 groups to mark (119 rows: 110 clubs, 5 record shops, 3 promoters, 1 outlet).
  - Of the 119 marks, 113 are by name and town and 6 by site and name.
  - The row that stays is verified in 34 groups, has an own site in 62, and is another row in 16.
  - 16 groups (22 rows) are for a look: 12 with two own sites, 1 with two verified addresses, 3 with two street numbers.
  - 10 chains in two towns are never joined.
  - All 112 groups were read by hand; none joins two different places.
- Checks: `test-duplicate-marks.cjs`, `test-directory-health.cjs`, `browser-checks/ops-page.cjs`.

**The address move-out (Part 6d, the third fix).** The owner's rule: an address is kept only when it is verified on the place's own site, and never a free-mail or maybe-person address. An address on a row that isn't verified goes into one of four groups.

1. **Moved out, on the owner's tap.** The rule already settles these:
   - a free-mail address, or one the check called free mail;
   - a maybe-person address;
   - an address a check looked for on the place's own site and didn't find (`not-on-site`, `none-on-site`);
   - an address whose place is gone (`site-down`, `no-mx`, `bounced`).
2. **Re-check:** never checked. Sigmund checks it: with his verify pass if the row has a website, or his site pass first if it has none.
3. **Blocked:** the site refused the check. A refusal is never got past, so this is the owner's call.
4. **Never touched:**
   - a place held for the lawyer (that move is the owner's own call);
   - a row sent the release;
   - any other verdict, such as a wrong kind of place. These are counted apart.

The tile and the write:

- **The tile:** Addresses not verified shows "Move out {n} · Re-check {n} · Blocked {n}" and a **Move out {n} addresses** button (44px).
  - The first tap only asks ("Tap again to move out {n} addresses").
  - The second sends `POST /ops/tight {"action":"move-out-addresses"}` (owner only, Admin's own origin).
- **What it writes:** on each such row it removes `email` and writes `emailMovedOut` (why) and `emailMovedOutAt`.
  - It is guarded: the row must still hold the same address and still not be verified (`#e = :was AND (attribute_not_exists(#v) OR #v <> :verified)`). Otherwise the row is left as it is.
  - Nothing else on the row changes, and no row is deleted.
  - Sixteen writes at a time, within 22 seconds. Whatever is left is moved by the next tap.
- **What comes back:** counts only (moved, changed meanwhile, failed, left, to move, to re-check, blocked), and one counts-only log line. No address leaves the server.
- **Undo:** the directory keeps 35 days of point-in-time recovery (on since 8 Nov), so a moved address can be read back from a backup.
- **Bench (13 Dec, read only, the same rules on the live directory):** of 380 addresses on rows that aren't verified:
  - **To move out: 279.** 144 not on the place's own site, 132 free mail, 3 with no address on the site. By kind: 249 clubs, 19 promoters, 10 record shops, 1 radio.
  - **To re-check: 69.** 13 with a website, 56 without.
  - **Blocked: 24.**
  - **Held for the lawyer: 8.**
  - Sent the release: none.
- Checks: `test-address-moveout.cjs`, `test-directory-health.cjs`, `browser-checks/ops-page.cjs`.

## Part 7: Inbox (owner 12 Dec 2026: "in the ops there should be a way to view the emails from press and support", "i should not have to drop out of the dashboard to see danzstak emails")

DanzStak's mail lives in Zoho: the support@danzstak.com mailbox, with press@danzstak.com as its alias (made 12 Dec). Replies to every DanzStak campaign land there too (their Reply-To is support@ or press@). The owner reads and answers all of it inside Admin, without opening Zoho. Queue row OPS-INBOX.

1. **Admin → Inbox**, a tab beside Watch and Admin, with an unread count. Pills: **All · Support · Press · Campaigns** (owner 12 Dec 2026: "in the ops inbox i should have all the campaigns and the support"). Support is mail to support@ that answers no campaign. **Press is the news outside sources submit** (owner 12 Dec 2026: "and the inbox also for press that outside sources submit"): mail to press@ that answers no campaign **and** every confirmed "Send us your news" form entry (queue row SIGNAL-NEWSIN), in one list, each marked Email or Form, with its desk status (incoming, checked, published, on the wire, held, rejected) as a small chip. A form entry opens like an email: the sender, organisation, headline, the release, its link, photo and files. Rows look like Notifications (F8): sender's name and organisation in bold, subject, the first line, relative time, an unread dot and a paperclip when there are attachments. Newest first, 25 at a time, more as you scroll.
   - **Campaigns** lists every campaign DanzStak has sent, newest first: the launch press release (wave 1, wave 2), the Christmas card and its follow-up, Signal invites, DanzStak's newsletters and weekly Signal update, and any campaign after them. Each campaign card shows what went out (subject, date, how many sent) and its numbers (delivered, bounced, complaints, unsubscribes, replies, and for press releases Yes / No / published, the same numbers as OPS-PRESS), with its replies listed under it. Tapping a campaign opens its replies; a press release also links to its Press releases panel.
   - **Which campaign a reply answers:** the reply's In-Reply-To or References header holds the Message-ID of the email it answers (`<messageId@email.amazonses.com>` for everything DanzStak sends through SES). Every campaign send already keeps its SES messageId with the recipient row (press: DANZSTAK-Tours `press-<release>` rows; the Christmas card and newsletters: their send rows). Code adds a small index `campaign-msg#<messageId>` → campaign id (DANZSTAK-Sessions, 400 days) written at send time, and the Inbox looks each reply up there. When the header is missing, the subject ("Re: " plus a campaign's subject) decides. Unsubscribe words in a campaign reply ("unsubscribe", "remove", "stop") also add the sender to that campaign's suppression list, as PRESS-REPLIES does.
   - Campaign definitions (id, name, subject per language, sentAt, counts) live in one place, DANZSTAK-Sessions `campaign#<id>`, written by whoever sends: Claude writes them for DanzStak's own campaigns, the newsletter tool writes them for its sends.
2. **Open a message** in a sheet: the mail's HTML with scripts, forms and tracking pixels removed, remote pictures blocked until "Show pictures", links opening in a new tab with a "leaving DanzStak" note; attachments listed and downloaded through the server; Reply and Mark unread. Opening marks it read in Zoho too.
3. **Reply** from the address it was sent to (press@ or support@). The reply goes out through Zoho, so it sits in Zoho's Sent folder and the thread stays whole.
   - **Zoho is for returning email, never for sending (owner 12 Dec 2026: "zoho is for returning email not sending email").** Zoho takes in DanzStak's mail and sends one reply at a time to something that came in: a Zoho message, or a confirmed "Send us your news" entry (to the address its sender confirmed). Nothing new starts in Zoho. Press releases, Signal invites and the wire, newsletters, the Christmas card, campaigns, booking mail and every automatic email (codes, receipts, alerts) go out through SES, as they do today.
   - The reply route enforces it: one recipient, who must be the sender of the message or entry being answered; no Cc or Bcc; no reply to an outgoing message; at most 30 replies an hour. Anything else gets 400 and nothing is sent.
4. **Press:** every press@ email and form entry is already on The Signal's desk as incoming (spec 53 Part 9; the desk pulls press@ every 15 minutes), so the Press list and the desk are the same items seen from two places. From the Inbox the owner can **Check**, **Hold** or **Reject** an item (the same actions as the desk, with the one-line reason), and **Open on the desk**. Replying to a form entry sends from press@ to the address the sender confirmed.
5. **Server:** the Auth API talks to the Zoho Mail API with an OAuth Self Client the owner makes once in Zoho's API console (scopes ZohoMail.accounts.READ, ZohoMail.folders.READ, ZohoMail.messages.READ, ZohoMail.messages.CREATE; CREATE is used only by the reply route in point 3). The client id, client secret, refresh token and account id go into Secrets Manager as `danzstak/zoho/mail-api`, typed in CloudShell by the owner (never in a chat, an issue, the repo or a log); the deploy script grants `DanzStakZohoMailRead` on that one secret. Routes, all owner-only (group `danzstak-owner`, checked before anything else): `GET /ops/inbox?box=press|support&cursor=`, `GET /ops/inbox/<id>`, `GET /ops/inbox/<id>/attachment/<n>`, `POST /ops/inbox/<id>/reply`, `POST /ops/inbox/<id>/read`, `POST /ops/inbox/<id>/to-desk`. Mail is fetched live and never copied into DynamoDB, CloudWatch or analytics (the desk copy is the one exception, in the private bucket). The list is cached in memory for 60 seconds. When Zoho can't be reached, the tab says so in one translated line.
6. **Never:** a send through Zoho that is not a reply (point 3); a change to the Zoho MX or DNS; a Zoho admin scope (no user, alias or domain changes from DanzStak); the Zoho password anywhere.
7. Words in it/fr/es.
8. **Checks:** `test-ops-inbox.cjs` (signed out 401 and member 403 before any Zoho call; Press holds mail to press@ and confirmed form entries only, never an unconfirmed one; Check / Hold / Reject from the Inbox change the desk item; a reply whose In-Reply-To matches a campaign's messageId shows under that campaign and not under Support or Press; a reply with no header but a "Re: " campaign subject goes to that campaign; unsubscribe words in a campaign reply suppress the sender; the sanitiser strips script, iframe, form, on* handlers and 1×1 pixels; no mail text or address in logs; a Zoho error gives the translated line; the reply route refuses a second recipient, a Cc or Bcc, a recipient who is not the original sender, a reply to an outgoing message and the 31st reply in an hour, and makes no Zoho call when it refuses), `browser-checks/ops-inbox.cjs` at 320/360/390/430/1280 with centre taps (open, reply, Send to the Signal desk). Deploy route list and smoke check. Needs the Auth API deploy and the owner's one-time secret.

## Look

- On the UI kit, in Day and Night.
- Tabs **Watch · Members · Reports · Waitlist · Codes · Log**.
- Watch is a 2-column grid of stat tiles: number, ▲/▼ against the previous 7 days, sparkline. Above the grid, one health strip that is green, amber or red with the reason in one line.
- Every word in the owner's language through i18n (it/fr/es too, like every page).
- 44px targets, 320–430px and desktop.

## Alarms (F25's second half)

CloudWatch dashboard `DanzStak-Live` and SNS alarms to the owner's email and phone:

- 5xx above 1% for 5 minutes;
- a Lambda error spike;
- SES complaints;
- Twilio send failures;
- a sign-up surge;
- the waitlist opening (place 250 taken).

These are in the deploy (`aws-deploy-auth-api.ps1` / templates), and the page's health strip reads the same alarms.

## Build order, one PR each

**Owner, 1 Dec: "just the dashboard for now".** Build part 1 only. Parts 2–5 stay written here and wait until the owner asks for them.

1. **Gate and Watch:**
   - the owner group check (shared helper `requireOwner`), `GET /ops/summary`, the daily counters, `ops.html` Watch tab;
   - a Menu row "Admin" shown only to the owner (server answers which);
   - deploy list and smoke check (`/ops/summary` signed out → 401).
2. **Members and the admin log:** search, Pause/Resume, Sign out everywhere, the log.
3. **Reports and take-down:** the reports queue, Take down through Delete everywhere, the author's notice and one review.
4. **Waitlist and gift codes** (F24, including the first 40 codes for 23 Dec).
5. **Alarms and CloudWatch dashboard.**

## Checks

- `test-ops-gate.cjs`: every `/ops/*` route answers 401 signed out and 403 for a member outside the group, before reading any table.
- `test-ops-summary.cjs`: the summary from fixture counters; no field carries an email, phone, message text or private post; no Scan in the route's code.
- `test-admin-actions.cjs`: each action writes one log line, needs a reason, and asks for re-auth when stale. A paused member can't post, message or sell, but can read and export their data.
- `browser-checks/ops-page.cjs`: 320/360/390/430/1280, Day and Night, centre taps on every tab; a non-owner opening `ops.html` sees the not-found screen.

## Admin account (done 1 Dec 2026)

The group `danzstak-owner` exists in the live user pool (us-east-1) and the owner's own DanzStak account is its only member (added by the planning session at the owner's request, 1 Dec). Nothing for the owner to run. To add or remove someone later, the owner asks; it is never a button on the page.

The page will live at `https://danzstak.com/ops.html` once part 1 ships. The group shows up in a session only after a fresh sign-in, so the owner signs out and in once after part 1 is live.
