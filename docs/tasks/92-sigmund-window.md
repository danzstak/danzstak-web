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
