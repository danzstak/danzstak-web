# 83 · Ask Sigmund opens his browser extension

**Owner, 27 Dec 2026:** "can sigmund open the ext if its installed", then "Build the button". How it works is Claude's design.

## Built (extension 2.3.0)

- Typed to Ask Sigmund: "open the ext", "open your browser helper". He shows one button, **Open my browser helper**, and a tap opens the extension's side panel beside the page.
- "Schedule my posts on Facebook" shows the same button, and so does "fill in this form" with the form's link. For a form, the page opens in the same tab after the member taps Start and allows the site in Chrome. He still never presses Submit, and sites on his off list stay off.
- Without the extension he says it has to be installed. On a phone or another browser he says it works in Chrome on a computer. Planning posts and form links then stay ordinary questions.

## He finds the form himself

**Owner, 26 Dec 2026, through his teacher:** "sigmund should open a website and fill out any form for the users approval". Asked to apply, register or sign up somewhere, he looks for the organisation's own page. The server hands over that page only when he cited it (`form` in the answer), and where the extension is, Ask Sigmund shows the same button with the site's name. The rest is as for a pasted link: Start, he fills it in, the member checks and presses Submit. Needs the Auth API deploy.

## Trademarks (owner, 26 Dec 2026, through his teacher)

"sigmund should know how to file trademarks"; "sigmund should open ext and fill out the forms". The lessons are in `sigmund-trademarks.mjs`. He writes the member's trademark sheet in the chat, and the button opens the trademark office's site.

**He doesn't fill anything in there yet.** Read 27 Dec 2026: the account agreement, the terms and the user roles page have nothing against software. The account is for the member's sole use, the signature is theirs alone, and non-attorney filing companies may not prepare and file for others. The owner sees him as a self-help form tool ("its the same as legalzoom", 26 Dec, through the teacher, who told them the risk; no lawyer has looked). `uspto.gov` stays on his off list until filling is built and the owner says yes. The form is behind an identity-checked sign-in, so its boxes can't be seen or tested from here either.

**The plan for filling** ("sigmund should filll out the forms correctly and then leave the user at pay uspto or quit the task", owner, 26 Dec): the member confirms each answer and signs in; he fills a page at a time from those answers and never guesses; the member reads and signs the declaration; he stops at the pay page. Quit is always there and submits nothing. Not built.

**Not a lawyer** ("he is not a lawyer", owner, 26 Dec): he says so once, shows what each class covers, and the member picks. No predictions, no ruling on two names, no office actions.

**Searching the name.** "if a user asks can they trade mark thier band name sigmund should open uspto and search the name" (owner, 26 Dec). The USPTO's search page takes no name in its address (tried 27 Dec), so a button under his answer copies the name and opens the page, on phones too. Only a name the member wrote. He helps read what they paste and never says a name is free.

| Lang | Button | Owner's OK |
|---|---|---|
| en | Copy the name and open the USPTO search | ok, 27 Dec 2026 |
| it | Copia il nome e apri la ricerca USPTO | ok, 27 Dec 2026 |
| fr | Copier le nom et ouvrir la recherche USPTO | ok, 27 Dec 2026 |
| es | Copiar el nombre y abrir la búsqueda de la USPTO | ok, 27 Dec 2026 |

**Not built:** him typing the name in or reading the results on the screen; the trademark sheet beside the site, in the extension's panel.

**Never by itself.** Chrome opens the panel only for a real tap, and refuses once anything has been waited for (tried in Chromium 159). So `background.js` opens it first, and the panel asks for the agreement, the EPK and the site.

A small new script, `opener.js`, runs on all of DanzStak's own pages. It says the extension is there and passes on that one tap; it reads nothing. No new permission.

## Before members have it

- Words OK'd by the owner, 26 Dec San Francisco time ("Words are OK").
- The owner uploads 2.3.0 to the Chrome Web Store with the listing in `extensions/sigmund/store/LISTING.md`. There is no store link yet, so he can't give one; add it to his words once there is.
- Part of the Artist Manager account from the day that goes on sale (spec 73).

Checks: `test-sigmund-helper.cjs`, `browser-checks/sigmund-opens-helper.cjs` (the store zip, run locally like `sigmund-extension.cjs`).
