# DanzStak knowledge base

**One answer for every price and owner decision.** Owner 2026-11-30, after the app charged $2.59 for a booking email while the price list said $3.65: "really gonna need a knowledge base."

## Rules for every session

1. **Check here first.** Before you build, price or word anything a member pays for or reads as a rule, look it up here.
2. **This file wins.** If CLAUDE.md, `docs/OWNER-DIRECTIVES.md`, a task spec or the code says something different, this file is right. Fix the other place in the same PR, or add a queue row.
3. **Not here, or unclear? Ask the owner.** Don't pick a number from an older doc. When he answers, add a line here with the date and his words.
4. **One line per fact, with its date and source.** When the owner changes something, replace the line (the old value goes in "Changed" below). Don't leave two values standing.
5. **"Built"** says whether the app does it today. "No" means the price is decided but the app doesn't sell it that way yet.
6. Never put secrets, Stripe secret keys, account numbers or member data here. The repo is public.

## Who DanzStak is for

| Fact | Value | Since | Source |
| --- | --- | --- | --- |
| Audience | **Everybody**, not only musicians: anyone leaving the billionaire platforms, including makers of every kind (crafts, trinkets, jewellery, art, clothing) who sell in the Bazaar and their own shop. Music is what DanzStak knows best (its forte), so the music tools (EPK, Booking Agent, Tour Manager, record shops, radio) stay its own part, but sign-up, pages, emails and Sigmund must never turn away or talk down to someone who isn't in music. Where CLAUDE.md says "music first" or "not for…", this line wins for who is welcome. | 2026-12-08 | Owner: "danzstk is not for music users its for everybody", "not just for music makers for for all users", "all types of trinket makers and such", "all types of users", "i just know music so that what the forte is", "fisherman to astronauts … everyody has something to offer" |

## Fees (every purchase)

| Fact | Value | Since | Source |
| --- | --- | --- | --- |
| Who pays the fee | The buyer | 2026-11-16 | Owner, final (CLAUDE.md "Fees") |
| Fee | 6% of the item price, plus $1 on orders under $30 (subtotal before fees and shipping) | 2026-11-16 | Owner, final |
| Shipping | Never carries the 6% | 2026-11-16 | Owner |
| Sellers and promoters get | Their full item or ticket price, plus the shipping they charged | 2026-11-16 | Owner |
| Stripe's processing fee | DanzStak pays it out of the 6% + $1 | 2026-11-16 | Owner |
| Event tickets | Same buyer-paid 6% + $1 under $30 (the older "buyers pay the flat price, promoter pays 6%" is replaced) | 2026-11-16 | Owner, final |
| Price shown | Always the all-in price, up front | 2026-11-16 | Owner |
| Purchase pop-up | Leads with the all-in total as the main number (e.g. DS number $4.18); price and fee may show smaller underneath | 2026-11-30 | Owner: "yes" |
| Subscriptions | None. Every purchase is one-time; nothing renews | 2026-11-18 | Owner |

## DanzStak's own products

All-in = price + 6% + $1 (under $30). Rounded to the cent.

| Product | What you get | Price | All-in | Built | Since |
| --- | --- | --- | --- | --- | --- |
| EPK builder | Build, publish, share, send | Free | Free | Yes | 2026-11-07 |
| AI EPK | One AI-built EPK with as many AI redesigns of that EPK as the artist wants (3 a day; owner 7 Dec 2026: "set a daily limit of 3 perday"), 3 rewrites per build, 1 booking email | $5.00 | **$6.30** | Yes (Test Mode; unlimited redesigns since 8 Dec 2026) | 2026-12-07 |
| AI redesign | Included with every AI EPK: as many as the artist wants, 3 every 24 hours; not sold on its own (owner 7 Dec 2026: "many redesigns as they want on that 1 purchase") | Included | Free | Yes (Test Mode; not sold since 8 Dec 2026) | 2026-12-07 |
| AI profile | AI-built profile, then as many drafts as the member wants, 3 every 24 hours | $5.00 | **$6.30** | Yes (Test Mode) | 2026-12-07 |
| AI shop | Shop setup + up to 10 listings | $5.00 | **$6.30** | Yes (Test Mode) | 2026-11-17 |
| Shop Manager AI | Up to 250 listings per purchase (more only for an approved upgraded shop account) | $20.00 | **$21.20** | No | 2026-11-18 |
| **Single booking email** | 1 email to any target (club, record shop, radio, press) | $2.50 | **$3.65** | Yes (Test Mode; fixed 30 Nov, was $1.50 / $2.59) | 2026-11-16 |
| Starter Pack | AI EPK + 11 booking emails (10 + 1 free) | $20.00 | **$22.20** | No | 2026-11-16 |
| Club Pack | AI EPK + 21 booking emails (20 + 1 free) | $33.00 | **$34.98** | No | 2026-11-16 |
| Tour Pack | AI EPK + 31 booking emails (30 + 1 free) + Tour Itinerary | $42.50 | **$45.05** | No | 2026-11-16 |
| Tour Itinerary (alone) | Tour book PDF + Google Maps route + day sheets, per tour; free with 20+ confirmed shows | $5.00 | **$6.30** | No | 2026-11-16 |
| Venue contact unlock | One venue's booking contact | $0.75 | **$1.80** | Yes (Test Mode) | 2026-11-07 |
| DS number | In-DanzStak number that registers this device for SYNC calls; not a carrier number | $3.00 | **$4.18** | Partly (checkout in Test Mode; device registration not yet) | 2026-11-19 |
| SYNC Translation, 30 min | Live call subtitles, minutes never expire | $5.00 | **$6.30** | No (10 free test minutes per account, once; then it stops) | 2026-12-01 |
| SYNC Translation, 90 min | Same | $10.00 | **$11.60** | No | 2026-12-01 |
| SYNC Translation, 240 min | Same | $20.00 | **$22.20** | No | 2026-12-01 |
| SYNC calls | Free | Free | Free | Yes | 2026-11-17 |
| Newsletters | Fan email list, write and send (templates, pictures, tracks, video, one button), one a day | Free | Free | Yes | 2026-12-08 |
| AI newsletter | Sigmund writes one newsletter, as many new versions as wanted (3 every 24 hours) until it is sent; **free for an account that owns an AI EPK** (owner 9 Dec 2026) | $5.00 | **$6.30** | Yes (Test Mode) | 2026-12-09 |

**Planned, not in the table until built (it needs its help article in every language first): The Signal (press send)** (owner 9 Dec 2026; spec 54): one press release or newsletter sent one-to-one to the outlets the member picks (radio, blogs, magazines, news sites; aim 100+ per send), with the distribution dashboard (opened, read, published). **$29.00, all-in $31.74.** Members only. The PR that builds checkout moves it into the table and adds its How DanzStak works article.

Booking-email rules that go with the prices:
- Emails in a pack stay on the account and are sent whenever the artist wants. Bigger packs are cheaper per email ($1.50, $1.40, $1.25).
- **Each AI EPK bought (on its own or in a pack) is one EPK with as many AI redesigns of it as the artist wants** (owner 7 Dec 2026: "make it unlimited as well", then "per new letter or per epk" → "yes 6.30"). A new EPK (another act) is another $6.30. Replaces "1 EPK plus 2 redesigns" (2 Dec). Limit: 3 redesigns a day per EPK (owner 7 Dec 2026).
- A sent pitch holds one credit; the credit is spent only when the venue opens its private EPK link. Unopened after 30 days, the hold is released (not a Stripe refund). (2026-11-18)

## How each product works

The member-facing Menu page "How DanzStak works" is written from this section (queue row KB). Plain words, one short paragraph each.

- **EPK builder (free).** An artist builds their electronic press kit step by step: bio, photos, video, releases, shows, stage plot and rider. They publish it and get a link and QR code to share. Building, editing and sending it yourself is free forever.
- **AI EPK.** DanzStak's AI finds the act's own pages (Bandcamp, Discogs, YouTube, streaming and more), shows them on "Is this you?" for one tick, and writes a draft EPK from the whole career, oldest release first. The artist reviews every word before anything is published. Paid once the draft is shown.
- **AI redesign.** The AI rewrites and restyles an EPK the artist already has. Same review rule. **Unlimited on each AI EPK bought** (owner 7 Dec 2026: "make it unlimited as well", then "per new letter or per epk" → "yes 6.30"); no separate price.
- **AI profile.** The AI sets up the member's DanzStak profile (cover, picture, name, about, shop band) from their confirmed pages. The member reviews it first. **One-time $6.30, then as many AI profile drafts as they want** (owner 7 Dec 2026: "a 1 time cost they get to make as many as they want"); Limit: 3 drafts a day (owner 7 Dec 2026; was 5).
- **AI shop / Shop Manager AI.** The AI sets up a shop and writes listings (10 with AI shop, up to 250 with Shop Manager AI) from the member's photos and pages. The member checks each listing before it goes live.
- **Booking emails.** From the Booking Agent the artist picks clubs (or record shops, radio, press), and each one gets a one-to-one email with a private link to the artist's EPK. Replies come back to the artist in SYNC. A credit is held when the email goes out and spent only when the venue opens the EPK; if it isn't opened in 30 days the credit comes back. Buy one at a time or in a pack.
- **Starter, Club and Tour Packs.** An AI EPK plus 11, 21 or 31 booking emails; the Tour Pack also includes the Tour Itinerary. The emails stay on the account until the artist sends them.
- **Tour Manager (free) and Tour Itinerary.** Once pitches are out, the Tour Manager shows offered, held and confirmed dates on a calendar, routes the gigs in a line and shows the costs. The budget, schedule and shared plan are free. The Tour Itinerary is the printable tour book with the Google Maps route and day sheets for the whole band; free for tours with 20+ confirmed shows.
- **Venue contact unlock.** Shows one venue's booking contact so the artist can write to them directly.
- **SYNC (free).** Chat, voice and video calls between members, like a phone's messenger. Texting works on any device. Calls and voice messages need this device verified once with a text code to the member's own phone, or a DS number.
- **DS number.** For members who don't want to give a phone number: a DanzStak-only number that verifies this device for SYNC calls. It isn't a real phone number: no texts, no outside calls, no emergency calls.
- **SYNC Translation.** Live subtitles in your language during a SYNC call. Minutes are used across calls and never expire. Every account gets **10 free test minutes, once**; when they are used, translation stops until the account buys minutes (owner 2026-12-01: "Users can get 10 test minutes then it stops working and only 1 time use"). Packs: $5 for 30 minutes, $10 for 90, $20 for 240, plus the buyer fee (replaces 30 min $5 / 180 min $30 and the testers' 60 free minutes a day). **Disclaimer** (owner 2026-12-01: "There needs to be a disclaimer for translations"), shown to both people before a translation starts and in Help: captions are machine translation and can be wrong; confirm prices, dates and deals in writing; DanzStak doesn't check what a translation says.
- **Bazaar and shops.** Any member can open a shop on their profile; their items also show in the Bazaar. The buyer pays the price plus DanzStak's fee; the seller gets their full price plus shipping once the item arrives.
- **Event tickets.** A promoter posts an event with a flyer or a 15-second video and sells tickets through DanzStak (or links an outside ticket site). Tickets carry the attendee's name unless the promoter turns that off. Ticket money is held until after the show.
- **Sigmund (DanzStak's AI).** Sigmund's face sits next to the search on every page; tap it and ask. He answers questions on doing everything indie (owner 8 Dec 2026: "books, movies, music, live performanes of all sorts"): music, books, film and video, live performance of every sort, visual art, photography, design, fashion, crafts and making of every kind (owner 8 Dec 2026: "sigmund is an artist through and through all types of art"), and stage work and crew of every kind: sound, lights, rigging, backline, stage management, production, sets, unions such as IATSE ("sigmund should know all types of stage work", "from the generators to the controllers in the venue": power, distro, motors, lighting and sound consoles, show control), and the business, publishing, licensing and royalties of each, plus anything on DanzStak (for every member, artist or not: "only helps with the platform to general types"), from DanzStak's Help and the web, and lists his sources. He hosts The Fishbowl Report with his sidekick Shredder and played bass in The Gills (Bay Area). Owner 7 Dec 2026: "sigmund should be a music biz search engine that knows what to find", "sigmund needs to become the ai of danzstak": he will search DanzStak's own clubs, promoters, shops, radio and EPKs first, and the AI products (AI EPK, AI profile, AI shop, translation) will run as Sigmund. 30 questions a member a day, free.
- **Sigmund does jobs for you (owner 8 Dec 2026: "users should have the option for sigmund to take over danzstak operations for the user"; not built yet, spec 52).** Jobs: profile and EPK (he drives the whole EPK build from a Facebook download, a PDF, links or just a name: "users should be able to let sigmund drive and build epks from facebook downloads and other sources"), booking (he drives it end to end: route, clubs, pitches, follow-ups and replies; the member taps Send on each batch: "sigmund should be able to drive the booking process"), shop, housekeeping. One run goes from building the EPK to the calendar ("from biulding the epk to the calendar"): EPK, pitches, replies, confirmed shows on the Tour Manager and the member's calendar (.ics). Members can also add shows DanzStak didn't book ("users should be able to add show to the calendar that danzstak did not book"); those are marked "Booked outside DanzStak" and never counted as DanzStak bookings. Not posting to Mix, not settings ("posts no but shop yes, setting no housekeeping yes"). Off until the member turns it on; the member taps Yes before each change; he never spends money or credits, sends, deletes or posts.
- **Sigmund reads the act's history years back (owner 8 Dec 2026, not built yet, spec 52):** from the member's Facebook and Instagram downloads and their YouTube channel, picking photos, videos and shows from every year, not just the newest. **Later, Sigmund runs DanzStak's own operations** (owner: "I should be able to one day disconnect Claude and Sigmund can handle these tasks"): the card batches, waitlist, reports and directory upkeep move into owner-only Sigmund jobs. Sigmund still uses an AI model through DanzStak's own accounts.
- **Email campaigns and newsletters (artists writing their own, labels and managers sending for artists, and AI newsletters by Sigmund: built 8 Dec 2026; the owner's campaigns and paid sending past 3 artists: planned).** Owner 7 Dec 2026: "sigmund will have to learn to do these email campaigns"; "yes artist get to send newsletters". Sigmund makes the email (owner 7 Dec 2026: "we can also have ai make that as well"): words and layout from the sender's own news (new releases, upcoming shows, EPK, shop items, photos), in each reader's language. **AI newsletter: $6.30 per newsletter Sigmund makes** ($5 + fee, like the AI EPK, same price for artists and labels; owner 7 Dec 2026: "like the epk", "same price", "give free redesigns for the news letter", "per new letter or per epk" → "yes 6.30"), with as many redesigns of that newsletter as they want and a limit of 3 a day (owner 7 Dec 2026); labels still pay for sending; writing one yourself costs nothing extra; the sender sees a preview and the count and taps Send; nothing goes out without that tap. Sent in daily batches; the brake stops it at 5% bounces or 1 complaint per 1,000; every email carries an unsubscribe link; unsubscribes and bounces are never mailed again. Daily counts only (sent, bounced, complaints, unsubscribes, sign-ups), never addresses. **The owner** sends DanzStak campaigns from Admin. **Artists** send newsletters **free** (owner 7 Dec 2026: "free for artist"); **record labels, managers and agencies pay per 1,000 emails sent** ("costs for labels", "that would be the cost per 1000"; owner 7 Dec 2026: "$2.00 per 1000 plus fee": $2 per 1,000 + the buyer fee, so 1,000 emails = $3.12 all-in, 10,000 = $21.20). Both send only to their own fans who said yes to that artist's emails (no bought or imported lists). Booking pitches stay one-to-one per venue, approved by the artist, never a list.
- **AI limits (owner 7 Dec 2026: "make them all 3", "or wait 24 hours", "yes").** Every AI feature allows 3 uses, then the member waits 24 hours: each use opens again 24 hours after it was made (rolling, not at midnight), and the screen says when the next one opens. Covers AI EPK redesigns, AI newsletters, AI profile drafts, the AI EPK start search, Facebook download reads, best press photo and new hometown looks. Two exceptions: the AI shop (20 calls a day, so the 10 listings a purchase includes can be made) and Ask Sigmund (30 questions a day). A failed try is never counted. Built 8 Dec 2026 (one shared limiter, `infrastructure/auth-api/ai-limits.mjs`) for every feature named here, AI newsletters included; the EPK PDF import uses it too.
- **Pivot (free).** Bring your posts, photos and videos over from Facebook and other platforms using your own downloaded data, invite your people, and export or delete everything any time.

## Marketplace (Bazaar shops and event tickets)

| Fact | Value | Since |
| --- | --- | --- |
| Where things are sold | The DanzStak Bazaar and each member's profile Shop. No official DanzStak Store | 2026-11-15 |
| Fee | See Fees above (buyer pays 6% + $1 under $30) | 2026-11-16 |
| Seller money | Held until the item arrives; released 3 days after tracked delivery, or when the buyer confirms | 2026-11-15 |
| Tracking | Required on orders over $19. Untracked orders release on buyer confirmation or 21 days after shipping with no problem opened | 2026-11-15 |
| Ticket money | Held until after the event | 2026-11-15 |
| Named tickets | On by default (non-transferable, legal name on each ticket); the promoter can turn it off per event | 2026-11-16 |
| Outside ticket links | Allowed (https). DanzStak takes nothing on them | 2026-11-15 |
| Ads | Only inside the Bazaar, never in Mix | 2026-11-15 |

## Refunds (Terms of Service 8A)

| Fact | Value | Since |
| --- | --- | --- |
| Used | No refund (an email sent, a contact shown, a DS number used, an AI draft shown, an itinerary PDF made) | 2026-11-15 |
| Unused | Refunded minus Stripe's processing fee; the member accepts the exact amount first | 2026-11-15 |
| Before every purchase | A pop-up with these rules; the member ticks "I understand" | 2026-11-15 |
| DanzStak's own error, or a legal right to a full refund | Full refund | 2026-11-15 |

## Launch

| Fact | Value | Since |
| --- | --- | --- |
| Doors open | Wednesday 23 December 2026 | 2026-11-19 |
| Sign-up limit | 250 accounts, anyone with the link, then a waitlist; started 29 Nov (was 25, invite-only) | 2026-11-29 |
| Grade needed | A in every category; doors never open below A | 2026-11-19 |
| Payments at launch | Stripe Test Mode only until the owner approves live keys | 2026-11-19 |
| Gift codes for launch | 10 each of AI EPK, AI Shop Manager, SYNC Translation, AI profile (40) | 2026-11-19 |

## Changed (old values, so nobody brings them back)

| Was | Now | When |
| --- | --- | --- |
| Booking email credit $1.50 each, bought 20 at a time ($31.80) | Single email $2.50 ($3.65 all-in), or the Starter/Club/Tour Packs | 2026-11-16 |
| Club Pack = 20 emails for $30 ($31.80); Tour Pack = itinerary only ($6.30) | The pack table above | 2026-11-16 |
| Seller or promoter pays 6% out of the payout; buyers pay the flat price | Buyer pays 6% + $1 under $30 | 2026-11-16 |
| 5% + Stripe fee | 6% flat, DanzStak pays Stripe | 2026-11-16 |
| DS numbers not sold | DS number $3 for SYNC call registration only | 2026-11-19 |
| 25 test accounts, invite-only | 250 accounts, anyone with the link | 2026-11-29 |
| StakGuard (data-broker removal, $4 a month monitoring), planned | Not a DanzStak product. Don't build, price or mention it | 2026-11-30 |
| AI EPK: 1 EPK + 2 free redesigns, more redesigns $6.30 each | $6.30 per EPK, unlimited redesigns of it; AI newsletter $6.30 per newsletter, unlimited redesigns of it; AI profile one-time $6.30, unlimited drafts | 2026-12-07 |

## Open questions for the owner


- Labels, managers and agencies make newsletters for several artists (owner 7 Dec 2026: "the label will be making newsletters for multiple artists same with managers and agencys"). Managers and agencies pay $3.12 per 1,000 like labels (owner 7 Dec 2026: "yes managers and agencies pay"). Label, manager and agency are their own kinds of account, not artist accounts (owner 7 Dec 2026: "they will not just be a artist"). Anyone who sends for several artists pays for sending (owner: "anybody that does multiple artists"): an account looking after more than 3 artists is an agency, label or management company (owner: "more than 3 artists is an agency", "or a label or managment company"); up to 3 artists sends free like an artist. **Decided 8 Dec 2026:** the artist invites the label, manager or agency by their @username; that account can then write and send in the artist's name to the artist's own list, the artist sees every send and can remove them any time (NEWS part 3). **Built 8 Dec 2026** (`infrastructure/auth-api/news-senders.mjs`, Menu → Newsletters): at most 5 accounts per artist; one account sends free for up to 3 artists; a fourth artist can't add it until paid sending ($3.12 per 1,000) is built; the artist's day limit (one newsletter a day) counts every send, whoever wrote it; either side can end it any time. Still open: whether a label also gets a list of its own followers.
- **Fan email lists (decided 8 Dec 2026: "Join button, confirm by email").** A "Get emails from <act>" button on the act's public EPK (under the Book button) and a mail icon on an artist's profile (only members with an EPK). A signed-in member joins in one tap with their account email; anyone else types an email and confirms through one link (48 hours), and nothing else is sent before that. Every email carries an unsubscribe link; a member can also leave from the same button. One list per artist account. The artist sees counts only (on the list, new this week), never an address; addresses are used only to send that artist's newsletters, never shown, exported or sold. Built 8 Dec 2026 (NEWS part 1, `infrastructure/auth-api/fan-list.mjs`). **Follow or Add friend (decided 8 Dec 2026: "When users click follow or friend they should automatically go into the newsletter", then chose a one-tap yes):** right after Follow or Add friend on an artist's profile, one line asks "Get <act>'s emails too?" with Yes (joins with the account email) and ✕ (not asked again that visit). Never automatic: GDPR needs the member's own yes, and a follow alone or a pre-ticked box is not one.
- **Sigmund's memory (owner 8 Dec 2026: "A dbase needs to be made so Sigmund does not forget"; chose all three; built 8 Dec 2026, `infrastructure/auth-api/sigmund-memory.mjs`).** (1) Each member's chats with him: the last 40 turns, private to the member, back on any device, kept 180 days after the last chat. (2) Short notes about the member (act, genre, town, label, what they're working on), up to 20; health, family, money, contact details, addresses and passwords are never kept; the member sees them in his panel (the notebook button) and forgets one, or every chat and note (two taps). Both are in Download my data. (3) What he read on the web: pages kept 7 days, searches 1 day, shared, no member data. He also searches the web for nearly every question and reads the top 3 pages; he covers DanzStak itself, publishing (music and books), copyright, licensing, trademarks and royalties. His story (owner 8 Dec 2026): he played bass in The Gills, a band from the San Francisco Bay Area.
- **AI newsletter by Sigmund (built 8 Dec 2026, NEWS part 4, `infrastructure/auth-api/news-ai.mjs`).** In the newsletter writer, Let Sigmund write it: the writer says what's new in a few words; Sigmund also reads the artist's EPK (story, releases, shows still to come, links) and fills the subject and the message in the language of the screen (en/it/fr/es; one language per newsletter, not per fan yet). $6.30 per newsletter ($5 + fee), paid by the account that writes (artist, label, manager or agency). The first draft uses one paid newsletter; Make another version is free as often as wanted, 3 every 24 hours, until the newsletter is sent; sending closes it and the next one is a new $6.30. A failed draft isn't counted and gives the paid newsletter back. Only links from the note or the EPK. The writer reads every word, can change it, and still taps Send twice. Refund: only while no draft has been made (Terms 8A). **Free with an AI EPK (owner 9 Dec 2026: "gonna have to change the pricing in the newsletter" → "Free with AI EPK"):** a writer whose account owns an AI EPK (bought and not refunded, or gifted) gets every Sigmund newsletter free, same 3-every-24-hours limit; paid newsletters they bought stay unused. **Sending (owner 9 Dec 2026, planned): email credits, 1 credit = 1 email to 1 fan; 250 free emails a month, then packs 2,500 for $5 ($6.30), 10,000 for $15 ($16.90), 50,000 for $50 ($53.00); credits never expire; no monthly plan.** Emails sent from the 250 free carry DanzStak branding; emails paid with credits carry none (owner 9 Dec 2026). **Own domain (owner 9 Dec 2026: "Yes that's a good plan"):** credit-paid newsletters can go out from the sender's own domain (e.g. news@theiract.com) once they add the DNS records DanzStak shows (DKIM, SPF, DMARC); free emails stay on news@danzstak.com. No extra charge. **Dedicated IP (owner 9 Dec 2026, later):** not for small lists (a new IP with little mail lands in spam more); offered only later, as an add-on for labels and agencies sending tens of thousands a month, at AWS's cost plus a margin, with AWS's managed warm-up. Price not set yet: ask the owner before building. **Newsletters in Mix (owner 9 Dec 2026: "add publish newsletter to the mix as well showing up in the rotation with bazaar items and epks", "Shuffling the 3 products 20% of posts"):** a sent newsletter also shows in Mix unless the writer unticks "Also post it in Mix" (on by default); one card after every fourth post (20%) is drawn from three kinds, Bazaar item, EPK (new or verified artist) and newsletter, every three slots one of each in a shuffled order; newsletters from the last 30 days, one per act; a tap opens danzstak.com/news.html with the newsletter (no fan's address or unsubscribe link); the writer takes it off Mix (or puts it back) from the last newsletter's line. **Newsletter results (task 45, built 9 Dec 2026):** Menu → Newsletters lists each sent newsletter, newest first: sent, opened, taps (and taps on each link: tracks, video, button, EPK, links in the words), unsubscribed, bounced, spam reports, In Mix. Counts only, never who: opens come from a 1-pixel picture (a guide: some mail apps load pictures by themselves), taps go through DanzStak's own link and then on to the newsletter's link, unsubscribes are counted against the newsletter whose link was used; every email's footer says "<act> sees how many opened this and tapped its links, never who." Tests and the web copy count nothing. Not built: shop items in the newsletter, pictures, gift codes for it.
- **Writing a newsletter yourself (built 8 Dec 2026, NEWS part 2, `infrastructure/auth-api/newsletter.mjs`).** On their own public EPK the artist taps Write to your fans: a subject and a plain-text message (links work, up to 8,000 characters), Send me a test (to the artist's own account email, 5 a day), then Send to N fans, which sends on the second tap. Free. One newsletter a day per artist. It goes out in batches of up to 100, about 10 a second, at most 2,000 a day per artist (the rest goes the next day); nobody gets it twice. The brake stops it at 5% bounces (after 20 sent) or 1 complaint per 1,000 sent (the first complaint stops a list under 1,000); an address that bounces or complains leaves that artist's list. Sent from "<act> via DanzStak" <news@danzstak.com>, with the fan's own unsubscribe link and one-tap unsubscribe headers; replies aren't read. The artist sees sent, bounced and complaint counts only.
