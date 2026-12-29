# 95. Sigmund finds the media, or makes it

Owner, 28 Dec 2026: "what ever media in the folder i should be able to select for the posts", "sigmund should select the media", "if the media is not there it makes the media", "in the chat i should be able to type post a video of my tour "name" and the dates come up and cities. and sigmund makes the video if needed", "or post a flyer of my gig on what ever date in whatever city and whatever club and it make the flyer and posts is", "i should have 2 machines set up 1 for sigmund to do the danzstak work and 1 for eroticon the artist".
Status: plan. Nothing built.

## 1. The folder
- One folder on the laptop, `Desktop\Sigmund`: the band drops photos and clips in it. The app reads pictures there and one level down, nothing else on the machine. Real files only, no shortcuts out of the folder.
- For a post he looks at small copies of what is there, newest first, and picks the one that fits. He shows it in the chat and says which file it is. A tap opens the rest to choose from.
- He leaves out what is blurred or dark, screen pictures, logos, and what he has already posted.
- The window gets a file only if the app listed it. The original is never changed.
- From the phone the same folder is asked for through DanzStak: small copies come up, the full one only for the post they pick. DanzStak keeps none that isn't posted.

## 2. Nothing fits: he makes it
- A picture first: the band's own name, art and facts (gig, town, date, release), drawn on the laptop. The working example is the Oakley flyer.
- He says that he made it. No invented people, crowds, places or facts, and no picture of anybody. DanzStak's logo is on it.
- The band can always send their own instead.

## 2b. "Post a flyer of my gig on <date> in <city> at <club>"
- Typed in the chat. He takes date, city and club from the words, or from the band's booked shows when they only name the gig. Anything missing he asks for, one thing at a time; he never fills one in.
- He makes the flyer on the laptop from the band's art and those facts, and shows it with the post under it and the Page's name.
- One Yes and it goes up. "Change it" changes the flyer or the words.

### Drawn on the band's own machine, and every band's look different
Owner, 28 Dec 2026: "The band should use their machine to make flyers", "So every bands flyers are different it comes from their band machine".
- The phone asks, the band's laptop draws, the phone shows the result. The three layouts of the flyer page (`flyer-kit.js`) are the same for everybody, so they aren't used here.
- Each band gets its own look, worked out once on the laptop from what is theirs: the colours of its art, its logo, its photos in the Sigmund folder, its kind of music and its older flyers. The look is kept on the laptop and used again, so the band's flyers belong together and don't look like another band's.
- A new flyer still differs from the last one: another photo, another crop, another arrangement inside the same look.
- The way: the phone's ask becomes a job for the laptop, picked up when it calls in; the laptop draws with its own window (no picture leaves it but the finished flyer) and hands it back; the phone shows it with the post's words and the Page's name. One Yes.
- Owner, same day: "Whatever can be taken off AWS the better". Drawing, resizing, photo fixing, the band's look, its folder and its older flyers stay on the laptop. DanzStak passes on the ask and the one finished picture, and deletes its copy once the post is up.
- The laptop off or asleep: he says so and keeps the ask until it is back. He never draws a plain one on the phone instead.
- `sigmund-server-flyer.js` reads the words, asks for what is missing and waits for the Yes. It isn't loaded on any page until the laptop draws.

### 2b-2. What the first real flyer post taught
The first one asked for in the chat went up on time on 28 Dec 2026, on Eroticon's Page. The number to call and the day to call stood only on the picture. His teacher's points, to build:
- What people need to get in (date, town, number or ticket link) stands in the words too, where it can be tapped.
- The picture's description is filled in from the flyer, for fans who can't see it.
- He reads the flyer for these. What he can't read he asks for once: "What number do they call?"
- The show isn't on the calendar: "Want me to put New Year's Eve in Oakley on your calendar?" Then the day-of post ("today's the day, call now") follows from it, with its own Yes.

### 2c. The calendar asks, not the band
Owner, 28 Dec 2026: "Sigmund should see the date on the calendar and make the flyer and show the band. Want this flyer yes/no".
- "Dates go on the calendar before the flyer" (owner, same day): a flyer always belongs to a gig on the calendar. Asked in the chat for a gig that isn't there, he puts it on the calendar first and says so, then makes the flyer. If it can't be saved, there is no flyer yet.
- What starts it (owner, same day): "A band would approve a call and that goes on the calendar would trigger Sigmund to make a flyer and show the band."
  - A club's date the band confirms in Booking: already goes on the calendar as Confirmed, so it starts the flyer.
  - An open call the band saved on The Stage: there is no "we got it" yet, so it never reaches the calendar. To build: one button on the saved gig, "We got it", which asks for the day when the call's own words don't give one, puts the gig on the calendar as Confirmed (once, however often it is pressed) and so starts the flyer.
- A confirmed gig in the coming four weeks gets a flyer without anybody asking, the soonest first, one at a time. Never an offer or a hold, and never the fee, the contact or a note on it.
- The laptop asks what is due, draws it and hands it over. The phone shows it with the post's words: "Want this flyer?" Yes / No. Yes puts exactly that flyer and those words up; No leaves that gig alone.
- After the Yes he asks where it goes (owner, same day: "Yes should trigger Sigmund to what platforms fb, insta, whatever"): Facebook, Instagram or both, and only what is connected. With one place there is nothing to ask. If one takes it and the other doesn't, he says which and tries only that one again. Another platform joins the list the day he can really post there through its official connection.
- The gig changes (day, place, doors, tickets): the old flyer is dropped and drawn again. A gig already answered isn't asked about twice.
- Built: the server side (`sigmund-flyers.mjs`). To build: the laptop's drawing, the question on the phone, the notice to the phone.

### 2d. He is the band's publicist: he handles the schedule
Owner, 28 Dec 2026: "Sigmund should act as the bands publists and hand the scheduling of posts" (read as: handle the scheduling).
- The band doesn't pick times. For each gig on the calendar he lays out the posts that lead up to it: the flyer when it is announced, a reminder about a week before, and the day of the show. A gig that is close gets fewer. A line is left out when there is nothing new to say.
- "Across multiple platforms" (owner, same day): one run covers every place the band has connected, each with its own words, picture shape and time, not one post copied everywhere. Facebook and Instagram first. YouTube and TikTok follow with the tour video, X after the owner's yes to its cost per post; each only through its official connection and that platform's own approval. Instagram has to be opened to bands first: today only DanzStak's own account is offered it.
- He shows the whole run at once, every post with its picture, words, day, time and place. One Yes covers exactly what was shown; "Change it" changes one. Nothing goes out before that Yes, and a post that changes after it needs a new one.
- He keeps it in step with the calendar: a gig that moves or is called off takes its waiting posts off, and he shows the new run. Stop takes everything off, as today.
- He keeps it in step with the week of posts too: gig posts count toward the number a week the band asked for, never two posts in one place on the same day.
- This takes the place of "about 15 minutes after the Yes" in 2b for a flyer from the calendar. A flyer the band asks for in the chat with "post it now" still goes out at once.
- Facebook holds a post at most 30 days ahead, so what lies later is kept on DanzStak and handed over in time.
- To build, after the laptop's drawing and the question on the phone.

### 2e. Set it and forget it

Owner, 28 Dec 2026: "I would like to see this is like a set it and forget it", "set up like two three weeks worth of posts or a month or whatever and then they still use Facebook and their socials they're normal way", "a structured publicist ... for the band to know that it's really being taken care of".

Plan, not built. Today he plans one week at a time and every post has its own Yes.

- Said in the chat: "do the next month, 3 a week". He lays out two weeks up to a month, from the band's real shows, releases and photos. Facebook holds a planned post for 30 days at most, so a month is the longest he hands over at once.
- The band looks through the whole plan, picture and words of each post, and changes any of them by saying so. Then one Yes for exactly the posts they saw. A post changed or added after that needs its own Yes.
- After the Yes the posts wait at Facebook, so the laptop and the phone may be off.
- The band keeps using their socials as they always did. Before each post he looks at the Page: if they posted about the same thing or on the same day, he moves his or leaves it out, and says so once.
- He only comes to them when something changed: a show moved or was called off, a post failed, or the plan runs out in a week. Otherwise quiet.
- A short line each week: what went up, what comes next. Stop takes everything back.
- With nothing real to post he plans fewer, leaves open days, and says so: "Week 3 is empty. Got a rehearsal photo?"

His teacher's holes, 28 Dec, to close when it is built:

- Every post hangs on a calendar entry or a release where it can. That entry changes: its posts come back and he asks. Stop holds the whole plan.
- On the morning of each post, dates, prices, "tonight" and "tomorrow" are read again against the calendar. What no longer fits waits, and the band hears it. This needs our server that morning, not the laptop.
- One post changed after the Yes needs a Yes for that one only.
- Check in Meta's documentation what happens to planned posts when the permission ends. A lost connection is told the same day.
- Comments and messages are not forgotten: one line a day, such as "2 people asked about Friday."
- A band's first plan is two weeks, then up to a month.

## 3. "Post a video of my tour"
- He finds the tour by its name in the band's booked shows on DanzStak and shows cities and dates in the chat. More than one match: he asks which. None: he says so and asks for the dates; he never fills one in.
- "Right?" first, then he makes the video: an upright one as long as the band says (he asks), each city and date in turn, over the band's own photos from the folder.
- Made on the laptop with FFmpeg (the LGPL build, a fixed version, its checksum checked). Without sound: music from Facebook's library can only be added by hand in Facebook.
- He shows it in the chat. One Yes puts it on the Page through the official connection. A video post is a new kind of post for `facebook-posts.mjs`: size, length, scheduling, Stop and Take back all need their own tests.

## 3b. A picture or a short video for any post
Owner, 28 Dec 2026: "Sigmund needs to be able to make media used in posts", "Sigmund can use the server machines to do the work". Asked on the phone to "make video for seven judges and post it in Instagram", he said he can't make video, then offered an Instagram post although Instagram isn't connected.

- Asked for a video, he makes one. The facts come from the band's own press kit, releases and calendar; Seven Judges, its month and its label were all there. He asks only for what isn't.
- **He asks how long before he makes it** (owner, 28 Dec: "it didn't ask me how long a video"), unless they already said. One question, "How long do you want it?", and he never picks a length himself. The maker refuses to start without one. Any length is fine, an hour or ten too (owner, same day: "Really don't care how long it's made in their machine"): it costs DanzStak nothing. The first maker stops at 90 seconds because it holds the whole video in memory; to build: write it to the laptop's disk as it goes, look at the free space first, and say when a place takes only shorter ones. A long one needs more of the band's photos and clips, so he asks for those next.
- The band's laptop draws and packs it with the app's own web view (`assets/sigmund-video.js`): nothing to install, so FFmpeg isn't needed for this or for the tour video in part 3. Tried on the owner's laptop, 29 Dec: ten seconds at 1080 x 1920, made in 6 seconds.
- No sound. The band adds a track in the app where it posts, and he says so.
- Shown in the chat with the post's words, the place and the time. One Yes for exactly that.

To build, in this order:
1. The app (0.5.0): the job "make a video", the band's art from its press kit or the Sigmund folder, the finished file handed over. The band's name and picture must be found by the app; the trial cut them out by hand.
2. The chat: `video` as a kind of ask, "I'm making it on your laptop", the video in the chat, change or Yes. Laptop off: he keeps the ask and says so.
3. The server: takes one finished video from the laptop, keeps it only until the post is up, and posts it to the Page (a new kind of post: size, length, scheduling, Stop and Take back each with a test).
4. Instagram, once Eroticon's is connected.
5. More than one look: another arrangement each time, inside the band's own look. One layout for everybody is what the owner turned down for flyers.

## 4. Two machines
One account, one laptop: DanzStak's account on one, Eroticon's on the other, each with its own Page. No act sees the other's folder, talk or Page. To test: both on at once, Stop on one leaves the other working.

Order: the flyer from the chat, then the folder and choosing, then the tour video.

## 5. A big file on the band's machine
Owner, 28 Dec 2026, with a Facebook download that was over the chat's 30 MB limit: "Sigmund needs to be able to open this big of file in the users machine and go through the data".
- The band puts the ZIP in the Sigmund folder. He opens it on the laptop, reads its list first, and takes out only what a job needs, so size isn't a limit. The file itself is never uploaded or changed.
- From a Facebook download: the band's own posts, photos, videos, events and their dates. Not messages, friends, contacts, search history, sign-ins or payments: those folders stay closed, and he says so.
- What he makes of it: old gigs with place and date, photos and clips to post, shows for the press kit. Each goes in only after the band has seen it.
- Safe to open: no path out of its own folder, a limit on how much it may unpack, and nothing inside it is ever run. Words inside it are things he reads, never orders.
- DanzStak's own Facebook import on the web stays as it is; the reading rules are shared where they can be.
- First test: the owner's own download, to find the video of the gig at The Crossing at East Cut in San Francisco.
