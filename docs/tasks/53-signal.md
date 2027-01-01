# 53. The Signal: DanzStak's news outlet and wire

Owner, 9 Dec 2026: "find everywhere danzstak member can send news updates", "blogs and such… 1000s where danzstak members can send their artist updates", "we want arts & entertainment outlets", "so danzstak can distribute newsletters to blogs and such for members", "yes and radio promoters", "ok i think this should be a service that danzstak does", "make the plan in claude.md for code to build", "call this service the Signal", "the Signal new outlet", "and program sigmund to find allthese resources to send to", "sigmund should always be updating the dbase with new places to send to", "the ops page should how many clubs and new outlets are in the dbase that number should always be growing", "users should be able to choose to send to radio stations or news outlets or just a bunch sent to many different ones", "price per send like a ein presswire", "need to have 1000s in the dbase to cover many genres", and on seeding from his own Indie Bible by name: "yes make it so", "need to try and get it to atleast 100 outlets for 30", "$29 how you had it", "kinda a newletter agrigator" → "yes" (newsletter front page and fan digest), "need bands logo", and to packs of 5 for $99 and 15 for $249: "yes".

Earlier decision (Dec 2026, in the planning thread): DanzStak runs its own press wire instead of members paying EIN Presswire about $50–100 a release, set apart by reaching the real underground outlets, with releases built from the artist's EPK and newsletter. The longer aim is for DanzStak news to be picked up by Google News.

**Name:** **The Signal**, always with "The" (it is a publication, like "The Guardian"), and **The Signal by DanzStak** wherever it could be confused with the Signal messaging app (page titles, emails, search text, Help). Never use Signal Messenger's logo, colours or wording. The owner checks the trademark before launch (see Open questions).

## What The Signal is

**Owner 9 Dec 2026 (3 am): "the signal also will be an online magazine", "distrobutiion and its own online zine".** The Signal is two things under one name: **its own online zine** (the newsroom: front page, article pages, RSS, a photocopied-zine look; Part 4, built first) and **distribution** (the wire to outside outlets; Part 3, paid). **It takes any kind of article** (owner 9 Dec: "the signal is a online zine and a aggregator it dont care what type of article"): music first because that is DanzStak's scene, but arts, culture, essays, opinion, fiction, poetry and photo stories from DanzStak members, including members with the Writer badge (Part 7), are equally welcome; only members write for the zine, in the zine and on the wire; outlets choose which sections they want (Part 6).

**The Signal is DanzStak's own news outlet**: a public newsroom at `danzstak.com/signal` that publishes members' news (releases, tours, videos, scene news) as articles, alongside the music and entertainment news DanzStak already gathers (Menu → News, spec 42). It is the "music & entertainment news site" the owner wants Google to see.

**It is also a wire.** Every member story The Signal publishes can be sent on to the outside outlets that subscribed to it. A member turns their news (a sent newsletter, a new release, a tour, a video) into a **news update**, reviews it, and Signal sends it to the arts & entertainment outlets that **asked to receive it**: magazines and zines, music blogs, regional arts & entertainment papers, and radio stations and shows. Each update also gets its own public press page on danzstak.com.

**Any kind of member can send press releases (owner 11 Dec 2026: "danzstak shoudl have the signal be for anytype of user that wants to distribute press releases").** The Signal's distribution is not only for bands. Every member can publish and distribute a press release: makers and shops, venues, promoters, labels, writers, small businesses, nonprofits, anyone (the knowledge base's Audience line). Sections and outlet beats follow the release's subject, so outlets choose them in Part 6 beyond music (business, tech, food, fashion, crafts, local news, culture, and so on), and Sigmund's outlet finder (Part 1c) looks for outlets of those beats too. Music stays the first section because it is DanzStak's scene. The send screen picks the beat from the release and shows the real count of joined outlets for that beat before paying, as it does today; a beat with too few joined outlets says so and doesn't sell. Same rules for everyone: opt-in outlets only, the brake, prices from the knowledge base.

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
- **Inviting at that scale (owner 9 Dec: "you should be sending out 100s of invites daily", then "so i dont have to allow"):** invites go out **by themselves**: every outlet Sigmund has verified on its own site in the last 30 days, not yet invited, not suppressed, not in Germany or Austria, is invited automatically within the day's cap. The owner does not approve lists. Daily cap: **100 the first 3 days, then +100 every 3 clean days, up to 500 a day** ("clean" = under 2% bounces and under 0.1% complaints); a day over either line drops the cap back to 100, and the brake stops sending at once and tells the owner. Admin → Outlets shows each day's sends, Yes, No, bounces and complaints, and has one **Pause invites** switch. Invites go from their own sending subdomain (`signal.danzstak.com`, own DKIM, SPF and DMARC), so a bad week can never hurt booking emails, newsletters or sign-in mail on danzstak.com. Only verified outlets are ever invited (unchecked addresses bounce and get the sender blocked).
- **Growth on the ops page** (owner 9 Dec: "the ops page should how many clubs and new outlets are in the dbase that number should always be growing"): Admin → Watch gets a **Database** section with two tiles. **Clubs**: total in the club directory, added today and this week, removed this week (the 60-day clean), a 14-day line of the total. **Outlets**: total, split candidate / invited / joined, added today and this week, removed this week, the same 14-day line. Counts come from the daily counters (`ops.mjs`), raised where a club or outlet is written and lowered where one is deleted, plus one stored running total each; never a table scan. A week where the total did not grow shows amber with the reason (job stopped, cap hit, more cleaned than found), so a stalled job is seen the same day.
- **Watch it:** the ops page shows new candidates found, re-checked, closed and joined, per day and per week, the gaps (a genre or country with no joined outlets) and the job's spend against its cap.
- **For members:** when a member writes a story, Sigmund lists the joined outlets that match it and, for form-only or paid-platform outlets that fit, a pre-filled pitch and the outlet's own submission link (Part 3). He never submits for them. (DanzStak's **own** releases are different: owner 15 Dec, Sigmund submits outlets' forms himself once the owner says yes to the release and the list; finder.md Part 8.)
- Checks: fixture search results give candidates with the site's own address; a site with "no unsolicited submissions" is skipped; a social-media result is not read; a guessed address never appears; the daily cap stops the job; nothing is emailed by the job.

### Part 1c. The owner seeds by name, one genre at a time
Owner 9 Dec: "yes make it so" (seed outlets from his own Indie Bible by name, as he chose for clubs on 6 Dec).
- On the ops page, **Signal outlets → Add by name** (owner-only, Cognito group `danzstak-owner`, checked on the server; 403 for everyone else): pick one genre and one kind (magazine, blog, regional, radio), paste up to 500 outlet names, one per line. **Owner 9 Dec ("if you have a good list then you can build the distribution with code"): speed matters, so the limits are high and Sigmund checks in the background:** a paste is queued and Sigmund works through it at up to 1,000 names a day (10 at a time, each name searched, the outlet's own site opened); the page shows progress (checked, kept, not found) and kept outlets appear as they pass.
- For each name Sigmund searches the web for "<name>" plus the genre and kind, opens the result that is the outlet's own site (its name on the page, Part 1's guarded reader, robots.txt kept), and runs the same checks as Part 1b (active in the last 6 months, covers music or arts, takes submissions). He keeps the outlet only when its own site passes; a name he can't find, or whose site fails, is dropped and listed back to the owner as "not found" (on screen only, never stored).
- **Stored: only what the outlet's own site gives** (name as the site writes it, site, submission page, role email, channel), with `source: "Sigmund, outlet's website"`. **Never stored or logged:** the pasted list, its genre tags, descriptions, contacts, URLs or anything else from the book, and no note that an outlet came from the book. The pasted text lives only in that request's memory.
- **Names only, never a file of the book's data:** each paste is one genre and kind, up to 500 names, at most 20 pastes a day (all ~5,000 names fit in a day of pasting; Sigmund finishes checking in about a week). Only names go in; the book's descriptions, contacts and links are never pasted or stored (EU database right: what DanzStak keeps is each outlet's own website, not the book).
- Outlets added this way are `candidate` like any other and wait for the owner's review and Invite (Part 2).
- Checks: a pasted name with no site found is dropped; a stored row has no field equal to pasted text other than what the site returned (the name may match when the site writes it the same way); a non-owner gets 403; a 21st paste in a day is refused; 1,000 names a day are checked and the rest wait in the queue; the request body never reaches a log line.

### Part 2. Invite and join
- **Invite (owner 9 Dec: "no other words should be needed just click yes or no; yes adds them to the aggregation, no removes them from the list"):** the email is two big buttons, **Yes, send us news** and **No thanks**, and nothing else but what the law asks for: one line saying who it is from and why ("The Signal by DanzStak: news from independent artists, free for outlets"), and a footer with DanzStak's postal address. From "The Signal by DanzStak" <invites@signal.danzstak.com>, Reply-To press@danzstak.com (owner 17 Dec: "Switch invites to press"), in the outlet's language. Each button is a signed, single-use link for that outlet only.
  - **The email itself:** `docs/tasks/53-signal-invite.html` (owner 9 Dec: "make a good invite to the aggregator"): THE SIGNAL by DanzStak masthead, one question ("Want news from independent artists, {Outlet}?"), one line of what it is, a green **Yes, send us news** and a white **No thanks** stacked full width, "One email, once. No reply means we won't write again.", then the footer: where we found the address (the outlet's own page), DanzStak's postal address, Unsubscribe, Privacy. Email-safe tables and inline styles; checked at 320/390/1200. **Wording approved by the owner 9 Dec ("ok"); build it as written.**
  - **Yes** opens straight into the outlet's **admin portal** (Part 6, "Your news channel"; owner 9 Dec: "clicking yes should go to a admin portal"), signed in by the link, with their settings already filled from their record (genres, regions, weekly digest). No separate confirm page. Because mail scanners open every link, opening the link does not add the outlet: the first thing the outlet does in the portal does (the green **Start my channel** at the top, or saving any setting). Until then the portal shows "One tap to start your channel" and nothing is sent. A link opened but never acted on in 30 days expires; the outlet stays uninvited-again (never mailed twice).
  - **No** opens a page with one button ("Remove [outlet]"); that tap puts the address on the suppression list for good. Nothing more is ever sent to it. Under it, a small link **"Changed your mind? Yes, send us news"** (owner 9 Dec) opens the same admin portal as Yes, for an outlet that tapped No by mistake; it works only until Remove is tapped (after that the address stays suppressed). Opening the No page changes nothing (mail scanners).
  - No reply: no more mail, ever (no follow-up).
  - **Compliance, built in (no owner step):** From "The Signal by DanzStak" <invites@signal.danzstak.com>; the SES identity `signal.danzstak.com` exists (created 9 Dec, us-east-1, Easy DKIM 2048-bit, MAIL FROM `bounce.signal.danzstak.com`, records in Route 53; DMARC is inherited from danzstak.com, strict DKIM alignment passes). The deploy script must grant the Auth API role `ses:SendEmail`/`SendRawEmail` on that identity only; a plain subject that says what it is; DanzStak's postal address from the knowledge base; `List-Unsubscribe` with a mailto and a one-click HTTPS link (RFC 8058 `List-Unsubscribe-Post`), honoured at once (US CAN-SPAM, Gmail and Yahoo bulk-sender rules); one invite per address, ever; only to an address the outlet itself publishes for news, submissions or press on its own site, with the page and date kept as the record of why (EU/UK legitimate interest, GDPR art. 6(1)(f)); never to a personal address. Germany and Austria need prior consent even between businesses, so outlets there get no email: the owner sees "Use their form" with the pre-filled pitch instead. The suppression list is checked before every send, across The Signal, newsletters and booking mail. Spam complaints over 0.1% or bounces over 2% stop the batch (the brake).
  - Invites go out automatically to verified outlets within the daily cap (100 climbing to 500, Part 1b); the owner can pause them from the ops page.
- **Self-serve join:** a public "Outlets: get The Signal by DanzStak" page anyone can use, same form, same double opt-in. Linked from Help, the footer and the SEO pages.
- **Manage link** in every email: change genres, frequency, pause, leave.
- Checks: invite once only; a second Invite is refused; the Yes and No links expire in 30 days and work once; opening a link (GET, as a mail scanner does) changes nothing; nothing but the invite is sent before Yes; No and leave each suppress the address in one tap; the invite email has only the two buttons, the one line and the footer.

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
- **Form-only and paid-platform outlets** never get email: the member gets a pre-filled pitch to copy, and a link to that outlet's own submission page. DanzStak never submits forms for a member's send. (For DanzStak's own releases, the owner said on 15 Dec that Sigmund submits form-only outlets' forms after his yes to the release and the list: finder.md Part 8.)
- **Price: per send, like EIN Presswire** (owner 9 Dec: "price per send like a ein presswire"): one send = one story to the chosen audience (Radio, Press or Everywhere that fits, same price), plus packs of several sends that cost less each, bought once, never a subscription, the buyer fee on top like every product. EIN today (checked 9 Dec 2026 on its own and reviewers' pages): Basic $149 for 1 release, Pro+ $499 for 5, Corporate $999 for 15. **One send: $29 + the buyer fee = $31.74 all-in** (owner 9 Dec: "at least 100 outlets for 30", then "$29 how you had it"). **Packs (owner 9 Dec: "yes"): 5 sends $99 (all-in $104.94, about $21 a send), 15 sends $249 (all-in $263.94, about $17.60 a send).** The $1 under-$30 part of the fee does not apply to orders of $30 or more. Sends in a pack never expire and are used one at a time like booking-email credits. Build in Stripe Test Mode until he approves live.
- **100 outlets for $29.** The aim is that a send reaches at least 100 joined outlets. The screen shows the real number that match before paying ("Your story goes to 142 outlets"); it never promises 100 when fewer match, and never pads the count with outlets outside the member's genre or region. Sends open to members when the main genres each have 100 or more joined outlets (the coverage grid shows which); until then The Signal publishes in the newsroom only. A send is used when it goes out; a send that fails on DanzStak's side is given back; refunds follow Terms 8A (unused sends only).
- Checks: an update with no genre can't be sent; a member can't add an address; the count matches the outlets that get it; a paused or left outlet gets nothing; the brake stops a fixture send at 2% bounces; replies land in SYNC.

Every send also publishes the story on The Signal (owner 9 Dec 2026: "users may not get publish from news distrobution but will be publish in the signal on danzstak"). Outlets choose what they run, so the send screen and receipt say "Sent to N outlets; each decides whether to run it" and "Published on The Signal: <link>", never a promise of pickup.

### Part 3b. Every outlet gets the article in its own language (owner 9 Dec: "the news portal should be able to send to zines all over the world and translate the article to the native language", "so french zines get an article in french")
- **Worldwide by default:** the wire (Part 3, members' news) and writers' sends (Part 7) go to every joined outlet that matches, in any country; a send is never limited to the writer's own language.
- **Translated per outlet:** each outlet gets the headline, article text, photo captions and links section in its own language (`languages[0]` from Part 1/6: what the outlet chose when it joined, else the language of its own site). A French zine gets it in French, an Italian one in Italian, a Japanese one in Japanese. One translation per language per send, made once and shared by every outlet in that language; an outlet whose language is the original's gets the original.
- **How:** the same AI writer as the AI EPK and AI newsletters (Haiku on Bedrock for extraction, the writing model for prose), told to translate faithfully: no new facts, no lost facts, names, titles, venues and quotes kept as written (a quote gets its translation in brackets after it), dates and prices in the reader's format, the act's genre words kept when there is no local term. A check compares numbers, names and links in the original and each translation; a translation that drops or changes one is made again once, then sent in the original with a one-line note in the outlet's language.
- **Honest label:** every translated copy says at the top, in the outlet's language, "Translated from English by DanzStak. Original: <link>" (the original's language named), and the outlet's portal offers both side by side. The zine's own article page (Part 4) shows the original with "Read in: Français · Italiano · Español …" links to the same translations, each its own page with `hreflang` for Google.
- **The writer sees what goes out:** before the second tap, Preview shows the original and lists the languages it will go out in, with each translation one tap away (the writer can't read them all, so the label above stays).
- **Replies come back translated:** an outlet's reply or Commission offer (Parts 6 and 7) arrives in the writer's or member's SYNC with a translation under it, the same as SYNC auto-translate (spec 33).
- **Cost:** translation is included in the send's price; free sends (members' first newsletters, writers' zine articles) translate into at most 10 languages a send, the busiest first.
- Checks: a fixture send to a French, an Italian and a German outlet gives three copies each in its language with the label and the original link; numbers, names and links survive; an outlet in the original's language gets the original; a failed translation falls back to the original with the note; the article page carries `hreflang` links.

### Part 4. The Signal newsroom (the outlet itself, for readers and Google News)
- Every member story publishes as an article in The Signal at `danzstak.com/signal/<id>`: headline, date, dateline (city), body, photo, links, the act's EPK link, "Published by The Signal". A member can publish to The Signal without paying for the wire; the wire (Part 3) is the paid step that sends it to outside outlets. Indexable, `NewsArticle` JSON-LD matching the visible text, a link preview that shows the photo and headline (run the link-preview tests: previews are locked).
- The Signal's front page (`danzstak.com/signal`) lists the latest stories, newest first, with genre and region sections, an RSS feed, an About page (who publishes it, how stories get in, corrections) and a contact page. Public, signed out, translated. Mix shows a Signal story in the 20% slot rotation only if the owner adds it to that rotation later. The member can take their page down at any time (Delete everywhere rules).
- Google News eligibility (clear dates, bylines, contact page, no duplicate thin pages) is checked against Google's current publisher guidelines in the PR, with the date of the page read.

### Part 4c. Google finds The Signal and every article (owner 9 Dec: "have google find the signal portal", "for writers to distribute their articles")
Every article a member or writer publishes must be findable on Google within days, and the front page must rank for its own name.
- **Sitemaps:** `danzstak.com/signal` is in `sitemap.xml` (done 9 Dec). Add a **news sitemap** at `danzstak.com/signal/sitemap.xml` (Amplify 200 rewrite to an Auth API route, like the article pages, so it stays on danzstak.com): every published article of the last 2 days in Google News sitemap form (`news:publication` "The Signal by DanzStak", language, publication date, title) plus a normal sitemap of every live article, section, issue and act page (index file if over 1,000). Taken-down articles leave it at once. Add `Sitemap: https://danzstak.com/signal/sitemap.xml` to `robots.txt` in the same PR (never before the route answers).
- **Each article page:** its own canonical address, `index,follow`, `NewsArticle` data matching the visible text (headline, author = the member or writer, publisher = The Signal by DanzStak with its logo, datePublished/dateModified, a 1200px+ image), `hreflang` links to each translation (Part 3b), an RSS feed link. Signed-out readers see the whole article (never a sign-in wall).
- **Ping on publish:** when an article is published or taken down, the sitemap's last-modified changes; no paid indexing service.
- **Search Console (owner, once; spec 50 step 1):** add the property `danzstak.com` in Google Search Console, prove it with the DNS TXT record Google gives (Claude adds it to Route 53 on the owner's word; Zoho MX untouched), then submit `https://danzstak.com/sitemap.xml` and `https://danzstak.com/signal/sitemap.xml`. Claude can do the clicks in the owner's Chrome if he asks. Google News: no application (Google picks sites itself); the About, Contact and corrections pages and clear bylines and dates are what it reads.
- **Translated articles are on Google too** (owner 9 Dec: "this should also go into the google search translated articles", "writers can submit their articles and the signal will translate for international exposure"): every article is translated once into the zine's main languages (en, it, fr, es, de, pt, ja at least, plus any language of an outlet it was sent to; Part 3b's faithful translation and checks), and each translation is its own public page `danzstak.com/signal/<id>/<lang>` with its own `NewsArticle` data (`inLanguage`), a translated title and description, the label "Translated from <language> by The Signal" and a link to the original, `index,follow`, and a self-canonical (a translation is not a duplicate of the original; the original is `x-default`). Every version lists all the others with `hreflang`. The sitemap lists every language version with `xhtml:link` alternates; the news sitemap lists each translation with its own `news:language`. A reader in Italy who searches in Italian finds the Italian page. Translations are free for every member's article (no per-language charge); a translation that fails its checks is not published and the original stays. Taking the article down takes every translation down with it.
- **Writers distribute and Google indexes the same article** (owner: "for writers to distribute their articles"): publishing puts it on Google through the sitemap; Send to outlets (Part 7) puts it in outlets' inboxes, translated (Part 3b). One article, one address, both ways.
- Checks: the sitemap lists a new article within a minute and drops a taken-down one; it validates against the sitemap and news-sitemap schemas; robots.txt allows /signal and lists the sitemap; an article page has canonical, index,follow and NewsArticle matching its text; a signed-out fetch gets the full article.

### Part 4b. The Signal gathers members' newsletters, and fans can subscribe
Owner 9 Dec: "kinda a newletter agrigator", then "yes".
- **Newsletters on the front page:** The Signal's front page and its genre and region sections also list every newsletter whose writer left it public. The existing "Also post it in Mix" switch decides it (one switch, same meaning: public on DanzStak). Each shows **the act's logo** (the published EPK's public logo, its display copy; else the act's name in its EPK look's display type), the act, subject, preview line and first picture, and opens the existing web copy (`news.html`, `GET /fans/view/<artist>/<id>`, no fan's address or unsubscribe link). Reuse the `news-mix` records; no second store. Newest first, one per act per section, never ranked by engagement. Taking it off Mix takes it off The Signal.
- **The fan digest (free, opt-in):** anyone can subscribe to **The Signal weekly** on the front page: pick genres and cities (or "everywhere"), language, then confirm by email (double opt-in, 48 h link, nothing sent before). Once a week one email: the public newsletters and stories of that week in their genres and cities, newest first, one per act, at most 12. Acts the reader already gets emails from are left out. Each item leads with the act's logo (same rule as the front page) and has the act's own **Get <act>'s emails** link, which joins that artist's fan list in one tap through the existing fan-list confirm flow.
- **Sending:** the newsletter sender's machinery (batches, lease, cursor, SES events, the brake at 5% bounces or 1 complaint per 1,000), from "The Signal by DanzStak" <signal@danzstak.com>, List-Unsubscribe and One-Click headers, a manage link (genres, cities, pause, leave). Subscriber addresses keyed by HMAC as in `fan-list.mjs`; never shown, exported or sold; the ops page sees counts only.
- **Opt-in from newsletters (owner 9 Dec: "should make the news letter with an opt in to the agregator"):** every newsletter DanzStak sends carries a "Get The Signal weekly" line with a one-tap link: the official DanzStak account's newsletter always (above its footer), and members' newsletters as one quiet line in the footer under the act's own links. The link opens the subscribe form with the reader's address filled in from a signed token (the token names the newsletter's list, never the address itself in the link); the reader still picks genres and cities and confirms by email (double opt-in). Joining the act's list never joins The Signal, and The Signal never joins anyone to an act's list without their own tap. The web copy (`news.html`) shows the same line. Counted on the ops page as Signal sign-ups by source "newsletter" (counts only). Built with the fan digest; until the digest is live the line is not shown.
- **Signed out:** the front page, sections and web copies are public; the subscribe form works signed out (confirm by email); a signed-in member subscribes in one tap with their account email.
- Translated (en/it/fr/es; the email in the reader's chosen language for its frame, each newsletter in its own language).
- Checks: an act with a logo shows it on its card, digest item and outlet update; an act without one shows its name, never a placeholder graphic; the logo download is the original file; a newsletter taken off Mix disappears from The Signal; a fan gets nothing before confirming; a digest never holds two items from one act or an act the reader already follows by email; unsubscribe works in one tap; the brake stops a fixture send; 320-430 and 1280, centre taps.

### Part 5. Results for the member
- Music HQ → Signal: each send with counts (delivered, opened the EPK link, replied) and the outlets that opened or replied; the press page's views; links to coverage the member adds by hand ("I got covered: add the link").
- Never an editor's personal address; never open-pixel tracking of individuals beyond the EPK link already used for venues.

### Part 6. The outlet's own page (owner 9 Dec: "need to make a page for outlets that become members how to manage the distribution of danzstak aggregator")
Every outlet that taps Yes gets its own page, **danzstak.com/signal/outlet**, titled **Your news channel** (owner 9 Dec: "to manage their channel of news"): one place to tune and run the stream of news it gets from DanzStak. It is the outlet's **portal to The Signal** (owner 9 Dec: "so its like a portal to the signal"). Its header carries **The Signal** masthead and a link to **The Signal zine**, DanzStak's own online magazine at danzstak.com/signal (owner 9 Dec: "the portal should also have a link to the signal danzstaks own online zine"), and the zine's footer has "Outlets: your portal" back to it. Every Signal email to an outlet links both: Manage (the portal) and Read The Signal (the zine). It is built right after the invite (queue row SIGNAL-INVITE, step 4).
- **Getting in, no password:** the Yes button in the invite opens it directly (Part 2); after that, every email from The Signal carries a "Manage" link, and the page has "Email me a sign-in link" (a one-time link, 30 minutes, to the outlet's joined address). An editor who is also a DanzStak member can link the outlet to their account and open it from Menu. Up to 5 colleagues can be added by email (each confirms by their own link) and removed.
- **What we send you:** genres, regions, languages, kinds of news (new release · tour and shows · video · interview available · premiere available), and how often: **each story as it comes**, **daily digest** or **weekly digest** (default). Pause for a date range (a holiday), or Leave (one tap, the address is suppressed).
- **Your inbox:** every story The Signal sent, newest first, searchable by genre and town, each opening the artist's public EPK, press photos and links. Per story: **Save**, **Not for us**, and **Reply to the artist**, which goes into the artist's SYNC booking thread the way a venue's reply does (the artist never sees the outlet's address unless the outlet writes it). "Request interview" and "Request premiere" are one tap each and arrive in the artist's thread as that request.
- **Choose what to publish (owner 9 Dec: "they should be able to choose what article to publish"):** every story in the inbox has **Publish this**. The outlet picks only the stories it wants; nothing is ever published on their behalf. Publish this opens the story ready to run: headline, the article text (editable, copy in one tap), press photos to download at full size with credits, the artist's links, and an embed card (copy-paste HTML) that shows the story with its photo and links to the artist's EPK. After running it, the outlet pastes the link of their article (or taps "Running it soon"). The story then shows **Published by <outlet>** with that link in the artist's results (Part 5) and on the story's page in The Signal zine; the outlet's portal keeps a **Published** list. A story the outlet picks can't be changed by the artist afterwards without a note to the outlet ("updated by the artist").
- **Your outlet on DanzStak:** name, logo, website, what you cover (genres, regions, kinds), how you like submissions, a short note to artists ("No attachments; we review weekly"). Members see this card when they choose Press in a send (Part 3), so they know who they are reaching. Nothing private on it.
- **Your numbers (counts only):** stories received this month, opened, saved, replied, and which genres you got most. Never which other outlets got the same story.
- **Rules:** an outlet page sees only what was sent to that outlet and public EPKs; never members' private data, never other outlets. Every change is the outlet's own (no one at DanzStak changes an outlet's settings except Leave on a complaint). Translated (en/it/fr/es; de for outlets that joined through their form).
- **Checks:** the sign-in link works once and expires; a colleague removed loses access at once; Leave suppresses the address and stops every send; a reply lands in the right artist's thread; an outlet never sees another outlet's inbox (tested with two fixtures); 320-1280px, centre taps.

### Part 7. The writers' portal (owner 9 Dec: "need to also make a portal for writers to submit")
Writers (journalists, bloggers, essayists, poets, fiction writers, photographers, zine writers) send their own work to The Signal zine (Part 4). **Any kind of article** (owner 9 Dec: "the signal is a online zine and a aggregator it dont care what type of article"): music, arts, culture, scene news, essays, opinion, fiction, poetry, photo stories, anything an editor would run; music is not required. The only limits are the house rules (own work, no hate, no harassment, nothing illegal, no sexual content involving minors, no ads posing as articles). It uses the writer badge of spec 42; one approval, one badge, for News and The Signal.
- **Where:** danzstak.com/signal/write, linked from The Signal's front page ("Write for The Signal"), its About page and Menu → News. Translated (it/fr/es).
- **Every member has the portal** (owner 9 Dec: "every member has access to the portal"): no application and no approval to get in. Any DanzStak member opens danzstak.com/signal/write (and Menu → The Signal → Write) and can draft, preview, submit to the zine and send on the wire. On their first submission they tick three boxes once: the work I send is my own; I keep my copyright and give DanzStak permission to show it until I take it down; I'll say when I was given anything (free tickets, records, pay). The **Writer badge** (spec 42) is optional: a member who wants it adds their byline name, the outlet they write for and up to 5 links to past published work, and the owner or staff approve it on Admin → Writers; the badge shows on their byline and puts their reviews in Mix's review turn, nothing more. **The zine is DanzStak members only** (owner 9 Dec: "the signal is just danzstak members"): there is no outside sign-in for writers; outlets stay outside (Part 6).
- **Submit:** kind (news, review, interview, feature, essay, opinion, fiction, poetry, photo story, other), a section (music, arts, film, books, culture, tech, life, other; the writer may add their own tag), headline, the text (2,000 words at most, links work), up to 12 photos (their own, with credit; the same rights tick; never audio files), the acts, artists or members it is about if any (search DanzStak and tag them; anyone not on DanzStak by name and link), the date and place of an event if any, and any disclosure. Save as draft, Preview exactly as it will look, then Send to the editor.
- **Editor's desk (Admin → Signal desk):** submissions oldest first; Publish, Ask for changes (a note back to the writer), or Decline with a reason. The editor may fix typos and headlines only, and the writer sees every change; nothing is published without the editor's tap. Before publish: tagged acts exist, photos have credit, no other site's article copied (a quote of 25 words or fewer with its source is fine), the disclosure shown when given.
- **Published:** the article on The Signal (Part 4 article page, NewsArticle with the writer as author), a byline linking to the writer's own page (bio, photo, outlet, links, every article), and a "Reviewed in The Signal" line on each tagged act's results (the artist is told and can reply in the comments, never edit). Reviews also take the review turn in Mix (spec 42, different writers in rotation). Outlets that joined The Signal see writers' articles in their inbox too (Part 6) and can choose to publish them, byline kept.
- **Send it on the wire (owner 9 Dec: "the writers portal should have the aggregation built in to send"):** once the editor publishes, the writer's portal shows **Send to outlets** on that article: the same wire as members' news (Part 3), built in, no second system. The writer picks Radio, Press or Everywhere that fits; the screen shows how many joined outlets match the article's genres and region (real count), previews exactly what each outlet gets (headline, the article, photos with credits, the byline, the writer's outlet, the tagged acts' EPK links), and sends on a second tap. Outlets get it in their inbox and email (by their own settings), can **Publish this** (Part 6) with the writer's byline kept, or **Reply to the writer** (lands in the writer's SYNC). Results per article: sent to, opened, saved, published by (with the outlets' links), replies: counts and outlet names only. Same rules as the member wire: only joined outlets, never a scraped address, the brake, the suppression list, one send per article (a big edit can go again once, after the editor). Price: the same as a member's send until the owner decides otherwise (open question 6).
- **Outlets that pay writers (owner 9 Dec: "also try and find the online zines that pay for articles"):** the writer's portal has a **Get paid to write** list: outlets (magazines, zines, sites) that pay for freelance writing of any kind (music, arts, culture, essays, fiction, poetry and the rest), filtered by the writer's kinds, sections and region, each with its pitch page, what it takes (reviews, features, news, essays), and its rate **only as its own pitch guide states it** with the page and the date read ("£75 an essay, from their pitch page, read 9 Dec"); "rate not published" otherwise. Third-party "who pays" lists and payment reports are leads only, never shown as fact. Sigmund finds them (Part 1b, kind `pays-writers`: search "write for us", "pitch guide", "contributor guidelines" by kind, section and country; read the outlet's own page with the guarded reader) and re-checks each every 30 days; a page that no longer offers paid work drops off. The writer pitches the outlet themselves (Pitch opens their own email with a short pre-filled pitch from the article, or the outlet's form); DanzStak never pitches for them and takes no cut. Volunteer zines can be shown in a separate "Unpaid, for the love of it" fold, never mixed in.
  - **They feed the aggregator too (owner 9 Dec: "if danzstak could find zines that pay writers would benefit the aggregator"):** every outlet Sigmund finds for this list is also an outlet candidate for The Signal (Part 1b, same record, `paysWriters: true` with the pitch page and the stated rate), verified on its own site and invited like any other (Part 2). **Every verified outlet is invited, paying or not** (owner 9 Dec: "invite all just put the paying zines in their own category"): paying outlets are not invited first; they sit in their own category, **Pays for articles**, in the outlet list, the wire's outlet picker, members' results and the writers' list. In their portal (Part 6) each article from a writer has **Commission this writer** next to Publish this: it opens the writer's SYNC thread with the outlet's offer (piece, words, fee, deadline, as the outlet writes it). The outlet and the writer agree and pay each other directly; DanzStak takes no cut and holds no money, ever (owner 9 Dec, asked whether to charge for commissions: "they paid already"). An outlet that joined and pays for articles shows on the writers' list as "On The Signal" so writers know their work can reach it without a cold pitch.
  - **Submission databases (owner 9 Dec: "there are many submission portals duotrope.com", "and others", thegrinder.diabolicalplots.com "is another"):** Duotrope, The Grinder (Diabolical Plots), LitWorth, Chill Subs, Who Pays Writers, Freedom With Writing, Authors Publish and the like are leads, used the same way as the Indie Bible (Part 1c): the owner (or staff) may paste outlet **names** from them, and Sigmund keeps only what each outlet's own site says. Their listings, rates, statistics and descriptions are never copied, stored or shown, and they are never read by a bot (Duotrope's terms forbid sharing, publishing or compiling any part of it and automated retrieval; The Grinder is "All Rights Reserved" with no permission to reuse; check each one's terms the same way before using it). The portal's list ends with one line, "More places to find calls for writers", linking to those sites for the writer to use themselves (some charge their own subscription). An outlet's own submission page on a submission manager (its Submittable or Duosuma form) counts as its own page and is linked as the place to pitch.
- **Under $50 for hundreds of zines, tracked** (owner 9 Dec: "an underground writer should be able to send their article to 100s of zines worldwide for under $50", "and a way to track it in their dashboard"; "catering to underground music and arts"): a writer's send costs the same as a member's ($31.74 all-in, never over $50), goes to every joined zine and outlet that matches, worldwide and translated (Part 3b), and shows on the same distribution dashboard as members' sends (Part 5 and Owner additions B: sent, delivered, opened, read, published with a link, one row per outlet), in the writer's portal under each article.
- **The writer's portal:** my drafts, sent, changes asked, published (views and taps: counts only), declined with the reason; Take down any of my articles (gone everywhere on DanzStak, Delete everywhere rules); edit a published article (shown as updated with the date; a big change goes back to the editor).
- **Not here yet:** paying writers (open question for the owner), photographers' accreditation for shows.
- Checks: a signed-out visitor can't submit (server); any member can, after the three ticks; the badge only after approval; a submission is never public before Publish; a writer sees only their own work; a declined or taken-down article returns 404; the byline and disclosure show; the form and portal at 320-1280 in en and it, centre taps.

### Part 8. Everyone in one place (owner 9 Dec: "need to get all the promoters & publishing outlets along with the bands together in one place", "all the writers and publishers together and bands and music guys", "find all these contacts and invite them")
**Why it matters** (owner: "there is no true writers portal out there", "a writers portal that sends out articles as well as its own published zine is different"): no one else puts the people who make the work (bands, DJs, writers, photographers) in the same place as the people who book and publish it (promoters, clubs, outlets, zines, labels, publishers, radio), with a zine and a wire between them. That is The Signal's pitch on every page and invite.
- **One directory, many kinds:** the knowledge base (spec 54) and "Our assets" (spec 49 Part 6) already hold clubs, promoters, outlets, radio and record stores. Add the kinds `label`, `publisher` (music and book publishers, zines that print), `writer-network` (writers' groups, collectives) and `paying-outlet` (Part 7), each counted on Our assets.
- **Sigmund finds them all**, the same way as outlets (Part 1b): web search plus the organisation's own site, only what that site says, re-checked every 30 days, candidates the job verifies. Never a scraped list, a bought list, a submission database's listings (Part 7) or the Indie Bible's contents.
- **Invite them all, automatically** (owner: "find all these contacts and invite them"): every verified organisation gets one Yes/No invite like the outlets (Part 2), worded for its kind ("Book bands from DanzStak", "Get news and articles from independent artists and writers", "Find writers"), on the same daily ramp and brake, from signal.danzstak.com. Yes opens the portal for its kind (outlets: Part 6; promoters and clubs: their DanzStak venue/promoter page and booking inbox; labels and publishers: an account with the artists and writers they follow).
- **People, not just organisations:** bands, DJs, writers and photographers are people, so they are never cold-emailed from a found address (EU and UK law needs their consent; Gmail and Yahoo treat it as spam). They come in through members' own invites (Invite friends, the share links, SYNC invites), the Christmas card list's "Yes, keep me posted" taps, the public pages (EPK, The Signal, the writers' portal's "Write for The Signal" link) and the growth plan. An act's published **booking agency** or **management company** is an organisation and gets the normal invite.
- **Compliance as Part 2:** only an address the organisation publishes for that purpose, the page and date kept, one invite ever, no reply = no more mail, the shared suppression list, Germany and Austria by form only, the brake.
- Checks: a person's address (a personal name at a free mail provider, or a page that is a person's) is never invited; each kind's invite has its own wording and the same two buttons; the daily ramp covers all kinds together (one cap, not one per kind).

### Part 9. The Signal is a pressroom (owner 12 Dec 2026: "the signal should be like a pressroom mentality and get the news and distribute other news")

The Signal works like a news agency's pressroom, not only a paid send button. News comes in from everywhere, the desk checks it, The Signal publishes it as a wire story with its source credited, and the wire carries it out to the outlets that joined. The wire carries news The Signal picks itself as well as news someone paid to send. That is what makes joining worth it for an outlet, and an outlet that reads the wire every day is an outlet a paid send reaches.

1. **News in (the intake desk).** One list, Admin → The Signal → Desk, holds everything that comes in, newest first:
   - members' sends (Part 3) and guest sends (queue row SIGNAL-OPEN);
   - **press releases emailed in to press@danzstak.com** (owner 12 Dec 2026: "should be press@danzstak.com make that email address", "anybody can send press to that email and we can publish it in the signal"). press@ is an alias on the support@ mailbox in Zoho (made 12 Dec by Claude through the Zoho connector; the Zoho MX is unchanged). The desk pulls the mail sent to press@ through the Ops inbox's Zoho route (queue row OPS-INBOX) every 15 minutes and when the desk opens; it replaces the `news@reply.danzstak.com` idea. The email and its attachments (10 MB at most) are kept in the private bucket and the desk shows the sender's organisation, the headline and the date. Nothing emailed in is ever published or sent by itself, and the sender gets no automatic reply (a reply to a forged sender would be spam). No catch-all address: it would collect spam sent to every guessed name at danzstak.com;
   - **the "Send us your news" form** at danzstak.com/signal/news (owner 12 Dec 2026: "could even make a form submition"), for anyone, with no account: name, organisation, email, headline, the release (typed, or a PDF or DOCX of 5 MB at most), a link, one photo if they want (5 MB, with "I have the right to use this photo"), genres, region, language, and "I have the right to share this release". The email address gets one confirm link and the item reaches the desk only after it is tapped. A hidden honeypot field and limits (3 a day per email address, 20 a day per connection) keep bots out. Free to send in; publishing on The Signal is the desk's choice, and a paid send to the outlets stays SIGNAL-OPEN (the form's thank-you page links to it). Queue row SIGNAL-NEWSIN;
   - **joined outlets filing their own stories** (a two-way wire): the outlet's page (Part 6) gets **File a story** with a headline, a two-line summary, the link to the story on the outlet's own site, genres, region and language;
   - **headlines from the scene's own feeds** (`data/signal-feeds.json`, the joined outlets' RSS, as menu News already reads them, spec 42): the headline, the outlet's name and the link only;
   - **DanzStak's own news:** booked gigs, in-stores and radio spots with "Announce on DanzStak" on (scene news, F15i), DanzStak's weekly update (Part 4d), and the stories Claude writes at the daily news desk (point 6).
2. **The desk checks everything before it goes anywhere.** Each item has one status: incoming → checked → published → on the wire, or held or rejected with a one-line reason. Sigmund checks every item: spam or a sales pitch, a claim the release can't back, no source link, a private person's email, phone or home address, a copy of someone else's article, the wrong language, a repeat of an item already on the desk. Anything Sigmund flags waits for the owner, or an editor the owner names. Paid sends keep their own Part 3 flow and add only this check.
3. **Publish on The Signal.** A checked item becomes a story at danzstak.com/signal with the wire dateline ("SAN FRANCISCO, Dec. 12, 2026 /The Signal/ —") and its source on top, so a reader always knows what it is:
   - "Press release from <organisation>" for a release, member's, guest's or emailed (never dressed up as a news story);
   - "Filed by <outlet>" for an outlet's story, with its link;
   - "The Signal" for a story DanzStak writes.
   Google News rules (Part 4c) and RSS (D) apply to all of them.
4. **News out (the wire).** Checked items go to the joined outlets that match by genre, region and language, translated (Part 3b):
   - **Paid sends** (members and guests) go out at once, as priced today (Signal 100/300/1,000).
   - **The Signal's own picks** go out free in a **daily wire** email to joined outlets, the way a news agency sends its day's list: each item is the headline, two lines and the link to the full story on The Signal. Picks are news, not adverts: a big booking, a release a scene is waiting for, an outlet's scoop, DanzStak's own news. A paid send is never left out of the daily wire to sell more sends, and a pick is never sold.
   - **Other outlets' stories** travel as the headline, two lines, the outlet's name and the link to its own site, unless that outlet ticked **"The Signal may carry our full stories"** on its page. Only then does the full text go out, with the outlet credited on top and its link as the original. A full article is never copied without that tick.
   - **Each outlet chooses** on its page what it gets (paid releases, The Signal's picks, other outlets' stories), for which genres and regions, and how often: each item as it comes, the daily wire, or a weekly wire.
   - Corrections: a corrected story shows "Correction" with the date, and every outlet that received the item gets one short correction note.
5. **Track the pickups.** Every story's page in Admin shows where it went and who ran it, the same way the launch release is graded (publisher, mirror, no answer: queue row OPS-PRESS). An outlet that runs Signal stories rises in the daily wire's order; one that never opens a wire email in 60 days moves to the weekly wire; a bounce or unsubscribe stops it, as today.
6. **Who works the desk.** Claude runs the **daily news desk** (a scheduled task): reads the intake, writes The Signal's own stories from DanzStak's scene news and checked releases, picks the day's wire items and reports the counts to the owner. Code builds the desk, the inbound address, File a story, the full-story tick and the daily wire; Claude writes the words (CLAUDE.md section 4). Until the desk is built, Claude publishes through SIGNAL-OFFICIAL.
7. **Rules that don't bend:** outlets opt in (one invitation each, double opt-in, one-click unsubscribe); nothing goes to a scraped list; the brake; never Germany or Austria by email; no private person's contact details anywhere; nothing copied in full from another outlet without its tick; a press release is always labelled as one.

Checks: an emailed release lands on the desk as incoming and can't be published until it is checked; an outlet without the full-story tick only ever gets headline, two lines and link; the daily wire lists only checked items; a correction reaches every outlet that got the original; a non-owner can't open the desk.

Build order (queue row SIGNAL-PRESSROOM): (a) the desk statuses and Admin → The Signal → Desk over the sends and feeds that exist; (b) the inbound news address; (c) the outlet's File a story and the full-story tick; (d) the daily and weekly wire emails; (e) pickups on each story.

### Part 10. Every tool a digital newsroom has (owner 12 Dec 2026: "all the tools a digital news room has we need", "we want to cast a wide net and hit a home run", "monitor the outlets and see who really publish the press release", "soo it a real press release distribution")

The Signal has to do everything the big wires' online newsrooms do for a company, done DanzStak's way:
- outlets opt in, and nothing goes to a scraped list;
- a press release is always labelled as one;
- pickup is measured, never promised.

Most of the pieces are already in this spec. This part lists every newsroom tool, where it already lives, and specifies the ones that are new. Queue rows: **PRESS-PICKUP** (point 11, first) and **SIGNAL-NEWSROOM** (the rest, one PR each).

| # | Tool | Where |
|---|---|---|
| 1 | Release writer in the standard format | Part 3, plus new templates and checks (point 1) |
| 2 | Embargo ("FOR RELEASE" at a set time) | new (point 2) |
| 3 | Newsroom page per publisher, archive and search | Part 4, plus new (point 3) |
| 4 | Media kit (logos, photos, fact sheet, boilerplate) | new; members' kits come from the EPK (point 4) |
| 5 | Photos and video with captions, credits and alt text | Part 3 photo, plus new rules (point 5) |
| 6 | Journalists' press pass (beats, embargoed previews) | new; answers open question 2 (point 6) |
| 7 | Anyone can subscribe to a publisher's releases | RSS (D) and the fan digest (4b), plus new email alerts (point 7) |
| 8 | Targeting by genre, region and language, translated | Parts 3 and 3b; new: arrives at 8–10 AM in the outlet's own time zone (point 8) |
| 9 | Syndication: news apps and search, the wide net | Part 4c Google News, plus new (point 9) |
| 10 | A tracked link per outlet | new (point 10) |
| 11 | Automatic pickup monitoring | OPS-PRESS reads it; new job PRESS-PICKUP (point 11) |
| 12 | Coverage report for each release | OPS-PRESS and MEMBER-DASH (b), plus export (point 12) |
| 13 | Mentions: "you were written about" | new (point 13) |
| 14 | Media inbox and replies | OPS-INBOX, PRESS-REPLIES |
| 15 | Desk, approvals, corrections | Part 9; new: version history (point 15) |
| 16 | Editorial calendar | new (point 16) |
| 17 | Media database (outlets, beats, activity, grades) | DANZSTAK-VenueDirectory outlet rows; PRESS-PICKUP fills the activity (point 17) |

1. **Release writer, standard format (owner 12 Dec 2026: "for a press release to make it past the wire it must have these things", with the wire services' list of mandatory parts).** Every release has these parts, in this order, and Send stays off until all of them are there. Owner, same day: "just make sure that all press release from the signal follow guidline to cross the wire", "or it doesnt go out". So this covers every release sent through The Signal: members', writers', non-members' and DanzStak's own. The send route checks the nine parts on the server and refuses a release that misses any of them (409, naming the missing parts), whatever the page shows; no admin, owner or script path skips it:
   1. **Release timing** at the top: FOR IMMEDIATE RELEASE, or FOR RELEASE with an exact date, time and time zone (point 2).
   2. **Headline:** factual, under 100 characters (about 10 words), an active verb, the company or brand named. No exclamation points, no all capitals, no hype words.
   3. **Dateline** opening the first paragraph: the city, and the state or country where the news comes from, then the date ("SAN FRANCISCO, Dec. 12, 2026 /The Signal/ —").
   4. **Lead:** the who, what, when, where and why in the first 50–75 words.
   5. **Body:** objective copy, facts only.
   6. **At least one attributed quote** from a named person: an executive, founder or relevant stakeholder. It gives their full name and title, and adds a view rather than repeating facts. The person named approves their quote before Send; the writer ticks "<name> approved this quote".
   7. **Boilerplate:** "About <company>" at the end of the body, under 100 words, saying what the organisation does and linking to its main website. It is kept once per publisher and inserted by itself.
   8. **Verified media contact:** a real person's full name, email address and phone number, so wire editors and reporters can check the story. The phone gets a one-time code check and the email a confirm link before the first send. It appears only inside the release, never in the newsroom page's metadata or any feed.
   9. **End mark:** ### centred at the very bottom.

   Also:
   - **Templates by kind:** new release, tour, booked show, signing, festival line-up, award, partnership, company news.
   - **Format check before Send.** It checks the nine parts above (headline length and words, lead length and the five Ws, quote with name and title, boilerplate length and link, contact with name, email and phone), plus that every link works and every photo has alt text. It names what is missing and never rewrites the words by itself.
2. **Embargo.**
   - **The release time.** A release can be "FOR RELEASE Thu, Dec. 24, 2026, 9:00 AM PT" instead of FOR IMMEDIATE RELEASE.
   - **Before that time:**
     - joined outlets and press-pass holders get it with "Embargoed until …" at the top, in red;
     - the public page, RSS item and sitemap entry don't exist;
     - each recipient gets an embargoed preview link (its own token, `noindex`).
   - **At that time**, the page and feeds go live by themselves.
   - **If an outlet publishes early** (PRESS-PICKUP finds it), its grade notes "broke the embargo".
   - **Pickup checks** count from the release's own date, 3 and 7 days after (KNOWLEDGE-BASE).
3. **Newsroom page per publisher.**
   - **The page:** `danzstak.com/signal/from/<handle>` lists every release and story from one member, outlet or DanzStak itself, newest first, with filters by year and kind, and the publisher's media kit (point 4) and contact.
   - **DanzStak's own** is `danzstak.com/press`, which redirects there.
   - **Search on The Signal** covers every story and release by words, publisher, genre, region, language and year.
   - **Google News:** every page follows Part 4c.
4. **Media kit.**
   - **Contents:** logos (SVG, plus PNG for light and dark grounds), colours, a fact sheet (what it is, where it's based, when it started, links), the boilerplate, and press photos with caption, credit and a usage line.
   - **Download:** one tap downloads all of it as a zip, and each file shows its size.
   - **Sources:** a member's kit is built from their EPK's press files and photos, read from the EPK itself and never copied, so a change in the EPK shows up in the kit. DanzStak's kit follows the owner's rule for DanzStak's own releases: no founder name.
5. **Photos and video.**
   - **Photos:** up to 5 per release, each with a caption, credit and alt text, and the sender's tick "I have the right to use this photo".
   - **Video:** the publisher's own YouTube or Vimeo, as a link or embed.
   - **Music** is only ever a link; DanzStak hosts none.
6. **Press pass for journalists.**
   - **Signing up:** a writer, editor or radio host signs up for themselves at `danzstak.com/signal/press-pass` with the email at their outlet, which gets one confirm link.
   - **Approval:** if the email's domain is a joined outlet's own domain, the pass starts at once; otherwise the desk approves it.
   - **What a pass holder chooses:** beats (genres, regions, languages) and how often (each item, daily, weekly).
   - **What a pass holder gets:** embargoed previews, media kits, and releases straight to them, with one-click unsubscribe.
   - **Privacy:** nobody is ever added by DanzStak, and a pass holder's email is never shown to anyone.
   - **Open question 2:** the press pass is the recommended answer to "outlet accounts" (a login per person, tied to the outlet). The owner confirms before it is built.
7. **Subscribe to a publisher.** Anyone can tap "Get releases from <publisher>" (double opt-in, one-click unsubscribe, a monthly or each-release choice). This sits alongside the RSS feeds (D).
8. **Arrives in the morning.**
   - **Timing:** a send is held per outlet so it arrives between 8 and 10 AM in the outlet's own time zone (from its region), unless the sender picks "now". Embargoed sends go at once with the embargo line.
   - **Quiet days:** the calendar (point 16) shows quiet days. A send on one asks "send anyway?".
9. **Syndication: the wide net.**
   - **Feeds and news apps:** every Signal story is in the feeds that news apps and search engines read: Google News (Part 4c), Bing News (PubHub), Apple News (RSS), NewsNow, Feedly, Inoreader and Flipboard through RSS.
   - **Code** makes the feeds valid and adds a `/signal/feeds` page listing them.
   - **The owner** submits The Signal to each service once; Claude writes the steps.
   - **Free release-hosting sites** (PRLog, openPR, PR.com and the like): DanzStak's own releases get a public, indexed copy there, posted by Claude under accounts the owner creates. Members' releases go there only with their own tick. Those copies count as **mirror** pickups, never as **publisher**.
   - **A paid wire partner** stays the owner's decision (Owner additions E).
10. **A tracked link per outlet.**
    - **The link:** every release emailed to an outlet carries its links as `danzstak.com/s/<code>`. The code is random and different per release and outlet, and the redirect goes to the story on The Signal or the publisher's own page.
    - **What a click records:** the release, the outlet and the referring site's host. Nothing about the person: no IP beyond /24, no cookie.
    - **What it shows:** a click whose referrer is the outlet's own site, or another site, means someone ran the story with the link in it. PRESS-PICKUP then looks there first.
11. **Automatic pickup monitoring (queue row PRESS-PICKUP, first).**
    - **What becomes a daily job.** Claude ran this by hand on 12 Dec over the 396 outlets that got DanzStak's launch release. Each outlet's own public site was read for a published piece in three ways:
      - its home page, to find its RSS or Atom feeds and what it is built on;
      - its feeds;
      - its own site search: WordPress search feed `/?s=<term>&feed=rss2` or `/wp-json/wp/v2/posts?search=<term>`, Blogger `/feeds/posts/default?q=<term>`, Substack `/api/v1/archive?search=<term>`.

      A site search that ignores the term (it answers with its latest posts) never counts: the item's own text must contain the term.
    - **Results.** The manual run is recorded in PR SIGNAL-NEWSROOM's description. A daily job makes it steady.
    - **Build:**
      - **The job.** A scheduled Lambda (`DANZSTAK-Press-Pickup`, EventBridge, daily 14:00 UTC) for each open release (`ops#press#<id>` gains `releaseDate`, `terms`: the publisher's name, the headline and its translations, and `closesAt` = release date + 7 days). For each sent outlet it reads, in this order:
        1. its tracked-link hits;
        2. its feeds;
        3. its site search;
        4. once a week, a web search limited to its site (the Brave Search API the AI EPK already uses), only for outlets with no feed and no site search.
      - **A hit** is a page on the outlet's own site, published on or after the send date, whose text has a term. It writes `press-<id>-published` (`url`, `title`, `publishedAt`, `foundAt`, `foundBy`: link, feed, search or web) and sets `signalGrade` publisher. A copy on a paid or press-release site is graded **mirror**.
      - **Outlet facts,** kept on `outlet:<host>`, re-read weekly: `feedUrls`, `platform`, `searchMethod` and `lastPostAt` (the newest item in its feeds). These feed the media database (point 17).
      - **Check dates.** On release date + 3 days and + 7 days it writes the check summary into `ops#press#<id>`: `firstCheckAt`, `secondCheckAt`, `published`, `pickupPct`, `mirror`. Dashboards show "First check <date>" until then, never a bare 0.
      - **At + 7 days, outlets still silent:**
        - an outlet whose feed shows new posts since the send gets `ignored` ("Posted other stories, not this one");
        - an outlet with no posts since stays `silent` ("No new posts since <date>");
        - a bounce stays `dead`.
    - **Fetch rules:**
      - public pages only, https, `robots.txt` respected;
      - 15 s and 2 MB a page, at most 4 requests per outlet per run, 8 outlets at a time;
      - a user agent that names DanzStak's bot and links to `danzstak.com/signal/bot`, a page saying what it reads and how to opt out;
      - never a form, a login or a contact;
      - no email address or phone number is ever stored from a page.
    - **Checks:** `test-press-pickup.cjs` with fixture feeds and search answers:
      - a WordPress search feed with the term → a published row;
      - a search that ignores the term → nothing;
      - an item from before the send date → nothing;
      - a translated headline → matched;
      - `robots.txt` disallow → not read;
      - +3 and +7 summaries written once;
      - silent becomes ignored only with newer posts;
      - no address in any stored field.

      Also a deploy smoke check that the function exists and its schedule is enabled. Needs the Auth API deploy (the role gets read/write on those rows only).
    - **Until it is live**, Claude's scheduled monitor runs the same reads on 15, 19, 27 and 31 Dec.
12. **Coverage report.**
    - **Contents, per release:**
      - sent, delivered, bounced, Yes and No;
      - link clicks by outlet (point 10);
      - pickups, each with outlet, headline, link, date and how it was found;
      - mirror copies;
      - pickups by language and region;
      - the +3 and +7 day checks.
    - **Where:** the owner sees it in OPS-PRESS, and the sender sees their own in MEMBER-DASH (b).
    - **Export:** "Download report" gives a PDF and a CSV, never any outlet's email.
13. **Mentions.**
    - **What it watches:** the same feeds PRESS-PICKUP reads are also checked for each member's act name, and for DanzStak.
    - **Who gets it:** a member turns on "Tell me when I'm written about" (off by default) and gets "<Outlet> wrote about you" with the link, in their notifications and dashboard.
    - **Matching:** only their own act name and its saved aliases; a common word as a name needs a second word from their EPK (city or genre) in the same item.
15. **Version history.** Every story keeps its versions. A correction shows "Correction, <date>" and goes to everyone who got the original (Part 9).
16. **Editorial calendar.**
    - **Where:** Admin → The Signal → Calendar.
    - **What it shows:**
      - scheduled and embargoed releases;
      - the monthly issue (spec 58);
      - DanzStak's weekly update (4d);
      - the +3 and +7 check dates of open releases;
      - quiet days by region (point 8).
17. **Media database.**
    - **Outlet profile,** on Admin → The Signal → Outlets:
      - beats (genres, sections);
      - region and language;
      - feed and platform;
      - the last post date ("active" = posted in the last 90 days);
      - pickups so far;
      - the grade;
      - Yes, No or invited.
    - **Who fills it:** Claude keeps the rows (CLAUDE.md section 4), and PRESS-PICKUP fills the activity facts.

**Rules that don't bend** (on top of Part 9's):
- **Contact and consent:** no scraped or bought lists; journalists only sign themselves up; role addresses only for outlets.
- **Labelling and honesty:**
  - a press release is always labelled as one;
  - pickup is measured, never promised;
  - mirror copies are never counted as publishers;
  - no email address in any report, export or log.
- **Sending:** the brake applies, and never Germany or Austria by email.
- **Language:** words in it/fr/es.

**Build order (queue row SIGNAL-NEWSROOM, one PR each, after PRESS-PICKUP):**
- (a) tracked links per outlet (point 10);
- (b) embargo, templates and the format check (points 1 and 2);
- (c) newsroom page per publisher, media kit, archive and search (points 3–5);
- (d) the coverage report export and mentions (points 12 and 13);
- (e) feeds page and syndication readiness, morning arrival, calendar and version history (points 8, 9, 15 and 16);
- (f) the press pass (point 6), after the owner confirms open question 2.


#### Article types and the press format (owner 12 Dec 2026)

Owner: "the newsroom is for press release and it cant be a press release unless it follows strict formating. all other distribution can be called what ever they want"; then, correcting: "the signal will distribute prettyh much any tuype of article but a press release ahs to follow the format"; "that how you get published by following the rules"; "there is difference from a news article and a press release".

- **The Signal distributes almost any article type** (news, feature, announcement, review, interview, tour or release news, event listing, opinion) through the same wire, outlets, feeds and pickup checks.
- **Each item carries its type.** Only the type **Press release** must pass the strict format: release timing, a factual headline, the dateline, the five Ws, an objective body, an approved quote from a named person, boilerplate under 100 words, a verified media contact, ###. Otherwise the server answers **409 naming what's missing** and never rewrites anything.
- **"Press release" is a reserved label in every language** (comunicato stampa, communiqué de presse, nota de prensa, persbericht, pressmeddelande, informacja prasowa, tisková zpráva…): in the item type, the subject, the page and the RSS item. When a member types it on something else, their text is kept, it is not put through the newsroom, and one line shows: "Only a release that passes the press format goes out as a press release. Check it as a press release →".
- **Definitions** (used by the type picker and the check):
  - **Press release:** the subject's own official announcement (artist, label, venue, company), source material for journalists; strict format; labelled "Press release"; passes the check or doesn't go out.
  - **News article:** reporting by a writer in a journalist's voice, third person, byline and dateline, quotes from sources; no boilerplate or media-contact block; channel guardrails only.
  - Feature, review, interview, event listing, opinion: like news articles (byline and type shown, no press format).
- **Who wrote it shows on every item.** The byline is always shown; "From <member>" when the subject or their team wrote it. An item by the subject about their own announcement is a press release, so the format can't be gone around.
- Other types go out labelled as what they are, never as a press release, under the channel guardrails only (opt-in outlets, verified contacts, the brake, never Germany or Austria by email, the outlet's language).
- **Newsroom pages** (`/press`, `/signal/from/<handle>`) list a publisher's items with a type filter, press releases marked; the coverage report and pickup work for every type.
- **Tone:** the format check is the way to get published, not a gate. The checklist beside the editor opens "Outlets publish releases that follow the press format" and ticks each part off as it is done.
- In the member's Control Panel (spec 60), **Press releases** is its own panel (the newsroom and each release's results); every other distribution shows under the name the member gave it.

### Part 11. The Signal is to independent music what IndieWire is to independent film (owner 14 Dec 2026: "The Signal could be like an indiewire", sent with Presscloud's page "Reach IndieWire with your press release")

**What the owner pointed at.** The page he sent (presscloud.ai/en-US/media/indiewire, read 14 Dec 2026) describes IndieWire as "a leading entertainment news outlet focused on independent film and the broader creative industry, covering areas such as film, festivals, awards, industry analysis, and filmmaking tools", read by "filmmakers, industry professionals, and film enthusiasts". indiewire.com's robots.txt shuts out Anthropic's crawler, so IndieWire's own pages were not read. The Presscloud page itself is a public profile of one outlet, laid out as:
- what the outlet covers;
- its desks and beats;
- how to pitch it, with a pitch checklist;
- an FAQ;
- related outlets;
- a button to send it a release through Presscloud.

The plan has two halves:
- **A.** The Signal becomes the outlet publicists pitch for independent music.
- **B.** The Signal's wire gets public outlet pages like Presscloud's.

Parts 4, 9 and 10 already hold most of the machinery (the newsroom, the desk, press@ and the form, the media database), so this part adds only what is new.

**A. The trade paper of independent music**

The Signal is a daily paper for the people who make independent music happen, and for the fans who follow them:
- artists, labels, promoters, venues, radio and writers;
- fans who follow the scene.

The monthly issue (spec 58) stays as the package. The site publishes every day through Part 9's daily desk, and the front page leads with the newest news.

1. **Desks.** The sections become desks a publicist can aim a story at, each with a one-line beat.

   | Desk | Beat | Stories that land here today |
   | --- | --- | --- |
   | News | the scene and the business, as it happens | `news` |
   | New Music | releases, premieres, signings | `release` |
   | Tours & Shows | tours, booked shows, residencies, in-stores | `tour` |
   | Festivals (new) | line-ups, festival news, festival seasons | none yet |
   | Clubs & Nightlife (new) | venues opening, closing or changing hands; club nights | none yet |
   | Business (new) | labels, distribution, streaming pay, venue money, rights | none yet |
   | Tools (new) | how-tos for independent artists: booking, press, EPKs, release plans (DanzStak's own guides first) | none yet |
   | Watch | videos | `video` |
   | Newsletters | members' public newsletters | `newsletter` |
   | Voices | reviews, interviews, essays, opinion (Part 7 writers) | writers' articles |

   Rules for desks:
   - Every story carries one desk. A story with none goes to News.
   - The desk is not the article type ("Article types and the press format" above). A press release on the Festivals desk is still labelled "Press release".
   - Each desk gets:
     - its page, `danzstak.com/signal/desk/<desk>`;
     - an RSS feed;
     - an entry in the sitemap (Part 4c).
   - Spec 58's look and sticky nav stay; the nav lists the desks.

2. **Pitch The Signal.** A public page at `danzstak.com/signal/pitch`, the page a publicist looks for. It is linked from the About page, the footer and the "Send us your news" form (SIGNAL-NEWSIN). It holds:
   - what each desk covers (the table above);
   - what gets a story picked: lead with the news, say why it matters now, give one link and one photo you own, and use the press format for a press release;
   - where to send:
     - press@danzstak.com or the form, free, for the desk to consider;
     - the paid send (SIGNAL-OPEN) to reach outside outlets;
   - what happens next:
     - the desk checks everything (Part 9);
     - publishing is the desk's choice, and no reply is promised;
     - The Signal's picks are never sold;
     - a paid release is published labelled as a press release;
   - a short FAQ in our own words.

   Translated (it/fr/es), indexable, 44px targets, checked at 320/360/390/430px.

3. **Masthead and standards in the open** (what PR databases and Google News look for).
   - The About page (Part 4) gains:
     - who publishes The Signal (DanzStak);
     - the masthead: names only as the owner gives them, until then "The Signal desk";
     - the editorial standards:
       - press releases are labelled;
       - the corrections policy (Part 9);
       - what the desk checks;
       - no paid editorial;
     - how to reach the desk.
   - The `NewsMediaOrganization` data that `signal.mjs` already writes gains schema.org's `masthead`, `publishingPrinciples`, `correctionsPolicy`, `actionableFeedbackPolicy` and `ownershipFundingInfo`. Each points to a real section of the About page, and no property points to a page that doesn't exist.
4. **Not on Presscloud, Muck Rack or Cision** (owner 14 Dec 2026: "Don't use any of those services", then "I'm not saying any outside service but not those services"). The Signal is not signed up for, listed on or claimed in those. Any other PR database would be a new question for the owner. Publicists find The Signal through Pitch The Signal, Google and the outlets that carry it.
5. **Not copied.**
   - IndieWire: its name, logo, look and section names.
   - Presscloud: its words, page code and data. Its journalist counts and traffic estimates are not ours to show.

**B. Outlet pages, the way Presscloud profiles IndieWire**

6. **The page.** Every joined outlet that ticks **"List us on The Signal's outlet pages"** on its own page (Part 6; off until it ticks) gets a public page:
   - the address is `danzstak.com/signal/outlets/<slug>`, with the slug from its domain;
   - the title is "Reach <Outlet> with your news | The Signal by DanzStak".

   It shows:
   - name, logo and a link to its own website;
   - kind, and what it covers (the genres, regions, languages and kinds of news it chose);
   - how it likes to be pitched: its own words from "Your outlet on DanzStak" (Part 6), or else its submission page's link with the date it was read;
   - when it last posted, and the Signal stories it ran (measured by PRESS-PICKUP, each linked);
   - related outlets (same genre and region, joined and ticked only).
7. **The button.** "Send your news to <Outlet> and <N> more <genre> outlets" opens the send (Part 3, or SIGNAL-OPEN for guests).
   - `<N>` is the real joined count for that beat, the same number the send screen shows.
   - Under it: "Outlets choose what they run." Pickup is measured, never promised.
8. **Lists.** `danzstak.com/signal/outlets` has filters for genre, region, kind and language. There is one page per genre and region with at least 3 listed outlets ("Techno outlets in Europe", with the count).
   - Every page is in the sitemap.
   - A filter page under 3 outlets is `noindex`, so Google never sees thin pages.
9. **Never on these pages:**
   - a person's name, an email address or a phone number;
   - an outlet that hasn't joined: a page saying "reach X through The Signal" would be untrue;
   - a number DanzStak did not measure.
   An untick, Leave or a closed outlet takes the page down at once (410) and out of the sitemap.

**Checks:**
- an unjoined or unticked outlet gives 404, and an untick gives 410 within a minute;
- no "@" in any outlet page or list;
- the button's count equals the send screen's joined count for that beat;
- the sitemap holds ticked outlets and desk pages only;
- a list page under 3 outlets is `noindex`;
- the `NewsMediaOrganization` policy links all answer 200;
- a story without a desk shows under News;
- the desk RSS validates;
- the pitch page and outlet pages pass at 320-430px.

**Build order** (queue rows SIGNAL-DESKS and SIGNAL-OUTLET-PAGES), after the owner answers open questions 8-11:
- (a) desks, desk pages and feeds (point 1);
- (b) Pitch The Signal, plus the masthead and standards with their structured data (points 2 and 3);
- (c) the outlet tick and outlet pages, after SIGNAL-INVITE's outlet page (points 6-9).

### Part 12. The syndication network (owner 14 Dec 2026, sent as a newswire plan)

The owner sent a plan for building a newswire network: license a media database; set up automated syndication feeds (partner sites, local TV and radio sites, news aggregators, trade-site widgets); mine niche outlets (search operators, mastheads, competitors' referring domains, Substack); and split the lists into **automated syndication partners** and **editorial pitch lists**.

Much of it is already planned elsewhere:
- public feeds by genre and country (Owner additions D);
- news apps and aggregators (Part 10, point 9);
- wire partners (Owner additions E);
- what each outlet receives (Part 9, point 4);
- Sigmund's outlet lane (Part 1b; `sigmund-finder.mjs`).

This part adds the pieces that are new, and marks the ones that clash with rules the owner set before.

1. **Two kinds of outlet.** Each outlet row gets `role`:
   - `editorial` (the default): human editors who pick. They get the email wire (Part 9) and pitches.
   - `syndication`: a site that runs Signal items automatically. It gets the partner feed (point 2) and no email beyond its welcome and terms.
   An outlet picks its role when it joins, or later on its own page (Part 6), and can be both.
2. **The partner feed.** A full-text feed for syndication partners:
   - `danzstak.com/signal/partner/feed.json` (JSON Feed 1.1) and `feed.xml` (RSS 2.0 with `content:encoded`);
   - filters: desk (Part 11), genre, region, language and type;
   - one key per partner, made on Admin → The Signal → Partners;
   - counts per partner and item, no IP kept;
   - a rate limit.

   Each item carries:
   - the full text;
   - the type label ("Press release" stays on a release);
   - the source line (Part 9, point 3);
   - the canonical link to its Signal page;
   - the photo, with its credit;
   - the desk, genre, region, language and date.

   What goes in it:
   - The Signal's own stories;
   - press releases whose sender ticked **"Partner sites may run this in full"**, which is on by default for paid sends and off by default for free member stories;
   - another outlet's story only with its Part 9 full-story tick.

   Removals: a taken-down or corrected story appears under `removed` or `corrected` for 30 days, so partners can follow it.

   The partner terms (owner-approved words) say:
   - keep the label, the source line and the canonical link;
   - no edits beyond trimming;
   - take an item down when the feed says so.

   A partner that breaks the terms loses its key.
3. **The widget.** Any site can show The Signal's latest headlines with one iframe: `danzstak.com/signal/embed?desk=&genre=&count=` (5 by default, 10 at most).
   - Headlines link to The Signal and open in a new tab.
   - No script runs on the host page, no cookies are set, and there is no tracking beyond a load count.
   - Light and dark, at least 280px wide. A copy-the-code box sits on Pitch The Signal (Part 11) and on the feeds page (Part 10, point 9).
4. **Pickup grades.** PRESS-PICKUP adds **syndicated**: a partner page that carries the canonical link. It is counted apart from **publisher** (an editor ran it) and **mirror**. Pickup is still measured, never promised.
5. **Aggregators and big networks.**
   - The owner submits The Signal once to each news app, with Claude writing the steps: Apple News, Bing News (PubHub), NewsNow, Feedly and Flipboard (Part 10, point 9), plus Yahoo News.
   - LexisNexis and a wire partner need a business agreement and stay the owner's call (open question 14).
   - Local TV and radio station groups (Nexstar, Gray, Sinclair and the like): no (owner 14 Dec 2026).
   - The partner feed and the widget are The Signal's own, offered straight to the sites that want them.
6. **Collecting outlets stays as it is** (owner 14 Dec 2026: "Keep collecting outlets the way it's doing right now").
   - Sigmund's outlet lane, the hand hunts and the open-data passes go on unchanged, and every outlet is still read on its own site.
   - When a site found that way runs outside releases in its own press-release section, or offers a partner feed, it also gets `role: syndication`.
   - A named editor's address stays flagged, not stored, until the lawyer says yes.
7. **Rules that stay:**
   - none of the services the owner turned down on 14 Dec 2026: Muck Rack, Prowly, Propel, Cision, Meltwater, JustReachOut, Press Hunt, Presscloud, Ahrefs, SEMrush and the station groups. Other outside services are not ruled out, and each new one is the owner's call;
   - no bought, licensed or members-only list goes into DanzStak (his standing rule);
   - one invitation each, opt-in, one-click unsubscribe, the brake;
   - never Germany or Austria by email until the lawyer says yes;
   - no person's address in a feed, widget, report or log.

**Checks:**
- a feed request without a valid key gives 401;
- an item without the tick is not in the partner feed;
- a taken-down story shows under `removed` within a minute;
- a release keeps its "Press release" label in both feed formats;
- the embed sets no cookie and runs no script on the host;
- the JSON Feed and RSS validate;
- a syndicated pickup is counted apart from publisher and mirror.

**Build order** (queue row SIGNAL-SYNDICATE):
- (a) `role` on outlet rows and the outlet's choice;
- (b) the partner feed and keys;
- (c) the widget;
- (d) the syndicated pickup grade.
(a) to (c) can follow SIGNAL-PRESSROOM (a). (d) goes with PRESS-PICKUP.

## Radio promoter directory
A small separate page in Music HQ → Signal: radio promoters the owner or staff added from each promoter's own website (same reader as Part 1), with genres and regions, "Contact them yourself", and a note that DanzStak takes no fee and has no deal with them.

## Open questions for the owner
2. **Outlet accounts** (Part 6): email only for now, or a login later? Recommended (12 Dec): a **press pass** per journalist, tied to their outlet (Part 10, point 6).
3. **Trademark:** a web check on 9 Dec found other music publications already called "The Signal": David Katznelson's weekly music newsletter "The Signal" (Substack, since about 2020, also on Birdman Records' site, San Francisco), The Signal at thesgnl.com (music notes) and Signal Magazine (WHPK Chicago). Plus the Signal messaging app. So "The Signal" alone is not safe to own; always use **The Signal by DanzStak** (or a DanzStak-first name) in every title, email sender and page. The web check is not a USPTO/EUIPO search: the owner has a trademark lawyer run one before launch, and before any paid send goes live.
4. **Legal review** of the invitation email and consent text for the EU before the first invitation goes out.
5. **Order in the queue** relative to the doors-open work (CLAUDE.md ▶ CURRENT PLAN).
6. Writers' wire sends (Part 7): the same price as a member's send ($29 + fee = $31.74; packs 5 for $104.94, 15 for $263.94), free, or a writer price?
7. **The pressroom (Part 9):** The Signal's own picks on a free daily wire to joined outlets (yes, and how many a day), and who besides the owner may check and pick on the desk.
8. **Desks (Part 11):** is the list right? The new desks are Festivals, Clubs & Nightlife, Business and Tools. Recommended: yes, as listed.
9. **Masthead (Part 11):** whose names go on the About page as editors, if any? Until the owner says, it reads "The Signal desk".
10. **PR databases (Part 11): answered, not Presscloud, Muck Rack or Cision** (owner 14 Dec 2026: "Don't use any of those services", then "I'm not saying any outside service but not those services"). Any other PR database would be a new question.
11. **Outlet pages (Part 11):** public outlet pages, yes or no? If yes, is the "List us" tick off until the outlet ticks it? Recommended: yes, and off until ticked, the same opt-in as the rest of The Signal.
12. **A licensed media database (Part 12): answered, no** (owner 14 Dec 2026: "Don't use any of those services", then "I'm not saying any outside service but not those services"). Not Muck Rack, Prowly, Propel, Cision, Meltwater, JustReachOut or Press Hunt, not even inside its own tool.
13. **A paid SEO tool (Part 12): answered, no** (owner 14 Dec 2026: "Don't use any of those services", then "I'm not saying any outside service but not those services"). Not Ahrefs or SEMrush.
14. **Big networks (Part 12):** local TV and radio station groups: answered no (owner 14 Dec 2026). Still open: LexisNexis or a wire partner? Each needs a business agreement and would be the owner's.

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

> Kept from PR #1010 (owner, 9 Dec, early morning). Where these differ from the parts above, the parts above win: they were decided later the same day (every member writes and sends, Part 7; any kind of article; translation, Part 3b; outlets portal, Part 6; Google, Part 4c). Terms 8C in `terms.html` is the current text.


## Part 4d. DanzStak publishes its own weekly update (owner 9 Dec: "every 7-10 danzstak should publish a updates for the platform in the signal", "danzstak publishes to the signal")

Every 7 days DanzStak publishes "What's new on DanzStak" on The Signal as the official DanzStak account, by itself, with no paste step.

- **Who writes it:** the weekly scheduled task "DanzStak weekly: newsletter + Signal update" (Wednesdays 3:23 PM Pacific). It reads the PRs merged in the last 7 days, keeps only what is live (deployed), checks prices against the knowledge base and links against the repo, and writes the story (Kind News, Town San Francisco, English, headline under 90 characters, 300-600 words, one danzstak.com link).
- **How it publishes (Code builds this):** the Auth API takes a direct Lambda invoke with no HTTP request (like the hourly eraser): `{"source":"danzstak.signal-update","story":{kind,headline,town,body,link,language}}`. Only an AWS principal with lambda:InvokeFunction can send it; the public API has no route for it. It publishes through the same `signal.mjs` path as a member's story (same cleaning, same page, same translation and sitemap), as the account in the danzstak-owner group (the oldest, as DanzStak News uses), tagged `official: true` and shown with the DanzStak logo and "From DanzStak". It refuses: a second official update within 6 days, a body over 8,000 characters, any link that isn't https://danzstak.com/... , a missing field. It answers {ok, id, url}. Every one is written to the admin log.
- **Logo off (owner 24 Dec: "make it so the logo can be removed incase the publisher does not publisg fotos"):** the story may carry `logo: "on"` (the default) or `"off"`. Off leaves the DanzStak logo out of the top of the article page (no logo over the headline, none beside the byline); The Signal's own share card stands in for share previews and lists. The small product marks at the end of the article stay. Any other value is refused.
- **Take down:** the owner sees it under Admin → Signal desk and on his own Your stories, and can take it down with two taps like any story.
- **Checks:** `test-signal-official-update.cjs` (publishes as the official account, refuses a second within 6 days, refuses outside links and an HTTP request carrying the same shape, appears with the DanzStak byline, take-down works).
- Until this ships and is deployed, the weekly task sends the story to the owner as a draft to publish by hand.

**Built 23 Dec 2026 (SIGNAL-OFFICIAL; owner: "Sigmund should be doing danzstak publicity"), `infrastructure/auth-api/official-publicity.mjs`.** What differs from the plan above and below:
- Byline "Sigmund for DanzStak". `town` is the story's town. Every field is needed. The body may run to 8,000 characters. Answers: `{id, url}` or `{refused: true, why}`.
- Both invokes also refuse a number of members or places (public words never print one); the answer quotes the words it found. Bare addresses (example.com, bit.ly/x) and email addresses other than support@danzstak.com count as outside links.
- The newsletter needs `"approvedBy": "owner"`; without it Admin shows "Waiting for you" and nothing is sent. The answer adds `status`, `sentTo` and `total`: a long list carries on after the answer, in batches.
- `"draft": true` on either checks everything and shows "Drafted" in Admin without publishing or sending.
- The six days count from the last one published or sent, taken down or stopped ones too, and a DanzStak News sent by hand.
- Stop halts a send within ten emails. Nobody after that gets it, and it doesn't start again.
- Checks: `test-signal-official.cjs`, `test-newsletter-official.cjs`, `browser-checks/ops-publicity.cjs`.

**Loaded ahead (1 Jan 2027; owner: "the zine should have went out at midnight", "when the month changes over so does the signal").** The invoke takes `"at": "2027-02-01T00:00:00-08:00"` (with its zone, up to two months ahead) and `"cover": true`. The story is stored with that time and read by nobody before it: not the front page, the issue, its article page, the link preview, RSS, the sitemap or Sigmund. At that moment it is in that month's issue, with nothing running then. Admin → Sigmund → Publicity lists what is loaded, with Take down. A headline DanzStak already has on The Signal from the last 30 days is refused. **Each issue's words and pictures are loaded, after the owner's yes, by the 27th of the month before.**

### Part 4e. DanzStak's own newsletter goes out the same way (owner 9 Dec: "yes you design the newsletter and code publishes it")

Claude designs and writes DanzStak News every week (the same scheduled task as Part 4d); the system sends it. This replaces "You OK each one" for DanzStak's own newsletter.

- **Code builds:** a second direct Lambda invoke, no HTTP route: `{"source":"danzstak.newsletter-send","newsletter":{design,subject,preview,message,button:{text,url},pictures?}}`. It sends through the same `newsletter.mjs` path a member's newsletter uses, as the official DanzStak account to its list (DanzStak News, Part NEWS-ALL), with every brake kept: batches, the daily cap, bounces and complaints, the unsubscribe link and headers, one newsletter a day. It refuses: a second DanzStak newsletter within 6 days, any link that isn't https://danzstak.com/... or mailto:support@danzstak.com, a picture that isn't one of DanzStak's own uploads, a missing field. It answers {ok, id, sentTo} and writes the admin log. The same issue also posts to Mix (Also post it in Mix, on).
- **Stop button:** the owner sees it under Admin → Newsletters with the counts, and a send still going out can be stopped there.
- **Checks:** `test-danzstak-newsletter-send.cjs` (sends to the list through the member path, refuses within 6 days, refuses outside links, an HTTP request carrying the same shape is refused, the brake still stops it).
- Until this ships and is deployed, the weekly task gives the owner the draft to paste and send.


**Owner 9 Dec: "the signal is a once a month magazine".** The fan digest in Part 4b is monthly, on the 1st, with the new issue (spec 58). The Signal publishes stories any day; each belongs to its month's issue.
