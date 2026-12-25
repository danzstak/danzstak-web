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

## Part 3: daily watching and alerts (TODO)

- YouTube views of videos the member confirmed, through YouTube's official API, once a day, in its own labelled panel, never in a total or the chart. Read YouTube's developer policies on storing statistics first; if history isn't allowed, show the current count only. Needs an API key from the owner (Secrets Manager, never the repo).
- One bell notice at most a day when a release's weekly sales or a video clearly jumps against its own average, with a minimum count and an off switch.
- Sigmund may read the signed-in member's own numbers only. Buyers' places only as totals, hidden under 5 orders.

## Part 4: The DanzStak Chart (TODO)

- Weekly in The Signal, Friday to Thursday, units only, overall and by broad genre. Opt-in per release, off by default.
- Ranked on Bazaar units; units reported by artists are shown beside them and don't move the rank. (An earlier note to the owner said both would rank; this is the safer design, since anyone can type a number.)
- At most 4 units per buyer, release and week; never the seller's own account; refunds out. No chart until 10 releases from 5 artists qualify. Published weeks are fixed; corrections are shown.
- Never called SoundScan, Billboard or official industry data.
