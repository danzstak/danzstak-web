# 53. The Signal: DanzStak's news outlet and wire

Owner, 9 Dec 2026: "find everywhere danzstak member can send news updates", "blogs and such… 1000s where danzstak members can send their artist updates", "we want arts & entertainment outlets", "so danzstak can distribute newsletters to blogs and such for members", "yes and radio promoters", "ok i think this should be a service that danzstak does", "make the plan in claude.md for code to build", "call this service the Signal", "the Signal new outlet", "and program sigmund to find allthese resources to send to", "sigmund should always be updating the dbase with new places to send to", "the ops page should how many clubs and new outlets are in the dbase that number should always be growing", "users should be able to choose to send to radio stations or news outlets or just a bunch sent to many different ones", "price per send like a ein presswire", "need to have 1000s in the dbase to cover many genres", and on seeding from his own Indie Bible by name: "yes make it so", "need to try and get it to atleast 100 outlets for 30", "$29 how you had it", "kinda a newletter agrigator" → "yes" (newsletter front page and fan digest), "need bands logo", and to packs of 5 for $99 and 15 for $249: "yes".

Earlier decision (Dec 2026, in the planning thread): DanzStak runs its own press wire instead of members paying EIN Presswire about $50–100 a release, set apart by reaching the real underground outlets, with releases built from the artist's EPK and newsletter. The longer aim is for DanzStak news to be picked up by Google News.

**Name:** **The Signal**, always with "The" (it is a publication, like "The Guardian"), and **The Signal by DanzStak** wherever it could be confused with the Signal messaging app (page titles, emails, search text, Help). Never use Signal Messenger's logo, colours or wording. The owner checks the trademark before launch (see Open questions).

## What The Signal is

**The Signal is DanzStak's own news outlet**: a public newsroom at `danzstak.com/signal` that publishes members' news (releases, tours, videos, scene news) as articles, alongside the music and entertainment news DanzStak already gathers (Menu → News, spec 42). It is the "music & entertainment news site" the owner wants Google to see.

**It is also a wire.** Every member story The Signal publishes can be sent on to the outside outlets that subscribed to it. A member turns their news (a sent newsletter, a new release, a tour, a video) into a **news update**, reviews it, and Signal sends it to the arts & entertainment outlets that **asked to receive it**: magazines and zines, music blogs, regional arts & entertainment papers, and radio stations and shows. Each update also gets its own public press page on danzstak.com.

**Signal is not a mailing list of scraped addresses.** An outlet gets The Signal's updates only after it has joined Signal and chosen what it wants. That is the product: editors who opted in to underground news actually read it. It also keeps DanzStak's mail delivered (SES suspends senders over bounces and complaints) and legal (EU ePrivacy and GDPR need consent for marketing email to named people; DanzStak runs partly from Italy).

## Hard rules (every part)

1. **Outlets opt in.** Updates go only to outlets with an active subscription to The Signal. Never to an outlet record that has not joined, never to an address typed in by a member, never to a bought or imported list.
2. **The member reviews every word and taps Send.** Nothing goes out unseen, the same as booking pitches and newsletters. Sigmund may draft; he never sends (spec 52 rule 3).
3. **No book data in DanzStak.** The owner's private Indie Bible lead lists (outlets and venues, made 9 Dec 2026 from his own copies) never go into this repo, S3, DynamoDB or logs. The publisher forbids storing the books in a retrieval system. The one use allowed is Part 1c: the owner pastes outlet **names** one genre at a time, Sigmund looks each up on the web, and only what the outlet's own website says is kept (the same rule the owner chose for clubs in CLUB-REFRESH on 6 Dec). Every outlet enters Signal from its own website.
4. **Every email:** real sender name, DanzStak's postal address, a one-click unsubscribe (List-Unsubscribe + One-Click headers) that works at once and for every member, sent from `signal@danzstak.com` on a sending subdomain with SPF, DKIM and DMARC. Reuse the newsletter sender's machinery (`newsletter.mjs`: batches, lease, cursor, SES bounce/complaint routing, the brake) rather than building a second sender.
5. **The brake.** Stop a send at 2% bounces (after 50 sent) or 1 complaint per 1,000 (the first complaint stops a send under 1,000). An outlet that bounces hard or complains leaves Signal at once and is never mailed again.
6. **Counts only for DanzStak's own dashboards.** The member sees which outlets opened their EPK link or replied (as venues are shown today), never an editor's personal address.
7. **Radio promoters are a paid service, not an outlet.** They appear in a directory members can hire from; they never receive The Signal's updates unless one joins as an outlet.
8. Every word in the member's language (en/it/fr/es at least) and in the outlet's chosen language for the email frame. 44px targets, checks at 320/360/390/430px, centre taps.

## Data

One table of outlets, an extension of the DIR directory (spec 09, type `press`, `radio`, `blog`, `regional`), not a second directory:

| Field | Notes |
| --- | --- |
| `outletId` | |
| `kind` | magazine · blog · regional · radio_station · radio_show · podcast |
| `name`, `website`, `submissionUrl` | from the outlet's own site |
| `genres[]`, `regions[]`, `languages[]` | chosen by the outlet when it joins; before that, the staff's best reading of the site |
| `contactEmail` | the outlet's own published submission or role address (music@, editor@, submissions@), only from its own site or from the outlet itself |
| `channel` | email · form_only · paid_platform (SubmitHub, Groover and the like) · none |
| `source`, `sourceUrl`, `checkedAt` | "outlet's website" or "outlet joined"; the page read and the date |
| `status` | candidate · invited · joined · paused · left · closed? |
| `subscription` | (after joining) genres, regions, kinds of news, frequency: each update · weekly digest (default) · monthly digest; `joinedAt`, consent text version, IP /24 |
| `invitedAt`, `invitedBy` | one invitation, ever (a second only if the outlet asks) |

Suppression list: every address that unsubscribed, bounced hard or complained, kept as a keyed hash so it is never mailed again, even if re-added.

## Build, one PR each

**Order:** Part 4 first, then 4b (The Signal newsroom with members' newsletters, then the fan digest; so members can publish there at once and Google can start reading it), then Parts 1, 1b, 1c and 2 (outlets found by staff, by Sigmund and from the owner's pasted names, then join), then Part 3 (the wire), then Part 5. A member story needs Part 3's news-update writer, so Part 4's first PR includes the writer and "Publish to The Signal" (free); Part 3 adds "Send to outlets" (paid) on top.

### Part 1. Outlet records and the staff queue (owner-only, no email)
- Ops page (spec 49) → **Signal outlets**: the owner or staff type an outlet's website. The server reads the outlet's own home page and its one contact/submit page with the existing guarded reader (`fetchPublicPage`, `extractContacts`; robots.txt kept; 2 pages; no logins, no other sites), and fills name, submission page, role email and channel. The staff check genres, region and kind and save it as `candidate`. Nothing is copied from the book; the book is only how they think of which sites to type.
- List with filters (kind, genre, region, channel, status), `checkedAt` shown, re-check button.
- A 60-day re-check marks dead sites `closed?` (the CLUB-REFRESH job, shared).
- Server-checked Cognito group `danzstak-owner`. Non-owners get 403.
- Checks: a fixture site with `music@` on /contact gives that address and channel `email`; a site with only a form gives `form_only`; a SubmitHub link gives `paid_platform`; a private address or another site is not read; a non-owner gets 403.

### Part 1b. Sigmund finds the outlets
Owner 9 Dec: "program sigmund to find allthese resources to send to". Sigmund fills the outlet queue so nobody types thousands of websites by hand.
- **Finding:** a scheduled job (daily, small batch, its own cost cap shown on the ops page) and an owner button "Find outlets for <genre> in <region>". Sigmund runs web searches by kind, genre and place ("techno blog submit music", "radio show electronic submissions Berlin", "arts and entertainment weekly Seattle music editor", in en/it/fr/es/de), the same way he already searches and reads the top pages for member questions (guarded reader, robots.txt kept, 6 s budget per page).
- **Reading:** for each result he opens only the outlet's own home page and its one contact/submission page (Part 1's reader) and keeps an outlet only when the site shows it is active (a post or show in the last 6 months), covers music or arts, and takes submissions. He fills name, kind, genres, region, language, submission page, role email and channel, and writes one line on why it fits ("Posts techno reviews weekly; asks for SoundCloud links at music@").
- **Kinds he looks for:** magazines and zines, music blogs, regional arts & entertainment papers, college and community radio stations, radio shows and podcasts, plus radio promoters for the directory. Underground and electronic first, then every genre members' EPKs list.
- **Never:** inventing an address or guessing one (`music@` + domain), reading social media pages, logins or paid databases, using the owner's Indie Bible lists, or a personal address that the outlet does not publish for submissions. A page that says "no unsolicited submissions" means the outlet is skipped and marked so.
- **Candidates only.** Everything Sigmund finds lands as `candidate` with `source: "Sigmund, outlet's website"`. The owner or staff check it and tap Invite (Part 2). Sigmund never invites, emails or subscribes anyone.
- **Duplicates:** one record per website domain; a re-found outlet only refreshes `checkedAt`.
- **Always running** (owner 9 Dec: "sigmund should always be updating the dbase with new places to send to"): the job never finishes. Every day it (1) searches for new outlets, starting with the genres, regions and languages members' EPKs and stories ask for that have the fewest joined outlets, then working through every genre and country in turn; (2) re-checks every outlet every 30 days (still active, still taking submissions, address still on its own site) and updates the record; (3) marks an outlet `closed?` after a dead site or 3 failed checks, hides it at once, and deletes it 60 days later unless it comes back (the same 30-day update / 60-day clean as CLUB-REFRESH, sharing its job); (4) a joined outlet that changes its submission address gets an email from The Signal asking it to confirm the new one before anything is sent there.
- **Thousands, across every genre** (owner 9 Dec: "need to have 1000s in the dbase to cover many genres"). Target: **5,000 checked outlets within about two months of Part 1b going live**, and **at least 100 joined outlets per genre** (so a $29 send reaches 100+), with at least 50 in each of North America and Europe. Sigmund finds up to **150 new candidates a day** (the daily cost cap is set to allow it; the owner can raise it on the ops page), working through this genre list, emptiest first: techno, house, electro, drum & bass/jungle, dubstep/bass, trance, ambient/experimental, industrial/EBM, synthwave, hip hop, R&B/soul/funk, punk, hardcore, metal, goth/darkwave, indie/alternative, rock, pop, singer-songwriter/folk, Americana/country, blues, jazz, reggae/dub/ska, Latin, world/Afro, classical/new music, lo-fi/chill, plus whatever genres members' EPKs list. Every country DanzStak members live in gets local searches in its own language.
- **Coverage on the ops page:** a grid of genre × kind (magazine, blog, regional, radio) with candidates and joined in each cell, empty cells in amber, so gaps show at a glance and Sigmund fills them first.
- **Inviting at that scale:** the owner reviews a list of up to 50 checked candidates and taps **Invite these** once for the list (a person still looks at every outlet before it is mailed; never an automatic invite). 50 a day while the sending address warms up; the owner can raise it to 200 a day once a week has run under 2% bounces and no complaints. Expect joined outlets to grow slower than candidates: only outlets that say yes are mailed.
- **Growth on the ops page** (owner 9 Dec: "the ops page should how many clubs and new outlets are in the dbase that number should always be growing"): Admin → Watch gets a **Database** section with two tiles. **Clubs**: total in the club directory, added today and this week, removed this week (the 60-day clean), a 14-day line of the total. **Outlets**: total, split candidate / invited / joined, added today and this week, removed this week, the same 14-day line. Counts come from the daily counters (`ops.mjs`), raised where a club or outlet is written and lowered where one is deleted, plus one stored running total each; never a table scan. A week where the total did not grow shows amber with the reason (job stopped, cap hit, more cleaned than found), so a stalled job is seen the same day.
- **Watch it:** the ops page shows new candidates found, re-checked, closed and joined, per day and per week, the gaps (a genre or country with no joined outlets) and the job's spend against its cap.
- **For members:** when a member writes a story, Sigmund lists the joined outlets that match it and, for form-only or paid-platform outlets that fit, a pre-filled pitch and the outlet's own submission link (Part 3). He never submits for them.
- Checks: fixture search results give candidates with the site's own address; a site with "no unsolicited submissions" is skipped; a social-media result is not read; a guessed address never appears; the daily cap stops the job; nothing is emailed by the job.

### Part 1c. The owner seeds by name, one genre at a time
Owner 9 Dec: "yes make it so" (seed outlets from his own Indie Bible by name, as he chose for clubs on 6 Dec).
- On the ops page, **Signal outlets → Add by name** (owner-only, Cognito group `danzstak-owner`, checked on the server; 403 for everyone else): pick one genre and one kind (magazine, blog, regional, radio), paste up to 100 outlet names, one per line.
- For each name Sigmund searches the web for "<name>" plus the genre and kind, opens the result that is the outlet's own site (its name on the page, Part 1's guarded reader, robots.txt kept), and runs the same checks as Part 1b (active in the last 6 months, covers music or arts, takes submissions). He keeps the outlet only when its own site passes; a name he can't find, or whose site fails, is dropped and listed back to the owner as "not found" (on screen only, never stored).
- **Stored: only what the outlet's own site gives** (name as the site writes it, site, submission page, role email, channel), with `source: "Sigmund, outlet's website"`. **Never stored or logged:** the pasted list, its genre tags, descriptions, contacts, URLs or anything else from the book, and no note that an outlet came from the book. The pasted text lives only in that request's memory.
- **One genre at a time, no file upload, no bulk import of a whole book** (EU database right): each paste is one genre and kind, up to 100 names, at most 5 pastes a day.
- Outlets added this way are `candidate` like any other and wait for the owner's review and Invite (Part 2).
- Checks: a pasted name with no site found is dropped; a stored row has no field equal to pasted text other than what the site returned (the name may match when the site writes it the same way); a non-owner gets 403; a sixth paste in a day is refused; the request body never reaches a log line.

### Part 2. Invite and join
- **Invite:** from the outlet list, the owner taps Invite on one `candidate` with channel `email`. One short personal email from "<owner's name>, The Signal by DanzStak" <signal@danzstak.com>: what The Signal is, that it is free for outlets, one Join link, one "not interested" link. No newsletter content in it. At most 50 invitations a day at first (200 after a clean week, Part 1b), each reviewed by the owner in a list of up to 50 and sent with one tap for that list. No follow-up: no reply means no more mail.
- **Join page** (`signal.html?join=<token>`, public, translated): the outlet confirms its name and address, picks genres, regions, languages, kinds of news (release · tour and shows · video · interview available · premiere available), frequency (weekly digest is the default) and ticks consent to receive DanzStak The Signal's updates (unticked at first). The confirmation email's link activates it (double opt-in).
- **Self-serve join:** a public "Outlets: get The Signal by DanzStak" page anyone can use, same form, same double opt-in. Linked from Help, the footer and the SEO pages.
- **Manage link** in every email: change genres, frequency, pause, leave.
- Checks: invite once only; a second Invite is refused; the join link expires in 30 days; nothing is sent to an outlet before it confirms; leave works in one tap and suppresses the address.

### Part 3. The member's news update and the send
- **From a sent newsletter** (Music HQ → Newsletters, last newsletter line) and from **Music HQ → Signal**: "Send to press". Sigmund (or the member) turns it into a news update:
  - headline: one news fact (release, tour, video, signing, milestone);
  - first two sentences: who, what, when, where; no adjectives about the music;
  - **the act's logo** (owner 9 Dec: "need bands logo"): from the published EPK's public logo, shown at the top of the update and as a hosted high-res download (the original file, PNG with transparency kept when the act uploaded one; the 1200 px display copy in the email itself); no logo on the EPK means the act's name set in its EPK look's display type, never a made-up logo;
  - one stream link (never an audio file), one press photo (hosted, high-res), 80-word short bio, dates with venues and ticket links, up to two credited press quotes, contact name and reply-to (replies go to the member's SYNC thread, as booking replies do);
  - the EPK as a per-outlet private link that records opens.
- **Who it goes to** (owner 9 Dec: "users should be able to choose to send to radio stations or news outlets or just a bunch sent to many different ones"): three choices on the send screen. **Radio** (college and community stations, radio shows, podcasts) gets a radio one-sheet: the track link, the radio edit when there is one, release date, sounds-like, tour dates. **Press** (magazines, zines, blogs, regional arts & entertainment papers) gets the story version (headline, photo, short bio, quotes). **Everywhere that fits** sends both, each outlet its own version. Whatever the choice, only outlets that joined, cover the update's genres and regions and asked for that kind of news; the member can untick regions or countries but never add an outlet outside the match.
- **Match:** the screen shows how many joined outlets match the update's genres and regions, by kind ("41 blogs, 12 magazines, 30 radio shows"), before paying.
- **Limits:** one Signal send per member per 30 days by default; an outlet gets at most one update from the same member in 30 days; digests group every matching update of the week into one email per outlet.
- **Form-only and paid-platform outlets** never get email: the member gets a pre-filled pitch to copy, and a link to that outlet's own submission page. DanzStak never submits forms for them.
- **Price: per send, like EIN Presswire** (owner 9 Dec: "price per send like a ein presswire"): one send = one story to the chosen audience (Radio, Press or Everywhere that fits, same price), plus packs of several sends that cost less each, bought once, never a subscription, the buyer fee on top like every product. EIN today (checked 9 Dec 2026 on its own and reviewers' pages): Basic $149 for 1 release, Pro+ $499 for 5, Corporate $999 for 15. **One send: $29 + the buyer fee = $31.74 all-in** (owner 9 Dec: "at least 100 outlets for 30", then "$29 how you had it"). **Packs (owner 9 Dec: "yes"): 5 sends $99 (all-in $104.94, about $21 a send), 15 sends $249 (all-in $263.94, about $17.60 a send).** The $1 under-$30 part of the fee does not apply to orders of $30 or more. Sends in a pack never expire and are used one at a time like booking-email credits. Build in Stripe Test Mode until he approves live.
- **100 outlets for $29.** The aim is that a send reaches at least 100 joined outlets. The screen shows the real number that match before paying ("Your story goes to 142 outlets"); it never promises 100 when fewer match, and never pads the count with outlets outside the member's genre or region. Sends open to members when the main genres each have 100 or more joined outlets (the coverage grid shows which); until then The Signal publishes in the newsroom only. A send is used when it goes out; a send that fails on DanzStak's side is given back; refunds follow Terms 8A (unused sends only).
- Checks: an update with no genre can't be sent; a member can't add an address; the count matches the outlets that get it; a paused or left outlet gets nothing; the brake stops a fixture send at 2% bounces; replies land in SYNC.

### Part 4. The Signal newsroom (the outlet itself, for readers and Google News)
- Every member story publishes as an article in The Signal at `danzstak.com/signal/<id>`: headline, date, dateline (city), body, photo, links, the act's EPK link, "Published by The Signal". A member can publish to The Signal without paying for the wire; the wire (Part 3) is the paid step that sends it to outside outlets. Indexable, `NewsArticle` JSON-LD matching the visible text, a link preview that shows the photo and headline (run the link-preview tests: previews are locked).
- The Signal's front page (`danzstak.com/signal`) lists the latest stories, newest first, with genre and region sections, an RSS feed, an About page (who publishes it, how stories get in, corrections) and a contact page. Public, signed out, translated. Mix shows a Signal story in the 20% slot rotation only if the owner adds it to that rotation later. The member can take their page down at any time (Delete everywhere rules).
- Google News eligibility (clear dates, bylines, contact page, no duplicate thin pages) is checked against Google's current publisher guidelines in the PR, with the date of the page read.

### Part 4b. The Signal gathers members' newsletters, and fans can subscribe
Owner 9 Dec: "kinda a newletter agrigator", then "yes".
- **Newsletters on the front page:** The Signal's front page and its genre and region sections also list every newsletter whose writer left it public. The existing "Also post it in Mix" switch decides it (one switch, same meaning: public on DanzStak). Each shows **the act's logo** (the published EPK's public logo, its display copy; else the act's name in its EPK look's display type), the act, subject, preview line and first picture, and opens the existing web copy (`news.html`, `GET /fans/view/<artist>/<id>`, no fan's address or unsubscribe link). Reuse the `news-mix` records; no second store. Newest first, one per act per section, never ranked by engagement. Taking it off Mix takes it off The Signal.
- **The fan digest (free, opt-in):** anyone can subscribe to **The Signal weekly** on the front page: pick genres and cities (or "everywhere"), language, then confirm by email (double opt-in, 48 h link, nothing sent before). Once a week one email: the public newsletters and stories of that week in their genres and cities, newest first, one per act, at most 12. Acts the reader already gets emails from are left out. Each item leads with the act's logo (same rule as the front page) and has the act's own **Get <act>'s emails** link, which joins that artist's fan list in one tap through the existing fan-list confirm flow.
- **Sending:** the newsletter sender's machinery (batches, lease, cursor, SES events, the brake at 5% bounces or 1 complaint per 1,000), from "The Signal by DanzStak" <signal@danzstak.com>, List-Unsubscribe and One-Click headers, a manage link (genres, cities, pause, leave). Subscriber addresses keyed by HMAC as in `fan-list.mjs`; never shown, exported or sold; the ops page sees counts only.
- **Signed out:** the front page, sections and web copies are public; the subscribe form works signed out (confirm by email); a signed-in member subscribes in one tap with their account email.
- Translated (en/it/fr/es; the email in the reader's chosen language for its frame, each newsletter in its own language).
- Checks: an act with a logo shows it on its card, digest item and outlet update; an act without one shows its name, never a placeholder graphic; the logo download is the original file; a newsletter taken off Mix disappears from The Signal; a fan gets nothing before confirming; a digest never holds two items from one act or an act the reader already follows by email; unsubscribe works in one tap; the brake stops a fixture send; 320-430 and 1280, centre taps.

### Part 5. Results for the member
- Music HQ → Signal: each send with counts (delivered, opened the EPK link, replied) and the outlets that opened or replied; the press page's views; links to coverage the member adds by hand ("I got covered: add the link").
- Never an editor's personal address; never open-pixel tracking of individuals beyond the EPK link already used for venues.

### Part 6 (later, owner decides). Outlet accounts
Outlets get a DanzStak login to browse member EPKs by genre and region and to request interviews or premieres directly. Not built until the owner says yes.

## Radio promoter directory
A small separate page in Music HQ → Signal: radio promoters the owner or staff added from each promoter's own website (same reader as Part 1), with genres and regions, "Contact them yourself", and a note that DanzStak takes no fee and has no deal with them.

## Open questions for the owner
2. **Outlet accounts** (Part 6): email only for now, or a login later?
3. **Trademark:** a web check on 9 Dec found other music publications already called "The Signal": David Katznelson's weekly music newsletter "The Signal" (Substack, since about 2020, also on Birdman Records' site, San Francisco), The Signal at thesgnl.com (music notes) and Signal Magazine (WHPK Chicago). Plus the Signal messaging app. So "The Signal" alone is not safe to own; always use **The Signal by DanzStak** (or a DanzStak-first name) in every title, email sender and page. The web check is not a USPTO/EUIPO search: the owner has a trademark lawyer run one before launch, and before any paid send goes live.
4. **Legal review** of the invitation email and consent text for the EU before the first invitation goes out.
5. **Order in the queue** relative to the doors-open work (CLAUDE.md ▶ CURRENT PLAN).

## Owner additions (9 Dec 2026, about 02:30-02:55 PST, from the chat session that wrote Terms 8C)

These add to the parts above. Where they touch the same thing, the hard rules above still hold (outlets opt in; the member reviews and taps Send).

### A. Terms of Service 8C (shipped with this plan)
"Needs to go in the tos": `terms.html` section **8C. The Signal: DanzStak Member Distribution**: members only; the member is solely responsible for the release and its accuracy; by sending they confirm rights to every text, image, video, link, quote and trademark, that it is truthful, and that it infringes nothing (sections 5 and 5A apply); DanzStak distributes but doesn't write, verify or endorse; indemnity in the form of section 13; DanzStak may review, decline or remove; payment covers distribution to the chosen outlets, never publication or coverage; a send is used once it has gone out (8A). Part 3's send screen has a required tick: "I own or have rights to everything in this release." Owner: a lawyer reads 8C before launch.

### B. The distribution dashboard (extends Part 5)
Owner: "when a user sends out 150 or whatever request to have the press release read and published they can see who's opened the files, who has read the files or published them."
- Music HQ → Signal → each send, newest first: counts and a bar for Sent · Delivered · Opened · Read · Published, and **one row per outlet** (outlet name, kind, country) showing its furthest step.
- **Opened:** the outlet visited its own private release link (as venues and the EPK link today; never a pixel; known link-scanners filtered).
- **Read:** on the release page, stayed 30 s and reached the end, or downloaded the photo, logo or press PDF (which files, when).
- **Published:** always carries a link to the coverage: the outlet tapped **"We ran it"** on the release page and pasted its link, or Sigmund found it (below), or the member added it. Never marked Published without a link. Shows who found it. One tap: **Add to my EPK press**.
- **Not for us:** the outlet tapped it on the release page; no follow-up from that member.
- Outlet names only, never an editor's personal address (hard rule 6). The email footer says: "The sender sees whether your outlet opened and read this release."
- **Sigmund's coverage check:** for 30 days after a send, once a day, Sigmund checks each outlet that opened it (its RSS feed, then a web search for the headline and the act on the outlet's site); a match becomes Published "Found by Sigmund"; the member can remove a wrong match. Radio plays only from the station's "We ran it" or the member.
- One member-approved follow-up to outlets that never opened, after 7 days, free, once.
- Checks: link visit → Opened; 30 s + end or a download → Read; "We ran it" with a link → Published; never Published without a link; bot visits don't count; a fixture RSS item with the headline → "Found by Sigmund".

### C. Genres: about 15 broad options (Part 3's match)
Owner, in order: "Genres are gonna hold users back they will get very specific", "Make the genres real simple", "Don't let the users pick the genre", "Give them options", "And not real specific", then "that's fine" to this list: **Electronic, Techno, House, Drum & bass, Hip-hop, Rock, Punk, Metal, Indie, Pop, R&B and soul, Reggae and dub, Jazz, Folk and roots, Experimental.**
- Members never type a genre. Sigmund reads the story, its links and the act's EPK and **pre-ticks the 1-3 that fit**; the member sees all ~15 as chips and can only tick or untick.
- Outlets choose from the same broad genres when they join, plus **"All music"** (always included in a match).
- One live number on the send screen as they tick: "142 outlets for your sound".
- The coverage grid (Part 1b) and Sigmund's hunting use these same ~15.

### D. RSS feeds (extends Part 4)
Owner: "Could get danzstak the signal in news wires and in the RSS feeds". Besides the front-page feed: **one feed per broad genre** (`/signal/feed/<genre>.xml`) and **per country** (`/signal/feed/country/<code>.xml`), RSS 2.0, last 50, each item with headline, summary, link, date, the act as author, the photo and the genre; linked with `<link rel="alternate">` from the front page and every story; a taken-down story leaves the feeds at once; nothing private. Every outlet email carries one line: "Get every story in your genre: <feed link>". Check: `test-signal-feeds.cjs`.

### E. Google News and wires
- Google News no longer takes applications; it picks sites by itself (Google ended manual Publisher Center additions in 2024-2025). Part 4's checklist stays; stories must read as news (who, what, where, when), not adverts.
- News wires (AP, Reuters, PR Newswire, Business Wire, EIN Presswire) need a business agreement with the wire, not code. **Owner decides** whether to pursue one; if so it becomes an extra choice on the send screen ("Also send to the <wire> wire, +$N").

### F. Free publish stays on DanzStak; the paid send goes out
Owner: "If users just publish with out the aggregator it only shows on danzstak", "Our news page".
- **Publish (free):** the story appears only on DanzStak's own news page (The Signal newsroom, `danzstak.com/signal`, and Menu → News). Nothing is emailed, and it is not in the genre or country RSS feeds that outlets pull.
- **Send (paid, $31.74 all-in):** the same story also goes out: emailed to the matching joined outlets (Part 3), listed in the genre and country RSS feeds (D), and tracked on the distribution dashboard (B).
- The publish screen says it in one line: "Free: shows on DanzStak's news page. Send to press to reach N outlets."
- Check: a free story is on the news page and in no outlet email or outlet feed; after a paid send it is in both.

### G. The Signal by DanzStak: a public online music zine (owner 9 Dec, 02:59-03:07 PST)
Owner: "Need to design a public magazine style called the signal by Danzstak", "An online magazine", "So searches in Google looking to promote their new record or to send the news out they can at least be published in the danzstak zine", "The online zine should be able to take all sorts of media", "Also need to update the tos with the online zine".

This is what Part 4's newsroom looks like: not a list of posts, a **public online zine**. Every member who publishes (free, F) gets a real article in it, so someone searching Google for their new record finds it.

**Look (the "Backstage" kit, magazine-grade, phone first):**
- **Masthead:** "THE SIGNAL" set big in the display face, "by DanzStak" small under it, the issue line ("Issue 4 · March 2027"), a thin rule. Sticky, slim on scroll.
- **Front page:** a **cover story** full width (big photo or video still, headline over a dark fade, act, genre chip, dateline); then a **grid** of stories in mixed sizes (one wide, two half, a row of thirds on computers; one column with every third card wide on phones); a **"New records"** strip of record sleeves; a **"On tour"** block of ticket-stub dates; a **"Watch"** row of video stills. Sections across the top: Latest · New records · Tours · Videos · Interviews · Scenes, plus the 15 broad genres as chips and a city/country filter.
- **Article page:** big hero (photo, gallery or video), headline in the display face, standfirst in the serif italic, byline ("By <act> · Published by The Signal by DanzStak · 9 Dec 2026 · Berlin"), body in a readable serif (18/30 on phones), pull quotes, inline photos with captions, embeds where the writer put them, a "From the act" box (logo, short bio, EPK, socials, upcoming dates), Share, "More from The Signal", and for signed-out readers one "Join DanzStak" bar at the end, never a wall.
- **Sections and genre pages** use the same grid. Each act gets an archive page of its stories.
- Day and Night, 4.5:1 contrast, 44px targets, checks at 320/360/390/430/1280.

**All sorts of media in a story** (owner: "should be able to take all sorts of media"), each a block the member adds in the writer:
- photos (one, or a swipeable gallery up to 20; the 720p/display-copy rules; credit line), flyers and posters;
- the member's own video (upload, the same video rules as posts; poster frame; muted autoplay only in the feed, sound on tap) and video embeds (YouTube, Vimeo);
- music **players from the music services** (Bandcamp, SoundCloud, Spotify, Apple Music, Mixcloud, Deezer, Tidal; the EPK's existing player builder). **Never an audio file:** DanzStak never hosts music (README rule, Terms 5/5A); the writer says so if a member tries;
- tour dates (from the Tour Manager), a ticket link, a pull quote, a press quote with its source, a PDF (press sheet), a link card;
- text with headings, bold, links and lists. No custom HTML or scripts.

**Google:** every article on its own address (`/signal/<slug>`), `NewsArticle` data matching the page, author = the act, publisher = The Signal by DanzStak, real dates, an image of 1200px+, the news sitemap, the About, Contact and corrections pages (Part 4). Section, genre and act pages are indexable; search inside the zine is not.

**Members still decide:** publish or not, take down any time (the article returns 410 and leaves feeds and sitemaps), and the Terms 8C rules (rights to everything in it, no endorsement) apply. The member reviews every word Sigmund drafts.

**Terms:** `terms.html` 8C now covers the zine: public and may be listed by search engines; take-down any time (copies others made before can't be recalled); photos, video, links and music players allowed under 5/5A, never audio files; layout fitting without changing meaning; decline or remove; publishing free, sending paid.

Checks: an article with a gallery, an uploaded video, a Bandcamp player and tour dates renders at all widths with no overflow; an audio file is refused; the `NewsArticle` data matches the visible text; take-down returns 410 and leaves the sitemap and feeds; a signed-out reader sees the article and one Join bar.

### H. A monthly zine (owner 9 Dec, 03:09 PST: "It should be a monthly zine")
- **One issue a month.** On the 1st of each month The Signal releases that month's issue: an issue number and month ("Issue 1 · January 2027"), a cover (the month's cover story: its photo or video still under the masthead), an editor's note (the owner writes it, or leaves it out), then every story published since the last issue, in sections (New records, Tours, Videos, Interviews, Scenes), newest first in each. The front page always shows the current issue; "Back issues" lists every issue by its cover.
- **The issue stays the same the whole month** (owner: "Same issue for a whole month"). From the 1st to the end of the month the front page is that issue and nothing on it changes: no stories added, moved or swapped.
- **Stories still go online when published.** A member's story gets its own public page the day it is published (so Google can list it at once) and shows on the act's own archive page, but it is **not** added to the current issue's front page. It appears in the next month's issue on the 1st. Its address never changes. The story page says "In the <next month> issue".
- **Cover story:** the owner picks it on the ops page before the 1st; if he hasn't, the story with the most reads that month (counts only) is the cover, the same cover for everyone. A paid send never buys the cover.
- **The fan email is monthly too, and the same for everyone** (owner: "Should be the same for all readers"): Part 4b's "Signal weekly" digest becomes **"The Signal: <month> issue"**, one email on the 1st with the cover and the issue's stories, identical for every reader. Subscribing asks only for the email address and language (no genres or cities to pick); Part 4b's per-reader genre, city and "acts you already follow" filtering is dropped.
- **The issue is the same for every reader** too: no personalised front page, no ranking by reader; everyone sees the same cover, the same stories, in the same order. Genre chips and sections stay as filters a reader taps, never as a different issue.
- Issue pages (`/signal/issue/<n>`) are public and indexable; each story keeps its own `NewsArticle`.
- Checks (clock injected): the current issue's front page is identical on the 2nd and the 30th; a story published on the 20th has its own page at once, is not on the current issue, and is in the next issue on the 1st; the issue page lists every story of the month once; back issues keep their stories; the owner's cover pick wins over the most-read story.

### I. Contributors: writers, photographers, videographers (owner 9 Dec, 03:12 PST: "Should send out looking for content creators for the site")
The issue needs more than members' own news: show reviews, record reviews, interviews, photo essays from gigs, scene reports by city, short videos. This builds on F15h's owner-approved Writer and Photographer badges (spec 42), one system.
- **"Write for The Signal"**: a public page (`/signal/contribute`, translated, indexable) and a link in the zine's masthead and footer: who we want (music writers, gig photographers, videographers, illustrators, scene reporters in any city), what a piece looks like, how to apply. Applying: a DanzStak account, a short note, 2-3 links to past work. The owner approves on the ops page (Contributors tab) and gives a badge: **Writer · Photographer · Videographer · Illustrator**.
- **What contributors can do:** submit a piece to the next issue (review, interview, photo essay, scene report, video). Every piece waits for the owner's (or an editor's) approval before it goes online; the byline is theirs ("By Ana Rossi, Photographer · The Signal"); their contributor page lists their pieces and links to their own sites. Same media blocks as G, same Terms 5/5A rules; a photographer's gig photos credit them on every use.
- **Editors:** the owner can make a contributor an Editor (approve pieces, pick the cover). Never automatic.
- **Pay:** not decided (owner). Until he decides, the page offers a byline, a contributor page and a free AI EPK gift code (F24) per published piece, and says nothing about money.
- **Finding them:** a "Write for The Signal" Mix post from the official DanzStak profile (once, pinned for a week), a line in the monthly issue email, the contribute page in the sitemap, and a short note the owner can send to journalism and photography programs and music communities. Never cold email to scraped addresses.
- Checks: apply → owner approves → badge shows; a contributor's piece waits for approval and is not public before; a non-owner can't approve (403); the byline and credit show on the piece.

