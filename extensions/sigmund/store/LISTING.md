# Chrome Web Store listing: Sigmund by DanzStak

Written for version **2.20.0**, 1 Jan 2027 (2.11.0 to 2.20.0 change nothing a store member sees: their new parts, the one chat beside the page, the royalty sheet fetched beside a society's page forms he hasn't seen before and waiting for a form, are only in DanzStak's full copy; 2.10.0 adds Same as last time: the last form answers on each site, kept on the member's computer only; the store copy doesn't change, the zip needs an upload; 2.9.0 needs no upload; 2.4.2 is public in the store since 27 Dec; 2.7.0 is public since 28 Dec; 2.8.0 is next and has not been uploaded; it knows both addresses of the Page tool, `facebook-page.html` and `social-pages.html`, so a 2.8.0 zip made before 28 Dec, 2:30 p.m. San Francisco time is out of date. The public text has the part "Ask him anything about the music business" twice: paste the whole description again with 2.8.0). The owner does that in the developer dashboard, which is behind their sign-in, so its exact wording wasn't seen.
Google's pages read 27 Dec: [images](https://developer.chrome.com/docs/webstore/images), [listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions), [register](https://developer.chrome.com/docs/webstore/register). Read 25 Dec: [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies), [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).

## Two copies from the same files

`node scripts/build-sigmund-extension.cjs --store` makes **`dist/sigmund-chrome-store-2.9.0.zip`, the one to upload**. Without `--store` it makes the full copy for DanzStak's own accounts.

The store's copy leaves out the whole job, the posts beside a Facebook Page, Answer a post and the button from Ask Sigmund, with the permissions only they use (`sidePanel`, any site, the script on all of DanzStak). A new member, and Google's reviewer, would be told "that isn't on sale yet", and Connect Facebook works only for Meta's testers. They come back in an update on the day the Artist Manager account goes on sale: the agreement has its own number here, so everyone is asked again then.

## Store listing tab

- **Name:** Sigmund by DanzStak
- **Short description** (from the manifest): Fills in club, festival and press forms from your DanzStak EPK, and saves gigs to your list. You check it all and press Submit.
- **Category:** Workflow & Planning
- **Language:** English
- **Website:** https://danzstak.com
- **Support:** support@danzstak.com

**Full description** (paste as it is):

> Sigmund fills in forms for your band, DJ act or project with the details you already keep on DanzStak.
>
> You know the forms: festival applications, club bookings, press release sites. Every one asks for the same name, bio, links and contact again.
>
> HOW IT WORKS
> 1. On DanzStak, open your press kit (EPK) or one of your news stories and tap "Send to the Sigmund extension".
> 2. Open the page with the form. On DanzStak's open calls, "Apply with Sigmund" does both: it shows the closing date and any fee, then the link to the organiser's form.
> 3. Tap Sigmund, then Fill.
>
> He fills the boxes he knows and lists each answer beside the page. The ones he doesn't know are marked for you. You check everything and press Submit yourself. One tap undoes what he filled in. He says so when a page or photo can't be undone.
>
> Long forms: tap Next page and he goes on with you. He picks a choice only when it says what your EPK says, like your genre. Bring up to 3 photos from your EPK and tap the one to add.
>
> SAVE A GIG
> On a club, festival or open call page, tap Read this gig. Sigmund picks out the name, place, dates, apply-by date, fee and link, in the page's own words. What the page doesn't say reads "Not stated". Check it on DanzStak and save it to your own list.
>
> START YOUR EPK FROM YOUR WEBSITE
> On your act's own page, tap Read this page. Sigmund picks out the bio, the links and the release titles. On DanzStak you see each beside what your EPK has now, and tick what to keep. Links only, never music files.
>
> KEEP YOUR PRESS
> On an article about your act, tap Read this article. Sigmund picks out the headline, the outlet, the date and the link, never the article itself. Check it on DanzStak and add it to your EPK.
>
> ROYALTIES AND TRACK LISTS
> Fill in your names, song titles and codes from the royalty sheet you keep on DanzStak. Copy a set list into your royalty society's form one title, artist or writer at a time. Shares, ID, tax and bank details stay with you.
>
> YOUR FACEBOOK PAGE AND YOUR MESSAGES
> Write new words for your own Facebook Page on DanzStak, tap the box they belong in, and Sigmund puts them there. You press Save. Write a message on DanzStak, open one person's chat, and he puts it in the message box. You press Send. One person at a time, 20 a day at most.
>
> ASK HIM ANYTHING ABOUT THE MUSIC BUSINESS
> Sigmund opens to a chat. Ask what a question on a form means, where to play next or what to do today. You are logged in to DanzStak, and his answers use your free questions there. "Open the full chat" opens it in a small window beside the page. Under a longer box, tap Write it with Sigmund: its question goes into the chat, you press Send, and copy what he writes.
>
> WHAT HE NEVER DOES
> - Press Submit, Save, Post or Send, or agree to terms for you
> - Guess an answer or shorten your words
> - Write over something you typed in a form
> - Fill in passwords, payment details, signatures, ID or tax numbers
>
> Some sites don't allow filling, or don't say clearly that they do. There you get copy buttons instead.
>
> YOUR DETAILS
> Sigmund asks for your agreement before he handles anything. Your details stay in your browser until you close it or tap Forget. What he read from a page goes to your own DanzStak page when you open it, and is saved only after you check it. What you type to him in the chat, and the question of a box you ask him to write, go to his chat on DanzStak and its AI service. The extension sends nothing else. What he fills in goes only into the page you chose, and that site can read it as soon as it is typed.
>
> You need a DanzStak account. Works in Chrome on a computer, in English, Italian, French and Spanish.

## Privacy practices tab

**Single purpose** (Google: "narrow and easy to understand"). If the reviewer objects, the first to take out are the track list, then the messages.

> Sigmund carries a music artist's own details between their DanzStak account and the page they have open. He puts them into that page's form or text box (club, festival, press and royalty forms, their own Facebook Page, a message they wrote). The other way, he picks out a gig, the act's own bio and links, or an article about the act, for the artist to check and save on DanzStak. The user starts each step with a tap, checks the result, and submits, sends or saves it.

**Permission justifications**

| Permission | Paste this |
| --- | --- |
| storage | Keeps what the user handed over on DanzStak (their EPK with up to 3 photos they ticked, a news story, royalty sheet, track list, a message they wrote or words for their Facebook Page) in session storage, so it is there when they open a form. The chat with Sigmund is kept there too, until the browser closes or the user taps Forget this chat. What the user read from a page (a gig, their act's page, an article) and their Facebook Page notes wait there the same way. It is cleared when the browser closes. Local storage holds only a number that records that the user agreed to the data disclosure, and a count of the messages prepared that day. |
| activeTab | When the user opens the extension on a page, it checks that page's address against a list of sites where it must not fill, and reaches that one page to do what the user taps: fill the form, press its Next button, put words in the box they tapped, or read the gig, article or act details on it. On Facebook, a tap on "Take a picture of this Page" captures what the user sees in that tab, for their own Facebook Page tool on DanzStak. It has no access to other tabs. |
| scripting | Runs the extension's own packaged files in the open page, only after a tap: match.js and form.js for Fill, Next page, a photo and Undo; gig.js for Read this gig; mypage.js for Read this page; press.js for Read this article; chat.js to put the user's message in the open chat's box; pagebox.js to put their words in the Facebook box they tapped and take them back. "Use the words I marked" reads the text the user selected. It never presses Submit, Send, Save or Post. |
| Host permission (danzstak.com) | A small script on ten addresses of DanzStak's own site (EPK, news, open calls, royalties, track lists, social messages and Facebook Page tool) receives the one item the user taps to send to the extension. It also passes back what the user read from a page, for them to check and save there, and carries the question the user types to Sigmund and his answer. It runs on no other site. |

**Remote code:** No. Every script is in the package.

**Privacy policy:** https://danzstak.com/privacy.html#sigmund-extension (also covers the full copy's jobs and posts)

**What user data do you collect?** Google counts data that is only handled on the user's own computer:

| Type | Answer | Why |
| --- | --- | --- |
| Personally identifiable information | **Yes** | Act and line-up names, booking name, email and phone, photos the user ticks, and from the royalty sheet the legal name, society (IPI) numbers and co-writers' names |
| Personal communications | **Yes** | What the user types to Sigmund in his chat, and the message the user wrote on DanzStak, put in the chat they opened. The chat itself is never read |
| Website content | **Yes** | A form's labels, hints and choices; the page's words when the user taps Read this gig, page or article; a picture of their Facebook Page on a tap; the text they hand over |
| Health information | **No** | Never read |
| Financial and payment information | **No** | Those boxes are left to the user |
| Authentication information | **No** | Passwords and codes are left to the user |
| Location | **No** | A hometown the user typed in their EPK, never where the device is |
| Web history | **No** | Only the address of the open page, checked and not kept. If the dashboard's own wording counts that, tick it |
| User activity | **No** | No clicks, typing or scrolling are followed |

**Certify all three:** no sale or transfer outside the approved uses; no use unrelated to the single purpose; no use for creditworthiness or lending. The code bears out all three.

## Test instructions tab

The owner makes a test account and types its sign-in in the dashboard, never in this file or a chat.

> 1. After installing, a page explains what Sigmund handles. Press "I agree".
> 2. Sign in at https://danzstak.com with the test account above. Its press kit (EPK) is already filled in.
> 3. Open https://danzstak.com/epk.html and press "Send to the Sigmund extension".
> 4. Open any https page with a form, for example https://httpbin.org/forms/post, and click the Sigmund icon.
> 5. Press "Fill with" and the act's name. On that page he fills in the telephone and email, and marks the boxes he doesn't know. "Undo all" takes it back. Nothing is submitted.
> 6. On the same or any page, press "Read this gig" to see what he picks out of the page.
> 7. "What Sigmund handles" at the bottom shows the disclosure again, with "Take back my yes and forget everything".
> Some sites get copy buttons instead of Fill, because their terms don't allow it. That is intended.

## Images

`scripts/sigmund-store-pictures.cjs` takes the pictures from the exact store zip in Chromium, with a made-up act and made-up sites.

| Image | Size | File |
| --- | --- | --- |
| Store icon, the octopus S (owner, 26 Dec: "octopus") | 128x128 | `../icons/128.png` (in the zip; from `assets/sigmund-connector/icon-1024.png` on a white rounded tile) |
| Screenshots | 1280x800 | `1-festival-form.png`, `2-press-release.png`, `3-save-a-gig.png`, `4-asks-first.png` |
| Small promo tile, optional | 440x280 | `small-tile.png` |
| Marquee (1400x560) and video, optional | | None |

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
| The agreement | The user's tap | Local storage, as a number | Until taken back or the extension is removed | `agreed.js` |

- **The chat:** what the user types goes through a DanzStak tab of their own (`talk.js`, `background.js`, `desk.js`, `handoff.js`) to DanzStak's Sigmund, and the answer comes back the same way; both stay in session storage. The open page never goes along.
- **Servers the extension calls:** none. No fetch, no AI, no search provider, no analytics, no logs. The test reads every file for it, and the browser check watches the extension's own requests.
- **DanzStak's page, not the extension,** asks DanzStak for the member's saved EPK (`GET https://api.danzstak.com/epk`, `assets/sigmund-extension.js`), as the EPK page always does.
- **Policy check:** Manifest V3; no remote code; no eval; code is readable, not obfuscated; no keys or secrets in the package; consent inside the product before any data is handled.
- **Left out of the package:** the whole job and the posts beside a Facebook Page (see the top), `fill.js` (filling a society's form, switched off), `README.md`, this folder.

## Checks

`STORE=1 node browser-checks/sigmund-extension.cjs` builds the store zip, unpacks it and tests that very build; without `STORE` it tests the full copy. The same files always give the same zip.
