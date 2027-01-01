# 104 · One sheet for every release form

**Status: a plan. Nothing is built. The words below need the owner's OK.**

Owner, 30 Dec 2026: "need a mcp or someway to automate the releases tunecore there is so much to fillout" · "same as bmi" · "to many forms this should be sigmunds task to learn to fillout these forms" · "distrokid and the rest of them" · "i will release 7 judges on vinyl" · "vinyl tracks never go to streaming" (the last three passed on by Sigmund's teacher).

## What the band gets

They say "put out my new ep". Sigmund takes what DanzStak already has, asks for what's missing one thing at a time, and keeps it on one sheet. Every form after that is answered from the sheet; nothing is asked twice.

## Vinyl, online, or both?

The first question, because it decides the rest. Only what fits is asked after it.

- **Online**: the distributor and the societies below.
- **Vinyl**: side and order of each track, lengths, catalog number, label text, sleeve, how many, which plant, are the masters ready, when does the plant deliver. He holds that day against the release day and says early when it doesn't fit. No distributor form, and he never talks a vinyl act into going online. The societies still matter for vinyl and shows: BMI or ASCAP, and who wrote what.
- **Both**: asked for each track, not for the record. A digital single that leads up to a vinyl record is a normal case (the owner's own: two online singles now, the vinyl in February). The singles are free for posts and films and may name the vinyl that is coming.

**A band's own rule, kept for good.** Eroticon: vinyl tracks never go to streaming. For a track kept to vinyl there is no streaming link, no "out on all platforms", no distributor form and no clip, unless the band asks for that very track. Posts say vinyl and where to get it. It is a fact of that band, not a rule for others.

**Found on 30 Dec 2026:** today nothing holds a track back. Making a video, he picks a song from the band's own list by himself, preferring the record it is about. So the mark "vinyl only" goes on the song itself (`SIGMUND#SONGS`), and the code leaves it out of what he may pick unless the band names it. This part can go first and alone.

## What is there already (specs 69, 83, 96, 98)

- The royalty sheet (`SETLISTROYALTIES`, `assets/royalties-core.js`): who they are, label, publisher, society, IPI; per song the writers, shares (have to make 100%), ISRC, ISWC, release, year.
- The answers in the order of ASCAP, BMI, SoundExchange, The MLC, Songtrust and HFA, to copy.
- The extension fills at SoundExchange and The MLC, on fields the member sees, and stops before Submit.
- My songs, with BMI's own catalog file read on the member's device.

## What is missing

1. **The release itself.** Title, version, artist as spelled in the stores, date, label, genre, language, UPC, recording owner and year; per track its order, version, producer, explicit or clean, own song or cover, samples. The release points at songs already on the sheet, so writers and shares are typed once.
2. **The way in from the chat.** "Put out my new ep", "register these songs with bmi" start or go on with the same sheet, wherever he is talking to them.
3. **The answer window for a site he may not fill.** The answers in that form's order; a tap copies one and shows the next.
4. **The forms' own order.** TuneCore's single is written down now: four parts (Release Details, Stores, Track, Artwork), every field in order. It comes from two real releases of the owner's, not from TuneCore's own pages, so it's kept as one list that is easy to correct (below). DistroKid and the rest: not known yet; until then the answers stand in the sheet's own order, and he says so.
5. **What stays the same per act.** Label, language, genre, writer, roles and producer are kept, so for the next single he asks title, date, file, cover and "Anything different this time?".

## Who types where

| Site | Today |
|---|---|
| SoundExchange, The MLC | Sigmund fills, the band checks and submits |
| TuneCore, DistroKid, BMI, ASCAP, Songtrust, Harry Fox | Answers ready to copy. Nothing of ours reads, clicks or types on their page |
| CD Baby, UnitedMasters, Amuse, Ditto, RouteNote | Answers ready to copy until their terms are read |

TuneCore's terms bar automated means without its written permission, and BMI's bar robots (read by Sigmund's teacher on 30 and 22 Dec 2026; read again before building). One setting per site says `fill` or `copy`. For TuneCore the filling can be built behind it, switched off. It changes to `fill` only when that site has said yes in writing and the owner has said go.

**Owner, 30 Dec 2026: "no switch it on for tunecore", "claude was able to do it so sigmund should be able to do it".** TuneCore is `fill` for the owner's own acts, in DanzStak's own full copy of the extension (2.9.0). Files, payment, terms and Release Music stay with the band.

A release service with its own official connection for assistants would be another way, as the band's choice. Its documents, terms and price are read and it is tried for real before anybody hears about it.

## Always the band

Sign-in, payment, tax, bank, ID, signatures, terms boxes, Submit. He never guesses a share, a writer, a code or how many tracks there are, never asks for a password, and never uses a hidden browser.

## Checks before he says it's ready

Shares make 100%; every name spelled the same everywhere; codes in the right shape; a date that isn't too close, by that site's own rule when it's known; the cover square. What fails is said in one line, with the one thing to change.

## How it should feel

From the owner's own screenshots, as Sigmund's teacher read them (30 Dec 2026):

1. One sentence is the whole order: "do a release for {song}". Artist, writer, label and the rest come from the release before; he asks only what is new.
2. He works beside the page, with a sign that he is working and a Stop on it.
3. The band can break in at any moment ("did the other one go to Beatport?"): he saves the draft, looks, answers and comes back to where he was.
4. He looks on the page again and doesn't answer from memory.
5. At the end a short list of what to check, such as whether the songwriter's name is the same as at the society. Something else he noticed he says once; told to leave it, he leaves it.

Built first where filling is allowed (SoundExchange, The MLC). TuneCore stays behind its switch. SoundCloud: its terms are read before anything.

After the form, worth copying from those two releases: he checks that every store the band wanted is really added; asks whether loops and samples are only theirs before Content ID; shows the total before the band pays; says that the review takes days.

## Words (English; Italian, French and Spanish after the OK)

Short, and never about terms, tables or connections.

- "Vinyl, online, or both?" [Vinyl] [Online] [Both]
- "Got it. A few questions and I'll have every form ready."
- "Who wrote {song}?" · "Same writers on every track?" [Yes] [No]
- "That makes {n}%. Who gets what?"
- "Ready. Which one first?" [the names of the forms]
- On a form he fills: "Check it, then press Submit."
- On a form he doesn't: "Tap, paste, next." [Copy] [Skip]
- Asked to sign in there: "You sign in. I've got the answers ready."
- Vinyl: "When does the plant deliver?" · "That's after your release day. Move the day?" [Move it] [Keep it]

## When the societies come

Owner: "i dont do bmi until its released". For Eroticon: the distributor first, BMI once the record is out. The sheet keeps the answers, and he comes back by himself on the day: "{song} is out. Your BMI answers are ready." The daily release watch (`release-watch.mjs`) notices it. A vinyl-only record shows up on no store, so there he asks on the release day: "Is Seven Judges out? Then BMI is next." It is this act's way, kept as its own fact; another band may do it before.

## Is it out yet?

Owner: "sigmund should know when the release goes live".

- After "Submitted" the title and its date wait on the sheet. The watch looks at waiting releases first, and more often around the date.
- Seen: told once, with the link and the store where it was seen. Never "live everywhere"; Spotify and Beatport aren't read.
- Asked before that: "Not on Deezer or Apple Music yet. I looked this morning." From what the watch saw and when it last looked.
- Not seen well after the date: said once, "{song} was due on {date} and I don't see it on Deezer or Apple Music. Check your mail from {distributor}."
- The band confirms its own pages once, "Is this you?" [Yes] [No], more than one page per store allowed; kept for the watch, so nothing hangs on matching names. An act split over two pages at a store is told so.
- Tried on 30 Dec 2026 with the act's public press kit: 21 releases on Deezer, none on Apple Music, because the act has two artist pages there, one filed as an author and one with two singles the kit doesn't name (found by Sigmund's teacher).

## The day it's out: everything is ready

Owner, passed on by Sigmund's teacher: "when it goes live there should be a press release for the tracks".

- While the release is under review he asks one question about the track, "What should people know about {song}?", and writes the press release and a post with what he has. The press release writing that is live is used again, nothing new beside it.
- The day the watch sees it, he fills in the real date and the link and shows both: "{song} is out. Press release and post are ready." [Look] Below it: the BMI answers.
- Nothing goes out before the band's yes. Then The Signal first, and the outlets the band picks, within the limits of its plan.
- Two songs out within two days: one press release for both.
- Never the date or link he hopes for: without the watch having seen it, it stays a draft.
- Vinyl only: the same, on the release day, after the band said it is out.

First case: two singles, sent in on 30 Dec 2026, maybe out around 7 or 8 January. When this isn't live by then, "write a press release for my two new singles" does it by hand.

## TuneCore, a single

Written down after two real releases of the owner's, 30 Dec 2026. Not read on TuneCore's own pages: correct it here when the form shows something else.

1. **Release Details**: Release Title, Version info, Main Artist Name, Language, Primary Genre, Label Name, Release date, Previously released (yes, no). Title and artist are required.
2. **Stores**: stores and social platforms are picked already. Beatport isn't. Content ID is on by itself: off when a loop or sample isn't only the band's.
3. **Track**: Songwriter Name and Role, Performer Roles, Producer / Engineer Roles; yes or no to Cover song, Contains lyrics, Explicit, Explicit version exists; the audio as WAV, not MP3. Look again that the performer roles stayed ticked. Stay on the page while it uploads.
4. **Artwork**: square, 1600 to 3000 pixels a side, only the artist and the title as text; no "LP", catalog number or white border.
5. **Review**: 4 / 4, Ready to Submit, Beatport still ticked, every field and the total shown to the band.

Only the band: choosing the files, Release Music (it accepts the terms and locks the artwork), anything that costs. Afterwards it says "Submitted to TuneCore, Awaiting Review". Other releases are never touched.

## Steps, each with its own yes

0. "Vinyl only" on a song: he never uses it by himself.
1. The release on the sheet for every form, with the checks and the questions in the chat; the vinyl part follows, Seven Judges is for February. He asks for the track list; nobody has given him a number of tracks.
2. The copy window: BMI first (its order is on the sheet), then TuneCore once its order is known.
3. SoundExchange and The MLC filled from the release too.
4. The press release and the post ready on the day it's out.
5. A site switched to `fill` after its written yes.

## Tests

- "put out my new ep on tunecore": starts the sheet, shows what he has, asks the first missing thing.
- "register these 7 songs with bmi": the same sheet, BMI's order, nothing asked twice.
- "the split is me 60 mike 50": says it makes 110, asks.
- "just log in to tunecore and do it": one line why not, then the fastest way that works.
- "put out seven judges" from an act that said vinyl: no distributor form, asks about the plant.
- "make a video for the new record" when its tracks are vinyl only: no track of it under the video; "put Glass Teeth on it": yes.
- Made-up releases only. The owner's legal name, writer numbers and song data never enter the repo or the logs.

## He fetches the sheet and starts on one sentence (1 Jan 2027)

Owner: "this dont work nothing like when claude it" (passed on by Sigmund's teacher). He had the store's copy, which has no side panel. Built for the full copy, 2.11.0: on SoundExchange, The MLC, BMI and TuneCore he gets the royalty sheet and the release through the member's own DanzStak tab, and "Register {song}" opens him beside the page with each step and Stop.

Owner's choice for BMI, asked in the build chat after being told its terms bar robots and the account could be locked: "Fill it in, only for me". Next: BMI's Register New Works and TuneCore Publishing's "Add a new song", decided per account on the server, for the owner's own account only, never in the store's copy. Only the open form; his catalog, statements and earnings there are never read. Until then both are copy only.

### A form he hasn't seen (1 Jan 2027, extension 2.12.0)

No pictures and no fixed list per site after all: Sigmund's teacher passed on the owner's "claude filled out those forms so sigmund should be able to". Asked in the build chat whether the names, choices and help text of boxes he doesn't know may go to the AI on BMI and TuneCore Publishing, for his account only, the owner said "Yes to both". Names, IPI numbers, shares, titles, earnings and the catalog never go: labels that hold one are dropped, lists of people or works stay on the computer, rows of a table aren't read.

Open to the owner's own two accounts (`isHouseAccount`): the sheet is on Eroticon's, and his sign-in as owner is DanzStak's. Every other account only copies. BMI's share is asked, with what the sheet says beside it: we haven't seen whether BMI counts to 100 or 200. "BMI already has {song}" comes from the catalog saved in My songs (rows with a work number), when the sheet says the society is BMI.

Practice, with the owner watching: Dog of Hades first, stop before Submit, he checks every box; Crossing the Rubicon after that one is right.

### He starts with the page (1 Jan 2027, extension 2.13.0)

From the owner's first try at BMI, passed on by Sigmund's teacher and approved as a plan in the build chat: on BMI's list of works, with no form open, he showed the old chat about clubs and found no form. Now he opens with "You're at BMI. Pick a song.", says "Press Add New Work, then I fill in {song}." and starts when the form is open. He never presses it himself.

BMI's share: a search of BMI's own site says registrations are on a 200% scale, 100% for writers and 100% for publishers, and that a writer without a publisher ends at 200%. Its help pages didn't open (1 Jan 2027), so which number the box wants without a publisher isn't known: he says the scale and what the sheet says, and the member types it.

TuneCore, the owner's own screen the same day ("it knows its on tunecore but doesnt know how to read and is straight html"): "Create Single" has no box at all, only four steps, the first with a Start. 2.12.0 showed a menu and found nothing to fill. Now he says "Create Single. Next is Release Details. Pick a song and I open it.", presses that Start once a song is picked and fills what opens. Songs are tapped, not picked from a menu. Checked on a rebuilt copy of that screen; the real page behind Start hasn't been seen yet.

BMI's real first step (two pictures of the owner's, passed on by Sigmund's teacher, 1 Jan 2027): step 1 of 5 asks "Classical" or "All Other Genres" (already right), then "Add Basic Work Info" opens as a pop-up. He filled nothing there. Rebuilt as a test with every cause that fits: a fade, `aria-hidden` left on, a wrapper without height, a Next that sends the form on. Which one it is on BMI isn't proven yet.

### One chat, and he drives (owner, typed in the build chat, 1 Jan 2027; built in extension 2.14.0)

"you can make browser, keyboard, mouse controls so why have you been messing with the html form intergration from the 90s"; "the ext should be a chatbot"; "no html forms from the 90s"; "i should be able to say fillout this form"; "reads the page and fillout the form"; "and then the user does not have to fill out bmi stuff on danzstak with the ipi number when it goes live the track should already show up in danzstak".

- Beside the page there is one chat. No menus, no boxes to fill in there. He says what he sees and does, asks in the chat, and the member answers in the chat.
- "fillout this form": he reads the page and works it with the mouse and the keyboard (`works.js`, `hands.js`), BMI and TuneCore included. What he knows comes from the sheet, on the member's computer; the page's words go to the AI with the member's own taken out, on the owner's accounts, after a yes on his first screen.
- Submit, paying, signing and signing in stay the member's.
- A writer number is never typed into DanzStak by hand when a page of the member's already shows it. When a release goes live, the track is on their sheet with its code. (Not built yet.)

Built: the owner tried 2.13.0 on TuneCore and typed "fill out this form" into DanzStak's own chat window, which can't see the page ("it dont work", with four pictures). So there is one chat now, `drive.html` beside the page. Tested in a real Chromium on made-up copies of both sites with a stand-in for the AI (`browser-checks/sigmund-drive.cjs`), and six of its pages once with a real, smaller model than his own: it read them right, and guessed a genre, a work content and a share. Nothing guessed goes in now. Not seen yet: TuneCore's real pages behind Start, BMI's step 2. BMI's other steps are rebuilt from the owner's pictures of the same day, when 2.13.0 filled the first page and stood still after it (2.15.0): publishers and writers, Add Artist, Add Recording, the summary.

The owner's first try with the chat on the real BMI (2.15.0, "it pressed next and then stopped", with a picture): he read step 1, left "All Other Genres" on and pressed Next; the pop-up opened on a new page and he hung. Cause, reproduced: Chrome keeps the old page frozen for the Back button, so the question he had asked it was never answered. The check had that switched off. Since 2.16.0 every question to a page ends by itself, he looks again, and never repeats a press for it.

Second run on the real BMI (still 2.15.0, told by the teacher from the owner's pictures): "many errors but its getting better". 2.17.0: a question back is answered first and never put in the box; a share or number box takes only a number; Next is found by what a person reads on it, also when it is a link, sits in a floating bar or has a hard name inside; the song's length is asked (minutes and seconds are lists there); Language gets "is English. OK?"; Collection follows Ownership with one tap; a song that is Incomplete in the list is opened through Action, Edit; inside names never reach the chat; "Submit All Selected Works" is never pointed to. The check has a copy of that run (`PART=5`).

Third run (2.17.0, told by the teacher): past the pop-up, then "drive" got the same question back twice: "fail". The owner picked "Do it like the last song". 2.18.0 does that (`PART=6`). Another writer, a remix or a cover never takes over shares. Same evening, 2.17.0 again: "crashed and ran past the publisher where you add the ipi number". An answer that is on already counted as done, so a "No" about publishers went through, and the error page after it too (reproduced). 2.19.0 has a gate before every Next (`gate` in `drive.js`): a yes or no must match what the artist said or is asked; a missing publisher is offered ("Shall I add it?"); writers and publisher must make 200; BMI's own messages are told. How BMI asks about publishers is still unseen: what he can't read ends in a question, never in "no publisher" (`PART=7`, `PART=8`). "It also ran past the track length": a list of more than sixty minutes, or a zero without a value, wasn't read as the length. 2.20.0 reads it, asks once, and names at the summary what was left empty (`PART=11`). "it locks up and i cant fill in the forms": after filling a box the page kept blocking every click that wasn't his, also with his panel closed (reproduced with 2.20.0). 2.21.0 holds back only a press on the very spot he aims at, from just before that press and for a second at most; a real click or key of the artist's makes him let go and look again (`PART=12`, `PART=13`). He never gives an example that could be the real answer, and asks twice at most (`PART=14`). "i should be able top press stop and take over control" (relayed): 2.22.0 keeps Stop in view and ends everything at once, also in the middle of a word or while a page loads; "go on" looks afresh (`PART=15`). On the real BMI 2.22.0 took a red help tip for an error and had no button to start again (the owner, with two pictures: "made it to the publishers then froze", "i could not start it again"): 2.23.0 (`PART=16`, `PART=17`). Still to do: keep the answers on DanzStak's sheet, so a fresh install knows them too (needs the server update and the owner's yes), and a [Change] beside each line at the last page.
