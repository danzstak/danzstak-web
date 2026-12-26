# 78 · Messages to people who comment

**Owner, 26 Dec 2026:** "sigmund should send out 100s of messages to bands and djs looking for gigs", "start smal and grow nightly". Claude said no to messaging people who never asked, and offered this. Owner: "Build comment messages". And: "sigmund needs to get bands on stage is the first priority. and danzstak members get priority, sigmund pushes danzstak members first", "and encourages others to get on danzstak".

The rest is Claude's design.

## Meta's rules, read 26 Dec 2026

- **Private replies** (developers.facebook.com/documentation/business-messaging/messenger-platform/discovery/private-replies): "Only one message can be sent to the person who commented", within 7 days; `pages_messaging` and the MESSAGING task on the Page. After an answer the talk can go on for 24 hours.
- **Automated chats** (.../messenger-platform/policy): where the law asks, they "must disclose that a person is interacting with an automated service"; Meta advises it everywhere. So that line is always there.
- **Review** (.../messenger-platform/overview): not needed "if you only send and receive messages for your own Facebook Page". The private replies page says apps without it see only people with a role on the app. **The two don't agree: try it with somebody outside first.**
- Meta's limits by number couldn't be read. 20 a run and 200 a day are Claude's.

## What is built

- `comment-messages.mjs`. DanzStak's own Page only. Off until the owner's Yes in the side panel, off again on a tap.
- A post offers the word in capitals ("Comment GIG"). Somebody comments it. Within about five minutes they get one message: the owner's words, the open calls link (`?src=fb-comment`), and that it is automatic and from DanzStak's AI.
- One message a person in 30 days, one a comment ever. Only comments written after it was switched on. "Great gig last night" gets nothing.
- Kept: short codes of who was answered, for 30 days, never a name or a word. Disconnect and Delete my account take them.
- When it is on, Sigmund offers the word in one post of each set he plans.
- It runs with the five-minute timer of spec 72 part 4 (`{"source":"danzstak.instagram"}`). **Until that timer exists nothing is sent.**

## The owner's steps

1. Meta app → the use case's permissions: add `pages_messaging`. If Facebook asks for `business_management` with it, add that too.
2. Side panel beside the Page → Message people who ask → Allow private messages on Facebook → press Allow.
3. Read the message, then Yes, switch it on.

## Not tried, not built

- Real Facebook: tested against a stand-in only.
- Answers people write back land in the Page's own inbox. Sigmund doesn't read or answer them.
