# 71 · Sigmund lines up the run

**Owner, 23 Dec 2026:** "a user should be able to pick a bunch of cubs they wish to play and then sigmund takes it from there". **26 Dec 2026:** "if oyou can get sigmuind dope enough to use as a proper business tool i would start a subsciption for it"; "sigmund can be its own tool as well"; asked about one DanzStak account underneath and the booking job first: "yes do that". On price: "i would do $30 a month with 10 club pitches. and 20 questions day, or a token system"; "need to figure out how to charge for sigmund" (**not decided, nothing built for it**).

The rest is Claude's design.

## Built: part 1, the run (The Stage → Line up my run)

1. **Pick:** up to 20 saved clubs not pitched yet, the days the act could play, the home town, the emails' language.
2. **The run** (`sigmund-booking.mjs`, `POST /sigmund/chat { book }`, one question, given back when it fails): one line away from home, a travel day after a long drive, a day off after 5 nights; confirmed shows and the act's own dates stay taken. Each club gets a night, a second one when it is free, and its own email from the published EPK. A sentence with a number or link the EPK doesn't have is dropped. A club that doesn't fit is named, with why.
3. The member moves any night (the email follows) and changes any word. It is saved on the booking list, so it is still there after paying.
4. **Pay:** locked contacts go in one order, then booking emails if too few. Two payments, not one: one order for both is not built.
5. **Read and send:** the exact emails with each club's private EPK link and footer, one approval, then one after another. Every limit, contact check, opt-out and the artist check are the ones The Stage already had.

## Next (not built)

- **Follow-ups together:** the clubs due a follow-up in one sheet, the same way.
- **The Monday note:** what was opened, who answered, what waits for a yes.
- **His own front door:** his own page and icon on the same DanzStak account.
- **How to charge:** the owner decides. Today's rule is still "None. Every purchase is one-time; nothing renews" (KNOWLEDGE-BASE.md).
