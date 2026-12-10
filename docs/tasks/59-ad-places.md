# 59. Ad spaces in The Signal and the Bazaar

The owner, 9 Dec 2026:
- "the signal monthly and the bazaar is where ads will be sold in the future"
- "never on the mix or profiles will adds be"
- "build a place for adverising in the zine and the stores"

The rule is in `docs/KNOWLEDGE-BASE.md`: ads go only in The Signal (the site and its monthly issue email) and the Bazaar. Never in Mix, profiles, SYNC, EPKs, Events, Music HQ or anywhere else. This spec builds the spaces and the owner's tool to fill them. Selling ads to advertisers (prices, checkout) is a later step and the owner's decision; until then the spaces show DanzStak's own house ads.

## The rules every ad follows

**Not like Facebook ads** (owner 9 Dec: "i dont want it like fb ads"). An ad is a poster in a zine: sold flat per space per month, the same for every reader of that page, with no bidding, pay-per-click, tracking, profiles or retargeting.


- **Labelled** "Advertisement" in small grey capitals (Bazaar: "Sponsored"), in the member's language.
- **No tracking.** No third-party ad networks, scripts, pixels or cookies. CSP stays `'self'`. An ad is a picture uploaded to DanzStak's own media, plus words and one https link. Counts are kept only as shown and tapped, per ad, never per person.
- **No targeting from private data.** An ad may be placed by section or genre (The Signal's section, the Bazaar's crate) and by issue. Never by who the member is or what they did.
- **Reviewed.** Every ad is approved by the owner before it shows. No adult content, gambling, weapons, political ads, crypto or token promotions (except DanzStak's own approved checkout), and no ads that look like a member's post or a news story.
- **Calm.** Static picture and words only: no video, no sound, no motion, no pop-ups, no interstitials. The ad never pushes content out of place: it fills a reserved box of fixed size.

## The Signal (match the mock-up `docs/tasks/58-signal-look-mockup.html`)

- Two spaces on the front page: after the cover and contents (before the platform spots), and before "Around the scene". Plus one space in each article page, after the fourth paragraph (or the end of a shorter story), and one in the monthly issue email, after the contents.
- **Box:** light #FAFAF8 with a 1px hairline, an "Advertisement" label at the top left. On a computer it's a full-width band (picture left, words and a button right, 150px+ tall). On a phone, a 300×250 block. The button is ink black, 44px.
- **House ads** fill empty spaces: "Your band here. Advertise in The Signal" (→ the advertise page), The Signal distribution, record shops in the Bazaar. Claude writes the house ads (CLAUDE.md section 4).

## The Bazaar

- **A banner** under the Bazaar's masthead and crate chips (same box, Bazaar's dark look: #151517 ground, a 1px #2A2A2E line, the label in grey).
- **One "Sponsored" tile** after every 12 items in the grid. It's the same size as an item tile, so the grid never jumps, with a "Sponsored" label instead of a price line. It is never mistaken for a member's item: it has no shop name and no fee line.
- **Crate placement:** an ad can be set to show only in one crate (Vinyl, Tapes, Tees…), or everywhere.

## Owner's tool: Admin → Ads (owner only, server-checked, fresh sign-in, admin log)

- Make an ad: advertiser name (the company), picture (uploaded, JPEG/PNG/WebP, cut to the box), headline (≤40 characters), line (≤120), button words (≤20), https link, where (Signal front, Signal articles, Signal email, Bazaar banner, Bazaar tile), optional section/genre/crate, start and end dates, on/off.
- See each ad's shown and tapped counts (daily totals only).
- House ads are ads with advertiser "DanzStak".
- When several ads fit one space, they take turns fairly by day. With none, the house ad shows.

## Advertise page (danzstak.com/advertise.html)

- Who sees The Signal and the Bazaar (only numbers DanzStak really has, from Admin → Watch, refreshed monthly), the ad sizes, the rules above, the founding prices from the knowledge base, and "Write to us" (mailto:support@danzstak.com).
- Translated into en, it, fr, es and de.

## Data and routes

- One table partition `ads` (DANZSTAK-Tours, userId "ads", tourId the ad id) holding the fields above.
- Routes:
  - `GET /ads?place=…&section=…`: public, returns at most the ads for that place today, no member data;
  - `POST /ops/ads`: owner only;
  - `POST /ads/seen`: counts, batched and anonymous, ignoring bots;
  - tap counting through a redirect `GET /ads/go/<id>` to the ad's own link only.
- Add the routes to the deploy list and the smoke check.

## Checks

- `test-ads.cjs`: a non-owner gets 403 on /ops/ads; an ad outside its dates or switched off is never returned; the go-redirect only goes to the ad's own link; no ad route sets a cookie or reads a member.
- `test-no-ads-elsewhere.cjs`: no ad element or ads route is referenced from feed.html, profile.html, SYNC, epk.html, events or Music HQ pages.
- `browser-checks/ad-places.cjs` at 320/360/390/430/1280, en and it, Day and Night:
  - the label is visible;
  - the box keeps its size with and without an ad (no layout shift);
  - the button works on a centre tap;
  - a Bazaar Sponsored tile sits after the 12th item.

## Prices (owner 9 Dec, in the knowledge base)

Flat per space per month, buyer fee on top: Signal front page $25, Signal articles $12.50, Signal monthly email $20, Bazaar banner $15, Bazaar Sponsored tile (one crate) $7.50, a member's tile for their own shop $2.50 a week. advertise.html shows these from the knowledge base (a test checks they match), labelled founding rates.

## Open for the owner (knowledge base)

Ad prices and how advertisers pay (Stripe, one-off per month per space), whether members can buy Bazaar ads for their own shop, and the advertiser terms.
