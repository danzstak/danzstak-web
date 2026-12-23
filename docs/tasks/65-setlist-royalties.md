# 65 · Set lists for royalties: one portal for DJs and bands

Queue rows: SETLIST-UPLOAD, DJ-PLAYED-ROYALTIES, SETLIST-REMINDER, SIGMUND-EXTENSION.
Status: PLAN. Build only after the 24 December work, and in the order below.
Schema: `docs/tasks/65-setlist-royalties.sql` (run and tested on PostgreSQL on 22 Dec 2026; needs version 15 or later).

A DJ or band uploads the track list from a gig once. DanzStak matches each song to its writers and prepares it for
every royalty society that accepts it. The societies pay the writers. DanzStak never handles royalties.

## What the owner said (22 Dec 2026)

- "Looking for a way for DJs to upload their set list from clubs that they've played to the royalty platforms so the people that wrote those songs can get their royalties"
- "Not upload the audio but a track list"
- "Danzstal could become a portal to the societies where DJs can upload their tracklist to danzstak and it gets published to these societies", "Or any band for that matter"
- The day after a gig, Sigmund should "remind the band or whoever played that night before to upload their track list so it can get submitted for royalties"
- Filing price: "Free"
- "This would be good for a ext of Sigmund for a browser to fill out the meta data if needed"; then, asked about Chrome's one-time fee, "Make it so a list it" (read as yes to listing it on Chrome)

- "users should be able to upload their track list and sigmund reads it and places the data in the society's performing royalties pages"

Everything else here is Claude's design, not the owner's words.

## The flow the owner wants

1. The member uploads the track list in any form: DJ history file, spreadsheet, PDF, Word, a photo or typed lines.
2. Sigmund reads it into rows and matches the songs. The member fixes doubts and confirms.
3. The member opens the society's page from DanzStak and signs in there.
4. Sigmund places the venue, date and songs on that page. The member checks it and submits.

A website cannot type into another website, so number 4 needs the browser extension (Step 3), or a society's agreement.
Until then, and on phones, the member gets the ready file or a sheet to copy from.

## Rules

1. Track lists only. No audio upload and no audio fingerprinting.
2. Unknown stays unknown. Never guess a title, a work or a writer. Unconfirmed writers show as "please check".
3. Say "ready to file", never "sent", "filed by us" or "paid", and never show amounts owed. "Send" appears only for a society with a signed agreement.
4. Never ask for, store or fill a society password.
5. Nothing is prepared for a society the member did not tick. The server checks this too.
6. Private by default. A writer sees their own track, the city and the date, and the DJ's name only if the DJ allowed it.
7. Free for DJs, bands and venues.
8. Every society rule is a row with its source link and check date. No route goes live unchecked.
9. Every word in the member's language (it, fr, es at least).

## Where a list can go (checked 22 Dec 2026)

| Society | Who files | Club nights | Prepare | Source |
| --- | --- | --- | --- | --- |
| BumaStemra (NL) | Anyone, non-members too | Accepted | Excel for its import | https://bumastemra.nl/en/setlists-and-playlists/ |
| PRS (UK) | DJs or licensees | Yes; one-year limit for small venues | Sheet to type in | https://prsformusic.com/royalties/dj-royalties |
| SACEM (FR) | DJ or organiser | Nothing to declare; unmonitored festivals need a list within two months | Festival list | https://www.sacem.lu/download/426/information-electro.pdf |
| GEMA (DE) | Organiser, within 6 weeks | Usually paid from monitoring | Organiser's list for concerts and festivals | https://www.gema.de/en/help/users/use-music/setlist |
| BMI (US) | Performing songwriter only | Own songs, generally within 9 months | Own-songs sheet | https://www.bmi.com/faq/category/bmi_live |
| ASCAP (US) | Members, OnStage | Own registered songs; a DJ playing a recording is unconfirmed | Own-songs sheet | https://help.songtrust.com/knowledge/how-do-i-submit-a-setlist-through-ascap |
| SESAC (US) | Its songwriters | Own songs | Own-songs sheet | https://www.hypebot.com/how-to-report-setlists-to-pros-after-performing-live/ |

Still to confirm: whether non-member DJs can use the PRS portal, the date of the SACEM leaflet, ASCAP and DJ sets, and
what GMR, PPL and SENA accept. No US route was found that takes a DJ's list of other people's tracks, with or without the
venue's confirmation. No society was found with an open way for other software to file directly.

Also to confirm:

- Does Muzooka's Buma reporter for DJs still run? If it stopped, why? (The owner asks BumaStemra.)
- Does BMI accept DJ lists through Muzooka?
- Songview: is there an API, what do the terms allow, and may results be stored?

## Who already does this (checked 22 Dec 2026)

"Not re-read" means the owner's research gives the point, but the page could not be opened again when this was written.

**Muzooka**

- Set list reporting for artists and managers; its team contacts them before a society's deadline. Free, according to the owner's research; the page itself gives no price. https://muzooka.com/artist/live-performance-royalties
- BMI partner since February 2020, for BMI songwriters' concert set lists (not re-read). https://www.bmi.com/press/entry/584326
- Its BMI help page covers each quarter's top-grossing concerts and doesn't mention DJs or clubs. https://muzooka.com/support/not-with-bmi
- No longer takes lists for SOCAN. https://www.muzooka.com/performing-rights-organization/socan
- Launched a reporter with Buma where DJs could upload a history file (not re-read). The page had no date and now answers "Page not found", so whether it still runs is not known. https://muzooka.com/post/buma-muzooka
- Not found: any US route through Muzooka for a DJ's list of other people's tracks. Not found is not proof that there isn't one.

**KUVO powered by DJ Monitor**

- Recognises tracks automatically and reports to societies. It needs a device in the venue, or CDJ-3000 players set up for it. It does not record which DJ played. https://ekko.nl/wp-content/uploads/2024/04/Artist_DJ_Agent-KUVO-info-sheet.pdf
- Its makers say that asking DJs to report set lists by hand doesn't work. Step 0 and the five-minute gate in Step 1 test that.
- Track lists can cover rooms without it.

**How DanzStak differs:** clubs and small rooms; DJs playing other people's tracks; the venue confirms the night; the producer is told they were played.

Never write "first", "only" or "nobody does this" in the product, the site or a pitch.

## Songview, a possible lookup source

Shared song ownership data from ASCAP, BMI, SESAC and GMR (not re-read): https://www.ascap.com/press/2025/09/09-29-songview-expansion

- Before any code uses it, find out: is there an official API or data licence, do the terms allow automated lookups, and may results be stored?
- Until that is answered: no scraping and no automated queries. A link that opens a Songview search for the member is fine if the terms allow it.
- Where it would fit: after an ISRC or MusicBrainz match, to check the writers and their society. It never turns an uncertain match into a confirmed one.

## Step 0: one real filing by hand (before any build)

Collect 20 real track lists. Put one Dutch club night through BumaStemra's Excel import by hand.
**Gate:** BumaStemra accepts it and its Excel layout is confirmed.

## Step 1: SETLIST-UPLOAD and DJ-PLAYED-ROYALTIES

- Royalties page in Music HQ. The gig calendar fills in venue, address and date (`assets/gig-calendar.js`, `own-shows.mjs`, the venue directory by `venueKey`).
- Input: Serato CSV, Rekordbox history `.txt` and typed lists first; then photos, PDF, Word and spreadsheets, read by Sigmund with the SIGMUND-DOCS reader; then Traktor `.nml`. DJ files are parsed in the browser. A document or photo goes to the reader and is deleted once its rows are confirmed. A line Sigmund can't read is shown as "can't read", never filled in. Send track rows only, never file paths or the rest of the library. A Serato `.crate` is not a history.
- Bands: pick from a saved song list and mark each song **ours** or **cover**. Each writer ticks their own society.
- Cleaning: keep the raw line; prefer tag fields to the filename; strip extension, track number, tempo and key; mix, remix, edit, dub and VIP are the version; master, v2, final, promo and 320 are notes.
  `Artist - Track (Extended Mix) [Master v2].wav` gives Artist / Track / Extended Mix / note "Master v2".
- Lookup: our own confirmed matches, then an ISRC in the file, then MusicBrainz (about one request a second: queue and cache; confirm commercial terms). Do not depend on Spotify's API.
- Scores, to be tuned on 500 hand-matched lines: 0.92 and up and 0.08 clear of the next = matched; 0.70 to 0.92 = up to three suggestions; below = unknown. A different version caps at 0.80.
- "This is what I played" fixes the version (`content_hash`). Any edit clears it, and with it any confirmation or file made from it.
- Venue confirmation uses a private, expiring link like `booking-reply.html`. It says the event happened and the act played, not that every track is right.
- Exports: BumaStemra Excel and US own-songs sheets first, then the PRS sheet.
- Database: a separate PostgreSQL for this feature. Members, venues and bookings stay in DynamoDB, linked by member ID, `venueKey` and gig key. Export and "Delete everywhere" must cover it. The owner approves the new running cost before it is created.

**Gate:** 99% of automatic matches right on a hand-checked sample; 50 lists marked filed; a returning DJ done in under five minutes.

## Step 2: SETLIST-REMINDER

- A daily job finds shows dated yesterday that are Confirmed or Played, from The Stage and from members' own shows. Holds and offers are skipped.
- At noon in the venue's time zone, one SYNC message with a phone alert. Email only if alerts are off.
- Buttons: **Add track list** (filled in from the gig), **Same list as last time**, **We didn't play** (stops reminders).
- One more on day 3, then only 14 and 3 days before a deadline. Several nights in a row become one message. Off in one tap, per gig or for all.
- B2B: each DJ is asked; once one uploads, the others only confirm.
- The calendar has no time zone today: work it out from the venue's address.

Tests: two runs send one message; no message for Hold, Offer or a future date; "We didn't play" stops the rest; noon is right for a venue in another time zone and across a clock change.

## Step 3: SIGMUND-EXTENSION

- **Fill this in**, on a society's form: the member signs in, picks a confirmed list, and Sigmund fills venue, date and songs. Missing or unclear items are highlighted. The member presses submit; the extension never does.
- **Use these details**, on a release page the member has open: title, version, label and codes go to the unmatched track, with the page kept as the source.
- Runs only when tapped and only on listed sites. No browsing history, no passwords. If a form has changed, stop and offer the file.
- Check each society's terms before turning its form on.
- Listed on Chrome, Edge and Firefox as "Sigmund by DanzStak". Computers mainly: Chrome on Android has no extensions. No iPhone version.
- Description: "Fill in royalty set list forms from your DanzStak track lists. You check it, you submit it."
- Owner's part: open the store accounts, accept their terms, pay Chrome's one-time fee.

**Gate:** a 25-track list filed in under three minutes with no wrong work picked.

## Later

- Track claims by producers, and optional direct tips ("Setlist Share"). A pledge is not money held: producers get 30 days to claim, then the DJ pays once, only for those who are ready. Still open with the owner.
- "Send" for each society that signs an agreement, and a US pilot with BMI or ASCAP.

## Open for the owner

1. First country: Claude suggests the Netherlands.
2. Who can give real track lists, and from which DJ software?
3. Do writers see the DJ's name by default? This plan hides it unless the DJ agrees.
4. Keep direct tips for later, or drop them?
