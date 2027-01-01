# 105. A person's yes, a log, and labels on deepfakes

Owner, 31 Dec 2026, latest words first: "text an images need a human review", "deep fakes get labeled", "ai labels go on deepfakes", "on letter and emails you the users needs a real approval", "hard consent", "and keep logs of all ai generated content". Earlier the same night: "all ai generated content from danzstak must me labeled ai"; the later words replace it.

## The rule
- **Words and pictures:** a person reads or sees them and says yes before they go out. No line under them.
- **Pictures that can pass for real** (drawn by a picture model): "Made with AI", as before (`sigmund-art.mjs`, `event-art.js`). Real people are never made.
- **What goes out with nobody reading it first:** nothing any more. DanzStak's own Facebook Page was the one place; on 1 Jan 2027 the owner chose "Ask me for both", so each post and answer there waits for a yes and carries no line.

## How
1. **Log** (`ai-log.mjs`): what he writes is written down before it is shown. Partition `ai-log#<userId>`, `MADE#…` for drafts and `OUT#…` for what went out, where, whether the AI wrote it and when they said yes. A draft that can't be written down isn't shown. Erased with the account. Chat answers stay in the chat's own memory.
2. **The yes on an email** (`approvalPrint`, `approved`): one tick for one email, possible once that email was opened. The tick makes a print of the address, the subject and the words; the server makes the same print from what is about to go out. One letter changed, another address, or more than a day later: no email, nothing charged. By chat, one email to one club is always shown first.
3. **For a machine, not on screen:** IPTC's `digitalSourceType` in the JPEG of a flyer (XMP), at the end of a film (XMP box), and in the head of an EPK, shop or product page with his words (`assets/ai-label.js`).

## Not here
- Press releases, The Signal and newsletters: the Press Desk's code. The newsletter draft is written down here already.
- Whether this is enough under Article 50 of the EU AI Act is a question for a lawyer; this file makes no legal claim.

`test-ai-label.cjs` fails when any of this is taken out.
