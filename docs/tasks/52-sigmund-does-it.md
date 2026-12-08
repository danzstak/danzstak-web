# 52. Sigmund does it for you

Owner, 8 Dec 2026: "users should have the option for sigmund to take over danzstak operations for the user", "sigmund should know every nut and bolt to danzstak". He chose the jobs on 8 Dec: **profile and EPK, booking, shop, housekeeping**. **Not** posting to Mix, **not** settings ("posts no but shop yes, setting no housekeeping yes").

## Rules (every job)

1. **Off until the member turns it on.** Settings → Sigmund → "Let Sigmund do jobs for me" is off at first. (The owner didn't answer this question; the default is the safe one and is easy to change.) Off, Sigmund only answers and links to the screen.
2. **He shows, the member taps Yes.** Before every change Sigmund shows exactly what he'll do (the fields before and after, the clubs, the items, the posts to tidy) with **Do it** and **Not now**. Nothing changes without that tap. One tap covers only what was shown.
3. **Never on his own:** spending money or credits (a paid AI build, a booking email, a contact unlock), sending anything to anyone (pitches, messages, newsletters): the member's tap on the card that shows exactly what goes and what it costs is what sends, deleting (he can suggest "hide" or "delete"; the member taps the screen's own Delete), changing settings, privacy, sign-in, phone or payment details, posting to Mix.
4. **Same doors as the member.** Every job calls the routes the screens already use, as the member, with the same server checks and limits. No new back door, no admin powers, never another member's things.
5. **Undo.** Each job he did shows in "What Sigmund did" (his panel) for 30 days, with Undo where the change can be undone (a field back to what it was, a listing back to draft).
6. **Every word in the member's language** (en/it/fr/es at least). 44px buttons, tapped at the centre.

## One run, from the EPK to the calendar

Owner 8 Dec: "from biulding the epk to the calendar". Sigmund can take the member through the whole chain in one conversation, each step handing to the next, with a Yes at each step:

1. **EPK:** builds it from the Facebook download, a PDF, links or a name and town (below). The member ticks "mine to use" and taps Publish.
2. **Booking:** plans the run or home gigs, finds clubs, writes the pitches. The member taps Send on the batch.
3. **Replies:** watches opens and replies, drafts answers and the 3-week follow-up. The member sends them.
4. **Confirmed:** when a club confirms, he puts the show on the Tour Manager's calendar (date, club, address, times, fee, contact), checks the route and drive times against the other dates, and flags clashes.
5. **Calendar:** each confirmed show goes into the member's DanzStak calendar and Events (only if they chose "Announce on DanzStak"), with "Add to my calendar" (.ics) for their phone. Holds and offers show as pencilled in until confirmed.
6. **Around the show:** offers the town plan (record shop in-store, radio) and reminders before load-in.

**Shows DanzStak didn't book** (owner 8 Dec: "users should be able to add show to the calendar that danzstak did not book"): the Tour Manager calendar takes any show, not only clubs from the booking list. **Add a show**: date, venue name, town and address, load-in/doors/set times, fee and currency, contact, ticket link, notes, and a state (Confirmed, Hold, Offer). Marked "Booked outside DanzStak"; it counts in the route check, drive times, clashes, money in and the .ics export exactly like a DanzStak-booked show, never sends anything to the venue, and never counts as a DanzStak booking in stats or Mix "booked" cards. Built by hand on the Tour Manager screen first (queue row OWN-SHOWS), then Sigmund can add one from "I've got a gig at X on the 12th" or a pasted confirmation email (Yes card first).

A run can stop at any step and pick up later; "What Sigmund did" shows where it is.

## The jobs

| Job | What he does | What stays with the member |
| --- | --- | --- |
| Profile | Fills or updates name line, bio, home town, links, story from what the member tells him or their links (the AI profile reader). | Photos (he suggests, the member picks); Save is his after Yes. |
| EPK | **Drives the whole build** (owner 8 Dec: "users should be able to let sigmund drive and build epks from facebook downloads and other sources. sigmund should do this work"): the member hands him a Facebook download (read on the phone, as today), an EPK PDF, their links, or just the act's name and town, and Sigmund does the rest: reads each source with the readers DanzStak already has (Facebook reader, PDF import, Find my music, Find covers, best press photo, the AI EPK search and write when the member owns one), fills every box, picks the photos and videos, sorts releases and shows, suggests the look, then shows the finished draft in one Yes card (what he filled and where each part came from). Photos and videos still need the member's "mine to use" tick. | Publish (the member taps Publish); a paid AI EPK build (he offers the Pay button, the member taps it). |
| Booking | **Drives the booking process** (owner 8 Dec: "sigmund should be able to drive the booking process"): from "I want gigs near home" or "a run from Seattle to Portland in March" he plans the route and date windows, finds clubs and promoters, checks each booking contact, adds them to the booking list, writes each pitch from the published EPK, and lays the whole batch out in one Yes card (each club, its date window, the pitch, and the credits it holds). After sending he keeps driving: watches opens and replies, drafts answers to replies in SYNC, offers the one allowed follow-up at 3 weeks, and hands confirmed dates to the Tour Manager. | **Send**: the member taps "Send these N pitches" on the card that lists them and the credits (one tap per batch shown, never more than shown); every reply and follow-up he drafts is sent by the member; buying credits. |
| Shop | Writes listings from a photo and a few words (title, description, price suggestion, shipping), saves them as drafts, fixes typos and missing fields on live listings. | Making a listing live, prices (he suggests), refunds and orders. |
| Housekeeping | Finds what needs tidying: empty or half-filled profile and EPK parts, broken links, old drafts, sold-out items still showing, duplicate photos, unanswered booking replies older than a week, past shows still listed as upcoming. Fixes what is a plain edit after Yes. | Deleting anything (he points to the screen's Delete). |

## Knowing every nut and bolt

Sigmund answers from Help today (about 95 answers × 4 languages). Add, so he knows the whole platform:
- the knowledge base (`docs/KNOWLEDGE-BASE.md`): every price, fee and rule, copied for the server by a script like `make-sigmund-help.cjs`;
- one short "how it works" note per screen (what it's for, each button, where it leads), kept next to the screen and checked by a test that every page in the Menu has one.

## Build order (one PR each)

1. Nuts and bolts (knowledge base + screen notes into his answers).
2. The switch, the Yes card, "What Sigmund did" with Undo, and the tool layer (each job is a named tool with a fixed list of the routes it may call).
3. EPK and profile jobs, EPK first: Sigmund drives the build from a Facebook download, a PDF, links or just a name and town.
4. Booking: he drives it end to end (route, clubs, contacts, pitches, follow-ups, replies, Tour Manager); the member taps Send on each batch.
5. Shop (draft listings, fix live ones).
6. Housekeeping.

## Checks

- With the switch off, no job runs (server refuses too).
- No job writes before Yes; a Yes for one change can't be replayed for another.
- Each tool calls only its listed routes; a test fails if a tool reaches a send, pay, delete, post, settings or sign-in route.
- Undo puts a field back exactly.
- Browser check at 320–430px in en and it: the Yes card, Do it / Not now, What Sigmund did, Undo, centre taps.
