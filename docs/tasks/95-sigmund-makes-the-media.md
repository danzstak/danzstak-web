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
- "Right?" first, then he makes the video: an upright one of about 15 seconds, each city and date in turn, over the band's own photos from the folder.
- Made on the laptop with FFmpeg (the LGPL build, a fixed version, its checksum checked). Without sound: music from Facebook's library can only be added by hand in Facebook.
- He shows it in the chat. One Yes puts it on the Page through the official connection. A video post is a new kind of post for `facebook-posts.mjs`: size, length, scheduling, Stop and Take back all need their own tests.

## 3c. "Post the video in the Sigmund folder"

Owner, 28 Dec, on the phone: "Post the video in the Sigmund folder to Facebook for the seven judges ep coming in feb", then "It's in the Sigmund folder on the server". Built 29 Dec (app 0.5.0).

- The app names the pictures and videos in `Desktop\Sigmund` and one folder down: name, size, date. Nothing else is named, no other folder is looked in, and no file leaves the laptop until the band asks for it in the chat.
- He picks by name. Two that fit equally: he asks. None: he says what he sees there. He never says what is in a video, because he can't see it.
- The post shows at once with "Getting it from the laptop"; Yes appears when the video is there. A picture goes on like one they sent.
- To Facebook as a scheduled video. 60 MB at most for now; bigger needs an upload in pieces. Instagram later, with its own connection.
- Stop holds it like any other post, and it goes back only with its video.
- Not built: he picks by looking at the pictures, and makes one when nothing fits (part 2).

## 3d. Videos made and changed on the band's laptop

Owner, 28 Dec 2026: "I want Sigmund go to do these fixes on the server machine", "Sigmund has all the resources on the server to do this work", "Everyehere Sigmund can put the work load on the server it does it", "It the server doesn't have the tools Sigmund tells the user install these free tools like py and blender", "Or other tools Sigmund can use to create media".
- Built (app 0.8.0): another shape, cut at the front or the back, shorter, longer (it goes round again), silent, several clips one after the other, pictures turned into a video. `sigmund-film.mjs` holds the job, `link/src/film.rs` works out the plan, `app/src/film.rs` makes it with Windows' own Windows.Media.Editing: nothing to install.
- DanzStak sends numbers and names of files that lie in the Sigmund folder. No command, no path, no address. The old file is never touched; the new one lands in `Sigmund\video` when it is whole.
- The new one is shown on the phone first. It takes the old one's place on a post that is on the table; nothing is posted without the Yes. Over 60 MB it stays on the laptop.
- How long is asked before a new video is made, with a suggestion. Any length goes.
- Words on the screen and drawn scenes he does himself (part 3f). What can't be done there yet (photo editing, sound, 3D): he names the one free tool that fits and its own site (GIMP, Inkscape, Audacity, Blender) and says the band works it themselves for now.
- Next: Sigmund working such a tool himself once it is installed, picked from set jobs like this one (spec 93: never an open command line).
- Next, owner same day: "Sigmund server should also run security checks for the user". Read only, on the band's own laptop, in plain words with one next step each. It needs its own plan: what is looked at, what is told to DanzStak, and the owner's OK on both.

### 3e. Their own song on a post
Owner, 28 Dec 2026: "And Sigmund can add music to a post because it's on their server"; "There is many eroticon tracks on the computer for Sigmund to choose". Built (app 0.9.0, shell 1535); live after his yes. He finds the songs: the Sigmund folder, and what is filed under the act's name (folder "Eroticon", file "Eroticon - …") in Music, on the desktop and in Downloads. Any other artist's file there is never named to DanzStak. He picks the song and says it plays from the start; they can name a minute. The video's own sound goes unless they want both.
- They say it in the chat: "put Seven Judges on that". He takes the song from the Sigmund folder and lays it under the video on the laptop (`BackgroundAudioTracks`, the same maker as 3d). A photo with a song becomes a short video; he asks how long, as always.
- He starts at the beginning when they don't say which part, says so, and shows the video before anything goes out.
- The song never leaves the laptop as a song: DanzStak hosts no music and the relay refuses audio files. Only the finished video passes through, as in 3d.
- Only the band's own songs. The first time he asks once if the song is theirs. For somebody else's he says no, and why: the platform can mute or take down the post.
- Facebook's own music catalogue can't be reached from an app: that one they add on Facebook.

### 3f. A video that tells something
Owner, 28-29 Dec 2026: "You can do better and but a narrative to it", "Words on the screen", "Same thing every time", "Just a different song", "Grab different bits it doesn't have to be images you can make whatever you want". The log showed why: he wrote a good six-line story three times, and "make it" gave the files in the folder with another song. Built (app 0.10.0, shell 1538); live after the owner's yes.
- **He writes it.** `sigmund-story.mjs`: 2 to 12 short lines that follow from each other, one drawing each, a song. Facts only from the press kit, what they told him, and Help for DanzStak and himself; no blanks, no number nobody gave, no promise. Lines they liked stay as they are.
- **He thinks first** (owner, 29 Dec: "sigmund need to be more imaginative", "maybe it need to read some books"). Three ideas for the film in the same call; the most obvious is dropped, and he writes from the one with the best picture. An idea is a turn, not a list. The band doesn't see the ideas. No line that would fit any band, no stock endings (`STOCK`). Imagination goes into pictures, order and angle, never into facts. His teacher's course on it goes into `sigmund-imagination.mjs`, which is empty until then.
- **They see it first.** The lines come as a card in the chat: one button makes the video, "Leave it" drops it, telling him changes it. How long is asked only when nobody ever said, and one tap (15, 30 or 60 seconds) answers it. Up to 3 minutes. One loose sentence is enough: "make a dope ass promo video for eroticon".
- **The laptop draws it.** `apps/sigmund-server/ui/sigmund-story.js`, in the app's own window, also when the window is put away: sixteen kinds of drawing (a road, a press kit, a drum machine, a map, a chat with him, a stage and more), ten sets of colours, six letters, four places, five ways for the words to come in, five cuts, and three styles in turn (all drawn, mostly short films, both). An empty folder is enough. Their photos are at most a third unless they ask for photos, and are shown whole. The song goes under it as in 3e. Nothing is installed and nothing is fetched.
- **DanzStak's own video** (owner, 29 Dec: "It should use the danzstak product logos in the video and a narrative of what the products are", "Sigmund should make one"). One thing followed from start to end (a record, a night), and each product comes in where that thing needs it, with its real logo from the site, whole, never redrawn, and a plain line of his own on what it does; DanzStak's logo and danzstak.com at the end. What he knows about each is `PRODUCTS` in `sigmund-story.mjs`, from Help and the knowledge base: a new product goes in there, in `LOGOS` of the app and in `app/build.rs`. None of the act's pictures. A band's video has DanzStak's logo small at the end only.
- **Short films between the scenes** (owner: "And pull some stock video for transitions"). Fifteen, about two seconds each, in the app itself (`ui/clips`, 3.3 MB). Public domain or CC0 only; where each comes from is in `apps/sigmund-server/clips.json`. Each leads into something that fits it, never one of the last video's. One that can't be read: he draws the change. Pexels, Pixabay, Mixkit and Wikimedia Commons refused the look from here, so all fifteen are from archive.org.
- **On the beat.** The laptop listens to the band's own song (`hear`), starts at its strongest part unless they named a minute, and every change lands on the beat. Only two numbers come of it; no audio leaves the laptop. No clear beat: even cuts.
- **Never the same twice.** The last six are kept (`SIGMUND#FILMS`: lines, drawings, song, look). The next one has none of the last one's drawings, another look in every part, colours and letters other than the last three times, another song when there is one. Videos he made are never raw material for the next unless they name them.
- "Make whatever you want", "go find something", "surprise me": he decides. "Same thing again" after a video is a complaint, and he makes another one.
- Joining files got fair too: every file they ask for is in it, the seconds are shared, and one that filling would cut by more than a fifth is shown whole with bars.
- Not yet: his voice (he says so in one line), and their own video clips from the folder as scenes in a story.

### 3g. Next: little mixes, and tools of his own
Not built. Owner, 29 Dec 2026: "It could even grab many tracks and make little mixes", "Sigmund can I stalk the tools and make something creative" (install).
- **A little mix** under a video of 30 seconds or more, or when they ask for one: 2 to 5 of the act's own tracks, the strong part of each, changes on the bar, a short crossfade, the same loudness, no clipping. Speed is matched only within about 6%; further apart it is a cut on the bar. Only songs on the act's own list, all confirmed with one tap; somebody else's is refused. The names are listed in the chat after. No audio leaves the laptop.
- **Tools he sets up himself**, as fixed jobs under the rules of `93`: one yes from the band, the official source, a fixed version whose file is checked, privacy and install pages changed first. Never a command out of a chat, a page or a file. First two: a Python drawing environment (charts, patterns, picture effects) and Blender (free; real 3D scenes, titles and camera moves; some hundred megabytes and slow on a small laptop).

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
