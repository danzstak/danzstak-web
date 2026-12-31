# 71 · Sigmund lines up the run

**Owner, 23 Dec 2026:** "a user should be able to pick a bunch of cubs they wish to play and then sigmund takes it from there". **26 Dec 2026:** "if oyou can get sigmuind dope enough to use as a proper business tool i would start a subsciption for it"; "sigmund can be its own tool as well"; asked about one DanzStak account underneath and the booking job first: "yes do that". On price: "i would do $30 a month with 10 club pitches. and 20 questions day, or a token system"; "need to figure out how to charge for sigmund" (**not decided, nothing built for it**).

The rest is Claude's design.

## Built: part 1, the run (The Stage → Line up my run)

1. **Pick:** up to 20 saved clubs not pitched yet, the days the act could play, the home town, the emails' language.
2. **The run** (`sigmund-booking.mjs`, `POST /sigmund/chat { book }`, one question, given back when it fails): one line away from home, a travel day after a long drive, a day off after 5 nights; confirmed shows and the act's own dates stay taken. Each club gets a night, a second one when it is free, and its own email from the published EPK. A sentence with a number or link the EPK doesn't have is dropped. A club that doesn't fit is named, with why.
3. The member moves any night (the email follows) and changes any word. It is saved on the booking list, so it is still there after paying.
4. **Pay:** locked contacts go in one order, then booking emails if too few. Two payments, not one: one order for both is not built.
5. **Read and send:** the exact emails with each club's private EPK link and footer, one approval, then one after another. Every limit, contact check, opt-out and the artist check are the ones The Stage already had.

## Built: part 2, the clubs as a list in the chat (owner, 30-31 Dec 2026: "Build both")

1. Asked for clubs, Sigmund's answer has a list under it (Ask Sigmund and the phone page): club, town, what they book. Clubs with a booking address first, 12 at most (`runList`, `sigmund-run.mjs`). The towns and dates come from the talk (`TRIP_RULE`, `cleanTrip`); the home town only when nothing else was said.
2. **Write these** (tapped or typed) opens The Stage with exactly those clubs, the dates and the first town filled in, and lines up the run (`fromChat`, `assets/stage-sigmund.js`). Nothing goes out: the member reads every email and sees the cost there.
3. **Plan my run** opens the tour planner filled in (`fromChat`, `assets/booking-conversation.js`).
4. On the house accounts the picked clubs, and clubs typed in by hand with an email, open without a payment (`houseOpens`, `index.mjs`).
5. **Press kit** is picked on the run and named on every email before sending; a pasted link to another of the act's kits becomes the club's private link.
6. **Use these words for every club** (Line up my run): one text for all, each club keeps its own name and night in it (`everywhere`, `assets/stage-sigmund.js`).

Checks: `test-sigmund-club-list.cjs`, `browser-checks/sigmund-club-list.cjs` (run by `sigmund-drives.cjs`).

## Next (not built)

- **Follow-ups together:** the clubs due a follow-up in one sheet, the same way.
- **The Monday note:** what was opened, who answered, what waits for a yes.
- **His own front door:** his own page and icon on the same DanzStak account.
- **How to charge:** the owner decides. Today's rule is still "None. Every purchase is one-time; nothing renews" (KNOWLEDGE-BASE.md).
