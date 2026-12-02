# 50. Show up on Google for "booking agent" (SEO)

Owner, 2 Dec 2026: "make it so when user type booking agents we come up". Earlier the same day, the pitch for Google: DanzStak is "a social network for 2027": EPKs sent to clubs, a calendar that stays straight, stores for merch, and SYNC, a chat messenger that translates in real time, plus a social feed.

## What Google sees today

- `booking.html` is in `sitemap.xml` as "Booking Agent | DanzStak", but its words are a signed-in tool, so Google finds almost nothing to read on it.
- The home page says "DanzStak | The Digital Clubhouse" and calls DanzStak a music clubhouse. Nothing on the site says, in words Google can read, that DanzStak is an online booking agent for bands and DJs.
- There is no structured data, and no page answers the questions people actually type.

## Being honest about "booking agent"

- Nobody can promise first place for "booking agent". That search is mostly people looking for a human agent, and agencies and directories hold the top results.
- What we can win are the searches that describe DanzStak: "online booking agent for bands", "booking agent app", "DIY booking agent for DJs", "free booking agent", "how to book gigs without an agent", "how to email a club for a gig".
- Rankings come from a real page with useful words, links to it and time. A first effect shows in weeks, not days.
- **Never** use hidden text, keyword stuffing or doorway pages. Google penalises all three.

## Build, one PR (Claude Code)

### 1. A public page `booking-agent.html`

- Signed out works, no sign-in wall, indexable. It is on the UI kit, Day and Night, 320–430px and desktop.
- Title: `Online Booking Agent for Bands & DJs | DanzStak`
- Description, about 150 characters: `Your own booking agent: build an EPK, find clubs, send one-to-one pitches, track who opened them and keep your tour calendar straight.`
- One H1: "Your own booking agent".
- Visible sections, each a short heading and 1–3 lines, with one picture (a real screenshot from demo data):
  - Build your EPK (free; AI EPK $6.30)
  - Find clubs and their booking contacts
  - Pitch clubs one to one (a booking email is $3.65; prices are read from `docs/KNOWLEDGE-BASE.md`, never typed twice)
  - See who opened your EPK
  - Route the tour and keep the calendar straight
  - Replies land in SYNC
- **Questions and answers** (real headings, so they can match searches):
  - "Do I need a booking agent?"
  - "How do I book gigs without an agent?"
  - "How do I email a club for a gig?"
  - "What should a booking email include?"
  - "How much does it cost?"
- One primary button, **Start your EPK** (green, goes to sign-up, then the EPK builder).
- A footer line linking the other parts: EPK builder, Bazaar, SYNC, Help.
- Every word is translated: `booking-agent-it.html`, `-fr.html` and `-es.html`, made the same way as Help's pages (`scripts/make-help-share-card.cjs` pattern). They carry `hreflang` links to each other and to the English page.
- Link preview: a drawn 1200×630 card in the same style as Help's card, with `og:title`, `og:description` and `og:image`. Static tags, so no server route is needed.

### 2. Structured data (allowed, readable by Google, not hidden content)

- On the home page and `booking-agent.html`, add JSON-LD `SoftwareApplication` (applicationCategory `SocialNetworkingApplication`, operatingSystem `Web, Android, iOS`). Its `featureList` names the EPK builder, booking agent, tour calendar, merch shops, ticketing, the SYNC messenger with live translation, and the social feed. Its `offers` include price 0 (free to join).
- Add `Organization` (name, url, logo).
- On `booking-agent.html`, add `FAQPage` with the same questions and answers that are visible on the page. Never add one that isn't shown.

### 3. Home page words

- Home title: `DanzStak | The Social Network for 2027`
- Description: `Build your EPK, pitch clubs and keep your gig calendar straight. Sell merch in your own shop, chat on SYNC with live translation, and share in your Mix.`
- Update `og:title` and `og:description` to match. **Link previews are locked** (CLAUDE.md): run `test-share-preview.cjs`, `test-post-share-preview.cjs` and the live check's preview step after the deploy.
- A visible "Your own booking agent →" link from the home page to `booking-agent.html`.

### 4. Crawl

- Add `booking-agent.html` and its three language pages to `sitemap.xml`, with `lastmod`.
- Take `booking.html` out of the sitemap and give it `noindex`. It is the signed-in tool. The public page is the one to rank, so it doesn't compete with itself.
- `robots.txt` already allows `/`, so keep it as it is.
- Add the new pages to the service worker's offline list (`test-sw-precache-pages.cjs`).

### 5. The other searches: one public page per feature (owner, 2 Dec: "many others types of keywords in the seo")

Each page is built like `booking-agent.html`, with the same template, checks and translations. Each targets its own group of searches with words people can see.

| Page | H1 | Searches it is written for |
|---|---|---|
| `epk-builder.html` | Free EPK builder | EPK builder, free EPK maker, AI EPK, electronic press kit for musicians, DJ press kit, band press kit, EPK template, stage plot, tech rider, input list, "how to make an EPK", "what to put in an EPK" |
| `tour-planner.html` | Tour planner and gig calendar | tour planner, tour routing, gig calendar app, tour manager app, day sheet, advance sheet, tour budget |
| `sell-merch.html` | Sell your merch and vinyl | sell band merch online, sell vinyl online, artist merch store, no monthly fee shop |
| `sell-tickets.html` | Sell tickets to your show | sell tickets for my event, promoter ticketing, named tickets, door list, low-fee tickets |
| `sync-messenger.html` | SYNC: chat that translates as you talk | messenger with live translation, translate video calls, real-time translated chat, WhatsApp alternative for musicians |
| `social-network.html` | The social network for 2027 | new social network, Facebook alternative, no algorithm feed, chronological feed, own your data, leave Facebook, social network for musicians and fans |

- **Genres and roles** go in the visible words of these pages where they are true: techno, house, punk, metal, electronic, underground, DJs, bands, promoters, record shops, college radio, venues. There is no separate page for each genre.
- **Other languages:** each page has it/fr/es copies with their own native search phrases. The translator picks the words people really type, not a word-for-word copy. Examples:
  - Italian: cartella stampa artista, come trovare serate, booking DJ;
  - French: dossier de presse musicien, trouver des dates de concert;
  - Spanish: dossier de prensa músico, cómo conseguir conciertos.
- Every page links to the others in one footer row, and the home page links to all of them, so Google finds them all.
- A price is only ever read from `docs/KNOWLEDGE-BASE.md`. A product that isn't built yet says "coming soon", never a promise.
- Order: `booking-agent.html` first (owner's ask), then the EPK builder, social network, SYNC, tour planner, merch and tickets pages, one PR each after the first.

## Checks

- `test-seo-pages.cjs`:
  - each page has one H1, a title of 60 characters or fewer and a description of 160 or fewer;
  - its canonical and `hreflang` links are present, and the JSON-LD parses;
  - every FAQ answer in the JSON-LD also appears in the visible text;
  - prices equal the knowledge base's;
  - no `display:none` or off-screen text contains keywords;
  - `booking.html` is `noindex` and not in the sitemap.
- `browser-checks/booking-agent-page.cjs`: the page loads signed out at 320/360/390/430/1280 in Day and Night, with en and it; a centre tap on Start goes to sign-up; no horizontal scroll; `language-sweep` stays at zero English words on the it/fr/es pages.

## Owner, once (after the PR is live)

1. Open Google Search Console and add the property `danzstak.com`. Prove it with the DNS TXT record it gives; DNS stays with the current provider and Zoho MX is untouched. Claude can do this in the owner's Chrome if he asks.
2. Submit `https://danzstak.com/sitemap.xml`.
3. Use URL Inspection on `https://danzstak.com/booking-agent.html`, then Request indexing.

## Not in scope

- Paid ads.
- Buying links.
- Blog spam.
- Pages for each city (they come later, only with real venue data behind them).
