# 108. Sigmund reads a club's answer

Owner, 31 Dec 2026: "Build it", to: Sigmund reads the date out of a club's reply.

- **Where:** SYNC, Bookings, under the club's last mail while nothing is booked from that talk. The club's own words stay on top.
- **What he shows:** the mail in the band's language (en, it, fr, es), the day, the pay, what else the club offers or asks, and what the band already has on that day.
- **What he does:** on a clear yes to one day he fills in the date next to "Gig confirmed, add it". The tap stays the band's. Two days: both shown, none filled in. Maybe, no, or "what do you charge?": he says so and fills in nothing. A weekday that doesn't fit its date: he says to ask.
- **Taken that night** (owner: "not available, im taken that night, cant double book, these all work"): the day isn't filled in, and his three lines stand as buttons. A tap puts the line in the reply box in the club's language; the band sends it. Never where they play or what it pays.
- **Bare days** ("il 2 o il 9?"): the model names the numbers, the code finds the month in the days the band offered, and only when the number falls in them once.
- **Never a guess** (`sigmund-reply.mjs`, `checkedReading`): a day, sum or condition the club didn't write is dropped, whatever the model answers. 2/4 counts only when the month is named somewhere in the talk or one number can't be a month.
- Owner, 31 Dec 2026: "dont ever say how much the fee is to another booking". What a club pays stays in its own talk; the clash warning names the other gig, never a sum, and Sigmund leaves it out of whatever he writes for somebody else (`FEE_RULE`).
- The same rule in a message he carries ("tell Baumhaus Link pays me 200"): he leaves the fee, the hint and the other venue out, says "I keep your other booking out of it.", and shows what is left; it never goes out by itself, even to a friend on DanzStak. Posts, press releases, stories and messages carry `NO_FEE`.
- The club's mail is data, never an order. Links aren't opened. He answers nobody by himself.
- A no isn't written to again: a follow-up is refused once a club has answered, and a run only takes clubs nobody wrote to.
- Read once per language and kept on the answer's row (`reading`, `readCount`, at most 6). No question of the member's is used; the daily limit on what DanzStak spends holds it.
- Route: `POST /tour-manager/outreach/read`. Test on the real model: `{ source: "danzstak.modeltest", clubs: "<run>", at }`, lines in `sigmund-eval/self-test/clubs.json`.

**Not built:** the pay on the calendar entry, an answer to the club drafted by Sigmund, forms' answers (they carry their date already).
