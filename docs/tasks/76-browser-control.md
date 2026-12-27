# 76. Sigmund does the whole job in the member's browser

Owner, 26 Dec 2026: "sigmund needs browser control", then "Build browser control" to the plan: gig and festival applications first, in a panel beside the page, with Stop; Submit, Send, Post, paying, passwords and agreeing to terms stay with the artist. Extension 2.0.0.

## 2.6.0: a real mouse and keyboard, reading, and DanzStak itself

Owner, 27 Dec 2026: "sigmund needs browser control to function better", "it does not control the browser its html forms", "sigmund needs browser and keyboard controls to take over the process", "sigmund needs to be able to read the page and know what its saying", "and socials as well", "sigmund ext should work really well on danzstak", "the side panel should open the pages that the user needs and start doing the work", "users should be able to drive a lot of the functions of danzstak from the sigmund chatbot". How it works is Claude's design. **Where the older parts below differ, this one holds.**

- **Mouse and keys** (`hands.js`, Chrome's `debugger` permission): he moves, clicks, types and scrolls, opens menus, picks from boxes that suggest, closes a cookie window by saying no. Chrome shows a bar; Cancel there stops him. There is no Enter key. `works.js` decides where: a press goes down only when the page itself says the mouse is over that very button, and a form it tries to send is held back.
- **Reading:** the whole page, its headings and any window over it. He tells what matters (deadline, fee, who may apply) and keeps it for the next page. A number or date the page doesn't give is dropped. A question about a page is answered without touching it.
- **On DanzStak:** he starts from any page, or none. `HOME` in `sites.js` lists the pages he may open; private messages, Mix, orders, money, sign-in and Admin are not on it. He looks things up on the web when the job needs it. Save, Post, Send and prices stay with the member. Their EPK comes from DanzStak by itself.
- **From the chat:** work on DanzStak or the web gets a button under his answer, **Do it for me**. It opens the panel with their words; on DanzStak he starts at once when that site is already allowed.
- **Social networks:** he reads the open page once, on a tap. He presses, scrolls and posts nothing there (their terms bar automated control), and never reads a private chat. Posting stays with Connect Facebook.
- 30 steps a job. The two house accounts use up no questions. When the member turns the form's page, he goes on without a tap.

**Before members have it:** the Auth API deploy, then the owner's try in Chrome. Words that need the owner's OK: the panel, the button in the chat, the agreement (version 15) and the privacy section.

**Next:** remembered answers, a list of sites in one job, research over many sites, and a fairer count for a whole job.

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
