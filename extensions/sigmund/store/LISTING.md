# Chrome Web Store listing: Sigmund by DanzStak

Written 25 Dec 2026, updated 27 Dec for version 2.3.0 (a button in Ask Sigmund on DanzStak opens the side panel; 2.2.0 added the same posts on the member's own Instagram; 2.1.0 added posts for the member's own Facebook Page, written and scheduled in the side panel; 2.0.0 added a whole job in the side panel, for the paid version; 1.9.0 added the form for the member's Facebook Page, filled in from the popup; 1.8.0 added the member's Facebook Page, one box at a time; 1.7.0 added social messages, one person at a time, Send always the user's; 1.6.0 added the royalty sheet, for SoundExchange and The MLC forms; 1.5.0 added Save this gig, Fill my EPK from this page and Save an article about my act). Nothing here has been uploaded or submitted. The owner does that in the developer dashboard.
Google's pages read the same day: [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies), [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [images](https://developer.chrome.com/docs/webstore/images), [listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy). The dashboard itself is behind the owner's sign-in, so its exact wording wasn't seen.

## Store listing tab

- **Name:** Sigmund by DanzStak
- **Short description** (comes from the manifest, 132 characters at most): Fills in club, festival and press forms from your DanzStak EPK, and saves gigs to your list. You check it all and press Submit.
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
> Save a gig: on a club, festival or open call page, tap Read this gig. Sigmund picks out the name, place, dates, apply-by date, fee and link, in the page's own words. What the page doesn't say reads "Not stated". Check it on DanzStak and save it to your own list.
>
> Start your EPK from your website: on your act's own page, tap Read this page. Sigmund picks out the bio, the links and the release titles. On DanzStak you see each beside what your EPK has now, and tick what to keep. Links only, never music files.
>
> Keep your press: on an article about your act, tap Read this article. Sigmund picks out the headline, the outlet, the date and the link, never the article itself. Check it on DanzStak and add it to your EPK.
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
> Sigmund asks for your agreement before he handles anything. Your details stay in your browser until you close it or tap Forget. A gig or a page he read goes to your own DanzStak page when you open it, and is saved only after you check it. When you give him a whole job, the words of the pages he works on and your EPK, without your contact details, go to DanzStak's AI to choose the next step, and aren't kept. The extension sends nothing else. What he fills in goes only into the page you chose, and that site can read it as soon as it is typed.
>
> You need a DanzStak account with a saved EPK, a story in The Signal, a royalty sheet or a track list. Works in Chrome on a computer.

## Privacy practices tab

**Single purpose:** Sigmund helps music artists with their gig and press applications, on the page they have open. It puts the act's own details, saved on DanzStak, into the page's form, and on a tap picks out a gig's name, place, dates, closing date and fee for the act's own list. The user starts each step with a tap, checks the result, and submits or saves it.

Checked 25 Dec 2026 against Google's [single purpose rule](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines) and [its FAQ](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines-faq): the purpose must be "narrow and easy to understand", and a narrow subject may "offer various functions related to that focus area". The owner's sentence, "Sigmund helps music artists with the pages they already use", says where he helps but not with what, so the field names the work: gigs and press. By that rule:

- **Belongs:** filling forms, saving a gig, filling the EPK from the act's own page, saving an article about the act (press the act shows when it applies).
- **Leave out of the extension:** reading contracts (B5) and the royalty check (B7). The owner already put both on DanzStak.
- **Furthest from it today:** copying a track list for a royalty form. It stays, and is the first to take out if the reviewer objects.

**Permission justifications**

| Permission | Paste this | Used at |
| --- | --- | --- |
| `storage` | Keeps the EPK, story, royalty sheet or track list the user handed over in session storage, so it is there when they open a form. It is cleared when the browser closes. Up to 3 photos the user ticked and the last gig and the last act page the user read are kept the same way. Local storage holds only a number that records that the user agreed to the data disclosure, and a count of the messages prepared that day. | `background.js`, `agreed.js`, `popup-form.js`, `popup.js` |
| `activeTab` | When the user opens the extension on a page, it checks that page's address against a list of sites where it must not fill, and reaches that one page to fill its form or, on a tap, press its Next button or read the gig or the act's own details on it. On Facebook, a tap on Take a picture of this Page captures what the user sees in that tab, for the user's own Facebook Page tool on DanzStak. It has no access to other tabs. | `popup-form.js` |
| `scripting` | When the user taps Fill, runs the extension's own packaged files (match.js and form.js) in the open page to find the form's labels and type into its empty boxes, pick a choice that matches the user's EPK, add a photo the user taps, go to the form's next page when the user taps Next page, and undo what was filled in. When the user taps Read this gig, runs gig.js there to find the gig's details in the page's words. When the user taps Read this page, runs mypage.js there to find the act's bio, links and release titles. When the user taps Read this article, runs press.js there to find the headline, outlet, date and link. When the user taps Use the words I marked, reads the text the user selected. | `popup-form.js`, `popup-pagebox.js` |
| `sidePanel` | When the user taps Do the whole job for me, shows Sigmund beside the page: each step he takes, a Stop button, and the boxes left for the user. When the user taps Plan and schedule posts on Facebook, shows the posts for their own Page there, to read, change and say yes to. | `popup-form.js`, `panel.js`, `popup-pagebox.js`, `posts.js` |
| Optional host access: `https://*/*` | Festivals, clubs and press sites each have their own address, so the list can't be known in advance. No site is allowed at install. When the user starts a job, Chrome asks for that one site; another site is asked for only if the form is there. Used to look at the page and fill in its form until the job is done. | `panel.js`, `works.js` |
| Host access: `https://danzstak.com/` (setlists.html, epk.html, booking.html, royalties.html, social.html, facebook-page.html, sigmund-works.html, signal.html, signal) | A small script on DanzStak's own EPK, news, open calls, royalties and track list pages receives the one item the user taps to send to the extension. On the open calls page it also passes back the gig the user read, on the Facebook Page tool what the user filled in for it, and on the EPK page the act's page the user read, for the user to check and save. A second one, on all of DanzStak's own pages, only passes on the user's tap on "Open my browser helper" so the side panel opens; it reads nothing. Neither runs on any other site. | `manifest.json` (content_scripts), `handoff.js`, `opener.js` |

**Remote code:** No, I am not using remote code. Every script is in the package.

**What user data do you collect?** Google counts data that is only handled on the user's own computer, so answer with what the extension handles:

| Type | Answer | Why |
| --- | --- | --- |
| Personally identifiable information | **Yes** | Act name, line-up names, booking name, email and phone, photos the user ticks, and from the royalty sheet the legal name, society (IPI) numbers and co-writers' names |
| Website content | **Yes** | The form's labels, hints, choices and button words, whether its boxes are filled in, the page's text when the user taps Read this gig or Read this page, an article's headline, outlet, date and link when the user taps Read this article, and the text the user hands over from DanzStak |
| Health, financial and payment, authentication, personal communications | No | Never read. Boxes that ask for them are left to the user |
| Location | No | A hometown the user wrote in their EPK, never where the device is |
| Web history | No | Only the address of the open page, checked when the user opens the extension and not kept. **If the dashboard's own wording counts that, tick it.** |
| User activity | No | No clicks, typing or scrolling are followed |

**Certify all three:** no sale or transfer to third parties outside the approved uses; no use unrelated to the single purpose; no use for creditworthiness or lending. The code bears out all three.

## For the reviewer (test instructions)

> The extension needs data from a DanzStak account. After installing, a page explains what is handled and asks for agreement. Then sign in at danzstak.com, open My EPK, save an EPK with an act name, and tap "Send to the Sigmund extension". Open any https page with a form and click the extension.

The owner adds a test account's sign-in in the dashboard, never in this file.

## Images (redo with 1.8.0's popup before uploading it)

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
| EPK with up to 3 ticked photos, story, royalty sheet or track list | DanzStak's own page, on a tap, only after the user agreed | The extension's session storage | Until the browser closes, Forget, or the agreement is taken back | `handoff.js`, `background.js`, trimmed to known fields in `facts.js` and `list.js` |
| Address of the open page | Chrome, when the user opens the popup | Compared with the list in `sites.js` | Not kept | `popup-form.js`, `sites.js` |
| Form labels, names, hints, choices and button words; whether boxes are filled in | The open page, on Fill or Next page | Matched in that page; labels are shown in the popup | In that page until it is left or reloaded | `form.js` |
| The answers | Session storage | The boxes of the form the user chose. That site can read them at once | By that site, under its own policy | `form.js` |
| A gig's name, place, dates, closing date, fee and link | The page's own words, on Read this gig (`gig.js`) | The popup, then the user's own Open calls page on DanzStak, where the user saves it with their own sign-in | In session storage until saved, cancelled, forgotten or the browser closes. On DanzStak until the user deletes it | `popup-gig.js`, `background.js`, `handoff.js` |
| An article's headline, outlet, date and link | The open page, on Read this article (`press.js`); never the article's text | The popup, then the user's own EPK builder on DanzStak, where the user checks and adds it | In session storage until added, cancelled, forgotten or the browser closes | `popup-press.js`, `background.js`, `handoff.js` |
| The act's bio, links and release titles | The act's own page, on Read this page (`mypage.js`) | The popup, then the user's own EPK builder on DanzStak, where only what the user ticks goes in | In session storage until used, cancelled, forgotten or the browser closes | `popup-page.js`, `background.js`, `handoff.js` |
| One copied text | The popup | The device's clipboard | Until the next copy | `popup-form.js`, `popup.js` |
| The agreement | The user's tap | Local storage, as the number 5 | Until taken back or the extension is removed | `agreed.js` |

- **Servers the extension calls:** none. No fetch, no AI, no search provider, no analytics, no logs. The test reads every file for it, and the browser check watches the extension's own requests.
- **DanzStak's page, not the extension,** asks DanzStak for the member's saved EPK (`GET https://api.danzstak.com/epk`, `assets/sigmund-extension.js`), as the EPK page always does.
- **Policy check:** Manifest V3; no remote code; no eval; code is readable, not obfuscated; no keys or secrets in the package; consent inside the product before any data is handled.
- **Left out of the package:** `fill.js` (filling a society's form, switched off), `README.md`, this folder.

## Build

`node scripts/build-sigmund-extension.cjs` writes `dist/sigmund-extension-1.8.0.zip` and prints its fingerprint. The same files always give the same zip. `node browser-checks/sigmund-extension.cjs` builds it, unpacks it and tests that build.
