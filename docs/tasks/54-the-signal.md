# 54. The Signal: DanzStak member press distribution

Owner, 9 Dec 2026, in his words:
- "The Signal": DanzStak's own news outlet that also sends members' news and newsletters out to blogs, press and radio.
- Priced per send like EIN Presswire, **$29 per send**, at least **100 outlets per send**, thousands of outlets across many genres. Members choose radio stations, news outlets, or many at once.
- Sigmund keeps finding new outlets; the ops page shows the club and outlet counts growing.
- "It's members of danzstak distribution nobody else": only signed-in members can send.
- "Users can use the signal to distribute their press" → "Yes a disclaimer" → "Needs to go in the tos" (Terms 8C, PR `terms/the-signal`).
- "There needs to be a distribution dashboard as well so when a user sends out 150 or whatever request to have the press release read and published they can see who's opened the files who is read the files or published them."
- "Put all this in Claude MD so code can build it and also so the scraper from Google can find it this function."

The Signal is a **function inside DanzStak**, sold under the DanzStak name ("The Signal by DanzStak"). It is not a separate brand. A different company owns THE SIGNAL as a registered mark for news podcasts, so: never make a Signal podcast or audio show, and always show "by DanzStak" next to the name anywhere outside the app (release footers, the public page).

## 1. What a member does

1. **Write the release.** From Music HQ → The Signal (and from the newsletter writer: "Send this to press"). Headline, the story, up to 3 photos from the member's own media, links (EPK, tracks, video), contact line. Sigmund can draft it from the EPK and the last newsletter (same rules as the AI newsletter: the member reads every word, nothing goes out unseen). Never audio files (DanzStak never hosts music).
2. **Pick outlets.** Filters: kind (radio, blogs, magazines, news sites, podcasts that take music news), country and language; the sound is one of Sigmund's options (section 5a). Quick picks: "All radio for my sound", "All press for my sound", "Everything". The count shows live ("142 outlets"). A send needs at least 1 outlet and offers at least 100 when the directory has them.
3. **Preview** the email an outlet gets and the release page, in the outlet's language where the directory knows it.
4. **Confirm and pay.** The rights checkbox from Terms 8C ("I own or have rights to everything in this release"), then the purchase pop-up with the all-in price ($29 + 6% + $1 = **$31.74**). Entitlement only from the Stripe webhook, as every product.
5. **Watch the dashboard** (section 3).

## 2. What an outlet gets

- **One email per outlet**, one to one, never BCC: the headline, two lines, one photo, a button "Read the release", and the member's contact. Sent through the booking-mail infrastructure (SES, verified domain), the same suppression list, bounce and complaint handling, daily caps and opt-out link as booking emails. "Distributed via The Signal by DanzStak" in the footer.
- **A private release link per outlet** (like the per-venue EPK link), so the dashboard knows which outlet opened it. No account needed.
- **The release page**: the full text, photos to download in press size, the links, the member's EPK button, and two buttons for the outlet: **"We ran it"** (paste the article or broadcast link) and **"Not for us"** (optional; stops follow-ups to that outlet for this member).
- An outlet that opts out never gets another Signal email from anyone.

## 3. The distribution dashboard

Music HQ → The Signal → each send, newest first. Owner's words: "who's opened the files, who has read the files or published them."

**Top of each send:** sent · delivered · opened · read · published, as counts and as a bar, plus the date sent and the outlets picked.

**One row per outlet** (outlet name, kind, country), with its furthest step:

| Step | What it means | How we know it |
|---|---|---|
| Sent | The email left DanzStak | SES accepted it |
| Delivered | It reached the outlet's mail server | SES delivery event |
| Bounced | Address dead | SES bounce (address leaves the directory after a hard bounce) |
| Opened | The outlet opened the release | Their private release link was visited (not a pixel: mail apps that load pictures by themselves make pixel opens unreliable; known link-scanner and bot visits are filtered out) |
| Read | The outlet read it | On the release page: stayed at least 30 s and reached the end, or downloaded a photo or the press PDF |
| Downloaded | Press files taken | Which files and when |
| Published | The outlet ran it | A link: the outlet tapped "We ran it", Sigmund found it (section 4), or the member added it. **Never marked Published without a link to the coverage.** |
| Not for us | The outlet passed | Their tap |

- Rows sort by furthest step, then name. Filters: Opened, Read, Published, Not opened.
- **Published** rows show the link, the date and who found it ("Outlet confirmed" / "Found by Sigmund" / "Added by you"). One tap: **Add to my EPK press** (fills the EPK's press section with the outlet name, headline and link).
- **Follow-up:** one member-approved follow-up to outlets that never opened, after 7 days, free, once. Nothing automatic.
- Outlets are businesses, so the member sees the outlet name, never a journalist's personal details beyond what the outlet publishes as its contact. The email footer says: "The sender sees whether your outlet opened and read this release."
- Translated (it/fr/es), kit screen, 320/360/390/430px.

## 4. Finding publications (Sigmund)

For 30 days after a send, once a day, Sigmund checks each outlet that opened the release: its RSS feed (when the directory has one) and a web search for the headline and the act's name on the outlet's site. A match becomes Published with "Found by Sigmund" and the link. The member can remove a wrong match. Radio plays can only come from the station's "We ran it" or the member. Never claims coverage it can't link to.

## 5. The outlet directory

- One directory table (alongside the club directory): name, kind, genres, countries, languages, submission email, website, RSS, source and date found, last bounce, opt-out.
- **Sigmund keeps finding outlets** (owner): from public submission pages and contact pages of blogs, magazines, radio and college/community stations, with the same page-reading rules as the club contact process (https, public addresses, robots.txt, at most two pages per site, never a login). Only addresses an outlet publishes for submissions or news tips; never personal addresses, never bought lists.
- Every address passes `checkBookingContact` (syntax, mail-accepting domain, not opted out, no bounce in 12 months) before it is used.
- **Ops page:** outlet count and club count as numbers and a growth line (owner: "the ops page to show the club and outlet counts growing"), by kind and by country.

### 5a. Thousands of outlets (owner 9 Dec 2026: "Should be collecting 1000s of places to send articles")

**Targets.** Paid sends open only when the directory holds **at least 1,000 checked outlets** in the US and in Europe. Then it keeps growing past 5,000. The picker only ever shows real counts; it never promises 100 outlets where there are 40.

**Genres are a tree, not a short list** (owner 9 Dec 2026: "Genres are gonna hold users back they will get very specific"). **Members don't type or browse genres; Sigmund gives them options** (owner 9 Dec 2026: "Don't let the users pick the genre", then "Give them options"). Sigmund reads the release's words, its links and the act's EPK, music links and past releases, and offers **3 to 5 genre options** as chips, as specific as the music calls for (e.g. darksynth · synthwave · industrial techno · electronic), his best match ticked first. The member ticks one or more of those options and nothing else: no free text, no long list, no tree. Outlets are tagged the same way, as specifically as their own site says. One genre tree links each specific genre to its parents (crust punk → hardcore punk → punk; darksynth → synthwave → electronic), seeded from an open genre list (MusicBrainz's genre list and Wikidata's "subclass of" links; check their terms) and grown by Sigmund when a new tag appears. Matching works outward from the member's own words:
1. outlets that cover that exact genre;
2. then its parent and sibling genres;
3. then outlets that cover all music in that country or language.
**For the member it stays real simple** (owner 9 Dec 2026: "Make the genres real simple"): no typing, no list, no tree on screen. One row of Sigmund's 3-5 option chips under "Your sound", and one number that updates as they tick: "142 outlets for your sound". The tree and the rings work behind it. A small "See who" opens the list of outlets, nearest match first, where any can be unticked. A specific genre is never a dead end.

**Coverage follows members.** The ops page lists the genres members actually use in EPKs and releases that have fewer than 25 outlets in their first two rings; Sigmund hunts those first.

**Where outlets come from** (every one ends with Sigmund reading the outlet's own site for its published submission address):
1. **Sigmund's daily hunt:** web searches by genre × country × kind ("techno blog submit music", "punk zine submissions", "college radio music director", "community radio new music", in en/it/fr/es/de), within a daily cost cap; each result's own contact or submissions page is read (same rules as the club contact reader: https, public addresses, robots.txt, two pages per site, never a login).
2. **Open station lists:** a public, free radio-station database (e.g. Radio Browser, radio-browser.info; check its terms first) gives station names, websites, countries and genre tags; Sigmund then reads each station's own site for the music director or submissions address.
3. **Public lists of names:** Wikipedia lists of music magazines, college and community radio, and genre blogs; names and websites only, then the outlet's own site.
4. **The owner's own book** (Indie Bible, which lists outlets as well as venues): the same rule as CLUB-REFRESH: he pastes names by city or genre on the owner screen, the server keeps an outlet only when its own site or a public source confirms it, and nothing from the book is stored. One list at a time, no bulk upload.
5. **Outlets list themselves:** a "List your outlet on The Signal" form on `the-signal.html` (name, site, kinds, genres, countries, submission address, confirmed by an email to that address). These are the best addresses.
6. **Members suggest one:** "Suggest an outlet" in the picker; Sigmund checks it before it counts.

**What counts as an outlet.** A real blog, magazine, news site, radio station or show, or podcast that covers music; an address it publishes for submissions or news tips (never a personal address, never a bought list, never guessed `info@`); it published or broadcast in the last 6 months (the RSS feed's newest date, or the site's); one address per outlet; the same outlet found twice is one row (matched by its website's domain). Every address passes `checkBookingContact`.

**Kept fresh** (as the club directory, CLUB-REFRESH): every outlet re-checked every 30 days (site up, still publishing, address still on its page); 3 failed checks or a hard bounce mark it "May have closed" and hide it; still marked after 60 days, it is deleted. An opt-out is permanent.

**Ops page:** total outlets and new this week, a 30-day growth line, by kind, by genre and by country, and the members' genres with fewer than 25 outlets nearby (so Sigmund hunts those first).

**Sending rules for press addresses:** one-to-one, never BCC, an opt-out link in every email, honoured at once for every member; daily caps per outlet (no outlet gets more than 3 Signal emails a day across all members, so outlets don't turn against it). Owner to confirm with a lawyer that emailing published editorial addresses fits the CAN-SPAM and EU rules the way it's set up.

## 6. DanzStak's own news

Each sent release is also posted in DanzStak's News section as a story from that member ("via The Signal") unless the member unticks it, and it can take the newsletter/EPK slot in Mix like a newsletter does. **Decided (owner 9 Dec 2026: "Ok make that as well"):** each Signal release gets a **public, indexable page** (`danzstak.com/signal/<slug>`), so Google News and search can find it, with `NewsArticle` structured data (headline, date, the act as author, DanzStak as publisher, the photo), its own link preview, and a "Join DanzStak" bar for signed-out visitors. The rest of News stays members-only. The per-outlet private links point to the same release, so the dashboard still knows which outlet opened it. A member can unpublish their release page; it then returns 410 and leaves the sitemap.

## 7. Found by Google (owner: "so the scraper from Google can find it")

A public, indexable, translated page **`the-signal.html`** (in the SEO row's family, task 50):
- Title and description aimed at what people search: "Press release distribution for independent artists and labels: The Signal by DanzStak", "music PR", "send your press release to radio and music blogs".
- Real words: what it does, who it's for, the price per send ($29, all-in $31.74), the outlet count (live number from the ops counter), the dashboard (opened, read, published), a short FAQ, one Start button (sign up, then The Signal).
- JSON-LD `Service` (provider DanzStak LLC, `offers` with the price) and `FAQPage` matching the visible FAQ only. No hidden text, no keyword stuffing.
- In `sitemap.xml`, linked from the home page footer and the booking-agent page. Link-preview rules apply (own preview image, run the preview tests).
- Every public Signal release page (section 6) is in the sitemap too (a news sitemap for the last 2 days, as Google News reads), and leaves it when unpublished.

## 7a. RSS feeds and wires (owner 9 Dec 2026: "Could get danzstak the signal in news wires and in the RSS feeds")

- **RSS feeds** of the public Signal release pages, so news readers, blogs and radio stations can pull them by themselves:
  - `danzstak.com/signal/feed.xml`: every public release, newest first (the last 50);
  - one feed per genre at any level of the tree (`/signal/feed/<genre>.xml`: `darksynth` holds only darksynth, `electronic` holds everything under it) and per country (`/signal/feed/country/<code>.xml`), so an outlet takes only what fits;
  - RSS 2.0 with each item's title, short summary, link to the release page, date, the act as author, its photo (`enclosure` / `media:content`), and the genre as `category`; an Atom copy is fine but not needed.
  - Linked from every release page and from `the-signal.html` (`<link rel="alternate" type="application/rss+xml">`), so readers find it.
  - A release the member unpublishes leaves the feeds at once. Nothing private in a feed (no outlet list, no member contact beyond what the release page shows).
  - Every outlet email carries one line: "Get every release in your genre: <feed link>", so outlets subscribe.
- **Google News:** Google now picks news sites by itself; there is no application to send. What helps: each release on its own address, `NewsArticle` data, the news sitemap, real dates, an About page saying who runs The Signal and how releases are checked, and releases that read as news (who, what, where, when), not adverts. Promotional copy may not be picked.
- **News wires** (AP, Reuters, PR Newswire, Business Wire, EIN Presswire): getting releases onto a wire is a business agreement with that wire (a paid or reseller account), not code. **Owner decides** whether to pursue one and at what price per send; if he does, The Signal adds it as an extra outlet kind ("Also send to the <wire> wire, +$N"), sent through that wire's own submission method.

## 8. Price, refunds, terms

- $29 per send, all-in **$31.74** (`docs/KNOWLEDGE-BASE.md`). One send = one release to the outlets picked at checkout.
- Terms 8C: the member is responsible for the release; rights confirmation; no endorsement; indemnity; DanzStak may decline or remove; payment covers distribution, never coverage. A send is used once it has gone out (8A refund rules). If DanzStak can't send it (no outlets left after checks, a DanzStak error), the whole price comes back.
- A release can be declined before sending (spam, rights, hate, impersonation); then nothing is charged or the full price is refunded.

## 9. Checks

- `test-signal-send.cjs`: checkout only via webhook; the rights box is required; one email per outlet with its own link; suppressed, opted-out and bounced addresses are skipped; a failed send restores the purchase.
- `test-signal-dashboard.cjs`: link visit → Opened; 30 s + end, or a download → Read; "We ran it" with a link → Published; Published never without a link; bot visits don't count.
- `test-signal-found.cjs`: a fixture RSS item with the headline → Published "Found by Sigmund"; no match → nothing.
- `test-signal-feeds.cjs`: the main, genre and country feeds are valid RSS 2.0, newest first, hold only public releases, drop an unpublished one at once, and carry no private field.
- `test-the-signal-page.cjs`: public page indexable, in the sitemap, JSON-LD matches visible text, price matches the knowledge base, it/fr/es translated.
- Browser checks for the writer, the outlet picker and the dashboard at 320/360/390/430px.

## 10. Build order (one PR each)

1. Outlet directory + Sigmund's daily hunt, open station lists, the owner's paste screen, the outlet self-listing form, 30/60-day freshness, ops counts and growth line.
2. Release writer + outlet picker + checkout (Test Mode).
3. Sending + release page + dashboard steps Sent → Read.
4. Published: "We ran it", Sigmund's daily check, Add to my EPK press.
5. `the-signal.html`, public release pages with `NewsArticle` data, RSS feeds (all, by genre, by country), sitemap and news sitemap, News posting.
