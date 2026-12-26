# 70 · Social messages: one person at a time

**Owner, 26 Dec 2026:** "the sigmund ext needs to be able to use a users social networks and send pm and other types of messages on social networks". Then: "i should be able to open sigmund ext send messages to every user on the page". Claude said no to that: networks treat it as spam and block the artist's account, and offered one person at a time. Owner: "Build fast version".

The rest is Claude's design.

## Rules read (26 Dec 2026)

- **WhatsApp** (4 Jan 2021): no "bulk messaging, auto-messaging, auto-dialing". **LinkedIn** (3 Nov 2025): no "bots or other unauthorized automated methods" to "send or redirect messages", nor inserting elements. **YouTube** (15 Dec 2023): no "automated means", no "mass solicitations". Copy only.
- **Facebook** (1 Jan 2025): no spam, no collecting data "using automated means". **TikTok** (15 Jul 2026): no extracting data with automated software, no spam. **Bluesky** (guidelines 19 Sep 2025): no spam. Nothing found against a member's own words put in their own message box.
- **Instagram, X, Reddit** couldn't be read; Threads, Discord, Snapchat and Telegram's site weren't: copy only.
- **Telegram's own link** (`t.me/<username>?text=`) puts the words in the box and sends nothing.

## What is built

- **`social.html`** (Music HQ → Social messages): who it's for, what it's about, which EPK, which language. `sigmund-message.mjs` writes one message under 80 words through `POST /sigmund/chat { message }`: one question of the day, given back when it fails, nothing kept. A sentence with a number or link that isn't in the artist's words or EPK is dropped.
- **Extension 1.7.0:** a tap hands the message over. In one open chat the artist types the person's name and, if they like, a line just for them. **Put it in the message box** on Facebook, Messenger, TikTok and Bluesky; **Copy it** elsewhere. It never presses Send or Enter, reads nothing in the chat, fills nothing in a comment, post or search box, and leaves a box that has words alone.
- **20 a day** (Claude's number), counted on the device as a number only. No list of people exists anywhere, so there is nothing to send to "everyone".

## Not tried, not built

- The real chats need a signed-in account: tested on made-up chat boxes only. If a site draws its box another way, he says so and the artist copies.
- Not built, on purpose: messaging everyone on a page, a list or a group; reading names, followers or chats; sending without the artist's tap.
