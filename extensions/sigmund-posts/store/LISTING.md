# Chrome Web Store listing: Sigmund Posts by DanzStak

Written for version **1.0.0**, 26 Dec 2026. Nothing has been uploaded or submitted. The owner does that in the developer dashboard, which is behind their sign-in, so its exact wording wasn't seen. The easy way: open `words-to-paste.html` in Chrome and use its Copy buttons. The words are the same as here (`test-sigmund-posts-extension.cjs` checks it).

**The file to upload:** `dist/sigmund-posts-1.0.0.zip`, made by `node scripts/build-sigmund-posts-extension.cjs`.

## Before you submit: three things must be true

1. **danzstak.com/sigmund-posts.html is live** (this branch merged and published). Until then the extension says "DanzStak didn't open".
2. **Connect Facebook is open to members.** Today the server shows it to DanzStak's owner accounts only (`facebook-connect.mjs`, until `"open": true` is in the secret, after Meta's App Review). A new member, and Google's reviewer, would be told "Connecting a Facebook Page isn't on for your account yet". Google's rules don't allow broken features, so submitting before this is likely to be refused.
3. **There is a test account** with a test Page and Instagram connected and pictures open to it. Its sign-in is typed in the dashboard, never in this file or a chat.

If picture uploads open to everyone, or anything is put on sale, change "What you need, and the limits" first.

## Store listing tab

**Name**

> Sigmund Posts by DanzStak

**Short description** (from the package)

> Write, check and schedule posts for your own connected Facebook Page and linked Instagram. Nothing goes out until you say yes.

**Category:** Social Networking. **Language:** English. **Website:** https://danzstak.com. **Support:** support@danzstak.com. **Mature content:** No.

**Full description**

> Sigmund Posts helps you write, check and schedule posts for your own music act's Page, at the side of your Chrome window.
>
> HOW IT WORKS
> 1. Say what you want posted and when, such as "3 posts for the coming week, at 6 p.m., about our show".
> 2. Sigmund, DanzStak's AI, writes them with a day and time for each.
> 3. Read them. Change any word, day or time, or leave one out.
> 4. Say yes once. They are scheduled, 10 minutes to 30 days ahead.
>
> COMING UP
> See what is waiting to go up. Move a post to another time or delete it, one at a time. Deleting asks for a second tap.
>
> CLEAN UP MY PAGE
> Sigmund looks at your Page's own words and newest posts and lists what he would change, with what it says now beside it. Untick what you don't want. After your yes he makes the changes, and you can take back the last ones. A deleted post can't come back.
>
> WHAT IT NEVER DOES
> - Post, move or delete anything without your tap
> - Read or press anything on Facebook's or Instagram's own pages
> - Touch your personal profile, your messages, your comments or other people's posts
>
> WHAT YOU NEED, AND THE LIMITS
> - You need a DanzStak account with your own Facebook Page connected to it. Connecting a Page isn't open to every account yet. If yours isn't open, the extension says so and can't post.
> - It costs nothing today. Each time Sigmund writes or looks at your Page uses one of the 30 questions a day your account has with him. He writes up to 10 posts at a time.
> - Adding pictures (up to 3) is part of the paid Sigmund, which isn't on sale yet, so most accounts can't add them today.
> - Instagram needs a professional account linked to your Page, and a picture on every post. Without pictures, posts go to Facebook only.
>
> YOUR DETAILS
> It asks for your agreement before it handles anything, and you can take it back at any time. What you type, your pictures and your taps go to DanzStak. When you ask Sigmund to write or clean up, they go to DanzStak's AI service, Anthropic, with your Page's words and your press kit. After your yes, your posts go to Meta.
>
> Works in Chrome on a computer, in English, Italian, French and Spanish. DanzStak makes this extension. It isn't affiliated with or endorsed by Meta.

## Privacy practices tab

**Single purpose**

> Helps an artist write, check and schedule posts for their own connected Facebook Page and linked Instagram. The artist says what to post and when, reads and changes each post, and approves it before it is scheduled. Moving or deleting a scheduled post and tidying the same Page's own words and posts are part of that. Nothing is published, moved or deleted without the artist's tap.

**Permission reasons**

storage:

> Keeps one number on this computer: that the user agreed to the data disclosure, and which version of it. It is removed when the user takes the agreement back. Nothing else is stored.

sidePanel:

> The whole extension works in the side panel: the user writes and checks posts there and sees what is coming up, without leaving the page they are on. It opens when the user clicks the toolbar button. It has no access to the page beside it.

Host permission, because of the one content script:

> One content script on one page of our own site, https://danzstak.com/sigmund-posts.html. The extension opens that page in a background tab, where the user is signed in to DanzStak. The script passes the user's request from the side panel to that page and the answer back, so the extension never handles a password or sign-in. It runs on no other page and no other website.

**Remote code**

> No, I am not using remote code. Every script is in the package. DanzStak's answers are data (words, dates, names) and are shown as text.

**Privacy policy:** https://danzstak.com/privacy.html#sigmund-posts-extension

**What user data do you collect?**

| Type | Answer | Why |
| --- | --- | --- |
| Personally identifiable information | **Yes** | The names of the user's Page and Instagram account, and any name the user writes in a post |
| Health information | **No** | Never asked for |
| Financial and payment information | **No** | Never asked for |
| Authentication information | **No** | The user signs in on danzstak.com. The extension never sees the password or the session |
| Personal communications | **No** | Posts are public. It reads and sends no private messages, emails or comments |
| Location | **No** | The time zone set on the computer is used for post times, never where the device is |
| Web history | **No** | It doesn't read tabs, addresses or history |
| User activity | **No** | No clicks, scrolling or typing are followed. Only what the user sends with a button is used |
| Website content | **Yes** | The words and pictures of the user's posts, and their Page's own words shown for the clean-up |

**Certify all three.** The code bears them out:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

## Test instructions tab

> Use the DanzStak test account given with these instructions. It has a test Facebook Page and Instagram account connected, and pictures are open to it.
> 1. After installing, a page lists what the extension handles. Press "I agree".
> 2. Sign in at https://danzstak.com with the test account.
> 3. Click the Sigmund Posts icon in Chrome's toolbar. The side panel opens and shows "Connected:" with the test Page's name. A DanzStak tab opens in the background. That is intended: it carries the request, and it closes with the panel.
> 4. Press "Write the posts". Two or more posts appear, each with a day, a time and words you can change.
> 5. Give every post a time, then press "Yes, schedule". They appear under "Coming up".
> 6. Open one under "Coming up". Change the time and press "Save the new time", or press "Delete it" and then "Tap again to delete".
> 7. Press "Clean up my Page" to see the list of changes. Nothing changes until you press the green "Yes, make … changes" button.
> 8. Open "What Sigmund Posts handles" at the bottom to read the disclosure again. "Take back my yes" stops the extension and shows the agreement again.
> Please delete the test posts under "Coming up" when you finish.

## Images

`scripts/sigmund-posts-store-pictures.cjs` takes them from the exact zip, in Chrome's real side panel, with a made-up act and made-up answers.

| Image | Size | File |
| --- | --- | --- |
| Store icon | 128x128 | `../icons/128.png` (in the zip) |
| Screenshots | 1280x800 | `1-write.png`, `2-review.png`, `3-coming-up.png`, `4-asks-first.png` |
| Small promo tile | 440x280 | `small-tile.png` |
| Marquee and video, optional | | None |

The first three show pictures and Instagram, which most accounts don't have yet. The description says so.

## Every line of the description, against the code

| The listing says | Where it is true |
| --- | --- |
| Day and time for each, change any word, leave one out | `posts.js` `review()` |
| One yes | `posts.js` `schedule()`, called only by its button; the server takes each list once (`facebook-posts.mjs`) |
| 10 minutes to 30 days ahead | `posts.js` `SOONEST`, `LATEST`; the same in `sigmund-posts.mjs` |
| Move, delete with a second tap | `posts.js` `coming()` |
| Clean-up: before and after, untick, take back the last ones | `posts.js` `tidy()`, `takeBack()`; `facebook-connect.mjs` `look`, `apply`, `undo` |
| Never reads or presses Facebook's or Instagram's pages | `manifest.json`: one content script, on danzstak.com/sigmund-posts.html |
| No profile, messages, comments, other people's posts | `assets/sigmund-posts.js` `ACTIONS` |
| Connecting isn't open to every account | `facebook-connect.mjs` `keys()` |
| 30 questions a day, up to 10 posts | `sigmund.mjs` `SIGMUND_DAILY_ASKS`; `sigmund-posts.mjs` `POSTS_MOST` |
| Pictures: up to 3, part of the paid Sigmund | `sigmund-docs.mjs` `mayUse`; the panel hides them when they aren't open |
| Instagram: linked professional account, a picture on every post | `instagram-posts.mjs`; `docs/tasks/72-facebook-page.md` part 4 |
| Agreement first, taken back at any time | `agreed.js`, `consent.js`, `bridge.js` |
| AI service is Anthropic | `index.mjs` `aiProviders`: `AI_WRITE_PROVIDER` is `anthropic` unless it is set to something else on the server |

## Google's rules, read 26 Dec 2026, and the risks

Read: [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies), [July 2026 changes, enforced since 1 August](https://developer.chrome.com/blog/cws-policy-updates-2026), [single purpose FAQ](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines-faq), [spam FAQ](https://developer.chrome.com/docs/webstore/program-policies/spam-faq), [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [branding](https://developer.chrome.com/docs/webstore/branding), and [Meta's logos and trademarks](https://developers.facebook.com/docs/app-review/resources/logos).

| Risk | How big | Why, and what was done |
| --- | --- | --- |
| It doesn't work for a new member | **High** until Meta's review is done | See "Before you submit" |
| Two extensions from one developer that do the same thing | **Medium** | Google bars duplicates. Different work, screen, permissions, name and icon here. The overlap: the store's Sigmund 2.4.0 also puts words for a Facebook Page into a box the user tapped, and this one has Clean up my Page. If the reviewer objects, that part of Sigmund is the first to take out |
| Clean up my Page as a second purpose | Low to medium | It changes the same Page's words and posts and uses the same yes. It is the first to take out if the reviewer objects |
| Posting for the user | Low | Google wants the user to confirm content and recipient. Each post and its place are shown, then one yes |
| Name | Low | See below |

## Name

**Sigmund Posts by DanzStak** is allowed by the rules read: no Google or Meta mark in it, and it is DanzStak's own character and name. Meta says not to combine its brands with your own name, so "Facebook" and "Instagram" stay out of the name and icon and are used only to say what it works with. No store listing with this name was found in a web search.
"Sigmund" alone is used by others: Sigmund Software (health records) filed for it as a US software mark, and an AI assistant for researchers is called Sigmund. Keep "by DanzStak" in the name. This is a web search, not a legal clearance.

Two alternatives: **DanzStak Page Posts** (the safest: no "Sigmund") and **Sigmund Page Desk by DanzStak**. "Post Planner" was dropped because the store already has "Post Planner for Social Media".
