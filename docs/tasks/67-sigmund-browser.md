# 67. SIGMUND-BROWSER: Sigmund in the member's own browser

**Status: step 1 built 24 Dec 2026 (owner: "Build step 1"); step 2 (B1, longer forms) and B2 (Apply with Sigmund) built 25 Dec 2026. The rest, in the owner's order of 25 Dec: A2 (reports, spec 68), B3, then A3, B4, B5, B6, B7, A4.**

## Handover to Code (owner 25 Dec 2026: "hand it over to code")

- **PR #1454 holds B1 and B2**, B2 as its own commit on top (the owner asked for separate PRs; the session was stopped with one branch). It is not merged. Wait for every check on the last commit, then merge. No deploy.
- **Left, in the owner's order:** A2, B3, A3, B4, B5, B6, B7, A4. One PR each, with the link and what to try sent to the owner.
- **A2** builds on My Numbers part 1 (PR #1453, spec 68), open when this was written. All four sites' terms rule out reading the page, so the artist gives the file. Money columns are dropped on the device, Spotify numbers stay private, and the same report twice replaces. No sample report has been seen yet: ask the owner for one from each site.
- **A3:** YouTube's API policy (III.E.4) bars keeping statistics over 30 days without the channel owner's authorisation, and bars derived or added-up numbers. That probably rules out the "views jumped" notice; read the rest of the policy first, and tell the owner how to make the key.
- **B5 and B7** are built on DanzStak, never in the extension (owner: "Build them on DanzStak"). The other societies' terms are still unread for B7.
- **The store:** the zip is now 1.2.0. If 1.0.0 was already uploaded, replace it. The owner submits. "Add Sigmund to your browser" shows only once the store link is real.
- **Not tried:** live Google Forms, Edge, real phones.

## Built: Apply with Sigmund (B2)

- On The Stage → Open calls, each call has **Apply with Sigmund**, only in a browser with the extension. Music HQ's three calls don't: that would put the extension's script on Mix.
- A tap reads the list again and shows the closing date and any fee first. If the closing date has passed it says "This call has closed." If the call is off the list, it says it may have closed and links the organiser's page. In both cases nothing goes to the extension.
- Otherwise DanzStak's page hands over the member's saved EPK, as on My EPK, and shows a link to the organiser's own form. The member opens it, taps Sigmund there, checks and submits. If the list can't be read again, the card's own date and fee are shown.
- The act alone goes over, not the call. Photos ticked on My EPK stay if it is the same act.
- No new route. The extension's script now also runs on `booking.html`, so the agreement names the button and is asked again.

## Built: step 2, longer forms (B1)

- **Pages:** when the form has one clear Next button, Sigmund shows "Next page". The member taps it, he presses the form's Next and fills the new page. He never presses it when it is a submit button, when there are two, when its hidden name says send, pay or accept, when the page asks for a password, card, bank or signature, or when the page says that pressing it means agreeing. "Continue" is left to the member: on some forms it sends.
- **Choices:** lists, round buttons and tick boxes, only where a choice says what the EPK says: the act's genres, DJ, solo or band, and its country. Every yes or no, and any box on its own, is the member's.
- **Photos:** on My EPK the member taps Choose photos and ticks up to 3. On a form, a photo box shows them, and the member taps the one to put in. Nothing is put in by itself. Boxes for an ID, a contract or a receipt are left alone. A webp or large photo is made a JPEG of at most 2,400 pixels first. The photos live in the browser's session memory, like the EPK.
- **You fill this in:** the list runs across pages, drops what the member has answered since, and says which are on another page.
- **Undo** covers every page still in the form. A page the form threw away, a round button drawn by the site and a photo a site has already taken can't be undone: he lists them and says so.
- One click exists in the code, `press()` in `form.js`, for a choice or that Next button. `test-sigmund-browser.cjs` fails if there is another.
- **What he can't know:** a site could give a plain "Next" button a meaning nobody can see. That is why he only presses it when the member taps.
- **Still the member's:** a list the site draws itself (Google Forms' drop-down), a box that wants a pick from its own suggestions, Google Forms' file upload (it opens Google Drive), and a form inside another site's frame.
- **Not tried yet:** the finished step on live Google Forms and Jotform pages. The check uses pages drawn the way they draw them.

## Built: step 1

- `extensions/sigmund/`: `facts.js`, `match.js`, `form.js`, `sites.js`, `popup-form.js`; DanzStak's side is `assets/sigmund-extension.js` on My EPK and The Signal, shown only in a browser with the extension.
- No sign-in and no server call: DanzStak's own page hands over the saved EPK or one story when the member taps. No new route, no deploy.
- **No AI yet.** Labels are matched in the extension (English, Italian, French, Spanish). A label he doesn't know is the member's.
- Tried on real forms on 24 Dec 2026 (loaded, then cut off from the network before filling; nothing sent): club and festival forms on Google Forms and Jotform. They changed the build: a phone split over an area code, "First name" boxes, a mailing address or an event's city are left to the member; a form in pages keeps page one when Fill is tapped on page two.
- Only one PR site's kind of form was tried, and it was made up: PRLog, openPR and PR.com show theirs after sign-in.
- Google's and Jotform's terms were read on 25 Dec 2026. Google's bar automated access only where its robots.txt disallows it, so Google Forms may be filled. Jotform's say "You may not access the Jotform Platform through automated methods, such as using bots or computer code"; whether that covers a visitor's form isn't clear, so Jotform gets copy buttons until Jotform says it's fine.

## The owner's words (24 Dec 2026)

- "Gonna need Sigmund the browser ext to fill out forms"
- Asked which forms first, club and festival or press and radio: "And pr sites as well"
- "Yes a around browser control" (read as: all-around browser control)

Earlier: "i want sigmund to learn skills like filling out forms", "that can fill out forms to submit artists to fiestvals and gigs" (17 Dec); "more than press release all types of forms" (17 Dec).

Everything below is Claude's proposal unless it quotes him.

## What the member gets

On a computer, on any page they open, the member taps Sigmund and says what they want: "apply to this festival", "post my release here". He reads the form, fills in what DanzStak knows about the act, moves through the form's pages, and stops for the member at the end.

- What he knows comes from the member's own profile, EPK, dates and finished releases: act name, bio short and long, genre, hometown, links, members, press quotes, photos the member picks, the release text.
- What he doesn't know stays empty, marked "You fill this in". He never makes up an answer.
- He never writes over something the member typed.
- A list beside the page shows every field he filled, with one tap to undo it all.

## Where only the member acts

He stops and hands over, every time, on every site:

- Submit, Send, Publish, Post, Accept, Delete;
- passwords, sign-in, new accounts, "I'm not a robot" checks and codes;
- payments and card fields;
- signatures, contracts, terms boxes, ID, tax and bank numbers;
- audio uploads.

Chrome's own rules ask for part of this: "We don't allow extensions that send messages on behalf of the user without giving the user the ability to confirm the content and intended recipients." (developer.chrome.com, program policies, read 24 Dec 2026)

## How control works

- **Only when tapped, only this tab.** `activeTab` and `scripting`: Chrome gives the extension the open tab when the member taps it, and takes it back when they leave the page. No standing access to anyone else's sites. (The script on DanzStak's own three pages can make Chrome warn about danzstak.com at install.)
- **A short list of actions:** read the form's labels, fill, choose, tick, attach a photo, scroll, next page. The server sends those actions by field number, never code. The extension itself refuses anything on the list above, so a page with hidden instructions can't talk him past it.
- **What leaves the browser:** the form's labels and choices. Never what the member typed, the rest of the page, or their browsing.
- **Cost:** common labels ("Band name", "Website") are matched in the extension for free. The AI reads only the rest, inside Sigmund's daily limits (not in step 1).
- **One purpose for the store** ("narrow and easy to understand"): filling in forms for a music act. The track-list popup already in `extensions/sigmund/` stays, as one more kind of form.

## Sites that say no

The extension holds a list of sites where filling is off, with the date their terms were read. There it offers copy buttons instead. Read 24 Dec 2026, and to be read again before the build:

| Site | What its terms say | Sigmund |
| --- | --- | --- |
| EIN Presswire | "You will not access the Services or web sites through automated or non-human means, whether through a bot, script, or otherwise." | Copy buttons only |
| BMI | Bars "robots, scrapers, framing mechanisms or similar devices" | Copy buttons only, until BMI agrees in writing |
| PR.com | "You agree not to access the Service by any means other than through the interface that is provided by PR." No ban on scripts by name | Copy buttons only, until PR.com says it's fine |
| Jotform | "You may not access the Jotform Platform through automated methods, such as using bots or computer code" (read 25 Dec 2026), among the rules for account holders | Copy buttons only, until Jotform says it's fine |
| PRLog | No ban found; content must not be "spam" or "machine- or randomly-generated" | Fill, with the member's own checked release |
| openPR | No ban found; one free release a month | Fill |

Read 25 Dec 2026:

| Site | What its terms say | Sigmund |
| --- | --- | --- |
| Google (Forms) | Bars "using automated means to access content from any of our services in violation of the machine-readable instructions on our web pages". Nothing on a person's own browser filling a form | Fill |
| DistroKid | Bars "any high volume, automated, or electronic means to access the Services (including, without limitation, robots, spiders or scripts)" | Never touches the page |
| TuneCore | "you will not use any robot, spider, scraper, or other automated means to access the Distributor Sites for any purpose without our express prior written permission" | Never touches the page |
| CD Baby | Bars "a robot, spider or other device or process to monitor the activity on or copy pages from the Site" | Never touches the page |
| Spotify, Spotify for Artists too | Its User Guidelines bar "any automated means (including bots, scrapers, and spiders), to view, access or collect information" | Never touches the page |
| Typeform, Tally | The terms page couldn't be opened | Copy buttons only |
| Submittable, FilmFreeway | The site refused the reader | Copy buttons only |
| Microsoft Forms | The consumer agreement has no clause on it; the business terms weren't read | Copy buttons only |

So for A2 the artist downloads the report on all four music sites, Spotify for Artists included, and gives Sigmund the file.

Social networks, mail and ticket shops start on the off list until their terms are read.

## Steps

1. **Any form, one page.** Fill and undo, the stops above, the off list. Checked on saved copies of real club, festival and PR forms.
2. **Longer forms.** Next page, choices, photos, "You fill this in" at the end. Built 25 Dec 2026.
3. **All-around.** From DanzStak: tap an open call or a finished release, and Sigmund opens the page and starts there.
4. **The store.** Ready to submit since 25 Dec 2026 (`extensions/sigmund/store/LISTING.md`): the member's agreement first, the Privacy Policy section, icons, screenshots, the zip. The owner submits. Chrome first, then Edge and Firefox. The owner opens the developer account, turns on 2-step verification, and pays the one-time fee.

Phones: Chrome on Android and iPhone has no extensions. There the member gets the same answers as copy buttons on DanzStak.

## The store's single-purpose rule (read 25 Dec 2026; the page is dated 10 July 2024)

- The rule: "An extension must have a single purpose that is narrow and easy to understand. Don't create an extension that requires users to accept bundles of unrelated functionality."
- Its FAQ allows "a single purpose limited to a narrow focus area or subject matter (for example, "news headlines", "weather", "comparison shopping")", which "can offer various functions related to that focus area".
- Claude's reading: "Sigmund helps music artists with the pages they already use" names who it is for, not a narrow subject, so a reviewer could call it too wide. "Fills in and saves a music act's details between DanzStak and the page you have open" is narrower and covers B1, B2, B3, B4 and B6. **B5 (read before you sign) and B7 (royalty check) are the two that don't fit it.** **Owner 25 Dec 2026, asked whether to build those two on DanzStak instead: "Build them on DanzStak".** They keep their place in the order and are never part of the extension or its store listing. The rules for them don't change: B5 quotes the page's own words, shows that it isn't legal advice and never says "safe to sign"; B7 uses a list the artist downloads or pastes and changes nothing at the society. On DanzStak there is no open tab to read, so B5 works from what the artist pastes or adds as a file (Ask Sigmund already reads files, SIGMUND-DOCS) and B7 sits with My songs in Track lists (Claude's plan). A2 fits better as an upload on DanzStak, since the file comes from the artist anyway.
- The owner decides before B3.

## Still the owner's to decide

1. Free for members, or part of something paid. Open calls are "free for member to pitch" (24 Dec).
2. When it goes in the build order.

## Not known yet

- Whether each real festival form can be read; some are built inside another site's frame.
- How the extension proves who the member is without holding a sign-in. To be settled in step 1, with a security check, and with no new API route.
