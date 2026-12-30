# 100. One Yes, and it is sent

**Plan only. Nothing here is built. Part of plan 101.** Owner, 29 Dec 2026, about plan 99 (he copies a DM, you paste it), told to Sigmund's teacher: "Then why even have him do this. He could just do that, like I am on a train or something". Parts 2 and 3 of plan 99 (extension, laptop) wait.

"Tell the oakley we're in" → he writes it, one Yes on the phone, and it is sent. He picks the way himself, the first one below that is there for this person. He says "sent" only when our server has it back from the service that sends it.

## What is there today (read in the code, 30 Dec 2026)

| Way | Can it really send? | What it needs | Costs the band |
|---|---|---|---|
| 1. Write in a booking thread | Yes, exists (`sendBookingReply`) | a pitch went to that club before, and it didn't bounce or ask to stop | nothing new |
| 2. SYNC, to a DanzStak member | Yes, exists (`POST /messages`) | friends, or in the same group; not blocked | free |
| 3. Booking email to a saved club | Yes, exists (`sendEmail` in `tour-manager-billing.mjs`) | verified act, published press kit, club saved and its contact unlocked, press kit link and stop link in the mail | 1 booking email ($3.65, less in a pack); it comes back if the club doesn't open the press kit in 30 days. By the owner's rule his two accounts never pay: check that in the code before step 2 |
| 4. Email to any person the band names | **No** | the band's own Gmail, send only (agreed for Sigmund Server, not built) | free |
| 5. Facebook or Instagram, to somebody who wrote first | **Not yet** | Meta's yes for messages (App Review), then only within 24 hours of their last message | free |
| 6. Facebook or Instagram, to somebody who never wrote | **Never by us.** Meta gives apps no way | the band pastes and presses Send (plan 99) | free |

Limits stay as they are: 20 new pitches in 24 hours, 30 days before the same club is pitched again, whoever asked to stop gets nothing, one person at a time.

## Steps

1. **SYNC and booking threads.** Both exist, so this is first. He finds the person by name among their friends and clubs, shows the same card as plan 99 with the way in it, and one Yes sends it. Two people with that name: he asks which one. The call-signaling server keeps the check who may write to whom; the Auth API doesn't get its own copy. Each Yes carries one number, so two taps send once.
2. **Booking email to a saved club.** Same card, with what it costs above the Yes. Every check of The Stage runs as it does now.
3. **The band's own Gmail, send only.** He never reads the mailbox. Needs Google's sign-in screen and new privacy words.
4. **Facebook and Instagram inbox**, once Meta says yes: he shows what somebody wrote and an answer, one Yes sends it.

Number 6: he says he can't send there and gives the words, in two lines. The card of plan 99 does not go live (the owner, through the teacher: "But I can open the app ifvits not going to do this").

## Needs the owner

- The words on the card and after it ("Sent", which way, what it costs), in four languages.
- A Yes for each message, as with a post. House accounts first.
- Go-live for each step.
