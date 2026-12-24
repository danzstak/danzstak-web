# 65 · Set lists for royalties: one portal for DJs and bands

Queue rows: SETLIST-UPLOAD, DJ-PLAYED-ROYALTIES, SETLIST-REMINDER, SIGMUND-EXTENSION.
Status: the first society, **BumaStemra (Netherlands), was built on 22 Dec 2026** at the owner's order; see "Built" below. The rest is PLAN.
Schema: `docs/tasks/65-setlist-royalties.sql` (run and tested on PostgreSQL on 22 Dec 2026; needs version 15 or later).

A DJ or band uploads the track list from a gig once. DanzStak matches each song to its writers and prepares it for
every royalty society that accepts it. The societies pay the writers. DanzStak never handles royalties.

## Built: track lists and BumaStemra (22 Dec 2026)

- Page `setlists.html` (Menu → Track lists, and under the gig calendar in Music HQ); server `infrastructure/auth-api/set-lists.mjs`, `GET`/`POST /set-lists`. Lists live in the member's own tours partition (DynamoDB), so the PostgreSQL schema beside this file is **not** used and no second database is paid for. Delete my account erases them; Download my data includes them.
- Statuses: Draft → Ready → Exported → Submitted. Submitted needs the member's own yes to a second question. Any change goes back to Draft.
- Reminder: a bell notice at noon at the venue the day after a Confirmed or Played show, once more on day 3, never when a list exists, the gig was marked "Not needed" or reminders are off. An address whose time zone isn't known gets 20:00 UTC. It is a bell notice, not a SYNC message.
- Society facts (`assets/set-list-core.js`), read 22 Dec 2026: members and non-members, manual or Excel, portal section "Live" (https://bumastemra.nl/set-en-speellijsten/). The deadline is shown only inside the member's account, under Kalender (https://bumastemra.nl/faq/waar-vind-ik-de-deadline-informatie/), so DanzStak shows no date. Suggested for shows in the Netherlands only: no official page was found that says whether shows abroad may be filed there.
- **The Excel has BumaStemra's own tables (owner 22 Dec: "The tables on the Excel should be the table on the bmi submission page").** For a Dutch show the download has the tabs, cells and headings of the sheet BumaStemra publishes on its Tools & Tips page (`excelSource` in `assets/set-list-core.js`): the show on Speellijst Nederland row 18, the works on Repertoire A from row 6 (Titel, Rechthebbenden). No logo. The member's name, address, contact and member number stay empty for them. The sheet has no artist column, so the page says a track without writers shows only its title. **Not confirmed:** that MijnBumaStemra's import takes this file (its import screen is behind sign-in); the page says to copy from it if it doesn't. Other countries still get DanzStak's own layout. 
- **BMI, United States (owner 22 Dec: "Bmi USA would be great").** Facts read on BMI's own pages 22 Dec 2026 (bmi.com/special/bmi_live, bmi.com/faq/category/bmi_live): only the performing songwriter submits; US shows only; day and time, venue and set list; covers go in; direct deposit needed; no file upload mentioned; the last submission day per quarter is in `SOCIETIES.bmi.deadline` (add new quarters from BMI's table). DJ sets aren't mentioned, so the page tells DJs to ask BMI. The form asks for start time and venue address on US shows (new list field `time`). The Excel is to copy from: its works table has the headings of BMI's published performance form (Composition, Composer/Author, BMI Work #). Not seen: the screens inside BMI Live. ASCAP and SESAC are not built.
- **Off until the terms are read:** filling the portal's form. `extensions/sigmund/` shows the list to copy from; `adapters.js` has BumaStemra switched off and the manifest asks for no access to its site. Not listed in any store.
- Checks: `test-set-lists.cjs`, `browser-checks/set-lists.cjs` (CI), `browser-checks/sigmund-extension.cjs` (by hand; needs Playwright's own Chromium).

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

## Built: My songs (22 Dec 2026)

Owner 22 Dec, with BMI Live's Add Setlist screen: "when you add a set list to bmi live this is how it looks your tracks come up", "These are tracks I have registered with bmi", "I have 70+tracks in there".

- BMI Live's Add Setlist page: a required setlist name; a **Catalog** tab listing the songwriter's registered titles with a tick box each, a search and "Show recently performed titles first"; a **Covers** tab; Cancel and Review. Titles are in capitals without marks (DON T).
- Track lists → **My songs**: saved once, by choosing BMI's catalog CSV (Works Catalog → Reports → Export All to CSV; headings TitleNumber, Title, WtrPubIndicator, Participant…) or by pasting titles. The file is read on the member's device. Kept: title, work number, writers. Never kept: shares, publishers, IPI numbers.
- In a list, My songs opens a picker: most played first, search, tap, add. The act's name goes in as the artist.
- For a US show with songs saved, the page gives BMI's order: setlist name to copy; Catalog titles to tick, A to Z; the act's own tracks that aren't in My songs; Covers. The Excel gets the work numbers.
- "Baby Don't Stop" and "BABY DON T STOP" match (`songKey`: marks, accents, spaces and case ignored). A remix is another title.
- One row per member (`SETLISTSONGS`), 2,000 songs at most; in Download my data, and erased with the account.
- Form filling (owner 22 Dec: "Need to have a browser extension to make sure all this stuff gets filled out", "I have like 20 or more tracks to add"): BMI's Online Services terms bar "robots, scrapers, framing mechanisms or similar devices", with no exception named. The extension's BMI filling stays off until BMI agrees in writing. BMI's royalty manual says a registration from a publisher is enough for the writer too, so a member with a publishing administrator may not need to register each song with BMI.
- Not seen yet: the Covers tab's own fields.
- BMI's own FAQ, from the owner's screens of 22 Dec: only band members who are BMI members are paid through BMI Live; shows can be entered for the two quarters before the current one; the rate changes every quarter. Not eligible: livestreams, weddings and birthday parties, religious services, teaching at schools, most cruise ships, state and county fairs, private house concerts, street shows without a permit, live classical, public domain, live radio and TV, the big theme parks. The page says the ones a club act could meet.
- Owner 22 Dec: "artsit might be only able to select their own tracks but thats ok", most acts here play their own music. Catalog comes first; Covers stays for the rest.

## Built: upload and the new look (22 Dec 2026)

Owner 22 Dec: "that looks hokie", "it should upload a exel file", "or txt from recordbox", "m3u8 too", then the list of DJ formats; "Dj who book on danzstak will have the club and date and then DJ or band uploads the file and submits the info to bmi".

- `assets/set-list-import.js` reads XLSX, CSV, TXT, M3U, M3U8, NML, XML, JSON, HTML and PLS on the device: title (with its mix), artist, writers, label, BPM, key, length and time played when the file has them. Folder names are never kept; audio is refused. A library with several playlists asks which one was played. Traktor tracks that were only cued are left out. Tested on made-up files in each format, not yet on real exports.
- The page: upload first, a show as a ticket, one line a track that opens to be fixed.
- BMI Live, from the owner's own screens: **Add Performance** (Details, Setlist, Summary) asks for band, event name, event type, start and end time, promoter, a size range, admission charge, then state, city and venue. DanzStak lists what it knows, each to copy. BMI's payment schedule is in `rounds`: shows between two dates, entered by a day, paid in a month.
- In the owner's BMI account "Register New Works" and "Update Works" are greyed out; his publisher there is TuneCore. The likely reason, not confirmed: the publisher registers for him.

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

- Owner 22 Dec 2026: "If Sigmund could submit tracks to the aggregators like tunecore and submit [the tracks] for royalties would be perfect". Not built. It needs each company's own agreement or API (no form filling against its terms, no member passwords). First step: one song sheet (title, writers, shares, ISRC, work number) that every form can be filled from.

- Track claims by producers, and optional direct tips ("Setlist Share"). A pledge is not money held: producers get 30 days to claim, then the DJ pays once, only for those who are ready. Still open with the owner.
- "Send" for each society that signs an agreement, and a US pilot with BMI or ASCAP.

## Open for the owner

1. First country: Claude suggests the Netherlands.
2. Who can give real track lists, and from which DJ software?
3. Do writers see the DJ's name by default? This plan hides it unless the DJ agrees.
4. Keep direct tips for later, or drop them?
