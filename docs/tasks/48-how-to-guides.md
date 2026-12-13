# Task 48: How-to guides, picture books and short videos

**Owner 2026-11-30:** "also gonna need page by page of how to use the products. make it a picture book like for users to watch how to do it. or little videos of how to make epk and how to use sync and how to book a tour and how to manage that tour in danzstak."

## Built so far (2026-12-13)

Owner 2026-12-13: "the screenshots in the how to book yourself", then "make one". The first picture book is in Help:
**Book a show yourself** (17 pages, from the EPK to a confirmed show on the Tour Manager calendar). It is a one-off made
from the real screenshots of the DanzStak test booking of 13 Dec 2026, not from a guide script yet:
- the band and club are made up and marked TEST; the three email addresses on screen are blurred, and the club reply
  page's orange focus border is painted grey so the guide's ring is the only orange mark;
- the pictures show the English screens; the lines are in en/it/fr/es;
- `assets/guide-player.js` + `.css` is the shared player; `assets/guides/book-a-show/steps.js` holds the pages (picture,
  ring in % of the picture, line per language); Help lists every guide under "Show me how" and opens `#guide-<id>`;
- `test-guides.cjs` checks pictures, rings, lines, no address or phone number in a line, and that the prices the pictures
  show ($1.80 unlock, $3.65 credit, $6.30 AI EPK) are still what the code charges; `browser-checks/guide-player.cjs`
  walks every page at 320/360/390/430/1280.

Still to do from this task: the guide scripts and `make-guides.cjs` (pictures per language, kept true by CI), the videos,
the other three guides, and the "Show me how" chips on the screens.

## What a member gets

Every guide comes in two forms from the same steps:
- **A picture book**: one step per page. Each page has a real screenshot of DanzStak at phone size, the button to tap circled in orange, and one short line underneath ("Tap Send code"). Swipe left and right like Dailies, with a "3 / 9" count. This works on a slow connection.
- **A short video** of 30–90 seconds of the same steps on a phone screen. A finger dot shows each tap, and the step's line shows as a caption at the bottom. There's no voice and no music, so it plays muted (and DanzStak never hosts music). Play and pause, a "replay" button at the end.

Words are always in the member's language (en/it/fr/es first, then the other 10). Captions are text drawn by the page over the video, not burned into it, so one video serves every language.

## Where members find them

- **Help** (#803) gets a "Show me how" row at the top with one tile per guide (icon, name, how many steps, how long the video is).
- **Menu → "How DanzStak works"** (queue row KB): each product has a "Show me" button that opens its guide.
- **On the screen itself**: the first time a member opens the EPK builder, the Booking Agent, the Tour Manager or SYNC's device screen, there's a small "Show me how · 1 min" chip. It shows once, can be closed, and never comes back after it's closed (no nagging).
- Signed-out visitors can watch them too (the landing page links "See how it works").

## The first four guides (in this order)

1. **Make your EPK**: open Music HQ → EPK → build it yourself (name, photo, bio, releases, a show, links) → pick a look → Publish → copy your link or QR. A second, shorter one for **Let AI build it** (pay, tick "Is this you?", pick pictures, check the draft, save).
2. **Use SYNC**: start a chat → send a message and a photo → verify this phone (number → Send code → the code) → make a call → video, mute, speaker, end → live translation from More.
3. **Book a tour**: Booking Agent → Buy credits → draw the route or pick towns → pick clubs → write the pitch → Preview → Send → replies arrive in SYNC → follow-up at 3 weeks.
4. **Manage your tour**: Tour Manager → the calendar (offered, held, confirmed) → confirm a date → the route in a line and the "dates criss-cross" warning with its one-tap fix → costs and profit/loss → the Tour Itinerary (day sheets, map route).

Then, after doors open: open a shop and list an item, sell tickets to an event, create a Tribe, Pivot from Facebook.

## How they're made (so they never go stale)

- Each guide is a **script** in the repo (`guides/<name>.guide.cjs`): a list of steps, each with the page, what to tap (by the same selector the browser checks use) and the line key for i18n.
- `node scripts/make-guides.cjs` runs each script in Playwright as a demo member on a local copy of the site, at 390px, with the server answers mocked (as the browser checks do). For each step it saves a screenshot and the tap's position. It also records one video and turns it into H.264 MP4 at 720×1280 with ffmpeg (`-preset veryfast`, no audio track), plus a poster frame. Each video stays under 3 MB.
- **Demo data only**: a made-up act ("Night Shift Collective"), made-up clubs, made-up messages. No real member, real club contact, real phone number or the owner's own pages ever appears. A check fails if a guide's screenshots contain an `@` address, a phone number pattern or a real member's name from a list.
- The files go in `assets/guides/<name>/` (screenshots as WebP, the video, a `steps.json`), served from danzstak.com like any asset.
- **CI keeps them true**: the review workflow runs every guide script as a browser check. A step whose button no longer exists fails, so a screen change that breaks a guide is caught in the same PR. The person who changes the screen re-runs `make-guides` and commits the new pictures.
- The guide player is one shared component (`assets/guide-player.js` + `.css`) on the UI kit: Day and Night, 44px targets, works with a keyboard and a screen reader (each page's line is its text; the video has the same lines as a transcript under it).

## Checks

- `browser-checks/guide-player.cjs` (320/360/390/430 and 1280, en + it, centre taps): opens each guide from Help, swipes through every page, plays the video, and the captions change with the steps. Nothing overflows.
- `test-guides.cjs`: every guide has a script, pictures, a video under 3 MB with no audio track, and a line in every language. It also checks that no demo screenshot contains personal data patterns.
- Each guide script runs in CI against the current screens.

## Not in this task

- Voice-over (maybe later, in each language).
- Guides inside SYNC's own installed app (it links to the same Help pages).
- Live walk-throughs that drive the member's real screen (the "Show me" chip opens the guide; it never takes over their screen).
