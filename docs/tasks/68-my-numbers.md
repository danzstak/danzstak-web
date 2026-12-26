# 68 · My Numbers: records sold and streams, for the artist

Queue row: MY-NUMBERS. Owner, 25 Dec 2026: "Can you make something similar to a soundscan or a monitoring system that monitors streaming and sales can you desisgn this and give it to code to biuld".
The design below is Claude's (the owner's main chat and this session), not the owner's words. Four PRs, in this order.

## Rules for every part

- Private to the artist by default. Showing a number on the EPK is a separate choice for each number (not built).
- Every number shows its source and date. An unknown count is "--", never 0. Sources are never added into one score, and there is no "album equivalent".
- Money from a distributor report is never sent, stored or shown (CLAUDE.md, Verified streams).
- Kept in the member's own tours partition, so Delete my account and Download my data cover it.
- No scraping, no signing in to a member's distributor account, no paid data. Buying data and applying to Luminate are the owner's decisions.

## Part 1: records sold (built 25 Dec 2026)

- `numbers.html`, `assets/my-numbers.js/.css`; server `infrastructure/auth-api/my-numbers.mjs`, `GET`/`POST /me/numbers` (served by the proxy routes when the API is at its route limit).
- **Release:** title, artist, year, label, catalogue number, ISRCs, and one optional UPC per format (vinyl and CD have different barcodes). Format sits on the listing and on the sale, not on the release, so one record on vinyl and tape is one release.
- **Bazaar:** units of the seller's own live orders, on the day they were paid (UTC). Test orders never count. A full refund or a lost dispute takes the units out; an open dispute still counts; a partial refund changes nothing. Orders are read without the buyer, the address or the amounts.
- **Matching:** a listing counts only once the member matched it to a release. DanzStak suggests from the title; the member says yes. "Not a record" sets a T-shirt aside. Sales of listings not matched yet are shown beside the listing, not in the total.
- **At shows:** units by release and format, date, venue. Offers the last 90 days' gigs from the calendar; one report a gig; editing replaces the old count. Always labelled "Reported by the artist".
- 7, 30 and 90 days, change against the days before, by release, by format, by day.

## Part 2: streams from uploaded reports (built 25 Dec 2026; A2 of the owner's list, spec 67)

- **The artist downloads the report with the site's own button and adds the file on My Numbers** (Streams → Add a report; phones too). Spotify, DistroKid, TuneCore and CD Baby all bar automated access (terms read 25 Dec 2026, table in spec 67), so nothing reads their pages.
- `assets/stream-report.js` reads CSV, TSV, Excel or a zip holding one of them, on the device. `assets/my-streams.js` is the page part. Server: `my-streams.mjs`, `GET /me/numbers?view=streams` and the `streams-add` / `streams-delete` ops. No new route.
- **Money** is found by the column's name and dropped on the device; such a column can't be chosen by hand either. The server keeps only the fields it names, so an amount can't slip in.
- **Checked before saving:** source, time, streams, downloads, songs, lines left out and why, money columns by name. An unknown layout opens the column list; "10/11/2026" asks which is the month when the column can't tell.
- **Never twice:** a line is its source, store, ISRC or UPC (else title and artist), country, period and the day it was reported. The same one again replaces. A later report's late lines for an old month are new lines and add.
- **Months are months.** Spotify's Audience download is kept by day and shown under its month with the number of days in it. Spotify's Songs list has no dates: the artist says which days it covers, and it is shown as that stretch.
- **Sources are never added together**, and streams never join records sold. Label: "From the artist's DistroKid report, added 25 Dec 2026".
- By release: a song counts under a release with its ISRC or UPC; the artist matches the rest.
- **Spotify's numbers stay private and never go to an AI model** (its User Guidelines bar feeding Spotify Content to one). When Sigmund answers about an artist's own numbers (A3), Spotify's stay out.
- Rows are in the member's own `streams#<member>` partition: erased with the account, in Download my data line by line.
- **Not tried: a real export from any of the four sites.** The layouts come from their column names as published; the owner can help with one report from each, money columns removed.

## Part 3: YouTube views, the sales notice, Sigmund (built 25 Dec 2026; A3 of the owner's list, spec 67)

- **YouTube's rules** ([Developer Policies](https://developers.google.com/youtube/terms/developer-policies), read 25 Dec 2026): public statistics may not be stored over 30 days without the channel owner's authorisation (III.E.4.b); API data may not be used "to create new or derived data or metrics" (III.E.4.h). Its guide shows some simple sums as acceptable, but says that without YouTube's own approval for analytics apps: "don't create derived metrics". **So there is no "views jumped" notice, no history and no totals.** That changes only if YouTube approves DanzStak through its compliance audit.
- **What is built:** the member says which videos are theirs (offered from their EPKs, or by link; 50 at most). `my-watch.mjs` asks `videos.list` when the page opens and shows the title, channel and count with the time. Only the video ids are kept. One call reads up to 50 videos and costs 1 of the 10,000 units a day.
- **The sales notice** is about DanzStak's own live Bazaar orders: at least 5 in the last 7 full days and twice the usual week of the 4 before (Claude's numbers, not the owner's). One a day at most, the same record not again within 7 days, a switch on My Numbers. A sale puts the seller on a short list; the hourly schedule looks once a day from 17:00 UTC (9 a.m. in San Francisco).
- **Sigmund** gives the signed-in member their own Bazaar and show sales and stream totals from reports. Whose they are comes from the sign-in. Spotify's and YouTube's numbers are never sent to the AI.
- **The key (owner, once):** Google Cloud, a new project "DanzStak YouTube", enable **YouTube Data API v3**, Credentials, Create API key, restrict it to that one API. Then in CloudShell: `read -rs K && aws secretsmanager create-secret --region us-west-1 --name danzstak/youtube/data-key --secret-string "{\"apiKey\":\"$K\"}" --query Name; unset K`. Never in the repo or a chat. Until then the YouTube part stays hidden.
- Not built: a push notice with its own words (the phone's general line shows until the next call-signaling deploy).

## Part 4: DanzStak Chart - Weekly (built 25 Dec 2026; A4 of the owner's list, spec 67)

- In The Signal, below the news (`assets/signal-chart.js`; `signal-chart.mjs`, `GET /signal/chart`). Hidden until there is a chart. en, it, fr, es, de, pt.
- **Opt-in per release, off by default:** a release's page on My Numbers has the switch and says what becomes public: title, artist name, units sold that week on the Bazaar and at shows.
- **Rank: Bazaar units only.** Live paid orders of listings matched to the release, on the day they were paid; refunds and lost disputes out. At most 4 units for each buyer, release and week, across formats; the seller's own purchases never count. The buyer is read only to count this and never leaves the server's sum. The same number is the same rank.
- Sales the artist reported from shows that week stand beside it, labelled, and move nothing. Nobody reported: nothing is shown.
- **Week:** Friday to Thursday, UTC days. The hourly schedule publishes it once, on Friday from 17:00 UTC (9 a.m. in San Francisco; 10 a.m. in summer). A run out of time writes nothing and starts again the next hour.
- **No chart until 10 releases from 5 artists qualify,** each with at least one Bazaar unit. That means 5 different artist names **and** 5 different accounts (owner, 25 Dec 2026: "yes"), so one account can't fill it with made-up names. 40 places at most, 10 shown first.
- **A published week stays as it was** (a later refund doesn't change it), except: a release taken off, deleted, or whose account is deleted is blanked in every week ("Taken off the chart"; the place stays), and one from a paused account is hidden.
- Never called SoundScan, Billboard or official; the page says it isn't official industry data.
- Not built: charts by genre (a release has no genre yet). Not caught: one person buying from several accounts; the owner can pause such an account.
