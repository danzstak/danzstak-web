# 53. News videos in Mix (NEWS-VIDEOS)

Owner, 9 Dec 2026, in this order:
- "pull and embed music news videos from YouTube channels" (two lists of channels, then a third list: gear, music making, drum and guitar lessons, world music news; then a fourth: music business, booking agents, tour managers).
- "The news videos should go in rotation also at that 20% ratio."
- "And the news videos should mix with the RSS feed on desktop."
- "Videos should AutoPlay in danzstak."
- Tap → full screen; "scroll up to see the next news video and the next news video after that", and leaving full screen goes "back to their spot in the mix".
- "artist interviews and News videos of what's going on in scenes today and many different types of music from punk to metal to techno to pop", "Reggae hip hop all that everything African music Latin music".
- "There should be subtitles for different types of foreign languages."
- "The rotation should pull one video from one of the links for every time that a slot comes up for a video. So the link … will rotate as well", "So it's always something different coming up."

Build **after** the newsletter PRs (#997-#1001) merge.

## What it is

A fourth kind in Mix's one-in-five slot (today: Bazaar item, EPK, newsletter). Each video slot shows **one** video from **the next channel** in a shuffled round of channels, so two video slots in a row never come from the same channel, and a channel comes back only after every channel with a new video has had its turn. Videos this phone has already shown are remembered on the phone (video ids only, last 500) and skipped.

Never hosted: YouTube's own player (`youtube-nocookie.com/embed/<id>`), never a download or copy. Never ranked by anything about the member; chronological within a channel (newest first).

## Sources

One list in code (`infrastructure/auth-api/news-video-sources.mjs`): handle, **channel id (checked at build time against the channel's own page; never guessed)**, name, region tags, genre or topic tags, and kind (News, Interview, Gear, Lesson, Making music, Business). A channel whose id can't be confirmed stays out until it is, except **Pollstar** (owner 9 Dec: "a necessity in the music business"): it must be in the first build; if its channel can't be confirmed, ask the owner for the link instead of leaving it out. Pollstar's videos also come up in their turn more often in the Business group, and the desktop news column carries Pollstar's headlines (its public news feed, if it has one).

| Group | Channels |
|---|---|
| Electronic | Billboard Dance (Katie Bain), Resident Advisor, Boiler Room, FACT, Underdog Electronic Music School (@OscarUnderdog) |
| Punk, alt, rock | Punk Rock MBA, Trash Theory, Professor of Rock, KEXP |
| Indie and mainstream, critics | Best New Indie, The FADER, Billboard (@Billboard), NME, Consequence, SPIN, Pitchfork, theneedledrop (Anthony Fantano), Rick Beato, CULTR, NPR Music (Tiny Desk, Alt.Latino) |
| Africa | BBC News Africa (This Is Africa), Afropop Worldwide, AfrobeatsGlobal |
| Latin America | Billboard Latin (@billboardlatin, Cafecito Con), Remezcla |
| Asia | Arirang News, Music180, DIVE Studios, 88rising |
| World, reggae, dancehall, MENA | WORLD MUSIC VIEWS |
| Gear, synths, equipment | Loopop, BoBeats (@BoBeats), Bad Gear / AudioPilz, Perfect Circuit (@PerfectCircuit), That Pedal Show, Andertons Music Co |
| Music making, production | Andrew Huang (@andrewhuang), Red Means Recording, Gabe Miller Music, You Suck at Producing, The House of Kush (@TheHouseofKushTV) |
| Drum and guitar lessons | Drumeo (@DrumeoOfficial), 66Samus, Drum Better Daily (Stephen Taylor), Paul Davids, JustinGuitar, Marty Music |
| Music business, booking, touring | The Manager's Playbook (@managersplaybook), MUBUTV (Music Business Television), Ari's Take (@ArisTake), Pollstar (@pollstarlive, channel id UCTpkJ48dh_qk1F8yIqbXFng, confirmed 9 Dec), Music Business Association (@MusicBizAssoc), Music Ally |

## Server

- `GET https://www.youtube.com/feeds/videos.xml?channel_id=<id>` for each channel, **every 30 minutes** (an hourly-or-better schedule, or read on demand and kept 30 minutes; no API key needed). Keep the newest 15 per channel: video id, title, published date, channel. Nothing about members.
- Drop Shorts and live streams that haven't happened yet. A video whose uploader turned off embedding (checked once through `youtube.com/oembed?url=…`, 401/403) is kept as a link card only (picture, title, "Watch on YouTube").
- `GET /mix/slots` adds `videos` (the newest per channel across all channels, up to 60); the browser does the rotation.
- One failed feed never fails the rest; a source failing for 24 h shows in Admin → Watch.

## Mix

- The slot bag (`assets/mix-slots.js`) becomes `["bazaar","epk","news","video"]`, one of each kind per round, shuffled, never starting a round with the kind that ended the last one. Still one slot in five posts.
- Video card: the player at the video's own shape, **autoplays muted** when at least half on screen, one player at a time with every other video in Mix (`media-visibility.js` rules), sound toggle lower right; channel name, a small kind tag (News, Interview, Gear, Lesson, Making music, Business), the title, "x hours ago".
- **Subtitles:** `cc_load_policy=1&cc_lang_pref=<member language>&hl=<member language>`, so YouTube's own captions (and its auto-translate) show in the member's language when the video has them.
- **Tap → full screen** with up/down swipe through more news videos (the next channels in the same rotation), the same full-screen viewer as The Roll; ✕, swipe down or Back returns to the exact spot in Mix.
- **Filters:** in full screen, chips for region (Africa, Latin America, Asia, Europe, North America, World) and kind or genre (punk, metal, techno, pop, reggae, hip-hop, gear, lessons, business…), kept on the phone.

## Desktop

The right-hand RSS news column mixes these videos in by date with the headlines (a small player, muted autoplay off; tap plays it there).

## Comments and reactions on news

Owner 9 Dec: "There should also be a comment section with emojis for news articles."

- Every news video and every news headline (the desktop RSS column and the phone News page) gets a comment count and a reaction row under it. A tap opens the **same comment sheet** as Mix posts (one comment system, no copy): newest/oldest, replies, Edit and Delete on your own, Report on anyone's, and the emoji picker and reaction palette from the Fluent Emoji set.
- In full-screen video the Comment button sits on the right-hand rail with Like and Share (the F1a layout): the video shrinks to the top and the sheet slides up; swipe down brings it back full screen without restarting.
- The server keys a news item by a hash of its address (YouTube video id for videos, the article's https link for headlines), never by anything about the reader. New routes `GET/POST /news/comments/{itemId}` and reactions on the existing reaction routes with kind `news`; signed in to write, anyone signed in to read. Same limits, report queue (Admin → Reports) and Delete-my-account eraser as post comments.
- Members only see members' comments; nothing is sent back to YouTube or the article's site.
- Checks: `test-news-comments.cjs` (same item from two pages shares one thread; report and erase), and the browser check opens the sheet from a Mix video slot, a desktop headline and full screen, posts a comment with an emoji, reacts, at 320-430 and 1280, en and it.

## Saving, and who removes news

Owner 9 Dec: "The news articles will stay as long as the administrator me doesn't delete them I should have the choice to delete from everywhere as well", "The news articles will be linked back to wherever they came from so it's up to those platforms to be deleted".

- **Save:** a member can save a news video; it goes in their **Saved videos** folder on their profile (#1004), next to saved posts.
- **Always linked to the source:** a headline opens the publisher's own page; a video plays in YouTube's own player with the channel named. DanzStak keeps only the link, title, channel, date and picture link, never a copy. If the publisher takes it down (the video is gone from YouTube, the article's page answers 404/410), DanzStak drops it the next time it reads that feed or checks the link: it vanishes from Mix, News, the desktop column and every Saved folder, with no empty space and no words.
- **Owner's Delete everywhere:** on any news video or headline, the owner (Cognito group danzstak-owner, checked on the server) sees ⋯ → **Delete everywhere**; also on Admin. It removes the item from Mix, News, the desktop column and every member's Saved folder, deletes its comments and reactions, and adds its id to a blocked list so the feed reader never brings it back. One admin-log line (what, why). Nothing is shown in its place, and members get no notice. A second tap confirms.
- Members can't delete news; they can unsave it, or Report a comment.
- Checks: a deleted-at-source video and an owner-deleted headline both disappear from a Saved folder and Mix with nothing left; a non-owner gets 403 on the delete route; a blocked id never returns on the next fetch.

## Words

Every label in it/fr/es (kind tags, "Watch on YouTube", filter chips, "Video unavailable here"). Titles stay as the channel wrote them.

## Checks

- `test-news-video-sources.cjs`: every source has a 24-character `UC…` id, a name, at least one region and one tag; no duplicates.
- `test-news-videos.cjs`: feed XML fixture → items; Shorts dropped; a failed feed leaves the others; embedding refused → link card.
- `browser-checks/mix-news-videos.cjs` (CI): 320/360/390/430 + 1280, en and it: four kinds in the rotation, two video slots never from the same channel, autoplay muted with one player, captions in the member's language in the embed address, full screen up-swipe gives a new video, Back lands at the same scroll spot, centre taps.
