# 54. The music knowledge base

Owner, 9 Dec 2026: "the dbase is the knowledge of the business", "finders need to save all they find", "i want danzstak to have the fattest dbase of music knowledge on the planet".

**Goal:** DanzStak's directory becomes the biggest, freshest map of the music world: every artist, label, release, club, promoter, festival, record store, radio station and news outlet, linked together. It is DanzStak's main business asset: it makes the AI EPK, the Booking Agent, Sigmund and The Signal better than anyone else's, and it grows by itself.

## Three sources, in this order of value

1. **What only DanzStak knows (the moat).** Facts that come from members using DanzStak, which no other database has: which clubs reply, how fast, what they pay, pay-to-play, tech specs and backline, door times, which outlets ran which story, which shops stock which records, which radio stations play which genres. Saved as counts and facts on the place, never a member's private message. Already partly stored (club replies, opens, bookings, medianReplyHours, payToPlay); every new feature adds its facts.
2. **Everything the finders find** (spec 49 Part 6): every search saves every result with its kind, deduplicated, refreshed on each sighting.
3. **Open data imports** (only sources whose licence allows a commercial database; each checked and recorded in the knowledge base before import):
   - **MusicBrainz** (core data CC0): artists, aliases, groups and members, labels, releases, recordings, links to each artist's own sites.
   - **Discogs monthly data dumps** (CC0): releases, labels, credits, formats, pressing info.
   - **Wikidata** (CC0): venues, festivals, labels, radio stations, record shops with websites and coordinates.
   - **Radio Browser** (community internet-radio directory, public API): radio stations and streams. Licence checked before import.
   - **OpenStreetMap** (ODbL): already used for clubs at search time. A bulk import makes DanzStak's venue database a derivative that must be shared under ODbL if published, so keep OSM to search-time use unless the owner decides otherwise.
   - Not imported: anything behind a login, any paid or private list (the Indie Bible stays a private reading list, spec 53 Part 1c), anything a site's terms or robots.txt forbid.

## Checked and verified real (owner 9 Dec: "all checked and verified real")
- Every row carries a state: **verified** (its own website or official page was opened by Sigmund in the last 30 days and shows the place or act active, or a member did business with it: a booking reply, a sale, a joined outlet), **imported** (from an open-data source, not yet checked), **closed?** (site gone, closed notice, no activity a year), **removed** (cleaned at 60 days).
- Imported rows are checked by Sigmund in the background (a daily budget, oldest first) and only count as **verified** after that check. Nothing invented, nothing guessed: no row is created from a model's answer without a real page behind it.
- Each verified row keeps the page it was checked on and the date. Members, Booking, Sigmund and The Signal see and use verified rows first; imported rows are marked "not yet checked".
- The ops page shows every count as **verified / total**, so the real number is the headline.
- Check: a fixture row with a dead site turns closed?, a live one verified; an imported row never counts as verified before its check.

## Pay-to-play kept separate (owner 9 Dec: "keep separate the pay to play")
- A club with any pay-to-play report (a member reported it asked the act to sell tickets or pay a fee: the existing `payToPlay.tickets` / `payToPlay.fee` counts) is a **pay-to-play** place, kept apart from clubs that pay acts.
- **Ops page:** its own tile "Pay-to-play", never counted in Clubs; the Clubs tile counts only clubs with no pay-to-play report.
- **Booking and the club finder:** pay-to-play places never mix with the other results: they sit in their own section at the end, "Pay-to-play (reported by members)", folded closed, each with what was reported (sell tickets, pay a fee) and how many members said so. They are never in a tour plan's picks or a "Plan my run" route unless the artist adds one. **The artist may add them (owner 9 Dec: "or let users know if they want to add from that list"):** the section's heading says how many pay-to-play places are near, one tap opens it, and each card has "Add to my list" with one line above it: "Members reported this place asks acts to sell tickets or pay to play." Added ones keep a small Pay-to-play tag in the booking list and the tour plan.
- **Sigmund:** never suggests a pay-to-play place as a gig; if asked about one, says it's reported as pay-to-play.
- **The CSV and lists:** a separate list and download.
- A place leaves the list only when the owner clears it (a wrong report), with a line in the admin log.
- Check: one report moves a club from Clubs to Pay-to-play on the ops page and to the folded section in search; a tour plan never picks it.

## Shape
- One directory, one row per thing, with `kind` (artist, label, release, club, promoter, festival, record_shop, radio, outlet, lodging), name, place, own website, ids in each open source (MusicBrainz id, Discogs id, Wikidata id), `firstSeenAt`, `lastSeenAt`, `source`, and links between rows (artist → label, release → artist, club → town, outlet → genres).
- Refreshed: imports re-run monthly (the dumps' own schedule); places re-checked every 30 days (Sigmund); closed places marked, cleaned at 60 days.
- Every count on the ops page "Our assets" (spec 49 Part 6), plus artists, labels, releases and festivals tiles.

## What it powers
- **AI EPK:** the act's full discography, members, labels and credits from MusicBrainz and Discogs before any web search (faster, cheaper, complete).
- **Booking:** every club and promoter with DanzStak's own reply and pay facts.
- **Sigmund:** answers from DanzStak's own data first, with cards.
- **The Signal:** outlets by genre and region.
- **SEO:** public pages for venues, labels and stations (later, owner decides), each a door into DanzStak.

## Build order (one PR each, after OPS-ASSETS and SIGNAL-INVITE)
1. Directory shape: kinds, open-source ids, links; migrate clubs and promoters.
2. MusicBrainz import (artists, labels, releases; monthly).
3. Discogs dump import (credits, formats; monthly).
4. Wikidata import (venues, festivals, record shops, radio).
5. Radio Browser import (after its licence check).
6. The AI EPK and Sigmund read the directory first.

## Checks
- Each import is idempotent (a second run changes nothing), keeps the source id and licence on every row, and never overwrites a fact a member or the place's own site gave.
- Import jobs run in the background with a daily budget; ops page shows rows added per source.
- No member's private data in the directory, ever.
