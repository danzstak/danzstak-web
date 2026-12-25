# Chrome Web Store listing: Sigmund by DanzStak

Written 25 Dec 2026 for version 1.2.0. Nothing here has been uploaded or submitted. The owner does that in the developer dashboard.
Google's pages read the same day: [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies), [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [images](https://developer.chrome.com/docs/webstore/images), [listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy). The dashboard itself is behind the owner's sign-in, so its exact wording wasn't seen.

## Store listing tab

- **Name:** Sigmund by DanzStak
- **Short description** (comes from the manifest, 132 characters at most): Fills in club, festival and press forms from your own DanzStak EPK and releases. You check it all and press Submit.
- **Category:** Workflow & Planning
- **Language:** English. The extension's own screens also read in Italian, French and Spanish.
- **Publisher:** DanzStak
- **Website:** https://danzstak.com
- **Support:** support@danzstak.com
- **Privacy policy:** https://danzstak.com/privacy.html

**Full description** (paste as it is):

> Sigmund fills in forms for your band, DJ act or project with the details you already keep on DanzStak.
>
> You know the forms: festival applications, club bookings, press release sites. Every one asks for the same name, bio, links and contact again.
>
> How it works
> 1. On DanzStak, open your press kit (EPK) or one of your news stories and tap "Send to the Sigmund extension".
> 2. Open the page with the form. On DanzStak's open calls, "Apply with Sigmund" does both: it shows the closing date and any fee, then the link to the organiser's form.
> 3. Tap Sigmund, then Fill.
>
> He fills the boxes he knows and lists each answer beside the page. The ones he doesn't know are marked for you. You check everything and press Submit yourself. One tap undoes what he filled in. He says so when a page or photo can't be undone.
>
> Long forms: tap Next page and he goes on with you. He picks a choice only when it says what your EPK says, like your genre. Bring up to 3 photos from your EPK and tap the one to add.
>
> What he never does
> - Press Submit, or agree to terms for you
> - Guess an answer or shorten your words
> - Write over something you typed
> - Fill in passwords, payment details, signatures, ID or tax numbers
>
> Some sites don't allow filling, or don't say clearly that they do. There you get copy buttons instead. The same goes for your set lists: copy each title, artist and writer into your royalty society's form.
>
> Your details
> Sigmund asks for your agreement before he handles anything. Your details stay in your browser until you close it or tap Forget. The extension sends nothing to DanzStak, to AI or to anyone else. What he fills in goes only into the page you chose, and that site can read it as soon as it is typed.
>
> You need a DanzStak account with a saved EPK, a story in The Signal or a track list. Works in Chrome on a computer.

## Privacy practices tab

**Single purpose:** Sigmund helps a music act put its own details, saved on DanzStak, into a form on the page it has open. The user hands over the details with a tap, opens a form, and taps to fill it or to copy one answer at a time. The user checks the answers and submits the form.

**Permission justifications**

| Permission | Paste this | Used at |
| --- | --- | --- |
| `storage` | Keeps the EPK, story or track list the user handed over in session storage, so it is there when they open a form. It is cleared when the browser closes. Up to 3 photos the user ticked are kept the same way. The only thing in local storage is a number that records that the user agreed to the data disclosure. | `background.js:15`, `agreed.js:7-10`, `popup-form.js:12`, `popup.js:12` |
| `activeTab` | When the user opens the extension on a page, it checks that page's address against a list of sites where it must not fill, and reaches that one page to fill its form or, on a tap, press its Next button. It has no access to other tabs. | `popup-form.js:16`, `popup-form.js:23` |
| `scripting` | When the user taps Fill, runs the extension's own packaged files (match.js and form.js) in the open page to find the form's labels and type into its empty boxes, pick a choice that matches the user's EPK, add a photo the user taps, go to the form's next page when the user taps Next page, and undo what was filled in. | `popup-form.js:23-31` |
| Host access: `https://danzstak.com/` (setlists.html, epk.html, booking.html, signal.html, signal) | A small script on DanzStak's own EPK, news, open calls and track list pages receives the one item the user taps to send to the extension. It runs on no other site. | `manifest.json` (content_scripts), `handoff.js` |

**Remote code:** No, I am not using remote code. Every script is in the package.

**What user data do you collect?** Google counts data that is only handled on the user's own computer, so answer with what the extension handles:

| Type | Answer | Why |
| --- | --- | --- |
| Personally identifiable information | **Yes** | Act name, line-up names, booking name, email and phone, and photos the user ticks |
| Website content | **Yes** | The form's labels, hints, choices and button words, whether its boxes are filled in, and the text the user hands over from DanzStak |
| Health, financial and payment, authentication, personal communications | No | Never read. Boxes that ask for them are left to the user |
| Location | No | A hometown the user wrote in their EPK, never where the device is |
| Web history | No | Only the address of the open page, checked when the user opens the extension and not kept. **If the dashboard's own wording counts that, tick it.** |
| User activity | No | No clicks, typing or scrolling are followed |

**Certify all three:** no sale or transfer to third parties outside the approved uses; no use unrelated to the single purpose; no use for creditworthiness or lending. The code bears out all three.

## For the reviewer (test instructions)

> The extension needs data from a DanzStak account. After installing, a page explains what is handled and asks for agreement. Then sign in at danzstak.com, open My EPK, save an EPK with an act name, and tap "Send to the Sigmund extension". Open any https page with a form and click the extension.

The owner adds a test account's sign-in in the dashboard, never in this file.

## Images

| Image | Google asks for | State |
| --- | --- | --- |
| Store icon | 128x128 PNG in the zip, about 96px of art with clear space around it; required | Ready: `../icons/128.png`, clear on white and dark |
| Toolbar icons | 16, 32, 48 | Ready: `../icons/` |
| Screenshots | 1 to 5, 1280x800 or 640x400; at least one required | 3 ready, 1280x800: `1-festival-form.png`, `2-press-release.png`, `3-asks-first.png`. The real extension in Chromium, with a made-up act and made-up sites |
| Small promo tile | 440x280, optional. Google shows extensions without one after those that have one | **Missing** |
| Marquee | 1400x560, optional, needed only to be featured | **Missing** |
| Video | YouTube link, optional | **Missing** |

## What the code does with data

| What | Where from | Where to | Kept | Code |
| --- | --- | --- | --- | --- |
| EPK with up to 3 ticked photos, story or track list | DanzStak's own page, on a tap, only after the user agreed | The extension's session storage | Until the browser closes, Forget, or the agreement is taken back | `handoff.js:11`, `background.js:9-15`, trimmed to known fields in `facts.js:11-33` and `list.js:5-10` |
| Address of the open page | Chrome, when the user opens the popup | Compared with the list in `sites.js` | Not kept | `popup-form.js:16`, `sites.js:31` |
| Form labels, names, hints, choices and button words; whether boxes are filled in | The open page, on Fill or Next page | Matched in that page; labels are shown in the popup | In that page until it is left or reloaded | `form.js:32-51`, `form.js:96-163` |
| The answers | Session storage | The boxes of the form the user chose. That site can read them at once | By that site, under its own policy | `form.js:70-76`, `form.js:192-198` |
| One copied text | The popup | The device's clipboard | Until the next copy | `popup-form.js:72`, `popup.js:11` |
| The agreement | The user's tap | Local storage, as the number 3 | Until taken back or the extension is removed | `agreed.js:7-10` |

- **Servers the extension calls:** none. No fetch, no AI, no search provider, no analytics, no logs. The test reads every file for it, and the browser check watches the extension's own requests.
- **DanzStak's page, not the extension,** asks DanzStak for the member's saved EPK (`GET https://api.danzstak.com/epk`, `assets/sigmund-extension.js`), as the EPK page always does.
- **Policy check:** Manifest V3; no remote code; no eval; code is readable, not obfuscated; no keys or secrets in the package; consent inside the product before any data is handled.
- **Left out of the package:** `fill.js` (filling a society's form, switched off), `README.md`, this folder.

## Build

`node scripts/build-sigmund-extension.cjs` writes `dist/sigmund-extension-1.2.0.zip` and prints its fingerprint. The same files always give the same zip. `node browser-checks/sigmund-extension.cjs` builds it, unpacks it and tests that build.
