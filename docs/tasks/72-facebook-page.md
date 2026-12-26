# 72 · Your Facebook Page, by a publicist

**Owner, 26 Dec 2026:** "sigmund should be trained as a publistist and i direct the ext to my facebook page and sigmund makes the changes to make it like a publistsits would do"; "i should able tp type clean up my page and sigmud does the tasks on meta".

The rest is Claude's design.

## Part 1, built 26 Dec 2026

- **Typed:** "clean up my page" (en/it/fr/es) in Ask Sigmund opens `facebook-page.html`; no question used. "DanzStak page" and "my profile" stay the DanzStak profile. The extension on facebook.com has a button to the same page.
- **Looks:** the artist pastes the Page's words, adds up to 3 screenshots (only while the `docs` connector is on) and picks an EPK. `sigmund-page.mjs`, with four lessons of the publicist course: what people see first, what to keep, what to change. One question, given back on failure.
- **Writes:** the line under the name (100 characters at most: Meta's Page reference, read 26 Dec 2026), About, a post to pin, three posts. A sentence with a number or link the artist didn't give, or with a gap, is dropped.
- **Puts in (extension 1.8.0):** one part at a time, only in the box the artist tapped, with Take it back. Never a message, comment, search or sign-in box. Never Save or Post. The extension doesn't read the Page: Facebook's terms (1 Jan 2025) bar collecting data "using automated means (without our prior permission)".
- **Bring my fans to DanzStak** (owner, 26 Dec: "sigmund should be a poacher on fb and other meta"): one of the aims. He writes the words that invite the act's own followers, with the join link. Claude's limits: an invitation on the act's own Page only. Not built: collecting names from Pages, groups or followers, or messaging and commenting to strangers. Meta's terms bar collecting data by automated means and spam, and it would get the artist's account blocked.
- **Not tried:** real Facebook boxes.

## Part 2, planned: Connect Facebook (Sigmund does the tasks)

This is Meta's own permission: its Pages API. The artist presses **Allow** once on Facebook's page and picks the Page. Then "clean up my page" gives one list of changes, each before and after, and **one Yes** does them all.

What Meta's pages say (read 26 Dec 2026; rows marked * came from a summary of a long page and must be read again before building):

| Task | Allowed |
|---|---|
| Read the Page's details and its own posts | Yes, with permission |
| Change the short description and About | Yes * |
| Change the cover photo | Yes * |
| Publish a post | Yes |
| Delete old posts | Yes, no limit stated |
| Reword an old post | Only one the same app published |
| Pin a post, change the profile picture | Nothing found: the artist does these |

- **The owner's own Page first:** people with a role on the app can use it before Meta's review. Everyone else's Page waits for App Review and Business Verification.
- **Owner, once:** make the Meta app under his own Facebook account and save its key straight into Secrets Manager. Never in chat or the repository.
- **Safety:** nothing changes without the Yes; deletes are listed one by one, never ticked already, and said to be final; old words and cover are kept so they can be put back; Disconnect ends it and erases the key; the key is encrypted, server only, never in the extension or a log; a Page only, never a personal profile, Messenger or other people's posts.
