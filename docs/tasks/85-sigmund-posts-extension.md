# 85 · Sigmund Posts by DanzStak: a second extension, for posts only

**Owner, 26 Dec 2026:** build a second Chrome extension from the Facebook Page posting tools left out of the store's Sigmund 2.4.0. One purpose: "Helps an artist write, check and schedule posts for their own connected Facebook Page and linked Instagram." Do not upload, submit or publish it.

## What it is

- **In:** plan and schedule, review and edit, one Yes, Coming up with Move and Delete, Clean up my Page with Take back.
- **Out:** forms, gigs, EPK, press, royalties, private messages, answering posts, whole jobs, and what only DanzStak's own Page has (logo on pictures, messages to people who comment). DanzStak's own Page stays with the full copy of Sigmund.
- **Folder:** `extensions/sigmund-posts/` (README there). **Page behind it:** `sigmund-posts.html` with `assets/sigmund-posts.js`, separate from `sigmund-works.html` so the two extensions never share a tab, a marker or a message. It has no Rampify tracker, because the privacy text says who gets what.
- **No server change.** It uses the routes that exist: `/sigmund/chat` with `facebook`, `/sigmund/upload`, `/sigmund`. Its sign-in returns to `/facebook-page.html`, which the server already allows, so no Auth API deploy is needed.

## What stands between it and the store

1. This page live (a merge publishes it).
2. Meta's App Review, then `"open": true` in the secret `danzstak/meta/app-key`: until then only DanzStak's owners can connect a Page.
3. A test account for Google's reviewer, with a test Page and Instagram.
4. A decision on pictures: the server gives them only to accounts with the paid Sigmund, which isn't on sale, so Instagram, which needs a picture, is closed to everyone else. The panel says so and offers neither.

## Not tried

A real Facebook Page or Instagram account, on purpose. Google's dashboard and review.

## Found on the way, not changed here

- The privacy text says what is needed to take changes back is kept "for up to 30 days". `facebook-connect.mjs` writes that date but nothing deletes or refuses it later: it stays until the next change, Take back or Disconnect. The new section says that.
- Sigmund's texts name a button "Forget everything". On the site it is "Forget my chats and notes".
