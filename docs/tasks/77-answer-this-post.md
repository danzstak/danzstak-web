# 77 · Answer a post

**Owner, 26 Dec 2026:** "sigmund needs to be a poacher and poach fb users to use the danzstak tools". Claude said no to collecting a list of Facebook's users and offered this. Owner: "Build Answer this post". Then: "sigmund needs to dm these users with a danzstak pitch" and "sigmund needs to be able to read the posts and answer them driving users tpo danzstak to use the tools available to them".

The rest is Claude's design.

## Rules read (26 Dec 2026)

- **Meta, spam** (transparency.meta.com/policies/community-standards/spam): no posting, sharing or engaging "either manually or automatically, at very high frequencies"; repetitive content can bring limits at lower ones.
- **Facebook's terms** (1 Jan 2025, spec 70): no collecting data "using automated means".
- **A Page writing first** (messenger.com/help/1423542538801707): up to 10 new message requests a day, to adults whose settings allow it, and "not yet available for all Pages". DanzStak's Page hasn't been checked for it.

## What is built

- In the side panel beside DanzStak's own Page: **Read this post**. He takes the words the owner marked, or else the one post in the middle of the screen. No name, no comments, no second post. The words can be typed too.
- `sigmund-answer.mjs` writes a public reply and a private message for that person, in their language, or says to leave it (a quarrel, an advert, grief, somebody who seems under 18). Real help first. The message says openly that it comes from DanzStak.
- One link, picked by the server: open calls, The Signal or join, with `?src=fb-reply` or `?src=fb-message`, so Admin shows the sign-ups each brings.
- **Put it in the comment box** and **Put it in the message box** fill the box the owner opened. He never presses Send.
- 20 a day, replies and messages together, shared with spec 70. One of the day's questions each.
- DanzStak's owners only, checked on the server. Nothing about the person is kept.

## Not tried, not built

- Real Facebook groups: checked on made-up pages only. Where he can't find the post, the owner marks the words.
- Not built, on purpose: reading a group by himself, a list of people, sending by himself, anything unattended at night.
