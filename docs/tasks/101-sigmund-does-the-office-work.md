# 101. Say it once, and Sigmund does the office work

**Plan only. Nothing here is built.** The owner's words, 29 Dec 2026, told to Sigmund's teacher: "I should be able to give many commands and the severvdoes the office work"; "But you are putting gaurdrails on basic office work"; "I should be able to say get ahold of this guy and tell him I will be a little late."; "If I say first and last name it should go through my friends and chats and find him"; "Same like you would do". Sending itself is plan 100. The tests are `many-jobs-1.json` in the private bucket.

## One worker, not a longer list of commands

Today one message becomes one of twelve things (`NEXT` in `sigmund-turn.mjs`), and it runs while the phone waits, 30 seconds at most. That can't grow into many jobs. So this is a **new core beside it**: a worker that gets the goal, picks a tool, looks at what came back, and goes on until it is done or really stuck. The jobs we have become its tools. The limits sit in the tools: a tool that sends checks for itself who, how many and whether it may.

| | There today | Missing |
|---|---|---|
| Finding clubs and outlets | `find_clubs`, `find_outlets` | as a tool |
| Writing, posts, flyers, videos, press releases | the jobs in `sigmund-bench.mjs` | as tools |
| Work on the laptop | it asks for work every few seconds while it is on | the list goes on by itself when it comes back |
| The list | the board: planned and done | one list with "Working on it" and "Needs you" |
| A push to the phone | every notice in the bell goes to the lock screen | one push for the whole list |
| Working with the phone in the pocket | not for these jobs. The night finder runs up to 15 minutes at a time, for its own work | the same way for the worker, with its place saved after each step |
| Model that picks tools step by step | one answer a call, in a fixed shape | "the next step" as that shape, so the caller can stay |

## The client is only the controls

The owner's words, 30 Dec 2026, passed on by Sigmund's teacher: "And client side is controls". The work is done on our server or on the band's laptop. The phone, Ask Sigmund, the laptop's window and the extension only say it, show it and stop it.

1. Nothing hangs on an open page or a phone that is awake. Closing it stops nothing.
2. Every client shows the same list and state, kept on the server. An order given on one shows on all.
3. The same controls everywhere: say something, Stop, Start, restart the laptop, skip a job, look at the list.
4. A new ability is built once, on the server, never in one client.
5. Stop and restart work from the phone while the laptop's screen is locked. (Restart needs spec 103.)

Where today's clients still do work themselves, read in the code on 30 Dec:

| Client | What it does itself | Where it goes |
|---|---|---|
| Every chat | an answer runs only while the page waits, 30 seconds at most | the worker: the job is saved first, then done; the page only looks |
| Ask Sigmund (`sigmund.js`) | word lists decide "clear", "save", "roast my EPK", "post a gig", "fix my EPK"; a fix starts from there | the server decides what is meant; the page keeps only the buttons it is given |
| The phone page's chat (`sigmund-server-chat.js`) | its own word list for "clear" | the same |
| Flyer for a saved date (`sigmund-server-flyer.js`) | drawn on the open page and sent up as a picture | the laptop, with its own tools |
| The laptop's window (`sigmund-server-desk.js`) | its own list of words that count as an order | the same door as the phone's chat |
| Story videos (`sigmund-story.js`) | drawn inside the app's window on the laptop | stays: the laptop is the worker; it has to go on with the window hidden, to be tried |
| The extension | works through an open danzstak.com tab; "Message one person" copies text | filling a page needs the browser and stays; the talking and sending move to the server |

What a client must keep: picking a file, a picture made smaller before it is sent, opening a page, and the band's own tap.

## What asks and what doesn't

- **Never asks:** finding, writing, sorting, making, checking, fixing a draft. He does it and it stands in the list.
- **What goes out:** his rule today is "Ask me first". Offered as a switch, and only the owner sets it, in the build chat: **the order is the Yes**. "Post the flyer tomorrow at 10" is then itself the Yes; he does it, says what he did, and gives Undo where there is one. Something he thought of himself still asks.
- **Stays either way:** whoever asked to stop gets nothing, the daily limits, nothing inside Facebook's own pages, money only with a Yes to that price.
- What he can't know is asked once, together, at the end.

**Decided since:** "my order is the yes" (owner, 29 Dec, passed on by the teacher). It holds for telling people the band knows. Posts to Facebook and DanzStak keep their own Yes until the owner says otherwise.

## The core jobs: emails, content, posts

The owner's words, 30 Dec 2026, passed on by the teacher: "Giving orders to Sigmund to do like sending emails and my making content and posts. The users will probably pick the clubs and not leave that up to ia. But you never know". So these three come first.

- **The band picks the clubs.** He shows a short list with taps: town, what they book, size if known, whether they were written to before. What isn't known isn't filled in.
- **Picked plus "write these" is the Yes for exactly those.** Each gets its own email, never the same text.
- **"You pick, 5 is enough" exists too.** He picks, says why in half a line each, shows them once, and sends on "go".
- **"Not that one, we played there and it sucked"** is kept for good; he doesn't offer it again unasked.
- **What it costs is said before it is spent.** The two house accounts pay nothing.

## Who is "this guy"

1. DanzStak friends and the names in their SYNC chats, never the words. 2. People from their shows, bookings and booking replies. 3. People they told him about. 4. The phone's contacts: only Chrome and Opera on Android have a picker, it opens on a tap each time, and nothing can read the whole list.

One exact hit: he takes it and says who. Two: one tap. A near hit is asked. None: "I don't have a Dave Miller. Number, email or @name?", and he keeps it. Only the asking account's own people. Facebook gives an app only those friends who use the same app, and we found no list of Instagram followers for apps, so neither is a source.

## "I'm running late": a real text

| Way | What happens | Cost | What stands against it |
|---|---|---|---|
| The phone's own text app, filled in | he writes it, one tap opens it with number and words, they press Send | nothing | not by itself; comes from their own number, so the answer goes there, not to him |
| A number of ours (AWS or Twilio) | he sends it, answers come back to the chat | about 1 cent a text, number $1 to $2 a month, registration $0 to about $50, up to 6 weeks | the carriers count it as business texting: the person who **gets** it must have agreed first. A promoter who never did can't be texted. Usually each band registers itself. A lawyer looks first |
| An Android app with the right to text | sends from their own number | nothing a text | we have no such app; Google allows it only for the phone's default assistant or text app |

So: SYNC when Dave is on DanzStak, else the filled-in text. Later perhaps our number, for people who said yes to it (a line on the show page: "Text me about this show"). Checked on 30 Dec 2026 on the pages of AWS, CTIA, Google Play and Meta; whether the filled-in words show on every phone has to be tried.

## What it costs

A guess, not measured: one step is about 1.5 cents with today's model, a job takes 4 to 10 steps, so **6 to 15 cents a job**, a day of 20 jobs $1 to $3. The stronger model is twice that; it stays off. Proposed cap: $3 a day for one band, inside the $15 a day everybody shares. At the cap he says so and goes on the next day.

## Pieces, each one to try on the phone

1. **Several jobs in one message, and one list.** Only jobs he can already do (find clubs, write, make content), they run without the phone, the same list on every client, one push at the end. "Where are we", "skip the ...", Stop. Owner's accounts only.
2. **People**: SYNC and booking replies are really sent since 30 Dec (first real one 2:36 a.m. San Francisco time); now as a tool of the worker.
3. **"Tell him I'm late"**: the filled-in text, and the answer from SYNC in the same chat.
4. Booking emails to the clubs the band picked from the list.
5. Later: a number of our own.

## Needs the owner

The words of the list; the cap; go-live for each piece.
