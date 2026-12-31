# 90: The post plan

**Owner 2026-12-27, to Sigmund's teacher:** "i user should be able to tell sigmund it wants 3-5 posts a week on facebook and 5 or so posts a week on instagram and so on and sigmund should ask do i make the post or you. if sigmund make s then sigmund asks for the media for that post and then does the words. if the users media is funky sigmund should fix it remember sigmund is studing to be a publists so here is the shot at being 1 or many"

Status: part 1 built for Facebook Pages, not live (owner 28 Dec 2026: "yes" to building it). The teacher's lesson, with his questions in four languages, is `training/courses/post-plan.json` in the private bucket.

## What the band does
1. Says how many, in plain words: "3 to 5 on Facebook, 5 on Instagram". A range counts: at least the low number, aiming for the middle.
2. Answers "Who makes them, you or me?": Sigmund, the band, or some each. It can change any time, and on a single post.
3. Sigmund makes it: "Friday's post is about {topic}. Send me a photo or a clip for it." He writes the words, one version for each place. Nothing goes out before the band's Yes.
4. The band makes it: one reminder the day before with one idea, and he offers to tidy the photo or the words.

## Built in two parts
**Part 1, on DanzStak, phone first.** The plan, the week as cards, the photo from the phone, the words, the Yes, and the picked time, on top of the posting that exists (`sigmund-posts.mjs`, `facebook-posts.mjs`, `instagram-posts.mjs`). Light photo fixes in the member's own browser: straighten, crop to each place's shape, light and colour. Before and after on the card. DanzStak's own accounts first; other members with the $30 account.

**Part 2, on the band's laptop (Sigmund Server step 5).** Clips: the best part, the right way up, even sound, captions, and picking from the band's own files.

## Rules
- The original is always kept, and he says in one line what he changed.
- Never a face, a body, the size of a crowd or a place. No music that isn't the band's. A photo that can't be saved: he says so, and how to retake it.
- He asks where, when and who. He never guesses a name or invents a story.
- Official connections only. Where a place wants a person to press Post, he gets it ready and says so. Never a promise of reach.
- The plan is checked against the 200 pieces a month when it's set. 5 and 5 a week is about 43.
- Bad news that week: the posts pause and he asks. Nothing worth saying: he offers a smaller number, and the band decides.

## Before Instagram works
**Read in Meta's own pages, 28 Dec 2026** (developers.facebook.com: instagram-platform/content-publishing and /app-review, graph-api/overview/access-levels, app-review/submission-guide, development/release/business-verification, permissions).

**This holds for Facebook Pages too, not only Instagram.** "If your app will be used by people who do not have a role on it, the permissions and features that your app requires will need Advanced Access." So no band outside our own accounts can connect anything until Meta says yes. Without it, only people with a role on the DanzStak app can.

**What it takes**
1. **The business verified** (Business Verification), DanzStak's own business. How long it takes: Meta's page doesn't say.
2. **App Review.** Meta: "you should receive a decision within a week". Tech Provider "Access Verification" is no longer asked for.

**What Shawn hands in** (we write and film it, Shawn presses Submit)
- The business's papers for the verification, in Meta's own screens. Never through this chat or the repo.
- The app's icon (1024 x 1024), category, business email, a contact, and the privacy page's address.
- For each permission: why we need it, in its own words, and a screen recording in English at 1080 or better without sound. For Instagram posting, Meta wants to see a photo post made and landing on the account.
- One call with each permission that worked, in the 30 days before.
- A way in for Meta's tester: a test account on DanzStak and the steps.
- The questions about how data is handled, and once a year again.

**Permissions:** what Connect Facebook asks for today (`SCOPES`), plus `instagram_basic` and `instagram_content_publish`. What one leans on goes in as well.

**Order**
1. Eroticon's own Instagram first. Shawn has a role on the app, so by Meta's rule it can work without a review; not tried. It needs Add Instagram opened to our house accounts, both permissions added to the app, and the timer `DANZSTAK-Instagram-Posts`, each with the owner's yes.
2. That gives the calls that worked and the recordings.
3. The business verification, then one App Review for Facebook and Instagram together.
4. Then `"open": true`, and bands connect.

**Until then no page promises Instagram to a band.** The week plan asks about Facebook only (typed "Instagram" still gets "I can't post there yet"). The setup's Instagram row says it isn't open yet.

## Part 1 as built
- Your Facebook Page → Your week of posts, for DanzStak's own accounts with a Page connected (not DanzStak's own Page: Sigmund runs that one from Admin).
- Rows with the member's own records: `FACEBOOK#WEEK` (the plan), `FACEBOOK#CARD#<id>` (one for each post), `FACEBOOK#CARDYES#<id>` (its one Yes, taken out by whoever sends it). Reminders wait in `FACEBOOK#REMIND` and are read each hour. Disconnect and Delete my account take them all.
- A week costs one question, and so does each post he writes. Up to 7 a week in each place, so a plan can't pass 200 pieces a month.
- Photos: the right way up, straight (only when the long lines agree, up to 8 degrees), lighter when the whole photo is dark, a slight cast taken off, cut only past 4:5 or 1.91:1. Stage light stays as it is. Too dark or too blurry: he says how to take it again.
- **Not in part 1:** clips, tidying the band's own words, picking from files the band already gave, Instagram.
- **Going live:** the owner's OK to the words, then the Auth API and call-signaling (a phone notification opens the week only after the second).

## Stop holds the posts (28 Dec 2026)
Stop said "Nothing goes out" while a post already at Facebook still went up. Now Stop, "this isn't the band" and a lockdown reach those too (`posts-held.mjs`).
- He is stopped first; then the posts come off, from whichever end looks next (phone, laptop, the hourly job). What Facebook refuses is tried again after half a minute, and the page says "I'm still taking your planned posts off Facebook" until it is done.
- The words, the time and the photo are kept: `FACEBOOK#OUT#<post>` while it waits at Facebook, `FACEBOOK#HELD#<post>` once it is off, a mark on the week's own cards and on Instagram's rows. Disconnect and Delete my account take them.
- Posts on the Page that Sigmund didn't put there aren't touched. He says how many still go up. That counts his own from before this update too.
- While he is stopped nothing new goes up: no Yes, no move, no makeover, no reminder, no message to a commenter. Planning, writing, taking back and deleting go on.
- Started again, nothing goes back by itself. He asks once: "I held 2 posts while I was stopped. Put them back?" Each goes back at its own time, once. One whose day has gone by stays off with its words.
- A lockdown (level 2 and up) does the same for every account in `FACEBOOK#HOLDERS`, after the lock is on, and again each hour.
- **The gap where a post could go up twice:** when Facebook answers neither the post nor the look at its list, the next Yes looks first. A tap while another is sending does nothing.
- "Is this the right Page?" compares with the band and press kit picked in Sigmund's setup; any press kit only counts when setup isn't done.
- The laptop's own window gets its new line with its next app.

## Not decided
The words on screen, in the reminders and on the Privacy page need the owner's OK.

**The teacher's try (28 Dec 2026), put right:** a photo both dark and blurry was never caught, because a dark photo's grain counts as sharp edges. `photo-fix.js` now makes the photo small and smooth before it judges, and takes off what the quiet parts still show. Dark photos also come out brighter (middle of the picture about twice as light, brightest parts close to white). Tried on 7 pictures (4 real sample photos, 3 of DanzStak's own printed ones) in 9 versions each: every real photo that was very blurry was caught, dark and grainy or not, and no sharp one was called blurry. Still open: strong printed graphics hide a blur, and real bad phone photos.

## Taken down, and only a test (31 Dec 2026)

- "Take it down", "trash the Oakley one": a planned post comes off as before. One that is up is shown whole; the member taps "Take it down" and he says "It's down." once Facebook no longer has it. Only posts he put up himself, of the last two weeks.
- "This is a test" with a post: the finished post, no Yes. "Post it for real" brings the Yes back.
- "It was only a test" about an earlier post or show is the same as "take it down". A post deleted by hand on Facebook is no longer told as out.
