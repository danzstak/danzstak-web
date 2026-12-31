# 105. AI labels, a real yes on every email, and a log

Owner, 31 Dec 2026: "all ai generated content from danzstak must me labeled ai", "users need to approve all ai generated words", "on letter and emails you the users needs a real approval", "hard consent", "and keep logs of all ai generated content". The words are the owner's choice: "Words OK, build it".

## The words
- Text: **Written with AI** / Scritto con l'IA / Écrit avec l'IA / Escrito con IA, on a line of its own at the end, in the language of the text.
- Pictures, flyers and films: **Made with AI** / Fatta con l'IA / Fait avec l'IA / Hecho con IA, small, in the corner.
- Words a person typed get no line. Words Sigmund wrote keep it when only a few were changed (`stillHis` in `ai-label.mjs`: runs of three words).

## How
1. **Log** (`ai-log.mjs`): what he writes is written down before it is shown. Partition `ai-log#<userId>`, `MADE#…` for drafts and `OUT#…` for what went out, where and when they said yes. A draft that can't be written down isn't shown. Erased with the account. Chat answers stay in the chat's own memory, not here.
2. **Label**: the server compares what goes out with the log and adds the line itself. A page can't leave it out.
   - Posts and comments: `facebook-posts.mjs`, `post-week.mjs`, `house-page.mjs`, `facebook-connect.mjs` (the About, not the short line under the name), `sigmund-danzstak.mjs`.
   - Emails to clubs: on top of the footer, so it is in the email they read. An answer in an open thread: `artistReply`.
   - EPK (`kit.aiWritten`), shop and listing (`aiWritten`): a server mark, shown by `assets/ai-label.js`. An EPK published before this shows the line when it was built with the AI builder.
   - Profile: saved by another service, so the line stands in the story text. A member can delete it there.
3. **The yes** (`approvalPrint`, `approved`): one tick for one email, possible once that email was opened. The tick makes a print of the address, the subject and the words; the server makes the same print from what is about to go out. One letter changed, another address, or more than a day later: no email, nothing charged. By chat, one email to one club is always shown first.
4. **For a machine**: IPTC's `digitalSourceType` in the JPEG of a flyer (XMP), at the end of a film (XMP box) and on the page beside the line.

## Not here
- Press releases, The Signal and newsletters: the Press Desk's code. The newsletter draft is written down here already.
- Flyers drawn on the band's own laptop and films need the next installer of Sigmund Server.
- Emails and posts carry the line, not a mark inside the text. Whether that is enough under Article 50 of the EU AI Act is a question for a lawyer; this file makes no legal claim.

`test-ai-label.cjs` fails when any of this is taken out, and when a new way to post appears without the line.
