# 99. BMI forms, faster

**Status:** plan only. Nothing is built until the owner says yes to it.

## 1. What the owner asked for

Owner, 30 Dec 2026, in his Duet chat: "look at it and see how its structured so danzstak can make something that will make filling out the bmi pages faster", "bmi takes forever". Then "Both" (this plan, and the MLC merge).

## 2. What BMI's pages look like

From the owner's screenshots only, described by the Duet chat. These screens sit behind his sign-in and weren't seen here.

**Register New Works (BMI Online Services)**
- An In-Process Works list with the tabs All Works and Ready to Submit, tick boxes, "Submit All Selected Works" and "Add New Work". Several works can be prepared, then submitted together.
- Five steps: Work Info, Other Works, Publishers & Writers, Artists & Recordings, Summary.
- Step 1 asks Classical or All Other Genres (the default). Then the Add Basic Work Info popup: Work Title (required), Duration in minutes and seconds (optional), Work Content (required menu), Language (required, English by default) and Add Alternate Title.
- **Not seen yet:** the Work Content choices and steps 2 to 5.

**BMI Live**
- Add Setlist: a setlist name, Catalog and Covers tabs, and a plus button for each song.
- Band / Performer: set up once.
- **Not seen yet:** the steps to add a performance.

## 3. The limit

BMI's terms (read 22 Dec 2026) bar "robots, scrapers, framing mechanisms or similar devices" (spec 69). So DanzStak never fills, reads or submits a BMI page: not in the page, not on the server, not in the extension. Everything below is about having the right words ready, in BMI's order, so the artist copies and pastes faster.

## 4. The idea: a BMI card for each song

In Royalties, open BMI and get **one card for each song**, in the order of BMI's five steps, with a copy button on every box:

1. **Work Info:** title, duration, language, alternate title, and the Work Content answer once its choices are known.
2. **Other Works:** left until the screen is seen.
3. **Publishers & Writers:** each writer with their IPI and share, and the publisher.
4. **Artists & Recordings:** artist, ISRC, release.
5. **Summary:** "Read it back, then tick it in Ready to Submit."

Then **Next song**. Because BMI lets the artist prepare many works and submit them together, the cards follow that: fill several, then one "Submit All Selected Works" at BMI, done by the artist.

**What saves the most time**
- **Only the songs BMI doesn't have.** Royalties already reads BMI's own catalog export (catalog upload, 29 Dec). The cards can list only the songs on the sheet that the export doesn't. To check: the export lists the artist's registered works, nothing else.
- **Fill once, copy many.** Duration, language and alternate title are typed once on the sheet. A default for language (English) and genre (All Other Genres) on the sheet means fewer boxes each time.
- **A tick for "Done at BMI".** It goes into the log (spec 98 step 2), so the next visit starts at the next song.

**New on the sheet:** duration, language, alternate title, and later work content. They're optional, checked on the server, and a server change means an Auth API deploy.

**In the extension:** the same card in its copy list, next to the BMI tab. It touches nothing on BMI's page. To check against BMI's terms before building: that a side panel with copy buttons is not a "framing mechanism".

## 5. BMI Live

Track lists already has the show. A BMI Live card follows the order of Add Setlist: the setlist name, then each song marked Catalog or Covers, then copy. The performance steps follow once the owner sends that screen.

## 6. Another route, not decided

MusicMark (ASCAP, BMI and SOCAN) takes one Excel file with many works, after a test phase. Its site says it's for publishers. That's the owner's call, and the terms would need reading first.

## 7. What waits for the owner

1. A yes to this plan, or changes to it.
2. Screenshots of: the Work Content choices, steps 2 to 5 of Register New Works, and adding a performance in BMI Live.
3. Whether to look into MusicMark.

## 8. Tests, when built

- Each card's boxes come in BMI's order, and an empty box is left out.
- No song from the BMI export gets a card.
- The extension never runs on a BMI page (its site list keeps BMI at copy-only).
- The sheet refuses a duration that isn't minutes and seconds.
