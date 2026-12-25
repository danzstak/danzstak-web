# 67. SIGMUND-BROWSER: Sigmund in the member's own browser

**Status: step 1 built 24 Dec 2026 (owner: "Build step 1"). Steps 2 to 4: not built.**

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

Social networks, mail and ticket shops start on the off list until their terms are read.

## Steps

1. **Any form, one page.** Fill and undo, the stops above, the off list. Checked on saved copies of real club, festival and PR forms.
2. **Longer forms.** Next page, choices, photos, "You fill this in" at the end.
3. **All-around.** From DanzStak: tap an open call or a finished release, and Sigmund opens the page and starts there.
4. **The store.** Ready to submit since 25 Dec 2026 (`extensions/sigmund/store/LISTING.md`): the member's agreement first, the Privacy Policy section, icons, screenshots, the zip. The owner submits. Chrome first, then Edge and Firefox. The owner opens the developer account, turns on 2-step verification, and pays the one-time fee.

Phones: Chrome on Android and iPhone has no extensions. There the member gets the same answers as copy buttons on DanzStak.

## Still the owner's to decide

1. Free for members, or part of something paid. Open calls are "free for member to pitch" (24 Dec).
2. When it goes in the build order.

## Not known yet

- Whether each real festival form can be read; some are built inside another site's frame.
- How the extension proves who the member is without holding a sign-in. To be settled in step 1, with a security check, and with no new API route.
