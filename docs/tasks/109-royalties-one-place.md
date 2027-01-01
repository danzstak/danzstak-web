# 109 · Royalties in one place, phone first

**Status:** step 1 built (owner: "Build step 1"): Who owes you on the Royalties home, Split equally, 10 or 20 songs a page, and a statement taken as a list of tracks. Steps 2 to 6 wait for the owner. The screens are in `docs/tasks/109-royalties-screens.html`, with sample data. Step 2 built (owner: "Start step 2"): loose title matching, with near-matches asked as Same song or Different songs, and one writer printed two ways (with and without a middle name) taken as one writer.

## 1. What the owner said in the DanzStak Builder chat, 31 Dec 2026

- He sent two of his own statements, a publishing statement and a BMI writer statement, as samples: "this is to show how it looks and works sigmund can fill out the forms and such on tunecore and bmi".
- "the figures are kept in the royalty platforms"
- "we dont need to store what the user already has stored on bmi and tuncore"
- "danzstak is not gonna store the users royalties or statements"
- "sigmund must learn this the the ext can do its job"
- "sigmund needs to find all royalties due to that artist"
- "the royalty forms get filled out when users have thier own publishing"
- "yes who owes and how to get that money": Home leads with who owes and how to get it.
- "that is the whole thing bout the royalty page is who owes and how much"; told that nobody publishes how much until a song is claimed: "ok then how to get that money".
- "no users should not have to upload thier statments just to add the songs to go look for"; "thier statements is a batch upload of tracks really"; "so that sigmund can find out who owes".
- "give the option to put 10/20/ on a page"
- "yes": put the BMI song cards (spec 99) into this plan, and start from the teacher chat's notes.

His full written order is in the teacher chat and **was not seen here**. That chat's notes, not his words: bring five places into one, phone first; one song list and one writer list; right to collect for each writer; "share splits equally"; "Not mine" on suggestions; one table everywhere; a real sample statement before the importer is written. Where his order says something else, his order wins.

Everything else below is Claude's design.

## 2. What DanzStak keeps, and what it never keeps

| Kept, in the member's own rows | Never kept |
|---|---|
| The song list (title, ISRC, ISWC, act, duration, language) | Money: earnings, payments, balances |
| Writers, roles, shares, IPI, right to collect | Statements, whole or in part |
| Set lists | Logins, tax, bank or ID details |
| "Done at BMI", "Not mine" and other ticks | Anything the society already holds for the artist |

A statement the member opens is **read on their phone and dropped**. What's left is only which song showed up where, for example "Data Revolution: paid by BMI for Germany". Not the amount, not the plays, not the file. This is how spec 68 (My Numbers) already treats money columns.

## 3. Five places become one

Today the same songs live in Track lists (`setlists.html`), Royalties (`royalties.html`), the Royalty check, My Numbers and the services picker (spec 98 step 1). They become one section, **Royalties**, with three screens:

1. **Home.** Leads with **Who owes you**: each place that may be holding money, which songs, and **how to get it** (join, register or claim, with the details ready to copy). Never an amount. Under it, one table: song, then one dot for each place that should pay for it.
2. **Add songs.** Paste a list, pick a file (BMI catalog export, a distributor CSV, Excel), or open a statement to check. Each way ends in the same table, with "Not mine" on any line Sigmund isn't sure is yours.
3. **Song.** Writers and shares ("Split equally" fills them in), right to collect for each writer, where the song is paid and where it isn't yet, and the cards to copy into BMI.

Track lists stay where they are for live shows. They read the same song list.

## 3a. Own publishing or a publisher

The owner: "the royalty forms get filled out when users have thier own publishing".

So the first question in Royalties is **"Who looks after your publishing?"**

- **I do (my own publishing).** Sigmund gets the registration forms ready for each place: BMI cards, The MLC, SoundExchange and the others in spec 69. The artist submits each one.
- **A publisher or publishing administrator does.** Sigmund doesn't get those registration forms ready, because the publisher files them and a second filing could clash. The places the publisher covers show as covered by the publisher. Sigmund still points out gaps the publisher doesn't cover, for example SoundExchange for the recording side, and songs the publisher doesn't have yet.

The answer is kept on the sheet and can be changed any time. To decide when building: which places each kind of publishing deal covers, read from the publisher's own pages, not guessed.

## 4. Sigmund finds what's due

The owner: "sigmund needs to find all royalties due to that artist". How, within each site's terms:

1. **What the artist already has.** Their BMI catalog export, their MLC export and their statements, opened on the phone. A song paid by one place but missing from another is a gap.
2. **The places that fit this artist.** The 194 services from spec 98 step 1, by country and kind. Sigmund says which ones the artist isn't in yet, and why each fits.
3. **Public look-ups only where the terms allow.** The MLC's public search is spec 98 step 6 and needs the owner's yes. BMI, TuneCore, DistroKid, CD Baby and Spotify bar automated tools, so DanzStak never reads or fills their pages.
4. **The log.** Each gap is a line: song, place, what's missing, the next step. Spec 98 step 2.

Sigmund never says how much money is due. He doesn't know, and DanzStak doesn't keep it.

## 5. BMI and TuneCore: copy, not fill

The terms, read 22 and 25 Dec 2026 (spec 67):

- BMI bars "robots, scrapers, framing mechanisms or similar devices".
- TuneCore: "you will not use any robot, spider, scraper, or other automated means to access the Distributor Sites for any purpose without our express prior written permission".

So the extension does not type into either site. Instead, as in spec 99, each song gets a card in the same order as BMI's five steps, with a copy button on every box. The artist pastes, then submits at BMI. Real filling needs each company's written yes. Only the owner can ask them for it.

What Sigmund needs to learn: the order of BMI's screens and what each box means. Teaching him is the teacher chat's job. The builder makes the cards and the extension's copy list.

## 6. What the two samples showed

Read on 31 Dec 2026, used only for this plan, not saved and not in this repo.

- **Publishing statement:** one row per song, service, country and month. Song code, ISRC (most rows), ISWC (few rows), performing artist, source society, income type, share. Two date formats in two columns (month/day/year and day/month/two-digit year). The currency column is empty.
- **BMI writer statement:** song, BMI song number, service, country, play period as year and quarter. US rows have plays and share. Foreign rows have neither. Titles in capitals, without apostrophes, cut at 30 characters.
- **The hard part is matching titles** across the two. Matching is loose, and anything unsure is shown to the artist with "Not mine" rather than guessed. The Royalty check has the same fault today (spec 98, "known fault").

## 7. Order of work

Each step is one PR. Steps marked "server" need an Auth API deploy, and every deploy waits for the owner's Approve.

| Step | What the artist gets | Server |
|---|---|---|
| 1. One section | Home, Add songs and Song as one Royalties section, on the current song list | No |
| 2. Loose title matching | One song from BMI's capitals and the distributor's spelling | No |
| 3. Writers | Right to collect, Split equally, Not mine | Yes, new fields on the sheet |
| 4. Open a statement | Read on the phone, gaps found, nothing kept | No |
| 5. BMI cards | Spec 99, copy buttons in step order, "Done at BMI" | Yes, the tick |
| 6. The log and Sigmund | Spec 98 steps 2 and 7: the list of gaps, his nudges | Yes |

## 8. Waiting for the owner

1. A yes to this plan and the screens, or changes.
2. His full order pasted here, if anything in it isn't covered.
3. Screenshots of BMI's Work Content choices, steps 2 to 5 of Register New Works, and adding a performance in BMI Live.
4. "Paste a Spotify playlist link": DanzStak doesn't read Spotify's pages under its terms. Only Spotify's official API would do it. Until then, paste or file.
