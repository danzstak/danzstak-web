# 86 · Sigmund runs DanzStak's Facebook Page

**Owner, 26 to 27 Dec 2026:** "sigmund should take over the danzstak facebook account and make it sigmunds"; "Sigmund needs to take control of the fb danzstak profile"; "yes sigmund can post on the danzstak page"; "yes sigmund can answer comments on the page too".

**Owner, 31 Dec 2026 and 1 Jan 2027, which replaces the no-Yes part:** "text an images need a human review"; asked about this Page: "Ask me for both".

So on DanzStak's own Page he writes the day's post and the answers by himself, and **nothing goes up until the owner says yes** to those exact words in Admin. **It is off until an owner presses the button in Admin → Sigmund.** The rest is Claude's design.

## What he writes by himself

- **One post a day at most**, between 10:00 and 18:00 San Francisco time. A post the owner put up or scheduled for that day counts as the day's post.
- An open call one time, a subject with a source the next (`HOUSE_SUBJECTS`). The call is read again just before it goes up: gone or closing within a day, it doesn't go up. A call is used once. The logo card is always on it.
- **Comments under the Page's own posts:** a real question gets one to three lines. One answer a person under a post, 20 a day at most, never a second round. Only comments written after he was switched on.
- **Straight to the owner, with no answer:** a threat, a legal claim, a reporter, somebody who may be in danger, a member's safety. A list of plain words catches these too, whatever the AI says. The owner gets one to-do on their phone, with no name and nothing the person wrote.
- Bait, insults and politics: nothing. Account and payment trouble: DanzStak's Support, never details in public.

## The yes

- Each post and answer waits in Admin under "Ready for your yes", in a box the owner can change: **Put it up** / **Send the answer**, or **Don't use it**. One notice a day at most.
- One post waits at a time; he writes no other meanwhile. An unanswered post goes after 3 days, an answer after 7.
- At the yes it is checked again: the site isn't locked, the security check isn't red, his work isn't stopped, the call is still open, no other post is up that day, the comment is still there and not answered by hand.
- No "Written with AI" line: a person read it (spec 105). The AI log keeps what he wrote and what went out.

## What still needs the owner

Private messages, deleting or hiding somebody's comment, the Page's words, name and pictures, Instagram, anything paid, and any other Page. Shawn's personal profile is never touched.

## When he stops

- Paused in Admin; the lockdown switch at 2 or 3; a red security check that morning; the day's AI money spent; the Page disconnected or changed.
- One line in Admin says why.

## Admin → Sigmund → DanzStak's Facebook Page

- **Show me a post first:** writes one and posts nothing.
- **Make this Sigmund's Page / Pause / Start again.** Pausing takes one tap.
- What he put up in the last 30 days, each with **Take it down** (two taps) and a link to Facebook.
- Comments that wait for the owner: a link to each, and **Done**.

## How

- `house-page.mjs`, inside `facebook-connect.mjs` like `comment-messages.mjs`. It runs beside the hourly job, so no new timer. One thing an hour: the day's post, or the comments.
- A draft is a row of its own (`FACEBOOK#HOUSE-DRAFT#…`). Whoever takes it out sends it, so two taps can't send it twice. Facebook's clear no puts it back; when Facebook doesn't say, it isn't sent again.
- A stranger's comment is read from Facebook when Admin opens and never kept.
- Kept with the owner's own records: his own words, the posts' ids, and short codes of answered comments that nobody can read back into a person, for 30 days. No names, no words of theirs.
- Comments are data. Nothing written in one can change what he does.

## Not tried

Real Facebook: tested against a stand-in only. The first real day must check that somebody without a role on the Meta app sees the posts, and that Facebook shows him comments by such a person.

## One Page, one voice (31 Dec 2026)

Owner: "it posted the same thing twice", "and posted about a old record of mine", "on the danzstak page and not the eroticon page". Two makeovers had each planned posts at Facebook, the first in the band's voice.

- A band's posts never go to DanzStak's Page, checked again right before scheduling. "Yes, it's mine" doesn't open it.
- Admin shows everything Facebook still has planned on the Page, whoever put it there. Two taps take one off.
- After Stop, the server page shows what he didn't put on the band's Page, on a tap, with the same way off.
- Nine pages of DanzStak, each with its own picture, take turns under the posts.
