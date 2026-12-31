# 103. The Signal like SPIN: News, Reviews, Photos, Videos, Lists

**Owner 2026-12-30:** "Make the signal like SPIN - Music News, Album Reviews, Concert Photos, Videos and More", with a link to spinmagazine.com. Earlier, 30 Dec: "the signa needs articles like the last signal pulling news from amny sources".

The Signal (spec 53, spec 58, SIGNAL-MONTHLY) is already a monthly magazine. It has a cover story, In this issue, the news river, Watch, Newsletters, Around the scene and Back issues. This spec turns it into a full music site in the way SPIN is built. It uses SPIN's sections and the order of its home page, but it is not a copy. The Signal keeps its own masthead, colours, type and words, and borrows none of SPIN's names, logo, art or text.

## What SPIN has that The Signal doesn't (read 30 Dec 2026)

SPIN's top menu reads: New Music (Reviews, Performances), News, Features, Spin TV, Lists, Showcase, Shop, Decades / archives. Its home page runs top to bottom:
1. Cover story slider
2. Features row
3. News row of four
4. New Music row of four, reviews among them
5. A second features block
6. Listen (one album player)
7. Watch (one video)
8. Cover stories list
9. Archives row
10. Print promo
11. Newsletter sign-up
12. Footer

The Signal lacks reviews, concert photo galleries, lists, a features row, a Listen player, a Videos page of its own, and section pages that a menu tab opens.

## 1. Sections (the menu)

**News · New Music · Reviews · Photos · Videos · Lists · Features · Back issues**

Each tab opens its own page, `danzstak.com/signal/<section>`, with newest first, 20 a page and "More". On a phone the menu scrolls sideways with the active tab in the Signal red. Every page keeps the masthead and the issue line.

## 2. New story kinds

Today a story's kind is one of release, tour, video, signing or news. This adds:

- **review**: an album, EP or single review, or a live review. It needs:
  - what is reviewed (act, title, label, release date, or the venue, town and date of the show);
  - the reviewer's name, which is their DanzStak name.

  An optional verdict is one short line, never a star score from DanzStak itself. A member reviewing their own record is refused (same account, or an EPK they manage), and so is a label reviewing its own act. The page says "Review by {name}". A review of a record links to that record's own pages (the act's EPK, store links), never to a file. DanzStak never hosts music.

- **photos**: a concert photo gallery. Rules:
  - 3 to 30 photos, each the member's own;
  - one tick: "I took these or have the photographer's OK";
  - each photo has a credit (defaulting to the member) and an optional caption;
  - venue, town, date and the acts.

  The page shows a big first photo and a grid. A tap opens the shared full-screen viewer (F1) and swipes through the gallery. Uploads go through the usual picture shrinking (720p display copies, originals kept for the gallery's large view as EPK photos are), with Delete everywhere rules. A photo of someone else's show needs that act's name, not their account.

- **list**: a numbered list story (for example "10 records from Italy's underground this year"). It has 3 to 25 items, each with a title, an optional link (https) and one or two lines. Each item that names a DanzStak act links to their EPK.

- **feature**: a long story (interview, scene report, profile) with up to 12 photos placed between paragraphs and pull quotes taken from the story's own words.

Every kind keeps today's rules: Preview before Publish, 3 in 24 hours per member, take-down by the author, the official byline only for owner accounts, and translations as today.

## 3. Home page, top to bottom

This replaces the order of SIGNAL-MONTHLY's front page. Everything already built stays, rearranged:

1. Masthead and menu (sticky).
2. **Cover**: the cover story large, with three smaller "also in this issue" beside it (under it on a phone).
3. **News**: four newest news stories, then "All news".
4. **New Music**: four newest release stories and reviews mixed, then "All new music".
5. **Platform spots** (as today, between sections).
6. **Photos**: the newest gallery as one wide photo with its title, then two more galleries smaller.
7. **Features**: three newest features.
8. **Listen**: one player for the newest reviewed or released record. It uses the act's own Spotify, Apple Music, SoundCloud, Deezer or Tidal link (the EPK's players, `epk-release-player.js`). Never Bandcamp pages (BANDCAMP-PASTE rule), never hosted audio. Nothing loads before a tap.
9. **Watch**: the newest video story, played only after a tap, as today.
10. **Lists**: the two newest lists.
11. **Around the scene**: headlines from outlets' own feeds, as today. Sized so it never pushes member stories below the fold.
12. **The roundup**: The Signal's own articles that bring news from many outlets together (owner 30 Dec). Each fact is credited to the outlet that reported it, with a link, and nothing is quoted word for word. These are written by Claude (the news desk) as kind news with byline "The Signal", and need the owner's yes like every DanzStak story.
13. Editor's letter and the distribution box, newsletter sign-up (The Signal weekly / DanzStak News), Back issues row, footer.

A section with nothing in it is left out, never shown empty. Until members fill a section, Around the scene and the roundups carry the page.

## 4. Writing it (signal.html → Publish your story)

The kind picker shows the new kinds, each with only its own fields:
- Review: what is reviewed (album or live), act, title or venue, date, verdict line.
- Photos: the gallery uploader with credit and caption per photo, and the rights tick.
- List: add item, drag to reorder.
- Feature: put a photo between paragraphs.

The preview is the real page in each kind's layout. Words in en/it/fr/es/de/pt.

## 5. Google and sharing

Every new kind is a NewsArticle. A review also carries `Review` data (itemReviewed MusicAlbum or MusicEvent, author, no rating unless the reviewer gave a verdict). A gallery carries `ImageGallery`. Section pages are in the sitemap; news sitemap rules as spec 53 Part 4c. The link preview is the story's first photo, else the act's EPK photo, else The Signal's card (spec 58 order). The link-preview lock (CLAUDE.md) applies: run both preview tests.

## 6. Checks

- `test-signal-kinds.cjs`:
  - each new kind's required fields;
  - a review of your own record refused;
  - a gallery under 3 or over 30 photos refused;
  - no rights tick refused;
  - a list item link must be https;
  - no audio file accepted anywhere.
- `browser-checks/signal-sections.cjs`, at 320/360/390/430/1280, en and it, centre taps:
  - every menu tab opens its page;
  - the home page sections in order, with an empty section left out;
  - a gallery opens the viewer and swipes;
  - the Listen player loads nothing before a tap;
  - no horizontal overflow;
  - contrast 4.5:1.
- `language-sweep.cjs` stays at zero English words on Signal pages in it/fr/es.

## 7. Order of work (one PR each)

1. Section pages and the menu (no new kinds yet; the existing kinds fill News, New Music and Videos).
2. Reviews.
3. Photos (galleries).
4. Lists and Features.
5. The home page in the new order, with Listen.

Each needs the Auth API deploy, plus the Amplify rules update for `/signal/<section>` (Owner-session box).

## Not in this

- Star or score ratings from DanzStak.
- Paid placement in reviews.
- Reviews written for pay.
- Hosting music.
- Copying any other publication's words, photos or design.
