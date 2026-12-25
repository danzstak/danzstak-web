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

## Part 2: streams from uploaded reports (TODO)

- CSV or XLSX from TuneCore, DistroKid and CD Baby, read on the member's device; only store, release, track, ISRC, country, period, streams and downloads are sent. Money columns are dropped on the device.
- Preview before saving: columns understood, period, row count, what was skipped. An unknown layout asks the member to match the columns.
- Row key: source, store, ISRC or UPC, country, period. The same key again replaces the old row and says so. A monthly total is shown as that month, never spread over days.
- Label: "from the artist's [distributor] report, [date]". Never "certified" or "verified sales".
- Build on real sample exports; if there are none, say in the PR that no real export was tried.

## Part 3: daily watching and alerts (TODO)

- YouTube views of videos the member confirmed, through YouTube's official API, once a day, in its own labelled panel, never in a total or the chart. Read YouTube's developer policies on storing statistics first; if history isn't allowed, show the current count only. Needs an API key from the owner (Secrets Manager, never the repo).
- One bell notice at most a day when a release's weekly sales or a video clearly jumps against its own average, with a minimum count and an off switch.
- Sigmund may read the signed-in member's own numbers only. Buyers' places only as totals, hidden under 5 orders.

## Part 4: The DanzStak Chart (TODO)

- Weekly in The Signal, Friday to Thursday, units only, overall and by broad genre. Opt-in per release, off by default.
- Ranked on Bazaar units; units reported by artists are shown beside them and don't move the rank. (An earlier note to the owner said both would rank; this is the safer design, since anyone can type a number.)
- At most 4 units per buyer, release and week; never the seller's own account; refunds out. No chart until 10 releases from 5 artists qualify. Published weeks are fixed; corrections are shown.
- Never called SoundScan, Billboard or official industry data.
