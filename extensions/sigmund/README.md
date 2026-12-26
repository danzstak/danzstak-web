# Sigmund, the browser extension

Fills in club, festival and press forms in the member's own browser, from their own DanzStak EPK and Signal stories. Spec: `docs/tasks/67-sigmund-browser.md` (steps 1 and 2 and Apply with Sigmund built). It also keeps a DanzStak track list beside a royalty society's page (`docs/tasks/65-setlist-royalties.md`). Not listed in any store yet; the listing, the data table and the build are in `store/LISTING.md`.

- **Agreement first:** `welcome.html` opens after install and says what he handles; until the member agrees, `handoff.js` and `background.js` take nothing (`agreed.js`, `consent.js`). Change what he handles and the text needs a new `VERSION`, so everyone is asked again.
- **Forms:** on DanzStak (My EPK, or your stories in The Signal) the member taps "Send to the Sigmund extension". On any page with a form they open Sigmund and tap Fill. `match.js` knows the labels, `form.js` types into empty boxes the member can see, `facts.js` holds only the member's own words. No AI, no server call, nothing guessed, nothing cut short. Undo puts the form back.
- **Longer forms:** he picks a choice only when it says what the EPK says, puts in a photo only when the member taps it, and turns the form's page only when the member taps Next page. The one click in the code is `press()` in `form.js`.
- **Never:** Submit or anything like it, a terms box, a password, a code, money, a signature, ID, tax or bank details; a hidden box; over something already typed.
- **Sites:** `sites.js` lists where he never fills, with the date the terms were read. There the member gets copy buttons.
- **Permissions:** `storage`, `activeTab` and `scripting`: the open tab only, only when the member opens Sigmund on it. The act, the release and the ticked photos live in the browser's session memory and go when the browser closes.
- **Facebook Page:** on facebook.com the popup holds the form of `facebook-page.html`: the aim, the wish, up to 3 pictures of what the member sees (`captureVisibleTab`, on a tap, never in Messages) and the words they marked. The page takes it once and fills itself in; only the member's tap there sends it on. Facebook's page is never read (`docs/tasks/72-facebook-page.md`).
- **Track lists:** the popup shows the list, and a tap copies a title, artist or writer. Filling a society's form stays off (`adapters.js`, `fill.js`): BMI's terms (read 22 Dec 2026) bar "robots, scrapers, framing mechanisms or similar devices", until BMI agrees in writing; the owner is asking bmilive@bmi.com. BumaStemra's portal terms weren't read yet.

Try it: Chrome or Edge on a computer, Extensions, Developer mode, Load unpacked, this folder. Chrome on Android has no extensions.
