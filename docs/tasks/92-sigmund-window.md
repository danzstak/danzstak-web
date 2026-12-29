# 92. Sigmund's window on the laptop

Owner, 28 Dec 2026: "the server is crap its to html and grade school coding", "You can do better", and, to the drawing: "Build this window".
Status: built 28 Dec 2026, waiting for the owner's OK of the words, the update and the new app (0.3.0). Not tried yet: a real Page, a real answer, the owner's own laptop.

## What it is
Left: his face, the band, this week's posts, More, Stop. Middle: the post he is making, big. Right: the talk, and one box: "Tell me, or drop a photo".
He says one next thing. The band drops a photo; it is straightened and lit right there (`photo-fix.js`) and shown. He asks the card's one question. The answer becomes the post, typed under the photo. "Yes, post it" puts that one post up; "Change it", or a word in the talk, changes it. No photo: "Words only".
Stopped, no signal, closed, or "this isn't the band": the plain page as before. Setting him up: the same nine screens.

## How it works
- `assets/sigmund-server-desk.js` and `.css`: the window, shared by the laptop and the phone page. It never calls the web itself: on the laptop it asks the app (`invoke("work")`), on the phone the page (`POST /machine { action: work, job }`).
- `Link::work` (Rust) keeps the key, passes a short list of fields on, and does nothing without a fresh yes to work. Looking is allowed while he is stopped.
- `POST /machine/work` (`sigmund-machine.mjs`): the laptop's key; on, set up, not held, not locked down. `sigmund-bench.mjs` passes on the week of posts (`post-week.mjs`), one photo, and a question. No other Facebook action can be reached from a laptop.
- The band is passed on inside the server with a symbol no request can carry. DanzStak's own account can't ask its office questions from a laptop.
- "Change it" in the talk is a new field, `change`, in the week's `write`.

## Not in it
Clips, Instagram, who took the photo, more than one photo in a post. The talk is not kept when the window closes.

## Checks
`test-sigmund-window.cjs`, `browser-checks/sigmund-window.cjs`, `cargo test -p sigmund-link`, and the real app on real Windows (`apps/sigmund-server/test/on-windows.cjs`).

## The chat has to think (owner, 28 Dec 2026: "This don't work", "It's straight up canned responses")
What happened: Shawn wanted one New Year's Eve flyer up. The page planned a week instead, about two tracks that aren't Eroticon's, and had no way to be told so in words. The lines are fixed strings and the steps are fixed too, so anything outside them goes nowhere.

**To build, before anything else on the window:** every line the band types goes to him with what is on the table (the Page, the post, the photo, the calendar, what was said), and he answers in his own words and says what to do next, from a short list the server checks: a new post from this photo and these words, change it, drop it, move it, plan a week, or nothing.
- "Post this" with a picture is one post, now or at the time they say. No week is planned for it. Words the band gives are used as they are.
- "That's not mine" drops it, and he remembers: that track, name or show never comes back for this band.
- Fixed strings stay only for what must never vary: the Yes button, Stop, a lost connection.
- One Yes still stands before anything goes out. What he reads (a page, a press kit) is never an order.
- Where a fact came from is kept, so he can say "that was in your press kit".

**No boxes for the band** (owner, 28 Dec 2026: "Should just be a chatbot not all these boxes to fill out"; "If it's boxes the ext needs to fill that shit out"):
- On DanzStak the band only talks. The week's form, the makeover's boxes and the setup's fields are filled by Sigmund from what they say, and stay there only for whoever wants to look or change by hand.
- On other sites, where a form is a form, the extension fills it from the band's press kit and the chat, and asks in the chat for the one thing it can't know.
- Unchanged: passwords, cards, ID, signatures, terms boxes and the last Send stay with the band, and Facebook is worked through Meta's own connection, never by clicking through its pages.

### One door (owner, 28 Dec 2026: "figure out your crazy routing")
**What was wrong.** What a band types went three ways. The posts page read it with fixed patterns and answered with fixed lines. The talk could answer but do nothing. The flyer had its own path, found by its own patterns. So the same words did different things on different pages.

**Now, on the server:** `do: "turn"` (`sigmund-turn.mjs`, run by `sigmund-bench.mjs`). He reads every message with what is on the table and picks one step: post, change, time, drop, week, ask or talk. The jobs that were already there do it. "yeah" typed under a post sends nothing: he says where to tap. Somebody who sounds done with everything is heard first and nothing on the table changes. A password in a line is taken out before the model sees it. "Post this to FB" and then the picture, or the picture first, comes to the same. `sigmund-turn-test.mjs` reads the teacher's lines twice each on the real model, by a direct call to the function only, and stops at $1.
- The band's own words go up letter for letter; a copy that differs is thrown away and he writes instead.
- A post only comes back to be looked at. `put`, after their Yes, is the one thing that sends.
- "That's not ours" is kept (`FACEBOOK#NOTOURS`), and every sentence of a press kit naming it is left out before posts, weeks and Page words are written.

**Still to build:** the chat screen sends every line to this door, on the phone and in the laptop's window, and the posts page opens the chat instead of its form; the talk's own press-kit reading leaves out what isn't theirs too; the "connect" step for a missing Page or Instagram in one tap.

**The message to pass** (owner, 28 Dec 2026, a flyer and one line: "Post this on Instagram for our nye27 gig secret location in Oakley", then "This is how a band will interact with the client server"). From that alone he must: take the picture as the post's, know it is New Year's Eve going into 2027, keep Oakley and the secret place as they stand, read the phone number off the flyer, put the gig on the calendar if it isn't there, show the post with one Yes, and put it on Instagram. If Instagram isn't joined he says so with the post ready and one button to join it, and the post waits.

## Files to the laptop

Owner, 28 Dec 2026: "Client opens to a chatbot", "With uploads open", "To send files to the server".

- The + in the chat takes several photos, videos, PDFs, documents and ZIPs. Each goes to the Sigmund folder on the laptop's desktop. One picture on its own is also the one they are talking about.
- The way: the phone puts the file in the member's private folder (a signed address, one hour), the laptop fetches it at its next call (within about ten seconds), says it has it whole, and DanzStak's copy is deleted. Not fetched: gone after 7 days. Laptop off: it waits.
- 2 GB a file, 20 waiting at most. Music files are refused, as DanzStak hosts none; the band puts those in the folder itself. Programs are refused by the server and again by the app.
- Stop, "this isn't the band" and a lockdown stop files too. The laptop never opens a file, never writes over one, and a name can't lead out of the folder.
- Needs the app 0.4.0. An older one is told so in the chat.
- Later: straight from phone to laptop with nothing in between (the screen link, spec 93), which also lifts the size and carries music; then he looks in the folder and picks (spec 95).
- Before it goes live: the privacy page says that a file waits at DanzStak for up to 7 days; the owner's OK of the words; a try on the HP.

## The window opens on a dashboard

Owner, 28 Dec 2026: "Server should should open to a dashboard or completed tasks and scheduled tasks", "Any other things that should be in the dashboard ?"
- Built (app 0.8.0): Needs you (a post that waits for a Yes or a photo, one tap opens it), Working on now (a video he is making), Scheduled (what waits on their Page), Next shows (from their calendar), Done (his own list). The talk stays on the right. A Page that doesn't answer is said there and hides nothing else.
- Next, with the security checks (spec 95 part 3d): This laptop: free space, tools that are missing, the last check.
