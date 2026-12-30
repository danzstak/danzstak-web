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

## What asks and what doesn't

- **Never asks:** finding, writing, sorting, making, checking, fixing a draft. He does it and it stands in the list.
- **What goes out:** his rule today is "Ask me first". Offered as a switch, and only the owner sets it, in the build chat: **the order is the Yes**. "Post the flyer tomorrow at 10" is then itself the Yes; he does it, says what he did, and gives Undo where there is one. Something he thought of himself still asks.
- **Stays either way:** whoever asked to stop gets nothing, the daily limits, nothing inside Facebook's own pages, money only with a Yes to that price.
- What he can't know is asked once, together, at the end.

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

1. **Several jobs in one message, and one list.** Only jobs he can already do, they run without the phone, one push at the end. "Where are we", "skip the ...", Stop. Owner's accounts only.
2. **People**, and plan 100's first step: SYNC and booking threads really sent.
3. **"Tell him I'm late"**: the filled-in text, and the answer from SYNC in the same chat.
4. Booking emails to several clubs from one list, each one shown.
5. Later: a number of our own.

## Needs the owner

The switch above; the words of the list; the cap; go-live for each piece.
