# 58. The Signal: a monthly magazine, Spin crossed with Rolling Stone

Owner, 9 Dec 2026:
- "you make the look and feel of danzstak", "and code makes it happen"
- "the signal should be like an online magazine like a spin and rollingstone cross" (spinmagazine.com, rollingstone.com/music/music-news)
- "the signal is a once a month magazine", "so plan accordingly"
- Issue 1 holds 3 articles: The Signal announcing itself, DanzStak on what's going on, and Eroticon on the release of Seven Judges in February. **Claude published all three on 9 Dec** (signal partition, ids 0mxgs0szb-31f097f6, 0mxgrzion-ae5577ed, 0mxgry8dz-e964574b).

**Mock-up (Claude's design; build to it):** `docs/tasks/58-signal-look-mockup.html`, also at https://claude.ai/artifact/3qErmrSsWLXqWQwAKALs9m. It is a self-contained page (fonts and pictures inlined). Open it at 390px and 1280px.

The design is our own. Spin gives the cover, the big photography and the Watch band; Rolling Stone gives the red kickers and the dense news list. **Never copy their logos, wordmarks, fonts, colours as a set, or page code.** We use our own fonts (Anton, Oswald, Source Serif 4, Archivo, already in assets/fonts) and our own wordmark: "THE SIGNAL." with a red full stop.

## How the monthly issue works

- **One issue a month.** Issue 1 is December 2026. Issue N covers one calendar month (Pacific time).
- **Membership is automatic.** A story belongs to the issue of the month it was published in. Stories still publish at any time, and the issue fills up across the month.
- **An issue closes at the end of its month.** From then on it is a back issue: read-only, with its own page at danzstak.com/signal/issue/N. Its stories keep their own pages. A taken-down story leaves the issue.
- **Cover story.** The owner picks it on Admin → Signal (Code builds the picker). If none is picked, it falls back to the newest release story with a photo, then the newest story with a photo, then a type-only cover. Picking a cover never changes the story itself.
- **From the editors.** Each issue can mark one story by The Signal as its editor's letter. In Issue 1 that is "This is The Signal". Claude writes it each month.
- **The monthly email.** On the 1st (10:12 AM Pacific), fans who opted in get one email: the new issue's cover, its contents and links. This replaces the weekly digest idea in spec 53 Part 4b. It goes through the newsletter path with every brake.
- **DanzStak's own updates** (spec 53 Part 4d, scheduled task every 7 days) keep publishing. They land in the current issue as "DanzStak update". The scheduled task also writes the editor's letter in the last days of each month.

### Data

- New record per issue: userId `signal-issue`, tourId `YYYY-MM` (Pacific), with number, coverStoryId, editorStoryId, createdAt and updatedAt. Created on the first story of a month or the first read, with a conditional write. Issue numbers count from 2026-12 = 1.
- Stories need no new field: their issue is their createdAt month.
- Routes:
  - `GET /signal/issue/current` and `GET /signal/issue/{n}` return the issue, its cover story and its stories newest first, with the counts per kind.
  - `GET /signal/issues` lists back issues (number, month, cover picture, cover headline).
  - `POST /ops/signal-issue` (owner only, fresh sign-in, admin log) sets the cover or editor story.
  - Add all of them to the deploy route list and the smoke check.
- Share cards: danzstak.com/signal/issue/N gets a server-drawn 1080×1350 cover (the mock-up's cover) as its link-preview picture. Story pages keep theirs. Link previews are locked (CLAUDE.md), so run both preview tests.

## The look (match the mock-up)

- **Palette:** white paper #FFFFFF, ink #0B0B0C, Signal red #E10600 (one red only), greys #6B6B70 and #D9D9DC. Contrast must be at least 4.5:1 everywhere; red on white passes.
- **Type:**
  - Anton for the wordmark, headlines and big numbers, in capitals.
  - Oswald 600 for kickers, nav, bylines and labels: capitals, letter-spaced 0.08–0.16em.
  - Source Serif 4 for decks and body.
  - Archivo for buttons and small UI.
- **Top to bottom:**
  1. Black utility bar: "Issue 1 · December 2026" on the left, a red "Publish your story" on the right (it opens the existing publish screen).
  2. The masthead "THE SIGNAL." at clamp(64px, 17vw, 190px), with "by DanzStak · independent music, monthly" under it and a 4px ink rule.
  3. An issue line: Issue 01 · month · Free.
  4. A sticky section nav: This issue · New Music (release) · News · Tours (tour) · Watch (video) · Newsletters · Back issues. The active item has a 4px red underline. It scrolls sideways on phones and every item is 44px tall.
  5. The cover and the contents: a magazine cover at 8.5:11 with the cover story's photo full bleed, the wordmark inside the top of it, the issue line, two cover lines (the next stories, with red numbers), a red kicker "Cover story · <kind>", the headline in Anton and the deck in italic serif. Beside it on a computer (under it on a phone): "In this issue", numbered 01, 02… in red Anton, each with kicker, headline, deck and byline. Then a black "Read the cover story" button. On a computer the cover is at most 520px wide.
  6. Features: 3 cards a row on a computer, 1 on a phone. Each card has a 4:3 photo, or a **type tile** when there is none (black, a giant ghost word in #1D1D20, the kicker word in white Anton with a red full stop), then kicker, headline and deck.
  7. Watch: a black band of 16:9 tiles with a red round play button. Only stories that carry a video link appear here, played in the provider's own player after a tap. Nothing loads before the tap.
  8. News: the whole issue newest first. Each row is a square picture on the left (120px on a phone, 220px on a computer; a type tile shows the act's first letter plus a red full stop), then kicker · relative time, headline, deck and byline.
  9. Newsletters: the public newsletters of the month (existing data), in the same row style.
  10. Back issues: a shelf of small covers scrolling sideways. The next issue shows as a striped placeholder, "Issue 02 · closes 31 Dec".
  11. Footer: a black band with the wordmark, then About, Contact, RSS, Publish your story and Back issues.
- **Article page** (danzstak.com/signal/<id>):
  - kicker (with "Cover story ·" when it is the cover, then the kind and genres);
  - headline in Anton at clamp(44px, 9vw, 84px);
  - a deck, which is the story's first sentence in italic serif, 22px;
  - a byline bar ruled top and bottom, with the act's logo in a 56px circle (an act's logo always shows when the act has one, per the owner), "By <act>" and "<town> · Issue N, <Month YYYY>";
  - the photo full width, breaking out 80px each side on a computer, with a caption ("Courtesy of <act>");
  - the body in serif at 19/1.6, with a red Anton drop cap on the first paragraph;
  - a green Book <act> button and a black EPK button when the act has an EPK;
  - then "More from Issue N".
  The server draws this page already: restyle it, keeping the canonical link, NewsArticle data and no script.
- **Deck rule:** the deck is the first sentence of the body, at most 160 characters. The list rows use it instead of a cut-off summary.
- **Languages:** frame words in en/it/fr/es/de, as signal.mjs does today. Add: Issue, Cover story, In this issue, Features, Watch, Back issues, From the editors, DanzStak update, Publish your story, Read the cover story, closes.
- **Delete** the old Signal front-page CSS that this replaces, in the same PR.

## Checks

- `test-signal-issues.cjs`:
  - a story joins the issue of its Pacific month (31 Dec 23:30 PT is December);
  - issue numbers count from Dec 2026;
  - the cover falls back in the stated order;
  - a non-owner gets 403 on `/ops/signal-issue`;
  - a taken-down story leaves the issue;
  - a closed issue refuses a new cover.
- `browser-checks/signal-magazine.cjs` (CI), at 320/360/390/430/1280 in en and it:
  - nothing is wider than the screen;
  - the cover keeps its 8.5:11 shape;
  - the nav is sticky, with 44px items, and centre taps switch sections;
  - type tiles show when there is no photo;
  - the Watch band is hidden when no story has a video;
  - the article page has the logo circle and the drop cap;
  - contrast is at least 4.5:1.
- `test-post-share-preview.cjs` and `test-share-preview.cjs` pass; the issue card is 1080×1350.

## Version 2 (owner 9 Dec, after the first mock-up)

The owner's words:
- "less black spaces and more about danzstak platform with many spots with features"
- "and about the signal distrobuition"
- "so break it up between the 3 with bits about whats happening with the platform"
- "can you pull some free news from some sites to fill in the holes", "so its not just danzstak membrs until there is enough members"

The mock-up file is updated. Where this section differs from "The look" above, this section wins.

- **Less black.** The utility bar, Watch band and footer are light grey (#F4F4F2). Type tiles are pale red (#FFF1EF, ghost word #FBD9D5). Black stays for text, rules and small labels only. "Read the cover story" is red.
- **Stories broken up by the platform.** After the cover and contents:
  1. a row of 4 **platform spots**;
  2. story 02 (the editor's letter) beside the **Signal distribution** box;
  3. 4 more spots;
  4. story 03 (the DanzStak update) beside "This week on the platform", the update's own short list.
  Then News, Around the scene, Back issues.
- **Platform spots** are white cards with a 4px red top and a 44px link. Each has a tag ("On DanzStak"), a name, a green price line, one line of copy and a link. Prices come from `docs/KNOWLEDGE-BASE.md` only, checked by a test like `test-help.cjs`, never typed by hand. The set, in this order:
  - EPK builder;
  - AI EPK;
  - Booking Agent;
  - Newsletters;
  - SYNC;
  - Bazaar;
  - Ask Sigmund;
  - "N places left", from `/signup/status`, hidden when doors are full or for members.
  Claude may change the spots each issue; keep them in one list (`signal-spots.json`) so it is a data change, not code.
- **Signal distribution box** (pale red): "Opening soon" until SIGNAL-INVITE's send ships, then the live count of outlets The Signal can send to (the same number as Admin → Watch's News outlets tile), never a made-up "100+". The box carries three lines on opt-in and review, the prices from the knowledge base ($29 + fee = $31.74 a send; packs $104.94 and $263.94), and a green button. Until distribution ships, the button reads "Get on the list" and joins the member to a waitlist note. After that, it opens the send screen.
- **Around the scene: news from other outlets, until DanzStak's own stories fill the issue.**
  - **Source.** The rows come only from outlets' own public RSS or Atom feeds, on a list Claude keeps in `data/signal-feeds.json` (outlet name, site, feed URL, genres, language, checkedAt). It is a data file: Claude adds and pulls feeds, Code builds the reader.
  - **What a row shows.** The outlet's headline exactly as published, the outlet's name, the time, and a link to the outlet's own page (new tab, rel="noopener"). There is never article text, never the outlet's photos (a pale tile with the outlet's first letter instead), never a summary we write about someone else's story, and never a feed behind a paywall or login. robots.txt is read before every fetch.
  - **Fetching.** Once an hour, at most 50 rows kept, each for 14 days. An outlet that asks to be left out is removed (Admin → Signal → Feeds, and the data file).
  - **How many.** Rows are labelled "Headlines from other outlets · tap to read on their site". There are 8 rows while the issue has fewer than 10 member stories, 4 rows at 10–29, and none from 30 on (the strip hides). Outside headlines never appear in Mix, in an issue's contents or on the cover, and never in the monthly email.
  - **Checks:** `test-signal-feeds.cjs` (a feed is parsed; a row keeps only headline, outlet, time and link; no description text is stored; robots disallow skips the feed; the row counts follow the issue size; a removed outlet disappears), plus a browser check of the strip at 320–1280.
- **The 30-story bar** is the owner's to change.

## The Signal's logo, and a picture on everything (owner 9 Dec)

The owner's words:
- "Come up with a cool logo for the signal"
- "Add the logo to the d & s slots"
- "There should always be a preview for danzstak post or articles or what ever"
- "That should go into the previews for articles", "And the danzstak logo should go for Danzstak update stuff"
- "make that the first example the signal release"

**The logo (Claude's design).** "THE SIGNAL." in Anton. The I is a broadcast mast: a tapered stem, a dot on top, and two pairs of waves (the inner pair solid, the outer pair at 55%). The full stop is a red square. Files in `assets/signal/`:
- `the-signal-logo.png`: ink on white;
- `the-signal-logo-red.png`: white on Signal red;
- `the-signal-mark.png`: the mast alone on red, 512px, for app tiles and story pictures;
- `the-signal-issue-01-poster.jpg`: Issue 1's poster.
The source drawing is `docs/tasks/58-signal-logo-source.html`. Build the mast as one inline SVG component so it scales with the wordmark; the masthead uses it.

**A picture on everything, always.** No story, post, article, newsletter card or share preview ever shows a bare letter tile. Use the first of these that exists:
1. the story's own photo;
2. the author's EPK photo or logo;
3. the author's profile picture;
4. for The Signal's own stories, the Signal mark;
5. for DanzStak updates, the DanzStak logo (the official account's profile picture, with `assets/danzstak-d-icon.png` as the fallback);
6. a server-drawn 1200×630 card in The Signal's look (wordmark, kicker, headline).

The same order feeds the list tiles, the cover and the link preview (`/share/signal/<id>` og:image). The SIGNAL-OFFICIAL invoke (spec 53 Part 4d) sets these on its own: the DanzStak logo on every DanzStak update, and the Signal mark on every story by The Signal.

Check: a story with no photo, from a member with no EPK and no profile picture, still has an og:image and a tile picture.

**Live since 9 Dec (set by Claude):**
- Issue 1's DanzStak update uses the DanzStak account's profile picture.
- "This is The Signal" uses the mark (`signal/official/the-signal-mark.png` in the media bucket).
- The Signal's own story is Issue 1's cover story and comes first in its contents.


## Distribution numbers in the box (owner 9 Dec: "give a distrobution number", "for so much $ it will have so much distro", "cant gaurantee that it will be published but it will be distributed", "we will distribute the signal monthly")

The Signal distribution box lists the three tiers from the knowledge base, each with its guaranteed outlet count and all-in price: Signal 100 ($31.74), Signal 300 ($52.94), Signal 1,000 ($105.94). One line under them: "Guaranteed to be sent. Each outlet decides whether to publish." And: "Plus the monthly issue: every story goes out again to every joined outlet and reader." A tier The Signal can't fill yet (fewer joined outlets than its number) shows "Opening at <number> outlets" with the live count, and can't be bought. Prices and numbers are read from the knowledge base, never typed into the page, and checked by a test.
