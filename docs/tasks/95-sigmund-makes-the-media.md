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

## 3. "Post a video of my tour"
- He finds the tour by its name in the band's booked shows on DanzStak and shows cities and dates in the chat. More than one match: he asks which. None: he says so and asks for the dates; he never fills one in.
- "Right?" first, then he makes the video: an upright one of about 15 seconds, each city and date in turn, over the band's own photos from the folder.
- Made on the laptop with FFmpeg (the LGPL build, a fixed version, its checksum checked). Without sound: music from Facebook's library can only be added by hand in Facebook.
- He shows it in the chat. One Yes puts it on the Page through the official connection. A video post is a new kind of post for `facebook-posts.mjs`: size, length, scheduling, Stop and Take back all need their own tests.

## 4. Two machines
One account, one laptop: DanzStak's account on one, Eroticon's on the other, each with its own Page. No act sees the other's folder, talk or Page. To test: both on at once, Stop on one leaves the other working.

Order: the flyer from the chat, then the folder and choosing, then the tour video.
