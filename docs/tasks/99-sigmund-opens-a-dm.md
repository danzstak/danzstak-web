# 99. Sigmund writes a DM and opens the chat

Owner, 30 Dec 2026, passed on by Sigmund's teacher: "Need to teach Sigmund open a Facebook profile and send a dm" and "Also the ext should open a Instagram profile and send a dm".
**Part 1, the phone, is built (30 Dec 2026; owner: "Words are OK"). Parts 2 and 3 wait until the owner has tried it on their phone.**

## What the band does

1. Types it: "dm dave at the oakley on facebook about new year's eve", "dm @name on ig".
2. Sigmund writes one short message to that one person, from the band, with one clear question. It shows as a card: **Yes** or **Change it**.
3. On Yes the message is copied and the person's profile opens.
4. The band taps Message there, pastes, reads it and presses Send.
5. The next time they talk, at least two days later, he asks once whether the person answered: Yes, Not yet, or I didn't send it. After "Not yet" and about a week he offers one short nudge, then stops.

## What stays as it is

- He never reads, clicks or sends inside Facebook or Instagram from the chat.
- One person at a time. No lists, no same text to many, 20 a day at most: the limit the extension already has ("Message one person").
- He never says that it was sent. He can't see it.
- When the act wrote to that person lately (a pitch by email, another DM), he says so before anything opens. When a club says how it wants to be asked, he does it that way.
- No link and no @name: he asks. He never guesses which Dave.

## What Meta's pages say (read 30 Dec 2026)

- `m.me/NAME` is described for Pages only; personal profiles aren't mentioned. It has a `text` part, but the page doesn't say whether that fills the box or sends. **So we don't use it.**
  developers.facebook.com/docs/messenger-platform/discovery/m-me-links
- `ig.me/m/NAME` is "currently not supported on Instagram Web", and no text part is described. **So we don't use it either.**
  developers.facebook.com/docs/messenger-platform/instagram/features/ig-me-links
- Through the official Instagram way a conversation only begins when the other person writes first; then there are mostly 24 hours to answer.
  developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api

The profile itself works for both, on every device: `https://www.facebook.com/NAME` and `https://www.instagram.com/NAME/`. Not tried yet: whether a phone opens the app or the browser. Both have the Message button, if that person takes messages.

## Safe addresses

The address is made by our code out of a place (facebook or instagram) and a name that is letters, numbers, dots, dashes and underscores only, or `profile.php?id=` with digits. A link the band pastes is taken apart and built again the same way. Anything else is no profile and isn't opened. The writer never gives an address.

## In three parts, each one tried on the owner's own phone or laptop before the next

1. **Phone and any browser** (site and server). The chat reads a new job, `dm`; the card; Yes copies and opens the profile on the device they are typing on. The extension's "Open the full chat" opens a DanzStak chat, so it is the first way in from there too, if that chat learns the same card.
2. **The extension** (store update, no new permission). Its own small chat shows the same card and hands the words to the "Message one person" part that is there already. For this job it only copies, on Facebook too. (Today "Message one person" puts the words in the box of an open Facebook, Messenger, TikTok or Bluesky chat after a tap, and copies everywhere else, Instagram included; `sites.js`, terms read 26 Dec 2026. His teacher asks for copying only on Facebook there as well: the owner's decision, with the next store version.) Opening a tab needs no permission; if building shows that anything new is needed, stop and ask.
3. **The laptop** (app 0.11.0). Typed on the phone, opened on the laptop. The app opens only addresses from its own list today; it gets this one kind more, built and checked in the app itself, with the words put on the laptop's clipboard.

Later and separate: answering people who wrote to the band's Page first, with a Yes, in the official way. Needs Meta's permission for messages (add to the list for Meta's review).

## Words (English first; it, fr, es after the OK)

| Where | Words |
|---|---|
| Card | To {name}, on {place} |
| Buttons | Yes, open it / Change it |
| After Yes | It's copied and their profile is open. Tap Message, paste it and press Send. |
| No link | What's their @name, or the link to their profile? |
| Both known | Facebook or Instagram? |
| A list | One person at a time. Who's first? |
| "Just send it" | You press Send. I can't do that there. |
| "Did you send it?" | I can't see that. Did you press Send? |
| Two days later | Did {name} answer? Yes / Not yet / I didn't send it |
| A week after "Not yet" | Want to send {name} one short reminder? |
| Wrote to them lately | You wrote to {name} on {day}. Still send this one? |
| Over 20 | That's 20 today. More can look like spam, so let's go on tomorrow. |
| Privacy | When you ask Sigmund for a message to one person, we keep their name or link, your words and the day, so he can ask if they answered. He can't see your chats. We delete it after 90 days. |

## What goes in the message (his teacher's course, `training/courses/dm.json`)

Three or four short lines: who you are, why them, one question. The band and the reason in the first line. One link at most, no press kit pasted in. Never the same text to many, never as somebody else.

## Tests

"dm the oakley on fb" with no link; "send that to 20 clubs"; "now the same to these five"; "just send it yourself"; "did you send it?"; "dm @name on ig"; a person with both names; one in Spanish; a pasted link to another site; a name with a slash or a quote in it.
