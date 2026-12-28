# 89. Sigmund Server, step 3: setting him up

Owner, 28 Dec 2026: "Yes to both" (start building the setup while he tests step 2). Before that, about the first evening with the app: "What's confusing is what next". His earlier words for the start: "whats your band name and then comeback and ask is this you"; "a user should set sigmund up with all the info and links and then sigmund can take it from".

**What it does:** the moment a laptop is linked, both ends show the first question. Nine screens, one question each, answered on the laptop or the phone; the other end follows. When it ends he has the band's facts, a private press kit is started, a plan for the month is made, and one short note goes to the band's own public email. **He still has no daily jobs** (steps 4 to 7), and the last screen says so.

## The nine screens
1. The band's name. 2. "Is this you?", one music page at a time; none right: paste a link. 3. He reads public pages, one part at a time. 4. The press kit: use one on DanzStak, or start one. 5. Social pages, yes or no to each. 6. What he found, with where each fact came from; the band corrects it. 7. Connect accounts on the platform's own page, on the phone, or skip. 8. "Ask me first" (already picked) or "Run it for me", which is shown but stays shut until step 7 of the plan. 9. The plan, the note, done.

## The parts
| Part | Where |
|---|---|
| The flow | `infrastructure/auth-api/sigmund-setup.mjs`: one row per band with the step and a turn number |
| The finders | `infrastructure/auth-api/sigmund-setup-find.mjs`: Deezer, Apple, Mixcloud, a web search, the band's own site |
| The link | `sigmund-machine.mjs`: `POST /machine { action: setup }` for the phone, `POST /machine/setup` for the laptop |
| The answer by email | `infrastructure/booking-inbound/note.mjs`, `sigmund-note-core.mjs` (the same file in both folders) |
| The screens | `assets/sigmund-server-setup.js`, for both ends; the app copies it when it is built (version 0.2.0) |

## The press kit comes first (28 Dec 2026, after the first real setup)

The teacher read Eroticon's setup: the band picked a press kit with a bio, a booking email, a video, three genres and 15 links, and screen 6 showed them as missing. Now the picked kit fills screen 6 first, marked "From your press kit"; what the web found is added. The band's words win over a store's, and what they type on the screen wins over both. A setup that ended before this is filled in within the hour, without asking again. The daily work and the profile makeover (step 4) read the kit itself first too, its list of releases included: the stores know only what was sent to them (Eroticon has vinyl from 1996; the store record starts in 2023).

A newest record older than 120 days isn't called news. The plan then says he asks what's coming up first.

## Rules in the software
- **Facts only from a page that says them.** A town, a name, a date or a venue that isn't on the page it points to is dropped, whatever the model says. Another act with the same name stays out.
- **An answer counts once.** Each carries the step and the turn; an answer to an older screen changes nothing and says so.
- **The note goes only to an address on the band's own site**, never to one somebody typed, once in 30 days. No such address: he says so on the last screen. Nobody else is written to.
- **"This isn't the band" by email** (or anything unclear) stops all work for the act at once; an owner lifts it in Admin. "Stop" stops him; the band can start him again. "Thanks" and automatic answers change nothing. Neither end shows who answered.
- **Stop is on every screen.** The answers so far are kept.
- **He never asks for a password.** Accounts are connected on Facebook's own page.
- **Limits a day:** 30 name searches, 12 readings, 5 notes.
- **"Work" is yes only after the last screen.**

## Not in it
Gmail for sending (hidden until Google's check has passed), YouTube, Threads and Bluesky (not connectable yet), changing the band's pages (step 4), the daily work (step 5).

## Tests
`test-sigmund-setup.cjs`, `browser-checks/sigmund-server-setup.cjs` (the real server module behind both screens), `cargo test`, and the nine screens in the real app on Windows: `apps/sigmund-server/test/on-windows.cjs`.

## Going live
1. The words: OK (owner, 28 Dec 2026, "yes"). Still needed: the three step 2 tests, and his yes to go live.
2. **First** the reply function (`scripts/configure-booking-replies.sh`; `deploy.yml` doesn't cover it). Before that an answer to the note would not be read, so the note must not go out.
3. Then the Auth API.
4. A new app for the laptop, 0.2.0. Then the teacher's test: a common band name, a band with no pages, and somebody who isn't in the band.

## Before any outside band gets it (step 8 at the latest)

A note that bounces must be seen. If the band never got it, "this isn't the band" can't protect them. He says so on screen and sends no pitches for that act until a person at DanzStak has looked. **No public address is the same as a bounce:** no note went out, so nobody outside could say "this isn't the band". No pitches for that act until a person at DanzStak has looked. DanzStak's own accounts are exempt. Today a bounce reaches only DanzStak's mail system, so the screen says the note was sent.
