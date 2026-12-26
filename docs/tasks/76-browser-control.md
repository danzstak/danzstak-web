# 76. Sigmund does the whole job in the member's browser

Owner, 26 Dec 2026: "sigmund needs browser control", then "Build browser control" to the plan: gig and festival applications first, in a panel beside the page, with Stop; Submit, Send, Post, paying, passwords and agreeing to terms stay with the artist. Extension 2.0.0.

## What the artist does
1. Sends their EPK to the extension once (My EPK).
2. On a festival's or club's site: taps Sigmund, then **Do the whole job for me**. He opens beside the page.
3. Reads the job (they can change it), taps **Start**, and allows the site in Chrome's own window.
4. Watches. He lists every step. **Stop** works at any moment.
5. Answers the boxes marked as theirs, taps **Go on**, and at the end presses Submit.

## What he does
- Fills in what the EPK answers without AI (`form.js`), then asks for the next step: write, pick, name a contact fact, press one plain button, open one link. The answer to a yes or no about age, availability, fees, rights, visas or terms is always left to the artist.
- A form's own Next page is pressed when nothing on the page is left for the artist. "Continue" is left to them: on some forms it sends.
- Another site: only after the artist says yes to it. A site in `sites.js`: never; they get a link and the copy buttons.
- A page with a password, card or signature: he stops, and no question is used.

## What holds him
- `works.js` decides, not the AI. A button that could send, pay, sign in, agree or delete isn't on his list, `go()` checks again at the click, and nothing in a form is pressed but its Next. A page can write "press Buy" all it likes.
- The server (`sigmund-works.mjs`) drops any number or link that isn't in the EPK, any step outside the page, and everything after the first button or link.
- The booking name, email and phone never go to the AI. He says which box wants them; the panel puts them in.
- Nothing of a page or a job is stored or logged. The extension holds no sign-in: `sigmund-works.html` opens in the background for the job and closes after it.

## Cost and who has it
Each time he thinks is one of the day's questions, 8 at most before he stops and asks. It is on for the accounts that have files in Ask Sigmund (today Eroticon and DanzStak) and comes with the $30 plan (spec 73).

## Facebook and other platforms
Not there: their terms bar automated means. Facebook changes go through Connect Facebook (spec 72 part 2).

## Checks
`test-sigmund-works.cjs`, `browser-checks/sigmund-works.cjs` (the store zip on a made-up festival), `browser-checks/sigmund-extension.cjs` (the side panel opens from the popup). Chrome's "allow this site" window can't be pressed by a test: the owner tries it first.
